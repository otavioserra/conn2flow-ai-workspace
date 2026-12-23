// REQ-131 / BATCH-133: presence and notices before a Git operation. Disposable folders and repositories only.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');
const { spawn, execFileSync } = require('node:child_process');

const DIST = path.join(__dirname, '..', 'dist');
const { McpServer } = require('../dist/server.js');
const { GIT_NOTICE_DIR_ENV, resolveGitNoticeConfig } = require('../dist/tools/gitNotices.js');
const { observeWorktree } = require('../dist/tools/gitRoot.js');

const NAMES = ['git_notice_join', 'git_notice_list', 'git_notice_open', 'git_notice_respond', 'git_notice_advance', 'git_notice_leave'];
const WINDOWS = process.platform === 'win32';
const EVIDENCE = 'REP-033';
const hex = () => crypto.randomBytes(16).toString('hex');

const GIT_ENV = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_TERMINAL_PROMPT: '0' };
for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR']) delete GIT_ENV[key];
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args],
  { cwd, env: GIT_ENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const commit = (cwd, message = 'x') => { git(cwd, 'commit', '--allow-empty', '-m', message); return git(cwd, 'rev-parse', 'HEAD'); };

/** Repository with one commit, a linked worktree and an unrelated repository, plus an unused notice folder. */
function sandbox(t) {
  const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-git-notice-')));
  t.after(() => fs.rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }));
  const repo = path.join(base, 'matriz');
  const tree = path.join(base, 'arvore');
  const other = path.join(base, 'outro');
  for (const dir of [repo, other]) {
    fs.mkdirSync(dir);
    git(dir, 'init', '-q', '-b', 'main');
    commit(dir, `inicio ${dir}`);
  }
  git(repo, 'worktree', 'add', '-q', '-b', 'feat/x', tree);
  return { base, repo, tree, other, dir: path.join(base, 'avisos') };
}

/** Hub inside the test, with a clock that only moves when told to. */
function hubFor(dir) {
  const clock = { at: Date.now() };
  const server = new McpServer({ gitNotices: { dir, now: () => clock.at } });
  const raw = async (name, args) => {
    const response = await server.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
    return { failed: response.result?.isError === true, text: response.result.content[0].text };
  };
  return { clock, ...client(raw) };
}

/** Same calls over any transport. */
function client(raw) {
  const call = async (name, args) => {
    const { failed, text } = await raw(name, args);
    assert.equal(failed, false, text);
    const result = JSON.parse(text);
    assert.equal(result.authorizesGit, false);
    assert.equal(result.approvesTask, false);
    assert.equal(result.coverage, 'joined_sessions_only');
    return result;
  };
  const refused = async (code, name, args) => {
    const { failed, text } = await raw(name, args);
    assert.equal(failed, true, `expected ${code}, got ${text}`);
    assert.ok(text.startsWith(`Execution failed: [${code}] `), `expected ${code}, got ${text}`);
    return text;
  };
  const join = async (worktree, label = 'agente', extra = {}) => {
    const joined = await call('git_notice_join', { worktree_path: worktree, project: 'matriz', agent_label: label, role: 'executor', ...extra });
    return { id: joined.sessionId, tree: worktree, joined, who: { session_id: joined.sessionId, session_token: joined.sessionToken } };
  };
  const openArgs = (s, extra = {}) => ({ ...s.who, worktree_path: s.tree, request_id: hex(), operation: 'commit', req_id: 'REQ-131', batch_id: 'BATCH-133', ...extra });
  const open = async (s, extra) => (await call('git_notice_open', openArgs(s, extra))).notice;
  const answerArgs = (s, n, response) => ({ ...s.who, event_id: n.eventId, response, base_head: n.verified.baseHead });
  const answer = (s, n, response) => call('git_notice_respond', answerArgs(s, n, response));
  const stepArgs = (s, n, step, extra = {}) => ({ ...s.who, event_id: n.eventId, step, worktree_path: s.tree, ...extra });
  const step = (s, n, name, extra) => call('git_notice_advance', stepArgs(s, n, name, extra));
  const list = (s, extra = {}) => call('git_notice_list', { ...s.who, ...extra });
  const see = async (s, n) => (await list(s, { event_id: n.eventId })).notices[0];
  const writeOffArgs = (s, target, n, ref = EVIDENCE) => ({ ...s.who, target_session_id: target.id, event_id: n.eventId, evidence_ref: ref });
  const writeOff = (s, target, n, ref) => call('git_notice_leave', writeOffArgs(s, target, n, ref));
  return { raw, call, refused, join, openArgs, open, answerArgs, answer, stepArgs, step, list, see, writeOffArgs, writeOff };
}

const codes = result => result.blockers.map(blocker => blocker.code).sort();
const recipient = (notice, s) => notice.recipients.find(item => item.sessionId === s.id);

/** Real Hub process over stdio, as a client starts it. */
function spawnHub(t, dir, env = {}) {
  const childEnv = { ...process.env, [GIT_NOTICE_DIR_ENV]: dir, ...env };
  for (const key of Object.keys(childEnv)) if (childEnv[key] === undefined) delete childEnv[key];
  if (!('C2F_HUB_QUEUE_DIR' in env)) delete childEnv.C2F_HUB_QUEUE_DIR;
  const child = spawn(process.execPath, [path.join(DIST, 'index.js')], { env: childEnv, stdio: ['pipe', 'pipe', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', chunk => { stderr += chunk; });
  const waiting = new Map();
  readline.createInterface({ input: child.stdout }).on('line', line => { const m = JSON.parse(line); waiting.get(m.id)?.(m); waiting.delete(m.id); });
  const closed = new Promise(resolve => child.on('close', resolve));
  let next = 0;
  const request = (method, params) => new Promise(resolve => {
    const id = ++next;
    waiting.set(id, resolve);
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
  });
  const stop = async () => { child.stdin.end(); await closed; };
  t.after(() => { if (child.exitCode === null) child.kill(); return closed; });
  const raw = async (name, args) => {
    const { result } = await request('tools/call', { name, arguments: args });
    return { failed: result.isError === true, text: result.content[0].text };
  };
  return { request, stop, child, stderr: () => stderr, ...client(raw) };
}

function filesUnder(root) {
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => path.join(e.parentPath ?? e.path, e.name));
}
const rootFolder = dir => { const roots = fs.readdirSync(path.join(dir, 'roots')); assert.equal(roots.length, 1); return path.join(dir, 'roots', roots[0]); };

// --- Tool list and activation ---------------------------------------------------------------------

test('desligado por padrão: lista de 12 ferramentas e chamada recusada; ligado, 6 a mais e esquemas fechados', async t => {
  const names = async server => (await server.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' })).result.tools;
  const standard = await names(new McpServer());
  assert.equal(standard.length, 12);
  const refused = await new McpServer().handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: NAMES[0], arguments: {} } });
  assert.equal(refused.error.code, -32601);

  const s = sandbox(t);
  const active = await names(new McpServer({ gitNotices: { dir: s.dir } }));
  assert.deepEqual(active.slice(0, 12), standard);
  assert.deepEqual(active.slice(12).map(tool => tool.name), NAMES);
  for (const tool of active.slice(12)) {
    assert.equal(tool.inputSchema.additionalProperties, false);
    for (const forbidden of ['head', 'message', 'text', 'details', 'note', 'on_behalf_of']) assert.equal(tool.inputSchema.properties[forbidden], undefined);
  }
  assert.equal(fs.existsSync(s.dir), false, 'listar não cria nada');
});

test('variável: ausente desliga; inválida ou sobreposta à fila desliga e avisa sem mostrar o valor', async t => {
  const s = sandbox(t);
  const lines = [];
  const resolve = env => resolveGitNoticeConfig(env, line => lines.push(line));
  assert.equal(resolve({}), null);
  assert.equal(lines.length, 0);
  assert.equal(resolve({ [GIT_NOTICE_DIR_ENV]: s.dir }).dir, s.dir);
  const queue = path.join(s.base, 'fila');
  fs.mkdirSync(queue);
  assert.equal(resolve({ [GIT_NOTICE_DIR_ENV]: s.dir, C2F_HUB_QUEUE_DIR: queue }).dir, s.dir);
  assert.equal(lines.length, 0);
  const bad = [
    { [GIT_NOTICE_DIR_ENV]: '' }, { [GIT_NOTICE_DIR_ENV]: 'relativo/privado' }, { [GIT_NOTICE_DIR_ENV]: path.parse(s.base).root },
    { [GIT_NOTICE_DIR_ENV]: queue, C2F_HUB_QUEUE_DIR: queue },
    { [GIT_NOTICE_DIR_ENV]: path.join(queue, 'dentro'), C2F_HUB_QUEUE_DIR: queue },
    { [GIT_NOTICE_DIR_ENV]: s.base, C2F_HUB_QUEUE_DIR: queue }
  ];
  if (WINDOWS) bad.push({ [GIT_NOTICE_DIR_ENV]: '/privado' }, { [GIT_NOTICE_DIR_ENV]: '\\\\servidor.invalid\\privado\\x' }, { [GIT_NOTICE_DIR_ENV]: queue.toUpperCase(), C2F_HUB_QUEUE_DIR: queue });
  for (const env of bad) assert.equal(resolve(env), null, JSON.stringify(env));
  assert.equal(lines.length, bad.length);
  assert.doesNotMatch(lines.join('\n'), /privado|fila|c2f-git-notice/i);

  const hub = spawnHub(t, 'relativo/privado');
  assert.equal((await hub.request('tools/list', {})).result.tools.length, 12);
  await hub.stop();
  assert.match(hub.stderr(), /C2F_HUB_GIT_NOTICE_DIR ignored/);
  assert.doesNotMatch(hub.stderr(), /privado/);
});

