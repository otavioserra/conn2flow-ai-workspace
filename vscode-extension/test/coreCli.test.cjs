require('./support/processGuard.cjs');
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
const SERVER = { deploy_mode: 'ssh', ssh_user: 'admin', ssh_host: 'servidor.invalid', ssh_target_path: '/home/x/gestor/' };
const PROJECTS = {
  'site_a.local': { name: 'Site A', path: 'C:/projetos/x/gestor/', path_tests: 'C:/espelhos/x/' },
  [LOCAL_VM]: { name: 'VM local', path: 'x', ...SERVER, local: true },
  'vm-remota': { name: 'VM remota', path: 'x', ...SERVER, ssh_port: 2222, local: false }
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
  { id: 'projects.syncFilesTarget', input: 'target', argv: ['project:sync-files', ID], label: 'projects.syncFiles', impact: 'mutating', target: ID, exclusive: true, review: true },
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

function load({ folders, terminal = {}, exitCode = 0, acknowledged = true, pick = ID, typed, trusted = true, hold = false, language = 'pt-br', noProcessEnd = false, onForm, answer = () => (acknowledged ? { acknowledged: true } : undefined), respond, state = {}, panel, confirm }) {
  const log = { tasks: [], requests: [], results: [], forms: [], warnings: [], errors: [], status: [], progress: [], processes: [], calls: [], terminals: [], picks: [], opened: [] };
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
      showWarningMessage: async (message, ...items) => { log.warnings.push(message); return confirm?.(message, items); },
      createWebviewPanel: () => panel(log),
      showErrorMessage: async message => { log.errors.push(message); },
      setStatusBarMessage: message => { log.status.push(message); return disposable; },
      showQuickPick: async items => (log.picks.push(items), typed !== undefined ? items.at(-1) : items.find(item => item.id === pick)),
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
    env: { language, clipboard: { writeText: async () => {} }, openExternal: async uri => { log.opened.push(uri); } },
    extensions: { getExtension: () => undefined },
    Uri: { file: fsPath => ({ fsPath }), parse: text => text }, Disposable: { from: subscribe },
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
      const fail = (file, ...rest) => {
        log.processes.push(file);
        log.calls.push({ file, args: rest[0], cwd: rest[1]?.cwd });
        const stdout = respond?.(file, rest[0]);
        if (stdout === undefined) return rest.at(-1)(new Error('processo bloqueado no teste'), '', '');
        // `promisify` do Node devolve um objeto; a chamada direta recebe os textos separados.
        rest.at(-1)(null, /php/.test(file) ? stdout : { stdout, stderr: '' }, '');
      };
      return { execFile: fail, exec: fail, spawn: refuse, spawnSync: refuse, execFileSync: refuse, execSync: refuse };
    }
    return originalLoad.call(this, request, parent, isMain);
  };
  for (const id of Object.keys(require.cache)) if (id.startsWith(OUT)) delete require.cache[id];
  const from = name => require(path.join(OUT, 'providers', `${name}.js`));
  const store = { get: (key, fallback) => (key in state ? state[key] : fallback), update: async (key, value) => { state[key] = value; } };
  const context = { workspaceState: store, globalState: store, subscriptions: [] };
  if (!panel) from('actionFormPanel').ActionFormPanel.show = async form => { log.forms.push(form); await onForm?.(form); return answer(); };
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
    log, pending, fake,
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
      assert.equal(log.forms.length, point.impact === 'remote' || point.review ? 1 : 0);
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
  // Os 15 pontos: 14 por `runC2f` e `project:sync-files`, que exige conferência do destino.
  assert.equal(extension.match(/\brunC2f\(\{/g)?.length, POINTS.length - 1);
  assert.equal(extension.match(/project:sync-files/g)?.length, 1);
  assert.doesNotMatch(extension, /formatC2fCommand|runInTerminal\([^)]*c2f/);
});

const SYNC = 'projects.syncFilesTarget';
const values = form => Object.fromEntries(form.fields.map(field => [field.id, field.value]));

