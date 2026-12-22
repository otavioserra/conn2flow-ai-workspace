// REQ-106 / BATCH-108 addendum 108C-C5: temporary Hub monitor.
// Fake runBridge injected for most tests; CLI end-to-end with the fake app server.
// Temporary queues only; no real Codex, Claude or model.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const { queueDispatch, QUEUE_DIR_ENV } = require('../dist/tools/taskQueue.js');
const { emitSignal, ackSignal, readSignal } = require('../dist/tools/signals.js');
const { openChallenge, answerChallenge, findChallengeByNonce } = require('../dist/tools/challenges.js');
const { runMonitor, parseCliArgs, INTERVAL_TEST_ENV } = require('../dist/hubMonitor.js');
const { makeFakeAppServer, THREAD } = require('./fakeAppServer.cjs');

const MONITOR = path.join(__dirname, '..', 'dist', 'hubMonitor.js');
const children = new Set();

function tempDir(t, label) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `c2f-hub-monitor-${label}-`));
  t.after(async () => {
    for (const child of children) child.kill();
    await new Promise(r => setTimeout(r, 100));
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  return dir;
}

const nonce = () => crypto.randomBytes(16).toString('hex');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function setup(t) {
  const queueDir = tempDir(t, 'queue');
  const task = await queueDispatch({ repo: 'conn2flow-ai-workspace', req_id: 'REQ-106', batch_id: 'BATCH-108', prompt: 'Monitor 108C-C5' }, queueDir);
  const taskFile = path.join(queueDir, 'tasks', `${task.taskKey}.json`);
  const sha = () => crypto.createHash('sha256').update(fs.readFileSync(taskFile)).digest('hex');
  /** Human path: challenge opened and answered -> mobile_reply signal with the challenge nonce. */
  const answered = async (t2 = task) => {
    const ch = await openChallenge({ task_id: t2.taskId, ttl_seconds: 300 }, queueDir);
    const r = await answerChallenge({ reply: `OK ${ch.code}` }, queueDir);
    assert.equal(r.result, 'answered');
    return ch;
  };
  return { queueDir, task, sha, answered };
}

/** Fake clock: sleep advances time instantly; `onSleep` runs on every sleep. */
function fakeClock(onSleep) {
  let clock = Date.now();
  return {
    now: () => clock,
    sleep: async ms => { clock += ms; if (onSleep) await onSleep(); }
  };
}

/** Fake bridge: records calls and answers from a script of outcomes (acks the signal on 'acked'). */
function fakeBridge(queueDir, script = () => 'acked') {
  const calls = [];
  const fn = async opts => {
    calls.push(opts);
    const outcome = script(opts, calls.length);
    if (outcome === 'acked') await ackSignal({ task_id: opts.taskId, nonce: opts.nonce, receiver: 'codex' }, queueDir);
    return { outcome, taskId: opts.taskId, threadId: opts.threadId, batchId: 'BATCH-108', latencyMs: 1 };
  };
  return { fn, calls };
}

const base = (q, extra = {}) => ({ threadId: THREAD, maxMinutes: 1, intervalMs: 10000, queueDir: q.queueDir, ...extra });
const readLog = q => fs.readFileSync(path.join(q.queueDir, 'monitor', 'monitor.log'), 'utf-8').trim().split('\n').map(l => JSON.parse(l));
const readStatus = q => JSON.parse(fs.readFileSync(path.join(q.queueDir, 'monitor', 'status.json'), 'utf-8'));

test('ciclo vazio não chama a ponte; status e log gravados; deadline', async t => {
  const q = await setup(t);
  const before = q.sha();
  const bridge = fakeBridge(q.queueDir);
  const clock = fakeClock();
  const result = await runMonitor(base(q, { runBridge: bridge.fn, ...clock }));
  assert.equal(result.outcome, 'deadline');
  assert.equal(result.ticks, 6);
  assert.equal(bridge.calls.length, 0);
  const status = readStatus(q);
  assert.deepEqual([status.ticks, status.delivered, status.budgetUsed, status.exitReason], [6, 0, 0, 'deadline']);
  assert.deepEqual(readLog(q).map(e => e.event), ['started', 'exit']);
  assert.equal(fs.existsSync(path.join(q.queueDir, 'locks', 'monitor.lock')), false, 'own lock released');
  assert.equal(q.sha(), before);
});

test('sinal emitido direto (sem desafio respondido) não é entregue nem confirmado', async t => {
  const q = await setup(t);
  const n = nonce();
  await emitSignal({ task_id: q.task.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 300 }, q.queueDir);
  // A pending (unanswered) challenge with another nonce does not help either.
  await openChallenge({ task_id: q.task.taskId, ttl_seconds: 300 }, q.queueDir);
  const bridge = fakeBridge(q.queueDir);
  const result = await runMonitor(base(q, { runBridge: bridge.fn, ...fakeClock() }));
  assert.equal(bridge.calls.length, 0);
  assert.equal(result.skipped, 1);
  assert.equal(result.delivered, 0);
  assert.equal((await readSignal({ task_id: q.task.taskId, nonce: n }, q.queueDir)).status, 'emitted');
  const skips = readLog(q).filter(e => e.event === 'skipped_no_challenge');
  assert.equal(skips.length, 1, 'logged once per signal');
  assert.equal(skips[0].taskId, q.task.taskId);
  assert.equal(result.pending.toCodex, 1);
});

test('sinal de desafio respondido é entregue uma vez, com prazo limitado e ids corretos', async t => {
  const q = await setup(t);
  const before = q.sha();
  const ch = await q.answered();
  assert.equal((await findChallengeByNonce(q.queueDir, q.task.taskId, ch.nonce)).status, 'answered');
  assert.equal(await findChallengeByNonce(q.queueDir, q.task.taskId, nonce()), null);
  const bridge = fakeBridge(q.queueDir);
  const result = await runMonitor(base(q, { runBridge: bridge.fn, ...fakeClock() }));
  assert.equal(bridge.calls.length, 1);
  const call = bridge.calls[0];
  assert.deepEqual([call.taskId, call.nonce, call.threadId, call.queueDir], [q.task.taskId, ch.nonce, THREAD, path.resolve(q.queueDir)]);
  assert.equal(call.timeoutSeconds, 60, 'limited by the remaining time (1 min) and 120');
  assert.deepEqual([result.delivered, result.budgetUsed], [1, 1]);
  assert.equal((await readSignal({ task_id: q.task.taskId, nonce: ch.nonce }, q.queueDir)).status, 'acked');

  // status.json and log: no nonce, no free text, only known keys.
  const raw = fs.readFileSync(path.join(q.queueDir, 'monitor', 'monitor.log'), 'utf-8') + fs.readFileSync(path.join(q.queueDir, 'monitor', 'status.json'), 'utf-8');
  assert.equal(raw.includes(ch.nonce), false);
  assert.equal(raw.includes(ch.challengeId), false);
  for (const entry of readLog(q)) {
    for (const key of Object.keys(entry)) assert.ok(['at', 'event', 'taskId', 'batchId', 'outcome', 'reason', 'attempt', 'budgetUsed'].includes(key), key);
  }
  assert.equal(q.sha(), before);
});

test('orçamento: esgotado não entrega mais e registra budget_exhausted uma vez', async t => {
  const q = await setup(t);
  const t2 = await queueDispatch({ repo: 'conn2flow-ai-workspace', req_id: 'REQ-107', batch_id: 'BATCH-108', prompt: 'x' }, q.queueDir);
  await q.answered();
  await q.answered(t2);
  const bridge = fakeBridge(q.queueDir, () => 'busy_timeout');
  const result = await runMonitor(base(q, { runBridge: bridge.fn, maxTurns: 1, ...fakeClock() }));
  assert.equal(bridge.calls.length, 1);
  assert.equal(result.budgetUsed, 1);
  assert.equal(readLog(q).filter(e => e.event === 'budget_exhausted').length, 1);
});

test('não repetíveis não se repetem; busy_timeout é tentado no ciclo seguinte', async t => {
  for (const outcome of ['needs_inspection', 'codex_rejected', 'timeout', 'ack_failed', 'locked']) {
    const q = await setup(t);
    await q.answered();
    const bridge = fakeBridge(q.queueDir, () => outcome);
    await runMonitor(base(q, { runBridge: bridge.fn, maxTurns: 5, ...fakeClock() }));
    assert.equal(bridge.calls.length, 1, outcome);
  }
  const q = await setup(t);
  await q.answered();
  const bridge = fakeBridge(q.queueDir, (_o, n) => (n < 3 ? 'busy_timeout' : 'acked'));
  const result = await runMonitor(base(q, { runBridge: bridge.fn, maxTurns: 3, ...fakeClock() }));
  assert.equal(bridge.calls.length, 3);
  assert.deepEqual([result.delivered, result.budgetUsed], [1, 3]);
  // Outcomes that did not open the app server do not consume the budget.
  const q2 = await setup(t);
  await q2.answered();
  const dup = fakeBridge(q2.queueDir, () => 'duplicate');
  assert.equal((await runMonitor(base(q2, { runBridge: dup.fn, ...fakeClock() }))).budgetUsed, 0);
});

test('monitor.stop: presente na partida não inicia; criado durante a execução encerra', async t => {
  const q = await setup(t);
  const stop = path.join(q.queueDir, 'monitor.stop');
  fs.writeFileSync(stop, '');
  const bridge = fakeBridge(q.queueDir);
  const first = await runMonitor(base(q, { runBridge: bridge.fn, ...fakeClock() }));
  assert.deepEqual([first.outcome, first.reason, first.ticks], ['stopped', 'stop_present_at_start', 0]);
  assert.equal(fs.existsSync(path.join(q.queueDir, 'locks', 'monitor.lock')), false);
  assert.ok(fs.existsSync(stop), 'stop file never deleted');

  const q2 = await setup(t);
  const stop2 = path.join(q2.queueDir, 'monitor.stop');
  const clock = fakeClock(async () => { fs.writeFileSync(stop2, ''); });
  const second = await runMonitor(base(q2, { runBridge: bridge.fn, ...clock }));
  assert.deepEqual([second.outcome, second.ticks], ['stopped', 1]);
  assert.equal(readStatus(q2).exitReason, 'stopped');
  assert.ok(fs.existsSync(stop2));
});

test('trava: pid vivo -> already_running; pid morto -> stale_lock sem remoção; takeover assume', async t => {
  const q = await setup(t);
  const lock = path.join(q.queueDir, 'locks', 'monitor.lock');
  fs.mkdirSync(path.dirname(lock), { recursive: true });
  fs.writeFileSync(lock, JSON.stringify({ pid: process.pid, token: 'x' }));
  const bridge = fakeBridge(q.queueDir);
  assert.equal((await runMonitor(base(q, { runBridge: bridge.fn, ...fakeClock() }))).outcome, 'already_running');
  assert.equal(JSON.parse(fs.readFileSync(lock, 'utf-8')).token, 'x');

  const dead = spawn(process.execPath, ['-e', '']);
  const deadPid = dead.pid;
  await new Promise(r => dead.on('close', r));
  const staleBody = JSON.stringify({ pid: deadPid, token: 'stale' });
  fs.writeFileSync(lock, staleBody);
  assert.equal((await runMonitor(base(q, { runBridge: bridge.fn, ...fakeClock() }))).outcome, 'stale_lock');
  assert.equal(fs.readFileSync(lock, 'utf-8'), staleBody, 'stale lock preserved');

  const taken = await runMonitor(base(q, { runBridge: bridge.fn, takeoverStaleLock: true, ...fakeClock() }));
  assert.equal(taken.outcome, 'deadline');
  assert.ok(readLog(q).some(e => e.event === 'stale_lock_taken_over'));
  assert.equal(fs.existsSync(lock), false, 'own (taken over) lock released at exit');
});

test('validação de argumentos e teto de 15 minutos', async t => {
  assert.deepEqual(parseCliArgs(['--thread-id', THREAD, '--max-minutes', '15']),
    { threadId: THREAD, maxMinutes: 15, intervalSeconds: 30, maxTurns: 3, takeoverStaleLock: false });
  assert.deepEqual(parseCliArgs(['--max-minutes', '2', '--thread-id', THREAD, '--interval-seconds', '5', '--max-turns', '5', '--takeover-stale-lock']),
    { threadId: THREAD, maxMinutes: 2, intervalSeconds: 5, maxTurns: 5, takeoverStaleLock: true });
  for (const argv of [
    ['--thread-id', THREAD, '--max-minutes', '16'],
    ['--thread-id', THREAD, '--max-minutes', '0'],
    ['--thread-id', THREAD, '--max-minutes', '1.5'],
    ['--thread-id', THREAD],
    ['--thread-id', THREAD.toUpperCase(), '--max-minutes', '1'],
    ['--thread-id', THREAD, '--max-minutes', '1', '--interval-seconds', '4'],
    ['--thread-id', THREAD, '--max-minutes', '1', '--interval-seconds', '61'],
    ['--thread-id', THREAD, '--max-minutes', '1', '--max-turns', '6'],
    ['--thread-id', THREAD, '--max-minutes', '1', '--max-turns', '0'],
    ['--thread-id', THREAD, '--max-minutes', '1', '--extra', 'x'],
    ['--thread-id', THREAD, '--max-minutes', '1', '--takeover-stale-lock', '--takeover-stale-lock']
  ]) {
    assert.throws(() => parseCliArgs(argv), /invalid|usage/, argv.join(' '));
  }
  const q = await setup(t);
  await assert.rejects(runMonitor(base(q, { maxMinutes: 16 })), /max-minutes/);
  await assert.rejects(runMonitor(base(q, { queueDir: 'relativa' })), /absolute/);
  const r = await runCli(['--thread-id', THREAD, '--max-minutes', '16'], { [QUEUE_DIR_ENV]: q.queueDir });
  assert.equal(r.code, 2);
  const noQueue = await runCli(['--thread-id', THREAD, '--max-minutes', '1'], {});
  assert.equal(noQueue.code, 2);
});

function runCli(args, env, cwd) {
  return new Promise((resolve, reject) => {
    const childEnv = { ...process.env };
    delete childEnv[QUEUE_DIR_ENV];
    delete childEnv.C2F_HUB_CODEX_BIN;
    Object.assign(childEnv, { [INTERVAL_TEST_ENV]: '50' }, env);
    const child = spawn(process.execPath, [MONITOR, ...args], { env: childEnv, cwd });
    children.add(child);
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', c => { stdout += c; });
    child.stderr.on('data', c => { stderr += c; });
    child.on('error', reject);
    child.on('close', code => { children.delete(child); resolve({ code, stdout, stderr, pid: child.pid }); });
  });
}

async function waitFor(predicate, ms = 8000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (predicate()) return true;
    await sleep(25);
  }
  return predicate();
}