// --- Acceptance, with real processes --------------------------------------------------------------

test('aceite: dois clientes da raiz recebem o aviso do Master, o terceiro fica isolado, e o desfecho é consultável após reinício', async t => {
  const s = sandbox(t);
  const queue = path.join(s.base, 'fila');
  fs.mkdirSync(queue);
  const [hubA, hubB, hubC, hubD] = [0, 1, 2, 3].map(() => spawnHub(t, s.dir, { C2F_HUB_QUEUE_DIR: queue }));
  const master = await hubA.join(s.repo, 'master', { role: 'architect' });
  const b = await hubB.join(s.repo, 'claude-code');
  const c = await hubC.join(s.tree, 'codex');
  const d = await hubD.join(s.other, 'outro-projeto', { project: 'outro' });
  assert.equal(b.joined.rootId, master.joined.rootId);
  assert.equal(c.joined.rootId, master.joined.rootId, 'worktrees dividem a raiz');
  assert.notEqual(c.joined.worktreeId, master.joined.worktreeId);
  assert.notEqual(d.joined.rootId, master.joined.rootId);
  assert.equal(new Set([master, b, c, d].map(x => x.joined.hubId)).size, 1);

  const head = git(s.repo, 'rev-parse', 'HEAD');
  const n = await hubA.open(master);
  assert.equal(n.state, 'announced');
  assert.deepEqual(n.verified, { authorSessionId: master.id, rootId: master.joined.rootId, worktreeId: master.joined.worktreeId, branch: 'main', baseHead: head });
  assert.deepEqual(n.declared, { project: 'matriz', agentLabel: 'master', role: 'architect', reqId: 'REQ-131', batchId: 'BATCH-133' });
  assert.deepEqual(n.recipients.map(r => r.sessionId).sort(), [b.id, c.id].sort());
  assert.deepEqual(n.recipients.map(r => r.state), ['pending', 'pending'], 'abrir não presume entrega');

  for (const [hub, session] of [[hubB, b], [hubC, c]]) {
    const { notices } = await hub.list(session);
    assert.deepEqual(notices.map(x => x.eventId), [n.eventId]);
    assert.equal(recipient(notices[0], session).state, 'delivered');
  }
  assert.deepEqual((await hubD.list(d)).notices, []);
  await hubD.refused('event_not_found', 'git_notice_list', { ...d.who, event_id: n.eventId });
  await hubD.refused('event_not_found', 'git_notice_respond', hubD.answerArgs(d, n, 'ready'));

  const early = await hubA.step(master, n, 'begin');
  assert.equal(early.started, false);
  assert.deepEqual(codes(early), ['no_response', 'no_response']);
  await hubB.answer(b, n, 'ready');
  await hubC.answer(c, n, 'busy');
  assert.deepEqual((await hubA.step(master, n, 'begin')).blockers, [{ code: 'busy', sessionId: c.id }]);
  await hubC.answer(c, n, 'ready');
  const begun = await hubA.step(master, n, 'begin');
  assert.equal(begun.started, true);
  assert.equal(begun.readiness.basis, 'confirmed');
  assert.deepEqual([...begun.readiness.confirmed].sort(), [b.id, c.id].sort());
  assert.equal((await hubD.open(d)).state, 'announced', 'outra raiz não entra em conflito');

  // The author's Hub restarts in the middle; the same credential goes on.
  await hubA.stop();
  const again = spawnHub(t, s.dir, { C2F_HUB_QUEUE_DIR: queue });
  assert.equal((await again.see(master, n)).state, 'started');
  const after = commit(s.repo, 'operação do autor');
  const finished = (await again.step(master, n, 'conclude')).notice;
  assert.deepEqual([finished.state, finished.verified.baseHead, finished.headAfter], ['concluded', head, after]);
  await hubB.stop();
  const later = spawnHub(t, s.dir);
  const seen = await later.see(b, n);
  assert.deepEqual([seen.state, seen.headAfter, recipient(seen, b).lastResponse.response], ['concluded', after, 'ready']);
  assert.deepEqual(filesUnder(queue), [], 'a fila de tarefas não é tocada');
});

test('aceite: dois autores em processos distintos; só um abre, em todas as rodadas', async t => {
  const s = sandbox(t);
  const hubs = [spawnHub(t, s.dir), spawnHub(t, s.dir)];
  const authors = [await hubs[0].join(s.repo, 'autor-1'), await hubs[1].join(s.tree, 'autor-2')];
  for (let round = 0; round < 12; round++) {
    const results = await Promise.all(hubs.map((hub, i) => hub.raw('git_notice_open', hub.openArgs(authors[i]))));
    const winners = results.flatMap((r, i) => (r.failed ? [] : [i]));
    assert.equal(winners.length, 1, `rodada ${round}: ${results.map(r => r.text).join('\n')}`);
    const [winner] = winners;
    assert.match(results[1 - winner].text, /\[operation_conflict\] evt_[0-9a-f]{32} \(commit, announced\)/);
    await hubs[winner].step(authors[winner], JSON.parse(results[winner].text).notice, 'cancel');
  }
});

test('corrida: a mesma abertura repetida em processos distintos cria um só evento', async t => {
  const s = sandbox(t);
  const hubs = [spawnHub(t, s.dir), spawnHub(t, s.dir), spawnHub(t, s.dir)];
  const a = await hubs[0].join(s.repo);
  const args = hubs[0].openArgs(a);
  const results = await Promise.all(hubs.map(hub => hub.call('git_notice_open', args)));
  assert.equal(new Set(results.map(r => r.notice.eventId)).size, 1);
  assert.equal(results.filter(r => !r.idempotent).length, 1);
  assert.equal(fs.readdirSync(path.join(rootFolder(s.dir), 'events')).length, 1);
});

test('corrida: primeiro uso simultâneo da pasta gera um só Hub; entradas e respostas simultâneas não se perdem', async t => {
  const s = sandbox(t);
  const hubs = Array.from({ length: 6 }, () => spawnHub(t, s.dir));
  const sessions = await Promise.all(hubs.map((hub, i) => hub.join(i % 2 ? s.tree : s.repo, `s${i}`)));
  assert.equal(new Set(sessions.map(x => x.joined.hubId)).size, 1);
  assert.equal(new Set(sessions.map(x => x.joined.rootId)).size, 1);
  const n = await hubs[0].open(sessions[0]);
  assert.equal(n.recipients.length, 5);
  await Promise.all(hubs.slice(1).map((hub, i) => hub.answer(sessions[i + 1], n, 'ready')));
  const begun = await hubs[0].step(sessions[0], n, 'begin');
  assert.equal(begun.started, true, JSON.stringify(begun.blockers));
  assert.equal(begun.readiness.confirmed.length, 5);
  assert.deepEqual(filesUnder(s.dir).filter(f => /\.tmp$|lock/.test(f)), []);
});

test('corrida: entrada tardia contra begin; ou bloqueia, ou encontra a operação iniciada', async t => {
  const s = sandbox(t);
  const [hubA, hubB] = [spawnHub(t, s.dir), spawnHub(t, s.dir)];
  const a = await hubA.join(s.repo);
  for (let round = 0; round < 10; round++) {
    const n = await hubA.open(a);
    const [begun, late] = await Promise.all([hubA.step(a, n, 'begin', { manual_evidence_ref: EVIDENCE }), hubB.join(s.tree, `tarde${round}`)]);
    assert.equal(late.joined.notices.length, 1);
    assert.equal(late.joined.notices[0].state, begun.started ? 'started' : 'announced');
    if (!begun.started) assert.deepEqual(begun.blockers, [{ code: 'no_response', sessionId: late.id }]);
    await hubB.call('git_notice_leave', late.who);
    await hubA.step(a, n, 'cancel');
  }
});

