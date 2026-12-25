'use strict';
// REQ-158 · scripts/install-pre-tool-guard.ps1. Uso: node --test scripts/tests/check-install-pre-tool-guard.test.cjs
// Só usa repositórios temporários, sem rede. Os comandos proibidos são texto no payload do hook; nenhum é executado.
// Roda no Windows PowerShell e no pwsh, os que existirem. Outro pwsh: variável C2F_TEST_PWSH.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const WIN = process.platform === 'win32';
const INSTALLER = path.join(ROOT, 'scripts/install-pre-tool-guard.ps1');
const SCRIPTS = ['.claude', '.codex', '.gemini'].flatMap((d) => [`${d}/hooks/pre-tool-guard.ps1`, `${d}/hooks/pre-tool-guard.sh`]);
const JSONS = {
  '.claude/settings.json': { kit: 'claude', get: (j) => j.hooks.PreToolUse },
  '.codex/hooks.json': { kit: 'codex', get: (j) => j.hooks.PreToolUse },
  '.gemini/settings.json': { kit: 'gemini', get: (j) => j.hooks.BeforeTool },
  '.agents/hooks.json': { kit: 'gemini', get: (j) => j['governance-guard'].PreToolUse },
};
const DELIVERED = [...SCRIPTS, ...Object.keys(JSONS)].sort();
const PS_ARGS = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File'];

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'install-guard-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
// O Git não pode herdar a configuração da máquina nem o repositório de quem chamou o teste.
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GIT_|CLAUDE_|GEMINI_)/i.test(k)));
Object.assign(env, { GIT_CONFIG_GLOBAL: path.join(tmp, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1' });
fs.writeFileSync(env.GIT_CONFIG_GLOBAL, '[user]\n\tname = Teste\n\temail = teste@example.com\n[core]\n\tautocrlf = false\n');

const exec = (cmd, args, opts = {}) => {
  const res = spawnSync(cmd, args, { env, encoding: 'utf8', timeout: 120000, ...opts });
  if (res.error) throw res.error;
  return res;
};
const has = (cmd) => spawnSync(cmd, ['-NoProfile', '-Command', 'exit 0'], { env }).status === 0;
const pwsh = process.env.C2F_TEST_PWSH || 'pwsh';
const ENGINES = [WIN && has('powershell') && 'powershell', has(pwsh) && pwsh].filter(Boolean);
// No Windows, o bash do PATH pode ser o do WSL: usa o que acompanha o Git.
const bash = !WIN ? 'bash' : (() => {
  const base = exec('git', ['--exec-path']).stdout.trim();
  return ['../../../bin/bash.exe', '../../bin/bash.exe'].map((p) => path.resolve(base, p)).find((p) => fs.existsSync(p));
})();

const put = (dir, rel, content) => { const to = path.join(dir, rel); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, content); };
const git = (dir, ...args) => { const r = exec('git', ['-C', dir, ...args]); assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`); return r.stdout; };
// Todo repositório já traz o que o instalador não pode tocar.
const PRESERVED = {
  '.gemini/mcp_config.json': '{"mcpServers":{}}\n', '.agents/mcp_config.json': '{}\n', '.claude/rules/sdd.md': 'regra local\n', 'CLAUDE.md': 'c\n',
  'AGENTS.md': 'a\n', 'GEMINI.md': 'g\n', 'memory/README.md': 'm\n', '.claude/agents/sdd-reviewer.md': 'name: sdd-reviewer\n', 'README.md': 'r\n',
};
function repo(files = {}, name = "alvo d'ação ") {
  const dir = fs.mkdtempSync(path.join(tmp, name));
  git(dir, 'init', '-q', '-b', 'main');
  for (const [rel, content] of Object.entries({ ...PRESERVED, ...files })) put(dir, rel, content);
  commit(dir);
  return dir;
}
function commit(dir) {
  const files = git(dir, 'ls-files', '-z', '-m', '-o').split('\0').filter(Boolean);
  git(dir, 'add', '--', ...files); git(dir, 'commit', '-q', '-m', 'x');
}
// Conteúdo de todos os arquivos, para provar que nada mudou.
const snapshot = (dir) => Object.fromEntries(fs.readdirSync(dir, { recursive: true, withFileTypes: true })
  .map((e) => path.join(e.parentPath, e.name)).filter((f) => !path.relative(dir, f).startsWith('.git' + path.sep) && fs.statSync(f).isFile())
  .map((f) => [path.relative(dir, f).replaceAll('\\', '/'), fs.readFileSync(f, 'latin1')]));
const install = (engine, dir, ...args) => exec(engine, [...PS_ARGS, INSTALLER, '-TargetRepoPath', dir, ...args]);
const kitJson = (rel, lang) => JSON.parse(fs.readFileSync(path.join(ROOT, `templates/${lang}/templates/spec-driven-project-${JSONS[rel].kit}-kit`, rel), 'utf8'));
const DENY = { deny: ['Read(./.env)', 'Read(./secrets/**)'] };
const settings = (eol = '\n') => JSON.stringify({ language: 'português', permissions: DENY, hooks: { SessionStart: [{ hooks: [{ type: 'command', command: "echo 'ação'" }] }] } }, null, 2).replaceAll('\n', eol) + eol;

// REQ-159 · versões antigas da trava, como os kits as entregaram: scripts do commit 921b789 e registros de caminho relativo.
const OLD_PS = 'powershell -NoProfile -ExecutionPolicy Bypass -File @/hooks/pre-tool-guard.ps1';
const OLD_LINES = {
  '.claude/settings.json': OLD_PS.replace('@', '.claude'),
  '.codex/hooks.json': OLD_PS.replace('@', '.codex'),
  '.gemini/settings.json': `echo \`# <#\` >/dev/null; if command -v powershell >/dev/null 2>&1; then ${OLD_PS} antigravity; else bash @/hooks/pre-tool-guard.sh antigravity; fi; exit 0 #> > $null; ${OLD_PS} antigravity; exit 0`.replaceAll('@', '.gemini'),
  '.agents/hooks.json': `${OLD_PS} antigravity || bash @/hooks/pre-tool-guard.sh antigravity`.replaceAll('@', '.gemini'),
};
const oldScript = (ext) => fs.readFileSync(path.join(__dirname, 'fixtures/pre-tool-guard-old', `pre-tool-guard.${ext}`), 'utf8').replaceAll('\r\n', '\n');
const OWN = { matcher: 'Bash', hooks: [{ type: 'command', command: "echo 'próprio'", commandWindows: 'echo proprio' }] };
/** Registro antigo com personalização: chaves, hook próprio antes, matcher e timeout do projeto. */
function oldJson(rel, line = OLD_LINES[rel]) {
  const event = rel === '.gemini/settings.json' ? 'BeforeTool' : 'PreToolUse';
  const group = { matcher: 'Bash|PowerShell|run_command|run_shell_command|meu', hooks: [{ type: 'command', command: line, timeout: 42 }] };
  return { nota: { texto: 'ação' }, permissions: DENY, [rel === '.agents/hooks.json' ? 'governance-guard' : 'hooks']: { [event]: [OWN, group], Stop: [OWN] } };
}
const oldFiles = (eol = '\n') => ({
  ...Object.fromEntries(SCRIPTS.map((f) => [f, oldScript(path.extname(f).slice(1)).replaceAll('\n', eol)])),
  ...Object.fromEntries(Object.keys(JSONS).map((rel) => [rel, JSON.stringify(oldJson(rel), null, 2).replaceAll('\n', eol) + eol])),
});

test('o instalador conhece todas as versões antigas da trava', (t) => {
  // Com a configuração da máquina: sem o safe.directory dela, o Git pode recusar a pasta.
  const run = (...args) => exec('git', ['-C', ROOT, ...args], { env: process.env, maxBuffer: 64 * 1024 * 1024 });
  const shallow = run('rev-parse', '--is-shallow-repository');
  if (shallow.status !== 0 || shallow.stdout.trim() !== 'false') return t.skip('sem o histórico completo do Git');
  const known = fs.readFileSync(INSTALLER, 'utf8'), hash = (text) => crypto.createHash('sha256').update(text.replaceAll('\r\n', '\n')).digest('hex');
  for (const ext of ['ps1', 'sh']) {
    const rel = `.claude/hooks/pre-tool-guard.${ext}`, now = hash(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    for (const commit of run('log', '--format=%H', '--', rel).stdout.split('\n').filter(Boolean)) {
      const old = run('show', `${commit}:${rel}`);
      if (old.status === 0 && hash(old.stdout) !== now) assert.ok(known.includes(hash(old.stdout)), `${rel} de ${commit.slice(0, 7)} fora da lista de versões antigas`);
    }
  }
});

test('há PowerShell para testar', { skip: !WIN && !ENGINES.length && !process.env.CI && 'pwsh ausente: o instalador não foi exercitado' }, () => {
  assert.ok(ENGINES.length > 0, 'PowerShell ausente: o instalador não foi exercitado');
  if (WIN) assert.ok(ENGINES.includes('powershell'), 'Windows PowerShell ausente');
  assert.ok(bash, 'bash ausente');
});

for (const engine of ENGINES) {
  const label = path.basename(engine);

  for (const [lang, eol] of [['pt-br', '\n'], ['en', '\r\n']]) test(`${label} · ${lang}: instala só a trava, preserva o resto e não repete`, () => {
    const dir = repo({ '.claude/settings.json': settings(eol) });
    const before = snapshot(dir);

    const dry = install(engine, dir, '-Language', lang, '-DryRun');
    assert.equal(dry.status, 0, dry.stderr);
    assert.match(dry.stdout, /merge: \.claude\/settings\.json/);
    assert.deepEqual(snapshot(dir), before, 'a simulação gravou');

    const res = install(engine, dir, '-Language', lang);
    assert.equal(res.status, 0, res.stderr);
    const after = snapshot(dir);
    assert.deepEqual(Object.keys(after).filter((f) => after[f] !== before[f]).sort(), DELIVERED, 'arquivos alterados');
    for (const f of SCRIPTS) assert.ok(!after[f].includes('\r'), `${f} com CR`);
    for (const [rel, { get }] of Object.entries(JSONS)) {
      const text = fs.readFileSync(path.join(dir, rel), 'utf8'), now = JSON.parse(text);
      assert.deepEqual(get(now), get(kitJson(rel, lang)), `registro em ${rel}`);
      if (rel !== '.claude/settings.json') { assert.deepEqual(Object.keys(now), [rel === '.agents/hooks.json' ? 'governance-guard' : 'hooks'], `${rel} trouxe mais que a trava`); continue; }
      // Retirado o registro, sobra o que era do usuário, na mesma ordem.
      delete now.hooks.PreToolUse;
      assert.equal(JSON.stringify(now), JSON.stringify(JSON.parse(settings())));
      assert.deepEqual(now.permissions, DENY);
      if (eol === '\r\n') assert.ok(!/[^\r]\n/.test(text), 'fim de linha misturado');
    }

    commit(dir);
    const again = install(engine, dir, '-Language', lang);
    assert.equal(again.status, 0, again.stderr);
    assert.match(again.stdout, /\(0 files changed\)/);
    assert.deepEqual(snapshot(dir), after, 'a segunda execução mudou algo');
  });

  test(`${label}: a trava instalada bloqueia git add -A e libera git add arquivo`, () => {
    const dir = repo({ '.claude/settings.json': settings() });
    assert.equal(install(engine, dir).status, 0);
    const claude = JSON.parse(fs.readFileSync(path.join(dir, '.claude/settings.json'), 'utf8')).hooks.PreToolUse[0].hooks[0].command;
    const ask = (cmd, args, input) => exec(cmd, args, { cwd: dir, input: JSON.stringify(input), env: { ...env, CLAUDE_PROJECT_DIR: dir.replaceAll('\\', '/') } });
    const std = (command) => ({ tool_name: 'Bash', tool_input: { command } });
    const agy = (command) => ({ toolCall: { name: 'run_command', args: { CommandLine: command } } });
    const ways = ['.claude', '.codex', '.gemini'].flatMap((d) => [
      [`${d} ps1`, engine, [...PS_ARGS, `${d}/hooks/pre-tool-guard.ps1`]], [`${d} sh`, bash, [`${d}/hooks/pre-tool-guard.sh`]],
    ]).map(([name, cmd, args]) => (name.startsWith('.gemini') ? [name, cmd, [...args, 'antigravity'], agy, true] : [name, cmd, args, std, false]));
    ways.push(['registro do Claude Code', bash, ['-c', claude], std, false]);
    for (const [name, cmd, args, wrap, json] of ways) {
      const no = ask(cmd, args, wrap('git add -A')), yes = ask(cmd, args, wrap('git add README.md'));
      assert.equal(no.status, json ? 0 : 2, `${name}: git add -A (${no.stderr})`);
      if (json) assert.equal(JSON.parse(no.stdout).decision, 'deny', name);
      assert.equal(yes.status, 0, `${name}: git add README.md (${yes.stderr})`);
      assert.ok(!yes.stdout.includes('deny'), `${name}: git add README.md`);
    }
  });

  for (const [lang, eol] of [['pt-br', '\n'], ['en', '\r\n']]) test(`${label} · ${lang}: -UpdateGuard troca só a trava antiga`, () => {
    const dir = repo(oldFiles(eol)), before = snapshot(dir);
    const refused = install(engine, dir, '-Language', lang);
    assert.equal(refused.status, 4, refused.stderr);
    assert.equal(refused.stderr.match(/Run again with -UpdateGuard/g)?.length, DELIVERED.length, refused.stderr);
    const dry = install(engine, dir, '-Language', lang, '-UpdateGuard', '-DryRun');
    assert.equal(dry.status, 0, dry.stderr); assert.equal(dry.stdout.match(/^update: /gm)?.length, DELIVERED.length);
    assert.deepEqual(snapshot(dir), before, 'recusa e simulação não gravam');

    const res = install(engine, dir, '-Language', lang, '-UpdateGuard');
    assert.equal(res.status, 0, res.stderr);
    const after = snapshot(dir);
    assert.deepEqual(Object.keys(after).filter((f) => after[f] !== before[f]).sort(), DELIVERED, 'arquivos alterados');
    for (const f of SCRIPTS) assert.equal(after[f], fs.readFileSync(path.join(ROOT, '.claude/hooks', path.basename(f)), 'latin1').replaceAll('\r\n', '\n'), f);
    for (const [rel, { get }] of Object.entries(JSONS)) {
      const text = fs.readFileSync(path.join(dir, rel), 'utf8'), kit = get(kitJson(rel, lang))[0].hooks[0], want = oldJson(rel, kit.command);
      if (kit.commandWindows) get(want)[1].hooks[0].commandWindows = kit.commandWindows;
      // assert.deepEqual não confere a ordem das chaves: a troca não pode mover nada além do commandWindows inserido.
      assert.deepEqual(JSON.parse(text), want, rel);
      if (eol === '\r\n') assert.ok(!/[^\r]\n/.test(text), `${rel}: fim de linha misturado`); else assert.ok(!text.includes('\r'), `${rel} com CR`);
    }
    commit(dir);
    const again = install(engine, dir, '-Language', lang, '-UpdateGuard');
    assert.equal(again.status, 0, again.stderr); assert.match(again.stdout, /\(0 files changed\)/);
  });

  test(`${label}: -UpdateGuard aceita JSON regravado pelo PowerShell, com outros escapes`, () => {
    const rel = '.agents/hooks.json', esc = JSON.stringify(oldJson(rel)).replaceAll('&', '\\u0026').replaceAll("'", '\\u0027');
    const dir = repo({ [rel]: esc });
    assert.equal(install(engine, dir, '-UpdateGuard').status, 0);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, rel), 'utf8')), oldJson(rel, JSONS[rel].get(kitJson(rel, 'pt-br'))[0].hooks[0].command));
  });

  test(`${label}: -UpdateGuard não troca trava personalizada nem grava pela metade`, () => {
    const two = oldJson('.claude/settings.json'); two.hooks.PreToolUse.push(two.hooks.PreToolUse[1]);
    const win = oldJson('.codex/hooks.json'); win.hooks.PreToolUse[1].hooks[0].commandWindows = 'powershell meu.ps1';
    const cases = {
      'script antigo com linha do projeto': { '.codex/hooks/pre-tool-guard.sh': oldScript('sh') + '# minha regra\n' },
      'comando antigo com acréscimo': { '.agents/hooks.json': JSON.stringify(oldJson('.agents/hooks.json', OLD_LINES['.agents/hooks.json'] + ' || true')) },
      'duas travas registradas': { '.claude/settings.json': JSON.stringify(two) },
      'commandWindows do projeto': { '.codex/hooks.json': JSON.stringify(win) },
      'JSON cortado': { '.agents/hooks.json': '{"a": {' },
    };
    for (const [name, files] of Object.entries(cases)) {
      const dir = repo({ ...oldFiles(), ...files }), before = snapshot(dir);
      const res = install(engine, dir, '-UpdateGuard');
      assert.equal(res.status, 4, `${name}: ${res.stderr}`);
      assert.ok(res.stderr.includes(Object.keys(files)[0]), `${name}: ${res.stderr}`);
      assert.deepEqual(snapshot(dir), before, name);
    }
    const dirty = repo(oldFiles()); put(dirty, 'README.md', 'outro\n');
    assert.equal(install(engine, dirty, '-UpdateGuard').status, 2, 'árvore suja');
  });

  test(`${label}: recusa fora da main, árvore suja, pasta que não é a raiz e alvo vinculado`, () => {
    const cases = {
      'outra branch': [(d) => { git(d, 'switch', '-q', '-c', 'feat/x'); return d; }, /not on main/],
      'HEAD solto': [(d) => { git(d, 'switch', '-q', '--detach'); return d; }, /not on main/],
      'arquivo alterado': [(d) => { put(d, 'README.md', 'outro\n'); return d; }, /uncommitted changes/],
      'arquivo novo': [(d) => { put(d, 'novo/arquivo.txt', 'x'); return d; }, /uncommitted changes/],
      'alteração preparada': [(d) => { put(d, 'README.md', 'outro\n'); git(d, 'add', '--', 'README.md'); return d; }, /uncommitted changes/],
      subpasta: [(d) => path.join(d, 'memory'), /not the root/],
      'pasta inexistente': [(d) => path.join(d, 'nada'), /not found/],
      // A junção é ignorada pelo Git: sem a recusa, a trava seria gravada fora do repositório.
      'pasta vinculada': [(d) => {
        put(d, '.git/info/exclude', '.codex\n'); const out = fs.mkdtempSync(path.join(tmp, 'fora-'));
        fs.symlinkSync(out, path.join(d, '.codex'), 'junction'); return d;
      }, /Symbolic link or junction/],
    };
    for (const [name, [prepare, message]] of Object.entries(cases)) {
      const dir = repo(), target = prepare(dir), before = snapshot(dir);
      const res = install(engine, target);
      assert.equal(res.status, 2, `${name}: ${res.stderr}`);
      assert.match(res.stderr, message, name); assert.match(res.stderr, /Nothing was written/, name);
      assert.deepEqual(snapshot(dir), before, name);
    }
  });

  test(`${label}: JSON inválido ou trava diferente param tudo antes da primeira gravação`, () => {
    const cases = {
      'Claude com vírgula a mais': { '.claude/settings.json': '{"language": "x",}' },
      'Claude com comentário': { '.claude/settings.json': '{\n  // meu\n  "a": 1\n}\n' },
      'Claude vazio': { '.claude/settings.json': '' },
      'hooks de tipo inesperado': { '.gemini/settings.json': '{"hooks": []}' },
      // O último a ser lido: os outros já estavam planejados.
      'Antigravity cortado': { '.claude/settings.json': settings(), '.agents/hooks.json': '{"a": {' },
      'registro com outra linha de comando': { '.claude/settings.json': '{"hooks":{"PreToolUse":[{"hooks":[{"type":"command","command":"bash .claude/hooks/pre-tool-guard.sh || true"}]}]}}' },
      'script local diferente': { '.codex/hooks/pre-tool-guard.sh': '#!/bin/sh\nexit 0\n' },
    };
    for (const [name, files] of Object.entries(cases)) {
      const dir = repo(files), before = snapshot(dir), rel = Object.keys(files).at(-1);
      for (const args of [['-DryRun'], []]) {
        const res = install(engine, dir, ...args);
        assert.equal(res.status, 4, `${name}: ${res.stderr}`);
        assert.ok(res.stderr.includes(rel), `${name}: ${res.stderr}`);
        assert.deepEqual(snapshot(dir), before, name);
      }
    }
  });

  // Sem permissão de escrita no último arquivo, os nove anteriores voltam ao que eram.
  const root = !WIN && process.getuid() === 0;
  test(`${label}: falha de gravação desfaz o que já foi escrito`, { skip: root && 'o root grava em arquivo só de leitura' }, () => {
    const dir = repo({ '.claude/settings.json': settings(), '.agents/hooks.json': '{}\n' }), before = snapshot(dir);
    fs.chmodSync(path.join(dir, '.agents/hooks.json'), 0o444);
    const res = install(engine, dir);
    fs.chmodSync(path.join(dir, '.agents/hooks.json'), 0o644);
    assert.equal(res.status, 5, res.stderr);
    assert.match(res.stderr, /were restored/);
    assert.deepEqual(snapshot(dir), before);
  });

  // Clone do Windows com core.autocrlf=true: os .sh já instalados chegam em CRLF e não contam como diferentes.
  test(`${label}: reconhece a trava em um clone com CRLF`, () => {
    const dir = repo(); assert.equal(install(engine, dir).status, 0); commit(dir);
    const clone = path.join(tmp, `clone-${label}`);
    assert.equal(exec('git', ['clone', '-q', '-c', 'core.autocrlf=true', dir, clone]).status, 0);
    assert.ok(fs.readFileSync(path.join(clone, SCRIPTS[1]), 'utf8').includes('\r\n'), 'clone sem CRLF');
    const res = install(engine, clone);
    assert.equal(res.status, 0, res.stderr); assert.match(res.stdout, /\(0 files changed\)/);
  });
}
