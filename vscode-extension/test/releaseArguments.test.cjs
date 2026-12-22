const test = require('node:test');
const assert = require('node:assert/strict');
const childProcess = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

/**
 * REQ-120: o texto do release chega ao CLI exatamente como foi digitado.
 * O consumidor é um `cli/c2f.php` falso que só imprime os argumentos.
 * Nenhum release, tag ou push é executado.
 */
const OUT = path.resolve(__dirname, '../out');
const WINDOWS = process.platform === 'win32';
const originalLoad = Module._load;
const sandboxes = [];
const which = name => (process.env.PATH || process.env.Path || '').split(path.delimiter)
  .map(dir => path.join(dir, WINDOWS ? `${name}.exe` : name)).find(file => fs.existsSync(file));
const PHP = which('php');
// O bash.exe do System32 é o WSL; interessa o que acompanha o Git.
const BASH = WINDOWS
  ? ['C:/Program Files/Git/usr/bin/bash.exe', 'C:/Program Files/Git/bin/bash.exe'].find(file => fs.existsSync(file))
  : which('bash');
const POWERSHELL = WINDOWS ? which('powershell') : undefined;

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

test.after(() => {
  Module._load = originalLoad;
  for (const dir of sandboxes) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

function core() {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'release args ')));
  sandboxes.push(base);
  const root = path.join(base, 'conn2flow');
  const files = {
    'cli/c2f.php': '<?php\ndeclare(strict_types=1);\nnamespace Teste;\nfile_put_contents(__DIR__ . "/argv.json", json_encode(array_map("base64_encode", array_slice($argv, 1))));\n',
    'c2f': '#!/usr/bin/env bash\nphp "$(dirname "$0")/cli/c2f.php" "$@"\n',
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
      executeTask: async task => { log.tasks.push(task); setImmediate(() => listeners.forEach(listener => listener({ execution: { task }, exitCode: 0 }))); }
    }
  };
  Module._load = function (request, parent, isMain) {
    if (request === 'vscode') return fake;
    if (request === 'child_process' && parent?.filename.startsWith(OUT)) return { ...childProcess, execFile: (file, ...rest) => { log.processes.push(file); execFile(file, ...rest); } };
    return originalLoad.call(this, request, parent, isMain);
  };
  for (const id of Object.keys(require.cache)) if (id.startsWith(OUT)) delete require.cache[id];
  const from = name => require(path.join(OUT, 'providers', `${name}.js`));
  const draft = { product, increment: 'patch', tagMessage, commitMessage, mode: 'manual', documentationFingerprint: '' };
  const store = { get: (key, fallback) => (key === `conn2flow.release.draft.${product}` ? draft : fallback), update: async () => {} };
  const context = { workspaceState: store, globalState: store, subscriptions: [] };
  from('localizationManager').LocalizationManager.initialize(context, () => {});
  from('releaseManager').ReleaseManager.initialize(context);
  await from('releaseManager').ReleaseManager.execute(product, new (from('commandRunner').CommandRunner)());
  return log;
}

/** Substituição que o VS Code faz nos argumentos de qualquer tarefa, medida em host real. */
const resolveVariables = (value, root) => value.replace(/\$\{workspaceFolder\}/g, root).replace(/\$\{env:(\w+)\}/g, (_, name) => process.env[name] || '');

/** O terminal do VS Code parte nos espaços o argumento que começa e termina com aspas; medido em host real. */
function assertTerminalKeeps(args) {
  for (const value of args) assert.doesNotMatch(value, /^".*[ \t].*"$/s, 'argumento seria partido pelo terminal do VS Code');
}

