require('./support/processGuard.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
const { pathToFileURL } = require('node:url');

/**
 * REQ-118: comportamento real dos providers compilados sobre árvores descartáveis.
 * O `vscode` é um dublê; nenhum teste toca repositórios reais nem abre processos.
 */
const OUT = path.resolve(__dirname, '../out');
const CORE = 'conn2flow';
const CODE_VIEW = { 'conn2flow.sdd.viewMode': 'code' };
const originalLoad = Module._load;
const sandboxes = [];

test.after(() => {
  Module._load = originalLoad;
  for (const dir of sandboxes) fs.rmSync(dir, { recursive: true, force: true });
});

/** Cria a árvore `{ 'caminho/relativo.md': 'conteúdo' }`. O prefixo tem espaços de propósito. */
function sandbox(files) {
  const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'mdd escopo ')));
  sandboxes.push(base);
  for (const [name, content] of Object.entries(files)) {
    const full = path.join(base, name);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  return base;
}

function environment(projects) {
  return JSON.stringify({ devProjects: projects });
}

function snapshot(dir) {
  return fs.readdirSync(dir, { recursive: true }).map(String).sort().map(name => {
    const full = path.join(dir, name);
    return fs.statSync(full).isFile() ? `${name}:${fs.readFileSync(full, 'utf8')}` : name;
  });
}

function loadExtension({ folders, settings = {}, state = {}, language = 'pt-br', pick = items => items[0] }) {
  const log = { warnings: [], errors: [], status: [], opened: [], picks: [], bar: [], clipboard: undefined };
  const commands = new Map();
  const memento = new Map(Object.entries(state));
  const disposable = { dispose() {} };
  const subscribe = () => disposable;
  const toFolders = list => list.map(f => ({ name: path.basename(f), uri: { fsPath: f } }));
  class EventEmitter { constructor() { this.event = subscribe; } fire() {} dispose() {} }
  class Value { constructor(value) { this.value = value; } }
  const workspace = {
    workspaceFolders: toFolders(folders),
    isTrusted: true,
    getConfiguration: () => ({
      get: (key, fallback) => (key in settings ? settings[key] : fallback),
      update: async (key, value) => { settings[key] = value; }
    }),
    onDidChangeConfiguration: subscribe, onDidSaveTextDocument: subscribe, onDidCloseTextDocument: subscribe,
    onDidGrantWorkspaceTrust: subscribe, onDidChangeWorkspaceFolders: subscribe,
    createFileSystemWatcher: () => ({ onDidCreate: subscribe, onDidChange: subscribe, onDidDelete: subscribe, dispose() {} }),
    openTextDocument: async uri => ({ uri })
  };
  const fake = {
    workspace, EventEmitter,
    window: {
      showWarningMessage: async message => { log.warnings.push(message); },
      showErrorMessage: async message => { log.errors.push(message); },
      showInformationMessage: async () => undefined,
      setStatusBarMessage: message => { log.status.push(message); return disposable; },
      showQuickPick: async items => { log.picks.push(items); return pick(items); },
      showTextDocument: async doc => { log.opened.push(doc.uri.fsPath); },
      createStatusBarItem: () => { const item = { show() {}, hide() {}, dispose() {} }; log.bar.push(item); return item; },
      createTreeView: () => ({ dispose() {} }), registerTreeDataProvider: subscribe,
      createOutputChannel: () => ({ appendLine() {}, dispose() {} }),
      onDidCloseTerminal: subscribe, onDidChangeActiveTextEditor: subscribe,
      withProgress: async (_options, run) => run(), tabGroups: { all: [], close: async () => true }
    },
    commands: {
      registerCommand: (id, run) => { commands.set(id, run); return disposable; },
      executeCommand: async () => undefined
    },
    env: { language, clipboard: { writeText: async text => { log.clipboard = text; } } },
    extensions: { getExtension: () => undefined },
    tasks: { onDidEndTask: subscribe, onDidStartTask: subscribe, onDidEndTaskProcess: subscribe, taskExecutions: [] },
    Uri: { file: p => ({ fsPath: p }) },
    Disposable: { from: subscribe },
    ConfigurationTarget: { Global: 1, Workspace: 2 }, StatusBarAlignment: { Left: 1, Right: 2 },
    ViewColumn: { Active: -1, One: 1 }, ProgressLocation: { Notification: 15, Window: 10 },
    TreeItemCollapsibleState: { None: 0, Collapsed: 1, Expanded: 2 },
    TreeItem: Value, ThemeIcon: Value, ThemeColor: Value, MarkdownString: Value,
    TabInputText: Value, TabInputCustom: Value, TabInputWebview: Value, RelativePattern: Value
  };
  Module._load = function (request, parent, isMain) {
    if (request === 'vscode') return fake;
    if (request === 'child_process' && parent?.filename.startsWith(OUT)) {
      const fail = (...args) => { args.at(-1)(new Error('processos bloqueados no teste'), '', ''); };
      return { execFile: fail, exec: fail, spawn: () => { throw new Error('processos bloqueados no teste'); }, spawnSync: () => ({ status: 1 }) };
    }
    return originalLoad.call(this, request, parent, isMain);
  };
  for (const id of Object.keys(require.cache)) if (id.startsWith(OUT)) delete require.cache[id];

  const store = {
    get: (key, fallback) => (memento.has(key) ? memento.get(key) : fallback),
    update: async (key, value) => { memento.set(key, value); }
  };
  const context = { workspaceState: store, globalState: store, subscriptions: [] };
  const from = name => require(path.join(OUT, 'providers', `${name}.js`));
  const scope = from('sddScopeManager').SddScopeManager;
  from('localizationManager').LocalizationManager.initialize(context, () => {});
  scope.initialize(context);
  return {
    log, settings, scope, from,
    openFolders: (...next) => { workspace.workspaceFolders = toFolders(next); },
    bridge: from('agentBridgeManager').AgentBridgeManager,
    /** Ativa a extensão de verdade e executa o comando registrado. */
    async command(id) {
      require(path.join(OUT, 'extension.js')).activate(context);
      try {
        await commands.get(id)();
        await new Promise(resolve => setImmediate(resolve));
      } finally {
        for (const item of context.subscriptions.splice(0)) item?.dispose?.();
      }
      return log.bar.map(item => item.text).find(text => text?.includes('MDD:'));
    }
  };
}

