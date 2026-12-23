const guard = require('./support/processGuard.cjs');
guard.permit('git');
const test = require('node:test');
const assert = require('node:assert/strict');
const childProcess = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

/**
 * REQ-120: clonagem com o Git real e repositórios locais descartáveis.
 * `url.<local>.insteadOf` redireciona o GitHub para a pasta temporária e
 * `GIT_ALLOW_PROTOCOL` recusa qualquer acesso remoto.
 */
const OUT = path.resolve(__dirname, '../out');
const REPOS = ['conn2flow', 'lumix', 'transformamp', 'conn2flow-site'];
const originalLoad = Module._load;
const originalEnv = { ...process.env };
const sandboxes = [];

function restoreEnv() {
  for (const key of Object.keys(process.env)) if (!(key in originalEnv)) delete process.env[key];
  Object.assign(process.env, originalEnv);
}

test.afterEach(restoreEnv);
test.after(() => {
  Module._load = originalLoad;
  for (const dir of sandboxes) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

function git(cwd, ...args) {
  childProcess.execFileSync(guard.GIT, ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd, stdio: 'ignore' });
}

function sandbox({ remotes = REPOS, prefix = 'clone água ' } = {}) {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));
  sandboxes.push(base);
  const origin = path.join(base, 'origin', 'acme');
  const parent = path.join(base, 'repos');
  const workspace = path.join(parent, 'aberto');
  fs.mkdirSync(workspace, { recursive: true });
  fs.mkdirSync(origin, { recursive: true });
  for (const name of remotes) {
    const work = path.join(base, 'work', name);
    fs.mkdirSync(work, { recursive: true });
    git(work, 'init', '-q');
    fs.writeFileSync(path.join(work, 'conteudo.txt'), `origem ${name}\n`);
    git(work, 'add', 'conteudo.txt');
    git(work, 'commit', '-q', '-m', 'inicial');
    git(base, 'clone', '-q', '--bare', work, path.join(origin, `${name}.git`));
  }
  redirect(`${path.join(base, 'origin').replace(/\\/g, '/')}/`, 'file');
  return { base, parent, workspace };
}

function redirect(target, protocols) {
  Object.assign(process.env, {
    GIT_ALLOW_PROTOCOL: protocols,
    GIT_CONFIG_COUNT: '3',
    GIT_CONFIG_KEY_0: `url.${target}.insteadOf`, GIT_CONFIG_VALUE_0: 'https://github.com/',
    GIT_CONFIG_KEY_1: 'credential.helper', GIT_CONFIG_VALUE_1: '',
    GIT_CONFIG_KEY_2: 'core.autocrlf', GIT_CONFIG_VALUE_2: 'false'
  });
}

function memento() {
  const store = { get: (_key, fallback) => fallback, update: async () => {} };
  return { workspaceState: store, globalState: store, subscriptions: [] };
}

