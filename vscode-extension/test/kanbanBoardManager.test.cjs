const guard = require('./support/processGuard.cjs');
guard.permit('mdd');
// REQ-166 / BATCH-168: leitura do quadro pelo `mdd board --json`, sem shell e só dentro da raiz.
const test = require('node:test');
const assert = require('node:assert/strict');
const childProcess = require('node:child_process');
const fs = require('node:fs');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');

const PYTHON = path.join(__dirname, '../../.venv-mdd', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const NO_PYTHON = fs.existsSync(PYTHON) ? false : '.venv-mdd da matriz não disponível';

let state;
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (parent?.filename.endsWith('kanbanBoardManager.js')) {
    if (request === 'vscode') return { workspace: { get isTrusted() { return state.trusted; }, getConfiguration: () => ({ get: () => state.executable }) } };
    if (request === './localizationManager') return { LocalizationManager: { get currentLocale() { return state.locale; } } };
    if (request === './sddScopeManager') return { SddScopeManager: { getCurrentScope: () => state.scopes[0], getAvailableScopes: () => state.scopes } };
    if (request === './workspaceLocator') return { WorkspaceLocator: { getAiWorkspaceRoot: () => undefined } };
    if (request === 'child_process') return { ...childProcess, execFile: (...call) => state?.execFile ? state.execFile(...call) : childProcess.execFile(...call) };
  }
  return originalLoad.call(this, request, parent, isMain);
};
const managerModule = require('../out/providers/kanbanBoardManager.js');
Module._load = originalLoad;
const { KanbanBoardManager, isInsideRoot, locateMdd, resolveBoardArtifact, resolveBoardRoot, runBoardCommand } = managerModule;

const temp = t => {
  const directory = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-kanban-')));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
  return directory;
};
const write = (file, content) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return file;
};
const document = (fields, body = '') => `---\n${Object.entries(fields).map(([key, value]) => `${key}: "${value}"`).join('\n')}\n---\n\n${body}\n`;

/** Projeto sintético com uma requisição aprovada e o lote dela. */
function project(base, name, number) {
  const root = path.join(base, name);
  write(path.join(root, 'memory/human-requests/onda/req-001.md'), document({
    id: `REQ-${number}`, title: 'Requisição de teste', status: 'APPROVED', batch: `BATCH-${number}`,
    branch: 'feat/quadro', topology: 'triade', autonomy: 'supervisionado'
  }));
  write(path.join(root, 'memory/implementation/onda/batch-001.md'), document({
    id: `BATCH-${number}`, title: `Lote de ${name}`, status: 'in-progress', request: `REQ-${number}`
  }));
  return root;
}
const scope = (root, status = 'ready') => ({ id: root, root, state: status });

function payload(roots, cardOverrides = {}) {
  const projects = roots.map(root => ({ id: path.basename(root), name: path.basename(root), revision: { branch: 'main', commit: null }, documents: 2, ignored: 0, alerts: [] }));
  return {
    schema: 'mdd-board/v1', generated_at: '2026-12-26T10:00:00Z', read_only: true, columns: [], projects, excluded: [], orphans: [], totals: {},
    cards: projects.map(({ id }) => ({
      card_id: `${id}:BATCH-1`, project_id: id, kind: 'batch', id: 'BATCH-1', title: 'Lote', summary: '', column: 'IN_PROGRESS', raw_status: 'in-progress', alerts: [],
      source: { path: 'implementation/onda/batch-001.md' },
      links: { request: { id: 'REQ-1', raw_status: 'APPROVED', column: 'APPROVED', source: { path: 'human-requests/onda/req-001.md' } }, batches: [] }, ...cardOverrides
    }))
  };
}

