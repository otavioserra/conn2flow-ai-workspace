require('./support/processGuard.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
const { accepted } = require('./support/singleUse.cjs');

/**
 * REQ-120: o texto do release chega ao CLI exatamente como foi digitado.
 * REQ-126: a tarefa é interceptada em `executeTask`, e o teste confere arquivo e
 * argumentos. O PHP e o Git são arquivos vazios em pasta temporária, o Core vizinho
 * nunca é procurado e nenhum processo é iniciado.
 */
const OUT = path.resolve(__dirname, '../out');
const WINDOWS = process.platform === 'win32';
const originalLoad = Module._load;
const sandboxes = [];
const PHP = path.join('php', WINDOWS ? 'php.exe' : 'php');
const pathKey = Object.keys(process.env).find(name => name.toUpperCase() === 'PATH');
const originalPath = process.env[pathKey];

const MESSAGES = {
  'apóstrofo reto': "it's d'água",
  'apóstrofos tipográficos': '\u2018a\u2019 \u201Ab\u201B l\u2019eau',
  'aspas retas e tipográficas': 'diz "oi" e \u201Ctchau\u201D',
  'aspas no fim': 'fecha "aqui"',
  'barra antes de aspas': 'a\\"b c\\\\"d',
  'barra invertida final': 'C:\\pasta com espaço\\',
  'barra final sem espaço': 'C:\\pasta\\',
  'cifrão e crase': '$HOME $(echo x) `echo y` $1',
  'variável do VS Code': '${workspaceFolder} ${env:USERNAME}',
  'operadores de shell': 'a; b && c | d > e < f & g # h',
  'percentual, circunflexo e exclamação': '100% %PATH% ^x !y!',
  'Unicode': 'ação 日本 🚀 e\u0301',
  'espaços internos': 'a   b\tc',
  'inteira entre aspas': '"Versão nova aqui"',
  'fecha aspas e injeta': "x'; echo INJETADO; '",
  'fecha aspas tipográficas e injeta': 'x\u2019; echo INJETADO; \u2018'
};

test.afterEach(() => { process.env[pathKey] = originalPath; });
test.after(() => {
  Module._load = originalLoad;
  for (const dir of sandboxes) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

/** Core falso, com o PHP falso como único item do PATH. */
function core() {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'release args ')));
  sandboxes.push(base);
  const root = path.join(base, 'conn2flow');
  const files = {
    'cli/c2f.php': '', 'c2f': '', [PHP]: '',
    'gestor/config.php': "<?php $_GESTOR['versao'] = '1.0.0';\n",
    'gestor-instalador/index.php': "<?php $_GESTOR_INSTALADOR['versao'] = '1.0.0';\n",
    'README.md': 'v1.0.0 instalador-v1.0.0\n', 'README-PT-BR.md': 'v1.0.0 instalador-v1.0.0\n', 'CHANGELOG.md': '[1.0.0]\n',
    '.github/workflows/release-gestor.yml': 'name: x\non:\n  push:\n',
    '.github/workflows/release-instalador.yml': 'name: x\non:\n  push:\n'
  };
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), content, { mode: 0o755 });
  }
  process.env[pathKey] = path.join(root, 'php');
  return root;
}

/** Respostas fixas de git e gh: o release fica liberado sem tocar em repositório algum. */
function execFile(file, args, _options, callback) {
  const text = args.join(' ');
  let stdout = '';
  if (file === 'gh' && text.startsWith('repo view')) stdout = JSON.stringify({ viewerPermission: 'ADMIN', url: 'https://github.com/acme/x' });
  else if (file === 'gh' && text.startsWith('run list')) stdout = '[]';
  else if (text.includes('symbolic-ref')) stdout = 'main\n';
  else if (text.includes('remote get-url')) stdout = 'https://github.com/acme/x.git\n';
  callback(null, { stdout, stderr: '' });
}

