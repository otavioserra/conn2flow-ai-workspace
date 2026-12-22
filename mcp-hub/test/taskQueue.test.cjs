// REQ-105 / BATCH-107 E3: isolated, correlated task queue (C2F_HUB_QUEUE_DIR).
// Every test uses temporary directories only; none of them touches the
// repository's tasks/ or completions/ folders.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const { dispatchTask } = require('../dist/tools/dispatchTask.js');
const { reportCompletion } = require('../dist/tools/reportCompletion.js');
const { approveTask, claimTask, queryTasks, QUEUE_DIR_ENV } = require('../dist/tools/taskQueue.js');
const { McpServer } = require('../dist/server.js');

const TASK_QUEUE_MODULE = path.join(__dirname, '..', 'dist', 'tools', 'taskQueue.js');

function tempDir(t, label) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `c2f-hub-${label}-`));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** Sets C2F_HUB_QUEUE_DIR for the test and restores the previous value afterwards. */
function useQueue(t) {
  const queueDir = tempDir(t, 'queue');
  const previous = process.env[QUEUE_DIR_ENV];
  process.env[QUEUE_DIR_ENV] = queueDir;
  t.after(() => {
    if (previous === undefined) delete process.env[QUEUE_DIR_ENV];
    else process.env[QUEUE_DIR_ENV] = previous;
  });
  return queueDir;
}

/** Fake workspace root holding a historical queue, to prove it is never touched. */
function historicalRoot(t) {
  const root = tempDir(t, 'root');
  fs.mkdirSync(path.join(root, 'tasks', 'archive'), { recursive: true });
  fs.mkdirSync(path.join(root, 'completions'), { recursive: true });
  fs.writeFileSync(path.join(root, 'tasks', 'REQ-048.json'), '{"taskId":"task-1-aaaaa","reqId":"REQ-048","status":"dispatched"}');
  fs.writeFileSync(path.join(root, 'tasks', 'REQ-051.json'), '{"taskId":"task-2-bbbbb","reqId":"REQ-051","status":"dispatched"}');
  fs.writeFileSync(path.join(root, 'completions', 'BATCH-049-receipt.json'), '{"batchId":"BATCH-049"}');
  return root;
}

function snapshot(dir) {
  const entries = [];
  const walk = current => {
    for (const name of fs.readdirSync(current).sort()) {
      const full = path.join(current, name);
      const rel = path.relative(dir, full);
      if (fs.statSync(full).isDirectory()) {
        entries.push(`${rel}/`);
        walk(full);
      } else {
        entries.push(`${rel} ${crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex')}`);
      }
    }
  };
  walk(dir);
  return entries.join('\n');
}

const base = { repo: 'conn2flow-ai-workspace', req_id: 'REQ-105', batch_id: 'BATCH-107', prompt: 'Identificar a base metodológica de memory/SPEC.md' };

test('isolamento: com a variável definida, tasks/ e completions/ da raiz não são lidos nem gravados', async t => {
  const queueDir = useQueue(t);
  const root = historicalRoot(t);
  const before = snapshot(root);

  // Same REQ number as a historical file: must not read, overwrite or move it.
  const task = await dispatchTask({ ...base, req_id: 'REQ-048' }, root);
  await approveTask({ task_id: task.taskId, approved_by: 'otavio' }, queueDir);
  const claimed = await claimTask({ task_id: task.taskId, executor: 'claude-code' }, queueDir);
  await reportCompletion({ batch_id: 'BATCH-107', task_id: task.taskId, status: 'success', logs: 'ok', claim_token: claimed.claim.token }, root);

  assert.equal(snapshot(root), before);
  assert.ok(fs.existsSync(path.join(queueDir, 'tasks', `${task.taskKey}.json`)));
  assert.equal(task.taskKey, 'conn2flow-ai-workspace__REQ-048__BATCH-107__a1');
});

test('sem a variável, o comportamento histórico continua igual', async t => {
  const previous = process.env[QUEUE_DIR_ENV];
  delete process.env[QUEUE_DIR_ENV];
  t.after(() => { if (previous !== undefined) process.env[QUEUE_DIR_ENV] = previous; });
  const root = tempDir(t, 'legacy');
  const task = await dispatchTask({ repo: 'conn2flow-ai-workspace', req_id: 'REQ-041', prompt: 'x' }, root);
  assert.equal(task.status, 'dispatched');
  assert.ok(fs.existsSync(path.join(root, 'tasks', 'REQ-041.json')));
  assert.equal(task.schema, undefined);
});