/** Contexto padrão: um projeto ativo, um `mdd` que existe e a saída informada. */
function setup(t, reply) {
  const base = temp(t);
  const root = project(base, 'alpha', 1);
  state = {
    trusted: true, locale: 'pt-BR', scopes: [scope(root)], calls: [],
    executable: write(path.join(base, 'bin', process.platform === 'win32' ? 'mdd.exe' : 'mdd'), ''),
    execFile: (command, args, options, callback) => {
      state.calls.push({ command, args, options });
      const [error, stdout = '', stderr = ''] = reply({ args, root });
      setImmediate(() => callback(error, stdout, stderr));
      return { pid: 0, kill: () => true };
    }
  };
  return { base, root };
}
const ok = value => [null, JSON.stringify(value)];

test('lê o quadro com argumentos explícitos, sem shell, na raiz ativa', async t => {
  const { root } = setup(t, ({ root: active }) => ok(payload([active])));
  const result = await KanbanBoardManager.load();
  assert.equal(result.state, 'ready');
  assert.equal(state.calls.length, 1);
  const [{ command, args, options }] = state.calls;
  assert.equal(command, state.executable);
  assert.deepEqual(args, ['board', '--json', '--path', root]);
  assert.equal(options.shell, false);
  assert.equal(options.windowsHide, true);
  assert.equal(options.cwd, root);
  assert.equal(options.env.PYTHONUTF8, '1');
  assert.equal(result.snapshot.roots.get('alpha'), root);
  assert.equal(KanbanBoardManager.getSnapshot(), result.snapshot);
  assert.equal(KanbanBoardManager.resolveArtifact('alpha:BATCH-1'), path.join(root, 'memory', 'implementation', 'onda', 'batch-001.md'));
  assert.equal(KanbanBoardManager.resolveArtifact('alpha:BATCH-404'), undefined);
});

test('o prompt usa a raiz real e a topologia, autonomia e branch da requisição', async t => {
  const { root } = setup(t, ({ root: active }) => ok(payload([active])));
  await KanbanBoardManager.load();
  const prompt = KanbanBoardManager.buildPrompt('alpha:BATCH-1');
  assert.ok(prompt.startsWith(`Ative c2f-persona-executor em alpha, raiz ${root}, branch feat/quadro.\n`), prompt);
  assert.match(prompt, /Topologia triade \| Autonomia supervisionado/);
  assert.equal(KanbanBoardManager.buildPrompt('alpha:BATCH-404'), undefined);

  fs.rmSync(path.join(root, 'memory/human-requests/onda/req-001.md'));
  assert.match(KanbanBoardManager.buildPrompt('alpha:BATCH-1'), /branch main\.[\s\S]*Topologia conforme a requisição/);
  state.locale = 'en';
  assert.match(KanbanBoardManager.buildPrompt('alpha:BATCH-1'), /^Activate /);
});

test('vários projetos: cada card abre na sua raiz, e raiz inválida ou repetida não é consultada', async t => {
  const { base, root } = setup(t, ({ args }) => ok(payload(args.filter((_, index) => args[index - 1] === '--path'))));
  const beta = project(base, 'beta', 1);
  const bare = path.join(base, 'sem-memoria');
  fs.mkdirSync(bare);
  state.scopes.push(scope(beta), scope(bare, 'missing'), scope(root));
  assert.deepEqual(KanbanBoardManager.getKnownRoots(), [root, beta, bare]);

  const result = await KanbanBoardManager.load([root, beta, bare, root + path.sep]);
  assert.deepEqual(state.calls[0].args, ['board', '--json', '--path', root, '--path', beta]);
  assert.deepEqual(result.snapshot.skippedRoots, [bare]);
  assert.deepEqual(KanbanBoardManager.getSnapshot().skippedRoots, [bare]);
  assert.ok(KanbanBoardManager.resolveArtifact('beta:BATCH-1').startsWith(beta + path.sep));
  assert.ok(KanbanBoardManager.resolveArtifact('alpha:BATCH-1').startsWith(root + path.sep));
});

