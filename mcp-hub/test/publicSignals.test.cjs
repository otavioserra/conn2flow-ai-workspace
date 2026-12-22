// REQ-107 / BATCH-109: reserved signal rights at the public MCP boundary.
// mobile_reply (claude -> codex) only through the UserPromptSubmit hook; the codex
// acknowledgement only through the bridge. Temporary queues and a FAKE app server only.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { McpServer } = require('../dist/server.js');
const { queueDispatch, QUEUE_DIR_ENV } = require('../dist/tools/taskQueue.js');
const { emitSignal, readSignal } = require('../dist/tools/signals.js');
const { assertPublicEmit, assertPublicAck } = require('../dist/tools/publicSignals.js');
const { runChallengeHook } = require('../dist/challengeHook.js');
const { runBridge } = require('../dist/codexBridge.js');
const { makeFakeAppServer, THREAD } = require('./fakeAppServer.cjs');

const base = { repo: 'conn2flow-ai-workspace', req_id: 'REQ-107', batch_id: 'BATCH-109', prompt: 'Sinais reservados 109' };
const nonce = () => crypto.randomBytes(16).toString('hex');
const sleep = ms => new Promise(r => setTimeout(r, ms));

function tempDir(t, label) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `c2f-hub-109-${label}-`));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  return dir;
}

/** Points the in-process Hub at `dir` for this test and restores the previous value. */
function useQueue(t, dir) {
  const previous = process.env[QUEUE_DIR_ENV];
  t.after(() => {
    if (previous === undefined) delete process.env[QUEUE_DIR_ENV];
    else process.env[QUEUE_DIR_ENV] = previous;
  });
  if (dir === null) delete process.env[QUEUE_DIR_ENV];
  else process.env[QUEUE_DIR_ENV] = dir;
}

/** Every file under `dir` with its SHA-256: equal snapshots mean no state change at all. */
function snapshot(dir) {
  const out = {};
  const walk = rel => {
    for (const name of fs.readdirSync(path.join(dir, rel)).sort()) {
      const r = path.join(rel, name);
      const abs = path.join(dir, r);
      if (fs.statSync(abs).isDirectory()) {
        out[`${r}/`] = 'dir';
        walk(r);
      } else {
        out[r] = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex');
      }
    }
  };
  walk('');
  return out;
}

const server = new McpServer();
const call = async (name, args) => server.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
const text = res => res.result.content[0].text;
const json = res => JSON.parse(text(res));
const hook = (dir, prompt) => runChallengeHook(JSON.stringify({ prompt }), { env: { [QUEUE_DIR_ENV]: dir } });

/** The task must stay exactly as dispatched: no signal approves, claims or completes it. */
async function assertUntouched(task, dir, before) {
  const file = path.join(dir, 'tasks', `${task.taskKey}.json`);
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'), before);
  const view = json(await call('query_tasks', { task_id: task.taskId }));
  assert.equal(view.tasks.length, 1);
  assert.equal(view.tasks[0].task.status, 'dispatched');
  assert.equal(view.tasks[0].task.approval, null);
  assert.equal(view.tasks[0].task.claim, null);
  assert.deepEqual(view.tasks[0].receipts, []);
}

async function setup(t) {
  const dir = tempDir(t, 'queue');
  useQueue(t, dir);
  const task = await queueDispatch(base, dir);
  const taskFile = path.join(dir, 'tasks', `${task.taskKey}.json`);
  const before = crypto.createHash('sha256').update(fs.readFileSync(taskFile)).digest('hex');
  return { dir, task, before, signalFile: n => path.join(dir, 'signals', task.taskKey, `${n}.json`) };
}

