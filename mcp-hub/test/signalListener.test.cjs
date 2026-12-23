// REQ-106 / BATCH-108 addendum 108B: temporary mobile-reply receiver.
// Uses temporary directories, mocked signals and a FAKE codex (node script);
// the real Codex CLI is never invoked.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const childProcess = require('node:child_process');

const {
  runListener, parseCliArgs, classifySignal, evaluateCodexOutput, buildPrompt, CODEX_ARGS
} = require('../dist/signalListener.js');
const { queueDispatch } = require('../dist/tools/taskQueue.js');

const LISTENER = path.join(__dirname, '..', 'dist', 'signalListener.js');
const TASK = 'task-1765600000000-abc123def456';
const NONCE = '0123456789abcdef0123456789abcdef';
const ACK = `ACK BATCH-108 ${TASK} NO_AUTHORIZATION`;

function tempDir(t, label) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `c2f-listener-${label}-`));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function signal(over = {}) {
  const now = Date.now();
  return {
    schema: 'c2f-hub-signal/1', taskId: TASK, taskKey: 'conn2flow-ai-workspace__REQ-106__BATCH-108__a1',
    project: 'conn2flow-ai-workspace', reqId: 'REQ-106', batchId: 'BATCH-108', attempt: 1, nonce: NONCE,
    code: 'mobile_reply', origin: 'claude', target: 'codex', status: 'emitted',
    createdAt: new Date(now - 50).toISOString(), expiresAt: new Date(now + 60000).toISOString(), ...over
  };
}

/** Mocked signals store: reads follow `sequence` (last item repeats); ack flips the stored status. */
function mockSignals(sequence) {
  const state = { reads: 0, acks: [], acked: null };
  const api = {
    async readSignal(args, queueDir) {
      assert.deepEqual(args, { task_id: TASK, nonce: NONCE });
      assert.ok(path.isAbsolute(queueDir));
      state.reads += 1;
      if (state.acked) return state.acked;
      const item = sequence[Math.min(state.reads - 1, sequence.length - 1)];
      if (item instanceof Error) throw item;
      return typeof item === 'function' ? item() : item;
    },
    async ackSignal(args) {
      state.acks.push(args);
      state.acked = { ...signal(), status: 'acked', ackedAt: new Date().toISOString() };
      return state.acked;
    }
  };
  return { api, state };
}

/** Fake codex: logs argv/stdin/env and answers according to `kind`. */
function fakeCodex(t, kind) {
  const dir = tempDir(t, 'codex');
  const log = path.join(dir, 'calls.jsonl');
  const script = path.join(dir, 'fake-codex.cjs');
  fs.writeFileSync(script, `
const fs = require('node:fs');
let input = '';
process.stdin.setEncoding('utf-8');
process.stdin.on('data', c => { input += c; });
process.stdin.on('end', () => {
  fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify({ argv: process.argv.slice(2), stdin: input, queueEnv: process.env.C2F_HUB_QUEUE_DIR || null }) + '\\n');
  const kind = ${JSON.stringify(kind)};
  const m = input.match(/ACK BATCH-\\d+ task-\\d+-[a-z0-9]+ NO_AUTHORIZATION/);
  const ack = m ? m[0] : 'missing';
  const out = e => process.stdout.write(JSON.stringify(e) + '\\n');
  if (kind === 'hang') { setInterval(() => {}, 1000); return; }
  if (kind === 'exit1') { process.exit(1); }
  out({ type: 'thread.started', thread_id: 't1' });
  out({ type: 'turn.started' });
  out({ type: 'item.completed', item: { id: 'r0', type: 'reasoning', text: 'x' } });
  if (kind === 'tool') out({ type: 'item.completed', item: { id: 'c0', type: 'command_execution', command: 'ls', status: 'completed' } });
  out({ type: 'item.completed', item: { id: 'm0', type: 'agent_message', text: kind === 'wrong' ? ack + ' APPROVED' : ack } });
  out({ type: 'turn.completed', usage: {} });
});
`);
  return {
    codex: { command: process.execPath, prefixArgs: [script] },
    calls: () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf-8').trim().split('\n').map(l => JSON.parse(l)) : [])
  };
}

/** Replaces a function of a module during the test. */
function patch(t, target, name, replacement) {
  const real = target[name];
  target[name] = replacement(real);
  const restore = () => { target[name] = real; };
  t.after(restore);
  return restore;
}