test('projeto que não corresponde à raiz pedida não abre arquivo nem gera prompt', async t => {
  setup(t, () => ok(payload(['/outro/lugar'])));
  assert.equal((await KanbanBoardManager.load()).state, 'ready');
  assert.equal(KanbanBoardManager.resolveArtifact('lugar:BATCH-1'), undefined);
  assert.equal(KanbanBoardManager.buildPrompt('lugar:BATCH-1'), undefined);
});

test('caminho hostil vindo do quadro não é aberto', async t => {
  const { base } = setup(t, ({ root }) => ok(payload([root], { source: { path: '../../fora.md' } })));
  write(path.join(base, 'fora.md'), 'segredo');
  await KanbanBoardManager.load();
  assert.equal(KanbanBoardManager.resolveArtifact('alpha:BATCH-1'), undefined);
});

test('falhas viram estado de erro com mensagem, sem rejeitar e sem apagar a leitura anterior', async t => {
  let reply = ({ root }) => ok(payload([root]));
  setup(t, call => reply(call));
  await KanbanBoardManager.load();
  const previous = KanbanBoardManager.getSnapshot();
  const failure = (code, extra = {}) => Object.assign(new Error('Command failed'), { code, ...extra });
  const cases = [
    ['invalid-json', () => [null, '{"schema": "mdd-bo']],
    ['invalid-json', () => [null, '']],
    ['incompatible-contract', () => ok({ schema: 'mdd-board/v9', cards: [], projects: [] })],
    ['incompatible-contract', () => ok([])],
    ['mdd-missing', () => [failure('ENOENT')]],
    ['mdd-outdated', () => [failure(2), '', "Usage: mdd\n╭─ Error ─╮\n│ No such command 'board'. │\n╰──────╯\n"]],
    ['command-failed', () => [failure(1), '', 'Traceback\n\u001b[31mValueError: memória ilegível\u001b[0m\n'], 'ValueError: memória ilegível'],
    ['timeout', () => [Object.assign(failure(null), { killed: true, signal: 'SIGKILL' })]],
    ['command-failed', () => [failure('ERR_CHILD_PROCESS_STDIO_MAXBUFFER', { killed: true })]],
    ['command-failed', () => { throw new Error('spawn recusado'); }, 'spawn recusado']
  ];
  for (const [code, next, detail] of cases) {
    reply = next;
    const result = await KanbanBoardManager.load();
    assert.equal(result.state, 'error');
    assert.equal(result.code, code);
    assert.ok(result.message.length > 10);
    if (detail) assert.equal(result.detail, detail);
    assert.equal(KanbanBoardManager.getSnapshot(), previous);
  }
});

test('sem confiança, sem memória ou sem mdd nenhum processo é iniciado', async t => {
  const { base, root } = setup(t, () => assert.fail('não deveria executar'));
  const code = async (...args) => (await KanbanBoardManager.load(...args)).code;
  state.trusted = false;
  assert.equal(await code(), 'untrusted-workspace');
  state.trusted = true;
  assert.equal(await code([path.join(base, 'ausente'), 'relativo', '']), 'invalid-root');
  state.scopes = [scope('', 'unavailable')];
  assert.equal(await code(), 'invalid-root');
  state.scopes = [scope(root)];
  state.executable = path.join(base, 'nao-existe.exe');
  assert.equal(await code(), 'mdd-missing');
  state.executable = path.join('bin', 'mdd.exe');
  assert.equal(await code(), 'mdd-missing');
  assert.equal(state.calls.length, 0);
});

test('a leitura pedida por último prevalece sobre uma anterior que termina depois', async t => {
  const pending = [];
  const { root } = setup(t, () => []);
  state.execFile = (command, args, options, callback) => { pending.push(callback); return { kill: () => true }; };
  const first = KanbanBoardManager.load();
  const second = KanbanBoardManager.load();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(pending.length, 2);
  pending[1](null, JSON.stringify(payload([root], { title: 'nova' })), '');
  await second;
  pending[0](null, JSON.stringify(payload([root], { title: 'antiga' })), '');
  await first;
  assert.equal(KanbanBoardManager.getSnapshot().board.cards[0].title, 'nova');
});