test('esquema público: emit_signal só task_notice -> claude; ack_signal só receiver claude; sem campo de origem', async () => {
  const list = await server.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  const tools = Object.fromEntries(list.result.tools.map(tool => [tool.name, tool]));
  const emit = tools.emit_signal.inputSchema;
  const ack = tools.ack_signal.inputSchema;
  assert.deepEqual(emit.properties.code.enum, ['task_notice']);
  assert.deepEqual(emit.properties.target.enum, ['claude']);
  assert.deepEqual(emit.required, ['task_id', 'nonce', 'code', 'ttl_seconds', 'target']);
  assert.deepEqual(ack.properties.receiver.enum, ['claude']);
  assert.equal(emit.additionalProperties, false);
  assert.equal(ack.additionalProperties, false);
  for (const schema of [emit, ack]) {
    for (const forbidden of ['origin', 'role', 'source', 'sender', 'hook', 'bridge']) assert.equal(schema.properties[forbidden], undefined);
  }
  assert.equal(tools.answer_challenge, undefined);
  assert.equal(tools.read_signal, undefined);
});

test('guarda puro: recusa antes de resolver a fila (sem C2F_HUB_QUEUE_DIR a mensagem é de reserva)', async t => {
  useQueue(t, null);
  const n = nonce();
  const variants = [
    { task_id: 'task-1-abc', nonce: n, code: 'mobile_reply', ttl_seconds: 60 },
    { task_id: 'task-1-abc', nonce: n, code: 'mobile_reply', ttl_seconds: 60, target: 'codex' }
  ];
  for (const args of variants) {
    assert.throws(() => assertPublicEmit(args), /Reserved signal/);
    const res = await call('emit_signal', args);
    assert.equal(res.result.isError, true);
    assert.match(text(res), /Reserved signal/);
    assert.doesNotMatch(text(res), /C2F_HUB_QUEUE_DIR/);
  }
  assert.throws(() => assertPublicAck({ task_id: 'task-1-abc', nonce: n, receiver: 'codex' }), /Reserved acknowledgement/);
  const ack = await call('ack_signal', { task_id: 'task-1-abc', nonce: n, receiver: 'codex' });
  assert.match(text(ack), /Reserved acknowledgement/);
  // The allowed shape still needs the isolated queue.
  const allowed = await call('emit_signal', { task_id: 'task-1-abc', nonce: n, code: 'task_notice', ttl_seconds: 60, target: 'claude' });
  assert.match(text(allowed), /C2F_HUB_QUEUE_DIR is not set/);
});

test('mobile_reply público recusado com o nonce válido do desafio: fila intacta, chave livre, hook emite depois', async t => {
  const { dir, task, before, signalFile } = await setup(t);
  const opened = json(await call('open_challenge', { task_id: task.taskId, ttl_seconds: 120 }));
  const n = opened.nonce;
  const snap = snapshot(dir);

  const attempts = [
    { task_id: task.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 300 },
    { task_id: task.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 300, target: 'codex' },
    { task_id: task.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 300, target: 'claude' },
    { task_id: task.taskId, nonce: n, code: 'task_notice', ttl_seconds: 300, target: 'codex' },
    { task_id: task.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 300, target: 'codex', origin: 'hook' },
    { task_id: task.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 300, role: 'hook' },
    { task_id: task.taskId, nonce: n, code: 'task_notice', ttl_seconds: 300, target: 'claude', origin: 'hook' }
  ];
  for (const args of attempts) {
    const res = await call('emit_signal', args);
    assert.equal(res.result.isError, true, JSON.stringify(args));
    assert.match(text(res), /Reserved signal|Unexpected signal field/);
  }
  assert.deepEqual(snapshot(dir), snap, 'a recusa não cria diretório, trava nem sinal');
  assert.equal(fs.existsSync(path.join(dir, 'signals')), false);

  // The legitimate path: the hook consumes the challenge and emits with the SAME nonce.
  const out = await hook(dir, `OK ${opened.code}`);
  assert.match(out.stdout, /correlacionada/);
  const signal = JSON.parse(fs.readFileSync(signalFile(n), 'utf-8'));
  assert.deepEqual([signal.code, signal.origin, signal.target, signal.status, signal.nonce], ['mobile_reply', 'claude', 'codex', 'emitted', n]);
  assert.equal((Date.parse(signal.expiresAt) - Date.parse(signal.createdAt)) / 1000, 300);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'locks')), []);
  await assertUntouched(task, dir, before);
});

