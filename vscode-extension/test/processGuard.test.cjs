const guard = require('./support/processGuard.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const childProcess = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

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
  for (const name of ['git', 'hub', 'mdd']) guard.permit(name);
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

test('o ambiente herdado pelos processos permitidos bloqueia PHP e transporte remoto', () => {
  assert.deepEqual(
    ['MDD_TEST_NO_PHP', 'GIT_ALLOW_PROTOCOL', 'GIT_TERMINAL_PROMPT', 'GCM_INTERACTIVE', 'HTTPS_PROXY'].map(key => process.env[key]),
    ['1', 'file', '0', 'never', 'http://127.0.0.1:9']
  );
});
