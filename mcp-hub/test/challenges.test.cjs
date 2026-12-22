// REQ-106 / BATCH-108 adendo 108C: single-use pending challenge correlated with one mobile reply.
// Temporary directories only; no model, Codex or Claude binary is ever started.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const { queueDispatch, QUEUE_DIR_ENV } = require('../dist/tools/taskQueue.js');
const { emitSignal, readSignal } = require('../dist/tools/signals.js');
const {
  openChallenge, answerChallenge, readChallenge, CODE_ALPHABET, CHALLENGE_SCHEMA
} = require('../dist/tools/challenges.js');
const { McpServer } = require('../dist/server.js');

const CHALLENGES_MODULE = path.join(__dirname, '..', 'dist', 'tools', 'challenges.js');
const base = { repo: 'conn2flow-ai-workspace', req_id: 'REQ-106', batch_id: 'BATCH-108', prompt: 'Desafio móvel 108C' };

function tempQueue(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-hub-challenge-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const taskFile = (queueDir, task) => path.join(queueDir, 'tasks', `${task.taskKey}.json`);
const challengeFile = (queueDir, ch) => path.join(queueDir, 'challenges', ch.taskKey, `${ch.challengeId}.json`);
const signalDir = (queueDir, task) => path.join(queueDir, 'signals', task.taskKey);
const stored = (queueDir, ch) => JSON.parse(fs.readFileSync(challengeFile(queueDir, ch), 'utf-8'));

function shiftClock(t, ms) {
  const realNow = Date.now;
  Date.now = () => realNow() + ms;
  t.after(() => { Date.now = realNow; });
}

/** Every file under dir, recursively. */
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

/** A wrong code that differs from the real one. */
function wrongCode(code) {
  const swap = code[0] === 'A' ? 'B' : 'A';
  return swap + code.slice(1);
}

test('abertura: código no alfabeto sem ambiguidade, devolvido uma vez e nunca gravado em claro', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const before = sha(taskFile(queueDir, task));
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 120 }, queueDir);

  assert.match(ch.code, /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/);
  for (const ambiguous of ['0', 'O', '1', 'I', 'L']) assert.equal(CODE_ALPHABET.includes(ambiguous), false);
  assert.match(ch.challengeId, /^ch-\d+-[0-9a-f]{16}$/);
  assert.match(ch.nonce, /^[0-9a-f]{32}$/);
  assert.deepEqual([ch.status, ch.attempts, ch.taskId, ch.taskKey, ch.project, ch.reqId, ch.batchId, ch.attempt],
    ['pending', 0, task.taskId, task.taskKey, 'conn2flow-ai-workspace', 'REQ-106', 'BATCH-108', 1]);
  assert.equal(Date.parse(ch.expiresAt) - Date.parse(ch.createdAt), 120000);
  assert.equal(ch.salt, undefined);
  assert.equal(ch.codeHash, undefined);

  const record = stored(queueDir, ch);
  assert.equal(record.schema, CHALLENGE_SCHEMA);
  assert.equal(record.code, undefined);
  assert.equal(record.codeHash, crypto.createHash('sha256').update(record.salt + ch.code).digest('hex'));
  for (const file of walk(queueDir)) {
    const content = fs.readFileSync(file, 'utf-8');
    assert.equal(content.includes(ch.code), false, `plain code found in ${file}`);
    assert.equal(content.toLowerCase().includes(ch.code.toLowerCase()), false, `plain code found in ${file}`);
  }

  const view = await readChallenge({ challenge_id: ch.challengeId }, queueDir);
  assert.equal(view.code, undefined);
  assert.equal(view.salt, undefined);
  assert.equal(view.codeHash, undefined);
  assert.equal(view.status, 'pending');
  assert.equal(await readChallenge({ challenge_id: 'ch-1-0123456789abcdef' }, queueDir), null);
  assert.equal(sha(taskFile(queueDir, task)), before);
});

test('desafio único na fila: um pendente bloqueia nova abertura em qualquer tarefa', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const other = await queueDispatch({ ...base, req_id: 'REQ-107' }, queueDir);
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 60 }, queueDir);
  for (const id of [task.taskId, other.taskId]) {
    await assert.rejects(openChallenge({ task_id: id, ttl_seconds: 60 }, queueDir), err => {
      assert.match(err.message, new RegExp(`already pending .*${ch.challengeId}`));
      assert.equal(err.message.includes(ch.code), false);
      return true;
    });
  }
  // After expiration a new challenge can be opened; the old one becomes expired.
  shiftClock(t, 61000);
  const next = await openChallenge({ task_id: other.taskId, ttl_seconds: 60 }, queueDir);
  assert.notEqual(next.challengeId, ch.challengeId);
  assert.equal(stored(queueDir, ch).status, 'expired');
});