test('project:sync-files: a confirmação mostra origem, destino e efeito reais, em português e inglês', async () => {
  const cases = [
    [ID, 'C:/espelhos/x', { 'pt-br': 'Pasta neste computador', 'en-US': 'Folder on this computer' }, () => 'C:/projetos/x/gestor'],
    [LOCAL_VM, 'admin@servidor.invalid:/home/x/gestor (SSH 22)', { 'pt-br': 'Servidor SSH marcado como local no environment.json', 'en-US': 'SSH server marked as local in environment.json' }, core => path.join(core, 'x')],
    ['vm-remota', 'admin@servidor.invalid:/home/x/gestor (SSH 2222)', { 'pt-br': 'Servidor SSH NÃO marcado como local: pode ser homologação ou produção', 'en-US': 'SSH server NOT marked as local: it may be staging or production' }, core => path.join(core, 'x')]
  ];
  for (const [project, destination, kinds, source] of cases) {
    for (const [language, kind] of Object.entries(kinds)) {
      const box = sandbox({ target: project });
      const ext = load({ folders: [box.satellite], language });
      await ext.run(SYNC);
      assert.equal(ext.log.tasks.length, 1);
      const [form] = ext.log.forms;
      assert.deepEqual(values(form), {
        target: project, command: `php cli/c2f.php project:sync-files ${project}`,
        destination, destinationKind: kind, source: source(box.core), acknowledged: undefined
      });
      assert.equal(form.fields.at(-1).required, true);
      for (const part of language === 'en-US' ? [/overwrites/, /Removes/, /gestor-distribuido/] : [/sobrescreve/, /Remove/, /gestor-distribuido/]) assert.match(form.impactSummary, part);
    }
  }
});

test('project:sync-files: cancelar, fechar ou não marcar a caixa não despacha nada', async () => {
  for (const answer of [undefined, { acknowledged: false }, {}]) {
    const cancelled = load({ folders: [sandbox().satellite], answer: () => answer });
    assert.deepEqual(await cancelled.run(SYNC), [{ started: false, succeeded: false }]);
    assertNothingStarted(cancelled.log);
  }

  /** Formulário real, com um painel falso que o operador controla. */
  const actions = {
    'fecha a aba': ({ close }) => close(),
    'clica em Cancelar': ({ send }) => send({ type: 'cancel' }),
    'envia sem marcar a caixa e fecha': ({ send, submit, close }) => { send(submit({ acknowledged: false })); close(); },
    'envia sem o campo e fecha': ({ send, submit, close }) => { send(submit({})); close(); },
    'marca a caixa e confirma': ({ send, submit }) => send(submit({ acknowledged: true }))
  };
  for (const [label, act] of Object.entries(actions)) {
    const panel = log => {
      let receive;
      let disposed;
      const close = () => disposed?.();
      setImmediate(() => {
        assert.match(log.html.html, /C:\/espelhos\/x/, 'o destino aparece na tela');
        act({ close, send: message => receive(message), submit: extra => ({ type: 'submit', action: 'submit', values: { target: 'x', command: 'x', destination: 'x', destinationKind: 'x', source: 'x', ...extra } }) });
      });
      log.html = { html: '', onDidReceiveMessage: listener => { receive = listener; return { dispose() {} }; }, postMessage: async message => { log.warnings.push(message.type); } };
      return { webview: log.html, onDidDispose: listener => { disposed = listener; }, dispose: close };
    };
    const ext = load({ folders: [sandbox().satellite], panel });
    const [result] = await ext.run(SYNC);
    const expected = label.startsWith('marca');
    assert.equal(result.started, expected, label);
    assert.equal(ext.log.tasks.length, expected ? 1 : 0, label);
    assert.deepEqual(ext.log.warnings, label.startsWith('envia') ? ['validation-error'] : [], label);
  }
});