test('registro correlacionado: projeto, REQ, lote, tentativa e ID de tarefa no registro e no recibo', async t => {
  const queueDir = useQueue(t);
  const root = historicalRoot(t);
  const task = await dispatchTask({ ...base, project: 'piloto', mode: 'supervised' }, root);
  assert.equal(task.schema, 'c2f-hub-task/1');
  assert.match(task.taskId, /^task-\d+-[a-z0-9]+$/);
  assert.deepEqual([task.project, task.repo, task.reqId, task.batchId, task.attempt, task.status],
    ['piloto', 'conn2flow-ai-workspace', 'REQ-105', 'BATCH-107', 1, 'dispatched']);
  assert.equal(task.idempotent, false);

  await approveTask({ task_id: task.taskId, approved_by: 'otavio', note: 'aceite no chat' }, queueDir);
  const claimed = await claimTask({ task_id: task.taskId, executor: 'claude-code-mdd-implementer' }, queueDir);
  const receipt = await reportCompletion({
    batch_id: 'BATCH-107', task_id: task.taskId, req_id: 'REQ-105', role: 'executor',
    status: 'success', logs: 'memory/SPEC.md -> MDD', summary: 'base identificada', claim_token: claimed.claim.token
  }, root);
  assert.deepEqual([receipt.project, receipt.reqId, receipt.batchId, receipt.attempt, receipt.taskId, receipt.role, receipt.status],
    ['piloto', 'REQ-105', 'BATCH-107', 1, task.taskId, 'executor', 'success']);

  const review = await reportCompletion({ batch_id: 'BATCH-107', task_id: task.taskId, role: 'reviewer', status: 'success', logs: 'APPROVED' }, root);
  assert.equal(review.role, 'reviewer');

  // Read-only view used by Codex: correlation, receipts, redacted claim token, no logs by default.
  const view = await queryTasks({ project: 'piloto', req_id: 'REQ-105', batch_id: 'BATCH-107' }, queueDir);
  assert.equal(view.tasks.length, 1);
  const [entry] = view.tasks;
  assert.equal(entry.task.status, 'completed');
  assert.equal(entry.task.approval.by, 'otavio');
  assert.equal(entry.task.claim.token, '<redacted>');
  assert.deepEqual(entry.receipts.map(r => r.role).sort(), ['executor', 'reviewer']);
  assert.ok(entry.receipts.every(r => r.logs === undefined && r.taskId === task.taskId && r.project === 'piloto'));
  const withLogs = await queryTasks({ task_id: task.taskId, include_logs: true }, queueDir);
  assert.ok(withLogs.tasks[0].receipts.some(r => r.logs === 'memory/SPEC.md -> MDD'));

  // The query does not change anything.
  const before = snapshot(queueDir);
  await queryTasks({}, queueDir);
  assert.equal(snapshot(queueDir), before);
});

test('ausência de autorização: sem aprovação não há reivindicação nem recibo de execução', async t => {
  const queueDir = useQueue(t);
  const root = historicalRoot(t);
  const task = await dispatchTask(base, root);

  await assert.rejects(claimTask({ task_id: task.taskId, executor: 'claude-code' }, queueDir), /no recorded approval/);
  await assert.rejects(reportCompletion({ batch_id: 'BATCH-107', task_id: task.taskId, status: 'success', logs: 'x' }, root), /approved and claimed/);
  await assert.rejects(reportCompletion({ batch_id: 'BATCH-107', task_id: task.taskId, role: 'reviewer', status: 'success', logs: 'x' }, root), /after the executor receipt/);
  await assert.rejects(approveTask({ task_id: task.taskId, approved_by: '' }, queueDir), /Invalid approved_by/);

  await approveTask({ task_id: task.taskId, approved_by: 'otavio' }, queueDir);
  const claimed = await claimTask({ task_id: task.taskId, executor: 'claude-code' }, queueDir);
  await assert.rejects(reportCompletion({ batch_id: 'BATCH-107', task_id: task.taskId, status: 'success', logs: 'x' }, root), /claim_token does not match/);
  await assert.rejects(reportCompletion({ batch_id: 'BATCH-107', task_id: task.taskId, status: 'success', logs: 'x', claim_token: 'clm_falso' }, root), /claim_token does not match/);
  await assert.rejects(reportCompletion({ batch_id: 'BATCH-999', task_id: task.taskId, status: 'success', logs: 'x', claim_token: claimed.claim.token }, root), /does not match task/);
  await assert.rejects(reportCompletion({ batch_id: 'BATCH-107', status: 'success', logs: 'x' }, root), /task_id is required/);

  const [entry] = (await queryTasks({ task_id: task.taskId }, queueDir)).tasks;
  assert.equal(entry.task.status, 'claimed');
  assert.equal(entry.receipts.length, 0);
});

