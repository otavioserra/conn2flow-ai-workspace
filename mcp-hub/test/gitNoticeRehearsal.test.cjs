// REQ-132 / BATCH-134: rehearsal of the Git notices with real consumers. Each consumer is a program with its own
// Hub process; this file only gives them turns and checks the disposable repositories.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');
const { spawn, execFileSync } = require('node:child_process');

const PROGRAMS = path.join(__dirname, 'gitNoticeRehearsal');
const TASK = { reqId: 'REQ-132', batchId: 'BATCH-134' };
const REFERENCE = 'BATCH-134'; // record of a confirmation made outside the Hub
const LIMIT = 60000; // a turn takes about one second; past this, the consumer is stuck and the test says where
const GROUPS = process.platform !== 'win32';
const CHANGE = { file: 'a.txt', message: 'operação do ensaio' };

/** Two worktrees of one repository, another project, a queue and a notice folder. Everything disposable. */
function rehearsal(t, { limit = LIMIT } = {}) {
  const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-git-rehearsal-')));
  const running = [];
  t.after(async () => {
    await Promise.all(running.map(consumer => consumer.stop()));
    fs.rmSync(base, { recursive: true, force: true, maxRetries: 20, retryDelay: 50 });
  });
  const place = name => path.join(base, name);
  const [repo, tree, other, queue, clock] = ['matriz', 'arvore', 'outro', 'fila', 'relogio'].map(place);
  const env = {
    ...process.env,
    C2F_HUB_GIT_NOTICE_DIR: place('avisos'), C2F_HUB_QUEUE_DIR: queue, C2F_REHEARSAL_CLOCK: clock,
    NODE_OPTIONS: `--require "${path.join(PROGRAMS, 'clock.cjs').replaceAll('\\', '/')}"`,
    GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_TERMINAL_PROMPT: '0', GIT_CEILING_DIRECTORIES: base
  };
  for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'NODE_TEST_CONTEXT']) delete env[key];
  const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args],
    { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

  fs.writeFileSync(clock, '0');
  fs.mkdirSync(queue);
  for (const dir of [repo, other]) {
    fs.mkdirSync(dir);
    git(dir, 'init', '-q', '-b', 'main');
    for (const file of ['a.txt', 'b.txt']) fs.writeFileSync(path.join(dir, file), 'inicio\n');
    git(dir, 'add', '--', 'a.txt', 'b.txt');
    git(dir, 'commit', '-q', '-m', `inicio ${path.basename(dir)}`);
  }
  git(repo, 'worktree', 'add', '-q', '-b', 'feat/x', tree);

  /** Starts a consumer; every turn is one answered line. */
  function start(program, argument, extraEnv = {}) {
    const childEnv = { ...env, ...extraEnv };
    for (const key of Object.keys(childEnv)) if (childEnv[key] === undefined) delete childEnv[key];
    const child = spawn(process.execPath, [path.join(PROGRAMS, program), argument], { env: childEnv, stdio: ['pipe', 'pipe', 'pipe'], detached: GROUPS });
    // A frozen Hub outlives its consumer and keeps the error output open, so 'close' would never come. On Windows
    // the Hub ends with the consumer; elsewhere the two are a process group and end together.
    const kill = () => {
      if (!GROUPS) return child.kill('SIGKILL');
      try { process.kill(-child.pid, 'SIGKILL'); } catch (err) { if (err.code !== 'ESRCH') throw err; }
    };
    let stderr = '';
    child.stderr.on('data', chunk => { stderr += chunk; });
    const waiting = [];
    readline.createInterface({ input: child.stdout }).on('line', line => waiting.shift().resolve(JSON.parse(line)));
    let ended = null;
    let lastTurn = 'none';
    const closed = new Promise(resolve => child.on('close', (code, signal) => {
      const foreign = code && !stderr.includes('[ensaio] own exit') ? ', without reporting an exit of its own: ended by another process, or crashed' : '';
      ended = `${program} ended (code ${code}, signal ${signal}, pid ${child.pid}, last turn '${lastTurn}'${foreign})`;
      waiting.splice(0).forEach(({ reject }) => reject(new Error(`${ended}: ${stderr}`)));
      resolve();
    }));
    child.stdin.on('error', () => {}); // written to a consumer that is ending: 'close' reports it
    const consumer = {
      turn: (name, args = {}) => new Promise((resolve, reject) => {
        if (ended) return reject(new Error(`turn '${name}': ${ended}: ${stderr}`));
        const timer = setTimeout(() => {
          reject(new Error(`turn '${name}' of ${program} not answered in ${limit} ms: ${stderr}`));
          kill();
        }, limit);
        const settle = finish => value => { clearTimeout(timer); finish(value); };
        waiting.push({ resolve: settle(resolve), reject: settle(reject) });
        lastTurn = name;
        child.stdin.write(`${JSON.stringify({ turn: name, ...args })}\n`);
      }),
      stop: () => {
        if (ended) return closed;
        child.stdin.end();
        const timer = setTimeout(kill, limit);
        return closed.then(() => clearTimeout(timer));
      },
      crash: () => { kill(); return closed; },
      pid: child.pid,
      closed,
      /** Goes on only from an answer of the Hub: without a session, the test would fail later and somewhere else. */
      join: async args => {
        const joined = await consumer.turn('join', args);
        if (joined.outcome === 'failed') throw new Error(`turn 'join' of ${program} failed: ${joined.message}: ${stderr}`);
        return Object.assign(consumer, { joined });
      }
    };
    running.push(consumer);
    return consumer;
  }

  const participant = async (label, extra = {}, extraEnv) => {
    const consumer = start('participant.cjs', extra.owns ?? 'b.txt', extraEnv);
    return consumer.join({ tree: repo, project: 'matriz', label, ...extra.join });
  };
  const coordinator = (name = 'master') => start('coordinator.cjs', place(`${name}.json`));
  const master = async (extra = {}) => {
    const consumer = coordinator(extra.label);
    return consumer.join({ tree: repo, project: 'matriz', label: 'master', ...extra });
  };

  return {
    repo, tree, other, queue, git, participant, coordinator, master,
    head: (cwd = repo) => git(cwd, 'rev-parse', 'HEAD'),
    commits: (cwd = repo) => Number(git(cwd, 'rev-list', '--count', 'HEAD')),
    change: (cwd = repo, content = 'mudança do Master\n') => fs.writeFileSync(path.join(cwd, 'a.txt'), content),
    /** Someone who does not use the Hub moves the base. */
    move: (cwd = repo) => { git(cwd, 'commit', '-q', '--allow-empty', '-m', 'commit de terceiro'); return git(cwd, 'rev-parse', 'HEAD'); },
    pass: minutes => fs.writeFileSync(clock, String(minutes * 60000)),
    /** A Hub that obeys fault.cjs: `order` goes to its file, and its process number comes from another. */
    fault() {
      const file = place('defeito');
      return {
        env: { C2F_REHEARSAL_FAULT: file, NODE_OPTIONS: `${env.NODE_OPTIONS} --require "${path.join(PROGRAMS, 'fault.cjs').replaceAll('\\', '/')}"` },
        order: what => fs.writeFileSync(file, what),
        async frozen() {
          while (!fs.existsSync(`${file}.frozen`)) await new Promise(resolve => setTimeout(resolve, 20));
        },
        /** Fails if the process is still there after a while. */
        async assertGone() {
          const pid = Number(fs.readFileSync(`${file}.pid`, 'utf8'));
          for (let look = 0; look < 100; look++) {
            try { process.kill(pid, 0); } catch (err) { if (err.code === 'ESRCH') return; throw err; }
            await new Promise(resolve => setTimeout(resolve, 50));
          }
          process.kill(pid, 'SIGKILL');
          assert.fail(`the Hub (pid ${pid}) was left running`);
        }
      };
    },
    stop: () => Promise.all(running.map(consumer => consumer.stop()))
  };
}

