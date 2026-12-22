const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

/**
 * REQ-123: os comandos do painel que usam o CLI do Core.
 * A tarefa é interceptada em `executeTask`, antes de existir processo. O PHP, o
 * Git e o Bash são arquivos vazios em pasta temporária e `child_process` recusa
 * qualquer chamada: nada é executado e nenhuma janela pode abrir.
 */
const OUT = path.resolve(__dirname, '../out');
const WINDOWS = process.platform === 'win32';
const EXE = WINDOWS ? '.exe' : '';
const originalLoad = Module._load;
const pathKey = Object.keys(process.env).find(name => name.toUpperCase() === 'PATH');
const originalPath = process.env[pathKey];
const sandboxes = [];

test.afterEach(() => { process.env[pathKey] = originalPath; });
test.after(() => {
  Module._load = originalLoad;
  for (const dir of sandboxes) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

const LOCAL_VM = 'vm-local';
const PROJECTS = {
  'site_a.local': { name: 'Site A', path: 'x' },
  [LOCAL_VM]: { name: 'VM local', path: 'x', deploy_mode: 'ssh', local: true },
  'vm-remota': { name: 'VM remota', path: 'x', deploy_mode: 'ssh', local: false }
};
const ID = 'site_a.local';
const PROGRESS = label => `Executando ${label}`;

/** Os 15 pontos. `input`: de onde vem o projeto. `label`: chave do catálogo; ausente = padrão. */
const POINTS = [
  { id: 'sdd.runGardening', argv: ['ai:prune-memories'], impact: 'mutating' },
  { id: 'manager.updateAll', argv: ['manager:update-all'], label: 'core.updateAll', impact: 'mutating', target: 'Core', exclusive: true, progress: true },
  { id: 'manager.syncResources', argv: ['resources:sync'], label: 'core.syncResources', impact: 'mutating', target: 'Core', exclusive: true, progress: true },
  { id: 'manager.cssRebuild', input: 'target', argv: ['css:rebuild', `--project=${ID}`], label: 'core.cssRebuild', impact: 'mutating', target: ID, exclusive: true, progress: true },
  { id: 'manager.cssAudit', input: 'target', argv: ['css:audit', `--project=${ID}`], label: 'core.cssAudit', impact: 'read-only', target: ID },
  { id: 'projects.deployTarget', input: 'target', argv: ['project:deploy', ID], label: 'projects.deploy', impact: 'remote', target: ID, exclusive: true, progress: true },
  { id: 'projects.syncCoreTarget', input: 'target', argv: ['project:sync-core', ID], label: 'projects.syncCore', impact: 'mutating', target: ID, exclusive: true, progress: true },
  { id: 'projects.syncFilesTarget', input: 'target', argv: ['project:sync-files', ID], label: 'projects.syncFiles', impact: 'mutating', target: ID, exclusive: true },
  { id: 'projects.deployWithSelect', input: 'pick', argv: ['project:deploy', ID], label: 'projects.deploy', impact: 'remote', target: ID, exclusive: true, progress: true },
  { id: 'projects.updateAllTarget', input: 'target', argv: ['project:update-all', ID], label: 'projects.updateAll', impact: 'mutating', target: ID, exclusive: true, progress: true },
  { id: 'projects.updateAllWithSelect', input: 'pick', argv: ['project:update-all', ID], label: 'projects.updateAll', impact: 'mutating', target: ID, exclusive: true, progress: true },
  { id: 'ai.sync', argv: ['ai:sync'], impact: 'mutating' },
  { id: 'ai.syncSkills', argv: ['ai:sync'], impact: 'mutating' },
  { id: 'ai.validateSkills', argv: ['ai:sync'], impact: 'mutating' },
  { id: 'projects.deployOther', input: 'pick', argv: ['project:deploy', ID], label: 'projects.deploy', impact: 'remote', target: ID, exclusive: true, progress: true }
];

function write(file, content = '') {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, { mode: 0o755 });
}

/** Core falso ao lado de um satélite aberto, com espaços e acento no caminho. */
function sandbox({ target = ID, projects = PROJECTS, cli = true, php = true, git = true } = {}) {
  const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'painel água ')));
  sandboxes.push(base);
  const core = path.join(base, 'conn2flow');
  const satellite = path.join(base, 'satélite');
  fs.mkdirSync(satellite, { recursive: true });
  write(path.join(core, 'dev-environment', 'data', 'environment.json'), JSON.stringify({ devEnvironment: { projectTarget: target }, devProjects: projects }));
  if (cli) write(path.join(core, 'cli', 'c2f.php'));
  const tools = path.join(base, 'Program Files');
  if (php) write(path.join(tools, 'php', `php${EXE}`));
  if (git) for (const file of ['cmd/git', 'bin/bash', 'usr/bin/bash', 'mingw64/bin/git']) write(path.join(tools, 'Git', file + EXE));
  process.env[pathKey] = [path.join(tools, 'php'), path.join(tools, 'Git', 'cmd')].join(path.delimiter);
  return { base, core, satellite, php: path.join(tools, 'php', `php${EXE}`), git: path.join(tools, 'Git') };
}

