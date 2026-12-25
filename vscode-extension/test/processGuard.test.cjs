const guard = require('./support/processGuard.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const childProcess = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { prepareShellSingleUse } = require('../out/providers/singleUse.js');

/**
 * REQ-126: a trava recusa antes de o sistema receber o pedido. Os alvos são caminhos
 * inexistentes: se a trava falhar, o erro muda de `EGUARD` para `ENOENT` e nada executa.
 */
const missing = name => path.join(os.tmpdir(), 'c2f-inexistente', name);
const refuses = (run, label) => {
  const before = guard.refused.length;
  assert.throws(run, { code: 'EGUARD' }, label);
  assert.equal(guard.refused.length, before + 1, label);
  guard.refused.length = before; // Recusa esperada: não conta como falha deste arquivo.
};

test('todo arquivo de teste carrega a trava na primeira linha, e npm test a repete', () => {
  for (const file of fs.readdirSync(__dirname).filter(name => name.endsWith('.test.cjs'))) {
    assert.match(fs.readFileSync(path.join(__dirname, file), 'utf8'), /^(const guard = )?require\('\.\/support\/processGuard\.cjs'\)/, file);
  }
  assert.match(require('../package.json').scripts.test, / --require \.\/test\/support\/processGuard\.cjs --test /);
});

test('PHP, shells, gh, ssh, Docker e o CLI do Core são recusados por qualquer função', () => {
  for (const name of ['git', 'hub', 'mdd', 'launcher', 'shell']) guard.permit(name);
  for (const name of ['php.exe', 'bash.exe', 'sh', 'powershell.exe', 'pwsh', 'cmd.exe', 'wsl.exe', 'gh.exe', 'ssh.exe', 'docker.exe', 'c2f', 'release.sh', 'code.cmd', 'taskkill.exe']) {
    const file = missing(name);
    const options = { cwd: os.tmpdir() };
    for (const method of ['spawn', 'spawnSync', 'execFile', 'execFileSync']) {
      refuses(() => childProcess[method](file, ['cli/c2f.php'], options), `${method} ${name}`);
      refuses(() => childProcess[method](file, options), `${method} ${name} sem argumentos`);
    }
    refuses(() => childProcess.exec(file), `exec ${name}`);
    refuses(() => childProcess.execSync(file), `execSync ${name}`);
  }
  refuses(() => childProcess.fork(missing('x.js')), 'fork');
  refuses(() => process.binding('spawn_sync'), 'process.binding');
  refuses(() => new (require('node:worker_threads').Worker)(missing('x.js'), { execArgv: [] }), 'Worker');
  for (const method of ['spawn', 'spawnSync', 'execFile', 'execFileSync']) {
    refuses(() => childProcess[method](guard.GIT || missing('git.exe'), ['clone'], { shell: true, cwd: os.tmpdir() }), `${method} com shell`);
  }
});

test('Git só roda no temporário, com subcomando conhecido e sem transporte remoto', { skip: !guard.GIT && 'Git ausente' }, () => {
  // `clone` sem argumentos: se a trava falhar, o Git real só mostra a ajuda.
  const git = guard.GIT;
  const cwd = os.tmpdir();
  const local = 'url.http://127.0.0.1:1/.insteadOf';
  const cases = {
    'fora do temporário': [['clone'], { cwd: __dirname }],
    'sem pasta': [['clone'], {}],
    'push': [['push'], { cwd }],
    'push depois de -c': [['-c', 'a=b', 'push'], { cwd }],
    'https liberado': [['clone'], { cwd, env: { ...process.env, GIT_ALLOW_PROTOCOL: 'file:https' } }],
    'protocolo não declarado': [['clone'], { cwd, env: {} }],
    'http sem redirecionamento': [['clone'], { cwd, env: { ...process.env, GIT_ALLOW_PROTOCOL: 'http' } }],
    'http para fora': [['clone'], { cwd, env: { ...process.env, GIT_ALLOW_PROTOCOL: 'http', GIT_CONFIG_KEY_0: 'url.http://127.0.0.1.example.com/.insteadOf' } }],
    'http direto': [['clone', 'http://example.com/x'], { cwd, env: { ...process.env, GIT_ALLOW_PROTOCOL: 'http', GIT_CONFIG_KEY_0: local } }]
  };
  for (const [label, [args, options]] of Object.entries(cases)) {
    refuses(() => childProcess.spawn(git, args, options), label);
    refuses(() => childProcess.spawnSync(git, args, options), label);
  }
  for (const other of [missing('git.exe'), 'git']) refuses(() => childProcess.spawnSync(other, ['clone'], { cwd }), `outro programa: ${other}`);
  assert.equal(childProcess.spawnSync(git, ['clone'], { cwd }).status, 129, 'o caso permitido chega ao Git');
});

test('Node, Hub e Python só com os argumentos previstos', () => {
  const python = path.join(path.resolve(__dirname, '../..'), '.venv-mdd', process.platform === 'win32' ? 'Scripts' : 'bin');
  for (const [file, args] of [
    [process.execPath, ['-e', '0']],
    [process.execPath, [guard.HUB_ARGS.at(-1)]],
    [process.execPath, [...guard.HUB_ARGS, '--x']],
    [path.join(python, 'mdd.exe'), ['compact']],
    [path.join(python, 'mdd.exe'), ['bootstrap', '--path', '.']],
    [path.join(python, 'python.exe'), ['script.py']]
  ]) refuses(() => childProcess.spawnSync(file, args, { cwd: os.tmpdir() }), args.join(' '));
});

test('o lançador de execução única só passa com roteiro temporário e sem código embutido', t => {
  const launcher = path.resolve(__dirname, '../resources/run-once.php');
  const php = missing('php.exe');
  const cwd = os.tmpdir();
  const folders = [];
  t.after(() => folders.forEach(folder => fs.rmSync(folder, { recursive: true, force: true })));
  const ticket = data => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-run-'));
    folders.push(directory);
    fs.writeFileSync(path.join(directory, 'ticket.json'), JSON.stringify(data));
    return path.join(directory, 'ticket.json');
  };
  const script = path.join(ticket({}), '..', 'x.php');
  fs.writeFileSync(script, '');
  const good = ticket({ file: php, args: [script] });
  const cases = {
    'roteiro fora do temporário': [php, [launcher, ticket({ file: php, args: [launcher] }), 'x']],
    'outro programa no bilhete': [php, [launcher, ticket({ file: missing('bash.exe'), args: [script] }), 'x']],
    'código embutido': [php, [launcher, ticket({ file: php, args: ['-r', 'x', script] }), 'x']],
    'sem roteiro': [php, [launcher, ticket({ file: php, args: [] }), 'x']],
    'bilhete em outra pasta': [php, [launcher, path.join(__dirname, 'ticket.json'), 'x']],
    'outro lançador': [php, [script, good, 'x']],
    'lançador com bash': [missing('bash.exe'), [launcher, good, 'x']]
  };
  for (const [label, [file, args]] of Object.entries(cases)) refuses(() => childProcess.spawnSync(file, args, { cwd }), label);
  refuses(() => childProcess.spawnSync(php, [launcher, good, 'x'], { cwd: __dirname }), 'fora do temporário');
  assert.equal(childProcess.spawnSync(php, [launcher, good, 'x'], { cwd }).error?.code, 'ENOENT', 'o caso permitido chega ao sistema');
});