const outcome = (answer, expected) => { assert.equal(answer.outcome, expected, JSON.stringify(answer)); return answer; };
const only = report => { assert.equal(outcome(report, 'checked').notices.length, 1, JSON.stringify(report)); return report.notices[0]; };
const announcedIn = report => only({ ...report, notices: report.notices.filter(item => item.state === 'announced') });

test('consumidor que acaba antes da vez: o erro diz se ele saiu sozinho, com o motivo, ou se foi encerrado por outro', async t => {
  const r = rehearsal(t);
  fs.writeFileSync(path.join(path.dirname(r.repo), 'estragado.json'), 'isto não é JSON');
  const broken = r.coordinator('estragado');
  await broken.closed;
  await assert.rejects(broken.turn('status'), err => /code 1, signal null/.test(err.message) && /SyntaxError/.test(err.message) && /own exit, code 1/.test(err.message)
    && !/ended by another process/.test(err.message));

  const b = await r.participant('claude-code');
  execFileSync(process.execPath, ['-e', `process.kill(${b.pid}, 'SIGKILL')`]);
  await b.closed;
  await assert.rejects(b.turn('check'), process.platform === 'win32'
    ? /code 1, signal null, pid \d+, last turn 'join', without reporting an exit of its own: ended by another process/
    : /code null, signal SIGKILL, pid \d+, last turn 'join'\)/);
});