function load({ workspace, pick, owner = 'acme', trusted = true, onProgress }) {
  const log = { warnings: [], errors: [], status: [], progress: [], options: undefined, git: [], terminal: [], updated: 0 };
  let cancel = () => {};
  const token = {
    isCancellationRequested: false,
    onCancellationRequested: listener => { cancel = listener; return { dispose() {} }; }
  };
  const fake = {
    workspace: {
      workspaceFolders: [{ uri: { fsPath: workspace } }], isTrusted: trusted, onDidChangeConfiguration: () => ({ dispose() {} }),
      getConfiguration: () => ({ get: (key, fallback) => (key === 'githubOwner' ? owner : fallback) })
    },
    EventEmitter: class { constructor() { this.event = () => ({ dispose() {} }); } fire() {} },
    ProgressLocation: { Notification: 15 },
    env: { language: 'pt-br' },
    window: {
      showQuickPick: async items => items.find(item => item.repo === pick),
      showInputBox: async () => undefined,
      showWarningMessage: async message => { log.warnings.push(message); },
      showErrorMessage: async message => { log.errors.push(message); },
      setStatusBarMessage: message => { log.status.push(message); },
      withProgress: async (options, run) => {
        log.options = options;
        return run({ report: value => { log.progress.push(value.message); onProgress?.(value.message, () => { token.isCancellationRequested = true; cancel(); }); } }, token);
      }
    }
  };
  Module._load = function (request, parentModule, isMain) {
    if (request === 'vscode') return fake;
    if (request === 'child_process' && parentModule?.filename.startsWith(OUT)) {
      return {
        ...childProcess,
        spawn: (file, args, options) => {
          if (args.includes('clone')) log.git.push({ file, args, options });
          return childProcess.spawn(file, args, options);
        }
      };
    }
    return originalLoad.call(this, request, parentModule, isMain);
  };
  for (const id of Object.keys(require.cache)) if (id.startsWith(OUT)) delete require.cache[id];
  const { LocalizationManager } = require(path.join(OUT, 'providers', 'localizationManager.js'));
  LocalizationManager.initialize(memento(), () => {});
  const { ProjectsManager } = require(path.join(OUT, 'providers', 'projectsManager.js'));
  return {
    log,
    run: () => ProjectsManager.cloneMissingRepository(command => log.terminal.push(command), () => { log.updated += 1; log.presentAtUpdate = ProjectsManager.checkAdjacentRepositories().filter(r => r.exists).map(r => r.name); })
  };
}

const visible = dir => fs.readdirSync(dir).sort();

test('unitária: só conclui depois que o Git termina, com destino e conteúdo reais', async () => {
  const box = sandbox();
  const ext = load({ workspace: box.workspace, pick: 'lumix' });
  await ext.run();
  assert.equal(fs.readFileSync(path.join(box.parent, 'lumix', 'conteudo.txt'), 'utf8'), 'origem lumix\n');
  assert.deepEqual(visible(box.parent), ['aberto', 'lumix']);
  assert.equal(ext.log.git.length, 1);
  assert.equal(ext.log.updated, 1);
  assert.deepEqual(ext.log.presentAtUpdate, ['lumix']);
  assert.deepEqual(ext.log.terminal, []);
  assert.equal(ext.log.status.length, 1);
  assert.match(ext.log.status[0], /lumix/);
  assert.deepEqual([...ext.log.warnings, ...ext.log.errors], []);
});

test('pasta com `&`, apóstrofo, `$` e `%` no nome, antes recusada, é clonada', async () => {
  const box = sandbox({ remotes: ['lumix'], prefix: "clone d'água & $x %y% " });
  const ext = load({ workspace: box.workspace, pick: 'lumix' });
  await ext.run();
  assert.deepEqual(ext.log.errors, []);
  assert.ok(fs.existsSync(path.join(box.parent, 'lumix', 'conteudo.txt')));
});

test('executa o Git sem shell, com caminho absoluto, argumentos separados e cwd explícito', async () => {
  const box = sandbox({ remotes: ['lumix'] });
  const ext = load({ workspace: box.workspace, pick: 'lumix' });
  await ext.run();
  const [call] = ext.log.git;
  assert.ok(path.isAbsolute(call.file));
  assert.equal(call.options.shell, false);
  assert.equal(call.options.cwd, box.parent);
  assert.equal(call.options.env.GIT_TERMINAL_PROMPT, '0');
  assert.deepEqual(call.args.slice(0, 4), ['clone', '--progress', '--', 'https://github.com/acme/lumix.git']);
  assert.equal(path.dirname(call.args[4]), box.parent);
  assert.equal(call.args.length, 5);
});

test('lote: uma chamada por repositório e um único aviso de conclusão', async () => {
  const box = sandbox();
  const ext = load({ workspace: box.workspace, pick: '__all__' });
  await ext.run();
  assert.deepEqual(visible(box.parent), ['aberto', ...REPOS].sort());
  assert.deepEqual(ext.log.git.map(call => call.args[3].split('/').pop()), REPOS.map(name => `${name}.git`));
  assert.equal(ext.log.status.length, 1);
  assert.equal(ext.log.updated, 1);
  assert.equal(ext.log.options.cancellable, true);
});