async function execute(root, shellName, tagMessage, commitMessage, product = 'manager', terminalName = undefined) {
  const log = { tasks: [], warnings: [], errors: [], processes: [] };
  const listeners = [];
  const disposable = { dispose() {} };
  class ShellExecution { constructor(commandLine, options) { Object.assign(this, { commandLine, options }); } }
  class ProcessExecution { constructor(file, args, options) { Object.assign(this, { file, args, options }); } }
  const fake = {
    ShellExecution, ProcessExecution,
    Task: class { constructor(definition, scope, name, source, execution) { Object.assign(this, { definition, scope, name, source, execution }); } },
    TaskScope: { Workspace: 2 }, TaskRevealKind: { Always: 1 }, TaskPanelKind: { Dedicated: 2 }, ProgressLocation: { Notification: 15 },
    EventEmitter: class { constructor() { this.event = () => disposable; } fire() {} },
    env: { language: 'pt-br' },
    commands: { executeCommand: async () => undefined },
    workspace: { workspaceFolders: [{ uri: { fsPath: root } }], isTrusted: true, onDidChangeConfiguration: () => disposable, getConfiguration: () => ({ get: (key, fallback) => (key === 'windows' ? shellName : fallback) }) },
    window: {
      activeTerminal: terminalName && { name: terminalName },
      showWarningMessage: async (message, options, ...items) => { log.warnings.push(message); return options?.modal ? items[0] : undefined; },
      showErrorMessage: async message => { log.errors.push(message); },
      setStatusBarMessage: () => disposable,
      withProgress: async (_options, run) => run({ report() {} })
    },
    tasks: {
      onDidEndTaskProcess: listener => { listeners.push(listener); return disposable; },
      onDidEndTask: () => disposable,
      executeTask: async task => { log.tasks.push(accepted(task)); setImmediate(() => listeners.forEach(listener => listener({ execution: { task }, exitCode: 0 }))); }
    }
  };
  Module._load = function (request, parent, isMain) {
    if (request === 'vscode') return fake;
    if (request === 'child_process' && parent?.filename.startsWith(OUT)) return { execFile: (file, ...rest) => { log.processes.push(file); execFile(file, ...rest); } };
    return originalLoad.call(this, request, parent, isMain);
  };
  for (const id of Object.keys(require.cache)) if (id.startsWith(OUT)) delete require.cache[id];
  const from = name => require(path.join(OUT, 'providers', `${name}.js`));
  const draft = { product, increment: 'patch', tagMessage, commitMessage, mode: 'manual', documentationFingerprint: '', coreRoot: root };
  const store = { get: (key, fallback) => (key === `conn2flow.release.draft.${product}` ? draft : fallback), update: async () => {} };
  const context = { workspaceState: store, globalState: store, subscriptions: [] };
  from('localizationManager').LocalizationManager.initialize(context, () => {});
  from('releaseManager').ReleaseManager.initialize(context);
  await from('releaseManager').ReleaseManager.execute(product, new (from('commandRunner').CommandRunner)());
  return log;
}

/** Programa que o PHP executa quando os argumentos seguem em Base64. Conferido com PHP real na REQ-120. */
const RESTORE = "$argv=array_merge(['cli/c2f.php'],array_map('base64_decode',array_slice($argv,1)));$argc=count($argv);require './cli/c2f.php';";