function runTask({ execution }, root, shell) {
  if (execution.file) assertTerminalKeeps(execution.args);
  // No Windows, `./c2f` pelo PowerShell ou cmd não executa: abre o diálogo "Abrir com" na tela do operador.
  // A linha é recusada antes de chegar ao shell e conta como falha.
  if (WINDOWS && !execution.file && shell?.file !== BASH) {
    assert.doesNotMatch(execution.commandLine, /(?:^|[\s;&|"'])\.[\\/]c2f(?![.\w])/, 'linha não executada: ./c2f abriria o diálogo "Abrir com"');
  }
  const output = path.join(root, 'cli', 'argv.json');
  fs.rmSync(output, { force: true });
  const result = execution.file
    ? childProcess.spawnSync(execution.file, execution.args.map(value => resolveVariables(value, root)), { cwd: execution.options.cwd, encoding: 'utf8' })
    : childProcess.spawnSync(shell.file, [...shell.args, resolveVariables(execution.commandLine, root)], { cwd: execution.options.cwd, encoding: 'utf8' });
  assert.equal(fs.existsSync(output), true, `consumidor não executado: ${result.stderr}`);
  return JSON.parse(fs.readFileSync(output, 'utf8')).map(value => Buffer.from(value, 'base64').toString('utf8'));
}

const SHELLS = [
  { name: 'PowerShell', file: POWERSHELL, args: ['-NoProfile', '-Command'] },
  { name: 'Git Bash', file: BASH, args: ['-c'] }
];

for (const shell of SHELLS) {
  for (const [title, message] of Object.entries(MESSAGES)) {
    test(`release com perfil ${shell.name}: ${title}`, { skip: !(PHP && shell.file) && 'PHP ou shell ausente' }, async () => {
      const root = core();
      const log = await execute(root, shell.name, message, message);
      assert.equal(log.tasks.length, 1, log.warnings.join('\n'));
      assert.deepEqual(runTask(log.tasks[0], root, shell), ['manager:release', 'patch', message, message, 'manual']);
    });
  }
}

for (const terminalName of ['powershell', 'pwsh', undefined]) {
  test(`release no PowerShell nunca depende de ./c2f: terminal ${terminalName || 'não identificado'}`, { skip: !(PHP && POWERSHELL) && 'PHP ou PowerShell ausente' }, async () => {
    const root = core();
    const log = await execute(root, '', 'tag', 'commit', 'manager', terminalName);
    assert.deepEqual(runTask(log.tasks[0], root, SHELLS[0]), ['manager:release', 'patch', 'tag', 'commit', 'manual']);
  });
}

test('release do instalador usa o mesmo transporte', { skip: !PHP && 'PHP ausente' }, async () => {
  const root = core();
  const message = MESSAGES['apóstrofos tipográficos'];
  const log = await execute(root, 'cmd', message, message, 'installer');
  assert.equal(log.tasks[0].execution.commandLine, undefined);
  assert.deepEqual(runTask(log.tasks[0], root), ['installer:release', 'patch', message, message, 'manual']);
});

test('release usa o Bash do Git, e não o do WSL, nos scripts do Core', { skip: !(WINDOWS && PHP) && 'só no Windows, com PHP' }, async () => {
  const root = core();
  const git = path.join(root, 'Git');
  for (const file of ['cmd/git.exe', 'bin/bash.exe', 'usr/bin/bash.exe']) {
    fs.mkdirSync(path.dirname(path.join(git, file)), { recursive: true });
    fs.writeFileSync(path.join(git, file), '');
  }
  const key = Object.keys(process.env).find(name => name.toUpperCase() === 'PATH');
  const before = process.env[key];
  process.env[key] = [path.dirname(PHP), path.join(git, 'cmd')].join(path.delimiter);
  try {
    const log = await execute(root, 'PowerShell', 'tag', 'commit');
    assert.ok(log.tasks[0].execution.options.env[key].startsWith(path.join(git, 'bin') + path.delimiter));
  } finally {
    process.env[key] = before;
  }
});

test('mensagem iniciada por hífen não inicia o release', { skip: !PHP && 'PHP ausente' }, async () => {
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

/** CLI real do Core, copiado para a pasta temporária; o `release.sh` é falso e só grava o que recebeu. */
const CORE_CLI = path.resolve(__dirname, '../../../conn2flow/cli');

test('cadeia completa: o modo manual nunca chega como automatic', { skip: !(PHP && fs.existsSync(CORE_CLI)) && 'PHP ou Core ausente' }, async t => {
  const root = core();
  const releases = path.join(root, 'ai-workspace', 'en', 'scripts', 'releases');
  const received = path.join(releases, 'recebido.bin');
  fs.cpSync(CORE_CLI, path.join(root, 'cli'), { recursive: true, force: true });
  fs.mkdirSync(releases, { recursive: true });
  for (const name of ['release.sh', 'release-installer.sh']) {
    fs.writeFileSync(path.join(releases, name), '#!/bin/bash\nprintf \'%s\\0\' "${4:-automatic}" "$@" > "$(dirname "$0")/recebido.bin"\n', { mode: 0o755 });
  }
  const values = [...Object.values(MESSAGES), ...SEPARATORS.map(value => `a${value}b`), '', ' ', '\u00a0', '0', '"', '-x', '\t', 'x \\'];
  let delivered = 0;
  for (const value of values) {
    for (const [product, tag, commit] of [['manager', value, 'commit'], ['manager', 'tag', value], ['installer', 'tag', value]]) {
      const log = await execute(root, 'Git Bash', tag, commit, product);
      if (!log.tasks.length) continue;
      const { file, args } = log.tasks[0].execution;
      assertTerminalKeeps(args);
      fs.rmSync(received, { force: true });
      childProcess.spawnSync(file, args.map(item => resolveVariables(item, root)), { cwd: root, windowsHide: true });
      if (!fs.existsSync(received)) continue; // O Core recusou antes do script.
      const [mode, ...rest] = fs.readFileSync(received, 'utf8').split('\0').slice(0, -1);
      assert.equal(mode, 'manual', JSON.stringify([product, tag, commit]));
      assert.equal(rest.length, 4, JSON.stringify([product, tag, commit]));
      delivered += 1;
    }
  }
  t.diagnostic(`${delivered} de ${values.length * 3} combinações chegaram ao release.sh falso, todas em modo manual`);
  assert.ok(delivered >= Object.keys(MESSAGES).length * 3);
});

const consumer = "require('fs').writeFileSync(process.argv[1],JSON.stringify(process.argv.slice(2)))";
for (const shell of SHELLS) {
  test(`quoteShellArg preserva as mensagens em ${shell.name} real`, { skip: !shell.file && 'shell ausente' }, () => {
    const { quoteShellArg } = require(path.join(OUT, 'releasePolicy.js'));
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'quote '));
    sandboxes.push(base);
    const kind = shell.name === 'PowerShell' ? 'powershell' : 'bash';
    const output = path.join(base, 'argv.json');
    const script = path.join(base, 'argv.cjs');
    fs.writeFileSync(script, consumer.replace(/argv\[1\]/, 'argv[2]').replace('slice(2)', 'slice(3)'));
    const wrong = [];
    for (const [title, message] of Object.entries({ ...MESSAGES, 'várias linhas': 'título\n\ncorpo "x"\nfim' })) {
      fs.rmSync(output, { force: true });
      const command = ['node', ...[script, output, message, 'FIM'].map(value => quoteShellArg(value, kind))].join(' ');
      childProcess.spawnSync(shell.file, [...shell.args, command], { encoding: 'utf8' });
      const received = fs.existsSync(output) ? JSON.parse(fs.readFileSync(output, 'utf8')) : undefined;
      if (JSON.stringify(received) !== JSON.stringify([message, 'FIM'])) wrong.push(`${title}: ${JSON.stringify(received)}`);
    }
    assert.deepEqual(wrong, []);
  });
}