test('lote: falha parcial cita o que entrou, o que faltou e o motivo', async () => {
  const box = sandbox({ remotes: ['conn2flow', 'transformamp', 'conn2flow-site'] });
  const ext = load({ workspace: box.workspace, pick: '__all__' });
  await ext.run();
  assert.deepEqual(visible(box.parent), ['aberto', 'conn2flow', 'conn2flow-site', 'transformamp']);
  assert.equal(ext.log.git.length, 4);
  assert.deepEqual(ext.log.status, []);
  assert.equal(ext.log.warnings.length, 1);
  assert.match(ext.log.warnings[0], /Clonados 3 de 4 \(conn2flow, transformamp, conn2flow-site\)\. Não clonados: lumix: fatal: /);
});

test('falha total é erro e nunca sucesso', async () => {
  const box = sandbox({ remotes: [] });
  const ext = load({ workspace: box.workspace, pick: 'lumix' });
  await ext.run();
  assert.deepEqual(visible(box.parent), ['aberto']);
  assert.deepEqual([...ext.log.warnings, ...ext.log.status], []);
  assert.equal(ext.log.errors.length, 1);
  assert.match(ext.log.errors[0], /lumix: fatal: /);
});

test('Git ausente: nenhuma chamada e orientação de instalação', async () => {
  const box = sandbox({ remotes: ['lumix'] });
  const key = Object.keys(process.env).find(name => name.toUpperCase() === 'PATH');
  process.env[key] = box.base;
  const ext = load({ workspace: box.workspace, pick: 'lumix' });
  await ext.run();
  assert.equal(ext.log.git.length, 0);
  assert.equal(ext.log.errors.length, 1);
  assert.match(ext.log.errors[0], /Git não encontrado/);
  assert.deepEqual(ext.log.status, []);
});

test('git deixado na pasta de trabalho ou em entrada relativa do PATH não é usado', () => {
  const box = sandbox({ remotes: [] });
  const name = process.platform === 'win32' ? 'git.exe' : 'git';
  fs.writeFileSync(path.join(box.parent, name), 'falso', { mode: 0o755 });
  const { findExecutable } = require(path.join(OUT, 'executableLocator.js'));
  const before = process.cwd();
  process.chdir(box.parent);
  try {
    assert.equal(findExecutable('git', { PATH: ['', '.', 'relativo'].join(path.delimiter) }), undefined);
    assert.equal(findExecutable('git', { PATH: box.parent }), path.join(box.parent, name));
  } finally {
    process.chdir(before);
  }
});

test('destino que surge durante a escolha é preservado e não vira sucesso', async () => {
  const box = sandbox({ remotes: ['lumix'] });
  const target = path.join(box.parent, 'lumix');
  const ext = load({ workspace: box.workspace, pick: 'lumix', onProgress: () => {
    if (!fs.existsSync(target)) { fs.mkdirSync(target); fs.writeFileSync(path.join(target, 'meu.txt'), 'meu'); }
  } });
  await ext.run();
  assert.deepEqual(visible(target), ['meu.txt']);
  assert.deepEqual(visible(box.parent), ['aberto', 'lumix']);
  assert.deepEqual(ext.log.status, []);
  assert.match(ext.log.errors[0], /o destino já existe/);
});

test('destino que surge depois de o Git começar também é preservado', async () => {
  const box = sandbox({ remotes: ['lumix'] });
  const target = path.join(box.parent, 'lumix');
  const ext = load({ workspace: box.workspace, pick: 'lumix', onProgress: () => {
    if (ext.log.git.length && !fs.existsSync(target)) { fs.mkdirSync(target); fs.writeFileSync(path.join(target, 'meu.txt'), 'meu'); }
  } });
  await ext.run();
  assert.equal(ext.log.git.length, 1);
  assert.deepEqual(visible(target), ['meu.txt']);
  assert.deepEqual(visible(box.parent), ['aberto', 'lumix']);
  assert.match(ext.log.errors[0], /o destino já existe/);
});