// --- Recipients and answers -----------------------------------------------------------------------

test('sem cliente conectado: nada é entregue e begin exige referência manual, identificada no retorno', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const a = await h.join(s.repo);
  const n = await h.open(a, { unsupported_sessions: [{ label: 'cursor', role: 'executor' }] });
  assert.deepEqual(n.recipients, []);
  assert.deepEqual(n.unsupported, [{ label: 'cursor', role: 'executor', state: 'unsupported' }]);
  assert.deepEqual(codes(n), ['no_connected_recipient', 'unsupported_session']);
  const blocked = await h.step(a, n, 'begin');
  assert.equal(blocked.started, false);
  assert.deepEqual(codes(blocked), ['no_connected_recipient', 'unsupported_session']);
  const begun = await h.step(a, n, 'begin', { manual_evidence_ref: 'BATCH-133' });
  assert.equal(begun.started, true);
  assert.deepEqual(begun.readiness, { basis: 'manual', confirmed: [], left: [], retired: [], unsupported: [{ label: 'cursor', role: 'executor' }], manualEvidenceRef: 'BATCH-133' });
  assert.equal(begun.notice.unsupported[0].state, 'unsupported');
});

test('ninguém respondeu, sozinho na raiz ou porque todos saíram: a base é manual, nunca confirmada', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const a = await h.join(s.repo);
  const alone = await h.open(a);
  assert.deepEqual(codes(await h.step(a, alone, 'begin')), ['no_connected_recipient']);
  assert.equal((await h.step(a, alone, 'begin', { manual_evidence_ref: EVIDENCE })).readiness.basis, 'manual');
  await h.step(a, alone, 'cancel');
  const b = await h.join(s.tree);
  const n = await h.open(a);
  await h.answer(b, n, 'ready');
  await h.call('git_notice_leave', b.who);
  assert.deepEqual(codes(await h.step(a, n, 'begin')), ['no_connected_recipient']);
  const { readiness } = await h.step(a, n, 'begin', { manual_evidence_ref: EVIDENCE });
  assert.deepEqual([readiness.basis, readiness.confirmed, readiness.left], ['manual', [], [{ sessionId: b.id, lastResponse: 'ready', settled: true }]]);
});

test('sessão sem suporte ao lado de uma confirmada: a base continua manual, e a referência não derruba bloqueio de sessão registrada', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.tree)];
  const n = await h.open(a, { unsupported_sessions: [{ label: 'terminal', role: 'human' }] });
  for (const [response, code] of [[null, 'no_response'], ['received', 'received_only'], ['busy', 'busy']]) {
    if (response) await h.answer(b, n, response);
    const result = await h.step(a, n, 'begin', { manual_evidence_ref: EVIDENCE });
    assert.deepEqual([result.started, codes(result)], [false, [code]]);
  }
  await h.answer(b, n, 'ready');
  assert.deepEqual(codes(await h.step(a, n, 'begin')), ['unsupported_session']);
  assert.equal((await h.step(a, n, 'begin', { manual_evidence_ref: EVIDENCE })).readiness.basis, 'manual');
});

test('lista congelada na abertura; quem chega depois também é exigido; quem sai deixa de bloquear', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.repo, 'b')];
  const n = await h.open(a);
  await h.answer(b, n, 'ready');
  const late = await h.join(s.tree, 'tarde');
  assert.equal(late.joined.notices[0].eventId, n.eventId);
  assert.equal(recipient(late.joined.notices[0], late).late, true);
  assert.deepEqual((await h.step(a, n, 'begin')).blockers, [{ code: 'no_response', sessionId: late.id }]);
  const stored = JSON.parse(fs.readFileSync(path.join(rootFolder(s.dir), 'events', `${n.eventId}.json`), 'utf8'));
  assert.deepEqual(stored.recipients.map(r => r.sessionId), [b.id]);
  await h.answer(late, n, 'ready');
  await h.call('git_notice_leave', b.who);
  await h.refused('session_ended', 'git_notice_list', b.who);
  const begun = await h.step(a, n, 'begin');
  assert.deepEqual([begun.started, begun.readiness.basis, begun.readiness.confirmed, begun.readiness.left],
    [true, 'confirmed', [late.id], [{ sessionId: b.id, lastResponse: 'ready', settled: true }]]);
  await h.refused('operation_started', 'git_notice_respond', h.answerArgs(late, n, 'busy'));
});

test('ninguém responde por terceiro: credencial alheia, trocada ou inventada é recusada sem efeito', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b, c] = [await h.join(s.repo), await h.join(s.repo, 'b'), await h.join(s.tree, 'c')];
  const n = await h.open(a);
  const swapped = { session_id: b.id, session_token: c.who.session_token };
  const texts = [
    await h.refused('invalid_credential', 'git_notice_respond', { ...h.answerArgs(c, n, 'ready'), ...swapped }),
    await h.refused('invalid_credential', 'git_notice_respond', { ...h.answerArgs(c, n, 'ready'), session_id: `ses_${hex()}` })
  ];
  assert.equal(texts[0], texts[1], 'sessão inexistente e token errado são indistinguíveis');
  await h.refused('invalid_arguments', 'git_notice_respond', { ...h.answerArgs(c, n, 'ready'), on_behalf_of: b.id });
  await h.refused('author_cannot_respond', 'git_notice_respond', h.answerArgs(a, n, 'ready'));
  await h.refused('not_author', 'git_notice_advance', h.stepArgs(b, n, 'cancel'));
  await h.answer(c, n, 'ready');
  const seen = await h.see(a, n);
  assert.equal(recipient(seen, b).lastResponse, null);
  assert.equal(recipient(seen, c).state, 'ready');
  assert.deepEqual(filesUnder(s.dir).filter(f => [a, b, c].some(x => fs.readFileSync(f, 'utf8').includes(x.who.session_token))), []);
});

test('repetição: abertura, resposta e etapas repetidas não duplicam nem mudam nada; conteúdo diferente é recusado', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.tree)];
  const args = h.openArgs(a);
  const n = (await h.call('git_notice_open', args)).notice;
  assert.equal((await h.call('git_notice_open', args)).idempotent, true);
  await h.refused('request_conflict', 'git_notice_open', { ...args, operation: 'merge' });
  await h.refused('operation_conflict', 'git_notice_open', { ...args, request_id: hex() });
  assert.equal((await h.answer(b, n, 'ready')).idempotent, false);
  assert.equal((await h.answer(b, n, 'ready')).idempotent, true);
  await h.refused('base_head_mismatch', 'git_notice_respond', { ...h.answerArgs(b, n, 'ready'), base_head: 'a'.repeat(40) });
  assert.equal((await h.step(a, n, 'begin')).newStart, true);
  const repeated = await h.step(a, n, 'begin');
  assert.deepEqual([repeated.idempotent, repeated.started, repeated.newStart], [true, true, false]);
  commit(s.repo);
  assert.equal((await h.step(a, n, 'conclude')).idempotent, false);
  assert.equal((await h.step(a, n, 'conclude')).idempotent, true);
  assert.equal((await h.call('git_notice_open', args)).notice.state, 'concluded', 'repetir após o fim não reabre');
  await h.refused('operation_closed', 'git_notice_advance', h.stepArgs(a, n, 'cancel'));
  await h.refused('operation_closed', 'git_notice_respond', h.answerArgs(b, n, 'busy'));
  assert.equal(fs.readdirSync(path.join(rootFolder(s.dir), 'events')).length, 1);
});

// --- Base and final states ------------------------------------------------------------------------

test('HEAD muda entre a prontidão e o begin: cancela por base_changed e exige aviso e respostas novas', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.tree)];
  const n = await h.open(a);
  await h.answer(b, n, 'ready');
  const moved = commit(s.repo, 'terceiro');
  const result = await h.step(a, n, 'begin');
  assert.deepEqual([result.started, codes(result), result.notice.cancelReason, result.notice.headAfter], [false, ['base_changed'], 'base_changed', moved]);
  await h.refused('operation_closed', 'git_notice_advance', h.stepArgs(a, n, 'begin'));
  const again = await h.open(a);
  assert.equal(again.verified.baseHead, moved);
  assert.deepEqual(codes(await h.step(a, again, 'begin')), ['no_response'], 'a prontidão antiga não vale');
  await h.answer(b, again, 'ready');
  assert.equal((await h.step(a, again, 'begin')).started, true);
});