/** Confere arquivo, pasta e transporte da tarefa e devolve o que o CLI receberia. */
function delivered(log, root) {
  assert.equal(log.tasks.length, 1, log.warnings.join('\n'));
  const { execution } = log.tasks[0];
  assert.equal(execution.commandLine, undefined, 'comando entregue a um shell');
  assert.equal(execution.file, path.join(root, PHP));
  assert.equal(execution.options.cwd, root);
  for (const value of execution.args.filter(item => item !== RESTORE)) {
    // Medido em host real: o VS Code troca `${...}` em qualquer tarefa, e o terminal dele
    // parte nos espaços o argumento que começa e termina com aspas.
    assert.doesNotMatch(value, /\$\{/, 'argumento seria alterado pelo VS Code');
    assert.doesNotMatch(value, /^".*[ \t].*"$/s, 'argumento seria partido pelo terminal do VS Code');
  }
  if (execution.args[0] !== '-r') {
    assert.equal(execution.args[0], 'cli/c2f.php');
    return execution.args.slice(1);
  }
  assert.equal(execution.args[1], RESTORE);
  return execution.args.slice(2).map(value => {
    assert.match(value, /^[A-Za-z0-9+/]+=*$/);
    return Buffer.from(value, 'base64').toString('utf8');
  });
}

for (const shell of ['PowerShell', 'Git Bash', 'Command Prompt']) {
  for (const [title, message] of Object.entries(MESSAGES)) {
    test(`release com perfil ${shell}: ${title}`, async () => {
      const root = core();
      const log = await execute(root, shell, message, message);
      assert.deepEqual(delivered(log, root), ['manager:release', 'patch', message, message, 'manual']);
    });
  }
}

for (const terminalName of ['powershell', 'pwsh', undefined]) {
  test(`release no PowerShell nunca depende de ./c2f: terminal ${terminalName || 'não identificado'}`, async () => {
    const root = core();
    const log = await execute(root, '', 'tag', 'commit', 'manager', terminalName);
    assert.deepEqual(delivered(log, root), ['manager:release', 'patch', 'tag', 'commit', 'manual']);
  });
}

test('release do instalador usa o mesmo transporte', async () => {
  const root = core();
  const message = MESSAGES['apóstrofos tipográficos'];
  const log = await execute(root, 'cmd', message, message, 'installer');
  assert.deepEqual(delivered(log, root), ['installer:release', 'patch', message, message, 'manual']);
});

test('release usa o Bash do Git, e não o do WSL, nos scripts do Core', { skip: !WINDOWS && 'só no Windows' }, async () => {
  const root = core();
  const git = path.join(root, 'Git');
  for (const file of ['cmd/git.exe', 'bin/bash.exe', 'usr/bin/bash.exe']) {
    fs.mkdirSync(path.dirname(path.join(git, file)), { recursive: true });
    fs.writeFileSync(path.join(git, file), '');
  }
  process.env[pathKey] += path.delimiter + path.join(git, 'cmd');
  const log = await execute(root, 'PowerShell', 'tag', 'commit');
  assert.ok(log.tasks[0].execution.options.env[pathKey].startsWith(path.join(git, 'bin') + path.delimiter));
});

test('mensagem iniciada por hífen não inicia o release', async () => {
  for (const [tag, commit] of [['-x', 'ok'], ['ok', '--mode=manual']]) {
    const log = await execute(core(), 'bash', tag, commit);
    assert.equal(log.tasks.length, 0);
    assert.match(log.warnings.at(-1), /não pode começar com "-"/);
  }
});

const SEPARATORS = ['\n', '\r', '\r\n', '\0', '\v', '\f', '\x1b', '\x7f', '\x85', '\u2028', '\u2029'];

test('quebra de linha, controle ou texto vazio é recusado antes de qualquer processo', async () => {
  const root = core();
  for (const [bad, reason] of [...SEPARATORS.map(value => [`título${value}corpo`, /única linha/]), ['', /está vazio/], ['  \t\u00a0', /está vazio/]]) {
    for (const product of ['manager', 'installer']) {
      for (const [tag, commit, field] of [[bad, 'ok', /tag/i], ['ok', bad, /commit/i]]) {
        const log = await execute(root, 'Git Bash', tag, commit, product);
        const label = `${product} ${JSON.stringify([tag, commit])}`;
        assert.equal(log.tasks.length, 0, label);
        assert.deepEqual(log.processes, [], label);
        assert.equal(log.warnings.length, 1, label);
        assert.match(log.warnings[0], reason, label);
        assert.match(log.warnings[0].split(':')[0], field, label);
      }
    }
  }
});

test('aviso de mensagem recusada existe em português e inglês', () => {
  const { en, ptBR } = require(path.join(OUT, 'localizationCatalog.js'));
  for (const issue of ['blank', 'option', 'control']) {
    const key = `release.messageIssue.${issue}`;
    assert.match(en[key], /^\{field\}: .*The release was not started\.$/);
    assert.match(ptBR[key], /^\{field\}: .*O release não foi iniciado\.$/);
  }
});

test('modo e mensagens nunca trocam de posição: toda mensagem aceita segue em modo manual', async () => {
  const values = [...Object.values(MESSAGES), ...SEPARATORS.map(value => `a${value}b`), '', ' ', '\u00a0', '0', '"', '-x', '\t', 'x \\'];
  let accepted = 0;
  for (const value of values) {
    for (const [product, tag, commit] of [['manager', value, 'commit'], ['manager', 'tag', value], ['installer', 'tag', value]]) {
      const root = core();
      const log = await execute(root, 'Git Bash', tag, commit, product);
      if (!log.tasks.length) continue;
      assert.deepEqual(delivered(log, root), [`${product}:release`, 'patch', tag, commit, 'manual']);
      accepted += 1;
    }
  }
  assert.equal(accepted, (Object.keys(MESSAGES).length + 3) * 3);
});

/** Leitura do texto pelo Bash: só aspas simples, aspas duplas sem expansão e trechos sem efeito. */
function readBash(text) {
  assert.match(text, /^(?:'[^']*'|"'")+$/);
  return text.replace(/'([^']*)'|"'"/g, (_match, plain) => plain ?? "'");
}

/** Leitura pelo PowerShell 5.1 e, em seguida, pelo programa nativo do Windows (regras do CRT). */
function readPowerShell(text) {
  assert.match(text, /^'(?:[^'\u2018-\u201B]|(['\u2018-\u201B])\1)*'$/);
  const raw = text.slice(1, -1).replace(/(['\u2018-\u201B])\1/g, '$1');
  let quotes = 0;
  const spaced = [...raw].some(char => { if (char === '"') quotes += 1; return /\s/.test(char) && quotes % 2 === 0; });
  const line = spaced ? `"${raw}"` : raw;
  let value = '';
  let quoted = false;
  for (let index = 0; index < line.length; index++) {
    const slashes = /^\\*/.exec(line.slice(index))[0].length;
    if (slashes && line[index + slashes] === '"') {
      value += '\\'.repeat(slashes >> 1);
      index += slashes;
      if (slashes % 2) { value += '"'; continue; }
    }
    if (line[index] !== '"') { assert.ok(quoted || !/\s/.test(line[index]), 'argumento partido'); value += line[index]; continue; }
    if (quoted && line[index + 1] === '"') { value += '"'; index += 1; continue; }
    quoted = !quoted;
  }
  return value;
}

for (const [kind, read] of [['bash', readBash], ['powershell', readPowerShell]]) {
  test(`quoteShellArg preserva as mensagens pela regra de leitura do ${kind}`, () => {
    const { quoteShellArg } = require(path.join(OUT, 'releasePolicy.js'));
    for (const [title, message] of Object.entries({ ...MESSAGES, 'várias linhas': 'título\n\ncorpo "x"\nfim' })) {
      assert.equal(read(quoteShellArg(message, kind)), message, title);
    }
  });
}

// O que só um processo real provaria fica pulado e visível: a suíte não executa PHP nem shell (REQ-126).
test('cadeia completa com o CLI do Core até o release.sh', { skip: 'exige PHP, Bash e o CLI do Core; a suíte não os executa' }, () => {});
test('quoteShellArg em PowerShell e Git Bash reais', { skip: 'exige shell real; a regra de leitura é conferida acima' }, () => {});