/** Servidor local que aceita a conexão e responde como `answer`; sem `answer`, nunca responde. */
async function server(answer) {
  const sockets = new Set();
  const instance = http.createServer((request, response) => answer?.(response));
  instance.on('connection', socket => { sockets.add(socket); socket.on('close', () => sockets.delete(socket)); });
  await new Promise(resolve => instance.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${instance.address().port}/`,
    sockets,
    waitForConnection: async () => {
      for (let i = 0; !sockets.size; i++) {
        assert.ok(i < 500, 'o Git não chegou a conectar');
        await new Promise(resolve => setTimeout(resolve, 20));
      }
    },
    close: () => { for (const socket of sockets) socket.destroy(); instance.close(); }
  };
}

test('cancelamento encerra a árvore do Git, limpa o temporário e não inicia os demais', async () => {
  const box = sandbox({ remotes: [] });
  const remote = await server();
  try {
    redirect(remote.url, 'http');
    let cancel;
    const ext = load({ workspace: box.workspace, pick: '__all__', onProgress: (_message, stop) => { cancel ??= stop; } });
    const running = ext.run();
    await remote.waitForConnection();
    await ext.run();
    assert.match(ext.log.warnings.shift(), /Já há uma clonagem em andamento/);
    cancel();
    await running;
    assert.equal(ext.log.git.length, 1);
    assert.deepEqual(visible(box.parent), ['aberto']);
    assert.deepEqual(ext.log.status, []);
    assert.match(ext.log.warnings[0], /Clonagem cancelada\. Clonados 0 de 4 .*conn2flow: cancelado · lumix: não iniciado/);
    for (let i = 0; remote.sockets.size && i < 100; i++) await new Promise(resolve => setTimeout(resolve, 50));
    assert.equal(remote.sockets.size, 0, 'git-remote-http continuou conectado');
  } finally {
    remote.close();
  }
});

test('Git sem resposta termina por inatividade', async () => {
  const box = sandbox({ remotes: [] });
  const remote = await server();
  try {
    redirect(remote.url, 'http');
    load({ workspace: box.workspace });
    const { cloneRepository } = require(path.join(OUT, 'gitClone.js'));
    const { findExecutable } = require(path.join(OUT, 'executableLocator.js'));
    const result = await cloneRepository({ git: findExecutable('git'), url: 'https://github.com/acme/lumix.git', parent: box.parent, name: 'lumix', idleTimeoutMs: 700 });
    assert.equal(result.status, 'timeout');
    assert.equal(result.leftover, undefined);
    assert.deepEqual(visible(box.parent), ['aberto']);
  } finally {
    remote.close();
  }
});

test('pedido de credencial falha em vez de esperar resposta', { timeout: 30_000 }, async () => {
  const box = sandbox({ remotes: [] });
  const remote = await server(response => { response.writeHead(401, { 'WWW-Authenticate': 'Basic realm="x"' }); response.end(); });
  try {
    redirect(remote.url, 'http');
    for (const key of ['GIT_ASKPASS', 'SSH_ASKPASS']) delete process.env[key];
    const ext = load({ workspace: box.workspace, pick: 'lumix' });
    await ext.run();
    assert.equal(ext.log.errors.length, 1);
    assert.match(ext.log.errors[0], /lumix: fatal: /);
    assert.deepEqual(visible(box.parent), ['aberto']);
  } finally {
    remote.close();
  }
});

test('workspace não confiável e owner inválido não chamam o Git', async () => {
  const box = sandbox({ remotes: ['lumix'] });
  const untrusted = load({ workspace: box.workspace, pick: 'lumix', trusted: false });
  await untrusted.run();
  assert.equal(untrusted.log.git.length, 0);
  assert.equal(untrusted.log.warnings.length, 1);
  for (const owner of ['--upload-pack=x', '../x', 'a b', 'a/b', "a'b"]) {
    const ext = load({ workspace: box.workspace, pick: 'lumix', owner });
    await ext.run();
    assert.equal(ext.log.git.length, 0, owner);
    assert.match(ext.log.errors[0], /Owner GitHub inválido/);
  }
  assert.deepEqual(visible(box.parent), ['aberto']);
});

test('mensagem de erro não expõe credencial embutida na URL', async () => {
  const box = sandbox({ remotes: [] });
  const remote = await server(response => { response.writeHead(404); response.end(); });
  try {
    redirect(remote.url.replace('http://', 'http://fulano:segredo@'), 'http');
    const ext = load({ workspace: box.workspace, pick: 'lumix' });
    await ext.run();
    assert.match(ext.log.errors[0], /lumix: fatal: /);
    assert.doesNotMatch([...ext.log.errors, ...ext.log.progress].join('\n'), /segredo/);
  } finally {
    remote.close();
  }
});

/**
 * Git controlado: o Node executa `clone.js` da pasta de destino, porque o
 * primeiro argumento é `clone`. O último é a pasta temporária do clone.
 */
async function controlled(script, { name = 'lumix', rename } = {}) {
  const box = sandbox({ remotes: [] });
  fs.writeFileSync(path.join(box.parent, 'clone.js'), `const fs = require('fs'); const target = process.argv.at(-1);\n${script}`);
  load({ workspace: box.workspace });
  const { cloneRepository } = require(path.join(OUT, 'gitClone.js'));
  const original = fs.promises.rename;
  let renames = 0;
  if (rename) fs.promises.rename = (from, to) => { renames += 1; return rename(renames, from, to, original); };
  try {
    const result = await cloneRepository({ git: process.execPath, url: 'https://github.com/acme/x.git', parent: box.parent, name });
    return { result, renames, files: visible(box.parent).filter(file => file !== 'clone.js'), parent: box.parent };
  } finally {
    fs.promises.rename = original;
  }
}

const COMPLETE = "fs.mkdirSync(target + '/.git', { recursive: true });";
const denied = () => Object.assign(new Error('EPERM: ocupado'), { code: 'EPERM' });

test('código diferente de zero é falha mesmo com .git presente', async () => {
  const { result, files } = await controlled(`${COMPLETE} process.exitCode = 3;`);
  assert.equal(result.status, 'failed');
  assert.deepEqual(files, ['aberto']);
});

test('código zero sem .git é falha', async () => {
  const { result, files } = await controlled('fs.mkdirSync(target);');
  assert.equal(result.status, 'failed');
  assert.deepEqual(files, ['aberto']);
});

test('rename bloqueado por instantes é repetido até concluir', async () => {
  const { result, renames, files } = await controlled(COMPLETE, {
    rename: async (attempt, from, to, original) => { if (attempt < 3) throw denied(); return original(from, to); }
  });
  assert.equal(result.status, 'cloned');
  assert.equal(renames, 3);
  assert.deepEqual(files, ['aberto', 'lumix']);
});

test('rename não é repetido quando o destino passa a existir', async () => {
  const { result, renames, files, parent } = await controlled(COMPLETE, {
    rename: async (_attempt, _from, to) => { if (!fs.existsSync(to)) { fs.mkdirSync(to); fs.writeFileSync(path.join(to, 'meu.txt'), 'meu'); } throw denied(); }
  });
  assert.equal(result.status, 'failed');
  assert.equal(renames, 1);
  assert.deepEqual(files, ['aberto', 'lumix']);
  assert.deepEqual(visible(path.join(parent, 'lumix')), ['meu.txt']);
});

test('nome reservado do Windows ou terminado em ponto ou espaço é recusado', async () => {
  for (const name of ['CON', 'nul', 'aux.txt', 'Prn.git', 'com1', 'LPT9.x', 'lumix.', 'lumix ', '..', '']) {
    const { result, files } = await controlled(COMPLETE, { name });
    assert.equal(result.status, 'destination-invalid', JSON.stringify(name));
    assert.deepEqual(files, ['aberto'], JSON.stringify(name));
  }
  const { isRepositoryName } = require(path.join(OUT, 'gitClone.js'));
  for (const name of [...REPOS, 'console', 'auxiliar', 'com10', 'nul-x', 'a.con']) assert.ok(isRepositoryName(name), name);
});