test('troca de branch no mesmo commit também muda a base; commit em outra worktree não', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.tree)];
  let n = await h.open(a);
  await h.answer(b, n, 'ready');
  commit(s.tree, 'na outra árvore');
  assert.equal((await h.step(a, n, 'begin')).started, true);
  await h.step(a, n, 'cancel');
  n = await h.open(a);
  await h.answer(b, n, 'ready');
  git(s.repo, 'switch', '-q', '-c', 'mesma-base');
  assert.deepEqual(codes(await h.step(a, n, 'begin')), ['base_changed']);
});

test('estados finais: conclusão exige HEAD novo na mesma branch; push aceita HEAD igual; switch, branch nova; cancelar registra o HEAD', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const a = await h.join(s.repo);
  const begin = async operation => {
    const n = await h.open(a, { operation });
    await h.refused('operation_not_started', 'git_notice_advance', h.stepArgs(a, n, 'conclude'));
    assert.equal((await h.step(a, n, 'begin', { manual_evidence_ref: EVIDENCE })).started, true);
    return n;
  };
  const base = git(s.repo, 'rev-parse', 'HEAD');
  let n = await begin('commit');
  await h.refused('head_unchanged', 'git_notice_advance', h.stepArgs(a, n, 'conclude'));
  await h.refused('invalid_arguments', 'git_notice_advance', { ...h.stepArgs(a, n, 'cancel'), worktree_path: undefined });
  const moved = commit(s.repo);
  const cancelled = (await h.step(a, n, 'cancel')).notice;
  assert.deepEqual([cancelled.state, cancelled.cancelReason, cancelled.verified.baseHead, cancelled.headAfter], ['cancelled', 'author', base, moved]);
  n = await begin('push');
  assert.deepEqual([(await h.step(a, n, 'conclude')).notice.headAfter], [moved]);
  n = await begin('switch');
  await h.refused('head_unchanged', 'git_notice_advance', h.stepArgs(a, n, 'conclude'));
  git(s.repo, 'switch', '-q', '-c', 'nova');
  assert.equal((await h.step(a, n, 'conclude')).notice.branchAfter, 'nova');
  n = await begin('rebase');
  git(s.repo, 'checkout', '-q', '--detach');
  commit(s.repo);
  await h.refused('branch_changed', 'git_notice_advance', h.stepArgs(a, n, 'conclude'));
  assert.equal((await h.step(a, n, 'cancel')).notice.branchAfter, null);
  n = await h.open(a);
  assert.equal((await h.call('git_notice_advance', { ...a.who, event_id: n.eventId, step: 'cancel' })).notice.state, 'cancelled', 'antes do begin não exige a árvore');
});

test('árvore: caminho de outra raiz ou de outra worktree é recusado', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const a = await h.join(s.repo);
  await h.refused('worktree_mismatch', 'git_notice_open', h.openArgs(a, { worktree_path: s.tree }));
  await h.refused('root_mismatch', 'git_notice_open', h.openArgs(a, { worktree_path: s.other }));
  const n = await h.open(a);
  await h.refused('worktree_mismatch', 'git_notice_advance', h.stepArgs(a, n, 'begin', { worktree_path: s.tree }));
});

// --- Presence -------------------------------------------------------------------------------------

test('sessão expirada bloqueia, mesmo pronta; ao voltar precisa responder de novo', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo, 'a', { ttl_seconds: 3600 }), await h.join(s.tree)];
  const n = await h.open(a);
  await h.answer(b, n, 'ready');
  h.clock.at += 899_000;
  assert.equal(recipient(await h.see(a, n), b).state, 'ready');
  h.clock.at += 1_000;
  const absent = await h.step(a, n, 'begin', { manual_evidence_ref: EVIDENCE });
  assert.deepEqual([absent.started, absent.blockers], [false, [{ code: 'recipient_expired', sessionId: b.id }]]);
  await h.list(b);
  assert.deepEqual(codes(await h.step(a, n, 'begin')), ['response_lapsed']);
  await h.answer(b, n, 'ready');
  assert.equal((await h.step(a, n, 'begin')).started, true);
});

test('baixa: só de sessão expirada, com referência, como ato de quem pediu e listada no begin', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const long = { ttl_seconds: 3600 };
  const [a, b, c] = [await h.join(s.repo, 'a', long), await h.join(s.repo, 'b'), await h.join(s.tree, 'c', long)];
  const n = await h.open(a);
  await h.answer(c, n, 'ready');
  await h.refused('target_active', 'git_notice_leave', h.writeOffArgs(a, b, n));
  h.clock.at += 901_000;
  await h.refused('invalid_arguments', 'git_notice_leave', { ...a.who, target_session_id: b.id });
  await h.refused('invalid_arguments', 'git_notice_leave', h.writeOffArgs(a, b, n, 'conversa encerrada'));
  await h.refused('target_not_found', 'git_notice_leave', h.writeOffArgs(a, { id: `ses_${hex()}` }, n));
  const off = await h.writeOff(c, b, n, 'REV-12');
  assert.deepEqual([off.status, off.declaredBy, off.evidenceRef], ['retired', c.id, 'REV-12']);
  assert.deepEqual([recipient(off.notice, b).state, recipient(off.notice, b).lastResponse], ['retired', null], 'baixa não é resposta');
  await h.refused('session_ended', 'git_notice_respond', h.answerArgs(b, n, 'ready'));
  const begun = await h.step(a, n, 'begin');
  assert.equal(begun.started, true);
  assert.deepEqual([begun.readiness.basis, begun.readiness.confirmed, begun.readiness.retired],
    ['manual', [c.id], [{ sessionId: b.id, bySessionId: c.id, evidenceRef: 'REV-12', eventId: n.eventId, lastResponse: null, interruptedOperation: false }]]);
});

test('baixa do único destinatário não dispensa a referência manual do begin', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo, 'a', { ttl_seconds: 3600 }), await h.join(s.tree)];
  const n = await h.open(a);
  h.clock.at += 901_000;
  await h.writeOff(a, b, n);
  assert.deepEqual(codes(await h.step(a, n, 'begin')), ['no_connected_recipient']);
  assert.equal((await h.step(a, n, 'begin', { manual_evidence_ref: EVIDENCE })).readiness.retired.length, 1);
});

test('ocupada que expira não recebe baixa no mesmo aviso; no seguinte aparece como expirada e antes ocupada', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo, 'a', { ttl_seconds: 3600 }), await h.join(s.tree)];
  const n = await h.open(a);
  await h.answer(b, n, 'busy');
  h.clock.at += 901_000;
  await h.refused('target_busy', 'git_notice_leave', h.writeOffArgs(a, b, n));
  await h.step(a, n, 'cancel');
  await h.refused('operation_closed', 'git_notice_leave', h.writeOffArgs(a, b, n));
  const next = await h.open(a);
  const row = recipient(next, b);
  assert.deepEqual([row.state, row.expiredAtOpen, row.previousResponse, row.lastResponse], ['expired', true, 'busy', null]);
  assert.deepEqual(codes(await h.step(a, next, 'begin')), ['recipient_expired']);
  await h.writeOff(a, b, next);
  assert.equal((await h.step(a, next, 'begin', { manual_evidence_ref: EVIDENCE })).started, true);
});

test('autor ausente: antes do begin o Hub cancela; depois do begin a raiz só abre com baixa declarada', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.tree, 'b', { ttl_seconds: 3600 })];
  const lost = await h.open(a);
  await h.refused('operation_open', 'git_notice_leave', a.who);
  h.clock.at += 901_000;
  assert.equal((await h.see(b, lost)).cancelReason, 'author_expired');
  await h.refused('operation_closed', 'git_notice_advance', h.stepArgs(a, lost, 'begin'));

  const n = await h.open(a);
  await h.answer(b, n, 'ready');
  await h.step(a, n, 'begin');
  h.clock.at += 901_000;
  await h.list(b);
  await h.refused('operation_conflict', 'git_notice_open', h.openArgs(b));
  assert.equal((await h.see(b, n)).state, 'started', 'tempo não libera operação iniciada');
  commit(s.repo);
  assert.equal((await h.step(a, n, 'conclude')).notice.state, 'concluded', 'o autor volta e conclui');

  const m = await h.open(a);
  await h.answer(b, m, 'ready');
  await h.step(a, m, 'begin');
  await h.refused('target_active', 'git_notice_leave', h.writeOffArgs(b, a, m));
  h.clock.at += 901_000;
  assert.equal((await h.writeOff(b, a, m)).notice.cancelReason, 'author_retired');
  assert.equal((await h.open(b)).state, 'announced');
  await h.refused('session_ended', 'git_notice_advance', h.stepArgs(a, m, 'conclude'));
});