/** Terminais simulados: o ativo e o perfil padrão do VS Code. */
const TERMINALS = {
  'Windows PowerShell': { active: 'Windows PowerShell' },
  'PowerShell por perfil': { profile: 'PowerShell' },
  'Git Bash': { active: 'bash', profile: 'Git Bash' },
  'cmd': { active: 'Command Prompt' },
  'nenhum terminal': {}
};

function load({ folders, terminal = {}, exitCode = 0, acknowledged = true, pick = ID, typed, trusted = true, hold = false, language = 'pt-br', noProcessEnd = false }) {
  const log = { tasks: [], requests: [], results: [], forms: [], warnings: [], errors: [], status: [], progress: [], processes: [], terminals: [] };
  const commands = new Map();
  const disposable = { dispose() {} };
  const subscribe = () => disposable;
  const ended = [];
  const closed = [];
  const pending = [];
  class Value { constructor(value) { this.value = value; } }
  const fake = {
    ShellExecution: class { constructor(commandLine, options) { Object.assign(this, { commandLine, options }); } },
    ProcessExecution: class { constructor(file, args, options) { Object.assign(this, { file, args, options }); } },
    Task: class { constructor(definition, scope, name, source, execution) { Object.assign(this, { definition, scope, name, source, execution }); } },
    TaskScope: { Workspace: 2 }, TaskRevealKind: { Always: 1 }, TaskPanelKind: { Dedicated: 2 },
    EventEmitter: class { constructor() { this.event = subscribe; } fire() {} dispose() {} },
    workspace: {
      workspaceFolders: folders.map(fsPath => ({ name: path.basename(fsPath), uri: { fsPath } })), isTrusted: trusted,
      getConfiguration: section => ({ get: (key, fallback) => (section === 'terminal.integrated.defaultProfile' && terminal.profile ? terminal.profile : fallback), update: async () => {} }),
      onDidChangeConfiguration: subscribe, onDidSaveTextDocument: subscribe, onDidCloseTextDocument: subscribe,
      onDidGrantWorkspaceTrust: subscribe, onDidChangeWorkspaceFolders: subscribe,
      createFileSystemWatcher: () => ({ onDidCreate: subscribe, onDidChange: subscribe, onDidDelete: subscribe, dispose() {} })
    },
    window: {
      activeTerminal: terminal.active && { name: terminal.active },
      createTerminal: options => { log.terminals.push(options); return { show() {}, sendText() {}, dispose() {} }; },
      showWarningMessage: async message => { log.warnings.push(message); },
      showErrorMessage: async message => { log.errors.push(message); },
      setStatusBarMessage: message => { log.status.push(message); return disposable; },
      showQuickPick: async items => (typed !== undefined ? items.at(-1) : items.find(item => item.id === pick)),
      showInputBox: async () => typed,
      withProgress: async (options, run) => { if (options.location === 15) log.progress.push(options); return run({ report() {} }); },
      createStatusBarItem: () => ({ show() {}, hide() {}, dispose() {} }),
      createTreeView: () => ({ dispose() {} }), registerTreeDataProvider: subscribe,
      createOutputChannel: () => ({ appendLine() {}, dispose() {} }),
      onDidCloseTerminal: subscribe, onDidChangeActiveTextEditor: subscribe, tabGroups: { all: [] }
    },
    tasks: {
      onDidEndTaskProcess: listener => { ended.push(listener); return disposable; },
      onDidEndTask: listener => { closed.push(listener); return disposable; },
      onDidStartTask: subscribe, taskExecutions: [],
      executeTask: async task => {
        log.tasks.push(task);
        const finish = () => {
          if (!noProcessEnd) ended.forEach(listener => listener({ execution: { task }, exitCode }));
          closed.forEach(listener => listener({ execution: { task } }));
        };
        if (hold) pending.push(finish); else setImmediate(finish);
      }
    },
    commands: { registerCommand: (id, run) => { commands.set(id, run); return disposable; }, executeCommand: async () => undefined },
    env: { language, clipboard: { writeText: async () => {} } },
    extensions: { getExtension: () => undefined },
    Uri: { file: fsPath => ({ fsPath }) }, Disposable: { from: subscribe },
    ConfigurationTarget: { Global: 1, Workspace: 2 }, StatusBarAlignment: { Left: 1, Right: 2 },
    ViewColumn: { Active: -1, One: 1 }, ProgressLocation: { Notification: 15, Window: 10 },
    TreeItemCollapsibleState: { None: 0, Collapsed: 1, Expanded: 2 },
    TreeItem: Value, ThemeIcon: Value, ThemeColor: Value, MarkdownString: Value,
    TabInputText: Value, TabInputCustom: Value, TabInputWebview: Value, RelativePattern: Value
  };
  Module._load = function (request, parent, isMain) {
    if (request === 'vscode') return fake;
    if (request === 'child_process' && parent?.filename.startsWith(OUT)) {
      const refuse = file => { log.processes.push(file); throw new Error('processo bloqueado no teste'); };
      const fail = (file, ...rest) => { log.processes.push(file); rest.at(-1)(new Error('processo bloqueado no teste'), '', ''); };
      return { execFile: fail, exec: fail, spawn: refuse, spawnSync: refuse, execFileSync: refuse, execSync: refuse };
    }
    return originalLoad.call(this, request, parent, isMain);
  };
  for (const id of Object.keys(require.cache)) if (id.startsWith(OUT)) delete require.cache[id];
  const from = name => require(path.join(OUT, 'providers', `${name}.js`));
  const store = { get: (_key, fallback) => fallback, update: async () => {} };
  const context = { workspaceState: store, globalState: store, subscriptions: [] };
  from('actionFormPanel').ActionFormPanel.show = async form => { log.forms.push(form); return acknowledged ? { acknowledged: true } : undefined; };
  // A consulta ao Hub na ativação é assíncrona e apareceria entre as chamadas do comando.
  from('mddHubTreeProvider').MddHubTreeProvider.prototype.refresh = async () => {};
  const { CommandRunner } = from('commandRunner');
  const run = CommandRunner.prototype.run;
  CommandRunner.prototype.run = function (request) {
    log.requests.push(request);
    const result = run.call(this, request);
    log.results.push(result);
    return result;
  };
  require(path.join(OUT, 'extension.js')).activate(context);
  for (const item of context.subscriptions.splice(0)) item?.dispose?.();
  assert.deepEqual(log.processes, []);
  for (const key of ['errors', 'warnings', 'status', 'progress']) log[key].length = 0;
  return {
    log, pending,
    text: (key, values) => from('localizationManager').LocalizationManager.t(key, values),
    async start(id) {
      await commands.get(`conn2flow.${id}`)();
      await new Promise(resolve => setImmediate(resolve));
    },
    async run(id) {
      await this.start(id);
      return Promise.all(log.results);
    }
  };
}