test('repetição: o mesmo despacho é idempotente; conteúdo diferente na mesma chave é recusado', async t => {
  const queueDir = useQueue(t);
  const root = historicalRoot(t);
  const first = await dispatchTask(base, root);
  const again = await dispatchTask(base, root);
  assert.equal(again.taskId, first.taskId);
  assert.equal(again.idempotent, true);
  await assert.rejects(dispatchTask({ ...base, prompt: 'outro prompt' }, root), /already exists with different content/);
  assert.equal(fs.readdirSync(path.join(queueDir, 'tasks')).length, 1);

  // Repeating approval or claim does not duplicate execution.
  await approveTask({ task_id: first.taskId, approved_by: 'otavio' }, queueDir);
  await assert.rejects(approveTask({ task_id: first.taskId, approved_by: 'otavio' }, queueDir), /approval only applies/);
  const claimed = await claimTask({ task_id: first.taskId, executor: 'a' }, queueDir);
  await assert.rejects(claimTask({ task_id: first.taskId, executor: 'a' }, queueDir), /already claimed or finished/);
  await reportCompletion({ batch_id: 'BATCH-107', task_id: first.taskId, status: 'success', logs: 'x', claim_token: claimed.claim.token }, root);
  await assert.rejects(reportCompletion({ batch_id: 'BATCH-107', task_id: first.taskId, status: 'success', logs: 'x', claim_token: claimed.claim.token }, root), /is completed/);
  const [entry] = (await queryTasks({ task_id: first.taskId }, queueDir)).tasks;
  assert.equal(entry.receipts.length, 1);
});

test('falha e retomada: tentativa nova só depois de falha registrada', async t => {
  const queueDir = useQueue(t);
  const root = historicalRoot(t);
  const first = await dispatchTask(base, root);

  await assert.rejects(dispatchTask({ ...base, attempt: 2 }, root), /only allowed after attempt 1 failed/);
  await assert.rejects(dispatchTask({ ...base, attempt: 3 }, root), /requires attempt 2/);
  await assert.rejects(dispatchTask({ ...base, attempt: 0 }, root), /Invalid attempt/);

  await approveTask({ task_id: first.taskId, approved_by: 'otavio' }, queueDir);
  const claimed = await claimTask({ task_id: first.taskId, executor: 'a' }, queueDir);
  const failed = await reportCompletion({ batch_id: 'BATCH-107', task_id: first.taskId, status: 'failed', logs: 'erro' }, root).catch(e => e);
  assert.match(failed.message, /claim_token/);
  await reportCompletion({ batch_id: 'BATCH-107', task_id: first.taskId, status: 'failed', logs: 'erro', claim_token: claimed.claim.token }, root);

  const [failedEntry] = (await queryTasks({ task_id: first.taskId }, queueDir)).tasks;
  assert.equal(failedEntry.task.status, 'failed');
  assert.equal(failedEntry.receipts[0].status, 'failed');
  await assert.rejects(claimTask({ task_id: first.taskId, executor: 'a' }, queueDir), /already claimed or finished/);

  // Resume is an explicit new attempt, linked to the failed one, and needs a new approval.
  const second = await dispatchTask({ ...base, attempt: 2 }, root);
  assert.equal(second.attempt, 2);
  assert.equal(second.previousTaskId, first.taskId);
  assert.notEqual(second.taskId, first.taskId);
  await assert.rejects(claimTask({ task_id: second.taskId, executor: 'a' }, queueDir), /no recorded approval/);
  assert.equal((await queryTasks({ req_id: 'REQ-105' }, queueDir)).tasks.length, 2);
});

test('colisão entre projetos com o mesmo REQ e lote: registros separados', async t => {
  const queueDir = useQueue(t);
  const root = historicalRoot(t);
  const a = await dispatchTask({ ...base, project: 'conn2flow' }, root);
  const b = await dispatchTask({ ...base, project: 'conn2flow-site' }, root);
  assert.notEqual(a.taskId, b.taskId);
  assert.notEqual(a.taskKey, b.taskKey);
  assert.equal(fs.readdirSync(path.join(queueDir, 'tasks')).length, 2);

  await approveTask({ task_id: a.taskId, approved_by: 'otavio' }, queueDir);
  const [entryB] = (await queryTasks({ project: 'conn2flow-site' }, queueDir)).tasks;
  assert.equal(entryB.task.status, 'dispatched');
  await assert.rejects(dispatchTask({ ...base, project: 'a__b' }, root), /Invalid project/);
});