test('relógio que volta não mantém presença nem revalida resposta antiga', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.tree)];
  const start = h.clock.at;
  h.clock.at += 600_000;
  await h.list(a);
  const n = await h.open(a);
  await h.answer(b, n, 'ready');
  h.clock.at = start + 598_000;
  assert.equal(recipient(await h.see(b, n), b).state, 'ready', 'ajuste de 2 s é tolerado');
  h.clock.at = start;
  assert.equal((await h.list(b)).notices[0].cancelReason, 'author_expired', 'autor com presença no futuro não segura aviso');
  const next = await h.open(a);
  await h.answer(b, next, 'ready');
  h.clock.at = start - 60_000;
  const after = await h.open(await h.join(s.repo, 'c'));
  assert.equal(recipient(after, b).state, 'expired');
});

// --- Files ----------------------------------------------------------------------------------------

test('arquivo corrompido bloqueia só aquela raiz, é listado sem conteúdo e nada é reparado', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.tree)];
  const n = await h.open(a);
  await h.answer(b, n, 'ready');
  const file = path.join(rootFolder(s.dir), 'sessions', `${b.id}.json`);
  const good = fs.readFileSync(file, 'utf8');
  const variants = [
    good.slice(0, 40), '', 'null', JSON.stringify({ ...JSON.parse(good), segredo: 'C:\\privado' }),
    JSON.stringify({ ...JSON.parse(good), leaseSeq: '1' }), JSON.stringify({ ...JSON.parse(good), hubId: `hub_${hex()}` }),
    JSON.stringify({ ...JSON.parse(good), status: 'retired' })
  ];
  for (const content of variants) {
    fs.writeFileSync(file, content);
    for (const [name, args] of [
      ['git_notice_advance', h.stepArgs(a, n, 'begin', { manual_evidence_ref: EVIDENCE })],
      ['git_notice_open', h.openArgs(a)],
      ['git_notice_join', { worktree_path: s.repo, project: 'matriz', agent_label: 'novo', role: 'executor' }]
    ]) {
      const text = await h.refused('state_corrupt', name, args);
      assert.ok(text.includes(`sessions/${b.id}.json`));
      assert.doesNotMatch(text, /privado|segredo/);
    }
    assert.deepEqual((await h.list(a)).corrupt, [`sessions/${b.id}.json`]);
    assert.equal(fs.readFileSync(file, 'utf8'), content);
  }
  assert.equal((await h.join(s.other)).joined.notices.length, 0, 'outra raiz segue');
  fs.writeFileSync(file, good);
  // A conflict copy of a sync client is not silently ignored.
  fs.writeFileSync(path.join(path.dirname(file), `${b.id}-MAQUINA.json`), good);
  assert.match(await h.refused('state_corrupt', 'git_notice_advance', h.stepArgs(a, n, 'begin')), /sessions\/<unrecognized>/);
  fs.unlinkSync(path.join(path.dirname(file), `${b.id}-MAQUINA.json`));
  assert.equal((await h.step(a, n, 'begin')).started, true);
  fs.writeFileSync(path.join(rootFolderOf(s.dir, a), 'events', `${n.eventId}.json`), '{');
  await h.refused('state_corrupt', 'git_notice_open', h.openArgs(b));
});
const rootFolderOf = (dir, session) => path.join(dir, 'roots', session.joined.rootId);

test('hub.json: identidade estável; sumido, corrompido ou de outro sistema é recusado e não recriado', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const a = await h.join(s.repo);
  assert.equal((await hubFor(s.dir).list(a)).hubId, a.joined.hubId);
  const file = path.join(s.dir, 'hub.json');
  const good = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(good), platform: WINDOWS ? 'linux' : 'win32' }));
  await h.refused('platform_mismatch', 'git_notice_list', a.who);
  fs.writeFileSync(file, '{');
  await h.refused('state_corrupt', 'git_notice_list', a.who);
  fs.unlinkSync(file);
  await h.refused('state_corrupt', 'git_notice_list', a.who);
  assert.equal(fs.existsSync(file), false);
});

test('escrita interrompida: temporário truncado é ignorado e falha no rename não altera o registro', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.tree)];
  const n = await h.open(a);
  const events = path.join(rootFolder(s.dir), 'events');
  fs.writeFileSync(path.join(events, `${n.eventId}.json.interrompido.tmp`), '{"schema":');
  await h.answer(b, n, 'received');

  const rename = fs.renameSync;
  const busy = () => Object.assign(new Error(`EPERM: ${s.base}`), { code: 'EPERM', syscall: 'rename' });
  const onEvents = (from, to, action) => (to.startsWith(events) ? action() : rename(from, to));
  try {
    let failures = 3;
    fs.renameSync = (from, to) => onEvents(from, to, () => { if (failures-- > 0) throw busy(); rename(from, to); });
    await h.answer(b, n, 'busy');
    assert.ok(failures < 0, 'repetiu depois das recusas momentâneas');
    fs.renameSync = (from, to) => onEvents(from, to, () => { throw busy(); });
    const text = await h.refused('store_busy', 'git_notice_respond', h.answerArgs(b, n, 'ready'));
    assert.ok(!text.includes(s.base));
    fs.renameSync = (from, to) => onEvents(from, to, () => { throw Object.assign(new Error(`ENOSPC: ${s.base}`), { code: 'ENOSPC', syscall: 'rename' }); });
    assert.match(await h.refused('store_unavailable', 'git_notice_respond', h.answerArgs(b, n, 'ready')), /\(ENOSPC\)$/);
  } finally {
    fs.renameSync = rename;
  }
  assert.equal(recipient(await h.see(a, n), b).state, 'busy');
  assert.equal(fs.readdirSync(events).filter(name => name.endsWith('.tmp')).length, 1, 'só o temporário plantado');
  assert.deepEqual(codes(await h.step(a, n, 'begin')), ['busy']);
});

test('trava perdida no meio da gravação: a chamada volta à fila e refaz com o estado do novo dono', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.tree)];
  const n = await h.open(a);
  const lock = path.join(rootFolder(s.dir), 'state.lock');
  const eventFile = path.join(rootFolder(s.dir), 'events', `${n.eventId}.json`);
  const fsync = fs.fsyncSync;
  let stolen = false;
  try {
    // Another process recovers the lock and cancels the notice while this one is suspended before its rename.
    fs.fsyncSync = handle => {
      fsync(handle);
      if (stolen) return;
      stolen = true;
      const stored = JSON.parse(fs.readFileSync(eventFile, 'utf8'));
      fs.writeFileSync(eventFile, JSON.stringify({ ...stored, state: 'cancelled', cancelReason: 'author', closedAt: stored.openedAt }));
      fs.writeFileSync(lock, 'outro dono');
      setTimeout(() => fs.unlinkSync(lock), 60);
    };
    await h.refused('operation_closed', 'git_notice_respond', h.answerArgs(b, n, 'ready'));
  } finally {
    fs.fsyncSync = fsync;
  }
  assert.equal(stolen, true);
  assert.equal(JSON.parse(fs.readFileSync(eventFile, 'utf8')).state, 'cancelled');
});

test('processo que morre com a trava: outro Hub recupera e o estado continua íntegro', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.tree)];
  const n = await h.open(a);
  const folder = rootFolder(s.dir);
  // Dies between the temporary file and the rename, holding the lock.
  const code = `const fs = require('fs'); const { McpServer } = require(${JSON.stringify(path.join(DIST, 'server.js'))});
    fs.renameSync = () => process.kill(process.pid, 'SIGKILL');
    new McpServer({ gitNotices: { dir: ${JSON.stringify(s.dir)} } }).handleRequest({ id: 1, method: 'tools/call', params: { name: 'git_notice_respond', arguments: ${JSON.stringify(h.answerArgs(b, n, 'ready'))} } });`;
  const child = spawn(process.execPath, ['-e', code], { stdio: 'ignore' });
  await new Promise(resolve => child.on('close', resolve));
  assert.ok(fs.existsSync(path.join(folder, 'state.lock')), 'a trava ficou');
  assert.ok(filesUnder(folder).some(f => f.endsWith('.tmp')));
  assert.deepEqual(codes(await h.step(a, n, 'begin')), ['no_response']);
  assert.equal(fs.existsSync(path.join(folder, 'state.lock')), false);
});

test('pasta trocada por junção ou link: recusada sem gravar no destino', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const a = await h.join(s.repo);
  const sessions = path.join(rootFolder(s.dir), 'sessions');
  const moved = path.join(s.base, 'desviado');
  fs.renameSync(sessions, moved);
  fs.symlinkSync(moved, sessions, 'junction');
  const before = filesUnder(moved).map(f => fs.readFileSync(f, 'utf8'));
  await h.refused('store_unavailable', 'git_notice_list', a.who);
  assert.deepEqual(filesUnder(moved).map(f => fs.readFileSync(f, 'utf8')), before);
  fs.unlinkSync(sessions);
});

// --- Facts that follow the next notices (review of round 1) ---------------------------------------