const refuseOpen = async file => assert.fail(`não deve abrir ${file}`);

test('ambas as árvores: só memory/ é lida, mesmo quando o arquivo existe apenas em sdd/', () => {
  const base = sandbox({ [`${CORE}/memory/human-requests/CURRENT.md`]: 'x', [`${CORE}/sdd/SPEC.md`]: 'legado' });
  const ext = loadExtension({ folders: [path.join(base, CORE)] });
  assert.equal(ext.scope.getActiveSddRoot(), path.join(base, CORE, 'memory'));
  assert.equal(ext.scope.resolveSddFile('memory/SPEC.md'), undefined);
});

test('só sdd/: orienta migração em toda ação e nada é escrito', async () => {
  const base = sandbox({
    [`${CORE}/sdd/human-requests/CURRENT.md`]: '[req-001.md](req-001.md)\n* **Topologia de Agentes**: `triade`\n',
    [`${CORE}/sdd/human-requests/req-001.md`]: 'legado',
    [`${CORE}/sdd/04-memory-engineering-execution.md`]: 'l\n'.repeat(400)
  });
  const root = path.join(base, CORE);
  const before = snapshot(base);
  const ext = loadExtension({ folders: [root] });
  assert.equal(ext.scope.getActiveSddRoot(), undefined);

  await ext.bridge.copyExecutorPrompt();
  await ext.bridge.recordTerminalHandoff(refuseOpen);
  await ext.from('gardeningManager').GardeningManager.createGardeningRequest(refuseOpen);
  await ext.from('sddBrowserManager').SddBrowserManager.browseDirectory('human-requests', 't', refuseOpen);
  await ext.from('backlogManager').BacklogManager.browse(refuseOpen);
  await ext.from('mddConflictsManager').MddConflictsManager.open();
  assert.equal(await ext.from('mddBootstrapManager').MddBootstrapManager.initializeProject(), false);
  await ext.from('modesManager').ModesManager.setTopology('duplo');

  assert.equal(ext.log.clipboard, undefined);
  assert.deepEqual(ext.log.errors, []);
  assert.equal(ext.log.warnings.length, 7);
  for (const message of ext.log.warnings) {
    assert.ok(message.includes('--migrate-sdd'), message);
    assert.ok(message.includes(root), message);
  }
  assert.deepEqual(snapshot(base), before);
});

