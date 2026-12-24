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
  const start = Math.ceil(performance.now()); // whole, so that the sums below are exact
  const real = Object.fromEntries(Object.keys(steps).map(name => [name, fs[name]]));
  const clock = { moved: 0, move: ms => { clock.moved += ms; }, stop: () => { performance.now = now; Object.assign(fs, real); } };
  performance.now = () => start + clock.moved;
  for (const [name, step] of Object.entries(steps)) fs[name] = (...args) => { step(path.basename(String(args[name === 'linkSync' ? 1 : 0])), clock); return real[name](...args); };
  t.after(clock.stop);
  return clock;
}

async function pendingChallenge(t, owner = `${process.pid} ${new Date().toISOString()}`) {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 900 }, queueDir);
  const lock = path.join(queueDir, 'locks', LOCK);
  if (owner !== null) fs.writeFileSync(lock, owner);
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

// REQ-148 / BATCH-150: the two other ways to lose the reply. The pauses between tries end at once and, as above,
// only the steps move the clock.
const DEAD_OWNER = `${2 ** 30} 2026-01-01T00:00:00.000Z`;

function noPauses(t) {
  const { setTimeout: real } = globalThis;
  globalThis.setTimeout = (fn, ms, ...args) => (ms <= 15 ? setImmediate(fn, ...args) : real(fn, ms, ...args));
  t.after(() => { globalThis.setTimeout = real; });
}

function onPlatform(t, value) {
  const real = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', { ...real, value });
  t.after(() => Object.defineProperty(process, 'platform', real));
}

function assertUnconfirmed(result, code, message, stderr) {
  assert.equal(result.exitCode, 0);
  assert.equal(parseContext(result.stdout), message);
  assert.equal(result.stderr, `challengeHook: ${stderr}; not confirmed\n`);
  assert.equal(result.stdout.includes(code), false);
  assert.doesNotMatch(result.stdout, /não foi concluída|nenhum sinal|não foi gravada/, 'não afirma o que não sabe');
}
const assertAbandoned = (result, code) => assertUnconfirmed(result, code, HOOK_MESSAGES.abandonedLock(), 'lock without a known running owner');
const assertRefused = (result, code) => assertUnconfirmed(result, code, HOOK_MESSAGES.refused(), 'file refused by Windows');

test('avisos de resposta não confirmada: o texto que protege a trava e a resposta é fixo', () => {
  const abandoned = HOOK_MESSAGES.abandonedLock();
  assert.ok(abandoned.includes('sem dono ativo identificado neste sistema. Só o operador decide removê-la, e só depois de conferir que nenhum processo do Hub a usa, neste sistema ou em outro com a mesma fila (WSL, contêiner).'), abandoned);
  assert.ok(abandoned.indexOf('depois de conferir') < abandoned.indexOf('envie o mesmo código de novo'), abandoned);
  for (const text of [abandoned, HOOK_MESSAGES.refused()]) {
    assert.ok(text.includes('não foi possível confirmar a resposta'), text);
    assert.ok(text.includes('A resposta pode já estar gravada'), text);
    assert.ok(text.endsWith('Isto não autoriza nenhuma ação.'), text);
  }
});

const signalsOf = c => {
  const dir = path.join(c.queueDir, 'signals', c.task.taskKey);
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter(name => name.endsWith('.json')) : [];
};
const statusOf = c => JSON.parse(fs.readFileSync(c.file, 'utf8')).status;

for (const [title, lockOf, content] of [
  ['do desafio, de processo que não existe', c => c.lock, DEAD_OWNER],
  ['do desafio, em formato desconhecido', c => c.lock, 'conteúdo estranho'],
  ['do sinal, de processo que não existe', c => path.join(c.queueDir, 'locks', `signal__${c.task.taskKey}__${c.ch.nonce}.lock`), DEAD_OWNER]
]) {
  test(`trava órfã ${title}: avisa em todo envio, não remove nada, e o código vale depois da remoção`, async t => {
    noPauses(t);
    const c = await pendingChallenge(t, null);
    const lock = lockOf(c);
    fs.writeFileSync(lock, content);
    const snapshot = sha(c.file);
    for (let round = 0; round < 2; round += 1) {
      assertAbandoned(await c.hook(), c.ch.code);
      assert.equal(fs.readFileSync(lock, 'utf8'), content, 'a trava fica como está');
      assert.equal(sha(c.file), snapshot);
      assert.deepEqual(signalsOf(c), []);
    }
    fs.unlinkSync(lock);
    assert.equal(parseContext((await c.hook()).stdout), HOOK_MESSAGES.answered(c.ch.challengeId));
    assert.deepEqual(signalsOf(c), [`${c.ch.nonce}.json`]);
  });
}