test('project:sync-files: destino desconhecido é recusado sem abrir a confirmação', async () => {
  const good = PROJECTS['vm-remota'];
  const cases = {
    'sem destino': { path: 'x' }, 'sem origem': { path_tests: 'y' }, 'modo desconhecido': { ...good, deploy_mode: 'ftp' }, 'modo em maiúsculas': { ...good, deploy_mode: 'SSH' },
    'sem servidor': { ...good, ssh_host: '' }, 'sem usuário': { ...good, ssh_user: undefined }, 'raiz do servidor': { ...good, ssh_target_path: '/' },
    'caminho relativo': { ...good, ssh_target_path: 'gestor' }, 'porta inválida': { ...good, ssh_port: '22x' }
  };
  for (const [label, project] of Object.entries(cases)) {
    const ext = load({ folders: [sandbox({ projects: { [ID]: project } }).satellite] });
    await ext.run(SYNC);
    assertNothingStarted(ext.log, label);
    assert.deepEqual([ext.log.forms, ext.log.errors], [[], [ext.text('command.reviewUnavailable', { target: ID })]], label);
  }
  const english = load({ folders: [sandbox({ projects: { [ID]: { path: 'x' } } }).satellite], language: 'en-US' });
  await english.run(SYNC);
  assert.match(english.log.errors[0], /destination of "site_a\.local" is missing or invalid/);
});

test('project:sync-files: C2F_PROJECT_TRANSPORT vale mais que o arquivo, como no Core', () => {
  const { planSyncFiles } = require(path.join(OUT, 'projectEnvironmentPolicy.js'));
  const data = { devProjects: { p: { ...SERVER, path: 'x', path_tests: 'mirror', target: 'alvo', local: 'true' } } };
  assert.equal(planSyncFiles(data, 'p').destination, 'admin@servidor.invalid:/home/x/gestor (SSH 22)');
  assert.deepEqual(planSyncFiles(data, 'p', 'docker'), { source: 'x', destination: 'alvo', ssh: false, local: true });
  data.devProjects.p.deploy_mode = 'local';
  assert.equal(planSyncFiles(data, 'p').destination, 'alvo');
  assert.equal(planSyncFiles(data, 'p', 'ssh').ssh, true);
  assert.equal(planSyncFiles(data, 'constructor'), undefined);
  assert.equal(planSyncFiles(undefined, 'p'), undefined);
});

test('project:sync-files: destino alterado ou outro comando iniciado durante a confirmação impede o início', async () => {
  const box = sandbox();
  const file = path.join(box.core, 'dev-environment', 'data', 'environment.json');
  const changed = load({ folders: [box.satellite], onForm: () => {
    write(file, JSON.stringify({ devEnvironment: { projectTarget: ID }, devProjects: { [ID]: { ...PROJECTS['vm-remota'] } } }));
  } });
  await changed.run(SYNC);
  assertNothingStarted(changed.log);
  assert.deepEqual(changed.log.errors, [changed.text('command.reviewChanged', { target: ID })]);

  for (const id of [SYNC, 'projects.deployTarget']) {
    let ext;
    ext = load({ folders: [sandbox().satellite], hold: true, onForm: () => ext.start('manager.updateAll') });
    await ext.start(id);
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.deepEqual(ext.log.tasks.map(task => task.execution.args[1]), ['manager:update-all'], id);
    assert.match(ext.log.warnings[0], /já está em execução/);
    ext.pending.shift()();
    await Promise.all(ext.log.results);
  }
});

test('a conferência dos dados aparece mesmo se o pedido disser que já foi confirmado', async () => {
  const ext = load({ folders: [sandbox().satellite], answer: () => undefined });
  const { CommandRunner } = require(path.join(OUT, 'providers', 'commandRunner.js'));
  const result = await new CommandRunner().run({
    command: 'x', cwd: '.', label: 'x', impact: 'mutating', confirmationSatisfied: true, review: () => ({ summary: 'efeito', fields: [] })
  });
  assert.deepEqual([result.started, ext.log.forms.length, ext.log.tasks.length], [false, 1, 0]);
});

/** Arquivos que o release confere antes de liberar a execução. */
function releaseFiles(root) {
  for (const [name, content] of Object.entries({
    c2f: '', 'gestor/config.php': "<?php $_GESTOR['versao'] = '1.0.0';\n", 'gestor-instalador/index.php': "<?php $_GESTOR_INSTALADOR['versao'] = '1.0.0';\n",
    'README.md': 'v1.0.0 instalador-v1.0.0\n', 'README-PT-BR.md': 'v1.0.0 instalador-v1.0.0\n', 'CHANGELOG.md': '[1.0.0]\n',
    '.github/workflows/release-gestor.yml': 'name: x\non:\n  push:\n', '.github/workflows/release-instalador.yml': 'name: x\non:\n  push:\n'
  })) write(path.join(root, name), content);
}