test('entradas inválidas de abertura são recusadas', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  for (const [args, pattern] of [
    [{ task_id: task.taskId, ttl_seconds: 29 }, /Invalid ttl_seconds/],
    [{ task_id: task.taskId, ttl_seconds: 901 }, /Invalid ttl_seconds/],
    [{ task_id: task.taskId, ttl_seconds: 60.5 }, /Invalid ttl_seconds/],
    [{ task_id: task.taskId, ttl_seconds: '60' }, /Invalid ttl_seconds/],
    [{ task_id: '../x', ttl_seconds: 60 }, /Invalid task_id/],
    [{ task_id: 'task-1-naoexiste', ttl_seconds: 60 }, /Task record not found/],
    [{ task_id: task.taskId, ttl_seconds: 60, code: 'ABCDEF' }, /Unexpected challenge field/],
    [{ task_id: task.taskId }, /Missing challenge field/],
    [null, /must be an object/]
  ]) {
    await assert.rejects(openChallenge(args, queueDir), pattern, JSON.stringify(args));
  }
  await assert.rejects(openChallenge({ task_id: task.taskId, ttl_seconds: 60 }, 'relativa'), /absolute isolated queue/);
  assert.equal(fs.existsSync(path.join(queueDir, 'challenges')), false);
});

test('formato exato do reply: só "OK <CODE>" conta; o resto é ignorado sem alterar nada', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  assert.deepEqual(await answerChallenge({ reply: 'OK ABCDEF' }, queueDir), { result: 'no_pending' });
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 120 }, queueDir);
  const snapshot = fs.readFileSync(challengeFile(queueDir, ch), 'utf-8');
  for (const reply of [
    '', 'ok', ch.code, `OK${ch.code}`, `OK ${ch.code} por favor`, `OK ${ch.code}.`, `sim OK ${ch.code}`,
    `OK\t${ch.code}`, `OK\n${ch.code}`, `OK ${ch.code}7`, `OK ${ch.code.slice(1)}`, `OKAY ${ch.code}`, `OK ${ch.code} OK`
  ]) {
    assert.deepEqual(await answerChallenge({ reply }, queueDir), { result: 'ignored' }, JSON.stringify(reply));
  }
  assert.equal(fs.readFileSync(challengeFile(queueDir, ch), 'utf-8'), snapshot);
  assert.equal(fs.existsSync(path.join(queueDir, 'signals')), false);
  await assert.rejects(answerChallenge({ reply: 1 }, queueDir), /Invalid reply/);
  await assert.rejects(answerChallenge({ reply: 'OK X', extra: 1 }, queueDir), /Unexpected challenge field/);

  // Case-insensitive, surrounding whitespace and several spaces are accepted.
  const r = await answerChallenge({ reply: `  ok    ${ch.code.toLowerCase()}  ` }, queueDir);
  assert.equal(r.result, 'answered');
});

test('tentativas: duas erradas contam, a terceira bloqueia; bloqueado nunca volta a pendente', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const before = sha(taskFile(queueDir, task));
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 120 }, queueDir);
  const wrong = `OK ${wrongCode(ch.code)}`;
  const replies = [];
  for (let i = 0; i < 3; i += 1) replies.push(await answerChallenge({ reply: wrong }, queueDir));
  assert.deepEqual(replies.map(r => [r.result, r.attemptsLeft]), [['mismatch', 2], ['mismatch', 1], ['locked', 0]]);
  for (const r of replies) {
    assert.equal(r.challengeId, ch.challengeId);
    assert.equal(JSON.stringify(r).includes(wrongCode(ch.code)), false, 'reply text never returned');
  }
  assert.deepEqual([stored(queueDir, ch).status, stored(queueDir, ch).attempts], ['locked', 3]);
  assert.deepEqual(await answerChallenge({ reply: `OK ${ch.code}` }, queueDir), { result: 'no_pending' });
  assert.equal(fs.existsSync(path.join(queueDir, 'signals')), false);
  for (const file of walk(queueDir)) {
    assert.equal(fs.readFileSync(file, 'utf-8').includes(wrongCode(ch.code)), false, `reply text found in ${file}`);
  }
  assert.equal(sha(taskFile(queueDir, task)), before);
  // Locked does not block opening a new one.
  assert.equal((await openChallenge({ task_id: task.taskId, ttl_seconds: 60 }, queueDir)).status, 'pending');
});