const flags = request => ({ impact: request.impact, target: request.target, exclusive: !!request.exclusive, confirmationSatisfied: !!request.confirmationSatisfied, progress: !!request.progressTitle });

/** Nada chegou perto de um processo. */
function assertNothingStarted(log, label) {
  assert.deepEqual([log.tasks.length, log.processes, log.terminals], [0, [], []], label);
}

for (const [name, terminal] of Object.entries(TERMINALS)) {
  for (const point of POINTS) {
    test(`${point.id} · ${name}: PHP direto, argumentos separados e Core como cwd`, async () => {
      const box = sandbox();
      const ext = load({ folders: [box.satellite], terminal });
      const [result] = await ext.run(point.id);
      const { log } = ext;
      assert.equal(log.tasks.length, 1);
      const { execution, name: taskName, presentationOptions } = log.tasks[0];
      assert.equal(execution.commandLine, undefined, 'comando entregue a um shell');
      assert.equal(execution.file, box.php);
      assert.deepEqual(execution.args, [path.join(box.core, 'cli', 'c2f.php'), ...point.argv]);
      assert.equal(execution.options.cwd, box.core);
      const label = point.label ? ext.text(point.label, { target: ID }) : 'Conn2Flow';
      assert.equal(taskName, label);
      assert.deepEqual(flags(log.requests[0]), {
        impact: point.impact, target: point.target, exclusive: !!point.exclusive, confirmationSatisfied: false, progress: !!point.progress
      });
      assert.deepEqual(log.progress.map(item => item.title), point.progress ? [PROGRESS(label)] : []);
      assert.equal(log.forms.length, point.impact === 'remote' ? 1 : 0);
      // A saída continua em um painel de terminal próprio, visível e com foco, onde Ctrl+C funciona.
      assert.deepEqual([presentationOptions.reveal, presentationOptions.panel, presentationOptions.focus, presentationOptions.echo], [1, 2, true, true]);
      assert.deepEqual(result, { started: true, exitCode: 0, succeeded: true });
      assert.deepEqual([log.errors, log.warnings, log.processes, log.terminals], [[], [], [], []]);
      assert.equal(log.requests.length, 1);
    });
  }
}