test('operação completa: B ocupado impede, conclui, confirma; o Master faz um commit; C de outro projeto não vê nada', async t => {
  const r = rehearsal(t);
  const [a, b, c] = [await r.master(), await r.participant('claude-code'), await r.participant('outro', { join: { tree: r.other, project: 'outro' } })];
  assert.equal(a.joined.rootId, b.joined.rootId);
  assert.notEqual(a.joined.rootId, c.joined.rootId);
  const before = r.head();
  const isolated = r.head(r.other);

  outcome(await b.turn('work', { content: 'metade\n' }), 'working');
  fs.writeFileSync(path.join(r.repo, 'solto.txt'), 'de ninguém\n');
  r.change();
  const announced = outcome(await a.turn('announce', TASK), 'announced');
  assert.deepEqual([announced.baseHead, announced.notNotified], [before, ['claude-code']], 'abrir não é avisar');
  assert.deepEqual((await a.turn('begin')).blockers, ['no_response']);

  // B reads who is asking and what for, and answers from the state of its own file.
  const seen = only(await b.turn('check'));
  assert.deepEqual([seen.response, seen.reason], ['busy', 'unfinished_work']);
  assert.deepEqual(seen.declared, { project: 'matriz', agentLabel: 'master', role: 'architect', ...TASK });
  assert.deepEqual([seen.operation, seen.verified.authorSessionId, seen.verified.rootId, seen.verified.branch, seen.verified.baseHead],
    ['commit', a.joined.sessionId, a.joined.rootId, 'main', before]);
  assert.deepEqual(outcome(await c.turn('check'), 'checked').notices, []);
  assert.deepEqual(outcome(await a.turn('begin'), 'blocked').blockers, ['busy']);
  outcome(await a.turn('operate', CHANGE), 'no_clearance');
  assert.equal(r.head(), before);

  r.git(r.repo, 'checkout', '-q', '--', 'b.txt'); // B gives up its half
  assert.equal(only(await b.turn('check')).response, 'ready');
  const cleared = outcome(await a.turn('begin'), 'cleared');
  assert.deepEqual([cleared.basis, cleared.notNotified], ['confirmed', []]);
  assert.equal(r.head(), before, 'begin não move o HEAD: o Hub não executa Git');

  assert.equal(only(await b.turn('check')).handsOff, true);
  outcome(await b.turn('work', { content: 'durante a operação\n' }), 'waiting');
  const { head } = outcome(await a.turn('operate', CHANGE), 'operated');
  const closed = outcome(await a.turn('close'), 'concluded');
  assert.deepEqual([closed.headBefore, closed.headAfter], [before, head]);
  assert.equal(r.git(r.repo, 'rev-parse', `${head}^`), before);
  assert.equal(r.git(r.repo, 'show', '--name-only', '--format=', head), 'a.txt');
  assert.equal(r.commits(), 2);

  const end = only(await b.turn('check'));
  assert.deepEqual([end.state, end.headBefore, end.headAfter, end.headNow], ['concluded', before, head, head]);
  outcome(await b.turn('work', { content: 'depois\n' }), 'working');
  assert.equal(r.head(r.other), isolated);
  assert.deepEqual(fs.readdirSync(r.queue), [], 'a fila de tarefas não é tocada');
});

test('B lê e não responde, ou só está ciente, ou volta atrás depois do ready: a operação não começa', async t => {
  const r = rehearsal(t);
  const [a, b] = [await r.master(), await r.participant('claude-code')];
  r.change();
  const { eventId } = await a.turn('announce', TASK);
  only(await b.turn('check', { answer: false }));
  assert.deepEqual(outcome(await a.turn('begin'), 'blocked').blockers, ['no_response']);
  assert.equal((await a.turn('status', { eventId })).recipients[0].state, 'delivered', 'ler não é responder');
  assert.equal(only(await b.turn('check')).response, 'ready');
  outcome(await b.turn('work', { content: 'voltou a trabalhar\n' }), 'working');
  assert.deepEqual(outcome(await a.turn('begin', { manualRef: REFERENCE }), 'blocked').blockers, ['busy'], 'referência manual não substitui a resposta de B');
  outcome(await a.turn('operate', CHANGE), 'no_clearance');
  assert.equal(r.commits(), 1);
});