test('expiração: resposta no formato após o prazo marca expired e não emite sinal', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 30 }, queueDir);
  shiftClock(t, 30000);
  assert.equal((await readChallenge({ challenge_id: ch.challengeId }, queueDir)).status, 'expired');
  assert.equal(stored(queueDir, ch).status, 'pending', 'read never writes');
  const r = await answerChallenge({ reply: `OK ${ch.code}` }, queueDir);
  assert.deepEqual([r.result, r.challengeId, r.signal], ['expired', ch.challengeId, undefined]);
  assert.equal(stored(queueDir, ch).status, 'expired');
  assert.deepEqual(await answerChallenge({ reply: `OK ${ch.code}` }, queueDir), { result: 'no_pending' });
  assert.equal(fs.existsSync(path.join(queueDir, 'signals')), false);
});

test('resposta correta emite exatamente um sinal; a segunda não emite nem renova', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const before = sha(taskFile(queueDir, task));
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 120 }, queueDir);
  const r = await answerChallenge({ reply: `OK ${ch.code}` }, queueDir);
  assert.equal(r.result, 'answered');
  assert.deepEqual([r.signal.nonce, r.signal.code, r.signal.origin, r.signal.target, r.signal.status, r.signal.taskId],
    [ch.nonce, 'mobile_reply', 'claude', 'codex', 'emitted', task.taskId]);
  assert.equal(Date.parse(r.signal.expiresAt) - Date.parse(r.signal.createdAt), 300000);
  assert.deepEqual(fs.readdirSync(signalDir(queueDir, task)), [`${ch.nonce}.json`]);
  const signalBytes = fs.readFileSync(path.join(signalDir(queueDir, task), `${ch.nonce}.json`), 'utf-8');
  const record = stored(queueDir, ch);
  assert.equal(record.status, 'answered');
  assert.ok(Date.parse(record.answeredAt) >= Date.parse(record.createdAt));

  const again = await answerChallenge({ reply: `OK ${ch.code}` }, queueDir);
  assert.deepEqual(again, { result: 'no_pending' });
  assert.deepEqual(fs.readdirSync(signalDir(queueDir, task)), [`${ch.nonce}.json`]);
  assert.equal(fs.readFileSync(path.join(signalDir(queueDir, task), `${ch.nonce}.json`), 'utf-8'), signalBytes);
  assert.deepEqual(await readSignal({ task_id: task.taskId, nonce: ch.nonce }, queueDir), r.signal);
  assert.equal(sha(taskFile(queueDir, task)), before);
  assert.deepEqual(fs.readdirSync(path.join(queueDir, 'locks')), []);
});

test('interrupção entre emissão e marcação: estado recuperável sem segundo sinal', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const before = sha(taskFile(queueDir, task));
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 120 }, queueDir);
  let emitted = null;
  const crashing = {
    emitSignal: async (args, dir) => {
      emitted = await emitSignal(args, dir);
      throw new Error('simulated crash after emission');
    }
  };
  await assert.rejects(answerChallenge({ reply: `OK ${ch.code}` }, queueDir, crashing), /simulated crash/);
  assert.equal(stored(queueDir, ch).status, 'pending', 'not marked answered');
  assert.equal(stored(queueDir, ch).attempts, 0);
  assert.deepEqual(fs.readdirSync(path.join(queueDir, 'locks')), [], 'lock released');
  assert.deepEqual(fs.readdirSync(signalDir(queueDir, task)), [`${ch.nonce}.json`]);

  const recovered = await answerChallenge({ reply: `OK ${ch.code}` }, queueDir);
  assert.equal(recovered.result, 'answered');
  assert.deepEqual(recovered.signal, emitted, 'same signal, no TTL renewal');
  assert.deepEqual(fs.readdirSync(signalDir(queueDir, task)), [`${ch.nonce}.json`]);
  assert.equal(stored(queueDir, ch).status, 'answered');
  assert.equal(sha(taskFile(queueDir, task)), before);

  // A failure BEFORE emission leaves no signal and the challenge pending too.
  const ch2 = await openChallenge({ task_id: task.taskId, ttl_seconds: 120 }, queueDir);
  await assert.rejects(answerChallenge({ reply: `OK ${ch2.code}` }, queueDir, { emitSignal: async () => { throw new Error('boom'); } }), /boom/);
  assert.equal(stored(queueDir, ch2).status, 'pending');
  assert.equal(fs.existsSync(path.join(signalDir(queueDir, task), `${ch2.nonce}.json`)), false);
});

