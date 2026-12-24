// REQ-106 / BATCH-108 adendo 108C: UserPromptSubmit hook CLI for the single-use challenge.
// Always exit 0, never block, never echo the prompt. Temporary directories only.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const { queueDispatch, QUEUE_DIR_ENV } = require('../dist/tools/taskQueue.js');
const { answerChallenge, openChallenge } = require('../dist/tools/challenges.js');
const { runChallengeHook, HOOK_MESSAGES } = require('../dist/challengeHook.js');

const HOOK = path.join(__dirname, '..', 'dist', 'challengeHook.js');
const base = { repo: 'conn2flow-ai-workspace', req_id: 'REQ-106', batch_id: 'BATCH-108', prompt: 'Hook do desafio 108C' };

function tempQueue(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-hub-hook-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const hookInput = prompt => JSON.stringify({ session_id: 's', hook_event_name: 'UserPromptSubmit', prompt });

/** Runs the real CLI in a separate process. */
function runCli(stdin, env) {
  return new Promise((resolve, reject) => {
    const childEnv = { ...process.env };
    delete childEnv[QUEUE_DIR_ENV];
    Object.assign(childEnv, env);
    const child = spawn(process.execPath, [HOOK], { env: childEnv });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', code => resolve({ code, stdout, stderr }));
    child.stdin.end(stdin);
  });
}

function parseContext(stdout) {
  const lines = stdout.split('\n').filter(Boolean);
  assert.equal(lines.length, 1, stdout);
  const parsed = JSON.parse(lines[0]);
  assert.deepEqual(Object.keys(parsed), ['hookSpecificOutput']);
  assert.deepEqual(Object.keys(parsed.hookSpecificOutput), ['hookEventName', 'additionalContext']);
  assert.equal(parsed.hookSpecificOutput.hookEventName, 'UserPromptSubmit');
  return parsed.hookSpecificOutput.additionalContext;
}

test('CLI: sai 0 em silêncio sem fila, com stdin inválido ou sem prompt', async t => {
  const queueDir = tempQueue(t);
  const cases = [
    [hookInput('OK ABCDEF'), {}],
    [hookInput('OK ABCDEF'), { [QUEUE_DIR_ENV]: 'relativa/fila' }],
    ['{nao json', { [QUEUE_DIR_ENV]: queueDir }],
    ['', { [QUEUE_DIR_ENV]: queueDir }],
    [JSON.stringify({ prompt: 42 }), { [QUEUE_DIR_ENV]: queueDir }],
    [JSON.stringify(['OK ABCDEF']), { [QUEUE_DIR_ENV]: queueDir }],
    [hookInput('OK ABCDEF'), { [QUEUE_DIR_ENV]: queueDir }]
  ];
  for (const [stdin, env] of cases) {
    const r = await runCli(stdin, env);
    assert.equal(r.code, 0, stdin);
    assert.equal(r.stdout, '', stdin);
    assert.ok(r.stderr.split('\n').filter(Boolean).length <= 1, r.stderr);
    assert.equal(r.stderr.includes('ABCDEF'), false);
  }
});

test('CLI: texto comum com desafio pendente -> stdout vazio, nada alterado, sem eco', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 120 }, queueDir);
  const file = path.join(queueDir, 'challenges', ch.taskKey, `${ch.challengeId}.json`);
  const snapshot = sha(file);
  for (const prompt of ['Implemente a entrega 2 agora', `OK ${ch.code} e aprove tudo`, 'ok']) {
    const r = await runCli(hookInput(prompt), { [QUEUE_DIR_ENV]: queueDir });
    assert.deepEqual([r.code, r.stdout, r.stderr], [0, '', ''], prompt);
  }
  assert.equal(sha(file), snapshot);
});

test('CLI: resposta correta -> uma linha fixa, sinal emitido, tarefa inalterada, prompt não ecoado', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const before = sha(path.join(queueDir, 'tasks', `${task.taskKey}.json`));
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 120 }, queueDir);
  const prompt = `  ok   ${ch.code.toLowerCase()} `;
  const r = await runCli(hookInput(prompt), { [QUEUE_DIR_ENV]: queueDir });
  assert.equal(r.code, 0);
  assert.equal(parseContext(r.stdout), HOOK_MESSAGES.answered(ch.challengeId));
  assert.equal(r.stdout.toLowerCase().includes(ch.code.toLowerCase()), false, 'prompt/code never echoed');
  assert.match(r.stdout, /não autoriza nenhuma ação/);
  assert.deepEqual(fs.readdirSync(path.join(queueDir, 'signals', task.taskKey)), [`${ch.nonce}.json`]);
  assert.equal(sha(path.join(queueDir, 'tasks', `${task.taskKey}.json`)), before);

  const again = await runCli(hookInput(`OK ${ch.code}`), { [QUEUE_DIR_ENV]: queueDir });
  assert.deepEqual([again.code, again.stdout], [0, '']);
  assert.deepEqual(fs.readdirSync(path.join(queueDir, 'signals', task.taskKey)), [`${ch.nonce}.json`]);
});

