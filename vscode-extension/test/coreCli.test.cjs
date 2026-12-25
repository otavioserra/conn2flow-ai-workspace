const guard = require('./support/processGuard.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
const { spawn } = require('node:child_process');
const { accepted, ticketOf } = require('./support/singleUse.cjs');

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
  'site_a.local': { name: 'Site A', path: 'C:/projetos/x/gestor/', path_tests: 'C:/espelhos/x/', url: 'https://site.invalid/' },
  [LOCAL_VM]: { name: 'VM local', path: 'x', url: 'https://vm.invalid/', ...SERVER, local: true },
  'vm-remota': { name: 'VM remota', path: 'x', url: 'https://remota.invalid/', ...SERVER, ssh_port: 2222, local: false }
};
const ID = 'site_a.local';
const PROGRESS = label => `Executando ${label}`;

const REMOTE_FLAG = '--confirmar-remoto';

/**
 * Os 15 pontos. `input`: de onde vem o projeto. `label`: chave do catálogo; ausente = padrão.
 * `confirmed`: o que só entra depois do aceite. O projeto ID não tem `local: true`: é remoto.
 */
const POINTS = [
  { id: 'sdd.runGardening', argv: ['ai:prune-memories'], impact: 'mutating' },
  { id: 'manager.updateAll', argv: ['manager:update-all'], confirmed: ['--build-only'], label: 'core.updateAll', impact: 'mutating', target: 'Core', exclusive: true, progress: true, review: true },
  { id: 'manager.syncResources', argv: ['resources:sync'], label: 'core.syncResources', impact: 'mutating', target: 'Core', exclusive: true, progress: true },
  { id: 'manager.cssRebuild', input: 'target', argv: ['css:rebuild', `--project=${ID}`], confirmed: [REMOTE_FLAG], label: 'core.cssRebuild', impact: 'mutating', target: ID, exclusive: true, progress: true, review: true },
  { id: 'manager.cssAudit', input: 'target', argv: ['css:audit', `--project=${ID}`], label: 'core.cssAudit', impact: 'read-only', target: ID },
  { id: 'projects.deployTarget', input: 'target', argv: ['project:deploy', ID], confirmed: [REMOTE_FLAG], label: 'projects.deploy', impact: 'remote', target: ID, exclusive: true, progress: true },
  { id: 'projects.syncCoreTarget', input: 'target', argv: ['project:sync-core', ID], confirmed: [REMOTE_FLAG], label: 'projects.syncCore', impact: 'mutating', target: ID, exclusive: true, progress: true, review: true },
  { id: 'projects.syncFilesTarget', input: 'target', argv: ['project:sync-files', ID], confirmed: [REMOTE_FLAG], label: 'projects.syncFiles', impact: 'mutating', target: ID, exclusive: true, review: true },
  { id: 'projects.deployWithSelect', input: 'pick', argv: ['project:deploy', ID], confirmed: [REMOTE_FLAG], label: 'projects.deploy', impact: 'remote', target: ID, exclusive: true, progress: true },
  { id: 'projects.updateAllTarget', input: 'target', argv: ['project:update-all', ID], confirmed: [REMOTE_FLAG], label: 'projects.updateAll', impact: 'mutating', target: ID, exclusive: true, progress: true, review: true },
  { id: 'projects.updateAllWithSelect', input: 'pick', argv: ['project:update-all', ID], confirmed: [REMOTE_FLAG], label: 'projects.updateAll', impact: 'mutating', target: ID, exclusive: true, progress: true, review: true },
  { id: 'ai.sync', argv: ['ai:sync'], impact: 'mutating' },
  { id: 'ai.syncSkills', argv: ['ai:sync'], impact: 'mutating' },
  { id: 'ai.validateSkills', argv: ['ai:sync'], impact: 'mutating' },
  { id: 'projects.deployOther', input: 'pick', argv: ['project:deploy', ID], confirmed: [REMOTE_FLAG], label: 'projects.deploy', impact: 'remote', target: ID, exclusive: true, progress: true }
];

function write(file, content = '') {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, { mode: 0o755 });
}

/** Core falso ao lado de um satélite aberto, com espaços e acento no caminho. */
function sandbox({ target = ID, projects = PROJECTS, cli = true, php = true, git = true, powershell = true } = {}) {
  const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'painel água ')));
  sandboxes.push(base);
  const core = path.join(base, 'conn2flow');
  const satellite = path.join(base, 'satélite');
  fs.mkdirSync(satellite, { recursive: true });
  write(path.join(core, 'dev-environment', 'data', 'environment.json'), JSON.stringify({ devEnvironment: { projectTarget: target }, devProjects: projects }));
  if (cli) write(path.join(core, 'cli', 'c2f.php'));
  const tools = path.join(base, 'Program Files');
  if (php) write(path.join(tools, 'php', `php${EXE}`));
  if (powershell) write(path.join(tools, 'php', `powershell${EXE}`));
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

function load({ folders, terminal = {}, exitCode = 0, acknowledged = true, pick = ID, typed, trusted = true, hold = false, language = 'pt-br', noProcessEnd = false, launch, onForm, answer = () => (acknowledged ? { acknowledged: true } : undefined), respond, state = {}, panel, confirm }) {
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
      getConfiguration: section => ({ get: (key, fallback) => (section === 'terminal.integrated.defaultProfile' && terminal.profile ? terminal.profile : section === 'terminal.integrated' && /^automationProfile\./.test(key) ? terminal.automation : fallback), update: async () => {} }),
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
        log.tasks.push(accepted(task));
        const finish = (code = exitCode) => {
          if (!noProcessEnd) ended.forEach(listener => listener({ execution: { task }, exitCode: code }));
          closed.forEach(listener => listener({ execution: { task } }));
        };
        if (launch) void launch(task.execution).then(({ code }) => finish(code));
        else if (hold) pending.push(finish); else setImmediate(finish);
      }
    },
    commands: { registerCommand: (id, run) => { commands.set(id, run); return disposable; }, executeCommand: async () => undefined },
    env: { language, shell: terminal.shell ?? '', clipboard: { writeText: async () => {} }, openExternal: async uri => { log.opened.push(uri); } },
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
    log, pending, fake, context,
    text: (key, values) => from('localizationManager').LocalizationManager.t(key, values),
    async start(id, ...args) {
      await commands.get(`conn2flow.${id}`)(...args);
      await new Promise(resolve => setImmediate(resolve));
    },
    async run(id, ...args) {
      await this.start(id, ...args);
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
      assert.deepEqual(execution.args, [path.join(box.core, 'cli', 'c2f.php'), ...point.argv, ...(point.confirmed ?? [])]);
      assert.equal(execution.options.cwd, box.core);
      const label = point.label ? ext.text(point.label, { target: ID }) : 'Conn2Flow';
      assert.equal(taskName, label);
      assert.deepEqual(flags(log.requests[0]), {
        impact: point.impact, target: point.target, exclusive: !!point.exclusive, confirmationSatisfied: false, progress: !!point.progress
      });
      assert.deepEqual(log.progress.map(item => item.title), point.progress ? [PROGRESS(label)] : []);
      assert.equal(log.forms.length, point.impact === 'remote' || point.review ? 1 : 0);
      // A saída continua em um painel de terminal próprio, visível e com foco, onde Ctrl+C funciona.
      assert.deepEqual([presentationOptions.reveal, presentationOptions.panel, presentationOptions.focus, presentationOptions.echo], [1, 2, true, !point.confirmed]);
      // Só o que passou por conferência é de uso único, e o bilhete some com o fim da tarefa.
      assert.equal(!!log.tasks[0].ticket, !!point.confirmed);
      if (point.confirmed) assert.equal(fs.existsSync(path.dirname(ticketOf(log.tasks[0].launched))), false);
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
    assert.deepEqual(form.fields.slice(0, 2).map(field => field.value), [ID, `php cli/c2f.php project:deploy ${ID} --confirmar-remoto`]);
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
  assert.deepEqual(ext.log.tasks[0].execution.args.slice(1), ['project:deploy', ID, REMOTE_FLAG]);
});