/** Three sessions; a and b never expire before c. */
async function trio(s, h) {
  const long = { ttl_seconds: 3600 };
  return [await h.join(s.repo, 'a', long), await h.join(s.tree, 'b', long), await h.join(s.repo, 'c')];
}
const beginReady = async (h, author, n, ready, extra) => { for (const x of ready) await h.answer(x, n, 'ready'); return h.step(author, n, 'begin', extra); };

test('baixa de ocupada acompanha os avisos seguintes, passa por cancel, base_changed e expiração, e só sai com a conclusão', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b, c] = await trio(s, h);
  let n = await h.open(a);
  await h.answer(c, n, 'busy');
  h.clock.at += 901_000;
  await h.list(b);
  await h.step(a, n, 'cancel');
  n = await h.open(a);
  await h.writeOff(a, c, n);
  const fact = [{ sessionId: c.id, bySessionId: a.id, evidenceRef: EVIDENCE, eventId: n.eventId, lastResponse: 'busy', interruptedOperation: false }];
  assert.deepEqual((await h.see(b, n)).retired, fact);
  await h.step(a, n, 'cancel');

  const expectManual = async label => {
    n = await h.open(a);
    assert.deepEqual(n.retired, fact, label);
    const begun = await beginReady(h, a, n, [b]);
    assert.deepEqual([begun.started, begun.readiness?.basis, begun.readiness?.retired], [true, 'manual', fact], label);
  };
  await expectManual('depois do cancel antes do begin');
  await h.step(a, n, 'cancel');
  await expectManual('depois do cancel após o begin');
  await h.step(a, n, 'cancel');
  n = await h.open(a);
  await h.answer(b, n, 'ready');
  commit(s.repo);
  assert.deepEqual(codes(await h.step(a, n, 'begin')), ['base_changed']);
  await expectManual('depois de base_changed');
  await h.step(a, n, 'cancel');
  n = await h.open(a);
  h.clock.at += 3_601_000;
  await h.list(b);
  assert.equal((await h.see(b, n)).cancelReason, 'author_expired');
  await h.list(a);
  await expectManual('depois de author_expired');
  assert.deepEqual((await h.see(b, n)).retired, fact);
  commit(s.repo);
  assert.deepEqual((await h.step(a, n, 'conclude')).notice.retired, fact);
  n = await h.open(a);
  assert.deepEqual(n.retired, []);
  assert.equal((await beginReady(h, a, n, [b])).readiness.basis, 'confirmed');
});

test('base muda entre a baixa e o begin: a baixa segue para o aviso novo', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b, c] = await trio(s, h);
  let n = await h.open(a);
  h.clock.at += 901_000;
  await h.writeOff(a, c, n);
  await h.answer(b, n, 'ready');
  commit(s.repo);
  assert.deepEqual(codes(await h.step(a, n, 'begin')), ['base_changed']);
  n = await h.open(b);
  const begun = await beginReady(h, b, n, [a]);
  assert.deepEqual([begun.readiness.basis, begun.readiness.retired.map(x => x.sessionId)], ['manual', [c.id]]);
});

test('autora de operação iniciada que recebe baixa aparece como operação interrompida no aviso do próximo autor', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b, c] = await trio(s, h);
  let n = await h.open(c);
  assert.equal((await beginReady(h, c, n, [a, b])).readiness.basis, 'confirmed');
  h.clock.at += 901_000;
  await h.writeOff(b, c, n, 'REV-7');
  const first = n.eventId;
  n = await h.open(b);
  const begun = await beginReady(h, b, n, [a]);
  assert.deepEqual([begun.readiness.basis, begun.readiness.retired],
    ['manual', [{ sessionId: c.id, bySessionId: b.id, evidenceRef: 'REV-7', eventId: first, lastResponse: null, interruptedOperation: true }]]);
});

test('quem sai sem estar pronto não bloqueia, mas a base é manual e o fato acompanha os avisos até a conclusão', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.tree)];
  for (const response of [null, 'received', 'busy']) {
    const x = await h.join(s.repo, 'x');
    let n = await h.open(a);
    if (response) await h.answer(x, n, response);
    await h.call('git_notice_leave', x.who);
    const begun = await beginReady(h, a, n, [b]);
    const fact = [{ sessionId: x.id, lastResponse: response, settled: false }];
    assert.deepEqual([begun.started, begun.readiness.basis, begun.readiness.left], [true, 'manual', fact]);
    await h.step(a, n, 'cancel');
    n = await h.open(a);
    assert.deepEqual(n.left, fact);
    const next = await beginReady(h, a, n, [b]);
    assert.deepEqual([next.readiness.basis, next.readiness.left], ['manual', fact]);
    commit(s.repo);
    await h.step(a, n, 'conclude');
    n = await h.open(a);
    assert.equal((await beginReady(h, a, n, [b])).readiness.basis, 'confirmed');
    await h.step(a, n, 'cancel');
  }
});

test('ocupada que sai entre dois avisos não some; quem sai sem nada pendente não deixa marca', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b, c] = await trio(s, h);
  const d = await h.join(s.repo, 'd');
  let n = await h.open(a);
  await h.answer(c, n, 'busy');
  await h.answer(d, n, 'ready');
  await h.step(a, n, 'cancel');
  await h.call('git_notice_leave', c.who);
  await h.call('git_notice_leave', d.who);
  n = await h.open(a);
  const begun = await beginReady(h, a, n, [b]);
  assert.deepEqual([begun.readiness.basis, begun.readiness.left], ['manual', [{ sessionId: c.id, lastResponse: 'busy', settled: false }]]);
});

test('sessão sem suporte citada num aviso não some ao reabrir sem citá-la', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.tree)];
  const cursor = { label: 'cursor', role: 'executor' };
  let n = await h.open(a, { unsupported_sessions: [cursor] });
  await h.step(a, n, 'cancel');
  const carried = async () => {
    n = await h.open(a);
    assert.deepEqual(n.unsupported, [{ ...cursor, state: 'unsupported' }]);
    assert.deepEqual(codes(await beginReady(h, a, n, [b])), ['unsupported_session']);
    const begun = await h.step(a, n, 'begin', { manual_evidence_ref: EVIDENCE });
    assert.deepEqual([begun.readiness.basis, begun.readiness.unsupported], ['manual', [cursor]]);
    commit(s.repo);
    await h.step(a, n, 'conclude');
  };
  await carried();
  n = await h.open(a);
  assert.deepEqual(n.unsupported, []);
  assert.equal((await beginReady(h, a, n, [b])).readiness.basis, 'confirmed');
  await h.step(a, n, 'cancel');
  n = await h.open(a, { unsupported_sessions: [cursor] });
  await h.step(a, n, 'cancel');
  await carried(); // declared again after the first conclusion
});

test('a última resposta segue a ordem dos avisos, mesmo com o relógio parado ou para trás', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.tree)];
  for (const response of ['ready', 'busy', 'received', 'busy', 'ready', 'busy']) {
    const n = await h.open(a);
    await h.answer(b, n, response);
    await h.step(a, n, 'cancel');
    h.clock.at -= 1000;
    const next = await h.open(a);
    assert.equal(recipient(next, b).previousResponse, response);
    await h.step(a, next, 'cancel');
  }
});

test('registro apagado: sessão citada em qualquer lugar e aviso aberto são percebidos, e nada começa', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b, c] = [await h.join(s.repo), await h.join(s.tree), await h.join(s.repo, 'c')];
  const silent = await h.join(s.tree, 'calada'); // only in recipients
  const n = await h.open(a);
  const late = await h.join(s.tree, 'tarde'); // only in deliveries
  await h.answer(b, n, 'ready');
  await h.answer(c, n, 'busy');
  const folder = rootFolder(s.dir);
  const removed = async (relative, expected, checks) => {
    const file = path.join(folder, relative);
    const content = fs.readFileSync(file, 'utf8');
    fs.unlinkSync(file);
    await checks(expected);
    fs.writeFileSync(file, content);
  };
  for (const gone of [c, silent, late, b]) {
    await removed(`sessions/${gone.id}.json`, `sessions/${gone.id}.json`, async name => {
      const text = await h.refused('state_corrupt', 'git_notice_advance', h.stepArgs(a, n, 'begin', { manual_evidence_ref: EVIDENCE }));
      assert.ok(text.includes(name));
      assert.deepEqual((await h.list(a)).corrupt, [name]);
    });
  }
  await removed(`events/${n.eventId}.json`, 'events/<missing>', async name => {
    assert.ok((await h.refused('state_corrupt', 'git_notice_open', h.openArgs(b))).includes(name));
    await h.refused('state_corrupt', 'git_notice_advance', h.stepArgs(a, n, 'begin'));
    await h.refused('state_corrupt', 'git_notice_leave', c.who);
  });
  await h.step(a, n, 'cancel');
  const next = await h.open(a);
  await removed(`events/${n.eventId}.json`, 'events/<missing>', async name => {
    assert.ok((await h.refused('state_corrupt', 'git_notice_advance', h.stepArgs(a, next, 'begin'))).includes(name), 'aviso antigo com fatos pendentes');
  });
  assert.deepEqual((await h.list(a)).corrupt, []);
});