const block = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** Runs the action and tells how long the system held it in single file calls (over 50 ms), which nobody can interrupt. */
async function holding(t, action) {
  let held = 0;
  const restore = ['mkdirSync', 'openSync', 'writeSync', 'closeSync', 'readFileSync', 'unlinkSync'].map(name => patch(t, fs, name, real => (...args) => {
    const from = performance.now();
    try { return real(...args); } finally { const spent = performance.now() - from; if (spent > 50) held += spent; }
  }));
  const started = performance.now();
  try {
    const result = await action();
    return { result, held, elapsed: performance.now() - started };
  } finally {
    restore.reverse().forEach(undo => undo());
  }
}

const opts = (queueDir, extra) => ({ taskId: TASK, nonce: NONCE, timeoutSeconds: 5, queueDir, pollMs: 20, ...extra });

test('sucesso: aguarda o sinal, inicia um codex com prompt fixo, aceita o ACK exato e confirma', async t => {
  const queueDir = tempDir(t, 'queue');
  const { api, state } = mockSignals([null, null, () => signal()]);
  const fake = fakeCodex(t, 'ok');
  const result = await runListener(opts(queueDir, { signals: api, codex: fake.codex }));

  assert.equal(result.outcome, 'acked');
  assert.equal(result.batchId, 'BATCH-108');
  assert.ok(result.latencyMs >= 0 && result.codexMs >= 0 && typeof result.deliveryMs === 'number');
  assert.deepEqual(state.acks, [{ task_id: TASK, nonce: NONCE, receiver: 'codex' }]);
  const calls = fake.calls();
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].argv, [...CODEX_ARGS]);
  assert.equal(calls[0].stdin, buildPrompt('BATCH-108', TASK));
  assert.equal(calls[0].queueEnv, null);
  assert.ok(!calls[0].stdin.includes(NONCE) && !calls[0].stdin.includes(queueDir));
  assert.ok(!JSON.stringify(result).includes(NONCE));
  assert.deepEqual(fs.readdirSync(path.join(queueDir, 'locks')), []);

  // Second run on the same signal: duplicate, nothing started.
  const again = await runListener(opts(queueDir, { signals: api, codex: fake.codex }));
  assert.equal(again.outcome, 'duplicate');
  assert.equal(fake.calls().length, 1);
  assert.equal(state.acks.length, 1);
});

test('duplicado, expirado ou adulterado: nada é iniciado nem confirmado', async t => {
  const queueDir = tempDir(t, 'queue');
  const fake = fakeCodex(t, 'ok');
  const past = Date.now() - 120000;
  const cases = [
    ['duplicate', signal({ status: 'acked', ackedAt: new Date().toISOString() })],
    ['expired', signal({ status: 'expired' })],
    ['expired', signal({ createdAt: new Date(past).toISOString(), expiresAt: new Date(past + 1000).toISOString() })],
    ['invalid_signal', signal({ nonce: 'f'.repeat(32) })],
    ['invalid_signal', signal({ target: 'claude' })],
    ['invalid_signal', signal({ batchId: 'BATCH-108; rm -rf' })],
    ['invalid_signal', signal({ taskKey: 'outro__REQ-106__BATCH-108__a1' })],
    ['invalid_signal', signal({ expiresAt: new Date(Date.now() + 600000).toISOString() })],
    ['invalid_signal', new Error('corrupted')]
  ];
  for (const [expected, value] of cases) {
    const { api, state } = mockSignals([value]);
    const result = await runListener(opts(queueDir, { signals: api, codex: fake.codex }));
    assert.equal(result.outcome, expected, JSON.stringify(value));
    assert.equal(state.acks.length, 0);
  }
  assert.equal(fake.calls().length, 0);
});

test('saídas recusadas do codex: falha, outra ação ou mensagem diferente não confirmam', async t => {
  const queueDir = tempDir(t, 'queue');
  for (const [kind, reason] of [['exit1', 'exit_nonzero'], ['tool', 'forbidden_item'], ['wrong', 'unexpected_message']]) {
    const { api, state } = mockSignals([() => signal()]);
    const fake = fakeCodex(t, kind);
    const result = await runListener(opts(queueDir, { signals: api, codex: fake.codex }));
    assert.equal(result.outcome, 'codex_rejected', kind);
    assert.equal(result.reason, reason);
    assert.equal(state.acks.length, 0);
    assert.equal(fake.calls().length, 1);
  }
  const { api } = mockSignals([() => signal()]);
  const missing = await runListener(opts(queueDir, { signals: api, codex: { command: path.join(queueDir, 'nao-existe.exe'), prefixArgs: [] } }));
  assert.equal(missing.outcome, 'codex_rejected');
  assert.equal(missing.reason, 'spawn_error');
});