test('sem nenhuma árvore: orienta inicialização nos dois idiomas e nada é escrito', async () => {
  const base = sandbox({ [`${CORE}/README.md`]: 'x' });
  const before = snapshot(base);
  for (const [language, expected] of [['pt-br', /Inicializar MDD neste Projeto/], ['en', /Initialize MDD in this Project/]]) {
    const ext = loadExtension({ folders: [path.join(base, CORE)], language });
    await ext.bridge.copyExecutorPrompt();
    await ext.bridge.recordTerminalHandoff(refuseOpen);
    await ext.bridge.notifyArchitect(refuseOpen);
    assert.equal(ext.log.warnings.length, 3);
    for (const message of ext.log.warnings) assert.match(message, expected);
  }
  assert.deepEqual(snapshot(base), before);
});

test('escopo escolhido sem memória não troca para outra pasta aberta e segue visível na lista', () => {
  for (const legacy of [true, false]) {
    const base = sandbox({
      [`${CORE}/memory/human-requests/CURRENT.md`]: 'core',
      [`alvo/${legacy ? 'sdd/' : ''}README.md`]: 'x',
      'outra/memory/human-requests/CURRENT.md': 'outra'
    });
    const env = path.join(base, CORE, 'dev-environment/data/environment.json');
    fs.mkdirSync(path.dirname(env), { recursive: true });
    fs.writeFileSync(env, environment({ alvo: { name: 'Alvo', path: path.join(base, 'alvo', 'gestor') } }));

    const ext = loadExtension({
      folders: [path.join(base, CORE), path.join(base, 'outra')], settings: { 'sdd.scopeId': 'project:alvo' }
    });
    assert.equal(ext.scope.getActiveSddRoot(), undefined);
    assert.match(ext.scope.getScopeLabel(), /Alvo/);
    assert.equal(ext.bridge.getActiveRequestFile(), undefined);
    assert.ok(ext.scope.getAvailableScopes().some(s => s.id === 'project:alvo'));
    assert.equal(ext.settings['sdd.scopeId'], 'project:alvo', 'a preferência do usuário é preservada');
  }
});

test('raiz é escolhida antes do estado: sdd/ na primeira candidata não cede a memory/ de outra', () => {
  const base = sandbox({ 'um/conn2flow/sdd/SPEC.md': 'legado', 'dois/conn2flow/memory/SPEC.md': 'outra cópia' });
  const ext = loadExtension({ folders: [path.join(base, 'um', CORE), path.join(base, 'dois', CORE)], settings: { 'sdd.scopeId': 'core' } });
  assert.equal(ext.scope.getActiveSddRoot(), undefined);
});

test('escopo persistido que sumiu do workspace é informado, sem assumir o Core', () => {
  const base = sandbox({ [`${CORE}/memory/human-requests/CURRENT.md`]: 'core' });
  const ext = loadExtension({ folders: [path.join(base, CORE)], state: { 'conn2flow.sdd.scopeId': 'project:sumiu' } });
  assert.equal(ext.scope.getActiveSddRoot(), undefined);
  assert.match(ext.scope.getScopeLabel(), /sumiu/);
});