const CHOQUE = { id: 'a1', caminho: 'x.php', motivo: 'm', acoes: ['manter'] };

/** Respostas fixas de git, gh e do CLI de choques. Nenhum deles é executado. */
function answers(file, args) {
  const text = args.join(' ');
  if (/php/.test(file)) return JSON.stringify({ ok: true, projeto: ID, choques: [CHOQUE], choque: CHOQUE, arquivos: {} });
  if (text.startsWith('repo view')) return JSON.stringify({ viewerPermission: 'ADMIN', url: 'https://github.com/acme/x' });
  if (text.startsWith('run list')) return '[]';
  if (text.includes('symbolic-ref')) return 'main\n';
  if (text.includes('remote get-url')) return 'https://github.com/acme/x.git\n';
  return '';
}

const RELEASE = ['release.verifyPermission', 'release.manager', 'release.installer', 'release.executeManager', 'release.executeInstaller', 'release.openActions'];
const drafts = coreRoot => Object.fromEntries(['manager', 'installer'].map(product => [`conn2flow.release.draft.${product}`, {
  product, increment: 'patch', tagMessage: 'tag', commitMessage: 'commit', mode: 'manual', documentationFingerprint: '', coreRoot
}]));

test('release e choques: dois Cores possíveis são recusados antes de qualquer consulta, em português e inglês', async () => {
  const box = sandbox();
  releaseFiles(box.core);
  const other = extraCore(box.base, 'outro');
  releaseFiles(other);
  const neighbour = path.join(box.base, 'outro', 'projeto');
  fs.mkdirSync(neighbour);
  for (const [language, message] of [['pt-br', /há mais de um Core/], ['en-US', /more than one Conn2Flow Core/]]) {
    for (const folders of [[box.satellite, neighbour], [box.core, other]]) {
      for (const id of [...RELEASE, 'projects.listConflicts']) {
        const ext = load({ folders, language, respond: answers, state: drafts(box.core), confirm: (_message, items) => items.at(-1) });
        await ext.run(id);
        assertNothingStarted(ext.log, id);
        assert.deepEqual([ext.log.forms, ext.log.picks, ext.log.opened, ext.log.warnings, ext.log.errors.length], [[], [], [], [], 1], id);
        assert.match(ext.log.errors[0], message, id);
        for (const root of [box.core, other]) assert.ok(ext.log.errors[0].includes(root), id);
      }
    }
  }
});

test('release: só o Core aberto é consultado e executado, com um vizinho no primeiro workspace', async () => {
  const box = sandbox();
  releaseFiles(box.core);
  releaseFiles(extraCore(box.base, 'outro'));
  const neighbour = path.join(box.base, 'outro', 'projeto');
  fs.mkdirSync(neighbour);
  for (const id of RELEASE) {
    const ext = load({ folders: [neighbour, box.core], respond: answers, state: drafts(box.core), confirm: (_message, items) => items.at(-1) });
    await ext.run(id);
    assert.ok(ext.log.calls.length > 0, id);
    for (const call of ext.log.calls) assert.equal(call.file === 'git' ? call.args[3] : call.cwd, box.core, `${id} ${call.args.join(' ')}`);
    const executes = id.startsWith('release.execute');
    assert.equal(ext.log.tasks.length, executes ? 1 : 0, id);
    if (!executes) continue;
    assert.equal(ext.log.tasks[0].execution.options.cwd, box.core);
    assert.ok(ext.log.warnings[0].endsWith(`Core: ${box.core}`), 'a confirmação mostra o Core');
  }
});

test('release: rascunho preparado em outro Core não é executado', async () => {
  const box = sandbox();
  releaseFiles(box.core);
  for (const coreRoot of [path.join(box.base, 'outro', 'conn2flow'), undefined]) {
    const ext = load({ folders: [box.core], respond: answers, state: drafts(coreRoot) });
    await ext.run('release.executeManager');
    assertNothingStarted(ext.log);
    assert.match(ext.log.warnings[0], /rascunho de preparação do release está ausente/);
  }
});