test('o mdd do PATH é resolvido para caminho absoluto, nunca pelo nome solto', t => {
  const base = temp(t);
  const file = write(path.join(base, process.platform === 'win32' ? 'mdd.exe' : 'mdd'), '');
  fs.chmodSync(file, 0o755);
  const key = Object.keys(process.env).find(name => name.toUpperCase() === 'PATH');
  const original = process.env[key];
  t.after(() => { process.env[key] = original; });
  process.env[key] = base;
  assert.equal(locateMdd(undefined, ''), file);
  process.env[key] = path.join(base, 'vazio');
  assert.equal(locateMdd(undefined, ''), undefined);
});

test('contenção: caixa e separador não mudam o resultado no Windows; irmã de mesmo prefixo fica fora', () => {
  const inside = (parent, child, api) => isInsideRoot(parent, child, api);
  assert.ok(inside('C:\\Git\\Repo', 'c:/git/repo/memory/a.md', path.win32));
  for (const child of ['C:\\Git\\Repo', 'C:\\Git\\Repo2\\a.md', 'C:\\Git\\Repo\\..\\a.md', 'D:\\Git\\Repo\\a.md', '\\\\srv\\Repo\\a.md']) {
    assert.equal(inside('C:\\Git\\Repo', child, path.win32), false, child);
  }
  assert.ok(inside('/git/repo', '/git/repo/..a/b.md', path.posix));
  assert.equal(inside('/git/repo', '/git/Repo/a.md', path.posix), false);
  assert.equal(inside('/git/repo', '/git/repo2/a.md', path.posix), false);
});

test('artefato: só arquivo existente dentro da raiz real, inclusive através de link', t => {
  const base = temp(t);
  const root = project(base, 'alpha', 1);
  const file = path.join(root, 'memory', 'implementation', 'onda', 'batch-001.md');
  assert.equal(resolveBoardArtifact(root, 'implementation/onda/batch-001.md'), file);
  assert.equal(resolveBoardArtifact(root, 'implementation\\onda\\batch-001.md'), file);
  if (process.platform === 'win32') {
    const other = root.toUpperCase().replace(/\\/g, '/');
    assert.equal(resolveBoardArtifact(other, 'IMPLEMENTATION/Onda/BATCH-001.md'), file);
  }

  write(path.join(root, 'README.md'), 'fora de memory/');
  const outside = write(path.join(base, 'fora', 'segredo.md'), 'segredo');
  // Junction no Windows, que dispensa privilégio; link simbólico nos demais.
  fs.symlinkSync(path.dirname(outside), path.join(root, 'memory', 'atalho'), 'junction');
  assert.ok(fs.existsSync(path.join(root, 'memory', 'atalho', 'segredo.md')));
  fs.mkdirSync(path.join(root, 'memory', 'pasta.md'));
  for (const bad of ['atalho/segredo.md', '../README.md', '../../fora/segredo.md', outside, file, 'pasta.md', 'ausente.md', undefined]) {
    assert.equal(resolveBoardArtifact(root, bad), undefined, String(bad));
  }
  assert.equal(resolveBoardArtifact('relativo', 'implementation/onda/batch-001.md'), undefined);
  assert.equal(resolveBoardRoot(path.join(base, 'fora')), undefined);
});

test('artefato: link para dentro da raiz só vale se cair em memory/ e em um .md', t => {
  const base = temp(t);
  const root = project(base, 'alpha', 1);
  const memory = path.join(root, 'memory');
  write(path.join(root, 'docs', 'interno.md'), 'na raiz, fora de memory/');
  fs.symlinkSync(path.join(root, 'docs'), path.join(memory, 'atalho-docs'), 'junction');
  fs.symlinkSync(path.join(memory, 'implementation'), path.join(memory, 'atalho-lotes'), 'junction');
  assert.ok(fs.existsSync(path.join(memory, 'atalho-docs', 'interno.md')));
  assert.equal(resolveBoardArtifact(root, 'atalho-docs/interno.md'), undefined);
  assert.equal(resolveBoardArtifact(root, 'atalho-lotes/onda/batch-001.md'), path.join(memory, 'implementation', 'onda', 'batch-001.md'));
});

