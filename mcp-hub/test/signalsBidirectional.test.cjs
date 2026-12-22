// REQ-106 / BATCH-108 adendo 108C: signals in both directions with a bounded reply chain.
// Temporary directories only; the task record must stay byte-for-byte unchanged.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { queueDispatch } = require('../dist/tools/taskQueue.js');
const { emitSignal, ackSignal, readSignal, SIGNAL_SCHEMA } = require('../dist/tools/signals.js');
const { classifySignal } = require('../dist/signalListener.js');
const { McpServer } = require('../dist/server.js');

const base = { repo: 'conn2flow-ai-workspace', req_id: 'REQ-106', batch_id: 'BATCH-108', prompt: 'Sinais bidirecionais 108C' };

function tempQueue(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-hub-signals2-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

const nonce = () => crypto.randomBytes(16).toString('hex');
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const taskFile = (queueDir, task) => path.join(queueDir, 'tasks', `${task.taskKey}.json`);
const signalFile = (queueDir, task, n) => path.join(queueDir, 'signals', task.taskKey, `${n}.json`);

test('sentidos fechados: codex recebe só mobile_reply, claude recebe só task_notice', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const before = sha(taskFile(queueDir, task));

  const toCodex = await emitSignal({ task_id: task.taskId, nonce: nonce(), code: 'mobile_reply', ttl_seconds: 60 }, queueDir);
  assert.deepEqual([toCodex.origin, toCodex.target, toCodex.code, toCodex.hop, toCodex.replyTo], ['claude', 'codex', 'mobile_reply', 0, undefined]);
  const explicit = await emitSignal({ task_id: task.taskId, nonce: nonce(), code: 'mobile_reply', ttl_seconds: 60, target: 'codex' }, queueDir);
  assert.equal(explicit.origin, 'claude');

  const toClaude = await emitSignal({ task_id: task.taskId, nonce: nonce(), code: 'task_notice', ttl_seconds: 60, target: 'claude' }, queueDir);
  assert.deepEqual([toClaude.schema, toClaude.origin, toClaude.target, toClaude.code, toClaude.hop], [SIGNAL_SCHEMA, 'codex', 'claude', 'task_notice', 0]);

  for (const [args, pattern] of [
    [{ code: 'task_notice' }, /Invalid code/],
    [{ code: 'task_notice', target: 'codex' }, /Invalid code/],
    [{ code: 'mobile_reply', target: 'claude' }, /Invalid code/],
    [{ code: 'approve', target: 'claude' }, /Invalid code/],
    [{ code: 'mobile_reply', target: 'human' }, /Invalid target/],
    [{ code: 'mobile_reply', target: 1 }, /Invalid target/]
  ]) {
    await assert.rejects(emitSignal({ task_id: task.taskId, nonce: nonce(), ttl_seconds: 60, ...args }, queueDir), pattern, JSON.stringify(args));
  }
  // The task_notice receiver (Claude side) is not the Codex listener.
  assert.equal(classifySignal(toClaude, task.taskId, toClaude.nonce, Date.now()), 'invalid');
  assert.equal(classifySignal(toCodex, task.taskId, toCodex.nonce, Date.now()), 'valid');
  assert.equal(sha(taskFile(queueDir, task)), before);
});

test('ACK: receiver precisa ser o target do sinal; a confirmação não cria sinal', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const nClaude = nonce();
  const nCodex = nonce();
  await emitSignal({ task_id: task.taskId, nonce: nClaude, code: 'task_notice', ttl_seconds: 60, target: 'claude' }, queueDir);
  await emitSignal({ task_id: task.taskId, nonce: nCodex, code: 'mobile_reply', ttl_seconds: 60 }, queueDir);

  await assert.rejects(ackSignal({ task_id: task.taskId, nonce: nClaude, receiver: 'codex' }, queueDir), /Invalid receiver: 'codex' is not the target/);
  await assert.rejects(ackSignal({ task_id: task.taskId, nonce: nCodex, receiver: 'claude' }, queueDir), /Invalid receiver: 'claude' is not the target/);
  await assert.rejects(ackSignal({ task_id: task.taskId, nonce: nClaude, receiver: 'human' }, queueDir), /Invalid receiver/);
  assert.equal((await readSignal({ task_id: task.taskId, nonce: nClaude }, queueDir)).status, 'emitted');

  const files = () => fs.readdirSync(path.join(queueDir, 'signals', task.taskKey)).sort();
  const listing = files();
  const acked = await ackSignal({ task_id: task.taskId, nonce: nClaude, receiver: 'claude' }, queueDir);
  assert.equal(acked.status, 'acked');
  assert.equal((await ackSignal({ task_id: task.taskId, nonce: nClaude, receiver: 'claude' }, queueDir)).ackedAt, acked.ackedAt);
  assert.deepEqual(files(), listing, 'ack never creates a signal');
});