test('todos os pontos: PHP ausente, CLI ausente e workspace não confiável não iniciam nada', async () => {
  for (const point of POINTS) {
    for (const [options, message] of [[{ php: false }, /PHP não encontrado/], [{ cli: false }, /cli\/c2f\.php não foi encontrado/]]) {
      const ext = load({ folders: [sandbox(options).satellite], terminal: TERMINALS['Git Bash'] });
      await ext.run(point.id);
      assertNothingStarted(ext.log, point.id);
      assert.deepEqual(ext.log.forms, [], point.id);
      assert.equal(ext.log.errors.length, 1, point.id);
      assert.match(ext.log.errors[0], message);
    }
    const untrusted = load({ folders: [sandbox().satellite], trusted: false });
    await untrusted.run(point.id);
    assert.equal(untrusted.log.tasks.length, point.impact === 'read-only' ? 1 : 0, point.id);
    assert.equal(untrusted.log.warnings.length, point.impact === 'read-only' ? 0 : 1, point.id);
  }
});

test('todos os pontos: saída não zero é falha com o código e nunca sucesso', async () => {
  for (const point of POINTS) {
    const ext = load({ folders: [sandbox().satellite], exitCode: 7 });
    const [result] = await ext.run(point.id);
    assert.deepEqual(result, { started: true, exitCode: 7, succeeded: false }, point.id);
    assert.equal(ext.log.tasks.length, 1);
    assert.equal(ext.log.errors.length, 1);
    assert.match(ext.log.errors[0], /falhou com código de saída 7/);
    assert.doesNotMatch(ext.log.status.join('\n'), /concluído com sucesso/);
  }
});

test('tarefa encerrada pelo operador, sem código de saída, é falha', async () => {
  const ext = load({ folders: [sandbox().satellite], noProcessEnd: true });
  const [result] = await ext.run('manager.updateAll');
  assert.deepEqual(result, { started: true, exitCode: undefined, succeeded: false });
  assert.equal(ext.log.errors.length, 1);
});