test('leave com aviso iniciado ilegível é recusado; restaurado, o autor ainda conclui', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.tree)];
  const n = await h.open(a);
  assert.equal((await beginReady(h, a, n, [b])).started, true);
  const file = path.join(rootFolder(s.dir), 'events', `${n.eventId}.json`);
  const content = fs.readFileSync(file, 'utf8');
  for (const damaged of ['', content.slice(0, 100)]) {
    fs.writeFileSync(file, damaged);
    await h.refused('state_corrupt', 'git_notice_leave', a.who);
  }
  fs.writeFileSync(file, content);
  await h.refused('operation_open', 'git_notice_leave', a.who);
  commit(s.repo);
  assert.equal((await h.step(a, n, 'conclude')).notice.state, 'concluded');
});

test('begin repetido relê a árvore: base movida, outra árvore ou caminho inválido nunca devolvem started', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.tree)];
  const n = await h.open(a);
  assert.equal((await beginReady(h, a, n, [b])).newStart, true);
  const again = await h.step(a, n, 'begin');
  assert.deepEqual([again.started, again.idempotent, again.newStart, again.readiness.basis], [true, true, false, 'confirmed']);
  await h.refused('root_mismatch', 'git_notice_advance', h.stepArgs(a, n, 'begin', { worktree_path: s.other }));
  await h.refused('worktree_mismatch', 'git_notice_advance', h.stepArgs(a, n, 'begin', { worktree_path: s.tree }));
  await h.refused('not_a_worktree', 'git_notice_advance', h.stepArgs(a, n, 'begin', { worktree_path: path.join(s.base, 'nada') }));
  git(s.repo, 'switch', '-q', '-c', 'desvio');
  await h.refused('base_changed_after_begin', 'git_notice_advance', h.stepArgs(a, n, 'begin'));
  git(s.repo, 'switch', '-q', 'main');
  const moved = commit(s.repo);
  await h.refused('base_changed_after_begin', 'git_notice_advance', h.stepArgs(a, n, 'begin'));
  assert.equal((await h.see(b, n)).state, 'started');
  await h.refused('operation_conflict', 'git_notice_open', h.openArgs(b));
  assert.equal((await h.step(a, n, 'conclude')).notice.headAfter, moved);
});

/** Another process takes the lock between the check and the rename of a write to `kind`, acts, and leaves. */
async function stealDuring(folder, kind, action, meanwhile = () => {}) {
  const rename = fs.renameSync;
  const lock = path.join(folder, 'state.lock');
  let stolen = null;
  fs.renameSync = (from, to) => {
    if (!stolen && path.basename(path.dirname(to)) === kind) {
      meanwhile();
      fs.writeFileSync(lock, 'outro dono');
      stolen = new Promise(resolve => setTimeout(() => { fs.unlinkSync(lock); resolve(); }, 400));
    }
    rename(from, to);
  };
  try { await action(); } finally { fs.renameSync = rename; }
  assert.ok(stolen);
  await stolen;
}

test('trava perdida entre a conferência e o rename: a chamada devolve erro e o begin é desfeito', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.tree)];
  const folder = rootFolder(s.dir);
  let n = await h.open(a);
  await h.answer(b, n, 'ready');
  const file = path.join(folder, 'events', `${n.eventId}.json`);
  await stealDuring(folder, 'events', () => h.refused('write_uncertain', 'git_notice_advance', h.stepArgs(a, n, 'begin')), () => {
    const stored = JSON.parse(fs.readFileSync(file, 'utf8'));
    stored.responses[b.id].response = 'busy';
    fs.writeFileSync(file, JSON.stringify(stored));
  });
  const undone = await h.see(a, n);
  assert.deepEqual([undone.state, undone.cancelReason], ['cancelled', 'lock_lost']);
  await h.refused('operation_closed', 'git_notice_advance', h.stepArgs(a, n, 'begin'));

  n = await h.open(a);
  await stealDuring(folder, 'events', () => h.refused('write_uncertain', 'git_notice_respond', h.answerArgs(b, n, 'ready')));
  await stealDuring(folder, 'sessions', () => h.refused('write_uncertain', 'git_notice_list', b.who));
});

test('dois avisos abertos na mesma raiz: nenhum begin passa até sobrar um', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const [a, b] = [await h.join(s.repo), await h.join(s.tree)];
  const n = await h.open(a);
  // What a suspended author leaves when it wakes up after losing the lock.
  const folder = path.join(rootFolder(s.dir), 'events');
  const stored = JSON.parse(fs.readFileSync(path.join(folder, `${n.eventId}.json`), 'utf8'));
  const twin = { ...stored, eventId: `evt_${hex()}`, authorSessionId: b.id, recipients: [{ ...stored.recipients[0], sessionId: a.id }],
    worktreeId: b.joined.worktreeId, branch: b.joined.branch };
  fs.writeFileSync(path.join(folder, `${twin.eventId}.json`), JSON.stringify(twin));
  const m = { eventId: twin.eventId, verified: { baseHead: twin.baseHead } };
  await h.answer(b, n, 'ready');
  await h.answer(a, m, 'ready');
  await h.refused('operation_conflict', 'git_notice_advance', h.stepArgs(a, n, 'begin'));
  await h.refused('operation_conflict', 'git_notice_advance', h.stepArgs(b, m, 'begin'));
  await h.refused('operation_open', 'git_notice_leave', b.who);
  assert.equal((await h.list(a, { limit: 1 })).notices.length, 2);
  await h.step(b, m, 'cancel');
  assert.equal((await h.step(a, n, 'begin')).started, true);
});

test('unidade mapeada: o compartilhamento só aparece no caminho real e também é recusado', { skip: !WINDOWS && 'só no Windows' }, async t => {
  const s = sandbox(t);
  const lines = [];
  const real = fs.realpathSync.native;
  const exists = fs.existsSync;
  try {
    fs.realpathSync.native = value => real(value).replace(/^[a-z]:/i, '\\\\servidor.invalid\\fulano');
    assert.throws(() => observeWorktree(s.repo), { code: 'unsupported_path' });
    assert.equal(resolveGitNoticeConfig({ [GIT_NOTICE_DIR_ENV]: s.dir }, line => lines.push(line)), null);
    fs.realpathSync.native = real;
    fs.existsSync = value => { if (value.startsWith('\\\\')) throw new Error('tocou na rede'); return exists(value); };
    assert.equal(resolveGitNoticeConfig({ [GIT_NOTICE_DIR_ENV]: '\\\\servidor.invalid\\fulano\\x' }, line => lines.push(line)), null);
  } finally {
    fs.realpathSync.native = real;
    fs.existsSync = exists;
  }
  assert.equal(lines.length, 2);
  for (const line of lines) assert.match(line, /ignored: it is a network path\./);
});

test('caminho de rede do Windows é recusado sem eco, também dentro de .git e commondir; \\\\?\\ local vale', { skip: !WINDOWS && 'só no Windows' }, async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const args = worktree => ({ worktree_path: worktree, project: 'm', agent_label: 'a', role: 'executor' });
  const share = `\\\\localhost\\${s.repo[0]}$${s.repo.slice(2)}`;
  for (const value of [share, share.replaceAll('\\', '/'), `\\\\?\\UNC\\localhost\\${s.repo[0]}$${s.repo.slice(2)}`, `\\\\.\\${s.repo}`, '\\\\servidor.invalid\\fulano']) {
    assert.doesNotMatch(await h.refused('unsupported_path', 'git_notice_join', args(value)), /localhost|servidor|fulano|matriz/);
  }
  const local = await h.join(s.repo);
  assert.equal((await h.join(`\\\\?\\${s.repo}`)).joined.rootId, local.joined.rootId);
  const pointer = path.join(s.tree, '.git');
  const good = fs.readFileSync(pointer, 'utf8');
  fs.unlinkSync(pointer); // Git marks it hidden, and Windows does not open a hidden file for writing
  fs.writeFileSync(pointer, 'gitdir: //servidor.invalid/fulano/.git/worktrees/arvore\n');
  assert.doesNotMatch(await h.refused('unsupported_path', 'git_notice_join', args(s.tree)), /servidor|fulano/);
  fs.writeFileSync(pointer, good);
  const common = path.join(s.repo, '.git/worktrees/arvore/commondir');
  const relative = fs.readFileSync(common, 'utf8');
  fs.writeFileSync(common, '//servidor.invalid/fulano/.git\n');
  assert.doesNotMatch(await h.refused('unsupported_path', 'git_notice_join', args(s.tree)), /servidor|fulano/);
  fs.writeFileSync(common, relative);
  assert.equal((await h.join(s.tree)).joined.rootId, local.joined.rootId);
});