test('compatibilidade: registro antigo sem hop/replyTo continua válido, confirmável e respondível', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const n = nonce();
  await emitSignal({ task_id: task.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 60 }, queueDir);
  const file = signalFile(queueDir, task, n);
  const legacy = JSON.parse(fs.readFileSync(file, 'utf-8'));
  delete legacy.hop;
  delete legacy.replyTo;
  fs.writeFileSync(file, JSON.stringify(legacy, null, 2));

  const view = await readSignal({ task_id: task.taskId, nonce: n }, queueDir);
  assert.equal(view.hop, undefined);
  assert.equal(classifySignal(view, task.taskId, n, Date.now()), 'valid');
  const replay = await emitSignal({ task_id: task.taskId, nonce: n, code: 'mobile_reply', ttl_seconds: 60 }, queueDir);
  assert.deepEqual(replay, legacy);
  assert.equal((await ackSignal({ task_id: task.taskId, nonce: n, receiver: 'codex' }, queueDir)).status, 'acked');

  const reply = await emitSignal({ task_id: task.taskId, nonce: nonce(), code: 'task_notice', ttl_seconds: 60, target: 'claude', reply_to: n }, queueDir);
  assert.deepEqual([reply.hop, reply.replyTo], [1, n]);

  // Strict reading still rejects unknown fields and inconsistent hop/replyTo.
  const original = fs.readFileSync(file, 'utf-8');
  for (const patch of [{ hop: 2 }, { hop: 0, replyTo: nonce() }, { replyTo: nonce() }, { hop: 1 }, { hop: 1, replyTo: n }, { origin: 'claude', target: 'claude' }, { code: 'task_notice' }, { text: 'livre' }]) {
    fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(original), ...patch }));
    await assert.rejects(readSignal({ task_id: task.taskId, nonce: n }, queueDir), /divergent content/, JSON.stringify(patch));
  }
  fs.writeFileSync(file, original);
});

