// REQ-139 / BATCH-141: replacing records and locking while Windows says that a file is busy.
// The refusals are injected in node:fs, so the same cases run on every system.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const { BUSY_LIMIT_MS, createFile, createLockFile, replaceFile, withFileLock, withWaitLimit } = require('../dist/tools/atomicFile.js');
const { approveTask, queueDispatch, queryTasks } = require('../dist/tools/taskQueue.js');
const { ackSignal, emitSignal, readSignal } = require('../dist/tools/signals.js');
const { answerChallenge, openChallenge } = require('../dist/tools/challenges.js');
const { runBridge } = require('../dist/codexBridge.js');
const { runListener } = require('../dist/signalListener.js');
const { runMonitor } = require('../dist/hubMonitor.js');
const { makeFakeAppServer, THREAD } = require('./fakeAppServer.cjs');

const NONCE = '0123456789abcdef0123456789abcdef';
const TASK = { repo: 'conn2flow-ai-workspace', req_id: 'REQ-139', batch_id: 'BATCH-141', prompt: 'Arquivo ocupado' };
const CODES = ['EPERM', 'EACCES', 'EBUSY'];
const refusal = (code, call) => Object.assign(new Error(`${code}: recusa simulada, ${call}`), { code, syscall: call });

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-atomic-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 50 }));
  return dir;
}

function platform(t, value) {
  const real = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', { ...real, value });
  t.after(() => Object.defineProperty(process, 'platform', real));
}

/**
 * Refuses a call of node:fs. `matches` receives its arguments; `codes` are the answers in order, and the last
 * one repeats when `forever`. Each refusal moves performance.now by `step` ms, so a lasting one ends at once.
 */
function refuse(t, name, matches, codes, { forever = false, step = 0 } = {}) {
  const [call, now] = [fs[name], performance.now];
  const seen = { refused: 0 };
  let moved = 0;
  performance.now = () => now.call(performance) + moved;
  fs[name] = (...args) => {
    if (!matches(...args.map(String)) || (!forever && seen.refused >= codes.length)) return call(...args);
    moved += step;
    throw refusal(codes[Math.min(seen.refused++, codes.length - 1)], name);
  };
  seen.stop = () => { fs[name] = call; performance.now = now; };
  t.after(seen.stop);
  return seen;
}

const filesUnder = dir => fs.readdirSync(dir, { recursive: true }).map(String);
const leftovers = dir => filesUnder(dir).filter(name => /\.(tmp|lock)$/.test(name));

/** One operation for each place that replaces a record: `busy` tells which renames are of that place. */
const FLOWS = {
  'fila (approveTask)': async queueDir => {
    const task = await queueDispatch(TASK, queueDir);
    return { busy: /tasks/, act: () => approveTask({ task_id: task.taskId, approved_by: 'Humano' }, queueDir), done: value => assert.equal(value.status, 'approved'),
      kept: async () => assert.equal((await queryTasks({ task_id: task.taskId }, queueDir)).tasks[0].task.status, 'dispatched') };
  },
  'sinais (ackSignal)': async queueDir => {
    const { taskId } = await queueDispatch(TASK, queueDir);
    await emitSignal({ task_id: taskId, nonce: NONCE, code: 'mobile_reply', ttl_seconds: 120 }, queueDir);
    return { busy: /signals/, act: () => ackSignal({ task_id: taskId, nonce: NONCE, receiver: 'codex' }, queueDir), done: value => assert.equal(value.status, 'acked'),
      kept: async () => assert.equal((await readSignal({ task_id: taskId, nonce: NONCE }, queueDir)).status, 'emitted') };
  },
  'desafios (answerChallenge)': async queueDir => {
    const { taskId } = await queueDispatch(TASK, queueDir);
    const { code } = await openChallenge({ task_id: taskId, ttl_seconds: 300 }, queueDir);
    const act = () => answerChallenge({ reply: `OK ${code}` }, queueDir);
    return { busy: /challenges/, act, done: value => assert.equal(value.result, 'answered'),
      kept: async () => assert.equal((await act()).result, 'answered', 'a mesma resposta ainda vale depois da falha') };
  },
  'ponte (runBridge)': async (queueDir, t) => {
    const { taskId } = await queueDispatch(TASK, queueDir);
    await emitSignal({ task_id: taskId, nonce: NONCE, code: 'mobile_reply', ttl_seconds: 120 }, queueDir);
    const app = makeFakeAppServer(path.join(tempDir(t), 'codex'), 'ok');
    return { busy: /turns/, act: () => runBridge({ taskId, nonce: NONCE, threadId: THREAD, timeoutSeconds: 30, queueDir, codex: app.codex }),
      done: value => { assert.equal(value.outcome, 'acked'); assert.equal(app.count('turn/start'), 1); },
      kept: async () => assert.equal(app.count('turn/start'), 0, 'sem o registro, o turno não é enviado') };
  },
  'monitor (status)': async queueDir => ({ busy: /status\.json/, act: () => monitor(queueDir), done: value => assert.equal(value.outcome, 'deadline'), kept: async () => {} }),
  'monitor (trava assumida)': async queueDir => {
    const lock = plantLock(queueDir, DEAD);
    return { busy: /monitor\.lock/, act: () => monitor(queueDir, { takeoverStaleLock: true }), done: value => assert.equal(value.outcome, 'deadline'),
      kept: async () => { assert.equal(fs.readFileSync(lock, 'utf8'), DEAD); fs.unlinkSync(lock); } };
  }
};