test('conteúdo divergente do desafio é recusado (inspeção), sem emitir sinal', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 120 }, queueDir);
  const file = challengeFile(queueDir, ch);
  const original = fs.readFileSync(file, 'utf-8');
  for (const patch of [{ code: ch.code }, { status: 'approved' }, { attempts: 5 }, { attempts: 3 }, { taskKey: 'x__REQ-1__BATCH-1__a1' }, { codeHash: 'zz' }, { answeredAt: new Date().toISOString() }]) {
    fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(original), ...patch }));
    await assert.rejects(answerChallenge({ reply: `OK ${ch.code}` }, queueDir), /divergent content/, JSON.stringify(patch));
  }
  fs.writeFileSync(file, original);
  assert.equal(fs.existsSync(path.join(queueDir, 'signals')), false);
});

test('concorrência: respostas corretas simultâneas em processos separados -> um answered e um sinal', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const before = sha(taskFile(queueDir, task));
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 300 }, queueDir);
  const script = [
    `const { answerChallenge } = require(${JSON.stringify(CHALLENGES_MODULE)});`,
    'const [queueDir, reply] = process.argv.slice(1);',
    'answerChallenge({ reply }, queueDir)',
    "  .then(r => { process.stdout.write('OK ' + r.result + ' ' + (r.signal ? r.signal.createdAt : '-')); })",
    "  .catch(e => { process.stdout.write('ERR ' + e.message); });"
  ].join('\n');
  const run = () => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['-e', script, queueDir, `OK ${ch.code}`]);
    let out = '';
    child.stdout.on('data', chunk => { out += chunk; });
    child.on('error', reject);
    child.on('close', () => resolve(out));
  });
  const results = await Promise.all(Array.from({ length: 6 }, run));
  const answered = results.filter(r => r.startsWith('OK answered '));
  const noPending = results.filter(r => r === 'OK no_pending -');
  assert.equal(answered.length, 1, results.join(' | '));
  assert.equal(noPending.length, 5, results.join(' | '));
  assert.deepEqual(fs.readdirSync(signalDir(queueDir, task)), [`${ch.nonce}.json`]);
  assert.equal(stored(queueDir, ch).status, 'answered');
  assert.deepEqual(fs.readdirSync(path.join(queueDir, 'locks')), []);
  assert.equal(sha(taskFile(queueDir, task)), before);
});

test('MCP: open_challenge exige a fila isolada, devolve o código uma vez; answer não é exposto', async t => {
  const server = new McpServer();
  const call = (name, args) => server.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
  const list = await server.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  const tools = Object.fromEntries(list.result.tools.map(tool => [tool.name, tool]));
  assert.equal(tools.open_challenge.inputSchema.additionalProperties, false);
  assert.deepEqual(tools.open_challenge.inputSchema.required, ['task_id', 'ttl_seconds']);
  assert.equal(tools.answer_challenge, undefined);
  assert.equal(tools.read_challenge, undefined);

  const previous = process.env[QUEUE_DIR_ENV];
  t.after(() => {
    if (previous === undefined) delete process.env[QUEUE_DIR_ENV];
    else process.env[QUEUE_DIR_ENV] = previous;
  });
  delete process.env[QUEUE_DIR_ENV];
  const refused = await call('open_challenge', { task_id: 'task-1-abc', ttl_seconds: 60 });
  assert.equal(refused.result.isError, true);

  const queueDir = tempQueue(t);
  process.env[QUEUE_DIR_ENV] = queueDir;
  const task = await queueDispatch(base, queueDir);
  const opened = JSON.parse((await call('open_challenge', { task_id: task.taskId, ttl_seconds: 60 })).result.content[0].text);
  assert.match(opened.code, /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/);
  assert.equal(opened.codeHash, undefined);
  const second = await call('open_challenge', { task_id: task.taskId, ttl_seconds: 60 });
  assert.equal(second.result.isError, true);
  assert.equal(second.result.content[0].text.includes(opened.code), false);
  const unknown = await call('answer_challenge', { reply: `OK ${opened.code}` });
  assert.equal(unknown.error.code, -32601);
  assert.equal(stored(queueDir, opened).status, 'pending');
});