test('concorrência: várias reivindicações simultâneas em processos separados, só uma vence', async t => {
  const queueDir = useQueue(t);
  const root = historicalRoot(t);
  const task = await dispatchTask(base, root);
  await approveTask({ task_id: task.taskId, approved_by: 'otavio' }, queueDir);

  const script = [
    `const { claimTask } = require(${JSON.stringify(TASK_QUEUE_MODULE)});`,
    'const [queueDir, taskId, executor] = process.argv.slice(1);',
    'claimTask({ task_id: taskId, executor }, queueDir)',
    "  .then(r => { process.stdout.write('WON ' + r.claim.by); })",
    "  .catch(e => { process.stdout.write('LOST ' + e.message); });"
  ].join('\n');
  const workers = Array.from({ length: 6 }, (_, index) => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['-e', script, queueDir, task.taskId, `executor-${index}`]);
    let out = '';
    child.stdout.on('data', chunk => { out += chunk; });
    child.on('error', reject);
    child.on('close', () => resolve(out));
  }));
  const results = await Promise.all(workers);
  const won = results.filter(r => r.startsWith('WON'));
  assert.equal(won.length, 1, results.join(' | '));
  assert.ok(results.filter(r => r.startsWith('LOST')).every(r => /already claimed or finished/.test(r)), results.join(' | '));

  const [entry] = (await queryTasks({ task_id: task.taskId }, queueDir)).tasks;
  assert.equal(entry.task.claim.by, won[0].slice(4));
  assert.equal(entry.task.history.filter(event => event.event === 'claimed').length, 1);
  assert.deepEqual(fs.readdirSync(path.join(queueDir, 'locks')), []);
});

test('concorrência: despachos simultâneos da mesma chave criam um único registro', async t => {
  const queueDir = useQueue(t);
  const script = [
    `const { queueDispatch } = require(${JSON.stringify(TASK_QUEUE_MODULE)});`,
    'const [queueDir] = process.argv.slice(1);',
    `queueDispatch(${JSON.stringify(base)}, queueDir)`,
    "  .then(r => { process.stdout.write(r.taskId + ' ' + r.idempotent); })",
    "  .catch(e => { process.stdout.write('ERR ' + e.message); });"
  ].join('\n');
  const results = await Promise.all(Array.from({ length: 6 }, () => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['-e', script, queueDir]);
    let out = '';
    child.stdout.on('data', chunk => { out += chunk; });
    child.on('error', reject);
    child.on('close', () => resolve(out));
  })));
  assert.equal(new Set(results.map(r => r.split(' ')[0])).size, 1, results.join(' | '));
  assert.equal(results.filter(r => r.endsWith('false')).length, 1, results.join(' | '));
  assert.deepEqual(fs.readdirSync(path.join(queueDir, 'tasks')).filter(name => name.endsWith('.json')).length, 1);
});

test('ferramentas MCP: aprovação, reivindicação e consulta exigem a fila isolada', async t => {
  const server = new McpServer();
  const call = (name, args) => server.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });

  const previous = process.env[QUEUE_DIR_ENV];
  delete process.env[QUEUE_DIR_ENV];
  const refused = await call('query_tasks', {});
  assert.equal(refused.result.isError, true);
  assert.match(refused.result.content[0].text, /C2F_HUB_QUEUE_DIR is not set/);
  if (previous !== undefined) process.env[QUEUE_DIR_ENV] = previous;

  useQueue(t);
  const dispatched = JSON.parse((await call('dispatch_task', { ...base, project: 'piloto' })).result.content[0].text);
  const denied = await call('claim_task', { task_id: dispatched.taskId, executor: 'claude-code' });
  assert.equal(denied.result.isError, true);
  await call('approve_task', { task_id: dispatched.taskId, approved_by: 'otavio' });
  const claimed = JSON.parse((await call('claim_task', { task_id: dispatched.taskId, executor: 'claude-code' })).result.content[0].text);
  const receipt = JSON.parse((await call('report_completion', {
    batch_id: 'BATCH-107', task_id: dispatched.taskId, status: 'success', logs: 'ok', claim_token: claimed.claim.token
  })).result.content[0].text);
  assert.equal(receipt.project, 'piloto');
  const view = JSON.parse((await call('query_tasks', { task_id: dispatched.taskId })).result.content[0].text);
  assert.equal(view.tasks[0].task.status, 'completed');
});