// --- Privacy and hostile input --------------------------------------------------------------------

test('campos com caminho, token, texto ou tipo errado são recusados sem ecoar o valor nem criar arquivo', async t => {
  const s = sandbox(t);
  const h = hubFor(s.dir);
  const secret = `ghp_${'a1B2'.repeat(9)}`;
  const hostile = ['C:\\Users\\fulano\\x', '/home/fulano/x', '../fulano', '\\\\srv\\fulano', 'https://fulano', 'a b fulano', 'fulano\ninjetado', 'fulano\n', '',
    secret, 'ghp_curto', 'x.sk-fulano', `gnt_${'ab'.repeat(32)}`, 'f'.repeat(32), `${'fulano-'.repeat(12)}x`, 'fúlano', '__proto__', 7, null, ['fulano'], { fulano: 1 }];
  const base = { worktree_path: s.repo, project: 'matriz', agent_label: 'agente', role: 'executor' };
  const clean = text => { for (const part of ['fulano', secret, 'ghp_', 'f'.repeat(32), s.base]) assert.ok(!text.includes(part), text); };
  for (const value of hostile) {
    for (const field of ['project', 'agent_label', 'role']) clean(await h.refused('invalid_arguments', 'git_notice_join', { ...base, [field]: value }));
  }
  clean(await h.refused('invalid_arguments', 'git_notice_join', { ...base, 'C:\\Users\\fulano': 1 }));
  clean(await h.refused('invalid_arguments', 'git_notice_join', { ...base, details: 'fulano' }));
  for (const ttl of [59, 3601, 60.5, '900', -1]) await h.refused('invalid_arguments', 'git_notice_join', { ...base, ttl_seconds: ttl });
  assert.equal(fs.existsSync(s.dir), false, 'recusa não cria pasta');
  const missing = path.join(s.base, 'fulano');
  for (const value of [missing, s.base, path.join(s.repo, '.git'), 'matriz', `${s.repo}\0`, ...(WINDOWS ? ['/matriz'] : [])]) {
    clean(await h.refused('not_a_worktree', 'git_notice_join', { ...base, worktree_path: value }));
  }

  for (const label of ['risk-review', 'desk-1', 'claude-code_v5.6', 'A']) await h.call('git_notice_leave', (await h.join(s.repo, label)).who);
  const a = await h.join(s.repo);
  for (const value of hostile) {
    for (const field of ['operation', 'req_id', 'batch_id', 'request_id']) {
      if (field === 'request_id' && value === 'f'.repeat(32)) continue; // a valid request_id
      clean(await h.refused('invalid_arguments', 'git_notice_open', h.openArgs(a, { [field]: value })));
    }
    clean(await h.refused('invalid_arguments', 'git_notice_open', h.openArgs(a, { unsupported_sessions: [{ label: value, role: 'executor' }] })));
  }
  await h.refused('invalid_arguments', 'git_notice_open', h.openArgs(a, { unsupported_sessions: [{ label: 'x', role: 'executor', note: 'fulano' }] }));
});

test('nenhum caminho, usuário ou credencial em arquivo, resposta ou stderr', async t => {
  const s = sandbox(t);
  const hub = spawnHub(t, s.dir);
  const out = [];
  const spy = client(async (name, args) => { const r = await hub.raw(name, args); out.push([name, r.text]); return r; });
  const [a, b] = [await spy.join(s.repo), await spy.join(s.tree)];
  const n = await spy.open(a);
  await spy.answer(b, n, 'ready');
  await spy.step(a, n, 'begin');
  await spy.refused('operation_conflict', 'git_notice_open', spy.openArgs(b));
  await spy.refused('worktree_mismatch', 'git_notice_advance', spy.stepArgs(a, n, 'conclude', { worktree_path: s.tree }));
  commit(s.repo);
  await spy.step(a, n, 'conclude');
  await spy.list(b);
  await hub.stop();
  const stored = filesUnder(s.dir).map(f => fs.readFileSync(f, 'utf8'));
  assert.ok(stored.length >= 4);
  const answers = out.filter(([name]) => name !== 'git_notice_join').map(([, text]) => text);
  const spell = value => [value, value.replaceAll('\\', '/'), JSON.stringify(value).slice(1, -1)].map(x => x.toLowerCase());
  const forbidden = [s.base, s.repo, os.homedir(), path.basename(s.base)].flatMap(spell);
  for (const content of [...stored, ...answers, ...out.map(([, text]) => text), hub.stderr()]) {
    for (const value of forbidden) assert.ok(!content.toLowerCase().includes(value), value);
  }
  for (const content of [...stored, ...answers, hub.stderr()]) assert.ok(!/gnt_[0-9a-f]{64}/.test(content));
  for (const x of [a, b]) assert.ok(stored.some(content => content.includes(x.id)));
});

// --- Git observation ------------------------------------------------------------------------------

test('raiz e HEAD sem executar Git: worktrees, packed-refs, HEAD destacado, repositório sem commit e reftable', async t => {
  const s = sandbox(t);
  const head = cwd => git(cwd, 'rev-parse', 'HEAD');
  const [main, linked, other] = [s.repo, s.tree, s.other].map(observeWorktree);
  assert.equal(main.commonDir, linked.commonDir);
  assert.notEqual(main.worktreeGitDir, linked.worktreeGitDir);
  assert.notEqual(main.commonDir, other.commonDir);
  assert.deepEqual([main.branch, linked.branch], ['main', 'feat/x']);
  git(s.repo, 'pack-refs', '--all');
  assert.equal(fs.existsSync(path.join(s.repo, '.git/refs/heads/feat/x')), false);
  assert.equal(observeWorktree(s.tree).head, head(s.tree));
  commit(s.tree, 'solta por cima da empacotada');
  assert.equal(observeWorktree(s.tree).head, head(s.tree));
  git(s.tree, 'checkout', '-q', '--detach');
  assert.deepEqual([observeWorktree(s.tree).branch, observeWorktree(s.tree).head], [null, head(s.tree)]);
  if (WINDOWS) assert.equal(observeWorktree(s.repo.toUpperCase()).commonDir, main.commonDir);
  const link = path.join(s.base, 'atalho');
  fs.symlinkSync(s.repo, link, 'junction');
  assert.equal(observeWorktree(link).commonDir, main.commonDir);
  fs.unlinkSync(link);

  const empty = path.join(s.base, 'vazio');
  fs.mkdirSync(empty);
  git(empty, 'init', '-q', '-b', 'main');
  assert.throws(() => observeWorktree(empty), { code: 'head_unresolved' });
  const headFile = path.join(s.other, '.git/HEAD');
  for (const [content, code] of [
    ['ref: refs/heads/.invalid', 'head_unresolved'], ['ref: refs/tags/x', 'head_unresolved'], ['lixo', 'head_unresolved'],
    ['ref: refs/heads/../../config', 'unsupported_branch_name'], ['ref: refs/heads/a\u0007b', 'unsupported_branch_name'],
    [`ref: refs/heads/${'a'.repeat(201)}`, 'unsupported_branch_name']
  ]) {
    fs.writeFileSync(headFile, `${content}\n`);
    assert.throws(() => observeWorktree(s.other), { code }, content);
  }
  const h = hubFor(s.dir);
  git(s.repo, 'switch', '-q', '-c', 'ghp_segredo');
  assert.doesNotMatch(await h.refused('unsupported_branch_name', 'git_notice_join', { worktree_path: s.repo, project: 'm', agent_label: 'a', role: 'executor' }), /segredo/);
  git(s.repo, 'switch', '-q', '-c', 'correção/#12');
  assert.equal((await h.join(s.repo)).joined.branch, 'correção/#12');
});

test('o Hub não inicia processo nem abre rede: módulos novos sem child_process, net, http', () => {
  for (const name of ['gitRoot.js', 'gitNotices.js']) {
    const source = fs.readFileSync(path.join(DIST, 'tools', name), 'utf8');
    assert.deepEqual([...source.matchAll(/require\("([^"]+)"\)/g)].map(m => m[1]).sort(),
      name === 'gitRoot.js' ? ['node:fs', 'node:path'] : ['./gitRoot.js', './sessionLock.js', './taskQueue.js', 'node:crypto', 'node:fs', 'node:path']);
  }
});
