// REQ-106 / BATCH-108 addendum 108C-C4: Codex App Server bridge.
// Uses temporary queues, real signals and a FAKE app server (node script written
// to a temporary directory); the real Codex CLI and no model are ever invoked.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const {
  runBridge, parseCliArgs, decideTurnRecord, createTurnRecordExclusive, turnRecordPath, inspectTurn,
  formatResult, TURN_RECORD_SCHEMA, APP_SERVER_ARGS
} = require('../dist/codexBridge.js');
const { buildPrompt } = require('../dist/signalListener.js');
const { queueDispatch } = require('../dist/tools/taskQueue.js');
const { emitSignal } = require('../dist/tools/signals.js');

const BRIDGE = path.join(__dirname, '..', 'dist', 'codexBridge.js');
const THREAD = '0193a7c2-1f2e-7a10-9b3c-4d5e6f708192';
const NONCE = '0123456789abcdef0123456789abcdef';
const spawned = new Set();

function tempDir(t, label) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `c2f-bridge-${label}-`));
  t.after(() => {
    // By the handle, never by the number: Windows soon gives the number of an ended process to another one.
    for (const child of spawned) child.kill();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  return dir;
}

const FAKE_SERVER = String.raw`
const fs = require('node:fs');
const readline = require('node:readline');
const args = process.argv.slice(2);
const cfgPath = args[0] && args[0] !== 'app-server' ? args[0] : process.env.FAKE_APP_CONFIG;
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
const mode = cfg.mode;
const THREAD = cfg.threadId;
const log = e => fs.appendFileSync(cfg.log, JSON.stringify({ pid: process.pid, ...e }) + '\n');
log({ event: 'start', argv: args, queueEnv: process.env.C2F_HUB_QUEUE_DIR || null });
const send = m => process.stdout.write(JSON.stringify(m) + '\n');
const noise = () => {
  send({ method: 'configWarning', params: { summary: 'x' } });
  send({ method: 'account/updated', params: {} });
  send({ method: 'skills/changed', params: {} });
  send({ method: 'mcpServer/startupStatus/updated', params: { name: 'x', status: 'ready' } });
  send({ method: 'deprecationNotice', params: { summary: 'y' } });
};
let status = mode.startsWith('busy') ? { type: 'active', activeFlags: [] } : { type: 'idle' };
let turnCount = 0;
let currentTurn = null;
// Stays alive on its own; only 'deaf' ignores stdin close, so the bridge must kill it.
setInterval(() => {}, 1000);
process.stdin.on('end', () => { if (mode !== 'hang_deaf') process.exit(0); });
const item = (turnId, it) => {
  send({ method: 'item/started', params: { threadId: THREAD, turnId, item: it } });
  send({ method: 'item/completed', params: { threadId: THREAD, turnId, item: it } });
};
const turnDone = (turnId, st) => send({ method: 'turn/completed', params: { threadId: THREAD, turn: { id: turnId, status: st, items: [] } } });
function onTurnStart(msg) {
  turnCount += 1;
  const turnId = mode === 'merge' ? 'turn-old-1' : 'turn-new-' + turnCount;
  currentTurn = turnId;
  if (mode === 'kill_parent') {
    try { process.kill(process.ppid); } catch {}
    setTimeout(() => process.exit(0), 50);
    return;
  }
  if (mode === 'turn_start_error') return send({ id: msg.id, error: { code: -32000, message: 'no' } });
  const text = msg.params.input[0].text;
  const m = text.match(/ACK BATCH-\d+ task-\d+-[a-z0-9]+ NO_AUTHORIZATION/);
  const ack = m ? m[0] : 'missing';
  const respond = () => {
    send({ method: 'turn/started', params: { threadId: THREAD, turn: { id: turnId, status: 'inProgress' } } });
    send({ id: msg.id, result: { turn: { id: turnId, status: 'inProgress', items: [] } } });
    if (mode === 'merge') return;
    // Real app server (codex-cli 0.177.4): the input echo is ONE userMessage item inside the turn.
    item(turnId, { id: 'u1', type: 'userMessage', content: [{ type: 'text', text }] });
    if (mode === 'hang' || mode === 'hang_deaf') return;
    if (mode === 'foreign_input') {
      // Merged input from another client; the turn keeps running until the bridge interrupts it.
      item(turnId, { id: 'u2', type: 'userMessage', content: [{ type: 'text', text: 'entrada de outro cliente' }] });
      return;
    }
    if (mode === 'server_request') {
      send({ method: 'item/commandExecution/requestApproval', id: 900, params: { threadId: THREAD, turnId, itemId: 'c1' } });
      return;
    }
    noise();
    send({ method: 'thread/tokenUsage/updated', params: { threadId: THREAD, turnId } });
    // 'ok' mirrors the measured real turn (no reasoning item); the other modes also exercise reasoning.
    if (mode !== 'ok') item(turnId, { id: 'r1', type: 'reasoning', summary: [], content: [] });
    if (mode === 'noise') {
      item('turn-other', { id: 'x1', type: 'agentMessage', text: 'outra conversa' });
      item('turn-other', { id: 'x2', type: 'commandExecution', command: 'ls' });
      send({ method: 'thread/status/changed', params: { threadId: 'ffffffff-0000-0000-0000-000000000000', status: { type: 'active' } } });
    }
    if (mode === 'forbidden') item(turnId, { id: 'c1', type: 'commandExecution', command: 'ls' });
    send({ method: 'item/agentMessage/delta', params: { threadId: THREAD, turnId, itemId: 'm1', delta: 'ACK' } });
    item(turnId, { id: 'm1', type: 'agentMessage', text: mode === 'wrong' ? ack + ' APPROVED' : ack });
    if (mode === 'two_messages') item(turnId, { id: 'm2', type: 'agentMessage', text: ack });
    turnDone(turnId, mode === 'failed' ? 'failed' : 'completed');
  };
  if (mode === 'slow_ok') setTimeout(respond, 400); else respond();
}
readline.createInterface({ input: process.stdin }).on('line', line => {
  const msg = JSON.parse(line);
  log({ event: 'recv', method: msg.method || null, id: msg.id === undefined ? null : msg.id, params: msg.params || null,
    result: msg.result || null, hasJsonrpc: 'jsonrpc' in msg });
  if (!msg.method) return;
  switch (msg.method) {
    case 'initialize':
      if (mode === 'handshake_error') return send({ id: msg.id, error: { code: -32600, message: 'nope' } });
      if (mode === 'handshake_exit') return process.exit(3);
      noise();
      return send({ id: msg.id, result: { userAgent: 'fake/0.0' } });
    case 'initialized':
      return;
    case 'thread/resume':
      send({ id: msg.id, result: { thread: { id: msg.params.threadId, status, turns: [{ id: 'turn-old-1', status: 'completed', items: [] }] } } });
      if (mode === 'busy_then_idle') {
        setTimeout(() => {
          status = { type: 'idle' };
          send({ method: 'thread/status/changed', params: { threadId: THREAD, status } });
        }, 300);
      }
      return;
    case 'turn/start':
      return onTurnStart(msg);
    case 'turn/interrupt':
      send({ id: msg.id, result: {} });
      if (mode !== 'hang_deaf' && currentTurn) turnDone(currentTurn, 'interrupted');
      return;
  }
  send({ id: msg.id, error: { code: -32601, message: 'unknown method' } });
});
`;

/** Fake app server: every message it receives is appended to `log` for assertions. */
function fakeServer(t, mode, shared) {
  const dir = shared ? shared.dir : tempDir(t, 'app');
  const script = path.join(dir, 'fake-app-server.cjs');
  if (!fs.existsSync(script)) fs.writeFileSync(script, FAKE_SERVER);
  const log = shared ? shared.log : path.join(dir, 'calls.jsonl');
  const config = path.join(dir, `config-${mode}-${crypto.randomBytes(3).toString('hex')}.json`);
  fs.writeFileSync(config, JSON.stringify({ mode, log, threadId: THREAD }));
  const entries = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf-8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : []);
  return {
    dir, log, config, script,
    codex: { command: process.execPath, prefixArgs: [script, config] },
    entries,
    methods: () => entries().filter(e => e.event === 'recv').map(e => e.method),
    count: method => entries().filter(e => e.event === 'recv' && e.method === method).length,
    pids: () => entries().filter(e => e.event === 'start').map(e => e.pid)
  };
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
}