test('release: o rascunho salvo, ao abrir e ao enviar o formulário, guarda o Core e só vale nele', async () => {
  const box = sandbox();
  releaseFiles(box.core);
  const other = extraCore(box.base, 'outro');
  releaseFiles(other);
  const form = { releaseType: 'patch', tagMessage: 'tag', commitMessage: 'commit', releaseNotes: 'notas', mode: 'manual' };
  for (const [label, answer] of [['cancelado', undefined], ['enviado', form]]) {
    const state = drafts(other);
    const prepared = load({ folders: [box.core], respond: answers, state, answer: () => answer });
    await prepared.run('release.manager');
    assert.equal(state['conn2flow.release.draft.manager'].coreRoot, box.core, label);
    const confirm = (_message, items) => items.at(-1);
    const elsewhere = load({ folders: [other], respond: answers, state, confirm });
    await elsewhere.run('release.executeManager');
    assertNothingStarted(elsewhere.log, label);
    const here = load({ folders: [box.core], respond: answers, state, confirm });
    await here.run('release.executeManager');
    assert.deepEqual(here.log.tasks.map(task => task.execution.options.cwd), [box.core], label);
  }
});

test('release: o link do GitHub Actions é o do Core aberto, mesmo após consultar outro', async () => {
  const box = sandbox();
  const other = extraCore(box.base, 'outro');
  const respond = (file, args) => (args.includes(other) && args.includes('get-url') ? 'https://github.com/acme/outro.git\n' : answers(file, args));
  const ext = load({ folders: [box.core], respond });
  await ext.run('release.verifyPermission');
  await ext.run('release.openActions');
  ext.fake.workspace.workspaceFolders = [{ name: 'outro', uri: { fsPath: other } }];
  await ext.run('release.openActions');
  assert.deepEqual(ext.log.opened, ['https://github.com/acme/x/actions', 'https://github.com/acme/outro/actions']);
});

test('choques: o CLI é o PHP direto do Core aberto, do começo ao fim', async () => {
  const box = sandbox();
  extraCore(box.base, 'outro');
  const neighbour = path.join(box.base, 'outro', 'projeto');
  fs.mkdirSync(neighbour);
  const ext = load({ folders: [neighbour, box.core], respond: answers });
  // O primeiro item de cada lista: projeto, choque e ação.
  ext.fake.window.showQuickPick = async items => items[0];
  await ext.run('projects.listConflicts');
  assert.deepEqual(ext.log.errors, []);
  assert.deepEqual(ext.log.calls.map(call => [call.file, call.args[0], call.args[1], call.cwd]), ['update:conflicts', 'update:conflicts', 'update:resolve']
    .map(command => [box.php, path.join(box.core, 'cli', 'c2f.php'), command, box.core]));
});

test('choques: lista de projetos de outro Core, PHP ausente e CLI ausente são recusados antes de tudo', async () => {
  const a = sandbox();
  const b = sandbox();
  for (const [folders, message] of [
    [() => [a.satellite, b.core], /não pertence ao Core/],
    [() => [sandbox({ php: false }).satellite], /PHP não encontrado/],
    [() => [sandbox({ cli: false }).satellite], /cli\/c2f\.php não foi encontrado/]
  ]) {
    const ext = load({ folders: folders(), respond: answers });
    await ext.run('projects.listConflicts');
    assertNothingStarted(ext.log);
    assert.deepEqual([ext.log.picks, ext.log.errors.length], [[], 1]);
    assert.match(ext.log.errors[0], message);
  }
});

test('o rótulo de validação não promete quantidade, e o ID continua ligado a ai:sync', async () => {
  for (const language of ['', '.pt-br']) {
    const titles = require(`../package.nls${language}.json`);
    assert.match(titles['command.conn2flow.ai.validateSkills'], /Valid(ate|ar) Skills/);
    for (const [key, title] of Object.entries(titles)) assert.doesNotMatch(title, /\d+\s+skills/i, key);
  }
  const { en, ptBR } = require(path.join(OUT, 'localizationCatalog.js'));
  for (const catalog of [en, ptBR]) for (const [key, text] of Object.entries(catalog)) assert.doesNotMatch(text, /\d+\s+skills/i, key);
  const ext = load({ folders: [sandbox().satellite] });
  await ext.run('ai.validateSkills');
  assert.deepEqual(ext.log.tasks[0].execution.args.slice(1), ['ai:sync']);
});