test('deploy: a confirmação mostra alvo e comando, e cancelar não inicia nada', async () => {
  for (const point of POINTS.filter(item => item.impact === 'remote')) {
    const ext = load({ folders: [sandbox().satellite], acknowledged: false });
    const [result] = await ext.run(point.id);
    assert.deepEqual(result, { started: false, succeeded: false });
    assertNothingStarted(ext.log, point.id);
    assert.deepEqual(ext.log.progress, []);
    const [form] = ext.log.forms;
    assert.equal(form.id, 'confirm-remote');
    assert.deepEqual(form.fields.slice(0, 2).map(field => field.value), [ID, `php cli/c2f.php project:deploy ${ID}`]);
  }
});

test('seletor cancelado não inicia nada', async () => {
  for (const point of POINTS.filter(item => item.input === 'pick')) {
    for (const options of [{ pick: 'nenhum' }, { typed: '' }]) {
      const ext = load({ folders: [sandbox().satellite], ...options });
      await ext.run(point.id);
      assertNothingStarted(ext.log, point.id);
      assert.deepEqual([ext.log.requests, ext.log.errors], [[], []]);
    }
  }
});

const INVALID = ['a;INJ', 'a$(INJ)', 'a`INJ`', 'a&INJ', 'a"INJ', 'a\nINJ', 'a|INJ', 'a${env:X}', 'ação', 'a/b', '--confirmar-remoto', '-x', `${ID} --confirmar-remoto`, 'a b', '   '];

test('identificador inválido é recusado antes da confirmação e do processo', async () => {
  for (const point of POINTS.filter(item => item.input)) {
    for (const value of INVALID) {
      const box = sandbox(point.input === 'target' ? { target: value, projects: { [value]: { path: 'x' } } } : {});
      const ext = load({ folders: [box.satellite], typed: value });
      await ext.run(point.id);
      const label = `${point.id} ${JSON.stringify(value)}`;
      assertNothingStarted(ext.log, label);
      assert.deepEqual([ext.log.requests, ext.log.forms], [[], []], label);
      assert.deepEqual(ext.log.errors, [ext.text('command.invalidProject', { project: value })], label);
    }
  }
});

test('ID digitado com espaço nas pontas chega limpo', async () => {
  const ext = load({ folders: [sandbox().satellite], typed: ` ${ID} ` });
  await ext.run('projects.deployOther');
  assert.deepEqual(ext.log.tasks[0].execution.args.slice(1), ['project:deploy', ID]);
});

test('--confirmar-remoto só acompanha project:update-all em VM local, como argumento próprio', async () => {
  for (const [project, extra] of [[LOCAL_VM, ['--confirmar-remoto']], ['vm-remota', []], [ID, []]]) {
    for (const point of POINTS.filter(item => item.input)) {
      const ext = load({ folders: [sandbox({ target: project }).satellite], pick: project });
      await ext.run(point.id);
      const argv = point.argv.map(value => value.replace(ID, project));
      const expected = point.argv[0] === 'project:update-all' ? [...argv, ...extra] : argv;
      assert.deepEqual(ext.log.tasks[0].execution.args.slice(1), expected, `${point.id} ${project}`);
    }
  }
});

test('comando exclusivo em andamento bloqueia o seguinte e libera ao terminar', async () => {
  const ext = load({ folders: [sandbox().satellite], hold: true });
  await ext.start('manager.updateAll');
  await ext.start('manager.syncResources');
  assert.equal(ext.log.tasks.length, 1);
  assert.match(ext.log.warnings[0], /já está em execução/);
  ext.pending.shift()();
  await Promise.all(ext.log.results);
  await ext.start('manager.syncResources');
  assert.deepEqual(ext.log.tasks.map(task => task.execution.args[1]), ['manager:update-all', 'resources:sync']);
  ext.pending.shift()();
  await Promise.all(ext.log.results);
});

function extraCore(base, name) {
  const root = path.join(base, name, 'conn2flow');
  write(path.join(root, 'cli', 'c2f.php'));
  return root;
}

