/**
 * REQ-126: trava de processos da suíte, segura por padrão.
 *
 * Todo teste carrega este arquivo na primeira linha, e `npm test` o repete por
 * `--require`. Nenhum processo é iniciado sem uma regra liberada por `permit`, e
 * nenhuma regra aceita `gh`, `ssh`, o Docker do operador ou o CLI do Core. PHP e PowerShell só
 * passam pelo lançador de execução única, com roteiro em pasta temporária. Um shell só passa
 * pela regra `shell`, com um comando que grava uma linha em pasta temporária. Uma recusa
 * faz o arquivo de teste falhar, mesmo que o código testado engula o erro.
 *
 * Evita acidente; não é sandbox contra código hostil. Um processo permitido (Git,
 * Python ou o Node no papel de Git) pode iniciar outros fora desta trava.
 */
const childProcess = require('node:child_process');
const fs = require('node:fs');
const { syncBuiltinESMExports } = require('node:module');
const os = require('node:os');
const path = require('node:path');

const KEY = Symbol.for('conn2flow.processGuard');
const MATRIX = path.resolve(__dirname, '../../..');
const HUB_ARGS = ['--require', __filename, path.join(MATRIX, 'mcp-hub', 'dist', 'index.js')];

const same = (left, right) => path.relative(left, right) === '';
const inside = (parent, child) => {
  const relative = path.relative(fs.realpathSync.native(parent), fs.realpathSync.native(child));
  return !relative.startsWith('..') && !path.isAbsolute(relative);
};
const isNode = file => same(file, process.execPath);
/** O Git do PATH de quando a trava carregou: outro programa chamado `git` não serve. */
const GIT = (process.env.PATH || '').split(path.delimiter).filter(entry => path.isAbsolute(entry))
  .map(entry => path.join(entry, process.platform === 'win32' ? 'git.exe' : 'git')).find(file => fs.existsSync(file));

/** Só repositório em disco ou servidor HTTP do próprio teste, em 127.0.0.1. */
function localTransport({ args, env }) {
  const protocols = (env.GIT_ALLOW_PROTOCOL || 'qualquer').split(':');
  if (protocols.some(item => item !== 'file' && item !== 'http') || env.GIT_CONFIG_NOSYSTEM !== '1') return false;
  return !protocols.includes('http') || (
    /^url\.http:\/\/([^/@]+@)?127\.0\.0\.1:\d+\/\.insteadOf$/.test(env.GIT_CONFIG_KEY_0 || '') &&
    !args.some(arg => /^http:/i.test(arg))
  );
}

const LAUNCHERS = { php: 'run-once.php', powershell: 'run-once.ps1' };

/** Roteiro temporário do bilhete; um bilhete que não existe mais só pode ser recusado pelo lançador. */
function temporaryTicket(program, ticket) {
  const root = fs.realpathSync.native(os.tmpdir());
  if (!path.basename(path.dirname(ticket)).startsWith('c2f-run-') || path.basename(ticket) !== 'ticket.json') return false;
  if (!same(fs.realpathSync.native(path.dirname(path.dirname(ticket))), root)) return false;
  if (!fs.existsSync(ticket)) return true;
  const { file, args } = JSON.parse(fs.readFileSync(ticket, 'utf8'));
  // O papel do Docker é de um Node copiado para a pasta do teste, que roda o arquivo `exec` de lá.
  if (/^docker(\.exe)?$/i.test(path.basename(file))) return path.isAbsolute(file) && inside(root, file) && args[0] === 'exec';
  const script = args.find(arg => /\.(php|ps1)$/.test(arg));
  return same(file, program) && !!script && path.isAbsolute(script) && inside(root, script) && !args.some(arg => /^-(r|c|command|encodedcommand)$/i.test(arg));
}