test('B ausente: nunca entrou, ou a presença expirou; só avança com referência e fica marcado como manual', async t => {
  const r = rehearsal(t);
  const a = await r.master();
  r.change();
  await a.turn('announce', TASK);
  assert.deepEqual(outcome(await a.turn('begin'), 'blocked').blockers, ['no_connected_recipient']);
  const b = await r.participant('claude-code');
  assert.equal(b.joined.open.length, 1, 'quem chega depois recebe o aviso aberto');
  assert.equal(only(await b.turn('check')).response, 'ready');
  await b.crash();
  r.pass(10);
  outcome(await a.turn('status', { eventId: b.joined.open[0].eventId }), 'announced');
  r.pass(16);
  assert.deepEqual(outcome(await a.turn('begin', { manualRef: REFERENCE }), 'blocked').blockers, ['recipient_expired'], 'o ready de quem sumiu não vale');
  const off = outcome(await a.turn('writeOff', { sessionId: b.joined.sessionId, evidenceRef: REFERENCE }), 'retired');
  assert.equal(off.declaredBy, a.joined.sessionId, 'a baixa é ato do Master, não resposta de B');

  const cleared = outcome(await a.turn('begin', { manualRef: REFERENCE }), 'cleared');
  assert.equal(cleared.basis, 'manual');
  assert.deepEqual(cleared.retired.map(item => [item.sessionId, item.evidenceRef]), [[b.joined.sessionId, REFERENCE]]);
  outcome(await a.turn('operate', CHANGE), 'operated');
  outcome(await a.turn('close'), 'concluded');
});

test('base manual sem referência do operador: o Master devolve a vez sem tocar no Git', async t => {
  const r = rehearsal(t);
  const [a, b, d] = [await r.master(), await r.participant('claude-code'), await r.participant('codex', { join: { tree: r.tree } })];
  r.change();
  await a.turn('announce', TASK);
  only(await b.turn('check', { answer: false }));
  outcome(await b.turn('leave'), 'left'); // it knew and left without saying ready
  assert.equal(only(await d.turn('check')).response, 'ready');
  const held = outcome(await a.turn('begin'), 'held');
  assert.deepEqual([held.basis, held.left, held.cancelReason], ['manual', [{ sessionId: b.joined.sessionId, lastResponse: null, settled: false }], 'author']);
  assert.equal(held.headBefore, held.headAfter);
  outcome(await a.turn('operate', CHANGE), 'no_clearance');
  assert.equal(r.commits(), 1);

  // The fact follows the next notice; with the reference of who checked, the operation goes on as manual.
  await a.turn('announce', TASK);
  assert.equal(announcedIn(await d.turn('check')).response, 'ready');
  const cleared = outcome(await a.turn('begin', { manualRef: REFERENCE }), 'cleared');
  assert.deepEqual([cleared.basis, cleared.left.map(item => item.sessionId)], ['manual', [b.joined.sessionId]]);
});

test('sessão sem suporte: o programa vê que não tem as ferramentas e nunca aparece como avisado', async t => {
  const r = rehearsal(t);
  const [a, b, cursor] = [await r.master(), await r.participant('claude-code'), await r.participant('cursor', {}, { C2F_HUB_GIT_NOTICE_DIR: undefined })];
  outcome(cursor.joined, 'unsupported');
  r.change();
  const { eventId, notNotified } = await a.turn('announce', { ...TASK, unsupported: [{ label: 'cursor', role: 'executor' }] });
  assert.deepEqual(notNotified, ['claude-code', 'cursor']);
  only(await b.turn('check'));
  const blocked = outcome(await a.turn('begin'), 'blocked');
  assert.deepEqual([blocked.blockers, blocked.notNotified], [['unsupported_session'], ['cursor']]);
  const cleared = outcome(await a.turn('begin', { manualRef: REFERENCE }), 'cleared');
  assert.deepEqual([cleared.basis, cleared.notNotified], ['manual', ['cursor']]);
  outcome(await a.turn('operate', CHANGE), 'operated');
  outcome(await a.turn('close'), 'concluded');
  const status = await a.turn('status', { eventId });
  assert.deepEqual(status.unsupported, [{ label: 'cursor', role: 'executor', state: 'unsupported' }]);
  assert.deepEqual(status.recipients.map(item => item.sessionId), [b.joined.sessionId]);
});