test('limite total: sem sinal termina no prazo; codex travado é encerrado dentro do mesmo prazo', async t => {
  const queueDir = tempDir(t, 'queue');
  const fake = fakeCodex(t, 'hang');

  const idle = mockSignals([null]);
  let started = Date.now();
  const none = await runListener(opts(queueDir, { signals: idle.api, codex: fake.codex, timeoutSeconds: 1 }));
  assert.equal(none.outcome, 'timeout');
  assert.ok(Date.now() - started < 1600);
  assert.equal(fake.calls().length, 0);

  const hung = mockSignals([() => signal()]);
  // The system may hold this process for the whole second before the codex is started (next test). Then there is
  // nothing stuck to end: only in that case the scenario is set up again. Every round has to respect the limit.
  let run;
  for (let round = 1; round <= 5; round += 1) {
    run = await holding(t, () => runListener(opts(queueDir, { signals: hung.api, codex: fake.codex, timeoutSeconds: 1 })));
    assert.deepEqual([run.result.outcome, run.result.reason], ['timeout', 'timeout']);
    assert.ok(run.elapsed - run.held < 1600, `${run.elapsed} ms, ${run.held} ms retidos pelo sistema`);
    if (run.result.codexMs !== undefined) break;
  }
  assert.equal(typeof run.result.codexMs, 'number', 'o codex travado foi iniciado');
  assert.equal(hung.state.acks.length, 0);
});

test('limite total: se o sistema retém a criação do lock até o prazo, o codex não é iniciado e o motivo é informado', async t => {
  const queueDir = tempDir(t, 'queue');
  const fake = fakeCodex(t, 'ok');
  const { api, state } = mockSignals([() => signal()]);
  patch(t, fs, 'mkdirSync', real => (dir, ...rest) => { if (String(dir).startsWith(queueDir)) block(1100); return real(dir, ...rest); });
  const result = await runListener(opts(queueDir, { signals: api, codex: fake.codex, timeoutSeconds: 1 }));
  assert.deepEqual([result.outcome, result.reason, result.codexMs], ['timeout', 'timeout', undefined]);
  assert.equal(fake.calls().length, 0);
  assert.equal(state.acks.length, 0);
  assert.deepEqual(fs.readdirSync(path.join(queueDir, 'locks')), []);
});

test('limite total: o tempo gasto para iniciar o processo conta no prazo', async t => {
  const queueDir = tempDir(t, 'queue');
  const fake = fakeCodex(t, 'hang');
  const { api } = mockSignals([() => signal()]);
  patch(t, childProcess, 'spawn', real => (...args) => { const child = real(...args); block(1500); return child; });
  const { result, held, elapsed } = await holding(t, () => runListener(opts(queueDir, { signals: api, codex: fake.codex, timeoutSeconds: 2 })));
  assert.deepEqual([result.outcome, result.reason], ['timeout', 'timeout']);
  assert.ok(elapsed - held < 2600, `${elapsed} ms`);
});

test('lock: lock alheio ou órfão impede consumo e é preservado; execuções simultâneas consomem uma vez', async t => {
  const queueDir = tempDir(t, 'queue');
  const fake = fakeCodex(t, 'ok');
  const lockFile = path.join(queueDir, 'locks', `listener__${TASK}__${NONCE}.lock`);
  fs.mkdirSync(path.dirname(lockFile), { recursive: true });
  fs.writeFileSync(lockFile, '99999 alheio\n');
  const blocked = mockSignals([() => signal()]);
  const result = await runListener(opts(queueDir, { signals: blocked.api, codex: fake.codex }));
  assert.equal(result.outcome, 'locked');
  assert.equal(fs.readFileSync(lockFile, 'utf-8'), '99999 alheio\n');
  assert.equal(fake.calls().length, 0);
  fs.unlinkSync(lockFile);

  const shared = mockSignals([() => signal()]);
  const results = await Promise.all([1, 2, 3].map(() => runListener(opts(queueDir, { signals: shared.api, codex: fake.codex }))));
  assert.equal(results.filter(r => r.outcome === 'acked').length, 1, JSON.stringify(results));
  assert.ok(results.every(r => ['acked', 'locked', 'duplicate'].includes(r.outcome)));
  assert.equal(fake.calls().length, 1);
  assert.equal(shared.state.acks.length, 1);
});