async function waitDead(pids, ms = 3000) {
  const until = Date.now() + ms;
  while (Date.now() < until && pids.some(alive)) await new Promise(r => setTimeout(r, 50));
  return pids.filter(alive);
}

/** Real isolated queue with one task and one claude -> codex signal. */
async function setupQueue(t, signalOver = {}) {
  const queueDir = tempDir(t, 'queue');
  const task = await queueDispatch(
    { repo: 'conn2flow-ai-workspace', req_id: 'REQ-106', batch_id: 'BATCH-108', prompt: 'Ponte 108C-C4' },
    queueDir
  );
  await emitSignal({ task_id: task.taskId, nonce: NONCE, code: 'mobile_reply', ttl_seconds: 60, ...signalOver }, queueDir);
  const taskFile = path.join(queueDir, 'tasks', `${task.taskKey}.json`);
  const signalFile = path.join(queueDir, 'signals', task.taskKey, `${NONCE}.json`);
  const sha = () => crypto.createHash('sha256').update(fs.readFileSync(taskFile)).digest('hex');
  return {
    queueDir, task, taskFile, signalFile, sha,
    recordFile: turnRecordPath(queueDir, task.taskKey, NONCE),
    record() { return JSON.parse(fs.readFileSync(this.recordFile, 'utf-8')); },
    signal: () => JSON.parse(fs.readFileSync(signalFile, 'utf-8')),
    ack: `ACK BATCH-108 ${task.taskId} NO_AUTHORIZATION`
  };
}

