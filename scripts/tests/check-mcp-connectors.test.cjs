'use strict';
// REQ-162 · setup-mcp-connectors.{ps1,sh} e inject-mcp-connector.cjs gravam caminhos portáteis nas configurações versionadas.
// Uso: node --test scripts/tests/check-mcp-connectors.test.cjs
// Cada caso copia os scripts para um repositório temporário em <temp>/Users/fulano: nada é gravado na matriz nem na pasta pessoal.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPTS = path.resolve(__dirname, '..');
const CHECK = path.join(__dirname, 'check-public-paths.cjs');
const USER = 'fulano';
const WINDOWS = process.platform === 'win32';
const VERSIONED = ['.cursor/mcp.json', '.vscode/mcp.json', '.agents/mcp_config.json'];
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GIT_|CI$|C2F_PUBLIC_PATHS_USER$)/i.test(k)));

function run(command, args, options = {}) {
  const res = spawnSync(command, args, { env: cleanEnv, encoding: 'utf8', timeout: 120000, ...options });
  assert.ifError(res.error);
  return { code: res.status, out: res.stdout + res.stderr };
}
function ok(result) {
  assert.equal(result.code, 0, result.out);
  return result;
}
const write = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};
const config = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const entries = (file) => [config(file).mcpServers, config(file).servers].map((servers) => servers['conn2flow-hub'].args);

function workspace(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp connectors ção '));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const home = path.join(base, 'Users', USER);
  const root = path.join(home, 'GIT', 'matriz');
  for (const name of ['setup-mcp-connectors.ps1', 'setup-mcp-connectors.sh', 'inject-mcp-connector.cjs']) {
    write(path.join(root, 'scripts', name), fs.readFileSync(path.join(SCRIPTS, name)));
  }
  write(path.join(root, 'mcp-hub/dist/index.js'), '');
  const env = { ...cleanEnv, HOME: home, USERPROFILE: home, APPDATA: path.join(home, 'roaming'), XDG_CONFIG_HOME: path.join(home, 'xdg') };
  return { home, root, env, hub: path.join(root, 'mcp-hub/dist/index.js') };
}
const inject = ({ root, env }, file, entry) => run(process.execPath, [path.join(root, 'scripts/inject-mcp-connector.cjs'), 'Teste', file, entry], { env });

// A mesma barreira usada antes do commit, sobre os arquivos como ficariam no Git.
function publicCheck(root, files) {
  const git = (...args) => ok(run('git', ['-C', root, '-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', ...args]));
  git('init', '-q');
  git('add', '-f', '--', ...files);
  return run(process.execPath, [CHECK, '--root', root, '--user', USER, '--allow-absent']);
}

function assertSetup(space, claudeConfig) {
  assert.deepEqual(entries(path.join(space.root, '.cursor/mcp.json')), Array(2).fill(['${workspaceFolder}/mcp-hub/dist/index.js']));
  assert.deepEqual(entries(path.join(space.root, '.vscode/mcp.json')), Array(2).fill(['${workspaceFolder}/mcp-hub/dist/index.js']));
  assert.deepEqual(entries(path.join(space.root, '.agents/mcp_config.json')), Array(2).fill(['mcp-hub/dist/index.js']));
  for (const file of VERSIONED) assert.doesNotMatch(fs.readFileSync(path.join(space.root, file), 'utf8'), /fulano/i, file);
  const { code, out } = publicCheck(space.root, VERSIONED);
  assert.equal(code, 0, out);
  // O Claude Desktop fica fora do repositório e não expande variáveis: o caminho continua absoluto e válido.
  const [[entry]] = entries(claudeConfig);
  assert.ok(path.isAbsolute(entry), entry);
  assert.ok(fs.existsSync(entry), entry);
}