test('--confirmar-remoto acompanha todo destino remoto e, em VM local, só project:update-all', async () => {
  for (const project of [LOCAL_VM, 'vm-remota', ID]) {
    for (const point of POINTS.filter(item => item.input)) {
      const ext = load({ folders: [sandbox({ target: project }).satellite], pick: project });
      await ext.run(point.id);
      const argv = point.argv.map(value => value.replace(ID, project));
      const flag = project === LOCAL_VM ? point.argv[0] === 'project:update-all' : !!point.confirmed;
      const expected = flag ? [...argv, REMOTE_FLAG] : argv;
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
  const project = { [LOCAL_VM]: { path: 'x', url: 'https://x.invalid', ...SERVER, local: true } };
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
  assert.deepEqual(same.log.tasks[0].execution.args.slice(1), ['project:update-all', LOCAL_VM, REMOTE_FLAG]);
});

test('environment.json de um satélite não decide o projeto, e sem nenhum o destino é desconhecido', async () => {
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
  assertNothingStarted(absent.log);
  assert.deepEqual([absent.log.forms, absent.log.errors], [[], [absent.text('command.reviewUnavailable', { target: LOCAL_VM })]]);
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

const SYNC = 'projects.syncFilesTarget';
const values = form => Object.fromEntries(form.fields.map(field => [field.id, field.value]));

test('project:sync-files: a confirmação mostra origem, destino e efeito reais, em português e inglês', async () => {
  const cases = [
    [ID, 'C:/espelhos/x', { 'pt-br': 'Local: pasta neste computador', 'en-US': 'Local: folder on this computer' }, () => 'C:/projetos/x/gestor'],
    [LOCAL_VM, 'admin@servidor.invalid:/home/x/gestor (SSH 22)', { 'pt-br': 'SSH: servidor marcado como local no environment.json', 'en-US': 'SSH: server marked as local in environment.json' }, core => path.join(core, 'x')],
    ['vm-remota', 'admin@servidor.invalid:/home/x/gestor (SSH 2222)', { 'pt-br': 'SSH REMOTO: servidor NÃO marcado como local', 'en-US': 'REMOTE SSH: server NOT marked as local' }, core => path.join(core, 'x')]
  ];
  for (const [project, destination, kinds, source] of cases) {
    for (const [language, kind] of Object.entries(kinds)) {
      const box = sandbox({ target: project });
      const ext = load({ folders: [box.satellite], language });
      await ext.run(SYNC);
      assert.equal(ext.log.tasks.length, 1);
      const [form] = ext.log.forms;
      assert.deepEqual(values(form), {
        target: project, command: `php cli/c2f.php project:sync-files ${project}${project === LOCAL_VM ? '' : ' --confirmar-remoto'}`,
        destination, destinationKind: kind, url: PROJECTS[project].url, source: source(box.core), acknowledged: undefined
      });
      assert.equal(form.fields.at(-1).required, true);
      for (const part of language === 'en-US' ? [/overwrites/, /Removes/, /gestor-distribuido/] : [/sobrescreve/, /Remove/, /gestor-distribuido/]) assert.match(form.impactSummary, part);
    }
  }
});

for (const { id: SYNC } of POINTS.filter(point => point.review)) test(`${SYNC}: cancelar, fechar ou não marcar a caixa não despacha nada`, async () => {
  for (const answer of [undefined, { acknowledged: false }, {}, { acknowledged: 'true' }]) {
    const cancelled = load({ folders: [sandbox().satellite], answer: () => answer });
    assert.deepEqual(await cancelled.run(SYNC), [{ started: false, succeeded: false }]);
    assertNothingStarted(cancelled.log);
    assert.equal(cancelled.log.forms.length, 1);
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
        if (SYNC !== 'manager.updateAll') assert.match(log.html.html, /C:\/espelhos\/x/, 'o destino aparece na tela');
        act({ close, send: message => receive(message), submit: extra => ({ type: 'submit', action: 'submit', values: { target: 'x', command: 'x', destination: 'x', destinationKind: 'x', source: 'x', coreSource: 'x', maintenance: 'x', assets: 'x', url: 'x', ...extra } }) });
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
  assert.deepEqual(planSyncFiles(data, 'p', 'docker'), { source: 'x', destination: 'alvo', ssh: false, local: false });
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

  for (const id of [SYNC, 'projects.deployTarget', 'projects.updateAllTarget', 'projects.updateAllWithSelect', 'projects.syncCoreTarget', 'manager.updateAll', 'manager.cssRebuild']) {
    let ext;
    ext = load({ folders: [sandbox().satellite], hold: true, onForm: () => ext.start('manager.syncResources') });
    await ext.start(id);
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.deepEqual(ext.log.tasks.map(task => task.execution.args[1]), ['resources:sync'], id);
    assert.match(ext.log.warnings[0], /já está em execução/);
    ext.pending.shift()();
    await Promise.all(ext.log.results);
  }
});

const GATED = ['manager.cssRebuild', 'projects.syncFilesTarget', 'projects.syncCoreTarget', 'projects.updateAllTarget', 'projects.updateAllWithSelect'];
const REMOTE = {
  'pt-br': /^ATENÇÃO: ALVO REMOTO\..*não está marcado com "local": true.*envia --confirmar-remoto só nesta execução/,
  'en-US': /^WARNING: REMOTE TARGET\..*not marked with "local": true.*sends --confirmar-remoto in this run only/
};

test('project:update-all e project:sync-core: a confirmação mostra origem, destino, transporte e manutenção', async () => {
  for (const [language, words] of [
    ['pt-br', { kind: 'Local: pasta neste computador', on: 'Ligado no destino até o fim do comando', assets: 'Nenhuma: PUBLIC_PATH não está definido em gestor/.env, e a etapa é pulada', effect: /^MODO MANUTENÇÃO: .*30 minutos/, core: /apagados.*Não liga o modo manutenção/ }],
    ['en-US', { kind: 'Local: folder on this computer', on: 'Turned on at the destination until the command ends', assets: 'None: PUBLIC_PATH is not set in gestor/.env, so this step is skipped', effect: /^MAINTENANCE MODE: .*30 minutes/, core: /deleted.*Does not turn on maintenance mode/ }]
  ]) {
    for (const id of ['projects.updateAllTarget', 'projects.updateAllWithSelect', 'projects.syncCoreTarget']) {
      const box = sandbox();
      const ext = load({ folders: [box.satellite], language });
      await ext.run(id);
      const [form] = ext.log.forms;
      const common = { target: ID, destination: 'C:/espelhos/x', destinationKind: words.kind, url: 'https://site.invalid/', acknowledged: undefined };
      const core = path.join(box.core, 'gestor');
      assert.deepEqual(values(form), id === 'projects.syncCoreTarget'
        ? { ...common, command: `php cli/c2f.php project:sync-core ${ID} --confirmar-remoto`, source: core }
        : { ...common, command: `php cli/c2f.php project:update-all ${ID} --confirmar-remoto`, source: 'C:/projetos/x/gestor', coreSource: core, maintenance: words.on, assets: words.assets }, id);
      assert.match(form.impactSummary, id === 'projects.syncCoreTarget' ? words.core : words.effect);
      assert.match(form.alert, REMOTE[language]);
      for (const part of [`"${ID}"`, 'C:/espelhos/x']) assert.ok(form.alert.includes(part), part);
      assert.deepEqual([form.fields.at(-1).type, form.fields.at(-1).required, form.fields.at(-1).value], ['checkbox', true, undefined]);
    }
  }
});

test('alvo remoto é todo projeto sem `local: true` booleano, e o aviso aparece em texto antes do formulário', async () => {
  const server = { path: 'x', ...SERVER };
  const cases = [
    [{ ...server, local: true }, false], [{ ...server, local: false }, true], [server, true], [{ ...server, local: 'true' }, true],
    [{ ...server, local: 1 }, true], [{ ...server, local: null }, true], [{ path: 'x', path_tests: 'y', local: false }, true],
    [{ path: 'x', path_tests: 'y' }, true], [{ path: 'x', path_tests: 'y', local: true }, false]
  ];
  for (const [project, remote] of cases) {
    for (const id of GATED) {
      for (const language of remote ? ['pt-br', 'en-US'] : ['pt-br']) {
        const ext = load({ folders: [sandbox({ projects: { [ID]: project } }).satellite], language });
        await ext.run(id);
        const [form] = ext.log.forms;
        const label = `${id} ${JSON.stringify(project.local)}`;
        if (remote) {
          assert.match(form.alert, REMOTE[language], label);
          assert.ok(form.alert.includes(`"${ID}"`), label);
          if (project.ssh_host) assert.ok(form.alert.includes('admin@servidor.invalid:/home/x/gestor (SSH 22)'), label);
          if (project.ssh_host && id !== 'manager.cssRebuild') assert.match(values(form).destinationKind, /^(SSH REMOTO|REMOTE SSH): /, label);
        } else {
          assert.equal(form.alert, undefined, label);
          assert.doesNotMatch(values(form).destinationKind ?? '', /REMOTO/, label);
        }
        const { args } = ext.log.tasks[0].execution;
        const flag = remote || (id.includes('updateAll') && !!project.ssh_host);
        assert.deepEqual(args.filter(arg => arg.includes('confirmar')), flag ? [REMOTE_FLAG] : [], label);
        assert.equal(values(form).command, `php cli/c2f.php ${args.slice(1).join(' ')}`, 'o comando mostrado é o executado');
      }
    }
  }
  let html;
  const panel = () => ({
    webview: { set html(value) { html = value; }, onDidReceiveMessage: () => ({ dispose() {} }), postMessage: async () => {} },
    onDidDispose: listener => setImmediate(listener), dispose() {}
  });
  const ext = load({ folders: [sandbox({ projects: { [ID]: { ...server, ssh_target_path: '/srv/<b>x' } } }).satellite], panel });
  await ext.run('projects.updateAllTarget');
  assertNothingStarted(ext.log);
  const alert = html.indexOf('<div class="alert" role="alert">ATENÇÃO: ALVO REMOTO.');
  assert.ok(alert > 0 && alert < html.indexOf('<form'));
  assert.ok(!html.includes('<b>x'), 'o destino é escapado');
});

test('project:update-all e project:sync-core: destino desconhecido ou alterado durante a confirmação não inicia', async () => {
  for (const id of ['projects.updateAllTarget', 'projects.updateAllWithSelect', 'projects.syncCoreTarget']) {
    for (const project of [{ path: 'x' }, { ...PROJECTS['vm-remota'], ssh_host: '' }, { ...PROJECTS['vm-remota'], deploy_mode: 'ftp' }]) {
      const ext = load({ folders: [sandbox({ projects: { [ID]: project } }).satellite] });
      await ext.run(id);
      assertNothingStarted(ext.log, id);
      assert.deepEqual([ext.log.forms, ext.log.errors], [[], [ext.text('command.reviewUnavailable', { target: ID })]], id);
    }
    // O mesmo servidor deixa de ser local enquanto o formulário está aberto.
    const box = sandbox({ projects: { [ID]: { path: 'x', ...SERVER, local: true } } });
    const file = path.join(box.core, 'dev-environment', 'data', 'environment.json');
    for (const next of [JSON.stringify({ devEnvironment: { projectTarget: ID }, devProjects: { [ID]: { path: 'x', ...SERVER } } }), '{']) {
      const before = fs.readFileSync(file, 'utf8');
      const ext = load({ folders: [box.satellite], onForm: () => write(file, next) });
      await ext.run(id);
      assertNothingStarted(ext.log, id);
      assert.deepEqual(ext.log.errors, [ext.text('command.reviewChanged', { target: ID })], id);
      write(file, before);
    }
  }
  // Sem a pasta do projeto, só `project:sync-core` tem o que fazer.
  for (const [id, tasks] of [['projects.syncCoreTarget', 1], ['projects.updateAllTarget', 0]]) {
    const ext = load({ folders: [sandbox({ projects: { [ID]: { path_tests: 'y' } } }).satellite] });
    await ext.run(id);
    assert.equal(ext.log.tasks.length, tasks, id);
  }
});

test('project:update-all: pastas diferentes em target e path_tests aparecem as duas', async () => {
  const project = { path: 'C:/a', target: 'C:/b/', path_tests: 'C:/c/' };
  for (const [id, destination] of [['projects.updateAllTarget', 'C:/b · C:/c'], ['projects.syncCoreTarget', 'C:/b']]) {
    const ext = load({ folders: [sandbox({ projects: { [ID]: project } }).satellite] });
    await ext.run(id);
    assert.equal(values(ext.log.forms[0]).destination, destination);
  }
});

test('distribuir skills: a lista só vale completa, sem comentários e sem entrada desconhecida', () => {
  load({ folders: [sandbox().satellite] });
  const { parseDistributionTargets: parse } = require(path.join(OUT, 'providers', 'skillDistribution.js'));
  const item = name => `(Join-Path $RepositoriesRoot '${name}')`;
  const script = (...lines) => ['<# $Targets = @( #>', '$Targets = @(', ...lines, ')', 'foreach ($t in $Targets) { }'].join('\r\n');
  assert.deepEqual(parse(script(`${item('a')},`, `# ${item('morto')},`, `${item('b')} # ${item('nota')}`, `<# ${item('bloco')} #>`)), ['a', 'b']);
  assert.deepEqual(parse(script(`${item('a')}, ${item('b')}`)), ['a', 'b']);
  for (const odd of ['(Join-Path $RepositoriesRoot "b")', "'C:/b'", '$outro', "(Join-Path $OutraRaiz 'b')", "(Join-Path $RepositoriesRoot 'b' 'c')"]) {
    assert.equal(parse(script(`${item('a')},`, odd)), undefined, odd);
  }
  assert.equal(parse(script()), undefined);
  assert.equal(parse(`${script(item('a'))}\n$Targets += 'C:/b'`), undefined);
  assert.equal(parse(item('a')), undefined);
});

test('o ID digitado não é oferecido para projeto fora do environment.json', async () => {
  for (const [language, detail] of [['pt-br', /precisa estar no environment\.json/], ['en-US', /must be in the environment\.json/]]) {
    const ext = load({ folders: [sandbox().satellite], language, typed: 'fora' });
    await ext.run('projects.updateAllWithSelect');
    assert.match(ext.log.picks[0].at(-1).detail, detail);
    assertNothingStarted(ext.log);
    assert.deepEqual(ext.log.errors, [ext.text('command.reviewUnavailable', { target: 'fora' })]);
  }
});

test('nenhum ponto consegue dispensar ou trocar a conferência dos comandos que gravam em um ambiente', () => {
  load({ folders: [sandbox().satellite] });
  const { coreCliRequest } = require(path.join(OUT, 'providers', 'coreCli.js'));
  for (const command of ['project:sync-files', 'project:sync-core', 'project:update-all', 'project:deploy', 'css:rebuild']) {
    assert.ok(coreCliRequest({ command, project: ID }).review(), command);
    assert.equal(coreCliRequest({ command }).review(), undefined, `${command} sem projeto é recusado`);
  }
  // Antes do aceite, o pedido não tem a flag nem o alvo do Core.
  for (const command of ['project:deploy', 'project:update-all', 'manager:update-all']) {
    const request = coreCliRequest({ command, project: ID });
    assert.doesNotMatch(JSON.stringify([request.command, request.process.args]), /--/, command);
  }
  assert.ok(coreCliRequest({ command: 'manager:update-all' }).review());
  for (const command of ['resources:sync', 'css:audit', 'ai:sync', 'constructor']) assert.equal(coreCliRequest({ command }).review, undefined, command);
});

test('manager:update-all: os destinos seguem a ordem do Core, sem consultar o Docker', () => {
  const { planCoreUpdate } = require(path.join(OUT, 'projectEnvironmentPolicy.js'));
  const plan = (projectTarget, project, core = {}, transport) => planCoreUpdate({ devEnvironment: { projectTarget, ...core }, devProjects: { p: project } }, transport)
    ?.map(step => [step.id, step.transport, step.destination, step.local]);
  const ssh = { path: 'x', ...SERVER, local: true };
  const { deploy_mode: _mode, ...inferred } = ssh;
  const where = 'admin@servidor.invalid:/home/x/gestor (SSH 22)';
  assert.deepEqual(plan('p', ssh, { dockerPath: 'a' }), [['p', 'ssh', where, true]]);
  assert.deepEqual(plan('p', inferred), [['p', 'ssh', where, true]]);
  for (const local of ['true', 1, false, undefined, 'false', 0]) {
    assert.deepEqual(plan('p', { ...ssh, local }), [], 'projeto padrão que não é local nunca é usado');
    assert.deepEqual(plan('p', { ...ssh, local }, { dockerPath: 'c' }), [['__core__', 'docker', 'conn2flow-app:c', true]]);
  }
  const api = { url: 'https://site.invalid/', api: { access_token: 'segredo' } };
  assert.deepEqual(plan('p', { path: 'x', local: true, dockerPath: 'd', ...api }), [['p', 'docker', 'conn2flow-app:d', true], ['p', 'api', 'https://site.invalid/', true]]);
  assert.deepEqual(plan('p', { path: 'x', local: true, dockerPath: 'd' }, SERVER), [['p', 'docker', 'conn2flow-app:d', true]], 'um alvo só, sem passar ao seguinte');
  assert.deepEqual(plan('p', {}, SERVER), [['__core__', 'ssh', where, false]]);
  for (const local of [false, 'true', 'false', 1, 0, null]) {
    for (const core of [SERVER, { dockerPath: 'c' }, api, { dockerPath: 'c', ...api }]) {
      assert.deepEqual(plan('p', {}, { ...core, local }), [], `devEnvironment com local ${JSON.stringify(local)} não é usado`);
    }
  }
  assert.deepEqual(plan('p', {}, { ...SERVER, local: true }), [['__core__', 'ssh', where, true]]);
  assert.deepEqual(plan('p', {}, { dockerPath: 'c', ...api }), [['__core__', 'docker', 'conn2flow-app:c', true], ['__core__', 'api', 'https://site.invalid/', false]]);
  assert.deepEqual(plan('p', { local: true, dockerPath: 'd' }), [], 'sem pasta o Core não resolve o projeto');
  assert.deepEqual(plan('constructor', ssh), []);
  assert.deepEqual(plan('p', { ...ssh, ssh_host: '' }, { dockerPath: 'c' }), [['__core__', 'docker', 'conn2flow-app:c', true]]);
  assert.equal(plan('p', { ...ssh, ssh_target_path: '/' }), undefined, 'destino SSH inválido é recusado');
  assert.deepEqual(plan('p', { path: 'x', local: true, dockerPath: 'd' }, {}, 'ssh'), []);
  assert.deepEqual(planCoreUpdate(undefined), []);
});

test('manager:update-all: a confirmação mostra origem, destinos e alvo remoto, sem expor o token', async () => {
  const api = { url: 'https://site.invalid/', api: { access_token: 'segredo' } };
  for (const [project, expected, args, devEnvironment = {}] of [
    [{ path: 'x', ...SERVER, local: true }, { destination: `admin@servidor.invalid:/home/x/gestor (SSH 22) [${ID}]`, destinationKind: 'SSH: servidor marcado como local no environment.json' }, [`--target=${ID}`]],
    [PROJECTS['vm-remota'], { destination: 'admin@servidor.invalid:/home/x/gestor (SSH 22) [devEnvironment]', destinationKind: 'SSH REMOTO: servidor NÃO marcado como local' }, ['--target=__core__', REMOTE_FLAG], SERVER],
    [{ path: 'x', dockerPath: 'd', local: true, ...api }, {
      destination: `conn2flow-app:d [${ID}]`, destinationKind: 'Docker, só se o contêiner estiver ativo',
      destination1: `https://site.invalid/ [${ID}]`, destinationKind1: 'API do site (HTTP)'
    }, [`--target=${ID}`]],
    [{ path: 'x', ...SERVER, local: false }, { destination: 'Nenhum ambiente utilizável no environment.json: o comando só compila neste computador (--build-only). Ambiente com "local" diferente de true não é usado' }, ['--build-only'], { ...SERVER, local: false }]
  ]) {
    const box = sandbox({ projects: { [ID]: project } });
    write(path.join(box.core, 'dev-environment', 'data', 'environment.json'), JSON.stringify({ devEnvironment: { projectTarget: ID, ...devEnvironment }, devProjects: { [ID]: project } }));
    const ext = load({ folders: [box.satellite] });
    await ext.run('manager.updateAll');
    const [form] = ext.log.forms;
    const { assets, ...shown } = values(form);
    assert.deepEqual(shown, { target: 'Core', command: `php cli/c2f.php manager:update-all ${args.join(' ')}`, source: path.join(box.core, 'gestor'), ...expected, acknowledged: undefined });
    assert.equal(assets, expected.destination.includes('SSH') ? 'admin@servidor.invalid:/home/x/public_html/dist, só se já houver um dist/ publicado lá'
      : expected.destination.startsWith('conn2flow-app') ? 'Nenhuma: PUBLIC_PATH não está definido em gestor/.env, e a etapa é pulada' : undefined);
    assert.deepEqual(ext.log.tasks[0].execution.args.slice(1), ['manager:update-all', ...args]);
    if (args.includes(REMOTE_FLAG)) { assert.match(form.alert, REMOTE['pt-br']); assert.ok(form.alert.includes('"__core__"')); } else assert.equal(form.alert, undefined);
    assert.match(form.impactSummary, /alvo vai escrito no comando, e o Core não troca por outro.*modo manutenção/);
    assert.doesNotMatch(JSON.stringify(form), /segredo/);
  }
});

test('distribuir skills: lista os repositórios do script real e só inicia com a caixa marcada', async () => {
  const real = fs.readFileSync(path.resolve(__dirname, '../../scripts/sync-all-repos.ps1'), 'utf8');
  const build = (script = real) => {
    const box = sandbox();
    const matrix = path.join(box.base, 'conn2flow-ai-workspace');
    write(path.join(matrix, 'scripts', 'sync-all-repos.ps1'), script);
    return { ...box, matrix };
  };
  const box = build();
  const ext = load({ folders: [box.satellite], terminal: TERMINALS['Git Bash'] });
  await ext.run('ai.syncAllRepos');
  const [form] = ext.log.forms;
  const absent = name => `${path.join(box.base, name)} (não encontrado, será ignorado)`;
  const { command, ...shown } = values(form);
  assert.deepEqual(shown, { target: box.base, source: box.matrix, destination: box.core, destination1: absent('lumix'), destination2: absent('transformamp'), destination3: absent('conn2flow-site'), acknowledged: undefined });
  assert.match(command, /sync-all-repos\.ps1" -Force -Language pt-br$/);
  assert.match(form.impactSummary, /Mudanças locais nesses arquivos se perdem/);
  assert.equal(ext.log.tasks.length, 1);
  // PowerShell direto, sem shell, e de uso único.
  assert.deepEqual(ext.log.tasks[0].execution.args, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(box.matrix, 'scripts', 'sync-all-repos.ps1'), '-Force', '-Language', 'pt-br']);
  assert.equal(ext.log.tasks[0].ticket.command, command);
  const busy = load({ folders: [box.satellite], hold: true });
  await busy.start('manager.syncResources');
  await busy.start('ai.syncAllRepos');
  assert.deepEqual([busy.log.tasks.length, busy.log.forms.length, busy.log.warnings.length], [1, 0, 1]);
  busy.pending.shift()();
  await Promise.all(busy.log.results);

  for (const answer of [undefined, { acknowledged: false }]) {
    const cancelled = load({ folders: [box.satellite], answer: () => answer });
    await cancelled.run('ai.syncAllRepos');
    assertNothingStarted(cancelled.log);
    assert.equal(cancelled.log.forms.length, 1);
  }
  const changed = load({ folders: [box.satellite], onForm: () => write(path.join(box.matrix, 'scripts', 'sync-all-repos.ps1'), "Join-Path $RepositoriesRoot 'outro'") });
  await changed.run('ai.syncAllRepos');
  assertNothingStarted(changed.log);
  assert.equal(changed.log.errors.length, 1);
  for (const [language, message] of [['pt-br', /não foi encontrado/], ['en-US', /was not found/]]) {
    for (const folder of [sandbox().satellite, build('Write-Host x').satellite, build(real.replace("'lumix'", '"lumix"')).satellite]) {
      const missing = load({ folders: [folder], language });
      await missing.run('ai.syncAllRepos');
      assertNothingStarted(missing.log);
      assert.deepEqual([missing.log.forms.length, missing.log.errors.length], [0, 1]);
      assert.match(missing.log.errors[0], message);
    }
  }
});

/** Formulário real. `act` recebe o painel falso que o operador controla. */
function realPanel(act) {
  return log => {
    let receive;
    let disposed;
    const webview = { html: '', onDidReceiveMessage: listener => { receive = listener; return { dispose() {} }; }, postMessage: async message => { log.warnings.push(message.type); } };
    setImmediate(() => {
      const names = [...webview.html.matchAll(/ name="([^"]+)"/g)].map(match => match[1]);
      const submit = extra => ({ type: 'submit', action: 'submit', values: { ...Object.fromEntries(names.map(name => [name, 'x'])), ...extra } });
      act({ html: webview.html, send: message => receive(message), submit, close: () => disposed?.() });
    });
    return { webview, onDidDispose: listener => { disposed = listener; }, dispose: () => disposed?.() };
  };
}

const CONFIRMED = [...POINTS.filter(point => point.review || point.impact === 'remote').map(point => point.id)];

test('formulário: só a caixa marcada de verdade confirma, e envio malformado não gera exceção nem despacho', async () => {
  for (const id of CONFIRMED) {
    for (const acknowledged of ['false', 'true', 'on', [], {}, 1, null, undefined, false]) {
      const ext = load({ folders: [sandbox().satellite], panel: realPanel(({ send, submit, close }) => { send(submit({ acknowledged })); close(); }) });
      assert.deepEqual(await ext.run(id), [{ started: false, succeeded: false }], `${id} ${JSON.stringify(acknowledged)}`);
      assertNothingStarted(ext.log, id);
      assert.deepEqual(ext.log.warnings, ['validation-error']);
    }
  }
  for (const message of [{ type: 'submit', values: null }, { type: 'submit' }, { type: 'submit', values: 'x' }, null, 'submit']) {
    const ext = load({ folders: [sandbox().satellite], panel: realPanel(({ send, close }) => { assert.doesNotThrow(() => send(message)); close(); }) });
    assert.deepEqual(await ext.run('projects.updateAllTarget'), [{ started: false, succeeded: false }]);
    assertNothingStarted(ext.log);
  }
});

test('formulário: envio duplo despacha uma vez só', async () => {
  for (const id of CONFIRMED) {
    const ext = load({ folders: [sandbox().satellite], panel: realPanel(({ send, submit }) => { send(submit({ acknowledged: true })); send(submit({ acknowledged: true })); }) });
    await ext.run(id);
    assert.equal(ext.log.tasks.length, 1, id);
  }
});

test('dois cliques seguidos e as duas confirmações: só um comando começa', async () => {
  for (const id of CONFIRMED) {
    const answers = [];
    const ext = load({ folders: [sandbox().satellite], hold: true, answer: () => new Promise(resolve => answers.push(resolve)) });
    await Promise.all([ext.start(id), ext.start(id)]);
    assert.equal(ext.log.tasks.length, 0, id);
    for (const resolve of answers) resolve({ acknowledged: true });
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.deepEqual([answers.length, ext.log.tasks.length, ext.log.warnings.length], [2, 1, 1], id);
    ext.pending.shift()();
    await Promise.all(ext.log.results);
  }
});

test('outro comando em execução: nem a confirmação abre', async () => {
  for (const id of CONFIRMED) {
    const ext = load({ folders: [sandbox().satellite], hold: true });
    await ext.start('manager.syncResources');
    await ext.start(id);
    assert.deepEqual([ext.log.tasks.length, ext.log.forms.length, ext.log.warnings.length], [1, 0, 1], id);
    ext.pending.shift()();
    await Promise.all(ext.log.results);
  }
});

test('host trocado, local que vira false e projeto removido com a aba aberta não iniciam nada', async () => {
  const project = { path: 'x', url: 'https://site.invalid/', ...SERVER, local: true };
  const environment = devProjects => JSON.stringify({ devEnvironment: { projectTarget: ID }, devProjects });
  const changes = {
    'host trocado': environment({ [ID]: { ...project, ssh_host: 'outro.invalid', url: 'https://outro.invalid/' } }),
    'local vira false': environment({ [ID]: { ...project, local: false } }),
    'projeto removido': environment({})
  };
  for (const id of CONFIRMED) {
    for (const [label, next] of Object.entries(changes)) {
      const box = sandbox({ projects: { [ID]: project } });
      const ext = load({ folders: [box.satellite], onForm: () => write(path.join(box.core, 'dev-environment', 'data', 'environment.json'), next) });
      await ext.run(id);
      assertNothingStarted(ext.log, `${id} ${label}`);
      assert.deepEqual([ext.log.forms.length, ext.log.errors.length], [1, 1], `${id} ${label}`);
      assert.match(ext.log.errors[0], /mudaram enquanto a confirmação estava aberta/);
    }
  }
});

test('HTML no destino aparece escapado em todos os formulários', async () => {
  const evil = '"><img src=x onerror=alert(1)>';
  const project = { path: `C:/${evil}`, url: `https://site.invalid/${evil}`, ...SERVER, ssh_target_path: `/srv/${evil}` };
  for (const local of [true, 'true']) {
    // Sem `local: true`, a atualização do Core não usa o projeto padrão, e o endereço dele nem aparece.
    for (const id of CONFIRMED.filter(item => local === true || item !== 'manager.updateAll')) {
      let html;
      const ext = load({ folders: [sandbox({ projects: { [ID]: { ...project, local } } }).satellite], panel: realPanel(form => { html = form.html; form.close(); }) });
      await ext.run(id);
      assertNothingStarted(ext.log, id);
      assert.ok(!html.includes('<img'), id);
      assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'), id);
      assert.equal(html.includes('<div class="alert" role="alert">ATENÇÃO: ALVO REMOTO.'), local !== true, id);
    }
  }
});

test('css:rebuild e deploy: a confirmação mostra o destino que o Core usa, e o desconhecido é recusado', async () => {
  const project = { path: 'C:/a/', target: 'C:/b/', path_tests: 'C:/c/', url: 'https://site.invalid/' };
  const run = async (id, data) => {
    const ext = load({ folders: [sandbox({ projects: { [ID]: data } }).satellite] });
    await ext.run(id);
    return ext.log;
  };
  const css = await run('manager.cssRebuild', project);
  assert.deepEqual(values(css.forms[0]), { target: ID, command: `php cli/c2f.php css:rebuild --project=${ID} --confirmar-remoto`, destination: 'C:/c', url: 'https://site.invalid/', acknowledged: undefined });
  // Remoto por SSH: sem o `.env` local, o comando aceito roda no servidor. Em VM local, o Core recusa.
  const refused = /Se esse \.env não existir, o Core recusa o comando/;
  for (const [local, ssh] of [undefined, false, 'true', 1, true].flatMap(value => [[value, {}], [value, SERVER]])) {
    const { forms: [form], tasks: [task] } = await run('manager.cssRebuild', { ...project, ...ssh, local });
    const label = JSON.stringify([local, ssh]);
    assert.equal(values(form).destination, 'C:/c', label);
    assert.equal(values(form).server, ssh === SERVER ? 'admin@servidor.invalid:/home/x/gestor (SSH 22)' : undefined, label);
    assert.equal(/ALVO REMOTO\..*"site_a\.local".*só nesta execução.*\.env de C:\/c, mesmo que esse banco fique em outro servidor/.test(form.alert ?? ''), local !== true, label);
    assert.equal(/roda dentro do servidor admin@servidor\.invalid:\/home\/x\/gestor \(SSH 22\)/.test(form.alert ?? ''), local !== true && ssh === SERVER, label);
    assert.equal(refused.test(form.impactSummary), local === true && ssh === SERVER, label);
    assert.equal(task.execution.args.includes(REMOTE_FLAG), local !== true, label);
    assert.match(form.impactSummary, /banco definido pelo \.env da pasta abaixo/);
  }
  assertNothingStarted(await run('manager.cssRebuild', SERVER));
  for (const id of ['projects.deployTarget', 'projects.deployWithSelect', 'projects.deployOther']) {
    const deploy = await run(id, project);
    assert.deepEqual(values(deploy.forms[0]), { target: ID, command: `php cli/c2f.php project:deploy ${ID} --confirmar-remoto`, destination: 'https://site.invalid/', destinationKind: 'API do site (HTTP)', source: 'C:/a/', acknowledged: undefined });
    assert.match(deploy.forms[0].alert, REMOTE['pt-br']);
    assert.equal((await run(id, { ...project, local: true })).forms[0].alert, undefined);
    for (const broken of [{ ...project, url: undefined }, { ...project, path: '' }]) {
      const log = await run(id, broken);
      assertNothingStarted(log, id);
      assert.deepEqual([log.forms.length, log.errors.length], [0, 1]);
    }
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

/**
 * Core falso da REQ-147, sem processo nem rede. Reproduz a leitura de argumentos e as
 * recusas de destino do CLI real, antes (`legacy`) e depois da REQ-437, conferidas contra
 * o PHP dos dois Cores. Devolve o código de saída e o alvo em que o comando gravaria.
 */
function fakeCore(legacy, [command, ...tokens], { devEnvironment = {}, devProjects = {} }) {
  const options = {};
  const names = [];
  for (const token of tokens) {
    if (token.startsWith('--')) { const [key, ...rest] = token.slice(2).split('='); options[key] = rest.length ? rest.join('=') : true; } else names.push(token);
  }
  const refuse = { exit: 1, target: undefined };
  const confirmed = legacy ? 'confirmar-remoto' in options : options['confirmar-remoto'] === true;
  const isLocal = value => (legacy ? ['true', '1'].includes(String(value)) : value === true);
  if (command === 'manager:update-all') {
    if (options['build-only']) return { exit: 0, target: undefined };
    if (options.target) {
      const entry = options.target === '__core__' ? { local: legacy || !devEnvironment.ssh_host || undefined, ...devEnvironment } : devProjects[options.target];
      return entry && (isLocal(entry.local) || confirmed) ? { exit: 0, target: options.target } : refuse;
    }
    if (!legacy && confirmed) return refuse;
    const byDefault = devProjects[devEnvironment.projectTarget];
    return byDefault && (isLocal(byDefault.local) || confirmed) ? { exit: 0, target: devEnvironment.projectTarget } : { exit: 0, target: '__core__' };
  }
  const written = options.project ?? names[0];
  const id = written ?? devEnvironment.projectTarget;
  const entry = devProjects[id];
  if (!entry) return refuse;
  const ssh = entry.deploy_mode === 'ssh';
  const local = isLocal(entry.local);
  if (command === 'css:rebuild') return (local || confirmed) && (!ssh || confirmed) ? { exit: 0, target: id } : refuse;
  if (command === 'project:deploy') {
    if (legacy) return { exit: 0, target: id };
    if (Object.keys(options).some(key => !['project', 'contents', 'confirmar-remoto'].includes(key))) return refuse;
    return local || (confirmed && written) ? { exit: 0, target: id } : refuse;
  }
  if (!legacy && ssh && !local && !confirmed) return refuse;
  return { exit: 0, target: id, ...(command === 'project:update-all' ? { complete: local || confirmed } : {}) };
}

const REMOTE_POINTS = POINTS.filter(point => point.confirmed?.includes(REMOTE_FLAG));
const executed = ext => ext.log.tasks.map(task => task.execution.args.slice(1));

test('Core falso, antes e depois da REQ-437: o aceite remoto executa no projeto escrito, e só nele', async () => {
  // O projeto padrão é outro servidor remoto: um ID perdido no caminho gravaria nele.
  const remotes = {
    ssh: { ...PROJECTS['vm-remota'] }, texto: { ...PROJECTS['vm-remota'], local: 'true' }, 'sem-chave': { ...PROJECTS['vm-remota'], local: undefined },
    pasta: { path: 'x', path_tests: 'y', url: 'https://pasta.invalid/' }
  };
  const devProjects = { padrao: { ...PROJECTS['vm-remota'], ssh_host: 'padrao.invalid' }, ...remotes };
  for (const id of Object.keys(remotes)) {
    for (const point of REMOTE_POINTS) {
      const target = point.input === 'pick' ? 'padrao' : id;
      const ext = load({ folders: [sandbox({ target, projects: devProjects }).satellite], pick: id });
      await ext.run(point.id);
      const [argv] = executed(ext);
      const environment = { devEnvironment: { projectTarget: 'padrao' }, devProjects };
      const label = `${point.id} ${id}`;
      assert.equal(argv.at(-1), REMOTE_FLAG, label);
      for (const legacy of [true, false]) {
        const result = fakeCore(legacy, argv, environment);
        assert.deepEqual([result.exit, result.target, result.complete ?? true], [0, id, true], `${label} legacy=${legacy}`);
      }
      // Controles do Core falso: sem a flag ou com valor, o Core novo recusa o destino remoto.
      if (id !== 'pasta' || ['project:deploy', 'css:rebuild'].includes(argv[0])) {
        assert.equal(fakeCore(false, argv.slice(0, -1), environment).exit, 1, label);
        assert.equal(fakeCore(false, [...argv.slice(0, -1), `${REMOTE_FLAG}=sim`], environment).exit, 1, label);
      }
      // No Core antigo, deploy e sincronizações fazem o mesmo com e sem a flag.
      if (/deploy|sync/.test(argv[0])) assert.deepEqual(fakeCore(true, argv, environment), fakeCore(true, argv.slice(0, -1), environment), label);
    }
  }
});

test('Core falso: a atualização do Core escreve o alvo e nunca usa o projeto padrão remoto', async () => {
  for (const local of [false, undefined, 'true', 1]) {
    for (const core of [SERVER, { ...SERVER, local: true }, { dockerPath: 'c' }, {}, { ...SERVER, local: false }, { dockerPath: 'c', local: 'true' }]) {
      const environment = { devEnvironment: { projectTarget: ID, ...core }, devProjects: { [ID]: { ...PROJECTS['vm-remota'], local } } };
      const box = sandbox();
      write(path.join(box.core, 'dev-environment', 'data', 'environment.json'), JSON.stringify(environment));
      const ext = load({ folders: [box.satellite] });
      await ext.run('manager.updateAll');
      const [argv] = executed(ext);
      const label = JSON.stringify([local, core]);
      const expected = !Object.keys(core).length || ![undefined, true].includes(core.local) ? ['--build-only'] : ['--target=__core__', ...(core === SERVER ? [REMOTE_FLAG] : [])];
      assert.deepEqual(argv, ['manager:update-all', ...expected], label);
      for (const legacy of [true, false]) {
        assert.deepEqual(fakeCore(legacy, argv, environment), { exit: 0, target: expected[0] === '--build-only' ? undefined : '__core__' }, `${label} legacy=${legacy}`);
      }
    }
  }
});

test('o aceite não é lembrado: cada execução remota abre a conferência, e recusar a seguinte não executa', async () => {
  for (const point of REMOTE_POINTS) {
    const replies = [{ acknowledged: true }, undefined, { acknowledged: true }];
    const ext = load({ folders: [sandbox().satellite], answer: () => replies.shift() });
    for (const tasks of [1, 1, 2]) {
      await ext.run(point.id);
      assert.equal(ext.log.tasks.length, tasks, point.id);
    }
    assert.equal(ext.log.forms.length, 3, point.id);
    for (const argv of executed(ext)) assert.deepEqual(argv.filter(arg => arg === REMOTE_FLAG), [REMOTE_FLAG], point.id);
    // Antes do aceite o pedido não leva a flag; ela só existe no comando já aceito.
    for (const request of ext.log.requests) assert.ok(!request.process.args.includes(REMOTE_FLAG), point.id);
  }
});

test('trocar o projeto alvo ou o endereço do site com a aba aberta não desvia o comando aceito', async () => {
  for (const point of REMOTE_POINTS) {
    const box = sandbox({ target: 'vm-remota' });
    const file = path.join(box.core, 'dev-environment', 'data', 'environment.json');
    const save = (projectTarget, url) => write(file, JSON.stringify({ devEnvironment: { projectTarget }, devProjects: { ...PROJECTS, 'vm-remota': { ...PROJECTS['vm-remota'], url } } }));
    const moved = load({ folders: [box.satellite], pick: 'vm-remota', onForm: () => save(ID, PROJECTS['vm-remota'].url) });
    await moved.run(point.id);
    assert.deepEqual(executed(moved), [[...point.argv.map(value => value.replace(ID, 'vm-remota')), REMOTE_FLAG]], point.id);
    save('vm-remota', PROJECTS['vm-remota'].url);
    const readdressed = load({ folders: [box.satellite], pick: 'vm-remota', onForm: () => save('vm-remota', 'https://outra.invalid/') });
    await readdressed.run(point.id);
    assertNothingStarted(readdressed.log, point.id);
    assert.match(readdressed.log.errors[0], /mudaram enquanto a confirmação estava aberta/);
  }
});

const updateData = (project, devEnvironment = {}) => JSON.stringify({ devEnvironment: { projectTarget: ID, ...devEnvironment }, devProjects: { [ID]: project } });
const environmentFile = box => path.join(box.core, 'dev-environment', 'data', 'environment.json');
const UPDATES = ['projects.updateAllTarget', 'projects.updateAllWithSelect'];

test('atualização por SSH: o dist/ do servidor aparece, entra no aviso e na releitura', async () => {
  const project = { path: 'x', url: 'https://site.invalid/', ...SERVER, ssh_public_path: '/home/x/www/' };
  const dist = 'admin@servidor.invalid:/home/x/www/dist';
  for (const id of UPDATES) {
    for (const local of [undefined, true]) {
      const ext = load({ folders: [sandbox({ projects: { [ID]: { ...project, local } } }).satellite] });
      await ext.run(id);
      const [form] = ext.log.forms;
      assert.equal(values(form).assets, dist);
      assert.equal(form.alert?.includes(`admin@servidor.invalid:/home/x/gestor (SSH 22) · ${dist}`), local ? undefined : true);
      assert.deepEqual(ext.log.tasks[0].execution.args.at(-1), REMOTE_FLAG, 'a etapa de assets exige a flag também em VM local');
    }
    const none = load({ folders: [sandbox({ projects: { [ID]: { ...project, ssh_public_path: '' } } }).satellite], language: 'en-US' });
    await none.run(id);
    assert.equal(values(none.log.forms[0]).assets, 'None: ssh_public_path is not set in environment.json, so this step is skipped');

    const box = sandbox({ projects: { [ID]: project } });
    const changed = load({ folders: [box.satellite], onForm: () => write(environmentFile(box), updateData({ ...project, ssh_public_path: '/home/y/www' })) });
    await changed.run(id);
    assertNothingStarted(changed.log, id);
    assert.deepEqual(changed.log.errors, [changed.text('command.reviewChanged', { target: ID })]);
  }

  // `manager:update-all` publica no mesmo lugar ou, sem ele, no public_html vizinho que já usa dist/.
  for (const [ssh_public_path, place] of [['/home/x/www', dist], [undefined, 'admin@servidor.invalid:/home/x/public_html/dist, só se já houver um dist/ publicado lá']]) {
    const box = sandbox();
    write(environmentFile(box), updateData({}, { ...SERVER, ssh_public_path }));
    const ext = load({ folders: [box.satellite] });
    await ext.run('manager.updateAll');
    assert.equal(values(ext.log.forms[0]).assets, place);
    assert.ok(ext.log.forms[0].alert.includes(place));
  }
});

test('atualização em pasta ou Docker: o dist/ vem do PUBLIC_PATH do Core e entra na releitura', async () => {
  for (const [id, project] of [...UPDATES.map(item => [item, PROJECTS[ID]]), ['manager.updateAll', { path: 'x', local: true, dockerPath: 'd' }]]) {
    const box = sandbox({ projects: { [ID]: project } });
    const env = path.join(box.core, 'gestor', '.env');
    write(env, '# PUBLIC_PATH=/errado\r\nDB_PASSWORD=segredo\r\nPUBLIC_PATH="C:\\\\www\\\\site/"\r\n'.replaceAll('\\\\', '\\'));
    const ext = load({ folders: [box.satellite] });
    await ext.run(id);
    assert.equal(values(ext.log.forms[0]).assets, 'C:/www/site/dist', id);
    if (id !== 'manager.updateAll') assert.ok(ext.log.forms[0].alert.includes('C:/espelhos/x · C:/www/site/dist'));
    assert.doesNotMatch(JSON.stringify(ext.log.forms), /segredo/);
    const changed = load({ folders: [box.satellite], onForm: () => write(env, 'PUBLIC_PATH=/srv/outro\n') });
    await changed.run(id);
    assertNothingStarted(changed.log, id);
  }
});

test('atualização por SSH: a tela avisa que o .env da pasta local decide o banco do CSS', async () => {
  const project = { path: 'C:/a', target: 'C:/b', path_tests: 'C:/c', url: 'https://site.invalid/', ...SERVER };
  for (const [language, note] of [['pt-br', /CSS: se a pasta C:\/c, neste computador, tiver um \.env, .*não no do servidor/], ['en-US', /CSS: if the folder C:\/c on this computer has a \.env, .*not in the server's/]]) {
    for (const id of [...UPDATES, 'manager.updateAll']) {
      for (const local of id === 'manager.updateAll' ? [true] : [undefined, true]) {
        const ext = load({ folders: [sandbox({ projects: { [ID]: { ...project, local } } }).satellite], language });
        await ext.run(id);
        const [form] = ext.log.forms;
        assert.match(local ? form.impactSummary : form.alert, note, `${id} ${local}`);
      }
    }
    const box = sandbox();
    write(environmentFile(box), updateData({}, { ...SERVER, path_tests: 'C:/c' }));
    const core = load({ folders: [box.satellite], language });
    await core.run('manager.updateAll');
    assert.match(core.log.forms[0].alert, note);
  }
  const folder = load({ folders: [sandbox().satellite] });
  await folder.run('projects.updateAllTarget');
  assert.doesNotMatch(folder.log.forms[0].alert + folder.log.forms[0].impactSummary, /CSS: se a pasta/);
});

test('alvo remoto com dois destinos: o aviso traz os dois', async () => {
  const project = { path: 'C:/a', target: 'C:/b/', path_tests: 'C:/c/', url: 'https://site.invalid/' };
  for (const id of UPDATES) {
    const ext = load({ folders: [sandbox({ projects: { [ID]: project } }).satellite] });
    await ext.run(id);
    assert.ok(ext.log.forms[0].alert.includes('em C:/b · C:/c, que não'), ext.log.forms[0].alert);
  }
  // No Core, o Docker é desta máquina: só a API do devEnvironment é remota, e é ela que o aviso traz.
  const box = sandbox();
  write(environmentFile(box), updateData({}, { dockerPath: 'c', url: 'https://core.invalid/', api: { access_token: 'x' } }));
  const core = load({ folders: [box.satellite] });
  await core.run('manager.updateAll');
  assert.ok(core.log.forms[0].alert.includes('em https://core.invalid/, que não'));
  assert.equal(values(core.log.forms[0]).destination1, 'https://core.invalid/ [devEnvironment]');
});

test('C2F_PROJECT_TRANSPORT: decide o destino mostrado em projeto, CSS e Core, e segue fixado na execução', async t => {
  const previous = process.env.C2F_PROJECT_TRANSPORT;
  t.after(() => { if (previous === undefined) delete process.env.C2F_PROJECT_TRANSPORT; else process.env.C2F_PROJECT_TRANSPORT = previous; });
  const server = 'admin@servidor.invalid:/home/x/gestor (SSH 22)';
  const both = { ...SERVER, path: 'C:/a', path_tests: 'C:/c', url: 'https://site.invalid/' };
  const run = async (id, project, core) => {
    const box = sandbox();
    write(environmentFile(box), updateData(project, core));
    const ext = load({ folders: [box.satellite] });
    await ext.run(id);
    return { shown: ext.log.forms[0] && values(ext.log.forms[0]), alert: ext.log.forms[0]?.alert, task: ext.log.tasks[0] };
  };
  for (const [value, pinned] of [[undefined, null], ['', null], ['docker', 'docker'], ['ssh', 'ssh']]) {
    if (value === undefined) delete process.env.C2F_PROJECT_TRANSPORT; else process.env.C2F_PROJECT_TRANSPORT = value;
    for (const mode of ['ssh', 'local']) {
      const ssh = (value || mode) === 'ssh';
      const project = { ...both, deploy_mode: mode };
      for (const id of [...UPDATES, 'projects.syncCoreTarget', 'projects.syncFilesTarget']) {
        const { shown, alert, task } = await run(id, project);
        assert.equal(shown.destination, ssh ? server : 'C:/c', `${id} ${value} ${mode}`);
        assert.ok(alert.includes(shown.destination));
        assert.deepEqual(task.ticket.env, { C2F_PROJECT_TRANSPORT: pinned }, id);
      }
      const css = await run('manager.cssRebuild', project);
      assert.equal(css.shown.server, ssh ? server : undefined, `css ${value} ${mode}`);
      assert.deepEqual(css.task.ticket.env, { C2F_PROJECT_TRANSPORT: pinned });
    }
    // Sem os dados de SSH, `ssh` na variável descarta o projeto alvo: resta o devEnvironment.
    const core = await run('manager.updateAll', { path: 'x', local: true, dockerPath: 'd' }, SERVER);
    assert.equal(core.shown.command.includes('--target=__core__'), value === 'ssh', `core ${value}`);
    assert.deepEqual(core.task.ticket.env, { C2F_PROJECT_TRANSPORT: pinned });
  }
});

/** O PHP do operador, fora do PATH falso. Só entra pelo lançador, com um CLI de mentira em pasta temporária. */
const PHP = (originalPath || '').split(path.delimiter).filter(entry => path.isAbsolute(entry)).map(entry => path.join(entry, `php${EXE}`)).find(file => fs.existsSync(file));
const POWERSHELL = WINDOWS && path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const RECORD = `<?php
file_put_contents(__DIR__ . '/runs.txt', json_encode([array_slice($argv, 1), getenv('C2F_PROJECT_TRANSPORT'), trim((string)fgets(STDIN))]) . "\n", FILE_APPEND);
echo "saída ação ✓\n";
exit(7);
`;

/** Faz o que o VS Code faz com uma tarefa: inicia o mesmo programa, com os mesmos argumentos, quantas vezes pedirem. */
function start({ file, args, options }) {
  return new Promise((resolve, reject) => {
    // `terminal.integrated.env.*` do operador pode trocar a variável.
    const child = spawn(file, args, { cwd: options.cwd, env: { ...process.env, ...options.env, C2F_PROJECT_TRANSPORT: 'do-terminal' } });
    let text = '';
    for (const stream of [child.stdout, child.stderr]) stream.setEncoding('utf8').on('data', chunk => { text += chunk; });
    child.stdin.on('error', () => {});
    child.stdin.end('resposta do operador\n');
    child.on('error', reject).on('close', code => resolve({ code, text }));
  });
}

/** Core de mentira executado pelo PHP real. `runs` devolve o que ele recebeu a cada execução. */
function realCore() {
  const box = sandbox({ php: false });
  write(path.join(box.core, 'cli', 'c2f.php'), RECORD);
  process.env[pathKey] = [path.dirname(PHP), process.env[pathKey]].join(path.delimiter);
  const file = path.join(box.core, 'cli', 'runs.txt');
  return { ...box, runs: () => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line)) : []) };
}

const REFUSED = /Comando não executado\. O aceite vale para uma única execução/;

test('execução única: repetir a tarefa aceita não executa o comando de novo', { skip: !PHP && 'PHP ausente' }, async () => {
  guard.permit('launcher');
  for (const id of CONFIRMED) {
    const box = realCore();
    const outputs = [];
    const ext = load({ folders: [box.satellite], launch: async execution => { const result = await start(execution); outputs.push(result.text); return result; } });
    const [result] = await ext.run(id);
    const [task] = ext.log.tasks;
    // Primeira vez: argumentos, variável fixada, entrada, saída em UTF-8 e código de saída.
    assert.deepEqual(result, { started: true, exitCode: 7, succeeded: false }, id);
    assert.deepEqual(box.runs(), [[task.execution.args.slice(1), false, 'resposta do operador']], id);
    assert.ok(outputs[0].includes('saída ação ✓'), outputs[0]);
    assert.ok(outputs[0].includes(`> ${ext.log.forms[0].fields[1].value}`), 'o terminal mostra o comando aceito');
    // "Rerun Task", reinício do terminal e sessão restaurada iniciam o mesmo processo.
    for (let turn = 0; turn < 2; turn++) {
      const again = await start(task.launched);
      assert.equal(again.code, 1, id);
      assert.match(again.text, REFUSED);
    }
    assert.equal(box.runs().length, 1, id);
    assert.doesNotMatch(JSON.stringify(task.launched), /confirmar|project:|manager:|--target/);
  }
});

test('execução única: disparo simultâneo, cancelamento e prazo vencido', { skip: !PHP && 'PHP ausente' }, async () => {
  guard.permit('launcher');
  const held = async change => {
    const box = realCore();
    const ext = load({ folders: [box.satellite], hold: true });
    await ext.start('projects.updateAllTarget');
    const [task] = ext.log.tasks;
    change?.(ticketOf(task.launched), ext);
    return { box, ext, task };
  };
  const twice = await held();
  const codes = (await Promise.all([start(twice.task.launched), start(twice.task.launched), start(twice.task.launched)])).map(result => result.code);
  assert.deepEqual(codes.sort(), [1, 1, 7]);
  assert.equal(twice.box.runs().length, 1);

  const cases = {
    'cancelada antes de começar': (_ticket, ext) => ext.pending.shift()(),
    'prazo vencido': ticket => fs.writeFileSync(ticket, JSON.stringify({ ...JSON.parse(fs.readFileSync(ticket, 'utf8')), expires: 1 })),
  };
  for (const [label, change] of Object.entries(cases)) {
    const { box, task } = await held(change);
    for (let turn = 0; turn < 2; turn++) {
      const { code, text } = await start(task.launched);
      assert.equal(code, 1, label);
      assert.match(text, REFUSED, label);
    }
    assert.deepEqual(box.runs(), [], label);
  }
});

test('execução única em inglês e no PowerShell da distribuição de skills', { skip: !WINDOWS && 'só no Windows' }, async () => {
  guard.permit('launcher');
  const box = sandbox({ powershell: false });
  const matrix = path.join(box.base, 'conn2flow-ai-workspace');
  const real = fs.readFileSync(path.resolve(__dirname, '../../scripts/sync-all-repos.ps1'), 'utf8');
  const targets = /\$Targets\s*=\s*@\([\s\S]*?^\s*\)/m.exec(real)[0];
  const record = path.join(box.base, 'runs.txt');
  write(path.join(matrix, 'scripts', 'sync-all-repos.ps1'), `param([switch]$Force, [string]$Language)\r\n$RepositoriesRoot = 'x'\r\n${targets}\r\nAdd-Content -LiteralPath (Join-Path $PSScriptRoot '..\\..\\runs.txt') "$Force $Language"\r\nexit 5\r\n`);
  process.env[pathKey] = [path.dirname(POWERSHELL), process.env[pathKey]].join(path.delimiter);
  const ext = load({ folders: [box.satellite], language: 'en-US', launch: start });
  assert.deepEqual((await ext.run('ai.syncAllRepos'))[0], { started: true, exitCode: 5, succeeded: false });
  const again = await start(ext.log.tasks[0].launched);
  assert.equal(again.code, 1);
  assert.match(again.text, /Command not executed\. The confirmation is valid for a single run/);
  assert.deepEqual(fs.readFileSync(record, 'utf8').trim().split(/\r?\n/), ['True en']);

  // Com a tarefa ainda aberta, quem impede a repetição é o próprio lançador.
  const held = load({ folders: [box.satellite], hold: true });
  await held.start('ai.syncAllRepos');
  const codes = [];
  for (let turn = 0; turn < 2; turn++) codes.push((await start(held.log.tasks[0].launched)).code);
  assert.deepEqual(codes, [5, 1]);
  assert.equal(fs.readFileSync(record, 'utf8').trim().split(/\r?\n/).length, 2);

  const late = load({ folders: [box.satellite], language: 'en-US', hold: true });
  await late.start('ai.syncAllRepos');
  const ticket = ticketOf(late.log.tasks[0].launched);
  fs.writeFileSync(ticket, JSON.stringify({ ...JSON.parse(fs.readFileSync(ticket, 'utf8')), expires: 1 }));
  const expired = await start(late.log.tasks[0].launched);
  assert.equal(expired.code, 1);
  assert.match(expired.text, /Command not executed/);
  assert.equal(fs.readFileSync(record, 'utf8').trim().split(/\r?\n/).length, 2, 'prazo vencido não executa');
});

test('execução única: sem conseguir criar o bilhete, o comando é recusado e nunca vai direto', async t => {
  for (const id of CONFIRMED) {
    for (const name of ['mkdtempSync', 'writeFileSync']) {
      const ext = load({ folders: [sandbox().satellite] });
      const failure = t.mock.method(fs, name, file => {
        if (name === 'writeFileSync') fs.rmdirSync(path.dirname(file));
        throw new Error('disco cheio');
      });
      const [result] = await ext.run(id);
      assert.ok(failure.mock.callCount() > 0, `${id} ${name}`);
      failure.mock.restore();
      assert.deepEqual(result, { started: false, succeeded: false }, `${id} ${name}`);
      assertNothingStarted(ext.log, `${id} ${name}`);
      assert.deepEqual(ext.log.errors, ['Error: disco cheio']);
      // A trava de exclusividade é solta: o comando seguinte funciona.
      await ext.run(id);
      assert.equal(ext.log.tasks.length, 1, id);
    }
  }
});

test('execução única: o bilhete vale 60 segundos', async () => {
  const now = () => Math.floor(Date.now() / 1000);
  const ext = load({ folders: [sandbox().satellite] });
  const before = now();
  await ext.run('projects.deployTarget');
  const { expires } = ext.log.tasks[0].ticket;
  assert.ok(expires >= before + 60 && expires <= now() + 60, String(expires - before));
});

test('execução única: só o dono lê o bilhete', { skip: WINDOWS && 'só em POSIX' }, async t => {
  const umask = process.umask(0);
  t.after(() => process.umask(umask));
  const ext = load({ folders: [sandbox().satellite], hold: true });
  await ext.start('projects.deployTarget');
  const ticket = ticketOf(ext.log.tasks[0].launched);
  assert.equal(fs.statSync(ticket).mode & 0o777, 0o600);
  assert.equal(fs.statSync(path.dirname(ticket)).mode & 0o777, 0o700);
  ext.pending.shift()();
  await Promise.all(ext.log.results);
});

test('distribuir skills: sem PowerShell no PATH nada começa', async () => {
  const box = sandbox({ powershell: false });
  write(path.join(box.base, 'conn2flow-ai-workspace', 'scripts', 'sync-all-repos.ps1'), fs.readFileSync(path.resolve(__dirname, '../../scripts/sync-all-repos.ps1'), 'utf8'));
  const ext = load({ folders: [box.satellite] });
  await ext.run('ai.syncAllRepos');
  assertNothingStarted(ext.log);
  assert.deepEqual(ext.log.errors, [ext.text('diagnostics.powershellMissing')]);
});

test('release: a tarefa também é de uso único e não carrega os argumentos', async () => {
  const box = sandbox();
  releaseFiles(box.core);
  const ext = load({ folders: [box.core], respond: answers, state: drafts(box.core), confirm: (_message, items) => items.at(-1) });
  await ext.run('release.executeManager');
  assert.equal(ext.log.tasks.length, 1);
  assert.ok(ext.log.tasks[0].ticket);
});
/**
 * REQ-161: uso único nas ações que passam por shell. O shell é o que o VS Code escolheria, com os
 * argumentos que ele acrescenta, e o comando só grava uma linha em pasta temporária.
 */
const CUSTOM = 'custom.runTerminal';

function startShell({ file, args }, { commandLine, options }) {
  return new Promise((resolve, reject) => {
    // Como no VS Code: no cmd e no PowerShell do Windows, a linha chega sem aspas extras.
    const child = spawn(file, [...args, commandLine], { cwd: options.cwd, env: { ...process.env, [pathKey]: originalPath }, windowsVerbatimArguments: !file.endsWith('bash.exe') });
    let text = '';
    for (const stream of [child.stdout, child.stderr]) stream.setEncoding('utf8').on('data', chunk => { text += chunk; });
    child.stdin.end();
    child.on('error', reject).on('close', code => resolve({ code, text }));
  });
}

/** Quantas vezes o comando rodou. O PowerShell 5.1 grava o arquivo em UTF-16. */
const shellRuns = core => {
  const file = path.join(core, 'runs.txt');
  return fs.existsSync(file) ? fs.readFileSync(file).toString('latin1').replaceAll('\0', '').split('feito').length - 1 : 0;
};
const REFUSED_EN = /Command not executed\. The confirmation is valid for a single run and was already used, cancelled or expired/;

for (const shell of guard.SHELLS) {
  const command = guard.SHELL_COMMANDS[shell.syntax];
  const terminal = { shell: shell.file };
  const name = path.basename(shell.file);

  test(`ação personalizada · ${name}: remote e destructive rodam uma vez por aceite`, async () => {
    guard.permit('shell');
    for (const impact of ['remote', 'destructive', undefined, 'mutating', 'READ', true]) {
      const box = sandbox();
      const outputs = [];
      const ext = load({ folders: [box.core], terminal, language: 'en-US', launch: async execution => { const result = await startShell(shell, execution); outputs.push(result.text); return result; } });
      const [result] = await ext.run(CUSTOM, command, impact);
      const label = `${name} ${impact}`;
      assert.deepEqual(result, { started: true, exitCode: 7, succeeded: false }, label);
      assert.equal(shellRuns(box.core), 1, label);
      assert.ok(outputs[0].includes(`> ${command}`), outputs[0]);
      assert.doesNotMatch(outputs[0], REFUSED_EN);
      const [{ execution, presentationOptions }] = ext.log.tasks;
      // O shell, o perfil e os argumentos do operador ficam por conta do VS Code.
      assert.deepEqual(execution.options, { cwd: box.core }, label);
      assert.ok(execution.commandLine.endsWith(` ${command}`), 'o comando aceito chega como foi escrito');
      assert.equal(presentationOptions.echo, false);
      assert.equal(ext.log.forms[0].id, impact === 'remote' ? 'confirm-remote' : 'confirm-destructive', label);
      assert.equal(ext.log.forms[0].fields[1].value, command);
      for (let turn = 0; turn < 2; turn++) {
        const again = await startShell(shell, execution);
        assert.equal(again.code, 1, label);
        assert.match(again.text, REFUSED_EN, label);
      }
      assert.equal(shellRuns(box.core), 1, label);
    }
  });

  test(`ação personalizada · ${name}: simultânea, cancelada ou sem bilhete`, async () => {
    guard.permit('shell');
    const box = sandbox();
    const twice = load({ folders: [box.core], terminal, hold: true });
    await twice.start(CUSTOM, command, 'remote');
    const [{ execution }] = twice.log.tasks;
    const codes = (await Promise.all([1, 2, 3, 4, 5, 6].map(() => startShell(shell, execution)))).map(result => result.code);
    assert.deepEqual(codes.sort(), [1, 1, 1, 1, 1, 7]);
    assert.equal(shellRuns(box.core), 1);
    twice.pending.shift()();
    await Promise.all(twice.log.results);

    const cancelled = load({ folders: [box.core], terminal, hold: true });
    await cancelled.start(CUSTOM, command, 'destructive');
    cancelled.pending.shift()();
    await Promise.all(cancelled.log.results);
    assert.equal((await startShell(shell, cancelled.log.tasks[0].execution)).code, 1);
    assert.equal(shellRuns(box.core), 1);
  });

  test(`ação personalizada · ${name}: pasta temporária com aspas simples, retas e curvas`, async () => {
    guard.permit('shell');
    const box = sandbox();
    const temporary = path.join(box.base, "d'água \u2018a\u2019 \u201Ab\u201B");
    fs.mkdirSync(temporary);
    const names = ['TMPDIR', 'TEMP', 'TMP'];
    const before = names.map(key => process.env[key]);
    const ext = load({ folders: [box.core], terminal, language: 'en-US', hold: true });
    try {
      for (const key of names) process.env[key] = temporary;
      await ext.start(CUSTOM, command, 'destructive');
    } finally {
      names.forEach((key, index) => { if (before[index] === undefined) delete process.env[key]; else process.env[key] = before[index]; });
    }
    const [{ execution }] = ext.log.tasks;
    assert.ok(fs.readdirSync(temporary)[0].startsWith('c2f-run-'), 'o bilhete está na pasta com aspas');
    assert.equal((await startShell(shell, execution)).code, 7);
    const again = await startShell(shell, execution);
    assert.equal(again.code, 1);
    assert.match(again.text, REFUSED_EN);
    assert.equal(shellRuns(box.core), 1);
    ext.pending.shift()();
    await Promise.all(ext.log.results);
  });

  test(`ação personalizada · ${name}: leitura continua repetível`, async () => {
    guard.permit('shell');
    for (const impact of ['read', 'read-only']) {
      const box = sandbox();
      const ext = load({ folders: [box.core], terminal, launch: execution => startShell(shell, execution) });
      await ext.run(CUSTOM, command, impact);
      const [{ execution, presentationOptions }] = ext.log.tasks;
      assert.deepEqual([execution.commandLine, execution.options, presentationOptions.echo], [command, { cwd: box.core }, true]);
      // O comando do repositório continua mostrado antes da primeira execução.
      assert.deepEqual(ext.log.forms.map(form => [form.id, form.fields[1].value]), [['confirm-read-only', command]]);
      for (let turn = 0; turn < 2; turn++) assert.equal((await startShell(shell, execution)).code, 7);
      assert.equal(shellRuns(box.core), 3);
    }
  });
}

test('ação personalizada: o painel passa a classificação do manifesto e cancelar não inicia nada', async () => {
  const box = sandbox();
  write(path.join(box.core, '.c2f', 'actions.json'), JSON.stringify({ actions: [{ label: 'Ler', command: 'x', impact: 'read' }, { label: 'Outra', command: 'y' }, { label: 'Guia', type: 'file', path: 'README.md' }] }));
  const ext = load({ folders: [box.core], terminal: { shell: '/bin/bash' }, acknowledged: false });
  const { Conn2FlowTreeProvider } = require(path.join(OUT, 'providers', 'conn2flowTreeProvider.js'));
  const roots = await new Conn2FlowTreeProvider(ext.context).getChildren();
  const all = [];
  const visit = items => items.forEach(item => { all.push(item); visit(item.children ?? []); });
  visit(roots);
  const args = all.map(item => item.command).filter(item => /custom\.(runTerminal|openFile)/.test(item?.command)).map(item => item.arguments);
  assert.deepEqual(args, [['x', 'read'], ['y', undefined], ['README.md']]);
  for (const impact of ['read', 'remote', 'destructive']) await ext.run(CUSTOM, 'x', impact);
  assertNothingStarted(ext.log);
});

test('ação personalizada: a sintaxe segue o shell das tarefas do VS Code', async () => {
  const cases = [
    [{ shell: 'C:\\Windows\\System32\\cmd.exe' }, /^\(\(type "/],
    [{ shell: 'C:\\Program Files\\PowerShell\\7\\pwsh.exe' }, /^try \{ \$null = New-Item/],
    [{ shell: 'C:\\Program Files\\Git\\bin\\bash.exe' }, /^command mkdir .*\|\| \{/],
    [{ shell: '/usr/bin/zsh' }, /^command mkdir .*\|\| \{/],
    [{ shell: '/usr/bin/fish' }, /^command mkdir .*; or begin; /],
    // O perfil de automação vence o perfil padrão, como no próprio VS Code.
    [{ shell: '/bin/bash', automation: { path: '${env:windir}\\System32\\cmd.exe' } }, /^\(\(type "/],
    [{ shell: '/bin/bash', automation: null }, /^command mkdir /]
  ];
  for (const [terminal, expected] of cases) {
    const ext = load({ folders: [sandbox().core], terminal });
    await ext.run(CUSTOM, 'x', 'destructive');
    assert.match(ext.log.tasks[0].execution.commandLine, expected, JSON.stringify(terminal));
  }
  // Sem sintaxe conhecida, só a leitura começa.
  for (const shell of ['', '/usr/bin/nu', 'C:\\Windows\\System32\\wsl.exe', 'C:\\Windows\\System32\\bash.exe']) {
    const ext = load({ folders: [sandbox().core], terminal: { shell } });
    const [result] = await ext.run(CUSTOM, 'x', 'destructive');
    assert.deepEqual(result, { started: false, succeeded: false }, shell);
    assertNothingStarted(ext.log, shell);
    assert.deepEqual(ext.log.errors, [ext.text('command.shellUnsupported', { shell })]);
    await ext.run(CUSTOM, 'x', 'read');
    assert.equal(ext.log.tasks[0].execution.commandLine, 'x');
  }
});

test('ação personalizada: sem conseguir criar o bilhete, nada começa', async t => {
  const ext = load({ folders: [sandbox().core], terminal: { shell: '/bin/bash' } });
  const failure = t.mock.method(fs, 'mkdtempSync', () => { throw new Error('disco cheio'); });
  await ext.run(CUSTOM, 'x', 'destructive');
  failure.mock.restore();
  assertNothingStarted(ext.log);
  assert.deepEqual(ext.log.errors, ['Error: disco cheio']);
});

test('ação personalizada: o bilhete de shell não usado vence em 60 segundos', t => {
  const { prepareShellSingleUse } = require(path.join(OUT, 'providers', 'singleUse.js'));
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { commandLine, discard } = prepareShellSingleUse({ command: 'x', syntax: 'posix', refusal: 'r' });
  const ticket = /command cat '([^']+)'/.exec(commandLine)[1];
  t.mock.timers.tick(59999);
  assert.ok(fs.existsSync(ticket));
  t.mock.timers.tick(1);
  assert.equal(fs.existsSync(path.dirname(ticket)), false);
  discard();
});

/** Um `docker` de mentira: o Node com outro nome, que roda o arquivo `exec` da pasta da tarefa. */
function fakeDocker(box) {
  const docker = path.join(box.base, 'Program Files', 'php', `docker${EXE}`);
  fs.mkdirSync(path.dirname(docker), { recursive: true });
  try { fs.linkSync(process.execPath, docker); } catch { fs.copyFileSync(process.execPath, docker); }
  write(path.join(box.core, 'exec'), `require('fs').appendFileSync(__dirname + '/runs.txt', JSON.stringify(process.argv.slice(2)) + '\\n'); process.exit(7);\n`);
  const record = path.join(box.core, 'runs.txt');
  return { docker, runs: () => (fs.existsSync(record) ? fs.readFileSync(record, 'utf8').trim().split('\n').map(line => JSON.parse(line)) : []) };
}

const TRUNCATE = 'docker.truncatePhpLog';

for (const [name, folder, available] of [['PHP', PHP && path.dirname(PHP), !!PHP], ['PowerShell', POWERSHELL && path.dirname(POWERSHELL), WINDOWS]]) {
  test(`esvaziar o log do PHP · lançador ${name}: docker direto, uma vez por aceite`, { skip: !available && `${name} ausente` }, async () => {
    guard.permit('launcher');
    const box = sandbox({ php: false, powershell: false });
    const { docker, runs } = fakeDocker(box);
    // Depois das pastas do teste: `/usr/bin` costuma ter o Docker de verdade.
    process.env[pathKey] = [process.env[pathKey], folder].join(path.delimiter);
    const ext = load({ folders: [box.satellite], terminal: { shell: '/usr/bin/nu' }, launch: start });
    const [result] = await ext.run(TRUNCATE);
    const [task] = ext.log.tasks;
    assert.equal(task.launched.commandLine, undefined, 'comando entregue a um shell');
    assert.deepEqual([task.execution.file, task.execution.args], [docker, ['exec', 'conn2flow-app', 'truncate', '-s', '0', '/var/log/php_errors.log']]);
    assert.equal(ext.log.forms[0].id, 'confirm-destructive');
    assert.equal(ext.log.forms[0].fields[1].value, 'docker exec conn2flow-app truncate -s 0 /var/log/php_errors.log');
    assert.deepEqual(result, { started: true, exitCode: 7, succeeded: false });
    assert.deepEqual(runs(), [['conn2flow-app', 'truncate', '-s', '0', '/var/log/php_errors.log']]);
    for (let turn = 0; turn < 2; turn++) {
      const again = await start(task.launched);
      assert.equal(again.code, 1);
      // A saída do PowerShell 5.1 fora de um terminal não é UTF-8: os acentos não são conferidos.
      assert.match(again.text, /Comando n.+o executado\. O aceite vale para uma .+nica execu.+o e j.+ foi usado, cancelado ou expirou/);
    }
    assert.equal(runs().length, 1);
  });
}

test('esvaziar o log do PHP: sem docker ou sem lançador, nada começa', async () => {
  for (const [options, key] of [[{}, 'diagnostics.dockerMissing'], [{ php: false, powershell: false, docker: true }, 'diagnostics.launcherMissing']]) {
    const box = sandbox(options);
    if (options.docker) write(path.join(box.base, 'Program Files', 'php', `docker${EXE}`));
    const ext = load({ folders: [box.satellite] });
    await ext.run(TRUNCATE);
    assertNothingStarted(ext.log, key);
    assert.deepEqual([ext.log.errors, ext.log.forms], [[ext.text(key)], []]);
    if (key === 'diagnostics.launcherMissing') assert.match(ext.log.errors[0], /PHP nem o PowerShell/);
  }
});

test('manifesto de exemplo: mostra a classificação das ações de terminal', async () => {
  const box = sandbox();
  const ext = load({ folders: [box.core] });
  Object.assign(ext.fake.workspace, { openTextDocument: async () => ({}) });
  Object.assign(ext.fake.window, { showTextDocument: async () => {} });
  await ext.run('custom.initManifest');
  const { actions } = JSON.parse(fs.readFileSync(path.join(box.core, '.c2f', 'actions.json'), 'utf8'));
  assert.deepEqual(actions.map(action => action.impact), ['read', 'destructive', 'destructive', undefined]);
  assert.equal(actions.at(-1).type, 'file');
});