test('Core: a pasta aberta vence a vizinha do primeiro workspace, em qualquer ordem', async () => {
  const box = sandbox();
  extraCore(box.base, 'outro');
  const neighbour = path.join(box.base, 'outro', 'projeto');
  fs.mkdirSync(neighbour);
  for (const folders of [[neighbour, box.core], [box.core, neighbour]]) {
    const ext = load({ folders });
    await ext.run('manager.updateAll');
    assert.equal(ext.log.tasks[0].execution.args[0], path.join(box.core, 'cli', 'c2f.php'));
    assert.equal(ext.log.tasks[0].execution.options.cwd, box.core);
  }
});

test('Core: aberto sem CLI não é trocado pelo vizinho, e dois possíveis são recusados', async () => {
  const box = sandbox();
  const other = extraCore(box.base, 'outro');
  const neighbour = path.join(box.base, 'outro', 'projeto');
  fs.mkdirSync(neighbour);
  const ambiguous = load({ folders: [box.satellite, neighbour] });
  await ambiguous.run('manager.updateAll');
  assertNothingStarted(ambiguous.log);
  assert.match(ambiguous.log.errors[0], /há mais de um Core/);
  for (const root of [box.core, other]) assert.ok(ambiguous.log.errors[0].includes(root));

  fs.rmSync(path.join(box.core, 'cli'), { recursive: true });
  const broken = load({ folders: [box.core, neighbour] });
  await broken.run('manager.updateAll');
  assertNothingStarted(broken.log);
  assert.match(broken.log.errors[0], /cli\/c2f\.php não foi encontrado/);
});

test('Core: o mesmo repositório visto por uma junção conta uma vez só', async () => {
  const box = sandbox();
  const other = path.join(box.base, 'outro', 'projeto');
  fs.mkdirSync(other, { recursive: true });
  fs.symlinkSync(box.core, path.join(box.base, 'outro', 'conn2flow'), 'junction');
  const ext = load({ folders: [box.satellite, other] });
  await ext.run('ai.sync');
  assert.deepEqual([ext.log.tasks.length, ext.log.errors], [1, []]);
});

test('projeto lido do environment.json de outro Core é recusado, em português e inglês', async () => {
  const project = { [LOCAL_VM]: { path: 'x', deploy_mode: 'ssh', local: true } };
  const a = sandbox({ target: LOCAL_VM, projects: project });
  // No Core que executaria o comando, o mesmo identificador é uma VM remota.
  const b = sandbox({ target: LOCAL_VM, projects: { [LOCAL_VM]: { ...project[LOCAL_VM], local: false } } });
  for (const [language, message] of [['pt-br', /não pertence ao Core/], ['en-US', /does not belong to the Core/]]) {
    for (const point of POINTS) {
      const ext = load({ folders: [a.satellite, b.core], pick: LOCAL_VM, language });
      await ext.run(point.id);
      if (!point.input) {
        assert.equal(ext.log.tasks[0].execution.options.cwd, b.core, point.id);
        continue;
      }
      assertNothingStarted(ext.log, point.id);
      assert.deepEqual([ext.log.requests, ext.log.forms, ext.log.errors.length], [[], [], 1], point.id);
      assert.match(ext.log.errors[0], message);
      for (const part of [path.join(a.core, 'dev-environment', 'data', 'environment.json'), b.core]) assert.ok(ext.log.errors[0].includes(part), part);
    }
  }
  const same = load({ folders: [b.core, a.satellite], pick: LOCAL_VM });
  await same.run('projects.updateAllTarget');
  assert.deepEqual(same.log.tasks[0].execution.args.slice(1), ['project:update-all', LOCAL_VM]);
});

test('environment.json de um satélite não decide o projeto, e sem nenhum o ID digitado segue sem opção', async () => {
  const box = sandbox();
  const own = path.join(box.core, 'dev-environment', 'data', 'environment.json');
  fs.renameSync(own, path.join(box.satellite, 'environment.json'));
  const foreign = load({ folders: [box.satellite] });
  await foreign.run('projects.deployTarget');
  assertNothingStarted(foreign.log);
  assert.match(foreign.log.errors[0], /não pertence ao Core/);
  fs.rmSync(path.join(box.satellite, 'environment.json'));
  const absent = load({ folders: [box.satellite], typed: LOCAL_VM });
  await absent.run('projects.updateAllWithSelect');
  assert.deepEqual(absent.log.tasks[0].execution.args.slice(1), ['project:update-all', LOCAL_VM]);
});