test('evento repetido: anunciar, iniciar e operar de novo, mesmo após reinício, dão um só aviso e um só commit', async t => {
  const r = rehearsal(t);
  const [a, b] = [await r.master(), await r.participant('claude-code')];
  r.change();
  const first = await a.turn('announce', TASK);
  const second = await a.turn('announce', TASK);
  assert.deepEqual([first.idempotent, second.idempotent, second.eventId], [false, true, first.eventId]);
  only(await b.turn('check'));
  only(await b.turn('check'));
  outcome(await a.turn('begin'), 'cleared');
  await a.crash();

  // Restarted between begin and the commit: the start is known, the permission is not renewed.
  const again = r.coordinator();
  outcome(await again.turn('operate', CHANGE), 'no_clearance');
  assert.equal((await again.turn('announce', TASK)).eventId, first.eventId);
  outcome(await again.turn('begin'), 'already_started');
  outcome(await again.turn('operate', CHANGE), 'no_clearance');
  assert.equal(r.commits(), 1);
  assert.equal((await again.turn('cancel')).cancelReason, 'author');

  const next = await again.turn('announce', TASK);
  assert.notEqual(next.eventId, first.eventId);
  assert.equal(announcedIn(await b.turn('check')).response, 'ready');
  outcome(await again.turn('begin'), 'cleared');
  const { head } = outcome(await again.turn('operate', CHANGE), 'operated');
  outcome(await again.turn('operate', CHANGE), 'no_clearance');
  await again.crash();

  // Restarted between the commit and the end: nothing is repeated, only closed.
  const last = r.coordinator();
  assert.equal((await last.turn('begin')).code, 'base_changed_after_begin');
  outcome(await last.turn('operate', CHANGE), 'no_clearance');
  assert.equal((await last.turn('close')).headAfter, head);
  assert.equal(r.commits(), 2);
});

test('HEAD muda entre a confirmação e o begin: o aviso cai, o ready não passa adiante e a base é lida de novo', async t => {
  const r = rehearsal(t);
  const [a, b] = [await r.master(), await r.participant('claude-code')];
  r.change();
  const first = await a.turn('announce', TASK);
  assert.equal(only(await b.turn('check')).response, 'ready');
  const moved = r.move();
  assert.deepEqual(outcome(await a.turn('begin'), 'announce_again').blockers, ['base_changed']);
  outcome(await a.turn('operate', CHANGE), 'no_clearance');

  const second = outcome(await a.turn('announce', TASK), 'announced');
  assert.notEqual(second.eventId, first.eventId);
  assert.equal(second.baseHead, moved);
  assert.deepEqual(outcome(await a.turn('begin'), 'blocked').blockers, ['no_response']);
  const report = outcome(await b.turn('check'), 'checked').notices;
  const [fallen, open] = [first, second].map(({ eventId }) => report.find(item => item.eventId === eventId));
  assert.deepEqual([fallen.state, fallen.cancelReason, fallen.headNow], ['cancelled', 'base_changed', moved]);
  assert.deepEqual([open.response, open.verified.baseHead], ['ready', moved]);
  outcome(await a.turn('begin'), 'cleared');
  outcome(await a.turn('operate', CHANGE), 'operated');
  assert.equal((await a.turn('close')).headBefore, moved);
});

test('HEAD muda entre o begin e o commit: o Master relê antes de operar, não faz o commit e anuncia de novo', async t => {
  const r = rehearsal(t);
  const [a, b] = [await r.master(), await r.participant('claude-code')];
  r.change();
  await a.turn('announce', TASK);
  await b.turn('check');
  outcome(await a.turn('begin'), 'cleared');
  const before = r.head();
  const moved = r.move();
  const stopped = outcome(await a.turn('operate', CHANGE), 'announce_again');
  assert.deepEqual([stopped.headBefore, stopped.headAfter, stopped.cancelReason], [before, moved, 'author']);
  assert.equal(r.head(), moved, 'nenhum commit do Master');
  outcome(await a.turn('operate', CHANGE), 'no_clearance');
  assert.equal((await a.turn('announce', TASK)).baseHead, moved);
});