test('validação estrita de argumentos e do sinal', async t => {
  assert.deepEqual(parseCliArgs(['--task-id', TASK, '--nonce', NONCE, '--timeout-seconds', '300']), { taskId: TASK, nonce: NONCE, timeoutSeconds: 300 });
  for (const argv of [
    ['--task-id', TASK, '--nonce', NONCE.toUpperCase(), '--timeout-seconds', '5'],
    ['--task-id', TASK, '--nonce', NONCE.slice(1), '--timeout-seconds', '5'],
    ['--task-id', 'task-1;x', '--nonce', NONCE, '--timeout-seconds', '5'],
    ['--task-id', TASK, '--nonce', NONCE, '--timeout-seconds', '0'],
    ['--task-id', TASK, '--nonce', NONCE, '--timeout-seconds', '301'],
    ['--task-id', TASK, '--nonce', NONCE, '--timeout-seconds', '1.5'],
    ['--task-id', TASK, '--nonce', NONCE],
    ['--task-id', TASK, '--nonce', NONCE, '--timeout-seconds', '5', '--prompt', 'x']
  ]) {
    assert.throws(() => parseCliArgs(argv), /invalid|usage/, argv.join(' '));
  }
  await assert.rejects(runListener({ taskId: TASK, nonce: NONCE, timeoutSeconds: 5, queueDir: 'relativo' }), /absolute/);
  assert.equal(classifySignal(signal(), TASK, NONCE, Date.now()), 'valid');
  assert.equal(classifySignal(null, TASK, NONCE, Date.now()), 'invalid');
  assert.equal(evaluateCodexOutput('{"type":"turn.completed"}\n', ACK).ok, false);
  assert.equal(evaluateCodexOutput('texto livre\n', ACK).reason, 'unparseable_output');
  assert.equal(evaluateCodexOutput(`{"type":"item.completed","item":{"type":"agent_message","text":"${ACK}"}}\n{"type":"turn.failed"}\n`, ACK).reason, 'codex_error');
  assert.equal(evaluateCodexOutput(`{"type":"item.completed","item":{"type":"agent_message","text":"${ACK}"}}\n{"type":"turn.completed"}\n`, ACK).ok, true);
});

function runCli(args, env) {
  return new Promise((resolve, reject) => {
    const child = childProcess.spawn(process.execPath, [LISTENER, ...args], { env });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', c => { stdout += c; });
    child.stderr.on('data', c => { stderr += c; });
    child.on('error', reject);
    child.on('close', code => resolve({ code, stdout, stderr }));
  });
}

test('CLI: exige fila isolada absoluta e termina no prazo sem sinal (readSignal real)', async t => {
  const queueDir = tempDir(t, 'queue');
  const env = { ...process.env };
  delete env.C2F_HUB_QUEUE_DIR;
  const args = ['--task-id', TASK, '--nonce', NONCE, '--timeout-seconds', '1'];

  const noQueue = await runCli(args, env);
  assert.equal(noQueue.code, 2);
  assert.equal(noQueue.stdout, '');
  assert.match(noQueue.stderr, /C2F_HUB_QUEUE_DIR must be set/);

  const relative = await runCli(args, { ...env, C2F_HUB_QUEUE_DIR: 'fila-relativa' });
  assert.equal(relative.code, 2);
  assert.ok(!relative.stderr.includes('fila-relativa'));

  const badNonce = await runCli(['--task-id', TASK, '--nonce', 'ABC', '--timeout-seconds', '1'], { ...env, C2F_HUB_QUEUE_DIR: queueDir });
  assert.equal(badNonce.code, 2);

  // Nonexistent task in the isolated queue: real readSignal refuses it.
  const unknown = await runCli(args, { ...env, C2F_HUB_QUEUE_DIR: queueDir });
  assert.notEqual(unknown.code, 0, unknown.stderr);
  const unknownLine = JSON.parse(unknown.stdout.trim());
  assert.equal(unknownLine.outcome, 'invalid_signal');
  assert.equal(unknownLine.taskId, TASK);
  assert.ok(!unknown.stdout.includes(NONCE));

  // Real task created in the temporary queue, but no signal emitted: waits until timeout.
  const task = await queueDispatch(
    { repo: 'conn2flow-ai-workspace', req_id: 'REQ-106', batch_id: 'BATCH-108', prompt: 'Escuta temporária do piloto 108B' },
    queueDir
  );
  const taskFile = path.join(queueDir, 'tasks', `${task.taskKey}.json`);
  const before = fs.readFileSync(taskFile, 'utf-8');
  const started = Date.now();
  const idle = await runCli(['--task-id', task.taskId, '--nonce', NONCE, '--timeout-seconds', '1'], { ...env, C2F_HUB_QUEUE_DIR: queueDir });
  assert.equal(idle.code, 1, idle.stderr);
  assert.ok(Date.now() - started < 5000);
  const line = JSON.parse(idle.stdout.trim());
  assert.equal(line.outcome, 'timeout');
  assert.equal(line.taskId, task.taskId);
  assert.ok(!idle.stdout.includes(NONCE));
  assert.equal(fs.readFileSync(taskFile, 'utf-8'), before);
  assert.equal(fs.existsSync(path.join(queueDir, 'signals', task.taskKey)), false);
});