test('ACK codex público recusado mesmo com nonce válido; a ponte confirma uma vez e a repetição é duplicate', async t => {
  const { dir, task, before, signalFile } = await setup(t);
  const opened = json(await call('open_challenge', { task_id: task.taskId, ttl_seconds: 120 }));
  await hook(dir, `ok   ${opened.code.toLowerCase()}`);
  const n = opened.nonce;
  const snap = snapshot(dir);

  for (const args of [
    { task_id: task.taskId, nonce: n, receiver: 'codex' },
    { task_id: task.taskId, nonce: n, receiver: 'codex', origin: 'bridge' },
    { task_id: task.taskId, nonce: n, receiver: 'claude', origin: 'bridge' }
  ]) {
    const res = await call('ack_signal', args);
    assert.equal(res.result.isError, true, JSON.stringify(args));
    assert.match(text(res), /Reserved acknowledgement|Unexpected signal field/);
  }
  // receiver claude is public but is not the target of a mobile_reply.
  const wrongTarget = await call('ack_signal', { task_id: task.taskId, nonce: n, receiver: 'claude' });
  assert.match(text(wrongTarget), /not the target/);
  assert.deepEqual(snapshot(dir), snap, 'nenhuma recusa altera o sinal');
  assert.equal(JSON.parse(fs.readFileSync(signalFile(n), 'utf-8')).status, 'emitted');

  const appDir = tempDir(t, 'app');
  const fake = makeFakeAppServer(appDir, 'ok');
  const opts = { taskId: task.taskId, nonce: n, threadId: THREAD, timeoutSeconds: 5, queueDir: dir, codex: fake.codex };
  const first = await runBridge(opts);
  assert.equal(first.outcome, 'acked');
  const acked = JSON.parse(fs.readFileSync(signalFile(n), 'utf-8'));
  assert.equal(acked.status, 'acked');
  const second = await runBridge(opts);
  assert.equal(second.outcome, 'duplicate');
  assert.equal(fake.count('turn/start'), 1);
  assert.deepEqual(JSON.parse(fs.readFileSync(signalFile(n), 'utf-8')), acked);

  // Second answer of the same code: the challenge is spent, no second signal.
  const again = await hook(dir, `OK ${opened.code}`);
  assert.equal(again.stdout, '');
  assert.deepEqual(fs.readdirSync(path.join(dir, 'signals', task.taskKey)), [`${n}.json`]);
  await assertUntouched(task, dir, before);
});

test('task_notice e a confirmação do Claude continuam públicos; repetição idempotente; resposta a mobile_reply', async t => {
  const { dir, task, before } = await setup(t);
  const n = nonce();
  const emitted = json(await call('emit_signal', { task_id: task.taskId, nonce: n, code: 'task_notice', ttl_seconds: 120, target: 'claude' }));
  assert.deepEqual([emitted.origin, emitted.target, emitted.code, emitted.status], ['codex', 'claude', 'task_notice', 'emitted']);
  const replay = json(await call('emit_signal', { task_id: task.taskId, nonce: n, code: 'task_notice', ttl_seconds: 120, target: 'claude' }));
  assert.deepEqual(replay, emitted);
  const acked = json(await call('ack_signal', { task_id: task.taskId, nonce: n, receiver: 'claude' }));
  assert.equal(acked.status, 'acked');
  const ackReplay = json(await call('ack_signal', { task_id: task.taskId, nonce: n, receiver: 'claude' }));
  assert.equal(ackReplay.ackedAt, acked.ackedAt);

  // A Codex notice may answer the hook's mobile_reply (hop 1), once.
  const opened = json(await call('open_challenge', { task_id: task.taskId, ttl_seconds: 120 }));
  await hook(dir, `OK ${opened.code}`);
  const reply = json(await call('emit_signal', { task_id: task.taskId, nonce: nonce(), code: 'task_notice', ttl_seconds: 60, target: 'claude', reply_to: opened.nonce }));
  assert.deepEqual([reply.hop, reply.replyTo], [1, opened.nonce]);
  const twice = await call('emit_signal', { task_id: task.taskId, nonce: nonce(), code: 'task_notice', ttl_seconds: 60, target: 'claude', reply_to: opened.nonce });
  assert.match(text(twice), /already answered/);
  await assertUntouched(task, dir, before);
});

