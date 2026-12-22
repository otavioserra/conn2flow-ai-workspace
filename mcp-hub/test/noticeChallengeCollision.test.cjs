// REQ-107 / BATCH-109, adendo de revisão do Master: a task_notice (formato público
// permitido) não pode ocupar a chave task + nonce reservada ao mobile_reply do
// desafio da mesma tarefa, nem em emissão concorrente. Filas descartáveis e App
// Server FALSO apenas.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const { McpServer } = require('../dist/server.js');
const { queueDispatch, QUEUE_DIR_ENV } = require('../dist/tools/taskQueue.js');
const { emitSignal, ackSignal, listSignals, readSignal } = require('../dist/tools/signals.js');
const { readChallenge } = require('../dist/tools/challenges.js');
const { isChallengeNonce } = require('../dist/tools/challengeNonces.js');
const { runChallengeHook } = require('../dist/challengeHook.js');
const { runBridge } = require('../dist/codexBridge.js');
const { makeFakeAppServer, THREAD } = require('./fakeAppServer.cjs');

const base = { repo: 'conn2flow-ai-workspace', req_id: 'REQ-107', batch_id: 'BATCH-109', prompt: 'Colisão aviso x desafio' };
const nonce = () => crypto.randomBytes(16).toString('hex');
const DIST = path.resolve(__dirname, '..', 'dist');

function tempDir(t, label) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `c2f-hub-109r-${label}-`));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  return dir;
}

function useQueue(t, dir) {
  const previous = process.env[QUEUE_DIR_ENV];
  t.after(() => {
    if (previous === undefined) delete process.env[QUEUE_DIR_ENV];
    else process.env[QUEUE_DIR_ENV] = previous;
  });
  process.env[QUEUE_DIR_ENV] = dir;
}

/** Every file and directory under `dir` with its SHA-256: equal snapshots mean no persistent change. */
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
const notice = (taskId, n, extra = {}) => ({ task_id: taskId, nonce: n, code: 'task_notice', ttl_seconds: 120, target: 'claude', ...extra });

async function setup(t, label = 'queue') {
  const dir = tempDir(t, label);
  useQueue(t, dir);
  const task = await queueDispatch(base, dir);
  const taskFile = path.join(dir, 'tasks', `${task.taskKey}.json`);
  const before = crypto.createHash('sha256').update(fs.readFileSync(taskFile)).digest('hex');
  const opened = json(await call('open_challenge', { task_id: task.taskId, ttl_seconds: 120 }));
  return { dir, task, before, opened, signalsDir: path.join(dir, 'signals', task.taskKey) };
}

/** No signal approves, claims or completes the task. */
async function assertUntouched(task, dir, before) {
  const file = path.join(dir, 'tasks', `${task.taskKey}.json`);
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'), before);
  const view = json(await call('query_tasks', { task_id: task.taskId }));
  assert.equal(view.tasks[0].task.status, 'dispatched');
  assert.equal(view.tasks[0].task.approval, null);
  assert.equal(view.tasks[0].task.claim, null);
  assert.deepEqual(view.tasks[0].receipts, []);
}