const DEAD = JSON.stringify({ pid: 2 ** 30, token: 'x' });

function plantLock(queueDir, body) {
  const lock = path.join(queueDir, 'locks', 'monitor.lock');
  fs.mkdirSync(path.dirname(lock), { recursive: true });
  fs.writeFileSync(lock, body);
  return lock;
}

/** Runs to its deadline at once, on a clock that only the waits move. */
function monitor(queueDir, extra = {}) {
  let clock = Date.now();
  return runMonitor({ threadId: THREAD, maxMinutes: 1, intervalMs: 60000, queueDir, now: () => clock, sleep: async ms => { clock += ms; }, ...extra });
}

for (const [name, prepare] of Object.entries(FLOWS)) {
  test(`${name}: recusa passageira do Windows é tentada de novo, sem deixar temporário`, async t => {
    const queueDir = tempDir(t);
    const flow = await prepare(queueDir, t);
    platform(t, 'win32');
    const refused = refuse(t, 'renameSync', (from, to) => flow.busy.test(to), CODES);
    flow.done(await flow.act());
    assert.equal(refused.refused, CODES.length);
    assert.deepEqual(leftovers(queueDir), []);
  });

  for (const [system, attempts] of [['win32', 3], ['linux', 1]]) {
    test(`${name}: recusa permanente (${system}) devolve o erro original, sem temporário e sem gravar`, async t => {
      const queueDir = tempDir(t);
      const flow = await prepare(queueDir, t);
      platform(t, system);
      const refused = refuse(t, 'renameSync', (from, to) => flow.busy.test(to), ['EPERM'], { forever: true, step: BUSY_LIMIT_MS / 2 - 50 });
      await assert.rejects(flow.act(), { code: 'EPERM', syscall: 'renameSync' });
      assert.equal(refused.refused, attempts);
      refused.stop();
      assert.deepEqual(filesUnder(queueDir).filter(file => file.endsWith('.tmp')), []);
      await flow.kept();
      assert.deepEqual(leftovers(queueDir), []);
    });
  }
}

test('substituição: o erro ao apagar o temporário não esconde o original', t => {
  const file = path.join(tempDir(t), 'registro.json');
  fs.writeFileSync(file, 'antes');
  refuse(t, 'renameSync', () => true, ['ENOSPC'], { forever: true });
  refuse(t, 'unlinkSync', name => name.endsWith('.tmp'), ['EIO'], { forever: true });
  assert.throws(() => replaceFile(file, 'depois'), { code: 'ENOSPC' });
  assert.equal(fs.readFileSync(file, 'utf8'), 'antes');
});

test('substituição: escrita interrompida do temporário também o apaga', t => {
  const dir = tempDir(t);
  const write = fs.writeFileSync;
  t.after(() => { fs.writeFileSync = write; });
  fs.writeFileSync = (file, ...rest) => { write(file, 'metade'); throw refusal('ENOSPC', 'write'); };
  assert.throws(() => replaceFile(path.join(dir, 'registro.json'), 'inteiro'), { code: 'ENOSPC' });
  assert.deepEqual(fs.readdirSync(dir), []);
});