test('branch muda entre o begin e o commit, com o mesmo HEAD: o Master não opera na branch errada', async t => {
  const r = rehearsal(t);
  const [a, b] = [await r.master(), await r.participant('claude-code')];
  const before = r.head();
  r.change();
  await a.turn('announce', TASK);
  await b.turn('check');
  outcome(await a.turn('begin'), 'cleared');
  r.git(r.repo, 'switch', '-q', '-c', 'outra');
  assert.equal(r.head(), before, 'só a branch mudou');
  assert.equal(outcome(await a.turn('operate', CHANGE), 'announce_again').cancelReason, 'author');
  outcome(await a.turn('operate', CHANGE), 'no_clearance');
  assert.deepEqual(['main', 'outra'].map(name => r.git(r.repo, 'rev-parse', name)), [before, before], 'nenhum commit do Master');
});

test('depois do desfecho, cada sessão lê o próprio HEAD, que pode não ser o do aviso', async t => {
  const r = rehearsal(t);
  const [a, b, d] = [await r.master(), await r.participant('claude-code'), await r.participant('codex', { join: { tree: r.tree } })];
  r.change();
  await a.turn('announce', TASK);
  for (const session of [b, d]) assert.equal(only(await session.turn('check')).response, 'ready');
  outcome(await a.turn('begin'), 'cleared');
  const { head } = outcome(await a.turn('operate', CHANGE), 'operated');
  outcome(await a.turn('close'), 'concluded');
  const moved = r.move(); // someone else commits before B looks
  const [here, there] = [only(await b.turn('check')), only(await d.turn('check'))];
  assert.deepEqual([here.headAfter, here.headNow], [head, moved]);
  assert.deepEqual([there.headAfter, there.headNow], [head, r.head(r.tree)]);
  assert.equal(new Set([head, moved, there.headNow]).size, 3);
});

test('B some depois de responder busy: a baixa só é aceita num aviso novo, e a última resposta continua visível', async t => {
  const r = rehearsal(t);
  const [a, b] = [await r.master(), await r.participant('claude-code')];
  r.change();
  await b.turn('work', { content: 'metade\n' });
  await a.turn('announce', TASK);
  assert.equal(only(await b.turn('check')).response, 'busy');
  await b.crash();
  r.pass(10);
  await a.turn('announce', TASK); // keeps the author present
  r.pass(16);
  const writeOff = { sessionId: b.joined.sessionId, evidenceRef: REFERENCE };
  assert.equal((await a.turn('writeOff', writeOff)).code, 'target_busy');
  outcome(await a.turn('cancel'), 'cancelled');
  outcome(await a.turn('announce', TASK), 'announced');
  outcome(await a.turn('writeOff', writeOff), 'retired');
  const cleared = outcome(await a.turn('begin', { manualRef: REFERENCE }), 'cleared');
  assert.deepEqual([cleared.basis, cleared.retired.map(item => item.lastResponse)], ['manual', ['busy']]);
});

test('B na mesma árvore percebe que o aviso ficou velho e não diz que está pronto', async t => {
  const r = rehearsal(t);
  const [a, b] = [await r.master(), await r.participant('claude-code')];
  r.change();
  await a.turn('announce', TASK);
  r.move();
  const seen = only(await b.turn('check'));
  assert.deepEqual([seen.response, seen.reason], ['received', 'stale_base']);
  outcome(await a.turn('begin'), 'announce_again');
});

test('cancelamento antes e depois do begin: B é liberado, com o motivo e o mesmo HEAD', async t => {
  const r = rehearsal(t);
  const [a, b] = [await r.master(), await r.participant('claude-code')];
  const before = r.head();
  for (const begun of [false, true]) {
    await a.turn('announce', TASK);
    assert.equal(only(await b.turn('check')).response, 'ready');
    if (begun) outcome(await a.turn('begin'), 'cleared');
    outcome(await a.turn('cancel'), 'cancelled');
    outcome(await a.turn('operate', CHANGE), 'no_clearance');
    const end = only(await b.turn('check'));
    assert.deepEqual([end.state, end.cancelReason, end.headNow], ['cancelled', 'author', before]);
  }
  assert.equal(r.commits(), 1);
});