const opts = (q, codex, extra) => ({ taskId: q.task.taskId, nonce: NONCE, threadId: THREAD, timeoutSeconds: 5, queueDir: q.queueDir, codex, ...extra });

test('caminho feliz: handshake, resume, um turn/start somente leitura, ACK gravado e registro completed', async t => {
  const q = await setupQueue(t);
  const fake = fakeServer(t, 'ok');
  const before = q.sha();
  const result = await runBridge(opts(q, fake.codex));

  assert.equal(result.outcome, 'acked', JSON.stringify(result));
  assert.equal(result.batchId, 'BATCH-108');
  for (const k of ['latencyMs', 'deliveryMs', 'resumeMs', 'turnMs']) assert.equal(typeof result[k], 'number', k);
  assert.deepEqual(fake.methods(), ['initialize', 'initialized', 'thread/resume', 'turn/start']);
  const recv = fake.entries().filter(e => e.event === 'recv');
  assert.ok(recv.every(e => e.hasJsonrpc === false));
  assert.equal(recv[0].id, 0);
  assert.deepEqual(recv[0].params.clientInfo.name, 'c2f_hub_bridge');
  assert.deepEqual(recv[1].params, {});
  assert.deepEqual(recv[2].params, { threadId: THREAD });
  const start = recv[3].params;
  assert.deepEqual(start, {
    threadId: THREAD, input: [{ type: 'text', text: buildPrompt('BATCH-108', q.task.taskId) }],
    sandboxPolicy: { type: 'readOnly' }, approvalPolicy: 'never'
  });
  assert.ok(!JSON.stringify(start).includes(NONCE) && !JSON.stringify(start).includes(q.queueDir));
  const startEntry = fake.entries().find(e => e.event === 'start');
  assert.deepEqual(startEntry.argv, [fake.config, ...APP_SERVER_ARGS]);
  assert.equal(startEntry.queueEnv, null);

  assert.equal(q.signal().status, 'acked');
  const record = q.record();
  assert.equal(record.schema, TURN_RECORD_SCHEMA);
  assert.equal(record.state, 'completed');
  assert.equal(record.turnStartSent, true);
  assert.equal(record.turnId, 'turn-new-1');
  assert.equal(record.threadId, THREAD);
  assert.equal(record.attempt, 1);
  assert.equal(typeof record.durationMs, 'number');
  assert.equal(q.sha(), before, 'registro da tarefa intocado');
  assert.deepEqual(fs.readdirSync(path.join(q.queueDir, 'locks')), []);
  assert.deepEqual(await waitDead(fake.pids()), [], 'processo filho encerrado');
  assert.ok(!formatResult(result).includes(NONCE));

  // Second run after success: duplicate, no new turn.
  const again = await runBridge(opts(q, fake.codex));
  assert.equal(again.outcome, 'duplicate');
  assert.equal(fake.count('turn/start'), 1);
  assert.equal(fake.count('initialize'), 1, 'nem sequer abre o app server');
});

