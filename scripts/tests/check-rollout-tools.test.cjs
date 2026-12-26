'use strict';
// REQ-159 · instalador do kit Claude com -Force, sync-skills.cjs --help, rollout-satellites.cjs --apply e trava de req077-governance.py (REQ-168).
// Uso: node --test scripts/tests/check-rollout-tools.test.cjs
// Só usa pastas temporárias: matriz reduzida, satélites e remotos são criados aqui, sem rede.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const WIN = process.platform === 'win32';
// Caminho longo: na CI do Windows, a pasta temporária vem no formato 8.3 e o Git responde com o nome completo.
const tmp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'rollout-tools-')));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 }));
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GIT_|CLAUDE_)/i.test(k)));
Object.assign(env, { GIT_CONFIG_GLOBAL: path.join(tmp, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1', TEMP: tmp, TMP: tmp, TMPDIR: tmp });
// autocrlf=true: a configuração do Windows que fazia o --apply publicar CRLF.
fs.writeFileSync(env.GIT_CONFIG_GLOBAL, '[user]\n\tname = Teste\n\temail = teste@example.com\n[core]\n\tautocrlf = true\n\tsafecrlf = false\n');

const exec = (cmd, args, opts = {}) => {
  const res = spawnSync(cmd, args, { env, encoding: 'utf8', timeout: 200000, maxBuffer: 64 * 1024 * 1024, ...opts });
  if (res.error) throw res.error;
  return res;
};
const git = (dir, ...args) => { const r = exec('git', ['-C', dir, ...args]); assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`); return r.stdout; };
const put = (dir, rel, content) => { const to = path.join(dir, rel); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, content); };
const lf = (text) => text.replaceAll('\r\n', '\n');
const crlf = (text) => lf(text).replaceAll('\n', '\r\n');

// ---------------------------------------------------------------- instalador do kit Claude
const has = (cmd) => spawnSync(cmd, ['-NoProfile', '-Command', 'exit 0'], { env }).status === 0;
const pwsh = process.env.C2F_TEST_PWSH || 'pwsh';
// No Windows, o bash do PATH pode ser o do WSL: usa o que acompanha o Git.
const bash = !WIN ? 'bash' : (() => {
  const base = exec('git', ['--exec-path']).stdout.trim();
  return ['../../../bin/bash.exe', '../../bin/bash.exe'].map((p) => path.resolve(base, p)).find((p) => fs.existsSync(p));
})();
// Área com o instalador e um kit reduzido: copiar as 50 skills a cada caso não muda o que se testa aqui.
// A regressão do kit inteiro fica em check-installers-memory.cjs.
const kitArea = path.join(tmp, 'área de trabalho');
const KIT = 'templates/pt-br/templates/spec-driven-project-claude-kit';
for (const ext of ['ps1', 'sh']) for (const f of [`scripts/install-spec-driven-claude-kit.${ext}`, `scripts/lib/mdd-memory.${ext}`, `${KIT}/.claude/hooks/pre-tool-guard.${ext}`]) put(kitArea, f, lf(fs.readFileSync(path.join(ROOT, f), 'utf8')));
for (const f of ['CLAUDE.md', '.claude/settings.json', '.claude/rules/sdd.md']) put(kitArea, `${KIT}/${f}`, fs.readFileSync(path.join(ROOT, KIT, f)));
const BOILERPLATE = path.join(ROOT, 'templates/pt-br/mdd-boilerplate/memory');
for (const entry of fs.readdirSync(BOILERPLATE, { recursive: true, withFileTypes: true })) {
  const from = path.join(entry.parentPath, entry.name);
  if (entry.isFile()) put(kitArea, path.relative(ROOT, from), fs.readFileSync(from));
}
const KIT_INSTALLER = path.join(kitArea, 'scripts/install-spec-driven-claude-kit');
const engines = [WIN && has('powershell') && 'powershell', has(pwsh) && pwsh].filter(Boolean);
const INSTALLERS = [
  ...engines.map((cmd) => ({ name: `ps1 · ${path.basename(cmd)}`, run: (dir, force) => exec(cmd, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', `${KIT_INSTALLER}.ps1`, '-TargetRepoPath', dir, ...(force ? ['-Force'] : [])]) })),
  { name: 'sh', run: (dir, force) => exec(bash, [`${KIT_INSTALLER}.sh`.replaceAll('\\', '/'), dir.replaceAll('\\', '/'), ...(force ? ['--force'] : [])]) },
];
const SETTINGS = '.claude/settings.json';
const kitSettings = JSON.parse(fs.readFileSync(path.join(ROOT, KIT, SETTINGS), 'utf8'));
const guard = kitSettings.hooks.PreToolUse[0];
const own = { matcher: 'Write', hooks: [{ type: 'command', command: "echo 'próprio'" }] };
const mine = { language: 'english', permissions: { deny: ['Read(./.env)', 'Read(./secrets/**)'], allow: ['Bash(npm test)'] }, hooks: { PreToolUse: [own], Stop: [own] } };
const oldGuard = { matcher: 'Bash|PowerShell', hooks: [{ type: 'command', command: 'powershell -NoProfile -ExecutionPolicy Bypass -File .claude/hooks/pre-tool-guard.ps1' }] };
const json = (value) => JSON.stringify(value, null, 2) + '\n';
const withGuard = (value, ...groups) => ({ ...value, hooks: { ...value.hooks, PreToolUse: [...(value.hooks?.PreToolUse || []), ...groups] } });
const MERGED = /Merged governance hook into: .*existing file was kept: only the guard was added, and the other settings of the kit were not applied\..*install-pre-tool-guard\.ps1 -UpdateGuard/;
// Conteúdo do projeto, resultado esperado (undefined = intacto) e mensagem.
const CASES = {
  'deny e hooks próprios': [json(mine), withGuard(mine, guard), MERGED],
  'deny e hooks próprios, em CRLF': [crlf(json(mine)), withGuard(mine, guard), MERGED],
  'deny sem hooks': [json({ permissions: mine.permissions }), withGuard({ permissions: mine.permissions }, guard), MERGED],
  'trava já registrada': [json(withGuard(mine, guard)), undefined, /already registered/],
  'trava antiga': [json(withGuard(mine, oldGuard)), undefined, /command different from the kit.*-UpdateGuard/],
  'JSON com comentário': ['{\n  // meu\n  "permissions": { "deny": ["x"] }\n}\n', undefined, /was kept unchanged/],
};

test('há instalador para testar', () => {
  assert.ok(bash, 'bash ausente');
  if (WIN) assert.ok(engines.includes('powershell'), 'Windows PowerShell ausente');
});

for (const inst of INSTALLERS) test(`kit Claude · ${inst.name}: -Force preserva permissions.deny e hooks próprios`, () => {
  for (const [name, [before, want, message]] of Object.entries(CASES)) {
    const dir = fs.mkdtempSync(path.join(tmp, "alvo d'ação ")), read = () => fs.readFileSync(path.join(dir, SETTINGS), 'utf8');
    put(dir, SETTINGS, before); put(dir, 'CLAUDE.md', 'do projeto\n');
    const res = inst.run(dir, true);
    assert.equal(res.status, 0, `${name}: ${res.stderr}`);
    assert.match(res.stdout, message, name);
    assert.notEqual(fs.readFileSync(path.join(dir, 'CLAUDE.md'), 'utf8'), 'do projeto\n', `${name}: -Force não valeu para o resto`);
    const after = read();
    if (want === undefined) assert.equal(after, before, name);
    else {
      assert.equal(JSON.stringify(JSON.parse(after)), JSON.stringify(want), name);
      assert.equal(/(^|[^\r])\n/.test(after), !before.includes('\r\n'), `${name}: fim de linha`);
    }
    assert.ok(fs.existsSync(path.join(dir, '.claude/hooks/pre-tool-guard.sh')), name);
  }
  // Sem -Force, a trava também entra; em repositório sem settings.json, vai o arquivo inteiro do kit.
  const dir = fs.mkdtempSync(path.join(tmp, 'sem force '));
  put(dir, SETTINGS, json(mine));
  const plain = inst.run(dir, false);
  assert.equal(plain.status, 0, plain.stderr); assert.match(plain.stdout, MERGED);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, SETTINGS), 'utf8')), withGuard(mine, guard));
  const fresh = path.join(tmp, `novo ${inst.name.replace(/\W+/g, '-')}`);
  assert.equal(inst.run(fresh, true).status, 0);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(fresh, SETTINGS), 'utf8')), kitSettings);
});

test('merge_hook_json é a mesma função nos instaladores Claude e Gemini, menos o contêiner', () => {
  // Sem "hooks" no projeto, o do Claude monta o contêiner só com a trava; o do Gemini copia o do kit, que só tem a trava.
  const [claude, gemini] = ['claude', 'gemini'].map((kit) => lf(fs.readFileSync(path.join(ROOT, `scripts/install-spec-driven-${kit}-kit.sh`), 'utf8')).match(/^merge_hook_json\(\) \{[\s\S]*?^\}'\n\}$/m)?.[0].replace(/^ *PIECE\["c"\] = .*\n/m, ''));
  assert.ok(claude); assert.equal(claude, gemini);
});

// ---------------------------------------------------------------- sync-skills.cjs e rollout-satellites.cjs
const SKILLS_DIR = path.join(ROOT, 'scripts/skills');
const TOOLS = ['sync-skills.cjs', 'rollout-satellites.cjs', 'skill-customizations.cjs', 'translations.cjs', 'translated.json'];
function tools(matrix) { for (const f of TOOLS) put(matrix, `scripts/skills/${f}`, fs.readFileSync(path.join(SKILLS_DIR, f))); }

test('sync-skills.cjs --help mostra a ajuda sem ler a matriz nem os satélites', () => {
  // Matriz sem catálogo e satélite presente: qualquer leitura derrubaria o comando ou apareceria na saída.
  const matrix = path.join(tmp, 'ajuda/conn2flow-ai-workspace');
  tools(matrix); fs.mkdirSync(path.join(tmp, 'ajuda/conn2flow-app/.git'), { recursive: true });
  const call = (...args) => exec(process.execPath, [path.join(matrix, 'scripts/skills/sync-skills.cjs'), ...args]);
  assert.notEqual(call().status, 0, 'sem a ajuda, o comando precisa do catálogo');
  for (const args of [['--help'], ['-h'], ['--apply', '--all', '--help']]) {
    const res = call(...args);
    assert.equal(res.status, 0, res.stderr); assert.equal(res.stderr, '');
    assert.match(res.stdout, /^Uso: node scripts\/skills\/sync-skills\.cjs/); assert.ok(!res.stdout.includes('"status"'));
  }
});

const SELECTED = ['mdd-workflow', 'start-mdd-slice', 'project-validation'];
/** Matriz com o catálogo em CRLF, como no checkout do Windows, e dois satélites limpos na main, com remoto. */
function area(name) {
  const base = path.join(tmp, name), matrix = path.join(base, 'conn2flow-ai-workspace');
  tools(matrix);
  const catalog = path.join(ROOT, '.gemini/skills');
  for (const entry of fs.readdirSync(catalog, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const from = path.join(entry.parentPath, entry.name);
    put(matrix, path.join('.gemini/skills', path.relative(catalog, from)), Buffer.from(crlf(fs.readFileSync(from, 'latin1')), 'latin1'));
  }
  const sats = Object.fromEntries(['conn2flow-app', 'conn2flow-nexus'].map((repo) => {
    const dir = path.join(base, repo), remote = path.join(base, `${repo}.git`);
    git(tmp, 'init', '-q', '--bare', '-b', 'main', remote); git(tmp, 'init', '-q', '-b', 'main', dir); git(dir, 'remote', 'add', 'origin', remote);
    const current = lf(fs.readFileSync(path.join(catalog, 'mdd-workflow/SKILL.md'), 'utf8'));
    put(dir, '.claude/skills/mdd-workflow/SKILL.md', current.replace('\n# ', '\n\nlinha antiga\n\n# ')); // LF no Git
    put(dir, '.claude/skills/project-validation/SKILL.md', 'antiga\r\nem CRLF\r\n'); // CRLF no Git
    put(dir, '.claude/skills/skill-local/SKILL.md', 'local\n');
    git(dir, '-c', 'core.autocrlf=false', 'add', '--', '.claude'); git(dir, 'commit', '-q', '-m', 'x'); git(dir, 'push', '-q', '-u', 'origin', 'main');
    return [repo, { dir, remote, head: () => git(remote, 'rev-parse', 'main').trim() }];
  }));
  const rollout = (...args) => {
    const res = exec(process.execPath, [path.join(matrix, 'scripts/skills/rollout-satellites.cjs'), ...args]);
    return { ...res, entries: res.stdout.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)) };
  };
  return { ...sats, rollout };
}

test('rollout --apply exige --repos', () => {
  const a = area('sem-repos'), before = [a['conn2flow-app'].head(), a['conn2flow-nexus'].head()];
  const res = a.rollout('--apply', '--skills', SELECTED.join(','));
  assert.equal(res.status, 1); assert.match(res.stderr, /--apply requires --repos/); assert.deepEqual(res.entries, []);
  assert.equal(a.rollout('--apply', '--repos', '--skills', SELECTED[0]).status, 1, '--repos sem valor');
  assert.deepEqual([a['conn2flow-app'].head(), a['conn2flow-nexus'].head()], before, 'algo foi publicado');
});

test('rollout --apply recusa satélite sujo ou fora da main', () => {
  const a = area('recusa'), app = a['conn2flow-app'], before = app.head();
  const refused = (why) => {
    const res = a.rollout('--apply', '--repos', 'conn2flow-app', '--skills', SELECTED.join(','));
    assert.equal(res.status, 1, res.stdout); assert.equal(res.entries[0].status, 'FAILED'); assert.match(res.entries[0].error, why);
    assert.equal(app.head(), before, 'publicou'); assert.equal(git(app.dir, 'branch', '--list', 'c2f-rollout/*'), '', 'sobrou branch');
  };
  put(app.dir, 'novo.txt', 'trabalho em andamento\n'); refused(/uncommitted changes/);
  assert.equal(fs.readFileSync(path.join(app.dir, 'novo.txt'), 'utf8'), 'trabalho em andamento\n');
  fs.rmSync(path.join(app.dir, 'novo.txt'));
  git(app.dir, 'switch', '-q', '-c', 'feat/x'); refused(/not on main/);
  git(app.dir, 'switch', '-q', '--detach', 'main'); refused(/not on main/);
});

test('rollout --apply publica só o alvo citado e mantém o fim de linha do repositório', () => {
  const a = area('publica'), app = a['conn2flow-app'], nexus = a['conn2flow-nexus'].head(), before = app.head();
  const res = a.rollout('--apply', '--repos', 'conn2flow-app', '--skills', SELECTED.join(','));
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.equal(res.entries.length, 1); assert.equal(res.entries[0].status, 'PUBLISHED');
  assert.notEqual(app.head(), before); assert.equal(a['conn2flow-nexus'].head(), nexus, 'satélite não citado mudou');

  const changed = git(app.remote, 'diff', '--name-only', before, 'main').trim().split('\n');
  for (const skill of SELECTED) assert.ok(changed.includes(`.claude/skills/${skill}/SKILL.md`), skill);
  for (const file of changed) {
    const text = git(app.remote, 'show', `main:${file}`), want = lf(fs.readFileSync(path.join(ROOT, file.replace('.claude', '.gemini')), 'utf8'));
    assert.equal(text, file.includes('project-validation') && file.endsWith('/SKILL.md') ? crlf(want) : want, `${file}: conteúdo ou fim de linha`);
  }
  // A diferença é só a linha retirada, e não o arquivo inteiro.
  assert.match(git(app.remote, 'diff', '--numstat', before, 'main', '--', '.claude/skills/mdd-workflow/SKILL.md'), /^0\t[1-3]\t/);
  assert.equal(git(app.dir, 'worktree', 'list').trim().split('\n').length, 1, 'sobrou worktree');
  assert.equal(git(app.dir, 'status', '--porcelain'), '', 'checkout alterado');
});

// ---------------------------------------------------------------- req077-governance.py
test('req077-governance.py não altera nada sem a flag explícita', () => {
  const python = ['python3', 'python'].find((cmd) => spawnSync(cmd, ['-c', 'print(1)'], { env, encoding: 'utf8' }).stdout?.trim() === '1');
  assert.ok(python, 'Python ausente');
  // O script usa a própria pasta para achar a raiz: a cópia só alcança esta área temporária.
  const dir = path.join(tmp, 'req077'), script = 'scripts/skills/req077-governance.py';
  const files = ['AGENTS.md', 'GEMINI.md', 'CLAUDE.md', 'memory/02-policy.md', 'memory/process/STARTER-PROMPTS.md'];
  put(dir, script, fs.readFileSync(path.join(ROOT, script)));
  for (const f of files) put(dir, f, 'original\n');
  const run = (...args) => exec(python, [path.join(dir, script), ...args]);
  const changed = () => files.filter((f) => fs.readFileSync(path.join(dir, f), 'utf8') !== 'original\n');
  for (const args of [[], ['--help'], ['--reexecutar'], ['--reexecutar-migracao-historica', 'x']]) {
    const res = run(...args);
    assert.equal(res.status, 2, `${args}: ${res.stderr}`); assert.equal(res.stdout, '');
    assert.match(res.stderr, /já foi cumprida[\s\S]*--reexecutar-migracao-historica/); assert.deepEqual(changed(), [], `${args}`);
  }
  // Com a flag, a migração roda: prova que os arquivos acima só ficaram intactos por causa da trava.
  run('--reexecutar-migracao-historica');
  assert.deepEqual(changed(), files);
});