/** Únicos comandos que a suíte entrega a um shell, atrás da guarda de uso único ou sozinhos. */
const SHELL_COMMANDS = { posix: 'echo feito >> runs.txt; exit 7', powershell: 'echo feito >> runs.txt; exit 7', cmd: 'echo feito >> runs.txt & exit 7' };
const SYSTEM32 = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
const SHELLS = (process.platform === 'win32' ? [
  { file: path.join(SYSTEM32, 'cmd.exe'), syntax: 'cmd', args: ['/d', '/c'] },
  { file: path.join(SYSTEM32, 'WindowsPowerShell', 'v1.0', 'powershell.exe'), syntax: 'powershell', args: ['-Command'] },
  // O Git do PATH pode ser o de `cmd`, `bin` ou `mingw64/bin`.
  ...(GIT ? ['..', '../..'].map(up => ({ file: path.join(path.dirname(GIT), up, 'bin', 'bash.exe'), syntax: 'posix', args: ['-c'] })) : [])
] : ['/bin/sh', '/bin/bash', '/bin/zsh'].map(file => ({ file, syntax: 'posix', args: ['-c'] }))).filter(shell => fs.existsSync(shell.file));
/** A guarda inteira de `prepareShellSingleUse`, do começo ao comando; só os textos entre aspas variam. */
const POSIX_TEXT = String.raw`'(?:[^']|'\\'')*'`;
const PS_TEXT = String.raw`'(?:[^'\u2018-\u201B]|['\u2018-\u201B]{2})*'`;
const SHELL_GUARDS = {
  posix: new RegExp(String.raw`^command mkdir ${POSIX_TEXT} 2>/dev/null \|\| \{ printf '%s\\n' ${POSIX_TEXT} >&2; exit 1; \}; command cat ${POSIX_TEXT}; $`),
  powershell: new RegExp(String.raw`^try \{ \$null = New-Item -ItemType File -Path ${PS_TEXT} -ErrorAction Stop \} catch \{ Write-Host ${PS_TEXT}; exit 1 \}; Get-Content -LiteralPath ${PS_TEXT} -Encoding UTF8 \| Out-Host; $`),
  cmd: /^\(\(type "[^"]*" >nul 2>&1 && md "[^"]*" 2>nul\) \|\| \(>&2 echo (?:[^&|<>()^]|\^.)*& exit 1\)\) & type "[^"]*" & $/
};