test('notificações desconhecidas e itens de outro turno são ignorados', async t => {
  const q = await setupQueue(t);
  const fake = fakeServer(t, 'noise');
  const result = await runBridge(opts(q, fake.codex));
  assert.equal(result.outcome, 'acked', JSON.stringify(result));
  assert.equal(fake.count('turn/start'), 1);
});

test('conversa ocupada que fica ociosa: espera sem enviar nada e só então um turn/start', async t => {
  const q = await setupQueue(t);
  const fake = fakeServer(t, 'busy_then_idle');
  const result = await runBridge(opts(q, fake.codex));
  assert.equal(result.outcome, 'acked', JSON.stringify(result));
  assert.deepEqual(fake.methods(), ['initialize', 'initialized', 'thread/resume', 'turn/start']);
  assert.ok(result.latencyMs >= 250, String(result.latencyMs));
});

test('ocupada até o prazo: zero turn/start, busy_timeout, nova tentativa permitida depois', async t => {
  const q = await setupQueue(t);
  const busy = fakeServer(t, 'busy_forever');
  const started = Date.now();
  const result = await runBridge(opts(q, busy.codex, { timeoutSeconds: 1 }));
  assert.equal(result.outcome, 'busy_timeout', JSON.stringify(result));
  assert.equal(result.reason, 'busy_timeout');
  assert.ok(Date.now() - started < 2500);
  assert.equal(busy.count('turn/start'), 0);
  let record = q.record();
  assert.equal(record.state, 'failed');
  assert.equal(record.turnStartSent, false);
  assert.equal(record.reason, 'busy_timeout');
  assert.equal(q.signal().status, 'emitted');
  assert.deepEqual(await waitDead(busy.pids()), []);

  const ok = fakeServer(t, 'ok');
  const retry = await runBridge(opts(q, ok.codex));
  assert.equal(retry.outcome, 'acked', JSON.stringify(retry));
  assert.equal(retry.attempt, 2);
  assert.equal(ok.count('turn/start'), 1);
  record = q.record();
  assert.equal(record.state, 'completed');
  assert.equal(record.attempt, 2);
  assert.deepEqual(record.history.map(h => [h.attempt, h.reason, h.turnStartSent]), [[1, 'busy_timeout', false]]);
});

test('respostas recusadas: mensagem divergente, duas mensagens, item proibido, turno failed, turno fundido', async t => {
  for (const [mode, reason] of [
    ['wrong', 'unexpected_message'], ['two_messages', 'unexpected_message'], ['forbidden', 'forbidden_item'],
    ['failed', 'turn_failed'], ['merge', 'turn_merged'], ['turn_start_error', 'turn_start_failed']
  ]) {
    const q = await setupQueue(t);
    const fake = fakeServer(t, mode);
    const result = await runBridge(opts(q, fake.codex));
    assert.equal(result.outcome, 'codex_rejected', `${mode}: ${JSON.stringify(result)}`);
    assert.equal(result.reason, reason, mode);
    assert.equal(fake.count('turn/start'), 1, mode);
    assert.equal(q.signal().status, 'emitted', mode);
    const record = q.record();
    assert.equal(record.state, 'failed', mode);
    assert.equal(record.turnStartSent, true, mode);
    assert.equal(record.reason, reason, mode);
    if (mode === 'merge') assert.equal(fake.count('turn/interrupt'), 0, 'turno alheio nunca é interrompido');
    assert.deepEqual(await waitDead(fake.pids()), [], mode);

    // Failure after turn/start: a new run never re-executes.
    const again = await runBridge(opts(q, fake.codex));
    assert.equal(again.outcome, 'needs_inspection', mode);
    assert.equal(again.reason, 'record_failed_after_turn_start', mode);
    assert.equal(fake.count('turn/start'), 1, mode);
  }
});