test('regressão: task_notice permitido com o nonce do desafio é recusado sem alteração; o hook entrega uma única vez', async t => {
  const { dir, task, before, opened, signalsDir } = await setup(t);
  assert.equal(isChallengeNonce(dir, task.taskKey, opened.nonce), true);
  const snap = snapshot(dir);

  for (const args of [notice(task.taskId, opened.nonce), notice(task.taskId, opened.nonce, { ttl_seconds: 300 }), notice(task.taskId, opened.nonce, { ttl_seconds: 1 })]) {
    const res = await call('emit_signal', args);
    assert.equal(res.result.isError, true, JSON.stringify(args));
    assert.match(text(res), /Reserved nonce/);
  }
  // The internal function enforces it too: the rule does not depend on the MCP path.
  await assert.rejects(emitSignal(notice(task.taskId, opened.nonce), dir), /Reserved nonce/);
  assert.deepEqual(snapshot(dir), snap, 'a recusa não cria pasta, trava nem sinal');
  assert.equal(fs.existsSync(signalsDir), false);
  assert.equal((await readChallenge({ challenge_id: opened.challengeId }, dir)).status, 'pending');

  // Delivery: the hook consumes the challenge and records the mobile_reply on that key.
  const up = await hook(dir, `OK ${opened.code}`);
  assert.match(up.stdout, /correlacionada/);
  const signal = await readSignal({ task_id: task.taskId, nonce: opened.nonce }, dir);
  assert.deepEqual([signal.code, signal.origin, signal.target, signal.status], ['mobile_reply', 'claude', 'codex', 'emitted']);
  assert.equal((await readChallenge({ challenge_id: opened.challengeId }, dir)).status, 'answered');

  // After the delivery the notice is still refused as reserved, and nothing changes.
  const delivered = snapshot(dir);
  assert.match(text(await call('emit_signal', notice(task.taskId, opened.nonce))), /Reserved nonce/);
  assert.equal((await hook(dir, `OK ${opened.code}`)).stdout, '', 'desafio gasto: sem segunda entrega');
  assert.deepEqual(snapshot(dir), delivered);

  // The bridge reads it once; a second run is a duplicate.
  const fake = makeFakeAppServer(tempDir(t, 'app'), 'ok');
  const opts = { taskId: task.taskId, nonce: opened.nonce, threadId: THREAD, timeoutSeconds: 5, queueDir: dir, codex: fake.codex };
  assert.equal((await runBridge(opts)).outcome, 'acked');
  assert.equal((await runBridge(opts)).outcome, 'duplicate');
  assert.equal(fake.count('turn/start'), 1);
  assert.deepEqual(fs.readdirSync(signalsDir), [`${opened.nonce}.json`]);
  await assertUntouched(task, dir, before);
});

test('concorrência no processo: avisos com o nonce reservado disputam com o hook; só o mobile_reply é gravado', async t => {
  for (let round = 0; round < 6; round += 1) {
    const { dir, task, before, opened, signalsDir } = await setup(t, `race${round}`);
    const emits = Array.from({ length: 8 }, (_, i) =>
      i % 2 === 0 ? call('emit_signal', notice(task.taskId, opened.nonce)) : emitSignal(notice(task.taskId, opened.nonce), dir).then(
        () => ({ result: { isError: false } }),
        err => ({ result: { isError: true, content: [{ text: String(err.message) }] } })
      ));
    // Alternate who starts first across rounds.
    const all = round % 2 === 0 ? [hook(dir, `OK ${opened.code}`), ...emits] : [...emits, hook(dir, `OK ${opened.code}`)];
    const results = await Promise.all(all);
    const hookOut = round % 2 === 0 ? results[0] : results[results.length - 1];
    const emitOut = round % 2 === 0 ? results.slice(1) : results.slice(0, -1);
    assert.match(hookOut.stdout, /correlacionada/, `rodada ${round}`);
    for (const res of emitOut) {
      assert.equal(res.result.isError, true);
      assert.match(res.result.content[0].text, /Reserved nonce/);
    }
    assert.deepEqual(fs.readdirSync(signalsDir), [`${opened.nonce}.json`]);
    assert.equal((await readSignal({ task_id: task.taskId, nonce: opened.nonce }, dir)).code, 'mobile_reply');
    assert.deepEqual(fs.readdirSync(path.join(dir, 'locks')), [], 'nenhuma trava restante');
    await assertUntouched(task, dir, before);
  }
});

