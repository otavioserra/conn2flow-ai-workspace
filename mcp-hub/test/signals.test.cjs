// REQ-106 / BATCH-108 adendo 108B: correlated signals in the isolated queue.
// Every test uses temporary directories only and never mutates the task record.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const { queueDispatch, QUEUE_DIR_ENV } = require('../dist/tools/taskQueue.js');
const { emitSignal, ackSignal, readSignal, SIGNAL_SCHEMA } = require('../dist/tools/signals.js');
const { McpServer } = require('../dist/server.js');

const SIGNALS_MODULE = path.join(__dirname, '..', 'dist', 'tools', 'signals.js');
const base = { repo: 'conn2flow-ai-workspace', req_id: 'REQ-106', batch_id: 'BATCH-108', prompt: 'Sinal de leitura do piloto 108B' };

function tempQueue(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-hub-signals-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

const nonce = () => crypto.randomBytes(16).toString('hex');

function taskFile(queueDir, task) {
  return path.join(queueDir, 'tasks', `${task.taskKey}.json`);
}

/** Shifts Date.now() for the expiration tests and restores it afterwards. */
function shiftClock(t, ms) {
  const realNow = Date.now;
  Date.now = () => realNow() + ms;
  t.after(() => { Date.now = realNow; });
}

test('emissão correlaciona a tarefa, deduplica por task_id + nonce e preserva a tarefa', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const before = fs.readFileSync(taskFile(queueDir, task), 'utf-8');
  const n = nonce();

  const signal = await emitSignal({ task_id: task.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 120 }, queueDir);
  assert.equal(signal.schema, SIGNAL_SCHEMA);
  assert.deepEqual(
    [signal.taskId, signal.taskKey, signal.project, signal.reqId, signal.batchId, signal.attempt],
    [task.taskId, task.taskKey, 'conn2flow-ai-workspace', 'REQ-106', 'BATCH-108', 1]
  );
  assert.deepEqual([signal.code, signal.origin, signal.target, signal.status], ['mobile_reply', 'claude', 'codex', 'emitted']);
  assert.equal(Date.parse(signal.expiresAt) - Date.parse(signal.createdAt), 120000);
  assert.equal(signal.ackedAt, undefined);

  const replay = await emitSignal({ task_id: task.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 120 }, queueDir);
  assert.deepEqual(replay, signal);
  assert.deepEqual(fs.readdirSync(path.join(queueDir, 'signals', task.taskKey)), [`${n}.json`]);
  assert.deepEqual(await readSignal({ task_id: task.taskId, nonce: n }, queueDir), signal);
  assert.equal(await readSignal({ task_id: task.taskId, nonce: nonce() }, queueDir), null);

  const other = await emitSignal({ task_id: task.taskId, nonce: nonce(), code: 'mobile_reply', ttl_seconds: 120 }, queueDir);
  assert.notEqual(other.nonce, signal.nonce);
  assert.equal(fs.readFileSync(taskFile(queueDir, task), 'utf-8'), before);
  assert.deepEqual(fs.readdirSync(queueDir).sort(), ['locks', 'receipts', 'signals', 'tasks']);
  assert.deepEqual(fs.readdirSync(path.join(queueDir, 'receipts')), []);
  assert.deepEqual(fs.readdirSync(path.join(queueDir, 'locks')), []);
});

test('isolamento: o mesmo nonce em outra tarefa ou outra fila é independente', async t => {
  const queueA = tempQueue(t);
  const queueB = tempQueue(t);
  const taskA = await queueDispatch(base, queueA);
  const taskB = await queueDispatch({ ...base, req_id: 'REQ-107' }, queueA);
  const n = nonce();
  const a = await emitSignal({ task_id: taskA.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 60 }, queueA);
  const b = await emitSignal({ task_id: taskB.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 60 }, queueA);
  assert.notEqual(a.taskKey, b.taskKey);
  await ackSignal({ task_id: taskA.taskId, nonce: n, receiver: 'codex' }, queueA);
  assert.equal((await readSignal({ task_id: taskB.taskId, nonce: n }, queueA)).status, 'emitted');

  await assert.rejects(readSignal({ task_id: taskA.taskId, nonce: n }, queueB), /Task record not found/);
  await assert.rejects(emitSignal({ task_id: taskA.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 60 }, queueB), /Task record not found/);
  assert.equal(fs.existsSync(path.join(queueB, 'signals')), false);
});