const RULES = {
  shell: ({ file, args, cwd }) => {
    const shell = SHELLS.find(item => same(item.file, file));
    if (!shell || !cwd || !inside(os.tmpdir(), cwd) || args.length !== shell.args.length + 1) return false;
    const line = args.at(-1);
    const command = SHELL_COMMANDS[shell.syntax];
    return shell.args.every((arg, index) => args[index] === arg) && (line === command || line.endsWith(command) && SHELL_GUARDS[shell.syntax].test(line.slice(0, -command.length)));
  },
  /** `resources/run-once.*` da extensão, com PHP ou PowerShell e um roteiro do próprio teste. */
  launcher: ({ file, args, cwd }) => {
    const name = LAUNCHERS[path.basename(file).toLowerCase().replace(/\.exe$/, '')];
    if (!name || !path.isAbsolute(file) || !cwd || !inside(os.tmpdir(), cwd)) return false;
    const options = name.endsWith('.ps1') ? ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File'] : [];
    const [launcher, ticket, ...rest] = args.slice(options.length);
    return options.every((option, index) => args[index] === option) && rest.length === 1 &&
      same(launcher, path.join(MATRIX, 'vscode-extension', 'resources', name)) && temporaryTicket(file, ticket);
  },
  /** Git em pasta temporária, o Node no papel de Git e o fim dos processos iniciados aqui. */
  git: (call, started) => {
    const { file, args, cwd } = call;
    if (same(file, path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe'))) {
      return args[0] === '/PID' && started.has(Number(args[1]));
    }
    if (!cwd || !inside(os.tmpdir(), cwd)) return false;
    if (isNode(file)) return args[0] === 'clone';
    let index = 0;
    while (args[index] === '-c') index += 2;
    return !!GIT && path.isAbsolute(file) && same(file, GIT) && ['init', 'add', 'commit', 'clone'].includes(args[index]) && localTransport(call);
  },
  /** O Hub TypeScript da matriz, com esta mesma trava carregada nele. */
  hub: ({ file, args }) => isNode(file) && args.length === HUB_ARGS.length && args.every((arg, index) => same(arg, HUB_ARGS[index]) || arg === HUB_ARGS[index]),
  /** O Python da matriz: um trecho por `-c` ou a listagem de domínios, que só lê. */
  mdd: ({ file, args }) => {
    const scripts = path.join(MATRIX, '.venv-mdd', process.platform === 'win32' ? 'Scripts' : 'bin');
    if (!same(path.dirname(file), scripts)) return false;
    return /^python/i.test(path.basename(file)) ? args[0] === '-c' : args[0] === 'bootstrap' && args[1] === '--list-domains';
  }
};

function install() {
  const permitted = new Set();
  const started = new Set();
  const refused = [];
  // O processo que só distribui os arquivos de teste precisa iniciar outros Node.
  const runner = process.execArgv.includes('--test') && !process.env.NODE_TEST_CONTEXT;

  const check = call => {
    if (runner && isNode(call.file)) return;
    if ([...permitted].some(name => RULES[name](call, started))) return;
    const text = [call.file, ...call.args].join(' ');
    refused.push(text);
    throw Object.assign(new Error(`processo recusado pela trava da suíte: ${text}`), { code: 'EGUARD' });
  };

  const { spawn } = childProcess.ChildProcess.prototype;
  // `spawn`, `execFile`, `exec` e `fork` passam por aqui, já com o shell resolvido.
  childProcess.ChildProcess.prototype.spawn = function (options) {
    const env = Object.fromEntries((options.envPairs || []).map(pair => [pair.slice(0, pair.indexOf('=', 1)), pair.slice(pair.indexOf('=', 1) + 1)]));
    check({ file: options.file, args: (options.args || []).slice(1), cwd: options.cwd, env });
    options.windowsHide = true;
    const result = spawn.call(this, options);
    if (this.pid) started.add(this.pid);
    return result;
  };
  for (const name of ['spawnSync', 'execFileSync']) {
    const original = childProcess[name];
    childProcess[name] = (file, args, options) => {
      if (!Array.isArray(args)) [args, options] = [[], args];
      // Com `shell`, o programa de verdade é o shell, e nenhuma regra aceita shell.
      check({ file: options?.shell ? 'shell' : file, args: options?.shell ? [file, ...args] : args, cwd: options?.cwd, env: options?.env || process.env });
      return original(file, args, { ...options, windowsHide: true });
    };
  }
  childProcess.execSync = command => check({ file: 'shell', args: [command], env: process.env });
  // Caminhos que criam processo sem passar pelas funções acima. Nenhum teste precisa deles.
  process.binding = name => check({ file: `process.binding(${name})`, args: [], env: process.env });
  require('node:worker_threads').Worker = class { constructor(file) { check({ file: `Worker ${file}`, args: [], env: process.env }); } };
  syncBuiltinESMExports();

  // Vale para os processos permitidos e para os descendentes deles.
  Object.assign(process.env, {
    MDD_TEST_NO_PHP: '1',
    GIT_ALLOW_PROTOCOL: 'file', GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never',
    // Sem a configuração do operador: ela pode trazer hooks, assinatura e credenciais.
    GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
    HTTP_PROXY: 'http://127.0.0.1:9', HTTPS_PROXY: 'http://127.0.0.1:9', ALL_PROXY: 'http://127.0.0.1:9', NO_PROXY: '127.0.0.1,localhost'
  });

  process.on('exit', () => {
    if (!refused.length) return;
    console.error(`Trava da suíte: ${refused.length} processo(s) recusado(s):\n${refused.join('\n')}`);
    process.exitCode = 1;
  });

  return {
    HUB_ARGS, GIT, SHELLS, SHELL_COMMANDS, refused,
    permit: name => {
      if (!RULES[name]) throw new Error(`regra desconhecida: ${name}`);
      permitted.add(name);
    }
  };
}

module.exports = globalThis[KEY] ??= install();