test('segundo userMessage no mesmo turno: foreign_input, turn/interrupt e nova execução bloqueada', async t => {
  const q = await setupQueue(t);
  const fake = fakeServer(t, 'foreign_input');
  const result = await runBridge(opts(q, fake.codex));
  assert.equal(result.outcome, 'codex_rejected', JSON.stringify(result));
  assert.equal(result.reason, 'foreign_input');
  assert.equal(fake.count('turn/start'), 1);
  const interrupt = fake.entries().find(e => e.event === 'recv' && e.method === 'turn/interrupt');
  assert.deepEqual(interrupt.params, { threadId: THREAD, turnId: 'turn-new-1' });
  assert.equal(q.signal().status, 'emitted');
  const record = q.record();
  assert.equal(record.state, 'failed');
  assert.equal(record.turnStartSent, true);
  assert.equal(record.reason, 'foreign_input');
  assert.deepEqual(await waitDead(fake.pids()), []);
  const again = await runBridge(opts(q, fake.codex));
  assert.equal(again.outcome, 'needs_inspection');
  assert.equal(fake.count('turn/start'), 1);

  // Unit view: one echo (started + completed) is fine; a second distinct userMessage is foreign input.
  const ev = (method, id) => ({ method, params: { threadId: THREAD, turnId: 't', item: { id, type: 'userMessage' } } });
  const one = inspectTurn([ev('item/started', 'u1'), ev('item/completed', 'u1')], 't');
  assert.equal(one.forbidden || one.foreignInput, false);
  assert.equal(inspectTurn([ev('item/started', 'u1'), ev('item/completed', 'u1'), ev('item/started', 'u2')], 't').foreignInput, true);
  assert.equal(inspectTurn([ev('item/completed', 'u1'), ev('item/completed', 'u1')], 't').foreignInput, true);
  assert.equal(inspectTurn([ev('item/started', 'u1'), ev('item/started', 'u2')], 'outro').foreignInput, false);
});

test('pedido do servidor ao cliente é recusado e o turno rejeitado', async t => {
  const q = await setupQueue(t);
  const fake = fakeServer(t, 'server_request');
  const result = await runBridge(opts(q, fake.codex));
  assert.equal(result.outcome, 'codex_rejected', JSON.stringify(result));
  assert.equal(result.reason, 'server_request');
  const reply = fake.entries().find(e => e.event === 'recv' && e.id === 900 && e.method === null);
  assert.deepEqual(reply.result, { decision: 'decline' });
  assert.equal(fake.count('turn/interrupt'), 1);
  assert.equal(q.signal().status, 'emitted');
});

test('prazo com turno ativo: turn/interrupt enviado, filho encerrado, timeout pós-envio', async t => {
  const q = await setupQueue(t);
  const fake = fakeServer(t, 'hang_deaf');
  const started = Date.now();
  const result = await runBridge(opts(q, fake.codex, { timeoutSeconds: 1 }));
  const elapsed = Date.now() - started;
  assert.equal(result.outcome, 'timeout', JSON.stringify(result));
  assert.equal(result.reason, 'timeout');
  assert.ok(elapsed < 4000, String(elapsed));
  const interrupt = fake.entries().find(e => e.event === 'recv' && e.method === 'turn/interrupt');
  assert.deepEqual(interrupt.params, { threadId: THREAD, turnId: 'turn-new-1' });
  assert.deepEqual(await waitDead(fake.pids()), [], 'servidor surdo foi encerrado pela ponte');
  const record = q.record();
  assert.equal(record.state, 'failed');
  assert.equal(record.turnStartSent, true);
  assert.equal(record.reason, 'timeout');
  assert.equal(q.signal().status, 'emitted');
});

const RUNNER = `
const { runBridge } = require(process.argv[2]);
runBridge(JSON.parse(process.argv[3])).then(
  r => process.stdout.write(JSON.stringify(r) + '\\n'),
  e => { process.stderr.write(String(e && e.message)); process.exitCode = 3; }
);
`;

/** Runs the bridge in a separate node process (real signals, injected fake app server). */
function runInProcess(t, options) {
  const dir = tempDir(t, 'runner');
  const script = path.join(dir, 'runner.cjs');
  fs.writeFileSync(script, RUNNER);
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, BRIDGE, JSON.stringify(options)], { stdio: ['ignore', 'pipe', 'pipe'] });
    spawned.add(child);
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', c => { stdout += c; });
    child.stderr.on('data', c => { stderr += c; });
    child.on('error', reject);
    child.on('close', (code, sig) => { spawned.delete(child); resolve({ code, sig, stdout, stderr }); });
  });
}