test('artefato: link .md para arquivo de outro tipo é recusado', t => {
  const base = temp(t);
  const root = project(base, 'alpha', 1);
  const secret = write(path.join(root, 'memory', 'segredo.env'), 'X=1');
  try {
    fs.symlinkSync(secret, path.join(root, 'memory', 'disfarce.md'), 'file');
  } catch (error) {
    if (error.code !== 'EPERM') throw error;
    t.skip('este Windows não permite criar link simbólico de arquivo');
    return;
  }
  assert.equal(resolveBoardArtifact(root, 'disfarce.md'), undefined);
});

test('artefato: memory/ que é atalho para fora da raiz não abre nada', t => {
  const base = temp(t);
  const real = project(base, 'alheio', 1);
  const root = path.join(base, 'alpha');
  fs.mkdirSync(root);
  fs.symlinkSync(path.join(real, 'memory'), path.join(root, 'memory'), 'junction');
  assert.equal(resolveBoardRoot(root), root);
  assert.equal(resolveBoardArtifact(root, 'implementation/onda/batch-001.md'), undefined);
});

test('processo real: timeout encerra também o Python filho', { skip: NO_PYTHON }, async t => {
  state = undefined;
  const base = temp(t);
  const pidFile = path.join(base, 'pid.txt');
  const script = 'import os,sys,time; open(sys.argv[1],"w").write(str(os.getpid())); time.sleep(120)';
  await assert.rejects(runBoardCommand(PYTHON, ['-c', script, pidFile], base, 5000), error => error.code === 'timeout');
  const pid = Number(fs.readFileSync(pidFile, 'utf8'));
  const alive = () => { try { process.kill(pid, 0); return true; } catch { return false; } };
  const deadline = Date.now() + 15000;
  while (alive() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(alive(), false);
});

test('processo real: saída com erro e saída que não é JSON', { skip: NO_PYTHON }, async t => {
  state = undefined;
  const base = temp(t);
  await assert.rejects(runBoardCommand(PYTHON, ['-c', 'raise SystemExit("falha de leitura")'], base), error => error.code === 'command-failed' && error.detail === 'falha de leitura');
  await assert.rejects(runBoardCommand(PYTHON, ['-c', 'print("oi")'], base), error => error.code === 'invalid-json');
});

test('o mdd-client da matriz atende o gerenciador de ponta a ponta com dois projetos', { skip: NO_PYTHON }, async t => {
  const { base, root } = setup(t, () => []);
  const beta = project(base, 'beta', 2);
  // Mesmo código do `mdd`, pela única forma de Python que a trava da suíte aceita.
  state.execFile = (command, args, options, callback) =>
    childProcess.execFile(PYTHON, ['-c', 'from mdd_client.cli import app; app()', ...args], options, callback);
  const result = await KanbanBoardManager.load([root, beta]);
  assert.equal(result.state, 'ready', JSON.stringify(result));
  assert.equal(result.snapshot.board.discardedCards, 0);
  assert.deepEqual(result.snapshot.board.cards.map(card => [card.cardId, card.column, card.rawStatus, card.requestId]),
    [['alpha:BATCH-1', 'IN_PROGRESS', 'in-progress', 'REQ-1'], ['beta:BATCH-2', 'IN_PROGRESS', 'in-progress', 'REQ-2']]);
  assert.equal(KanbanBoardManager.resolveArtifact('beta:BATCH-2'), path.join(beta, 'memory', 'implementation', 'onda', 'batch-001.md'));
  assert.match(KanbanBoardManager.buildPrompt('beta:BATCH-2'), /\(REQ-2 \/ BATCH-2\)\.\nTopologia triade \| Autonomia supervisionado/);
});