test('dois autores: o segundo espera, mesmo em outra worktree, e segue depois da liberação', async t => {
  const r = rehearsal(t);
  const [a, b] = [await r.master(), await r.participant('claude-code')];
  const second = await r.master({ label: 'segundo', tree: r.tree });
  r.change();
  r.change(r.tree, 'mudança do segundo\n');
  const { eventId } = await a.turn('announce', TASK);
  assert.match(outcome(await second.turn('announce', TASK), 'conflict').message, new RegExp(eventId));
  await b.turn('check');
  assert.deepEqual(outcome(await a.turn('begin'), 'blocked').blockers, ['no_response'], 'o segundo autor também precisa responder');
  outcome(await second.turn('yieldTo', { eventId }), 'yielded');
  assert.equal(outcome(await a.turn('begin'), 'cleared').basis, 'confirmed');
  outcome(await second.turn('announce', TASK), 'conflict');
  outcome(await second.turn('operate', CHANGE), 'no_clearance');
  outcome(await a.turn('operate', CHANGE), 'operated');
  outcome(await a.turn('close'), 'concluded');

  const next = outcome(await second.turn('announce', TASK), 'announced');
  await b.turn('check');
  assert.deepEqual(outcome(await second.turn('begin'), 'blocked').blockers, ['no_response'], 'quem terminou e continua na raiz também responde');
  outcome(await a.turn('yieldTo', next), 'yielded');
  outcome(await second.turn('begin'), 'cleared');
  outcome(await second.turn('operate', CHANGE), 'operated');
  outcome(await second.turn('close'), 'concluded');
  assert.deepEqual([r.commits(), r.commits(r.tree)], [2, 2]);
});

test('worktree do autor removida depois do begin: a raiz espera a presença expirar e outra sessão dar baixa', async t => {
  const r = rehearsal(t);
  const [a, b] = [await r.master({ tree: r.tree }), await r.participant('claude-code')];
  const { eventId } = await a.turn('announce', TASK);
  await b.turn('check');
  outcome(await a.turn('begin'), 'cleared');
  r.git(r.repo, 'worktree', 'remove', '--force', r.tree);
  for (const turn of ['close', 'cancel']) assert.equal((await a.turn(turn)).code, 'not_a_worktree');
  assert.equal((await a.turn('leave')).code, 'operation_open');
  const next = await r.master({ label: 'proximo' });
  const writeOff = { sessionId: a.joined.sessionId, eventId, evidenceRef: REFERENCE };
  assert.equal((await next.turn('writeOff', writeOff)).code, 'target_active');
  r.pass(16);
  assert.equal(outcome(await next.turn('writeOff', writeOff), 'retired').cancelReason, 'author_retired');
  outcome(await next.turn('announce', TASK), 'announced');
});

test('nada chega sem consulta: o Hub só oferece ferramentas e não envia mensagem a quem está parado', async t => {
  const r = rehearsal(t);
  const [a, b] = [await r.master(), await r.participant('claude-code')];
  const { eventId } = await a.turn('announce', TASK);
  const probe = await b.turn('probe');
  assert.deepEqual([probe.capabilities, probe.subscribeError, probe.pushed], [{ tools: {} }, -32601, 0]);
  assert.deepEqual((await a.turn('status', { eventId })).recipients, [{ sessionId: b.joined.sessionId, state: 'pending', deliveredAt: null }]);
});

test('Hub que morre durante o join: o ensaio para ali e diz como o Hub terminou', async t => {
  const r = rehearsal(t);
  const fault = r.fault();
  fault.order('exit');
  await assert.rejects(r.participant('claude-code', {}, fault.env), /turn 'join' of participant\.cjs failed: the Hub ended \(code 7, signal null\)/);
});

test('Hub congelado durante um turno: o turno falha no limite e nenhum processo sobra', { timeout: 60000 }, async t => {
  const r = rehearsal(t, { limit: 3000 });
  const fault = r.fault();
  fault.order('freeze');
  await assert.rejects(r.participant('claude-code', {}, fault.env), /turn 'join' of participant\.cjs not answered in 3000 ms/);
  await r.stop();
  await fault.assertGone();
});

for (const [end, limit] of [['stop', 3000], ['crash', LIMIT]]) {
  test(`Hub congelado entre turnos: ${end} termina e nenhum processo sobra`, { timeout: 30000 }, async t => {
    const r = rehearsal(t, { limit });
    const fault = r.fault();
    const b = await r.participant('claude-code', {}, fault.env);
    fault.order('freeze');
    await fault.frozen();
    await b[end]();
    await fault.assertGone();
  });
}