test('instância única com dois processos reais; monitor.stop encerra o primeiro com código 0', async t => {
  const q = await setup(t);
  const fake = makeFakeAppServer(tempDir(t, 'app'), 'ok');
  const env = { [QUEUE_DIR_ENV]: q.queueDir, ...fake.env };
  const args = ['--thread-id', THREAD, '--max-minutes', '1'];
  const first = runCli(args, env, fake.dir);
  assert.ok(await waitFor(() => fs.existsSync(path.join(q.queueDir, 'monitor', 'status.json'))));
  const second = await runCli(args, env, fake.dir);
  assert.equal(second.code, 1);
  assert.equal(JSON.parse(second.stdout.trim()).outcome, 'already_running');
  fs.writeFileSync(path.join(q.queueDir, 'monitor.stop'), '');
  const done = await first;
  assert.equal(done.code, 0, done.stderr);
  assert.equal(JSON.parse(done.stdout.trim()).outcome, 'stopped');
  assert.equal(fake.entries().length, 0, 'nothing to deliver: app server never started');
});

test('CLI ponta a ponta: queda durante o turno e reinício não duplicam turno', async t => {
  const q = await setup(t);
  const before = q.sha();
  const ch = await q.answered();
  const appDir = tempDir(t, 'app');
  const crash = makeFakeAppServer(appDir, 'kill_parent');
  const args = ['--thread-id', THREAD, '--max-minutes', '1'];
  const crashed = await runCli(args, { [QUEUE_DIR_ENV]: q.queueDir, ...crash.env }, crash.dir);
  assert.equal(crashed.stdout, '', 'monitor died during the turn');
  assert.equal(crash.count('turn/start'), 1);
  const lock = path.join(q.queueDir, 'locks', 'monitor.lock');
  assert.ok(fs.existsSync(lock));
  const lockBody = fs.readFileSync(lock, 'utf-8');

  const ok = makeFakeAppServer(appDir, 'ok');
  const env = { [QUEUE_DIR_ENV]: q.queueDir, ...ok.env };
  const stale = await runCli(args, env, ok.dir);
  assert.equal(stale.code, 1);
  assert.equal(JSON.parse(stale.stdout.trim()).outcome, 'stale_lock');
  assert.equal(fs.readFileSync(lock, 'utf-8'), lockBody, 'not removed');

  const resumed = runCli([...args, '--takeover-stale-lock'], env, ok.dir);
  assert.ok(await waitFor(() => readLog(q).some(e => e.event === 'bridge_result')));
  fs.writeFileSync(path.join(q.queueDir, 'monitor.stop'), '');
  const out = await resumed;
  assert.equal(out.code, 0, out.stderr);
  const result = JSON.parse(out.stdout.trim());
  assert.equal(result.outcome, 'stopped');
  assert.equal(result.delivered, 0);
  const bridgeLog = readLog(q).filter(e => e.event === 'bridge_result');
  assert.deepEqual(bridgeLog.map(e => [e.outcome, e.reason]), [['needs_inspection', 'record_started']]);
  // Both fakes share one call log (same directory): this is the overall count.
  assert.equal(ok.log, crash.log);
  assert.equal(ok.count('turn/start'), 1, 'exactly one turn/start overall');
  assert.equal(ok.count('initialize'), 1, 'the restart did not even open the app server');
  assert.equal((await readSignal({ task_id: q.task.taskId, nonce: ch.nonce }, q.queueDir)).status, 'emitted');
  assert.ok(readLog(q).some(e => e.event === 'stale_lock_taken_over'));
  const raw = fs.readFileSync(path.join(q.queueDir, 'monitor', 'monitor.log'), 'utf-8') + fs.readFileSync(path.join(q.queueDir, 'monitor', 'status.json'), 'utf-8');
  assert.equal(raw.includes(ch.nonce), false);
  assert.equal(q.sha(), before);
});