test('limpeza dos testes: processo que já terminou não é encerrado pelo número, que pode ser de outro', async t => {
  const kill = process.kill;
  const killed = [];
  t.after(() => { process.kill = kill; });
  process.kill = (pid, signal) => { killed.push(pid); throw Object.assign(new Error('ESRCH'), { code: 'ESRCH' }); };
  await t.test('processo que termina sozinho', async sub => assert.notEqual((await runInProcess(sub, {})).code, null));
  await t.test('teste seguinte', sub => { tempDir(sub, 'seguinte'); });
  assert.deepEqual(killed, []);
});

test('queda após o envio do turn/start: segunda execução dá needs_inspection sem turn/start novo', async t => {
  const q = await setupQueue(t);
  const crash = fakeServer(t, 'kill_parent');
  const run = await runInProcess(t, opts(q, crash.codex));
  assert.equal(run.stdout, '', 'a ponte caiu antes de responder');
  assert.equal(crash.count('turn/start'), 1);
  const record = q.record();
  assert.equal(record.state, 'started');
  assert.equal(record.turnStartSent, true);
  const lockFile = path.join(q.queueDir, 'locks', `bridge__${q.task.taskId}__${NONCE}.lock`);
  assert.ok(fs.existsSync(lockFile), 'trava órfã preservada');
  const lockBefore = fs.readFileSync(lockFile, 'utf-8');

  const ok = fakeServer(t, 'ok', crash);
  const again = await runBridge(opts(q, ok.codex));
  assert.equal(again.outcome, 'needs_inspection', JSON.stringify(again));
  assert.equal(again.reason, 'record_started');
  assert.equal(ok.count('turn/start'), 1, 'zero turn/start novos');
  assert.equal(ok.count('initialize'), 1, 'nenhum app server novo');
  assert.equal(fs.readFileSync(lockFile, 'utf-8'), lockBefore);
  assert.equal(q.record().state, 'started');
  assert.equal(q.signal().status, 'emitted');
  await waitDead(crash.pids());
});

test('concorrência: dois processos da ponte para o mesmo sinal produzem um único turn/start', async t => {
  const q = await setupQueue(t);
  const fake = fakeServer(t, 'slow_ok');
  const runs = await Promise.all([1, 2].map(() => runInProcess(t, opts(q, fake.codex))));
  const outcomes = runs.map(r => JSON.parse(r.stdout.trim()).outcome).sort();
  assert.equal(outcomes.filter(o => o === 'acked').length, 1, JSON.stringify(runs));
  assert.ok(outcomes.every(o => ['acked', 'locked', 'duplicate'].includes(o)), JSON.stringify(outcomes));
  assert.equal(fake.count('turn/start'), 1);
  assert.equal(q.signal().status, 'acked');
  assert.equal(q.record().state, 'completed');
});

test('criação exclusiva do registro de turno nunca sobrescreve', async t => {
  const dir = tempDir(t, 'record');
  const file = path.join(dir, 'turns', 'k', `${NONCE}.json`);
  const base = { schema: TURN_RECORD_SCHEMA, taskId: 'task-1-a', taskKey: 'k', threadId: THREAD, state: 'started', turnStartSent: false, attempt: 1, pid: 1, startedAt: new Date().toISOString() };
  assert.equal(createTurnRecordExclusive(file, base), true);
  assert.equal(createTurnRecordExclusive(file, { ...base, pid: 2 }), false);
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf-8')).pid, 1);
  assert.deepEqual(fs.readdirSync(path.dirname(file)), [`${NONCE}.json`]);

  assert.deepEqual(decideTurnRecord(null), { kind: 'proceed', previous: null });
  assert.equal(decideTurnRecord('unreadable').reason, 'record_unreadable');
  assert.equal(decideTurnRecord({ ...base, state: 'completed' }).outcome, 'duplicate');
  assert.equal(decideTurnRecord(base).reason, 'record_started');
  assert.equal(decideTurnRecord({ ...base, state: 'failed', turnStartSent: true }).reason, 'record_failed_after_turn_start');
  assert.equal(decideTurnRecord({ ...base, state: 'failed', turnStartSent: false }).kind, 'proceed');
});