test('criação: o temporário perde o nome antes de ser fechado, para o antivírus não reter o registro novo', t => {
  const file = path.join(tempDir(t), 'registro.json');
  const [open, unlink] = [fs.openSync, fs.unlinkSync];
  t.after(() => Object.assign(fs, { openSync: open, unlinkSync: unlink }));
  let handle;
  let removedWhileOpen = false;
  fs.openSync = (...args) => (handle = open(...args));
  fs.unlinkSync = name => { removedWhileOpen = fs.fstatSync(handle).isFile(); unlink(name); };
  assert.equal(createFile(file, 'inteiro'), true);
  assert.equal(removedWhileOpen, true);
  assert.throws(() => fs.fstatSync(handle), { code: 'EBADF' }, 'fechado no fim');
  assert.equal(fs.readFileSync(file, 'utf8'), 'inteiro');
});

test('criação: não sobrescreve, repete recusa passageira e não deixa temporário em nenhum caso', t => {
  const dir = tempDir(t);
  const file = path.join(dir, 'registro.json');
  platform(t, 'win32');
  const lasting = refuse(t, 'linkSync', () => true, ['EPERM'], { forever: true, step: BUSY_LIMIT_MS });
  assert.throws(() => createFile(file, 'a'), { code: 'EPERM' });
  assert.deepEqual(fs.readdirSync(dir), []);
  lasting.stop();
  refuse(t, 'linkSync', () => true, CODES);
  assert.equal(createFile(file, 'a'), true);
  assert.equal(createFile(file, 'b'), false);
  assert.equal(fs.readFileSync(file, 'utf8'), 'a');
  assert.deepEqual(fs.readdirSync(dir), ['registro.json']);
});

test('trava da fila: recusa do Windows ao criar e ao apagar é aguardada; a operação roda uma vez', async t => {
  platform(t, 'win32');
  const lock = path.join(tempDir(t), 'x.lock');
  const [creating, removing] = [refuse(t, 'openSync', name => name === lock, CODES), refuse(t, 'unlinkSync', name => name === lock, CODES)];
  let runs = 0;
  assert.equal(await withFileLock(lock, 50, 0, 'presa', () => ++runs), 1);
  assert.deepEqual([creating.refused, removing.refused, fs.existsSync(lock)], [3, 3, false]);
});

test('trava da fila: criação sempre recusada termina com a causa; trava alheia continua dizendo que está presa', async t => {
  const lock = path.join(tempDir(t), 'x.lock');
  const never = () => assert.fail('a operação não pode rodar sem a trava');
  platform(t, 'win32');
  const refused = refuse(t, 'openSync', name => name === lock, ['EPERM'], { forever: true });
  await assert.rejects(withFileLock(lock, 3, 0, 'presa', never), err => /Cannot create the lock file .*EPERM/.test(err.message) && err.cause.code === 'EPERM');
  assert.equal(refused.refused, 3);
  platform(t, 'linux');
  await assert.rejects(withFileLock(lock, 3, 0, 'presa', never), { code: 'EPERM' });
  assert.equal(refused.refused, 4, 'fora do Windows, falha na hora');
  refused.stop();
  fs.writeFileSync(lock, 'alheia');
  await assert.rejects(withFileLock(lock, 3, 0, 'presa', never), /^Error: presa$/);
  assert.equal(fs.readFileSync(lock, 'utf8'), 'alheia');
});

test('trava da fila: se a operação falha e a trava não sai, o erro da operação é o que aparece', async t => {
  const lock = path.join(tempDir(t), 'x.lock');
  refuse(t, 'unlinkSync', name => name === lock, ['EIO'], { forever: true });
  await assert.rejects(withFileLock(lock, 3, 0, 'presa', () => { throw new Error('da operação'); }), /da operação/);
});

test('trava da fila: dono vivo é esperado além das tentativas, até o limite; dono morto não', async t => {
  const lock = path.join(tempDir(t), 'x.lock');
  const order = [];
  const slow = withFileLock(lock, 3, 0, 'presa', async () => { await new Promise(resolve => setTimeout(resolve, 600)); order.push('dono'); });
  await withFileLock(lock, 3, 20000, 'presa', () => order.push('concorrente'));
  await slow;
  assert.deepEqual(order, ['dono', 'concorrente']);

  const never = () => assert.fail('a operação não pode rodar sem a trava');
  for (const [content, limit, abandoned] of [[`${process.pid} agora`, 300, false], ['', 300, false], [`${2 ** 30} antes`, 60000, true], ['formato desconhecido', 60000, true]]) {
    fs.writeFileSync(lock, content);
    const started = performance.now();
    await assert.rejects(withFileLock(lock, 3, limit, 'presa', never), err => /^Error: presa$/.test(String(err)) && err.abandoned === abandoned);
    assert.ok(performance.now() - started < 20000);
    assert.equal(fs.readFileSync(lock, 'utf8'), content);
  }
});