test('troca de raiz segue a seleção do operador, com espaços e mesma REQ nos dois projetos', async () => {
  const base = sandbox({
    'meu app/memory/human-requests/CURRENT.md': '[req-007.md](req-007.md)', 'meu app/memory/human-requests/req-007.md': 'app sete',
    'segundo app/memory/human-requests/CURRENT.md': '[req-007.md](req-007.md)', 'segundo app/memory/human-requests/req-007.md': 'segundo sete'
  });
  const first = path.join(base, 'meu app');
  const second = path.join(base, 'segundo app');
  const ext = loadExtension({ folders: [first], pick: items => items.find(i => `${i.label}${i.detail}`.includes('segundo app')) });
  assert.equal(ext.bridge.getActiveRequestFile().content, 'app sete');

  ext.openFolders(first, second);
  assert.equal(ext.scope.getActiveSddRoot(), path.join(first, 'memory'));
  await ext.scope.selectScope();
  assert.equal(ext.scope.getActiveSddRoot(), path.join(second, 'memory'));
  assert.equal(ext.bridge.getActiveRequestFile().content, 'segundo sete');

  // Nova janela: a escolha persistida volta; se a pasta sai do workspace, nada é trocado em silêncio.
  const reopened = loadExtension({ folders: [first, second], settings: ext.settings });
  assert.equal(reopened.scope.getActiveSddRoot(), path.join(second, 'memory'));
  reopened.openFolders(first);
  assert.equal(reopened.scope.getActiveSddRoot(), undefined);
});

test('projeto aberto sozinho não cai no Core vizinho', () => {
  const base = sandbox({ [`${CORE}/memory/human-requests/CURRENT.md`]: 'core', 'app/memory/human-requests/CURRENT.md': 'app' });
  const ext = loadExtension({ folders: [path.join(base, 'app')] });
  assert.equal(ext.scope.getActiveSddRoot(), path.join(base, 'app', 'memory'));
});

test('ponteiro segue a pasta do link quando a mesma REQ existe em várias pastas', async () => {
  const requests = `${CORE}/memory/human-requests`;
  const base = sandbox({
    [`${requests}/CURRENT.md`]: '# Atual\n\n[REQ-118](infra%20agentes/req-118.md) em curso\n\n## Histórico\n\n* **Ponteiro anterior**: [req-108.md](req-108.md)\n',
    [`${requests}/infra agentes/req-118.md`]: 'infra', [`${requests}/kanban/req-118.md`]: 'kanban', [`${requests}/req-108.md`]: 'antiga'
  });
  const ext = loadExtension({ folders: [path.join(base, CORE)], state: CODE_VIEW });
  const active = ext.bridge.getActiveRequestFile();
  assert.equal(active.content, 'infra');
  assert.equal(active.pointer, 'infra agentes/req-118.md');
  assert.equal(active.fullPath, path.join(base, requests, 'infra agentes', 'req-118.md'));

  await ext.bridge.copyExecutorPrompt();
  assert.ok(ext.log.clipboard.includes(`(<${path.join(base, requests, 'CURRENT.md')}>)`), 'link com espaço precisa de <>');
  assert.doesNotMatch(ext.log.clipboard, /\{\w+\}|[\\/]sdd[\\/]/);
  assert.match(await ext.command('conn2flow.sdd.openCurrent'), /REQ-118/);
});

test('várias REQs ativas no bloco do topo: prompt e barra indicam todas, sem escolher uma', async () => {
  const requests = `${CORE}/memory/human-requests`;
  const content = '# C\n\n## Onda\n\n[REQ-115](infra/req-115.md), [REQ-118](infra/req-118.md)\n\n## Antes\n\n[req-108.md](req-108.md)\n';
  const base = sandbox({
    [`${requests}/CURRENT.md`]: content, [`${requests}/infra/req-115.md`]: 'corpo 115',
    [`${requests}/infra/req-118.md`]: 'corpo 118', [`${requests}/req-108.md`]: 'corpo 108'
  });
  const ext = loadExtension({ folders: [path.join(base, CORE)], state: CODE_VIEW });
  const active = ext.bridge.getActiveRequestFile();
  assert.equal(active.pointer, 'CURRENT.md');
  assert.equal(active.content, content);

  await ext.bridge.copyExecutorPrompt();
  assert.match(ext.log.clipboard, /CURRENT\.md[^\n]*REQ-115, REQ-118/);
  assert.doesNotMatch(ext.log.clipboard, /corpo 1/);
  const bar = await ext.command('conn2flow.sdd.openCurrent');
  assert.match(bar, /REQ-115, REQ-118/);
});