// No Windows, "bash" no PATH pode ser o do WSL, que não enxerga estes caminhos.
const BASH = WINDOWS ? path.join(process.env.ProgramFiles || 'C:/Program Files', 'Git/bin/bash.exe') : 'bash';
const NO_BASH = WINDOWS && !fs.existsSync(BASH) && 'Git Bash ausente';
const NO_PS1 = !WINDOWS && 'o .ps1 é para o Windows PowerShell';
const runSh = (space) => run(BASH, ['scripts/setup-mcp-connectors.sh'], { cwd: space.root, env: space.env });
const runPs1 = (space) => run('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(space.root, 'scripts/setup-mcp-connectors.ps1')], { env: space.env });

test('setup-mcp-connectors.sh gera configurações aprovadas pelo check-public-paths', { skip: NO_BASH }, (t) => {
  const space = workspace(t);
  ok(runSh(space));
  const claude = process.platform === 'darwin' ? 'Library/Application Support/Claude' : 'xdg/Claude';
  assertSetup(space, path.join(space.home, claude, 'claude_desktop_config.json'));
});

test('setup-mcp-connectors.ps1 gera configurações aprovadas pelo check-public-paths', { skip: NO_PS1 }, (t) => {
  const space = workspace(t);
  ok(runPs1(space));
  assertSetup(space, path.join(space.home, 'roaming/Claude/claude_desktop_config.json'));
});

test('a barreira reprovaria o caminho absoluto que era gravado antes', (t) => {
  const space = workspace(t);
  write(path.join(space.root, '.cursor/mcp.json'), JSON.stringify({ args: [space.hub] }));
  const { code, out } = publicCheck(space.root, ['.cursor/mcp.json']);
  assert.equal(code, 1, out);
});

test('substitui a entrada antiga, preserva os demais servidores e é idempotente', (t) => {
  const space = workspace(t);
  const file = path.join(space.root, '.cursor/mcp.json');
  const other = { command: 'npx', args: ['-y', 'outro'] };
  write(file, JSON.stringify({ mcpServers: { outro: other, 'conn2flow-hub': { command: 'node', args: [space.hub] } } }));
  ok(inject(space, file, space.hub));
  const first = fs.readFileSync(file, 'utf8');
  assert.deepEqual(config(file).mcpServers.outro, other);
  assert.doesNotMatch(first, /fulano/i);
  ok(inject(space, file, space.hub));
  assert.equal(fs.readFileSync(file, 'utf8'), first);
});

const COMMENTED = '\uFEFF{\r\n  // servidor local\r\n  "mcpServers": { "outro": { "command": "npx", "env": { "CHAVE": "segredo" } } }\r\n}\r\n';

test('recusa arquivo existente que não é um objeto JSON e não grava nada', (t) => {
  const space = workspace(t);
  const file = path.join(space.root, '.vscode/mcp.json');
  for (const text of [COMMENTED, '{"mcpServers": {},}', '[1]', 'null', '"texto"']) {
    write(file, text);
    const { code, out } = inject(space, file, space.hub);
    assert.equal(code, 1, `${text}\n${out}`);
    assert.match(out, /not a valid JSON object.*Nothing was written/);
    assert.doesNotMatch(out, /segredo/);
    assert.equal(fs.readFileSync(file, 'utf8'), text);
  }
});

test('arquivo existente vazio é preenchido', (t) => {
  const space = workspace(t);
  const file = path.join(space.root, '.cursor/mcp.json');
  for (const text of ['', ' \r\n', '\uFEFF']) {
    write(file, text);
    ok(inject(space, file, space.hub));
    assert.deepEqual(entries(file), Array(2).fill(['${workspaceFolder}/mcp-hub/dist/index.js']));
  }
});

for (const [name, skip, setup] of [['sh', NO_BASH, runSh], ['ps1', NO_PS1, runPs1]]) {
  test(`setup-mcp-connectors.${name} falha em vez de anunciar sucesso`, { skip }, (t) => {
    const space = workspace(t);
    const file = path.join(space.root, '.cursor/mcp.json');
    write(file, COMMENTED);
    const { code, out } = setup(space);
    assert.equal(code, 1, out);
    assert.match(out, /Nothing was written/);
    assert.doesNotMatch(out, /Setup Complete/);
    assert.equal(fs.readFileSync(file, 'utf8'), COMMENTED);
  });
}

test('config de IDE em outro repositório usa a pasta pessoal como variável', (t) => {
  const space = workspace(t);
  const file = path.join(space.home, 'GIT/satelite/.vscode/mcp.json');
  ok(inject(space, file, space.hub));
  assert.deepEqual(entries(file), Array(2).fill(['${userHome}/GIT/matriz/mcp-hub/dist/index.js']));
});

test('raiz alcançada por link simbólico ou junção também gera caminho portátil', (t) => {
  const space = workspace(t);
  const link = path.join(space.home, 'atalho');
  fs.symlinkSync(space.root, link, 'junction');
  ok(inject(space, path.join(link, '.cursor/mcp.json'), path.join(link, 'mcp-hub/dist/index.js')));
  assert.deepEqual(entries(path.join(space.root, '.cursor/mcp.json')), Array(2).fill(['${workspaceFolder}/mcp-hub/dist/index.js']));
});