test('shell só roda o comando previsto da suíte, em pasta temporária', () => {
  assert.ok(guard.SHELLS.length > 0);
  for (const { file, syntax, args } of guard.SHELLS) {
    const command = guard.SHELL_COMMANDS[syntax];
    for (const [line, cwd] of [['docker ps', os.tmpdir()], [`docker ps; ${command}`, os.tmpdir()], [`${command}; docker ps`, os.tmpdir()], [command, __dirname]]) {
      refuses(() => childProcess.spawnSync(file, [...args, line], { cwd }), `${file} ${line}`);
    }
    refuses(() => childProcess.spawnSync(file, [command], { cwd: os.tmpdir() }), `${file} sem as opções`);
    // A guarda de verdade passa pela trava; com qualquer trecho a mais, não.
    const { commandLine, discard } = prepareShellSingleUse({ command, syntax, refusal: "recusa d'água" });
    discard();
    const separator = syntax === 'cmd' ? ' & ' : '; ';
    const guarded = commandLine.slice(0, -command.length);
    for (const line of [`${guarded}echo OUTRO-COMANDO${separator}${command}`, `echo OUTRO-COMANDO${separator}${commandLine}`, `${commandLine}${separator}echo OUTRO-COMANDO`,
      commandLine.replace('exit 1', `echo OUTRO-COMANDO${separator}exit 1`)]) {
      assert.notEqual(line, commandLine);
      refuses(() => childProcess.spawnSync(file, [...args, line], { cwd: os.tmpdir() }), `${file} ${line}`);
    }
    // O bilhete já foi descartado: a linha legítima chega ao shell e é recusada por ele.
    const allowed = childProcess.spawnSync(file, [...args, commandLine], { cwd: os.tmpdir(), windowsVerbatimArguments: syntax !== 'posix' });
    assert.equal(allowed.status, 1, `${file} ${allowed.stderr}`);
  }
});

test('o ambiente herdado pelos processos permitidos bloqueia PHP e transporte remoto', () => {
  assert.deepEqual(
    ['MDD_TEST_NO_PHP', 'GIT_ALLOW_PROTOCOL', 'GIT_TERMINAL_PROMPT', 'GCM_INTERACTIVE', 'HTTPS_PROXY'].map(key => process.env[key]),
    ['1', 'file', '0', 'never', 'http://127.0.0.1:9']
  );
});