test('reply_to: sentido oposto, mesma tarefa, hop máximo 1 e resposta única', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const other = await queueDispatch({ ...base, req_id: 'REQ-107' }, queueDir);
  const before = sha(taskFile(queueDir, task));
  const notice = nonce();
  await emitSignal({ task_id: task.taskId, nonce: notice, code: 'task_notice', ttl_seconds: 60, target: 'claude' }, queueDir);
  const sameDirection = nonce();
  await emitSignal({ task_id: task.taskId, nonce: sameDirection, code: 'task_notice', ttl_seconds: 60, target: 'claude' }, queueDir);

  // Same direction is refused.
  await assert.rejects(
    emitSignal({ task_id: task.taskId, nonce: nonce(), code: 'task_notice', ttl_seconds: 60, target: 'claude', reply_to: notice }, queueDir),
    /opposite direction/
  );
  // Different task (the nonce does not exist there) is refused.
  await assert.rejects(
    emitSignal({ task_id: other.taskId, nonce: nonce(), code: 'mobile_reply', ttl_seconds: 60, reply_to: notice }, queueDir),
    /reply_to signal not found/
  );
  await assert.rejects(
    emitSignal({ task_id: task.taskId, nonce: nonce(), code: 'mobile_reply', ttl_seconds: 60, reply_to: nonce() }, queueDir),
    /reply_to signal not found/
  );
  for (const bad of ['ABC', notice.toUpperCase(), 7]) {
    await assert.rejects(
      emitSignal({ task_id: task.taskId, nonce: nonce(), code: 'mobile_reply', ttl_seconds: 60, reply_to: bad }, queueDir),
      /Invalid reply_to/
    );
  }
  const selfNonce = nonce();
  await assert.rejects(
    emitSignal({ task_id: task.taskId, nonce: selfNonce, code: 'mobile_reply', ttl_seconds: 60, reply_to: selfNonce }, queueDir),
    /Invalid reply_to/
  );

  // A valid reply: hop 1, idempotent on identical repetition.
  const replyNonce = nonce();
  const reply = await emitSignal({ task_id: task.taskId, nonce: replyNonce, code: 'mobile_reply', ttl_seconds: 60, reply_to: notice }, queueDir);
  assert.deepEqual([reply.origin, reply.target, reply.hop, reply.replyTo], ['claude', 'codex', 1, notice]);
  assert.deepEqual(await emitSignal({ task_id: task.taskId, nonce: replyNonce, code: 'mobile_reply', ttl_seconds: 60, reply_to: notice }, queueDir), reply);
  // Same nonce without reply_to is divergent content.
  await assert.rejects(
    emitSignal({ task_id: task.taskId, nonce: replyNonce, code: 'mobile_reply', ttl_seconds: 60 }, queueDir),
    /different content/
  );
  // Second answer to the same signal with another nonce is refused.
  await assert.rejects(
    emitSignal({ task_id: task.taskId, nonce: nonce(), code: 'mobile_reply', ttl_seconds: 60, reply_to: notice }, queueDir),
    /already answered/
  );
  // Answering a reply (hop 1) is refused: no ping-pong.
  await assert.rejects(
    emitSignal({ task_id: task.taskId, nonce: nonce(), code: 'task_notice', ttl_seconds: 60, target: 'claude', reply_to: replyNonce }, queueDir),
    /hop limit is 1/
  );
  // The acknowledgement of the reply creates nothing new.
  const count = fs.readdirSync(path.join(queueDir, 'signals', task.taskKey)).length;
  await ackSignal({ task_id: task.taskId, nonce: replyNonce, receiver: 'codex' }, queueDir);
  assert.equal(fs.readdirSync(path.join(queueDir, 'signals', task.taskKey)).length, count);
  assert.equal(sha(taskFile(queueDir, task)), before);
  assert.deepEqual(fs.readdirSync(path.join(queueDir, 'locks')), []);
});

test('reply_to concorrente: várias respostas distintas ao mesmo sinal, só uma é aceita', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const notice = nonce();
  await emitSignal({ task_id: task.taskId, nonce: notice, code: 'task_notice', ttl_seconds: 60, target: 'claude' }, queueDir);
  const results = await Promise.allSettled(Array.from({ length: 6 }, () =>
    emitSignal({ task_id: task.taskId, nonce: nonce(), code: 'mobile_reply', ttl_seconds: 60, reply_to: notice }, queueDir)));
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  for (const r of results.filter(r => r.status === 'rejected')) assert.match(r.reason.message, /already answered/);
  assert.equal(fs.readdirSync(path.join(queueDir, 'signals', task.taskKey)).length, 2);
});

test('MCP: emit_signal público só task_notice -> claude com reply_to; ack_signal só claude; esquema fechado (REQ-107)', async t => {
  const server = new McpServer();
  const list = await server.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  const tools = Object.fromEntries(list.result.tools.map(tool => [tool.name, tool]));
  assert.deepEqual(tools.emit_signal.inputSchema.properties.target.enum, ['claude']);
  assert.deepEqual(tools.emit_signal.inputSchema.properties.code.enum, ['task_notice']);
  assert.ok(tools.emit_signal.inputSchema.properties.reply_to);
  assert.deepEqual(tools.emit_signal.inputSchema.required, ['task_id', 'nonce', 'code', 'ttl_seconds', 'target']);
  assert.deepEqual(tools.ack_signal.inputSchema.properties.receiver.enum, ['claude']);
  assert.equal(tools.emit_signal.inputSchema.additionalProperties, false);
  assert.equal(tools.ack_signal.inputSchema.additionalProperties, false);
  assert.equal(tools.answer_challenge, undefined);
});