/** Runs an emitter in a separate Node process (real cross-process lock contention). */
function childEmit(dir, args) {
  const script = `
    const { publicEmitSignal } = require(${JSON.stringify(path.join(DIST, 'tools', 'publicSignals.js'))});
    publicEmitSignal(${JSON.stringify(args)}, () => ${JSON.stringify(dir)})
      .then(() => { process.stdout.write('ok'); }, err => { process.stdout.write('err:' + err.message); });`;
  return new Promise(resolve => {
    const child = spawn(process.execPath, ['-e', script], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', chunk => { out += chunk; });
    child.on('close', () => resolve(out));
  });
}

test('concorrência entre processos: quatro emissores públicos e o hook; recusa reservada e uma única gravação', async t => {
  const { dir, task, before, opened, signalsDir } = await setup(t, 'proc');
  const children = Array.from({ length: 4 }, () => childEmit(dir, notice(task.taskId, opened.nonce)));
  const [hookOut, ...outs] = await Promise.all([hook(dir, `OK ${opened.code}`), ...children]);
  assert.match(hookOut.stdout, /correlacionada/);
  for (const out of outs) assert.match(out, /^err:Reserved nonce/);
  assert.deepEqual(fs.readdirSync(signalsDir), [`${opened.nonce}.json`]);
  assert.equal((await readSignal({ task_id: task.taskId, nonce: opened.nonce }, dir)).code, 'mobile_reply');
  assert.deepEqual(fs.readdirSync(path.join(dir, 'locks')), []);
  await assertUntouched(task, dir, before);
});

test('controle positivo: aviso com chave independente segue público, idempotente, confirmável e correlacionado', async t => {
  const { dir, task, before, opened } = await setup(t, 'pos');
  // Same task, own nonce: accepted while the challenge is pending.
  const own = nonce();
  const emitted = json(await call('emit_signal', notice(task.taskId, own)));
  assert.deepEqual([emitted.code, emitted.target, emitted.hop], ['task_notice', 'claude', 0]);
  assert.deepEqual(json(await call('emit_signal', notice(task.taskId, own))), emitted, 'repetição devolve o registro');
  assert.equal(json(await call('ack_signal', { task_id: task.taskId, nonce: own, receiver: 'claude' })).status, 'acked');

  // The hook is not affected by the independent notice.
  assert.match((await hook(dir, `OK ${opened.code}`)).stdout, /correlacionada/);
  // Reply correlation: a notice with its own nonce answers the mobile_reply (hop 1).
  const reply = json(await call('emit_signal', notice(task.taskId, nonce(), { reply_to: opened.nonce })));
  assert.deepEqual([reply.hop, reply.replyTo], [1, opened.nonce]);

  // Another task may use the same nonce value: the key is task + nonce.
  const other = await queueDispatch({ ...base, batch_id: 'BATCH-110' }, dir);
  const cross = json(await call('emit_signal', notice(other.taskId, opened.nonce)));
  assert.deepEqual([cross.taskId, cross.nonce, cross.code], [other.taskId, opened.nonce, 'task_notice']);
  assert.equal((await readSignal({ task_id: task.taskId, nonce: opened.nonce }, dir)).code, 'mobile_reply');
  await assertUntouched(task, dir, before);
});

test('registros existentes: aviso gravado antes da correção na chave do desafio continua legível e confirmável', async t => {
  const { dir, task, before, opened, signalsDir } = await setup(t, 'legacy');
  // Recreate the pre-fix collision on disk: a valid notice record at the challenge key.
  const seed = nonce();
  await emitSignal(notice(task.taskId, seed), dir);
  const legacy = { ...JSON.parse(fs.readFileSync(path.join(signalsDir, `${seed}.json`), 'utf-8')), nonce: opened.nonce };
  fs.writeFileSync(path.join(signalsDir, `${opened.nonce}.json`), JSON.stringify(legacy, null, 2));
  fs.unlinkSync(path.join(signalsDir, `${seed}.json`));

  const listed = await listSignals(dir, { target: 'claude' });
  assert.deepEqual(listed.invalid, []);
  assert.deepEqual(listed.signals.map(s => s.nonce), [opened.nonce]);
  const snap = snapshot(dir);
  // A replay of the emission is refused as reserved without touching the record.
  assert.match(text(await call('emit_signal', notice(task.taskId, opened.nonce))), /Reserved nonce/);
  // The hook cannot overwrite it: the challenge stays pending and the record is preserved.
  assert.equal((await hook(dir, `OK ${opened.code}`)).stdout, '');
  assert.deepEqual(snapshot(dir), snap);
  assert.equal((await readChallenge({ challenge_id: opened.challengeId }, dir)).status, 'pending');
  // The Claude confirmation of the stored notice still works.
  assert.equal((await ackSignal({ task_id: task.taskId, nonce: opened.nonce, receiver: 'claude' }, dir)).status, 'acked');
  await assertUntouched(task, dir, before);
});