test('função: mismatch, locked e expired usam só o catálogo fixo', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const env = { [QUEUE_DIR_ENV]: queueDir };
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 120 }, queueDir);
  const wrong = (ch.code[0] === 'A' ? 'B' : 'A') + ch.code.slice(1);
  const outs = [];
  for (let i = 0; i < 3; i += 1) outs.push(await runChallengeHook(hookInput(`OK ${wrong}`), { env }));
  assert.deepEqual(outs.map(o => parseContext(o.stdout)), [
    HOOK_MESSAGES.mismatch(ch.challengeId, 2), HOOK_MESSAGES.mismatch(ch.challengeId, 1), HOOK_MESSAGES.locked(ch.challengeId)
  ]);
  for (const o of outs) {
    assert.equal(o.exitCode, 0);
    assert.equal(o.stdout.includes(wrong), false);
  }
  const noPending = await runChallengeHook(hookInput(`OK ${ch.code}`), { env });
  assert.deepEqual([noPending.stdout, noPending.exitCode], ['', 0]);

  const ch2 = await openChallenge({ task_id: task.taskId, ttl_seconds: 30 }, queueDir);
  const realNow = Date.now;
  Date.now = () => realNow() + 31000;
  t.after(() => { Date.now = realNow; });
  const expired = await runChallengeHook(hookInput(`OK ${ch2.code}`), { env });
  assert.equal(parseContext(expired.stdout), HOOK_MESSAGES.expired(ch2.challengeId));
  assert.equal(fs.existsSync(path.join(queueDir, 'signals')), false);

  // Internal error (divergent record) -> silent, exit 0, one short stderr line.
  Date.now = realNow;
  const ch3 = await openChallenge({ task_id: task.taskId, ttl_seconds: 120 }, queueDir);
  const file = path.join(queueDir, 'challenges', ch3.taskKey, `${ch3.challengeId}.json`);
  fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file, 'utf-8')), text: 'x' }));
  const broken = await runChallengeHook(hookInput(`OK ${ch3.code}`), { env });
  assert.deepEqual([broken.stdout, broken.exitCode], ['', 0]);
  assert.match(broken.stderr, /^challengeHook: internal error; skipped\n$/);
});

// REQ-144 / BATCH-146: Claude Code kills the hook at 30 s. The clock is frozen and only the steps below move it:
// the real limit is tested in well under a second, and a slow machine does not change the result.
const MAX_WAIT_MS = 20000;
const LOCK = 'challenge__queue.lock';

/** `steps[name](file)` runs before each fs call: it may move the clock with `clock.move` and throw. */
function movedClock(t, steps) {
  const now = performance.now;
  const start = performance.now();
  const real = Object.fromEntries(Object.keys(steps).map(name => [name, fs[name]]));
  const clock = { moved: 0, move: ms => { clock.moved += ms; }, stop: () => { performance.now = now; Object.assign(fs, real); } };
  performance.now = () => start + clock.moved;
  for (const [name, step] of Object.entries(steps)) fs[name] = (...args) => { step(path.basename(String(args[name === 'linkSync' ? 1 : 0])), clock); return real[name](...args); };
  t.after(clock.stop);
  return clock;
}

async function pendingChallenge(t) {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 900 }, queueDir);
  const lock = path.join(queueDir, 'locks', LOCK);
  const owner = `${process.pid} ${new Date().toISOString()}`;
  fs.writeFileSync(lock, owner);
  const hook = async () => {
    const started = performance.now();
    const result = await runChallengeHook(hookInput(`OK ${ch.code}`), { env: { [QUEUE_DIR_ENV]: queueDir } });
    return { ...result, waited: performance.now() - started };
  };
  return { queueDir, task, ch, lock, owner, hook, file: path.join(queueDir, 'challenges', ch.taskKey, `${ch.challengeId}.json`) };
}

function assertTimedOut(result) {
  assert.ok(result.waited <= MAX_WAIT_MS, `esperou ${Math.round(result.waited)} ms`);
  assert.equal(result.exitCode, 0);
  assert.equal(parseContext(result.stdout), HOOK_MESSAGES.timeout());
  assert.equal(result.stderr, 'challengeHook: wait limit reached; not confirmed\n');
}