test('ponteiro ambíguo, ausente, histórico, quebrado ou externo cai no próprio CURRENT.md', () => {
  const later = '\n\n## Outra\n\n[req-108.md](req-108.md)\n';
  const cases = {
    'nome sem pasta em duas pastas': '[req-118.md]',
    'sem ponteiro': '# Nada ativo\n',
    'só histórico': '# Atual\n\n## Histórico\n\n### Rodada\n\n[req-108.md](req-108.md)\n',
    'quebrado': `[req-999.md](req-999.md)${later}`,
    'externo': `[REQ-191](../../../outro/memory/human-requests/req-191.md)${later}`
  };
  const requests = `${CORE}/memory/human-requests`;
  for (const [name, content] of Object.entries(cases)) {
    const base = sandbox({
      [`${requests}/CURRENT.md`]: content, [`${requests}/a/req-118.md`]: 'a', [`${requests}/b/req-118.md`]: 'b',
      [`${requests}/req-108.md`]: 'antiga', 'outro/memory/human-requests/req-191.md': 'outro projeto'
    });
    const active = loadExtension({ folders: [path.join(base, CORE)] }).bridge.getActiveRequestFile();
    assert.equal(active.pointer, 'CURRENT.md', name);
    assert.equal(active.content, content, name);
  }
});

test('link antigo para sdd/ dentro do projeto é lido somente em memory/', () => {
  const base = sandbox({
    [`${CORE}/memory/human-requests/req-023.md`]: 'migrada', [`${CORE}/sdd/human-requests/req-023.md`]: 'legado'
  });
  const legacy = pathToFileURL(path.join(base, CORE, 'sdd/human-requests/req-023.md')).href;
  fs.writeFileSync(path.join(base, CORE, 'memory/human-requests/CURRENT.md'), `- Active: [req-023.md](${legacy})\n- Anterior: [req-022.md](x/req-022.md)`);
  const active = loadExtension({ folders: [path.join(base, CORE)] }).bridge.getActiveRequestFile();
  assert.equal(active.content, 'migrada');
});

test('sem CURRENT.md: informa o caminho esperado, não lê outra pasta nem inicia agente', async () => {
  const base = sandbox({
    [`${CORE}/memory/SPEC.md`]: 'x', [`${CORE}/sdd/human-requests/CURRENT.md`]: 'legado',
    'outra/memory/human-requests/CURRENT.md': 'outra'
  });
  const ext = loadExtension({
    folders: [path.join(base, CORE), path.join(base, 'outra')], pick: items => items.find(i => i.action === 'cli')
  });
  assert.equal(ext.bridge.getActiveRequestFile(), undefined);
  await ext.bridge.copyExecutorPrompt();
  await ext.bridge.launchClaudeGoal(() => assert.fail('não deve iniciar'));
  assert.equal(ext.log.errors.length, 2);
  for (const message of ext.log.errors) {
    assert.ok(message.includes(path.join(base, CORE, 'memory', 'human-requests', 'CURRENT.md')), message);
  }
});