test('expiração: task_notice vencido não é confirmado; mobile_reply vencido não chega ao Codex', async t => {
  const { dir, task, before, signalFile } = await setup(t);
  const n = nonce();
  await call('emit_signal', { task_id: task.taskId, nonce: n, code: 'task_notice', ttl_seconds: 1, target: 'claude' });
  // Internal emission, as the hook does, with the shortest TTL.
  const m = nonce();
  await emitSignal({ task_id: task.taskId, nonce: m, code: 'mobile_reply', ttl_seconds: 1 }, dir);
  await sleep(1100);
  const late = await call('ack_signal', { task_id: task.taskId, nonce: n, receiver: 'claude' });
  assert.match(text(late), /expired/);
  assert.equal(JSON.parse(fs.readFileSync(signalFile(n), 'utf-8')).status, 'expired');

  const fake = makeFakeAppServer(tempDir(t, 'app'), 'ok');
  const res = await runBridge({ taskId: task.taskId, nonce: m, threadId: THREAD, timeoutSeconds: 5, queueDir: dir, codex: fake.codex });
  assert.equal(res.outcome, 'expired');
  assert.equal(fake.count('turn/start'), 0);
  // A replay of the expired public notice returns the stored record, never a renewal.
  const replay = json(await call('emit_signal', { task_id: task.taskId, nonce: n, code: 'task_notice', ttl_seconds: 1, target: 'claude' }));
  assert.equal(replay.status, 'expired');
  await assertUntouched(task, dir, before);
});

test('recuperação: queda do hook depois da emissão; a próxima resposta certa conclui sem segundo sinal nem renovação', async t => {
  const { dir, task, before, signalFile } = await setup(t);
  const opened = json(await call('open_challenge', { task_id: task.taskId, ttl_seconds: 120 }));
  let crashes = 0;
  const crashing = {
    emitSignal: async (args, queueDir) => {
      const signal = await emitSignal(args, queueDir);
      crashes += 1;
      throw new Error('simulated crash after emission');
    }
  };
  const down = await runChallengeHook(JSON.stringify({ prompt: `OK ${opened.code}` }), { env: { [QUEUE_DIR_ENV]: dir }, deps: crashing });
  assert.equal(down.stdout, '');
  assert.equal(down.exitCode, 0);
  assert.equal(crashes, 1);
  const first = JSON.parse(fs.readFileSync(signalFile(opened.nonce), 'utf-8'));
  assert.equal(first.status, 'emitted');
  // Meanwhile the public tool still cannot finish it or acknowledge it as codex.
  assert.equal((await call('emit_signal', { task_id: task.taskId, nonce: opened.nonce, code: 'mobile_reply', ttl_seconds: 300 })).result.isError, true);
  assert.equal((await call('ack_signal', { task_id: task.taskId, nonce: opened.nonce, receiver: 'codex' })).result.isError, true);

  await sleep(20);
  const up = await hook(dir, `OK ${opened.code}`);
  assert.match(up.stdout, /correlacionada/);
  const after = JSON.parse(fs.readFileSync(signalFile(opened.nonce), 'utf-8'));
  assert.deepEqual([after.createdAt, after.expiresAt], [first.createdAt, first.expiresAt]);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'signals', task.taskKey)), [`${opened.nonce}.json`]);
  assert.equal((await readSignal({ task_id: task.taskId, nonce: opened.nonce }, dir)).status, 'emitted');
  await assertUntouched(task, dir, before);
});