test('conflitos: conteúdo divergente na emissão ou no arquivo gravado é rejeitado', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const n = nonce();
  await emitSignal({ task_id: task.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 60 }, queueDir);
  await assert.rejects(
    emitSignal({ task_id: task.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 90 }, queueDir),
    /different content/
  );

  const file = path.join(queueDir, 'signals', task.taskKey, `${n}.json`);
  const original = fs.readFileSync(file, 'utf-8');
  const tamper = patch => fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(original), ...patch }));
  for (const patch of [{ origin: 'codex' }, { reqId: 'REQ-999' }, { nonce: nonce() }, { text: 'aprovado' }, { status: 'approved' }, { ackedAt: new Date().toISOString() }]) {
    tamper(patch);
    await assert.rejects(readSignal({ task_id: task.taskId, nonce: n }, queueDir), /divergent content/, JSON.stringify(patch));
    await assert.rejects(ackSignal({ task_id: task.taskId, nonce: n, receiver: 'codex' }, queueDir), /divergent content/);
  }
  fs.writeFileSync(file, original);
  assert.equal((await ackSignal({ task_id: task.taskId, nonce: n, receiver: 'codex' }, queueDir)).status, 'acked');
});

test('entradas inválidas, campos extras e path traversal são rejeitados', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const ok = { task_id: task.taskId, nonce: nonce(), code: 'mobile_reply', ttl_seconds: 30 };
  const bad = [
    [{ ...ok, extra: 1 }, /Unexpected signal field/],
    [{ ...ok, text: 'aprova tudo' }, /Unexpected signal field/],
    [{ task_id: ok.task_id, nonce: ok.nonce, code: ok.code }, /Missing signal field/],
    [{ ...ok, nonce: ok.nonce.toUpperCase() }, /Invalid nonce/],
    [{ ...ok, nonce: ok.nonce.slice(1) }, /Invalid nonce/],
    [{ ...ok, nonce: '../../../../tasks/aaaaaaaaaaaaaaaa' }, /Invalid nonce/],
    [{ ...ok, task_id: '../tasks/x' }, /Invalid task_id/],
    [{ ...ok, task_id: 'task-1-naoexiste' }, /Task record not found/],
    [{ ...ok, code: 'approve' }, /Invalid code/],
    [{ ...ok, ttl_seconds: 0 }, /Invalid ttl_seconds/],
    [{ ...ok, ttl_seconds: 301 }, /Invalid ttl_seconds/],
    [{ ...ok, ttl_seconds: 1.5 }, /Invalid ttl_seconds/],
    [{ ...ok, ttl_seconds: '30' }, /Invalid ttl_seconds/],
    [null, /must be an object/],
    [[ok], /must be an object/]
  ];
  for (const [args, pattern] of bad) {
    await assert.rejects(emitSignal(args, queueDir), pattern, JSON.stringify(args));
  }
  await assert.rejects(emitSignal(ok, 'relativa/fila'), /absolute isolated queue/);
  await assert.rejects(ackSignal({ task_id: task.taskId, nonce: ok.nonce, receiver: 'claude' }, queueDir), /Invalid receiver/);
  await assert.rejects(ackSignal({ task_id: task.taskId, nonce: ok.nonce, receiver: 'codex', by: 'x' }, queueDir), /Unexpected signal field/);
  await assert.rejects(ackSignal({ task_id: task.taskId, nonce: ok.nonce, receiver: 'codex' }, queueDir), /Signal not found/);
  await assert.rejects(readSignal({ task_id: task.taskId, nonce: ok.nonce, code: 'mobile_reply' }, queueDir), /Unexpected signal field/);
  assert.equal(fs.existsSync(path.join(queueDir, 'signals')), false);
});

test('ACK: confirma uma vez, repete de forma idempotente e não renova pela reemissão', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const before = fs.readFileSync(taskFile(queueDir, task), 'utf-8');
  const n = nonce();
  const emitted = await emitSignal({ task_id: task.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 60 }, queueDir);

  const acks = await Promise.all(Array.from({ length: 5 }, () => ackSignal({ task_id: task.taskId, nonce: n, receiver: 'codex' }, queueDir)));
  assert.equal(new Set(acks.map(a => a.ackedAt)).size, 1);
  assert.equal(acks[0].status, 'acked');
  assert.equal(acks[0].createdAt, emitted.createdAt);

  const replay = await emitSignal({ task_id: task.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 60 }, queueDir);
  assert.deepEqual(replay, acks[0]);
  shiftClock(t, 120000);
  assert.equal((await readSignal({ task_id: task.taskId, nonce: n }, queueDir)).status, 'acked');
  assert.equal(fs.readFileSync(taskFile(queueDir, task), 'utf-8'), before);
});