test('atalhos CURRENT, SPEC e checklist abrem memory/ e nunca outro repositório', async () => {
  const base = sandbox({
    [`${CORE}/memory/human-requests/CURRENT.md`]: 'c', [`${CORE}/memory/SPEC.md`]: 's',
    [`${CORE}/sdd/validation/VALIDATION-CHECKLIST.md`]: 'legado',
    'conn2flow-ai-workspace/memory/validation/VALIDATION-CHECKLIST.md': 'outro repositório'
  });
  for (const [command, file] of [['openCurrent', 'human-requests/CURRENT.md'], ['openSpec', 'SPEC.md'], ['openChecklist', undefined]]) {
    const ext = loadExtension({ folders: [path.join(base, CORE)], state: CODE_VIEW });
    await ext.command(`conn2flow.sdd.${command}`);
    assert.deepEqual(ext.log.opened, file ? [path.join(base, CORE, 'memory', file)] : []);
    if (!file) assert.ok(ext.log.errors.some(m => m.includes('memory/validation/VALIDATION-CHECKLIST.md')), ext.log.errors.join());
  }
});

test('atalho em projeto só com sdd/ orienta migração e não abre o legado', async () => {
  const base = sandbox({ [`${CORE}/sdd/SPEC.md`]: 'legado' });
  const ext = loadExtension({ folders: [path.join(base, CORE)], state: CODE_VIEW });
  await ext.command('conn2flow.sdd.openSpec');
  assert.deepEqual(ext.log.opened, []);
  assert.ok(ext.log.warnings.some(m => m.includes('--migrate-sdd')));
});

test('navegador lista pastas temáticas e distingue a mesma REQ', async () => {
  const requests = `${CORE}/memory/human-requests`;
  const base = sandbox({
    [`${requests}/a/req-118.md`]: 'a', [`${requests}/b/req-118.md`]: 'b',
    [`${requests}/archive/req-001.md`]: 'arquivada', [`${requests}/CURRENT.md`]: 'c'
  });
  const ext = loadExtension({ folders: [path.join(base, CORE)], pick: items => items.find(i => i.label.includes('b/req-118.md')) });
  let opened;
  await ext.from('sddBrowserManager').SddBrowserManager.browseDirectory('human-requests', 't', async file => { opened = file; });
  assert.equal(opened, 'memory/human-requests/b/req-118.md');
  assert.equal(ext.log.picks[0].length, 3);
  assert.ok(ext.log.picks[0].every(i => !i.description.includes('sdd/')));
});

test('requisição de gardening numera após as pastas temáticas e preserva o CURRENT.md', async () => {
  const requests = `${CORE}/memory/human-requests`;
  const base = sandbox({
    [`${requests}/CURRENT.md`]: '[REQ-118](infra/req-118.md) em curso\n', [`${requests}/infra/req-118.md`]: 'x',
    [`${requests}/archive/original/req-130.md`]: 'x', [`${requests}/req-003.md`]: 'x',
    [`${CORE}/memory/04-memory-engineering-execution.md`]: 'l\n'.repeat(400)
  });
  const ext = loadExtension({ folders: [path.join(base, CORE)] });
  let opened;
  await ext.from('gardeningManager').GardeningManager.createGardeningRequest(async file => { opened = file; });
  assert.equal(opened, 'memory/human-requests/req-131.md');
  const body = fs.readFileSync(path.join(base, CORE, opened), 'utf8');
  assert.match(body, /mdd-memory-gardening/);
  assert.doesNotMatch(body, /sdd[/-]/);
  assert.ok(fs.readFileSync(path.join(base, requests, 'CURRENT.md'), 'utf8').includes('[REQ-118](infra/req-118.md) em curso'));
  assert.equal(ext.bridge.getActiveRequestFile().pointer, 'req-131.md');
});

test('gardening em memória saudável não cria pasta nem arquivo', async () => {
  const base = sandbox({ [`${CORE}/memory/04-memory-engineering-execution.md`]: 'curta' });
  const before = snapshot(base);
  const ext = loadExtension({ folders: [path.join(base, CORE)] });
  await ext.from('gardeningManager').GardeningManager.createGardeningRequest(refuseOpen);
  assert.deepEqual(snapshot(base), before);
});