test('trava da fila: dono de outro usuário está vivo, mesmo sem permissão para consultá-lo', async t => {
  const lock = path.join(tempDir(t), 'x.lock');
  const kill = process.kill;
  t.after(() => { process.kill = kill; });
  fs.writeFileSync(lock, '4321 antes');
  for (const [code, abandoned] of [['EPERM', false], ['ESRCH', true]]) {
    process.kill = (pid, signal) => { assert.deepEqual([pid, signal], [4321, 0]); throw refusal(code, 'kill'); };
    await assert.rejects(withFileLock(lock, 3, 100, 'presa', () => assert.fail('a operação não pode rodar sem a trava')), err => String(err) === 'Error: presa' && err.abandoned === abandoned, code);
  }
});

test('limite de espera esgotado: cada passo, inclusive a trava, ainda é tentado uma vez, e só uma', async t => {
  const dir = tempDir(t);
  const [lock, file] = [path.join(dir, 'x.lock'), path.join(dir, 'registro.json')];
  platform(t, 'win32');
  await withWaitLimit(0, async expired => {
    assert.equal(expired(), true);
    assert.equal(await withFileLock(lock, 50, 60000, 'presa', () => replaceFile(file, 'gravado')), true, 'trava livre ainda é obtida');
    assert.equal(fs.readFileSync(file, 'utf8'), 'gravado');
    assert.deepEqual(fs.readdirSync(dir), ['registro.json']);

    const renaming = refuse(t, 'renameSync', () => true, ['EPERM'], { forever: true });
    assert.throws(() => replaceFile(file, 'outro'), { code: 'EPERM' });
    assert.equal(renaming.refused, 1);
    renaming.stop();

    fs.writeFileSync(lock, `${process.pid} agora`);
    const open = fs.openSync;
    let tries = 0;
    fs.openSync = (...args) => { if (args[0] === lock) tries += 1; return open(...args); };
    try {
      await assert.rejects(withFileLock(lock, 50, 60000, 'presa', () => assert.fail('a operação não pode rodar sem a trava')), /^Error: presa$/);
    } finally {
      fs.openSync = open;
    }
    assert.equal(tries, 1);
  });
});

test('fila, sinais e desafios esperam o dono vivo que o Windows atrasou', async t => {
  const queueDir = tempDir(t);
  const [queued, other] = [await queueDispatch(TASK, queueDir), await queueDispatch({ ...TASK, project: 'outro' }, queueDir)];
  await emitSignal({ task_id: queued.taskId, nonce: NONCE, code: 'mobile_reply', ttl_seconds: 120 }, queueDir);
  const hold = (name, ms) => {
    const lock = path.join(queueDir, 'locks', name);
    fs.writeFileSync(lock, `${process.pid} ${new Date().toISOString()}`);
    setTimeout(() => fs.unlinkSync(lock), ms);
  };
  hold(`${queued.taskKey}.lock`, 6000);
  hold(`signal__${queued.taskKey}__${NONCE}.lock`, 6000);
  hold('challenge__queue.lock', 12000);
  const [approved, acked, challenge] = await Promise.all([
    approveTask({ task_id: queued.taskId, approved_by: 'Humano' }, queueDir),
    ackSignal({ task_id: queued.taskId, nonce: NONCE, receiver: 'codex' }, queueDir),
    openChallenge({ task_id: other.taskId, ttl_seconds: 300 }, queueDir)
  ]);
  assert.deepEqual([approved.status, acked.status, challenge.status], ['approved', 'acked', 'pending']);
  assert.deepEqual(leftovers(queueDir), []);
});