test('environment.json visto por uma junção para o mesmo Core é aceito', async () => {
  const box = sandbox();
  const other = path.join(box.base, 'outro', 'projeto');
  fs.mkdirSync(other, { recursive: true });
  fs.symlinkSync(box.core, path.join(box.base, 'outro', 'conn2flow'), 'junction');
  const ext = load({ folders: [other, box.core] });
  await ext.run('projects.deployTarget');
  assert.deepEqual([ext.log.tasks.length, ext.log.errors], [1, []]);
});

test('sem Core ao lado, o primeiro workspace não vira diretório de execução', async () => {
  const box = sandbox();
  const alone = path.join(box.base, 'isolado', 'projeto');
  write(path.join(alone, 'cli', 'c2f.php'));
  const ext = load({ folders: [alone] });
  await ext.run('ai.sync');
  assertNothingStarted(ext.log);
  assert.equal(ext.log.errors.length, 1);
});

test('Windows: o Bash do Git vem antes do Bash do WSL no PATH do comando', { skip: !WINDOWS && 'só no Windows' }, async () => {
  const box = sandbox();
  const wsl = path.join(box.base, 'WindowsApps');
  write(path.join(wsl, 'bash.exe'));
  process.env[pathKey] = [wsl, process.env[pathKey]].join(path.delimiter);
  const before = process.env[pathKey];
  const ext = load({ folders: [box.satellite] });
  await ext.run('projects.deployTarget');
  const { env } = ext.log.tasks[0].execution.options;
  assert.deepEqual(Object.keys(env), [pathKey]);
  assert.equal(env[pathKey], [...['bin', 'mingw64\\bin', 'usr\\bin'].map(dir => path.join(box.git, dir)), before].join(path.delimiter));
  assert.equal(process.env[pathKey], before, 'o PATH do VS Code não muda');
  const { findExecutable, gitBashEnvironment } = require(path.join(OUT, 'executableLocator.js'));
  assert.equal(findExecutable('bash'), path.join(wsl, 'bash.exe'));
  assert.equal(findExecutable('bash', env), path.join(box.git, 'bin', 'bash.exe'));
  // Git achado por mingw64\bin, como dentro do Git Bash; e Git sem Bash, como um atalho de instalador.
  assert.ok(gitBashEnvironment({ Path: path.join(box.git, 'mingw64', 'bin') }).Path.startsWith(path.join(box.git, 'bin')));
  write(path.join(box.base, 'shims', 'git.exe'));
  assert.equal(gitBashEnvironment({ Path: path.join(box.base, 'shims') }), undefined);
  assert.equal(gitBashEnvironment({ Path: wsl }), undefined);
});

test('sem Git for Windows, o comando segue com o ambiente original', async () => {
  const ext = load({ folders: [sandbox({ git: false }).satellite] });
  await ext.run('manager.updateAll');
  assert.equal(ext.log.tasks[0].execution.options.env, undefined);
});

test('recusas existem em inglês', async () => {
  for (const [options, message] of [[{ php: false }, /PHP was not found/], [{ cli: false }, /cli\/c2f\.php was not found/], [{ target: 'a b', projects: { 'a b': {} } }, /"a b" is not a valid project identifier/]]) {
    const ext = load({ folders: [sandbox(options).satellite], language: 'en-US' });
    await ext.run('projects.deployTarget');
    assertNothingStarted(ext.log);
    assert.match(ext.log.errors[0], message);
  }
});

test('nenhum outro ponto do painel monta comando do CLI para um shell', () => {
  const extension = fs.readFileSync(path.resolve(__dirname, '../src/extension.ts'), 'utf8');
  assert.equal(extension.match(/\brunC2f\(\{/g)?.length, POINTS.length);
  assert.doesNotMatch(extension, /formatC2fCommand|runInTerminal\([^)]*c2f/);
});