test('handoff nasce e abre em memory/ com a identidade da raiz selecionada', async () => {
  const base = sandbox({ [`${CORE}/memory/human-requests/CURRENT.md`]: 'c', [`${CORE}/sdd/handoffs/CURRENT-HANDOFF.md`]: 'legado' });
  const ext = loadExtension({ folders: [path.join(base, CORE)] });
  let opened;
  await ext.bridge.recordTerminalHandoff(async file => { opened = file; });
  assert.equal(opened, 'memory/handoffs/CURRENT-HANDOFF.md');
  assert.ok(fs.readFileSync(path.join(base, CORE, opened), 'utf8').includes(path.join(base, CORE, 'memory')));
});

test('modos são gravados somente no CURRENT.md de memory/ da raiz selecionada', async () => {
  const line = '* **Topologia de Agentes**: `triade`\n';
  const base = sandbox({ [`${CORE}/memory/human-requests/CURRENT.md`]: line, [`${CORE}/sdd/human-requests/CURRENT.md`]: line });
  const ext = loadExtension({ folders: [path.join(base, CORE)] });
  await ext.from('modesManager').ModesManager.setTopology('duplo');
  assert.match(fs.readFileSync(path.join(base, CORE, 'memory/human-requests/CURRENT.md'), 'utf8'), /`dupla`/);
  assert.equal(fs.readFileSync(path.join(base, CORE, 'sdd/human-requests/CURRENT.md'), 'utf8'), line);
});

test('release lê o lote em memory/ e o MDD Client não assume a matriz por falta de escopo', () => {
  const matrix = 'conn2flow-ai-workspace';
  const base = sandbox({
    [`${matrix}/memory/human-requests/CURRENT.md`]: 'BATCH-120', [`${matrix}/sdd/human-requests/CURRENT.md`]: 'BATCH-001',
    [`${CORE}/README.md`]: 'x'
  });
  const ext = loadExtension({ folders: [path.join(base, CORE)] });
  assert.equal(ext.from('releaseManager').ReleaseManager.activeBatch(), 'BATCH-120');
  assert.equal(ext.from('mddHubManager').MddHubManager.buildSpec('mdd-client'), undefined);
  assert.equal(ext.log.warnings.length, 1);
});

/** Dispara o início do agente e devolve o texto enviado ao terminal. */
async function launch(ext) {
  const sent = [];
  await ext.bridge.launchClaudeGoal(command => sent.push(command));
  return sent;
}
// Os dois testes seguintes tiram `base` do comando: o sufixo sorteado da pasta temporária pode conter `INJ`.
const pickAction = action => items => items.find(item => item.action === action);