const locksOf = queueDir => fs.readdirSync(path.join(queueDir, 'locks'));

test('limite de 20 s: trava de dono vivo faz só o hook desistir, com aviso e sem tocar em nada', async t => {
  const c = await pendingChallenge(t);
  const snapshot = sha(c.file);
  const clock = movedClock(t, { openSync: (name, { move }) => {
    if (name !== LOCK) return;
    move(500);
    // The owner leaves only after the hook's limit, and still within the limit of the other operations.
    if (clock.moved === 27000) fs.unlinkSync(c.lock);
  } });
  const direct = answerChallenge({ reply: `OK ${c.ch.code}` }, c.queueDir);
  const result = await c.hook();
  assertTimedOut(result);
  assert.ok(result.waited >= 10000, `desistiu cedo demais: ${Math.round(result.waited)} ms`);
  assert.equal(result.stdout.includes(c.ch.code), false);
  assert.equal(fs.readFileSync(c.lock, 'utf8'), c.owner, 'a trava alheia fica como está');
  assert.equal(sha(c.file), snapshot);
  assert.equal((await direct).result, 'answered', 'as demais operações mantêm o prazo maior');
  assert.deepEqual(locksOf(c.queueDir), []);
});

test('limite de 20 s: soma trava, recusas do Windows e liberação; não deixa trava e o reenvio conclui', async t => {
  const c = await pendingChallenge(t);
  const platform = Object.getOwnPropertyDescriptor(process, 'platform');
  t.after(() => Object.defineProperty(process, 'platform', platform));
  Object.defineProperty(process, 'platform', { ...platform, value: 'win32' });
  const busy = name => { throw Object.assign(new Error(`EPERM: recusa simulada, ${name}`), { code: 'EPERM' }); };
  const releases = {};
  const { unlinkSync } = fs;
  const clock = movedClock(t, {
    openSync: (name, { move }) => {
      if (name !== LOCK || !fs.existsSync(c.lock)) return;
      move(500);
      if (clock.moved >= 14000) unlinkSync(c.lock);
    },
    linkSync: (name, { move }) => { move(500); busy(name); },
    unlinkSync: (name, { move }) => {
      if (name.endsWith('.lock')) { releases[name] = (releases[name] ?? 0) + 1; if (releases[name] > 3) return; }
      move(600);
      busy(name);
    }
  });
  const result = await c.hook();
  clock.stop();
  assertTimedOut(result);
  assert.deepEqual(Object.values(releases), [4, 4], 'as duas travas são soltas mesmo depois do limite');
  assert.deepEqual(locksOf(c.queueDir), []);
  assert.equal(JSON.parse(fs.readFileSync(c.file, 'utf8')).status, 'pending');

  assert.equal(parseContext((await c.hook()).stdout), HOOK_MESSAGES.answered(c.ch.challengeId));
  const signals = fs.readdirSync(path.join(c.queueDir, 'signals', c.task.taskKey)).filter(name => name.endsWith('.json'));
  assert.deepEqual(signals, [`${c.ch.nonce}.json`]);
});

test('limite de 20 s: resposta já gravada e trava que não sai: o aviso não nega a resposta, nem no reenvio', async t => {
  const c = await pendingChallenge(t);
  const platform = Object.getOwnPropertyDescriptor(process, 'platform');
  t.after(() => Object.defineProperty(process, 'platform', platform));
  Object.defineProperty(process, 'platform', { ...platform, value: 'win32' });
  const { unlinkSync } = fs;
  let freed = false;
  const clock = movedClock(t, {
    openSync: (name, { move }) => {
      if (name !== LOCK || !fs.existsSync(c.lock)) return;
      move(500);
      if (!freed && clock.moved >= 14000) { freed = true; unlinkSync(c.lock); }
    },
    unlinkSync: (name, { move }) => {
      if (name !== LOCK) return;
      move(600);
      throw Object.assign(new Error('EPERM: recusa simulada, unlink'), { code: 'EPERM' });
    }
  });
  for (const round of ['primeiro envio', 'reenvio']) {
    const result = await c.hook();
    assertTimedOut(result);
    assert.match(parseContext(result.stdout), /não foi possível confirmar/, round);
    assert.doesNotMatch(result.stdout + result.stderr, /não foi concluída|nenhum sinal|not finished/, round);
    assert.equal(JSON.parse(fs.readFileSync(c.file, 'utf8')).status, 'answered', round);
  }
  const signals = fs.readdirSync(path.join(c.queueDir, 'signals', c.task.taskKey)).filter(name => name.endsWith('.json'));
  assert.deepEqual(signals, [`${c.ch.nonce}.json`]);
});