test('trava órfã: o aviso é o dela mesmo quando o limite de 20 s acaba antes das tentativas', async t => {
  noPauses(t);
  const c = await pendingChallenge(t, DEAD_OWNER);
  movedClock(t, { openSync: (name, { move }) => { if (name === LOCK) move(500); } });
  const result = await c.hook();
  assert.ok(result.waited >= 15000 && result.waited <= MAX_WAIT_MS, String(result.waited));
  assertAbandoned(result, c.ch.code);
});

test('trava sem dono conhecido por ser recente, ou solta no fim da espera, não é dada como órfã, mas há aviso', async t => {
  noPauses(t);
  const empty = await pendingChallenge(t, '');
  const clock = movedClock(t, { openSync: (name, { move }) => { if (name === LOCK) move(500); } });
  assertTimedOut(await empty.hook());
  assert.equal(fs.readFileSync(empty.lock, 'utf8'), '');
  clock.stop();

  const released = await pendingChallenge(t, DEAD_OWNER);
  let reads = 0;
  movedClock(t, { readFileSync: name => { if (name === LOCK && ++reads > 1) throw Object.assign(new Error('ENOENT: simulado'), { code: 'ENOENT' }); } });
  assertTimedOut(await released.hook());
  assert.equal(reads, 2);
});

/** Each place where Windows may refuse: call, file, time of each try, and what is on disk after the refusal. */
const REFUSALS = {
  'ao criar a trava': ['openSync', name => name === LOCK, 5, { status: 'pending', signals: 0 }],
  'ao gravar o sinal': ['linkSync', () => true, 500, { status: 'pending', signals: 0 }],
  'ao gravar o desafio': ['renameSync', name => name.startsWith('ch-'), 500, { status: 'pending', signals: 1 }],
  'ao soltar a trava, com a resposta já gravada': ['unlinkSync', name => name === LOCK, 500, { status: 'answered', signals: 1 }]
};

for (const [title, [call, matches, step, after]] of Object.entries(REFUSALS)) {
  for (const code of ['EPERM', 'EBUSY']) {
    test(`recusa do Windows (${code}) por mais de 2,5 s ${title}: avisa antes do limite de 20 s`, async t => {
      noPauses(t);
      onPlatform(t, 'win32');
      const c = await pendingChallenge(t, null);
      const clock = movedClock(t, { [call]: (name, { move }) => {
        if (!matches(name)) return;
        move(step);
        throw Object.assign(new Error(`${code}: recusa simulada, ${call}`), { code });
      } });
      const result = await c.hook();
      clock.stop();
      assert.ok(result.waited >= 2495 && result.waited < 15000, String(result.waited));
      assertRefused(result, c.ch.code);
      assert.deepEqual({ status: statusOf(c), signals: signalsOf(c).length }, after);

      if (after.status === 'pending') {
        assert.deepEqual(locksOf(c.queueDir), []);
        assert.equal(parseContext((await c.hook()).stdout), HOOK_MESSAGES.answered(c.ch.challengeId));
      } else {
        // The hook has ended by the next message, so the lock it could not release has no owner.
        fs.writeFileSync(c.lock, DEAD_OWNER);
        assertAbandoned(await c.hook(), c.ch.code);
        fs.unlinkSync(c.lock);
        assert.equal((await c.hook()).stdout, '', 'desafio já respondido: nada a fazer');
      }
      assert.deepEqual(signalsOf(c), [`${c.ch.nonce}.json`]);
    });
  }
}

test('recusa ao ler o desafio também avisa; fora do Windows, o erro interno continua só no stderr', async t => {
  const c = await pendingChallenge(t, null);
  const clock = movedClock(t, { readFileSync: name => { if (name.startsWith('ch-')) throw Object.assign(new Error('EBUSY: simulado'), { code: 'EBUSY' }); } });
  onPlatform(t, 'win32');
  assertRefused(await c.hook(), c.ch.code);
  onPlatform(t, 'linux');
  const { stdout, stderr, exitCode } = await c.hook();
  assert.deepEqual({ stdout, stderr, exitCode }, { stdout: '', stderr: 'challengeHook: internal error; skipped\n', exitCode: 0 });
  clock.stop();
  assert.equal(statusOf(c), 'pending');
});