test('receptor, ponte e monitor: trava trocada durante a execução é de outro e fica como está', async t => {
  const queueDir = tempDir(t);
  const { taskId } = await queueDispatch(TASK, queueDir);
  const swap = name => {
    const lock = path.join(queueDir, 'locks', name);
    assert.ok(fs.existsSync(lock), name);
    fs.writeFileSync(lock, 'de outro dono');
    return lock;
  };
  const run = async (kind, action) => {
    const nonce = crypto.randomBytes(16).toString('hex');
    await emitSignal({ task_id: taskId, nonce, code: 'mobile_reply', ttl_seconds: 120 }, queueDir);
    let lock;
    // The confirmation is the last step under the lock.
    const signals = { readSignal, ackSignal: (...args) => { lock = swap(`${kind}__${taskId}__${nonce}.lock`); return ackSignal(...args); } };
    assert.equal((await action({ taskId, nonce, timeoutSeconds: 30, queueDir, signals })).outcome, 'acked');
    assert.equal(fs.readFileSync(lock, 'utf8'), 'de outro dono', kind);
  };
  const dir = tempDir(t);
  const script = path.join(dir, 'codex.cjs');
  fs.writeFileSync(script, `let input = ''; process.stdin.on('data', chunk => { input += chunk; }).on('end', () => {
    for (const event of [{ type: 'item.completed', item: { type: 'agent_message', text: /ACK .*/.exec(input)[0] } }, { type: 'turn.completed' }]) console.log(JSON.stringify(event));
  });`);
  await run('listener', options => runListener({ ...options, codex: { command: process.execPath, prefixArgs: [script] } }));
  await run('bridge', options => runBridge({ ...options, threadId: THREAD, codex: makeFakeAppServer(path.join(dir, 'app'), 'ok').codex }));

  let clock = Date.now();
  let lock;
  const other = JSON.stringify({ pid: process.pid, token: 'outro' });
  const result = await runMonitor({ threadId: THREAD, maxMinutes: 1, intervalMs: 60000, queueDir, now: () => clock,
    sleep: async ms => { lock = swap('monitor.lock'); fs.writeFileSync(lock, other); clock += ms; } });
  assert.equal(result.outcome, 'deadline');
  assert.equal(fs.readFileSync(lock, 'utf8'), other);
});

test('trava de execução: só EEXIST significa trava alheia; conteúdo que não pôde ser escrito não deixa trava', t => {
  const lock = path.join(tempDir(t), 'x.lock');
  platform(t, 'win32');
  const lasting = refuse(t, 'openSync', name => name === lock, ['EPERM'], { forever: true, step: BUSY_LIMIT_MS });
  assert.throws(() => createLockFile(lock, 'a'), { code: 'EPERM' });
  lasting.stop();
  const writing = refuse(t, 'writeSync', () => true, ['EBUSY'], { forever: true });
  assert.throws(() => createLockFile(lock, 'a'), { code: 'EBUSY' });
  assert.equal(fs.existsSync(lock), false);
  writing.stop();
  refuse(t, 'openSync', name => name === lock, CODES);
  assert.equal(createLockFile(lock, 'a'), true);
  assert.equal(createLockFile(lock, 'b'), false);
  assert.equal(fs.readFileSync(lock, 'utf8'), 'a');
});

test('receptor: recusa passageira ao criar e ao soltar a trava não vira erro nem trava órfã', async t => {
  const queueDir = tempDir(t);
  const { taskId } = await queueDispatch(TASK, queueDir);
  await emitSignal({ task_id: taskId, nonce: NONCE, code: 'mobile_reply', ttl_seconds: 120 }, queueDir);
  platform(t, 'win32');
  const isLock = name => name.includes('listener__');
  const [creating, removing] = [refuse(t, 'openSync', isLock, ['EPERM']), refuse(t, 'unlinkSync', isLock, ['EBUSY'])];
  const result = await runListener({ taskId, nonce: NONCE, timeoutSeconds: 20, queueDir, codex: { command: path.join(queueDir, 'nao-existe.exe'), prefixArgs: [] } });
  assert.deepEqual([result.outcome, result.reason], ['codex_rejected', 'spawn_error']);
  assert.deepEqual([creating.refused, removing.refused, leftovers(queueDir)], [1, 1, []]);
});

test('monitor: outro assume a trava durante a espera e continua sendo o único dono', async t => {
  const queueDir = tempDir(t);
  const lock = plantLock(queueDir, DEAD);
  const other = JSON.stringify({ pid: process.pid, token: 'outro' });
  platform(t, 'win32');
  const rename = fs.renameSync;
  t.after(() => { fs.renameSync = rename; });
  let tries = 0;
  fs.renameSync = (from, to) => {
    if (to !== lock || tries++ > 0) return rename(from, to);
    fs.writeFileSync(lock, other);
    throw refusal('EPERM', 'rename');
  };
  assert.equal((await monitor(queueDir, { takeoverStaleLock: true })).outcome, 'already_running');
  assert.equal(fs.readFileSync(lock, 'utf8'), other);
  assert.deepEqual(leftovers(queueDir), [path.join('locks', 'monitor.lock')]);
});