test('registro completed com ACK falho: segunda execução é duplicate sem turno novo', async t => {
  const q = await setupQueue(t);
  const fake = fakeServer(t, 'ok');
  const { readSignal } = require('../dist/tools/signals.js');
  const signals = { readSignal, async ackSignal() { throw new Error('disco cheio'); } };
  const first = await runBridge(opts(q, fake.codex, { signals }));
  assert.equal(first.outcome, 'ack_failed');
  assert.equal(q.record().state, 'completed');
  const again = await runBridge(opts(q, fake.codex, { signals }));
  assert.equal(again.outcome, 'duplicate');
  assert.equal(fake.count('turn/start'), 1);
});

test('sinal expirado, ilegível ou no sentido errado (task_notice): nenhum app server é aberto', async t => {
  const fake = fakeServer(t, 'ok');

  const expired = await setupQueue(t, { ttl_seconds: 1 });
  await new Promise(r => setTimeout(r, 1100));
  assert.equal((await runBridge(opts(expired, fake.codex))).outcome, 'expired');

  const notice = await setupQueue(t, { target: 'claude', code: 'task_notice' });
  assert.equal((await runBridge(opts(notice, fake.codex))).outcome, 'invalid_signal');

  const corrupted = await setupQueue(t);
  fs.writeFileSync(corrupted.signalFile, '{ corrompido');
  assert.equal((await runBridge(opts(corrupted, fake.codex))).outcome, 'invalid_signal');

  const absent = await setupQueue(t);
  const other = await runBridge({ ...opts(absent, fake.codex), nonce: 'f'.repeat(32) });
  assert.equal(other.outcome, 'invalid_signal');
  assert.equal(other.reason, 'signal_absent');

  assert.equal(fake.entries().length, 0);
  for (const q of [expired, notice, corrupted, absent]) assert.equal(fs.existsSync(path.join(q.queueDir, 'turns')), false);
});

test('handshake que falha: rejeitado sem turno; nova tentativa permitida', async t => {
  for (const [mode, reason] of [['handshake_error', 'handshake_failed'], ['handshake_exit', 'server_exited']]) {
    const q = await setupQueue(t);
    const fake = fakeServer(t, mode);
    const result = await runBridge(opts(q, fake.codex));
    assert.equal(result.outcome, 'codex_rejected', mode);
    assert.equal(result.reason, reason, mode);
    assert.equal(fake.count('turn/start'), 0);
    assert.equal(q.record().turnStartSent, false);
    const ok = fakeServer(t, 'ok');
    assert.equal((await runBridge(opts(q, ok.codex))).outcome, 'acked', mode);
  }
  const q = await setupQueue(t);
  const missing = await runBridge(opts(q, { command: path.join(q.queueDir, 'nao-existe.exe'), prefixArgs: [] }));
  assert.equal(missing.outcome, 'codex_rejected');
  assert.equal(missing.reason, 'spawn_error');
});

test('validação estrita de argumentos', async t => {
  const TASK = 'task-1765600000000-abc123def456';
  assert.deepEqual(parseCliArgs(['--task-id', TASK, '--nonce', NONCE, '--thread-id', THREAD, '--timeout-seconds', '300']),
    { taskId: TASK, nonce: NONCE, threadId: THREAD, timeoutSeconds: 300 });
  for (const argv of [
    ['--task-id', TASK, '--nonce', NONCE, '--thread-id', THREAD.toUpperCase(), '--timeout-seconds', '5'],
    ['--task-id', TASK, '--nonce', NONCE, '--thread-id', THREAD.replace(/-/g, ''), '--timeout-seconds', '5'],
    ['--task-id', TASK, '--nonce', NONCE, '--thread-id', `${THREAD};x`, '--timeout-seconds', '5'],
    ['--task-id', TASK, '--nonce', NONCE, '--timeout-seconds', '5'],
    ['--task-id', TASK, '--nonce', NONCE, '--thread-id', THREAD, '--timeout-seconds', '0'],
    ['--task-id', TASK, '--nonce', NONCE, '--thread-id', THREAD, '--timeout-seconds', '301'],
    ['--task-id', TASK, '--nonce', 'ABC', '--thread-id', THREAD, '--timeout-seconds', '5']
  ]) {
    assert.throws(() => parseCliArgs(argv), /invalid|usage/, argv.join(' '));
  }
  await assert.rejects(runBridge({ taskId: TASK, nonce: NONCE, threadId: 'nao-uuid', timeoutSeconds: 5, queueDir: os.tmpdir() }), /thread-id/);
  await assert.rejects(runBridge({ taskId: TASK, nonce: NONCE, threadId: THREAD, timeoutSeconds: 5, queueDir: 'relativo' }), /absolute/);
  assert.equal(inspectTurn([{ method: 'item/completed', params: { item: { type: 'agentMessage', text: 'x' } } }], 't').forbidden, true);
});