test('comando do agente nunca leva ao terminal texto livre do CURRENT.md', async () => {
  const requests = `${CORE}/memory/human-requests`;
  const payloads = ['x$(echo%20INJ%29', 'x%60echo%20INJ%60', 'y%22;echo%20INJ;%22', 'x;INJ', 'x&INJ', 'x%0AINJ', 'x%0D%0AINJ', 'x|INJ', 'x%25INJ%25'];
  for (const payload of payloads) {
    const single = `[a](${payload}/req-1.md)`;
    for (const content of [single, `${single} [b](ok/req-2.md)`, `${single} [b](${payload}2/req-1.md)`]) {
      const base = sandbox({ [`${requests}/CURRENT.md`]: content });
      for (const action of ['cli', 'npx']) {
        const [command, ...rest] = await launch(loadExtension({ folders: [path.join(base, CORE)], pick: pickAction(action) }));
        assert.deepEqual(rest, []);
        assert.match(command, /^(?:claude|npx -y @anthropic-ai\/claude-code) "[^"$`%!\r\n]*"$/);
        assert.doesNotMatch(command.replaceAll(base, ''), /INJ/, content);
      }
    }
  }
});

test('uma REQ em pasta existente com metacaracteres vai ao terminal só pelo rótulo', async () => {
  const requests = `${CORE}/memory/human-requests`;
  for (const folder of ['a$(echo INJ)', 'a`INJ`', 'a;INJ', 'a&INJ']) {
    const base = sandbox({ [`${requests}/CURRENT.md`]: `[a](<${folder.replace(')', '%29')}/req-1.md>)`, [`${requests}/${folder}/req-1.md`]: 'corpo' });
    const ext = loadExtension({ folders: [path.join(base, CORE)], pick: pickAction('cli') });
    assert.equal(ext.bridge.getActiveRequestFile().content, 'corpo');
    const [command] = await launch(ext);
    assert.doesNotMatch(command.replaceAll(base, ''), /INJ/);
    assert.match(command, /\(REQ-1\)/);
  }
});

test('pasta temática comum segue identificada no comando do agente', async () => {
  const requests = `${CORE}/memory/human-requests`;
  const base = sandbox({ [`${requests}/CURRENT.md`]: '[a](ação dois/req-118.md)', [`${requests}/ação dois/req-118.md`]: 'corpo' });
  const [command] = await launch(loadExtension({ folders: [path.join(base, CORE)], pick: pickAction('cli') }));
  assert.ok(command.includes('(ação dois/req-118.md)'), command);
  assert.ok(command.includes(path.join(base, CORE)));
});

test('raiz com metacaracteres não inicia o agente e orienta a cópia do prompt', async () => {
  for (const folder of ['app$(echo INJ)', 'app`INJ`', 'app;INJ', 'app&INJ', 'app%INJ%']) {
    const base = sandbox({ [`${folder}/memory/human-requests/CURRENT.md`]: 'c' });
    const ext = loadExtension({ folders: [path.join(base, folder)], pick: pickAction('cli') });
    assert.deepEqual(await launch(ext), []);
    assert.equal(ext.log.errors.length, 1);
  }
});

test('comandos c2f recusam identificador de projeto com metacaracteres', () => {
  const base = sandbox({ [`${CORE}/cli/c2f.php`]: 'x' });
  const { coreCliRequest } = loadExtension({ folders: [path.join(base, CORE)] }).from('coreCli');
  for (const id of ['a;INJ', 'a$(INJ)', 'a`INJ`', 'a&INJ', 'a"INJ', 'a\nINJ', 'a|INJ']) {
    assert.equal(coreCliRequest({ command: 'project:deploy', project: id }), undefined, id);
  }
});

test('barra encurta REQs de outro repositório e o prompt copiado mantém o caminho', async () => {
  const external = '../../../outro-repositorio/memory/human-requests/pasta-tematica/req-191-nome-bem-comprido.md';
  const base = sandbox({ [`${CORE}/memory/human-requests/CURRENT.md`]: `[a](${external}) [b](a/req-191.md) [c](req-2.md)` });
  const ext = loadExtension({ folders: [path.join(base, CORE)], state: CODE_VIEW });
  await ext.bridge.copyExecutorPrompt();
  assert.ok(ext.log.clipboard.includes(external));
  assert.match(await ext.command('conn2flow.sdd.openCurrent'), /MDD: REQ-191 ×2, REQ-2$/);
});

test('pasta homônima em outro caminho não herda a escolha do operador', async () => {
  const base = sandbox({ 'a/app/memory/SPEC.md': 'a', 'b/app/memory/SPEC.md': 'b', 'outra/memory/SPEC.md': 'c' });
  const [first, second, other] = ['a/app', 'b/app', 'outra'].map(name => path.join(base, name));
  const ext = loadExtension({ folders: [first, other], pick: items => items.find(item => item.label.includes('app')) });
  await ext.scope.selectScope();
  assert.equal(ext.scope.getActiveSddRoot(), path.join(first, 'memory'));
  assert.ok(!ext.settings['sdd.scopeId'].includes(base), 'settings.json não recebe caminho da máquina');
  ext.openFolders(second, other);
  assert.equal(ext.scope.getActiveSddRoot(), undefined);
  assert.match(ext.scope.getScopeLabel(), /app$/);
  ext.openFolders(first, second);
  assert.equal(ext.scope.getActiveSddRoot(), path.join(first, 'memory'));
});