test('monitor: trava de dono vivo que está ocupada não é tratada como abandonada', async t => {
  const queueDir = tempDir(t);
  const body = JSON.stringify({ pid: process.pid, token: 'vivo' });
  const lock = plantLock(queueDir, body);
  platform(t, 'win32');
  const refused = refuse(t, 'readFileSync', name => name === lock, ['EBUSY', 'EPERM']);
  assert.equal((await monitor(queueDir, { takeoverStaleLock: true })).outcome, 'already_running');
  assert.equal(refused.refused, 2);
  assert.equal(fs.readFileSync(lock, 'utf8'), body);
});

for (const [title, mode, seconds, held, expected] of [
  ['passou do prazo', 'ok', 5, 5000, ['timeout', 'timeout']],
  ['outro cliente ocupou a conversa', 'busy_after_resume', 30, 1000, ['busy_timeout', 'busy_timeout']],
  ['o servidor pediu uma aprovação', 'request_after_resume', 30, 1000, ['codex_rejected', 'server_request']]
]) {
  test(`ponte: se durante a gravação demorada do registro ${title}, o turno não é enviado`, async t => {
    const queueDir = tempDir(t);
    const { taskId } = await queueDispatch(TASK, queueDir);
    await emitSignal({ task_id: taskId, nonce: NONCE, code: 'mobile_reply', ttl_seconds: 120 }, queueDir);
    const app = makeFakeAppServer(path.join(tempDir(t), 'codex'), mode);
    const rename = fs.renameSync;
    t.after(() => { fs.renameSync = rename; });
    let first = true;
    fs.renameSync = (from, to) => {
      if (first && to.includes('turns')) { first = false; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, held); }
      rename(from, to);
    };
    const result = await runBridge({ taskId, nonce: NONCE, threadId: THREAD, timeoutSeconds: seconds, queueDir, codex: app.codex });
    assert.deepEqual([result.outcome, result.reason, app.count('turn/start')], [...expected, 0]);
  });
}

test('reivindicação concorrente entre processos com recusas constantes: um vencedor por tarefa, sem sobras', async t => {
  const [queueDir, rounds, processes] = [tempDir(t), 8, 6];
  const tasks = [];
  for (let round = 1; round <= rounds; round += 1) {
    tasks.push(await queueDispatch({ ...TASK, project: `p${round}` }, queueDir));
    await approveTask({ task_id: tasks.at(-1).taskId, approved_by: 'Humano' }, queueDir);
  }
  const script = path.join(queueDir, 'claimer.cjs');
  fs.writeFileSync(script, `
    const fs = require('node:fs');
    Object.defineProperty(process, 'platform', { value: 'win32' });
    for (const name of ['renameSync', 'openSync', 'unlinkSync']) {
      const real = fs[name];
      fs[name] = (...args) => {
        if (args.some(arg => /[\\\\/](tasks|locks)[\\\\/]/.test(String(arg))) && Math.random() < 0.3) throw Object.assign(new Error('EPERM simulado'), { code: 'EPERM' });
        return real(...args);
      };
    }
    const { claimTask } = require(${JSON.stringify(path.join(__dirname, '..', 'dist', 'tools', 'taskQueue.js'))});
    (async () => {
      const answers = [];
      for (const id of ${JSON.stringify(tasks.map(task => task.taskId))}) {
        answers.push(await claimTask({ task_id: id, executor: 'p' + process.pid }, ${JSON.stringify(queueDir)}).then(() => 'won', err => err.message));
      }
      process.stdout.write(JSON.stringify(answers));
    })();`);
  const answers = await Promise.all(Array.from({ length: processes }, () => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script], { stdio: ['ignore', 'pipe', 'inherit'] });
    let output = '';
    child.stdout.on('data', chunk => { output += chunk; });
    child.on('error', reject);
    child.on('close', code => (code === 0 ? resolve(JSON.parse(output)) : reject(new Error(`code ${code}`))));
  })));
  tasks.forEach((task, index) => {
    const round = answers.map(list => list[index]);
    assert.equal(round.filter(answer => answer === 'won').length, 1, JSON.stringify(round));
    assert.ok(round.every(answer => answer === 'won' || /claimed/.test(answer)), JSON.stringify(round));
  });
  assert.deepEqual(leftovers(queueDir), []);
});