function runCli(args, env, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [BRIDGE, ...args], { env, cwd });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', c => { stdout += c; });
    child.stderr.on('data', c => { stderr += c; });
    child.on('error', reject);
    child.on('close', code => resolve({ code, stdout, stderr }));
  });
}

test('CLI: códigos de saída, C2F_HUB_CODEX_BIN validado e linha JSON sanitizada', async t => {
  const q = await setupQueue(t);
  const fake = fakeServer(t, 'ok');
  // `node app-server` in the fake's directory runs the fake (C2F_HUB_CODEX_BIN = node).
  fs.writeFileSync(path.join(fake.dir, 'app-server'), `require(${JSON.stringify(fake.script)});\n`);
  const env = { ...process.env };
  delete env.C2F_HUB_QUEUE_DIR;
  delete env.C2F_HUB_CODEX_BIN;
  const args = ['--task-id', q.task.taskId, '--nonce', NONCE, '--thread-id', THREAD, '--timeout-seconds', '5'];

  const noQueue = await runCli(args, env, fake.dir);
  assert.equal(noQueue.code, 2);
  assert.equal(noQueue.stdout, '');

  const badThread = await runCli([...args.slice(0, 5), 'X', ...args.slice(6)], { ...env, C2F_HUB_QUEUE_DIR: q.queueDir }, fake.dir);
  assert.equal(badThread.code, 2);
  assert.match(badThread.stderr, /thread-id/);

  for (const bin of ['node-relativo', path.join(fake.dir, 'nao-existe.exe'), fake.dir]) {
    const bad = await runCli(args, { ...env, C2F_HUB_QUEUE_DIR: q.queueDir, C2F_HUB_CODEX_BIN: bin }, fake.dir);
    assert.equal(bad.code, 2, bin);
    assert.match(bad.stderr, /C2F_HUB_CODEX_BIN/);
    assert.ok(!bad.stderr.includes(fake.dir));
  }
  assert.equal(fake.entries().length, 0);

  const before = q.sha();
  const ok = await runCli(args, { ...env, C2F_HUB_QUEUE_DIR: q.queueDir, C2F_HUB_CODEX_BIN: process.execPath, FAKE_APP_CONFIG: fake.config }, fake.dir);
  assert.equal(ok.code, 0, ok.stderr + ok.stdout);
  const line = JSON.parse(ok.stdout.trim());
  assert.equal(line.outcome, 'acked');
  assert.equal(line.taskId, q.task.taskId);
  assert.equal(line.threadId, THREAD);
  assert.ok(!ok.stdout.includes(NONCE) && !ok.stdout.includes('turn-new'));
  assert.deepEqual(Object.keys(line).sort(), ['attempt', 'batchId', 'deliveryMs', 'latencyMs', 'outcome', 'resumeMs', 'taskId', 'threadId', 'turnMs']);
  const startEntry = fake.entries().find(e => e.event === 'start');
  assert.equal(startEntry.queueEnv, null, 'C2F_HUB_QUEUE_DIR removida do ambiente do filho');
  assert.equal(fake.count('turn/start'), 1);
  assert.equal(q.sha(), before);

  const dup = await runCli(args, { ...env, C2F_HUB_QUEUE_DIR: q.queueDir, C2F_HUB_CODEX_BIN: process.execPath, FAKE_APP_CONFIG: fake.config }, fake.dir);
  assert.equal(dup.code, 1);
  assert.equal(JSON.parse(dup.stdout.trim()).outcome, 'duplicate');
  assert.equal(fake.count('turn/start'), 1);
});