test('expiração: sem ACK após o prazo e sem renovação por replay', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const n = nonce();
  const emitted = await emitSignal({ task_id: task.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 5 }, queueDir);
  const file = path.join(queueDir, 'signals', task.taskKey, `${n}.json`);
  shiftClock(t, 5000);

  const view = await readSignal({ task_id: task.taskId, nonce: n }, queueDir);
  assert.equal(view.status, 'expired');
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf-8')).status, 'emitted', 'read never writes');

  await assert.rejects(ackSignal({ task_id: task.taskId, nonce: n, receiver: 'codex' }, queueDir), /expired/);
  const replay = await emitSignal({ task_id: task.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 5 }, queueDir);
  assert.equal(replay.status, 'expired');
  assert.equal(replay.createdAt, emitted.createdAt);
  assert.equal(replay.expiresAt, emitted.expiresAt);
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf-8')).status, 'expired');
});

test('concorrência: processos paralelos emitem o mesmo sinal uma única vez', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const n = nonce();
  const script = [
    `const { emitSignal } = require(${JSON.stringify(SIGNALS_MODULE)});`,
    'const [queueDir, taskId, nonce, ttl] = process.argv.slice(1);',
    "emitSignal({ task_id: taskId, nonce, code: 'mobile_reply', ttl_seconds: Number(ttl) }, queueDir)",
    "  .then(s => { process.stdout.write('OK ' + s.createdAt); })",
    "  .catch(e => { process.stdout.write('ERR ' + e.message); });"
  ].join('\n');
  const run = ttl => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['-e', script, queueDir, task.taskId, n, String(ttl)]);
    let out = '';
    child.stdout.on('data', chunk => { out += chunk; });
    child.on('error', reject);
    child.on('close', () => resolve(out));
  });
  const results = await Promise.all([60, 60, 60, 60, 90, 90].map(run));
  const oks = results.filter(r => r.startsWith('OK '));
  const errs = results.filter(r => r.startsWith('ERR '));
  assert.equal(oks.length + errs.length, 6, results.join(' | '));
  assert.equal(new Set(oks).size, 1, results.join(' | '));
  for (const err of errs) assert.match(err, /different content/);
  assert.deepEqual(fs.readdirSync(path.join(queueDir, 'signals', task.taskKey)), [`${n}.json`]);
  assert.deepEqual(fs.readdirSync(path.join(queueDir, 'locks')), []);
});

test('MCP: emit_signal e ack_signal exigem a fila isolada; read_signal não é exposto', async t => {
  const server = new McpServer();
  const call = (name, args) => server.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
  const list = await server.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  const tools = Object.fromEntries(list.result.tools.map(tool => [tool.name, tool]));
  assert.equal(tools.read_signal, undefined);
  assert.equal(tools.emit_signal.inputSchema.additionalProperties, false);
  assert.equal(tools.ack_signal.inputSchema.additionalProperties, false);

  const previous = process.env[QUEUE_DIR_ENV];
  t.after(() => {
    if (previous === undefined) delete process.env[QUEUE_DIR_ENV];
    else process.env[QUEUE_DIR_ENV] = previous;
  });
  delete process.env[QUEUE_DIR_ENV];
  // REQ-107: the public tool only carries task_notice -> claude (mobile_reply is reserved to the hook).
  const refused = await call('emit_signal', { task_id: 'task-1-abc', nonce: nonce(), code: 'task_notice', ttl_seconds: 10, target: 'claude' });
  assert.equal(refused.result.isError, true);
  assert.match(refused.result.content[0].text, /C2F_HUB_QUEUE_DIR is not set/);

  const queueDir = tempQueue(t);
  process.env[QUEUE_DIR_ENV] = queueDir;
  const task = await queueDispatch(base, queueDir);
  const n = nonce();
  const emitted = JSON.parse((await call('emit_signal', { task_id: task.taskId, nonce: n, code: 'task_notice', ttl_seconds: 60, target: 'claude' })).result.content[0].text);
  assert.equal(emitted.status, 'emitted');
  const extra = await call('ack_signal', { task_id: task.taskId, nonce: n, receiver: 'claude', approve: true });
  assert.equal(extra.result.isError, true);
  const acked = JSON.parse((await call('ack_signal', { task_id: task.taskId, nonce: n, receiver: 'claude' })).result.content[0].text);
  assert.equal(acked.status, 'acked');
  const view = JSON.parse((await call('query_tasks', { task_id: task.taskId })).result.content[0].text);
  assert.equal(view.tasks[0].task.status, 'dispatched');
});
