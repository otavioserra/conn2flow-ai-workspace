// REQ-106 / BATCH-108 addendum 108C-C3: Claude Code channel of the Hub.
// Real child processes of dist/channel.js driven by a fake stdio client; temporary queues only.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const { queueDispatch, QUEUE_DIR_ENV } = require('../dist/tools/taskQueue.js');
const { emitSignal, readSignal, listSignals } = require('../dist/tools/signals.js');
const { EVENT_CONTENT, CHANNEL_INSTRUCTIONS, PROJECT_ENV, INTERVAL_ENV } = require('../dist/channel.js');

const CHANNEL = path.join(__dirname, '..', 'dist', 'channel.js');
const PROJECT = 'conn2flow-ai-workspace';
const PROMPT = 'TEXTO-SECRETO-DA-TAREFA nunca deve sair pelo canal';
const children = new Set();

function tempQueue(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-hub-channel-'));
  t.after(async () => {
    for (const child of children) child.kill();
    await new Promise(r => setTimeout(r, 100));
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  return dir;
}

const nonce = () => crypto.randomBytes(16).toString('hex');
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Starts a channel child process with a line-oriented fake client. */
function startChannel(env) {
  const childEnv = { ...process.env };
  delete childEnv[QUEUE_DIR_ENV];
  delete childEnv[PROJECT_ENV];
  Object.assign(childEnv, { [INTERVAL_ENV]: '50' }, env);
  const child = spawn(process.execPath, [CHANNEL], { env: childEnv });
  children.add(child);
  const messages = [];
  let buffer = '';
  let stderr = '';
  child.stdout.setEncoding('utf-8');
  child.stdout.on('data', chunk => {
    buffer += chunk;
    let i;
    while ((i = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, i);
      buffer = buffer.slice(i + 1);
      if (line.trim()) messages.push(JSON.parse(line));
    }
  });
  child.stderr.on('data', c => { stderr += c; });
  const exited = new Promise(resolve => child.on('close', code => { children.delete(child); resolve(code); }));
  let nextId = 1;
  const api = {
    child, messages, exited,
    stderr: () => stderr,
    send: msg => child.stdin.write(`${JSON.stringify(msg)}\n`),
    events: () => messages.filter(m => m.method === 'notifications/claude/channel'),
    async request(method, params) {
      const id = nextId++;
      api.send({ jsonrpc: '2.0', id, method, params });
      const until = Date.now() + 5000;
      while (Date.now() < until) {
        const found = messages.find(m => m.id === id);
        if (found) return found;
        await sleep(10);
      }
      throw new Error(`no response to ${method}`);
    },
    async handshake() {
      const init = await api.request('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'fake', version: '0' } });
      api.send({ jsonrpc: '2.0', method: 'notifications/initialized' });
      return init;
    },
    async close() {
      child.stdin.end();
      return exited;
    }
  };
  return api;
}

async function waitFor(predicate, ms = 3000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (predicate()) return true;
    await sleep(20);
  }
  return predicate();
}

async function setup(t) {
  const queueDir = tempQueue(t);
  const task = await queueDispatch({ repo: PROJECT, req_id: 'REQ-106', batch_id: 'BATCH-108', prompt: PROMPT }, queueDir);
  const taskFile = path.join(queueDir, 'tasks', `${task.taskKey}.json`);
  const sha = () => crypto.createHash('sha256').update(fs.readFileSync(taskFile)).digest('hex');
  const notice = async (over = {}, t2 = task) => {
    const n = nonce();
    await emitSignal({ task_id: t2.taskId, nonce: n, code: 'task_notice', ttl_seconds: 60, target: 'claude', ...over }, queueDir);
    return n;
  };
  return { queueDir, task, sha, notice, env: { [QUEUE_DIR_ENV]: queueDir, [PROJECT_ENV]: PROJECT } };
}

test('handshake: capability exata, instructions fixas e só channel_ack; nada antes de initialized', async t => {
  const q = await setup(t);
  await q.notice();
  const ch = startChannel(q.env);
  const init = await ch.request('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'fake', version: '0' } });
  assert.deepEqual(init.result.capabilities, { experimental: { 'claude/channel': {} }, tools: {} });
  assert.equal(init.result.protocolVersion, '2024-11-05');
  assert.deepEqual(init.result.serverInfo, { name: 'conn2flow-channel', version: '1.0.0' });
  assert.equal(init.result.instructions, CHANNEL_INSTRUCTIONS);
  const tools = await ch.request('tools/list', {});
  assert.deepEqual(tools.result.tools.map(x => x.name), ['channel_ack']);
  assert.equal(tools.result.tools[0].inputSchema.additionalProperties, false);
  await sleep(300);
  assert.equal(ch.events().length, 0, 'no event before notifications/initialized');
  assert.equal(fs.existsSync(path.join(q.queueDir, 'deliveries')), false);
  ch.send({ jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.ok(await waitFor(() => ch.events().length === 1));
  assert.equal(await ch.close(), 0);
});

test('evento bem formado, filtrado por projeto, sentido e prazo; sem texto da tarefa', async t => {
  const q = await setup(t);
  const before = q.sha();
  const good = await q.notice();
  const otherProject = await queueDispatch({ repo: 'outro-projeto', req_id: 'REQ-106', batch_id: 'BATCH-108', prompt: PROMPT }, q.queueDir);
  await q.notice({}, otherProject);
  await emitSignal({ task_id: q.task.taskId, nonce: nonce(), code: 'mobile_reply', ttl_seconds: 60 }, q.queueDir);
  await q.notice({ ttl_seconds: 1 });
  await sleep(1100);

  const ch = startChannel(q.env);
  await ch.handshake();
  assert.ok(await waitFor(() => ch.events().length >= 1));
  await sleep(300);
  const events = ch.events();
  assert.equal(events.length, 1, JSON.stringify(events));
  const ev = events[0];
  assert.deepEqual(Object.keys(ev).sort(), ['jsonrpc', 'method', 'params']);
  assert.equal(ev.jsonrpc, '2.0');
  assert.equal(ev.id, undefined);
  assert.equal(ev.params.content, EVENT_CONTENT);
  assert.deepEqual(ev.params.meta, {
    task_id: q.task.taskId, req_id: 'REQ-106', batch_id: 'BATCH-108', attempt: '1', nonce: good, code: 'task_notice'
  });
  for (const [k, v] of Object.entries(ev.params.meta)) {
    assert.match(k, /^[A-Za-z0-9_]+$/);
    assert.equal(typeof v, 'string');
  }
  const raw = JSON.stringify(ch.messages);
  assert.equal(raw.includes('TEXTO-SECRETO'), false, 'task prompt never leaves');
  assert.equal(raw.includes(q.queueDir.replace(/\\/g, '\\\\')), false);
  assert.deepEqual(fs.readdirSync(path.join(q.queueDir, 'deliveries')), [q.task.taskKey]);
  assert.equal(q.sha(), before);
  await ch.close();
});

test('um envio por sinal com dois processos concorrentes; reinício não reenvia', async t => {
  const q = await setup(t);
  const n1 = await q.notice();
  const n2 = await q.notice();
  const a = startChannel(q.env);
  const b = startChannel(q.env);
  await Promise.all([a.handshake(), b.handshake()]);
  assert.ok(await waitFor(() => a.events().length + b.events().length >= 2));
  await sleep(400);
  const all = [...a.events(), ...b.events()].map(e => e.params.meta.nonce).sort();
  assert.deepEqual(all, [n1, n2].sort());
  await Promise.all([a.close(), b.close()]);

  const c = startChannel(q.env);
  await c.handshake();
  await sleep(400);
  assert.equal(c.events().length, 0, 'restart does not re-push');
  const n3 = await q.notice();
  assert.ok(await waitFor(() => c.events().length === 1), 'new signal picked up by the periodic reconcile');
  assert.equal(c.events()[0].params.meta.nonce, n3);
  const record = JSON.parse(fs.readFileSync(path.join(q.queueDir, 'deliveries', q.task.taskKey, `${n3}.json`), 'utf-8'));
  assert.deepEqual(Object.keys(record).sort(), ['nonce', 'pid', 'pushedAt', 'schema', 'taskId', 'taskKey']);
  assert.equal(record.pid, c.child.pid);
  await c.close();
});

test('channel_ack: confirma com receiver claude e recusa sem entrega ou com campos extras', async t => {
  const q = await setup(t);
  const before = q.sha();
  const n = await q.notice();
  const ch = startChannel(q.env);
  // Before any push: refused.
  await ch.request('initialize', {});
  const early = await ch.request('tools/call', { name: 'channel_ack', arguments: { task_id: q.task.taskId, nonce: n } });
  assert.equal(early.result.isError, true);
  assert.match(early.result.content[0].text, /No channel delivery/);
  assert.equal((await readSignal({ task_id: q.task.taskId, nonce: n }, q.queueDir)).status, 'emitted');

  ch.send({ jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.ok(await waitFor(() => ch.events().length === 1));
  const extra = await ch.request('tools/call', { name: 'channel_ack', arguments: { task_id: q.task.taskId, nonce: n, approve: true } });
  assert.equal(extra.result.isError, true);
  const other = await ch.request('tools/call', { name: 'emit_signal', arguments: {} });
  assert.equal(other.error.code, -32601);

  const signalsBefore = fs.readdirSync(path.join(q.queueDir, 'signals', q.task.taskKey)).length;
  const ok = await ch.request('tools/call', { name: 'channel_ack', arguments: { task_id: q.task.taskId, nonce: n } });
  assert.equal(ok.result.isError, undefined);
  const body = JSON.parse(ok.result.content[0].text);
  assert.deepEqual([body.status, body.receiver, body.code, body.taskId], ['acked', 'claude', 'task_notice', q.task.taskId]);
  assert.equal(JSON.stringify(body).includes(n), false, 'nonce not echoed');
  assert.equal((await readSignal({ task_id: q.task.taskId, nonce: n }, q.queueDir)).status, 'acked');
  assert.equal(fs.readdirSync(path.join(q.queueDir, 'signals', q.task.taskKey)).length, signalsBefore, 'ack creates no signal');
  assert.equal(q.sha(), before);
  await ch.close();
});

test('sem variáveis: responde ao handshake e não envia nenhum evento', async t => {
  const q = await setup(t);
  await q.notice();
  for (const env of [{}, { [QUEUE_DIR_ENV]: q.queueDir }, { [QUEUE_DIR_ENV]: q.queueDir, [PROJECT_ENV]: '../x' }, { [PROJECT_ENV]: PROJECT }]) {
    const ch = startChannel(env);
    const init = await ch.handshake();
    assert.deepEqual(init.result.capabilities, { experimental: { 'claude/channel': {} }, tools: {} });
    await sleep(300);
    assert.equal(ch.events().length, 0, JSON.stringify(env));
    assert.match(ch.stderr(), /disabled \((queue_dir_missing|project_missing)\)/);
    const ack = await ch.request('tools/call', { name: 'channel_ack', arguments: { task_id: q.task.taskId, nonce: nonce() } });
    assert.equal(ack.result.isError, true);
    await ch.close();
  }
  assert.equal(fs.existsSync(path.join(q.queueDir, 'deliveries')), false);
});

test('listSignals: filtros, status efetivo e arquivo inválido isolado sem conteúdo', async t => {
  const q = await setup(t);
  const n = await q.notice();
  const short = await q.notice({ ttl_seconds: 1 });
  const m = nonce();
  await emitSignal({ task_id: q.task.taskId, nonce: m, code: 'mobile_reply', ttl_seconds: 60 }, q.queueDir);
  const bad = nonce();
  fs.writeFileSync(path.join(q.queueDir, 'signals', q.task.taskKey, `${bad}.json`), '{"text":"SEGREDO"');
  await sleep(1100);
  const all = await listSignals(q.queueDir);
  assert.equal(all.signals.length, 3);
  assert.deepEqual(all.invalid, [{ taskKey: q.task.taskKey, nonce: bad }]);
  assert.equal(JSON.stringify(all).includes('SEGREDO'), false);
  const emittedClaude = await listSignals(q.queueDir, { target: 'claude', status: 'emitted' });
  assert.deepEqual(emittedClaude.signals.map(s => s.nonce), [n]);
  const expired = await listSignals(q.queueDir, { status: 'expired' });
  assert.deepEqual(expired.signals.map(s => s.nonce), [short]);
  assert.equal(JSON.parse(fs.readFileSync(path.join(q.queueDir, 'signals', q.task.taskKey, `${short}.json`), 'utf-8')).status, 'emitted', 'read only');
  assert.deepEqual((await listSignals(q.queueDir, { code: 'mobile_reply' })).signals.map(s => s.nonce), [m]);
  assert.equal((await listSignals(q.queueDir, { project: 'outro' })).signals.length, 0);
  await assert.rejects(listSignals(q.queueDir, { target: 'human' }), /Invalid target/);
  assert.deepEqual(await listSignals(path.join(q.queueDir, 'vazio')), { signals: [], invalid: [] });
});
