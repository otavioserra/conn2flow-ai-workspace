'use strict';
// REQ-140, REQ-145, REQ-149 e REQ-151 · trava PreToolUse/BeforeTool (pre-tool-guard.ps1 e .sh). Uso: node --test scripts/tests/check-pre-tool-guard.test.cjs
// Os comandos proibidos são apenas texto no payload do hook; nenhum é executado.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const WIN = process.platform === 'win32';
const KITS = ['pt-br', 'en'].flatMap((lang) => [
  ['private-project-claude-kit', '.claude'], ['spec-driven-project-claude-kit', '.claude'],
  ['spec-driven-project-codex-kit', '.codex'], ['spec-driven-project-gemini-kit', '.gemini'],
].map(([kit, dir]) => ({ base: `templates/${lang}/templates/${kit}`, dir })));
const MSG = {
  add: "Bloqueado por Governança: É proibido 'git add -A', 'git add .' ou equivalente. Utilize 'git add <caminhos-especificos>'.",
  commit: "Bloqueado por Governança: É proibido 'git commit -a' ou equivalente. Utilize 'git add <caminhos-especificos>' e depois 'git commit'.",
  copy: "Bloqueado por Governança: É proibido sincronizar por cópia manual. Utilize 'c2f manager:update-all' (sistema) ou 'c2f project:deploy <id>' (projeto).",
};

// [comando, ferramenta]. Sem ferramenta vale Bash.
const PS = 'PowerShell';
const BLOCKED = {
  add: [
    'git add -A', 'git add .', 'git add -u', 'git add --all', 'git add --update', 'git add --al', 'git add --no-ignore-removal',
    'git add ./', 'git add -- .', 'git add -Av', 'git add -vA', 'git add arquivo -A', 'git add README.md .', 'git add :/', "git add ':(top)'", 'git add "*"', 'git add ..',
    'git add "."', "git add '-A'", 'git add $PWD', 'git add "$PWD/"', 'git add `pwd`', 'git add "$(git rev-parse --show-toplevel)"', 'git stage -A',
    'git -C ../x add -A', 'git -C "pasta com espaço" add .', 'git --git-dir=x/.git add .', 'git --git-dir x/.git --work-tree x add -A',
    'git -c core.autocrlf=false --no-pager add .', 'git.exe add -A', '/usr/bin/git add -A', '"C:\\Program Files\\Git\\cmd\\git.exe" add -A',
    'VAR=x OUTRA="a b" git add .', 'sudo git add -A', 'sudo -u www-data git add .', 'env A=1 git add -A', 'timeout 10 git add -A', 'xargs -n 1 git add -A',
    'cd x && git add -A', 'cd x&&git add .', 'ls; git add .;ls', 'false || git add -A', 'echo a | git add -A', 'git status & git add .', 'git status\ngit add -A', 'git status\r\ngit add .\r\n',
    'git add \\\n  -A', '(cd x && git add -A)', '{ git add -A; }', 'f() { git add .; }', 'if true; then git add -A; fi', 'for d in a b; do git -C $d add .; done',
    'echo "$(git add -A)"', 'x=`git add .`', 'bash -c "git add -A"', "bash -lc 'cd x && git add .'", 'eval "git add -A"', 'pwsh -NoProfile -Command "git add -A"', 'cmd /c git add .',
    'git add -A > log.txt 2>&1', 'git add . &>/dev/null', '# comentário\ngit add -A', "cat <<'EOF' > x\ntexto\nEOF\ngit add -A", 'git commit -m "ação" && git add -A',
    'echo $((1<<2)); git add -A', 'git commit -m "x" -- a.txt; git add .',
    ['git add -A', PS], ['& "C:\\Program Files\\Git\\cmd\\git.exe" add -A', PS], ['if ($ok) { git add . }', PS], ['Set-Location "C:\\repo\\"; git add -A', PS],
    ["$m = @'\nit's\n'@\ngit add -A", PS], ['$r = git add .', PS], ['git add $pwd', PS], ['git add (Get-Location)', PS], ['git add `\n  -A', PS], ['iex "git add -A"', PS], ['Set-Location "C:\\repo\\"; git add -A'],
  ],
  commit: [
    'git commit -a', 'git commit -am "x"', 'git commit -am x', 'git commit --all -m x', 'git commit -sam "x"', 'git commit -ma "x"', 'git commit -m x -a', 'git commit -va',
    'git commit --amend --all', 'git commit --amend -a --no-edit', 'git -C ../x commit -am x', 'git -c user.name=x commit -a', 'git commit -m "a b" -a', 'git add x.txt && git commit -am x',
    ['git commit -am "x"', PS],
  ],
  copy: [
    'cp a.php dev-environment/data/sites/localhost/x/', 'cp -r gestor/. ../conn2flow/dev-environment/data/sites', 'cp a "dev-environment/data/sites/x y"', 'cp a ./data/sites/localhost/',
    'cp a.php /var/www/sites/localhost/conn2flow-gestor/', 'sudo cp -t dev-environment/data/sites/x a', 'cd x && cp a dev-environment//data/./sites/b',
    'xcopy a dev-environment\\data\\sites\\x /E', 'robocopy a C:\\repo\\dev-environment\\data\\sites\\x /MIR', 'cmd /c copy a dev-environment\\data\\sites\\x',
    'find . -name x | xargs -I{} cp {} dev-environment/data/sites/x',
    ['Copy-Item a.php dev-environment\\data\\sites\\localhost\\', PS], ['copy-item -Path a -Destination "C:\\r\\dev-environment\\data\\sites\\x" -Recurse -Force', PS],
    ["Copy-Item a (Join-Path $raiz 'dev-environment/data/sites/x')", PS], ['Get-ChildItem x | Copy-Item -Destination C:\\web\\sites\\conn2flow.local\\', PS],
  ],
};
const ALLOWED = [
  'git add README.md', 'git add .gemini/hooks.json', 'git add arquivo.txt', 'git add ./pasta/arquivo.txt', 'git add -- a.txt b.txt', 'git add -v a.txt', 'git add -p a.txt', 'git add -N a.txt',
  'git add .claude/ .gitignore', 'git add ../x/a.txt', 'git add "*.md"', 'git add :/README.md', 'git add -f dist/a.js', 'git add -- -A', 'git -C ../x add a.txt', 'git add Av -n u',
  'git commit -m "proibido git add -A"', 'git commit --amend -m "x"', 'git commit --author "Ana <a@x>" -m x', 'git commit --author="Ana <a@x>" -m "-a"', 'git commit -m "-a"', "git commit -m '-am'",
  'git commit -mabc', 'git commit -C HEAD', 'git commit -F arquivo-a', 'git commit -F -a', 'git commit -Farquivo-a', 'git commit --message --all', 'git commit -sm "a"', 'git commit -uall -m x', 'git commit --allow-empty -m x',
  'git commit --amend --no-edit', 'git commit -m x -- -a', 'git commit -m "a; git add -A; b"', 'git commit -m "linha\ngit add -A\nfim"', "git commit -m 'it'\\''s; git add .'",
  "git commit -F - <<'EOF'\ntrava git add -A\ngit add .\ncp a dev-environment/data/sites/x\nEOF", "git commit -m \"$(cat <<'EOF'\nação: it's\ngit commit -am x\nEOF\n)\"", 'cat <<-FIM\n\tgit add -A\n\tFIM\nls',
  'echo git add -A', 'echo "git add -A"', 'grep -rn "git add -A" .', "grep 'cp x dev-environment/data/sites' README.md", 'rg "git add \\." docs', 'printf "%s" "git commit -a"', 'ls # git add -A', 'git log --all', 'git log --grep "add -A"',
  'git status -u', 'git branch -a', 'git diff -- .', 'git checkout -- a.txt', 'git config alias.x "add -A"', 'node x.js add -A', 'cd dev-environment/data/sites/x && ls', 'ls dev-environment/data/sites', 'git -C dev-environment/data/sites/x status',
  'cp a.txt b.txt', 'cp nginx.conf /etc/nginx/sites-available/x', 'cp a src/sites/lista.js', 'cp -r a public/websites/', 'cp -r a meus-sites/localhost', 'cp a b && ls dev-environment/data/sites', 'git commit -m "cp x dev-environment/data/sites/"', 'rm -f a',
  'git add a.txt # git add -A', 'git add $(pwd)/a.txt', 'git add $(git ls-files -m)', 'git add "$arquivo"', 'xargs git add < lista.txt', 'bash script.sh add -A', 'bash -c "echo git add -A"', 'echo "a > b" && git add a.txt', 'git add a.txt > . ',
  ['git add README.md; git commit -m "it`"s -a"', PS], ["git commit -m @'\ngit add -A\nit's\n'@", PS], ['Copy-Item a.txt C:\\temp\\', PS], ["Write-Output 'git add -A'", PS], ['<# git add -A #> git status', PS],
];

// REQ-149 · run_shell_command (Gemini CLI), que é PowerShell no Windows e bash nos demais sistemas.
const HERE = (body, q = "'") => `@${q}\n${body}\n${q}@`;
const GEMINI_ESCAPED = [ // os cinco casos do BATCH-147, que passavam no Windows
  ['cd C:\\x\\; git add -A', 'add'], ['Set-Location C:\\x\\; git add .', 'add'], ['cd C:\\x\\\ngit add -A', 'add'],
  ['git add C:\\a\\; git commit -am x', 'commit'], ['git add `\n  -A', 'add'],
];
const GEMINI_FALSE_POSITIVE = `git commit -m ${HERE("trava: it's o 'texto'\ngit add -A\nd'água")}`; // número par de apóstrofos
const GEMINI_BLOCKED = [
  ...GEMINI_ESCAPED,
  ['cd C:\\x\\\r\ngit add -A\r\n', 'add'], ['git add `\r\n  -A', 'add'], ['git -C C:\\x\\ add .', 'add'], ['git add .\\', 'add'], ['git add (Get-Location)', 'add'],
  ['if ($?) { git commit -a }', 'commit'], ['Copy-Item a dev-environment\\data\\sites\\x\\; ls', 'copy'],
  // Depois do fechamento da here-string o comando é real.
  [`git commit -m ${HERE("it's")}; git add -A`, 'add'], [`$m = ${HERE("a 'b'")}\ngit commit -am $m`, 'commit'], [`git commit -m ${HERE('a "b', '"')}\ngit add .`, 'add'],
  [`$m = ${HERE("")}\ngit add -A`, 'add'], ["$m = @'\n'@\ngit add -A", 'add'], ["$m = @'\r\nit's\r\n'@\r\ngit add -A", 'add'],
  // Em @"..."@ o $(...) executa, inclusive com uma linha "@ dentro dele.
  [`$m = ${HERE('x $(git add -A) y', '"')}`, 'add'], [`$m = ${HERE('$(git commit -am x)', '"')}`, 'commit'], [`$m = ${HERE(`$(echo ${HERE("a", '"')}; git add .)`, '"')}`, 'add'],
  // O corpo, sem a quebra de linha da abertura, é o próprio argumento.
  [`git add ${HERE('-A')}`, 'add'], [`git add ${HERE('.', '"')}`, 'add'],
  // O corpo passado a outro interpretador é comando.
  [`bash -c ${HERE("cd x\ngit add -A")}`, 'add'], [`iex ${HERE("git add .", '"')}`, 'add'],
];
const GEMINI_ALLOWED = [
  // Linha do corpo que começa com aspa, sem ser o fechamento.
  `git commit -m ${HERE("a\n'b c\ngit add -A")}`, `git commit -m ${HERE('a\n"b c\ngit add -A', '"')}`,
  GEMINI_FALSE_POSITIVE, 'git add C:\\x\\a.txt; git commit -m "x"', 'git add C:\\x\\a.txt', 'cd C:\\x\\; git add a.txt', 'cd C:\\x\\\ngit add a.txt\ngit commit -m "x"', 'git add `\n  a.txt `\n  b.txt',
  `git commit -m ${HERE("ação\ngit add -A\ngit commit -am x")}; git status`, `git commit -m ${HERE('"a"\ngit add -A', '"')}`,
  `$m = ${HERE("$(git add -A)")}`, `git commit -m ${HERE('`$(git add -A)', '"')}`, `git commit -m ${HERE("a '@ b\n  '@\ngit add .")}`, 'git commit -m "pasta C:\\x\\"; git status', "Write-Output 'git add -A'",
  'git add a.txt; if ($?) { git commit -m "x" }', 'Copy-Item C:\\a\\b.txt C:\\temp\\', 'Get-ChildItem C:\\x\\ | Select-String "git add -A"', 'git diff HEAD@{1} -- .',
];

// REQ-151 · atribuição, vírgula e @(...), que só existem no PowerShell.
const PS_BLOCKED = [
  // O comando atribuído a uma variável.
  ['$x=git add -A', 'add'], ['$x = git add -A', 'add'], ['$x= git add .', 'add'], ['$x =git add .', 'add'], ['$x+=git add -A', 'add'], ['$x += git add -A', 'add'], ['$null=git commit -am x', 'commit'],
  ['$script:x=git add -A', 'add'], ['${x}=git add -A', 'add'], ['$h.a=git add -A', 'add'], ['$h["a"]=git add -A', 'add'], ['[string]$x=git add -A', 'add'], ['[string[]]$x = git add .', 'add'], ['$a=$b=git add -A', 'add'],
  ['$x=git.exe add -A', 'add'], ['$x=C:\\git\\bin\\git.exe add -A', 'add'], ['if ($x=git add -A) { 1 }', 'add'], ['$x=1; $y=git add -A', 'add'], ['$x=Copy-Item a dev-environment\\data\\sites\\x', 'copy'],
  // Lista por vírgula.
  ['git add ., b', 'add'], ['git add b, .', 'add'], ['git add . ,b', 'add'], ['git add b ,.', 'add'], ['git add . , b', 'add'], ['git add a,., b', 'add'], ['git add a,\n  .', 'add'], ['git add ".", "b"', 'add'], ["git add 'b', '.'", 'add'],
  ['git add b, -A', 'add'], ['git add b, "-A"', 'add'], ['git add --all, b', 'add'], ['git add b, .\\', 'add'], ['git add $PWD, b', 'add'], ['git -C x add ., b', 'add'], ['$x=git add ., b', 'add'],
  // Lista em @(...).
  ['git add @(".")', 'add'], ["git add @('.')", 'add'], ['git add @(".","b")', 'add'], ['git add @("b", ".")', 'add'], ['git add @("-A")', 'add'], ['git add @( "b"; "." )', 'add'], ['git add @(\n  "b"\n  "."\n)', 'add'], ['git add @(,".")', 'add'],
  ['git add @(\n  # tudo\n  "."\n)', 'add'], ['git add @("a", # x\n  ".")', 'add'], ['git add @("a" # it\'s (x)\n  "." # fim)\n)', 'add'], ['git add @("b", # x\n  $pwd)', 'add'],
  ['git add @($pwd)', 'add'], ['git add @(pwd)', 'add'], ['git add @("$pwd", "b")', 'add'], ['git add b, @(".")', 'add'], ['git add @("b"), "."', 'add'], ['git add @("a)b", ".")', 'add'], ['git add @(".")[0]', 'add'], ['$x=git add @(".")', 'add'],
];
const PS_ALLOWED = [
  '$x=git status', '$x=git add a.txt', '$x = "git add -A"', "$x='git add -A'", '$x="git", "add", "-A"', '$x="C:\\bin\\git"', '$x = @("git", "add", "-A")', 'if ($x -eq "a=git") { 1 }', 'Write-Output "$x=git add -A"', '$x.Run("a=git add -A")', '$x=1',
  'git add a, b', 'git add ./a, b', 'git add a.txt, .gitignore', 'git add a, ./b, ../c/d', "git add 'a, .'", "git add 'a,.'", "git add '.,'", "git add 'a,.' b", '"git", "add", "-A"', "'git' , 'add', '-A'", 'git add "a, -A"', 'git add a`,.', 'git add -- a, -A', 'git commit -m "git add ., b"', "git commit -m '$x=git add -A'", 'git commit -m "x", "git add @(1)"',
  'git add @("a", "b")', 'git add @("./a")', 'git add @(\n  # "."\n  "a"\n)', 'git add @("a", # ".", "-A"\n  "b")', 'git add @("a" # ; "."\n)', 'git add @("#", "a # .")', 'git add @($a, # "."\n  "b")', "git add @('a, .')", 'git add @("*.md")', 'git add -- @("-A")', "git add '@(\".\")'", 'git commit -m "git add @(\".\")"', 'git add @(git diff --name-only .)', 'git add @(Get-ChildItem . -Filter *.md)',
  "git add @($files -replace '\\\\', '/')", 'git add @($files -split ".")', 'git add @("a" + ".")', 'git add @("." + "x")', 'git add @($pwd + "/a")', 'git add @files', '# git add @(".")', 'git log @{u}..', '$m = @("a", ".")',
];
// Os mesmos textos na ferramenta Bash não são PowerShell.
const SH_ALLOWED = ['$x=git add -A', '[string]$x=git add -A', 'git add ., b', 'git add .,b', 'git add b,.', "git add '@(\".\")'", 'git add ./arquivo, b', 'git commit -m "$x=git add -A"', "git commit -m 'git add @(\".\") e git add ., b'"];

// ---------------------------------------------------------------- motores
function has(cmd, args = ['--version']) { const r = spawnSync(cmd, args, { timeout: 60000 }); return !r.error && r.status === 0; }
function findBash() {
  if (!WIN) return has('bash') ? 'bash' : null;
  // O bash.exe de System32 é o do WSL: procura o do Git a partir do próprio git.
  const res = spawnSync('git', ['--exec-path'], { encoding: 'utf8' });
  for (let dir = (res.stdout || '').trim(); dir && path.dirname(dir) !== dir; dir = path.dirname(dir)) {
    const exe = path.join(dir, 'bin', 'bash.exe');
    if (fs.existsSync(exe)) return exe;
  }
  return null;
}
const PS_ARGS = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File'];
const NULL_PS = ['-NoProfile', '-Command', 'exit 0'];
const bash = findBash();
const pwsh = process.env.C2F_TEST_PWSH || 'pwsh';
const powershell = WIN && has('powershell', NULL_PS);
const hasPwsh = has(pwsh, NULL_PS);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pre-tool-guard-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const lf = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
// pwsh roda só uma amostra: o mesmo .ps1 passa inteiro no Windows PowerShell.
// O checkout do Windows pode trazer CRLF; o .sh é testado como está no índice, em LF.
const sh = path.join(tmp, 'pre-tool-guard.sh');
fs.writeFileSync(sh, lf(path.join(ROOT, '.claude/hooks/pre-tool-guard.sh')));
const ps1 = path.join(ROOT, '.claude/hooks/pre-tool-guard.ps1');
const ENGINES = [
  powershell && { name: 'ps1 · Windows PowerShell', cmd: 'powershell', args: [...PS_ARGS, ps1], full: true },
  hasPwsh && { name: 'ps1 · pwsh', cmd: pwsh, args: [...PS_ARGS, ps1], full: false },
  bash && { name: 'sh · bash', cmd: bash, args: [sh], full: true },
].filter(Boolean);

function run(cmd, args, input, opts = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { ...opts, stdio: 'pipe' });
    const out = [], err = [];
    child.stdout.on('data', (b) => out.push(b));
    child.stderr.on('data', (b) => err.push(b));
    child.on('error', reject);
    child.stdin.on('error', () => {});
    child.on('close', (code) => resolve({ code, out: Buffer.concat(out), err: Buffer.concat(err) }));
    child.stdin.end(input);
  });
}
async function pool(items, fn) {
  const queue = [...items], fails = [];
  await Promise.all([1, 2, 3].map(async () => {
    while (queue.length) { const item = queue.shift(); try { await fn(item); } catch (e) { fails.push(`${JSON.stringify(item)}\n    ${e.message}`); } }
  }));
  assert.equal(fails.length, 0, `${fails.length} caso(s):\n${fails.join('\n')}`);
}
const payload = {
  claude: (command, tool = 'Bash') => ({ session_id: 's', hook_event_name: 'PreToolUse', tool_name: tool, tool_input: { command, description: 'git add -A' }, tool_use_id: 't' }),
  codex: (command) => ({ session_id: 's', turn_id: 't', cwd: '/x', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_use_id: 'c', tool_input: { command } }),
  commandLine: (command) => ({ hook_event_name: 'PreToolUse', tool_name: 'run_command', tool_input: { CommandLine: command } }),
  gemini: (command) => ({ session_id: 's', hook_event_name: 'BeforeTool', tool_name: 'run_shell_command', tool_input: { command, description: 'git add -A' } }),
  antigravity: (command) => ({ toolCall: { id: 't', name: 'run_command', args: { CommandLine: command, WaitMsBeforeAsync: 500 } }, stepIdx: 1, hookEventName: 'PreToolUse', cwd: '/x' }),
};
const utf8 = (buf) => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(buf);
const eq = (a, b, what) => assert.equal(a, b, `${what}: esperado ${JSON.stringify(b)}, obtido ${JSON.stringify(a)}`);
function denied(res, kind) {
  eq(res.code, 2, 'saída');
  eq(utf8(res.err), `${MSG[kind]}\n`, 'stderr');
  assert.deepEqual(JSON.parse(utf8(res.out)), { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: MSG[kind] } });
}
function silent(res) { eq(res.code, 0, 'saída'); eq(utf8(res.out), '', 'stdout'); eq(utf8(res.err), '', 'stderr'); }
const list = (cases) => cases.map((c) => (Array.isArray(c) ? c : [c]));

// ---------------------------------------------------------------- casos
test('há motor para testar', () => {
  assert.ok(ENGINES.length > 0);
  if (WIN) assert.ok(powershell, 'Windows PowerShell ausente');
  else assert.ok(bash, 'bash ausente');
});

for (const e of ENGINES) {
  const call = (input) => run(e.cmd, e.args, typeof input === 'string' ? input : JSON.stringify(input));
  const pick = (cases) => list(cases).filter((_, i) => e.full || i % 8 === 0);

  for (const kind of Object.keys(BLOCKED)) {
    test(`${e.name}: bloqueia ${kind}`, () => pool(pick(BLOCKED[kind]), async ([c, tool]) => denied(await call(payload.claude(c, tool)), kind)));
  }
  // No PowerShell, abrir um processo por comando é caro: vão em grupos, e um comando proibido no fim
  // prova que nenhum anterior engoliu o resto.
  const allows = (cases) => {
    if (e.cmd === bash) return pool(cases, async ([c, tool]) => silent(await call(payload.claude(c, tool))));
    const groups = ['Bash', PS].flatMap((tool) => {
      const own = cases.filter(([, t = 'Bash']) => t === tool).map(([c]) => c);
      return Array.from({ length: Math.ceil(own.length / 8) }, (_, i) => [own.slice(i * 8, i * 8 + 8).join('\n'), tool]);
    });
    return pool(groups, async ([c, tool]) => {
      silent(await call(payload.claude(c, tool)));
      denied(await call(payload.claude(`${c}\ngit add -A`, tool)), 'add');
    });
  };
  test(`${e.name}: permite comandos legítimos`, () => allows(pick(ALLOWED)));

  test(`${e.name}: atribuição, vírgula e @(...) do PowerShell`, async () => {
    await pool([...PS_BLOCKED.filter((_, i) => e.full || i % 4 === 0).map(([c, kind]) => [c, PS, kind]),
      // Entregues por outro shell a um PowerShell filho.
      ["powershell -Command '$x=git add -A'", 'Bash', 'add'], ['pwsh -c "git add ., b"', 'Bash', 'add'], ["powershell -NoProfile -Command 'git add @(\".\")'", 'Bash', 'add'],
    ], async ([c, tool, kind]) => denied(await call(payload.claude(c, tool)), kind));
    await allows([...PS_ALLOWED.filter((_, i) => e.full || i % 4 === 0).map((c) => [c, PS]), ...SH_ALLOWED.map((c) => [c])]);
  });

  // Medido contra a abertura do próprio interpretador, para não depender da máquina.
  test(`${e.name}: listas de 95 KB em menos de 1 s`, { skip: !e.full }, async (t) => {
    const fill = (item, sep) => Array(Math.floor(95000 / (item.length + sep.length))).fill(item).join(sep);
    const time = async (command, kind) => {
      let best = Infinity;
      for (let i = 0; i < 3 && best >= 1000; i++) {
        const start = Date.now(), res = await call(payload.claude(command, PS));
        best = Math.min(best, Date.now() - start);
        if (kind) denied(res, kind); else silent(res);
      }
      return best;
    };
    const base = await time('git add a.txt');
    for (const [name, command, kind] of [
      ['vírgulas com espaço', `git add ${fill('src/pasta/arquivo.txt', ', ')}, .`, 'add'], ['vírgulas sem espaço', `git add ${fill('./pasta/arquivo.txt', ',')}`],
      ['itens citados', `git add ${fill('"src/pasta/arquivo.txt"', ', ')}, "."`, 'add'], ['@(...)', `git add @(${fill('"./pasta/arquivo.txt"', ', ')}, ".")`, 'add'], ['@(...) em linhas', `git add @(\n${fill("'src/pasta/arquivo.txt'", '\n')}\n)`],
      ['texto único em @(...)', `git add @("${'x'.repeat(95000)}")`], ['só vírgulas', `git add a${','.repeat(95000)}b`], ['atribuição', `$x="${'='.repeat(95000)}"; $y=git add -A`, 'add'],
    ]) {
      const ms = await time(command, kind);
      t.diagnostic(`${name}: ${ms} ms (comando curto: ${base} ms)`);
      assert.ok(ms - base < 1000, `${name}: ${ms} ms, com ${base} ms de abertura`);
    }
  });

  test(`${e.name}: formatos de payload`, async () => {
    denied(await call(payload.codex('git add -A')), 'add');
    denied(await call(payload.commandLine('git commit -am "ação"')), 'commit');
    denied(await call('\uFEFF' + JSON.stringify(payload.claude('git add .'))), 'add');
    // Antigravity: exit 0 com decision; código diferente de zero liberaria o comando.
    for (const [cmd, kind] of [['git add -A', 'add'], ['cp a dev-environment/data/sites/x', 'copy']]) {
      const res = await call(payload.antigravity(cmd));
      eq(res.code, 0, 'saída');
      assert.deepEqual(JSON.parse(utf8(res.out)), { decision: 'deny', reason: MSG[kind] });
    }
    const ok = await call(payload.antigravity('git add a.txt'));
    eq(ok.code, 0, 'saída'); eq(utf8(ok.out), '{}\n', 'stdout');
  });

  test(`${e.name}: payload inválido ou sem comando não trava`, () => pool(pick(
    ['', '   ', 'git add -A', '{"tool_input":', '[]', '"x"', 'null', '{}', '{"tool_input":{}}', '{"tool_input":null}', '{"tool_input":"git add -A"}', '{"tool_input":{"command":["git","add","-A"]}}', '{"tool_input":{"command":""}}']),
    async ([raw]) => silent(await call(raw))));

  test(`${e.name}: comando longo`, async () => {
    const body = "linha com 'aspas' e git add -A\n".repeat(1500);
    const start = Date.now();
    silent(await call(payload.claude(`cat > x <<'EOF'\n${body}EOF\n`)));
    silent(await call(payload.claude(`git commit -m "${body}"`)));
    denied(await call(payload.claude(`cat > x <<'EOF'\n${body}EOF\ngit add -A`)), 'add');
    assert.ok(Date.now() - start < 60000, `${Date.now() - start} ms`);
    // Acima do limite libera, com aviso.
    const big = await call(payload.claude(`git status ${'a '.repeat(50001)}; git add -A`));
    eq(big.code, 0, 'saída'); eq(utf8(big.out), '', 'stdout'); assert.match(utf8(big.err), /grande demais/);
  });
}

// O sistema é dado pela variável OS do Windows ou, sem ela, pelo próprio interpretador (barra do sistema, OSTYPE).
const osEnv = (value) => { const env = { ...process.env }; for (const k of Object.keys(env)) if (/^OS$/i.test(k)) delete env[k]; return value ? { ...env, OS: value } : env; };
const reply = (res, kind, what) => { eq(res.code, 0, `${what} saída`); assert.deepEqual(JSON.parse(utf8(res.out)), kind ? { decision: 'deny', reason: MSG[kind] } : {}, what); };
for (const e of ENGINES) {
  const go = (p, env) => run(e.cmd, [...e.args, 'antigravity'], JSON.stringify(p), { env });
  test(`${e.name}: Gemini CLI no Windows lê PowerShell`, () => pool([...GEMINI_BLOCKED, ...GEMINI_ALLOWED.map((c) => [c])],
    async ([c, kind]) => reply(await go(payload.gemini(c), osEnv('Windows_NT')), kind, 'Gemini CLI')));

  test(`${e.name}: Gemini CLI sem a variável OS segue o sistema real`, () => pool([
    ...GEMINI_ESCAPED.slice(0, 4).map(([c, kind]) => [c, WIN ? kind : undefined]), ['git add -A', 'add'], ['git add a.txt'],
    ["cat <<'EOF'\ngit add -A\nEOF", WIN ? 'add' : undefined],
  ], async ([c, kind]) => reply(await go(payload.gemini(c), osEnv()), kind, 'Gemini CLI')));

  // Custo proporcional ao tamanho: comparado com um corpo do mesmo tamanho em uma linha só, para não depender da
  // máquina. O quadrático levava mais de 15 s, o timeout do hook. No Git Bash o jq dobra as quebras: corpo menor.
  test(`${e.name}: here-string grande não tem custo quadrático`, { skip: !e.full }, async () => {
    const size = e.cmd === bash ? 45000 : 90000;
    const time = async (body, q) => {
      const start = Date.now();
      reply(await go(payload.gemini(`$m = ${HERE(body, q)}\ngit add -A`), osEnv('Windows_NT')), 'add', 'corpo grande');
      return Date.now() - start;
    };
    for (const q of ["'", '"']) {
      const base = await time('x'.repeat(size), q), lines = await time('\n'.repeat(size), q);
      assert.ok(lines < 5 * base + 3000, `${q}: ${lines} ms em linhas, ${base} ms em uma linha`);
    }
  });

  // Claude Code e Codex usam bash na ferramenta Bash, também no Windows: a barra continua sendo escape.
  test(`${e.name}: ferramenta Bash continua lida como sh no Windows`, () => pool(GEMINI_ESCAPED.slice(0, 4), async ([c]) => {
    silent(await run(e.cmd, e.args, JSON.stringify(payload.claude(c)), { env: osEnv('Windows_NT') }));
    denied(await run(e.cmd, e.args, JSON.stringify(payload.claude(c, PS)), { env: osEnv('Windows_NT') }), c.includes('commit') ? 'commit' : 'add');
  }));
}

test('checkout em CRLF bloqueia só o que deve', async () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'crlf '));
  for (const e of ENGINES.filter((x) => x.full)) {
    const src = e.args[e.args.length - 1];
    const copy = path.join(dir, path.basename(src));
    fs.writeFileSync(copy, lf(src).replace(/\n/g, '\r\n'));
    const call = (p) => run(e.cmd, [...e.args.slice(0, -1), copy], JSON.stringify(p));
    silent(await call(payload.claude('ls')));
    denied(await call(payload.claude('git add -A')), 'add');
  }
});

test('sh: cada leitor de JSON, e nenhum', { skip: WIN || !bash }, async (t) => {
  const which = (cmd) => spawnSync('sh', ['-c', `command -v ${cmd}`], { encoding: 'utf8' }).stdout.trim();
  for (const reader of ['jq', 'python3', 'php', 'node', null, 'sem awk']) {
    if (reader === 'sem awk') {
      const bin = fs.mkdtempSync(path.join(tmp, 'bin-'));
      fs.symlinkSync(which('cat'), path.join(bin, 'cat')); fs.symlinkSync(process.execPath, path.join(bin, 'node'));
      const res = await run(which('bash'), [sh], JSON.stringify(payload.claude('git add -A')), { env: { PATH: bin } });
      eq(res.code, 0, 'saída'); assert.match(utf8(res.err), /sem awk/);
      continue;
    }
    const real = reader === 'node' ? process.execPath : reader && which(reader);
    if (reader && !real) { t.diagnostic(`${reader} ausente`); continue; }
    const bin = fs.mkdtempSync(path.join(tmp, 'bin-'));
    for (const c of ['cat', 'awk', 'grep']) fs.symlinkSync(which(c), path.join(bin, c));
    if (reader) fs.symlinkSync(real, path.join(bin, reader));
    const go = (p) => run(which('bash'), [sh], JSON.stringify(p), { env: { PATH: bin } });
    const res = await go(payload.claude('echo "ação"\ngit add -A'));
    if (reader) {
      denied(res, 'add');
      silent(await go(payload.claude('git add ação.txt')));
      eq(JSON.parse(utf8((await go(payload.antigravity('git add .'))).out)).decision, 'deny', reader);
    } else {
      eq(res.code, 0, 'saída'); assert.match(utf8(res.err), /sem jq, python3, php ou node/);
    }
  }
});

test('paridade: scripts dos kits idênticos aos da matriz', () => {
  for (const ext of ['ps1', 'sh']) {
    const want = lf(path.join(ROOT, `.claude/hooks/pre-tool-guard.${ext}`));
    for (const { base, dir } of KITS) assert.ok(lf(path.join(ROOT, base, dir, `hooks/pre-tool-guard.${ext}`)) === want, `${base} .${ext}`);
  }
  assert.ok(/^[\x00-\x7F]*$/.test(lf(ps1)), 'o .ps1 deve ficar só em ASCII (PowerShell 5.1 sem BOM)');
});
test('.sh em LF no índice do Git', (t) => {
  const res = spawnSync('git', ['-C', ROOT, 'ls-files', '--eol', '--', '*pre-tool-guard.sh'], { encoding: 'utf8' });
  if (res.status !== 0 || !res.stdout) return t.skip('fora de um repositório Git');
  for (const line of res.stdout.trim().split('\n')) assert.match(line, /^i\/lf/);
});

// ---------------------------------------------------------------- configurações
const read = (rel) => JSON.parse(lf(path.join(ROOT, rel)));
const CONFIGS = [
  { base: '', dir: '.claude', scripts: '.claude' }, { base: '', dir: '.codex', scripts: '.claude' }, { base: '', dir: '.gemini', scripts: '.claude' },
  ...KITS.map((k) => ({ ...k, scripts: k.dir })),
].map((c) => {
  const rel = path.posix.join(c.base, c.dir, c.dir === '.claude' ? 'settings.json' : 'hooks.json');
  const json = read(rel);
  const groups = c.dir === '.gemini' ? json['governance-guard'].PreToolUse : json.hooks.PreToolUse;
  return { ...c, rel, groups };
});

test('paridade: PreToolUse dos kits igual ao da matriz', () => {
  for (const c of CONFIGS) {
    const matrix = CONFIGS.find((m) => !m.base && m.dir === c.dir);
    const same = JSON.stringify(c.groups).replaceAll(`${c.scripts}/hooks/`, '.claude/hooks/');
    eq(same, JSON.stringify(matrix.groups), c.rel);
    const matcher = { '.claude': 'Bash|PowerShell', '.codex': 'Bash|PowerShell|run_command', '.gemini': 'run_command' }[c.dir];
    eq(c.groups.length, 1, c.rel); eq(c.groups[0].matcher, matcher, c.rel); eq(c.groups[0].hooks.length, 1, c.rel);
  }
});

// Os kits repetem a linha da matriz (paridade acima): basta um de cada variante.
const VARIANTS = CONFIGS.filter((c, i) => CONFIGS.findIndex((o) => o.dir === c.dir && o.scripts === c.scripts) === i);
test('configurações executadas como cada cliente faz, em caminho com espaço e acento', { skip: !bash }, () => pool(VARIANTS, async (c) => {
  const root = fs.mkdtempSync(path.join(tmp, 'projeto ção '));
  const sub = path.join(root, 'a b', 'c');
  fs.mkdirSync(sub, { recursive: true });
  fs.mkdirSync(path.join(root, c.scripts, 'hooks'), { recursive: true });
  for (const ext of ['ps1', 'sh']) fs.writeFileSync(path.join(root, c.scripts, 'hooks', `pre-tool-guard.${ext}`), lf(path.join(ROOT, c.base, c.scripts, `hooks/pre-tool-guard.${ext}`)));
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GIT_|CLAUDE_PROJECT_DIR$)/i.test(k)));
  eq(spawnSync('git', ['init', '-q', root], { env }).status, 0, 'git init');
  const h = c.groups[0].hooks[0];
  const viaCmd = (line, cwd) => (p) => run(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"${line}"`], JSON.stringify(p), { cwd, env, windowsVerbatimArguments: true });
  const viaSh = (line, cwd, extra = {}) => (p) => run(WIN ? bash : 'sh', ['-c', line], JSON.stringify(p), { cwd, env: { ...env, ...extra } });
  if (c.dir === '.gemini') { // pasta de trabalho do processo não documentada: raiz do projeto
    const go = WIN ? viaCmd(h.command, root) : viaSh(h.command, root);
    const bad = await go(payload.antigravity('git add -A'));
    eq(bad.code, 0, 'saída'); assert.deepEqual(JSON.parse(utf8(bad.out)), { decision: 'deny', reason: MSG.add });
    const ok = await go(payload.antigravity('git add a.txt'));
    eq(ok.code, 0, 'saída'); eq(utf8(ok.out), '{}\n', 'stdout');
    return;
  }
  const ways = [];
  if (c.dir === '.claude') {
    ways.push(viaSh(h.command, sub, { CLAUDE_PROJECT_DIR: root }), viaSh(h.command, root, { CLAUDE_PROJECT_DIR: root }));
    // Windows sem Git Bash: o cliente usa pwsh ou powershell e reescreve o placeholder para ${env:...}.
    // Qualquer saída diferente de 0 e 2 poderia bloquear todos os comandos.
    const line = h.command.replaceAll('${CLAUDE_PROJECT_DIR}', '${env:CLAUDE_PROJECT_DIR}');
    for (const shell of WIN ? [powershell && 'powershell', hasPwsh && pwsh].filter(Boolean) : []) {
      ways.push((p) => run(shell, ['-NoProfile', '-NonInteractive', '-Command', line], JSON.stringify(p), { cwd: sub, env: { ...env, CLAUDE_PROJECT_DIR: root } }));
    }
  } else if (WIN) ways.push(viaCmd(h.commandWindows, sub), viaCmd(h.commandWindows, root));
  else ways.push(viaSh(h.command, sub), viaSh(h.command, root));
  for (const go of ways) {
    denied(await go(payload.claude('git add -A')), 'add');
    silent(await go(payload.claude('git commit -m "ação: git add -A"')));
  }
}));

// ---------------------------------------------------------------- REQ-145: Antigravity e Gemini CLI
// Cada cliente é simulado pelo contrato: escolhe o hook por evento e matcher, executa a linha registrada no
// shell que ele usa e interpreta a saída. Fontes e datas em batch-147.md.
const GEMINI_KITS = KITS.filter((k) => k.dir === '.gemini').map((k) => ({ base: k.base, scripts: '.gemini' }));
const HOMES = [{ base: '', scripts: '.claude' }, ...GEMINI_KITS];
const REG = {
  antigravity: {
    file: '.agents/hooks.json', event: 'PreToolUse', tool: 'run_command', timeout: 15, // segundos
    groups: (json, event) => Object.values(json).filter((h) => h.enabled !== false).flatMap((h) => h[event] || []),
    payload: (command, cwd) => ({
      conversationId: 'c', rootConversationId: 'c', workspacePaths: [cwd], transcriptPath: 't', artifactDirectoryPath: 'a', modelName: 'm',
      lastUserInput: 'git add -A', hookEventName: 'PreToolUse', cwd, stepIdx: 3,
      toolCall: { id: 'x', name: 'run_command', args: { CommandLine: command, WaitMsBeforeAsync: 500, toolSummary: 'git add -A' } },
    }),
    ways: () => (WIN ? ['cmd'] : ['sh']),
    exec(way, line, cwd, env, input) {
      if (way === 'cmd') return run(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"${line}"`], input, { cwd, env, windowsVerbatimArguments: true });
      return run('sh', ['-c', line], input, { cwd, env });
    },
    // Só exit 0 com decision deny bloqueia; qualquer falha libera.
    decide(res) {
      if (res.code !== 0) return { failed: true };
      try { const out = JSON.parse(utf8(res.out)); return { deny: out.decision === 'deny', reason: out.reason }; } catch { return { failed: true }; }
    },
  },
  gemini: {
    file: '.gemini/settings.json', event: 'BeforeTool', tool: 'run_shell_command', timeout: 15000, // milissegundos
    groups: (json, event) => json.hooks?.[event] || [],
    payload: (command, cwd) => ({
      session_id: 's', transcript_path: 't', cwd, hook_event_name: 'BeforeTool', timestamp: '2026-12-24T00:00:00.000Z',
      tool_name: 'run_shell_command', tool_input: { command, description: 'git add -A' },
    }),
    ways: () => (WIN ? [powershell && 'powershell', hasPwsh && pwsh].filter(Boolean) : ['bash']),
    exec(way, line, cwd, env, input) {
      const quoted = way === 'bash' ? `'${cwd.replaceAll("'", "'\\''")}'` : `'${cwd.replaceAll("'", "''")}'`;
      let cmd = line.replace(/\$(GEMINI_PROJECT_DIR|GEMINI_CWD|CLAUDE_PROJECT_DIR)/g, () => quoted);
      const opts = { cwd, env: { ...env, GEMINI_PROJECT_DIR: cwd, GEMINI_CWD: cwd, CLAUDE_PROJECT_DIR: cwd } };
      if (way === 'bash') return run('bash', ['-c', cmd], input, opts);
      cmd += '; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }';
      return run(way, ['-NoProfile', '-NonInteractive', '-Command', cmd], input, opts);
    },
    // O código do cliente lê o JSON do stdout antes do exit code: JSON sem decision não bloqueia nem com exit 2,
    // e texto comum com código maior que 1 bloqueia.
    decide(res) {
      const text = utf8(res.out).trim() || utf8(res.err).trim();
      if (!text) return { deny: false };
      try { const out = JSON.parse(text); return { deny: ['deny', 'block'].includes(out.decision), reason: out.reason }; } catch { return { deny: res.code > 1, reason: text, failed: true }; }
    },
  },
};
const RELATIVE = {
  antigravity: 'powershell -NoProfile -ExecutionPolicy Bypass -File .claude/hooks/pre-tool-guard.ps1 antigravity || bash .claude/hooks/pre-tool-guard.sh antigravity',
  gemini: 'echo `# <#` >/dev/null; if command -v powershell >/dev/null 2>&1; then powershell -NoProfile -ExecutionPolicy Bypass -File .claude/hooks/pre-tool-guard.ps1 antigravity; else bash .claude/hooks/pre-tool-guard.sh antigravity; fi; exit 0 #> > $null; powershell -NoProfile -ExecutionPolicy Bypass -File .claude/hooks/pre-tool-guard.ps1 antigravity; exit 0',
};
const select = (c, json) => c.groups(json, c.event)
  .filter((g) => !g.matcher || g.matcher === '*' || new RegExp(g.matcher).test(c.tool)).flatMap((g) => g.hooks);
function project(home, withGuard = true, repo = true) {
  const root = fs.mkdtempSync(path.join(tmp, "projeto d'ação "));
  if (repo) eq(spawnSync('git', ['init', '-q', root], { env: cleanEnv() }).status, 0, 'git init');
  fs.mkdirSync(path.join(root, home.scripts, 'hooks'), { recursive: true });
  if (withGuard) for (const ext of ['ps1', 'sh']) fs.writeFileSync(path.join(root, home.scripts, 'hooks', `pre-tool-guard.${ext}`), lf(path.join(ROOT, home.base, home.scripts, `hooks/pre-tool-guard.${ext}`)));
  return root;
}
/** Kit instalado em subpasta de um repositório que não tem a trava na raiz. */
function nested(home) {
  const top = project(home, false), root = path.join(top, 'a b', 'ção');
  fs.mkdirSync(path.dirname(root)); fs.renameSync(project(home, true, false), root);
  return root;
}
const cleanEnv = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GIT_|CLAUDE_|GEMINI_)/i.test(k)));
// Executa como o cliente e devolve a decisão final. Sem hook aplicável, o comando passa. `root` é a pasta de onde ele chama.
async function ask(c, json, way, root, command, env = cleanEnv()) {
  const hooks = select(c, json);
  if (!hooks.length) return { ran: 0, deny: false };
  assert.equal(hooks.length, 1, 'um só hook aplicável');
  const res = await c.exec(way, hooks[0].command, root, env, JSON.stringify(c.payload(command, root)));
  return { ran: 1, deny: false, ...c.decide(res), res };
}

for (const [client, c] of Object.entries(REG)) {
  test(`${client}: registro na matriz e nos kits`, () => {
    const line = (home) => {
      const rel = path.posix.join(home.base, c.file);
      const json = read(rel);
      const groups = c.groups(json, c.event);
      eq(groups.length, 1, rel); eq(groups[0].matcher, c.tool, `${rel} matcher`); eq(groups[0].hooks.length, 1, rel);
      const h = groups[0].hooks[0];
      eq(h.type, 'command', rel); eq(h.timeout, c.timeout, `${rel} timeout`);
      const refs = [...h.command.matchAll(/[\w.]+\/hooks\/pre-tool-guard\.(?:ps1|sh)/g)].map((m) => m[0]);
      assert.deepEqual([...new Set(refs)].sort(), ['ps1', 'sh'].map((x) => `${home.scripts}/hooks/pre-tool-guard.${x}`), rel);
      for (const ref of refs) assert.ok(fs.existsSync(path.join(ROOT, home.base, ref)), `${rel}: ${ref} não existe`);
      return JSON.stringify(groups).replaceAll(`${home.scripts}/hooks/`, '@/');
    };
    const [matrix, ...kits] = HOMES.map(line);
    for (const kit of kits) eq(kit, matrix, 'paridade do kit');
  });

  test(`${client}: linha registrada, executada como o cliente faz`, () => pool(HOMES.flatMap((home) => c.ways().flatMap((way) => ['raiz', 'subpasta', 'raiz sem Git'].map((where) => ({ home, way, where })))), async ({ home, way, where }) => {
    const json = read(path.posix.join(home.base, c.file));
    const top = project(home, true, where !== 'raiz sem Git');
    const root = where === 'subpasta' ? path.join(top, 'a b', 'ção') : top;
    fs.mkdirSync(root, { recursive: true });
    for (const [cmd, kind] of [['git add -A', 'add'], ['git commit -am "ação"', 'commit'], ['cp a dev-environment/data/sites/x', 'copy']]) {
      const got = await ask(c, json, way, root, cmd);
      eq(got.deny, true, cmd); eq(got.reason, MSG[kind], 'motivo');
      eq(got.res.code, 0, 'saída'); assert.deepEqual(JSON.parse(utf8(got.res.out)), { decision: 'deny', reason: MSG[kind] });
    }
    for (const cmd of ['git add a.txt', 'git commit -m "ação: git add -A"', 'npm test']) {
      const got = await ask(c, json, way, root, cmd);
      eq(got.deny, false, cmd); eq(got.failed, undefined, 'falha do hook');
      eq(got.res.code, 0, 'saída'); eq(utf8(got.res.out), '{}\n', 'stdout');
      // Sem powershell (Linux e macOS), o sh do Antigravity avisa no stderr antes de passar ao bash; o cliente lê só o stdout.
      eq(utf8(got.res.err).replace(/^.*powershell: (?:command )?not found\n/, ''), '', 'stderr');
    }
  }));

  test(`${client}: sem o registro certo, o comando proibido passaria (mutações)`, async () => {
    const good = () => read(c.file);
    const group = (json) => c.groups(json, c.event)[0];
    const root = project(HOMES[0]);
    const way = c.ways()[0];
    eq((await ask(c, good(), way, root, 'git add -A')).deny, true, 'original');
    const holder = (json) => (client === 'gemini' ? json.hooks : json['governance-guard']);
    const mutations = {
      'registro removido': (j) => { delete holder(j)[c.event]; },
      'evento trocado': (j) => { const h = holder(j); h[client === 'gemini' ? 'PreToolUse' : 'BeforeTool'] = h[c.event]; delete h[c.event]; },
      'matcher trocado': (j) => { group(j).matcher = client === 'gemini' ? 'run_command' : 'run_shell_command'; },
    };
    // No Antigravity o script reconhece o cliente pelo payload; no Gemini CLI, sem o argumento, o JSON sai sem decision.
    if (client === 'gemini') mutations['argumento de cliente removido'] = (j) => { const h = group(j).hooks[0]; h.command = h.command.replaceAll(' antigravity', ''); };
    for (const [name, mutate] of Object.entries(mutations)) {
      const json = good(); mutate(json);
      eq((await ask(c, json, way, root, 'git add -A')).deny, false, name);
    }
    // REQ-159: a linha anterior, com caminho relativo, bloqueia na raiz e não acha a trava em subpasta.
    const sub = path.join(root, 'sub'), json = good(); fs.mkdirSync(sub);
    group(json).hooks[0].command = RELATIVE[client];
    eq((await ask(c, json, way, root, 'git add -A')).deny, true, 'relativo na raiz');
    eq((await ask(c, json, way, sub, 'git add -A')).deny, false, 'relativo em subpasta');
    eq((await ask(c, good(), way, sub, 'git add -A')).deny, true, 'registro atual em subpasta');
  });

  // REQ-159, rodada 2: a trava da pasta atual vem antes da raiz que o Git informa.
  test(`${client}: kit fora da raiz do Git e GIT_DIR/GIT_WORK_TREE de outra raiz`, () => pool(HOMES.flatMap((home) => c.ways().flatMap((way) => ['kit em subpasta', 'GIT_DIR', 'GIT_DIR e GIT_WORK_TREE'].map((where) => ({ home, way, where })))), async ({ home, way, where }) => {
    const json = read(path.posix.join(home.base, c.file)), env = cleanEnv();
    let root;
    if (where === 'kit em subpasta') root = nested(home);
    else {
      const other = project(home, false); // outra raiz, sem a trava
      root = project(home); env.GIT_DIR = path.join(other, '.git');
      if (where === 'GIT_DIR e GIT_WORK_TREE') env.GIT_WORK_TREE = other;
    }
    const got = await ask(c, json, way, root, 'git add -A', env);
    eq(got.deny, true, 'proibido'); eq(got.reason, MSG.add, 'motivo'); eq(got.res.code, 0, 'saída');
    const ok = await ask(c, json, way, root, 'git add a.txt', env);
    eq(ok.deny, false, 'permitido'); eq(ok.failed, undefined, 'falha do hook');
  }));

  // Fora da árvore de GIT_WORK_TREE, o --show-cdup responde com o caminho absoluto dela.
  test(`${client}: nome de pasta não vira comando`, () => pool(HOMES.flatMap((home) => c.ways().map((way) => ({ home, way }))), async ({ home, way }) => {
    const outer = path.join(fs.mkdtempSync(path.join(tmp, 'nome ')), 'a$(mkdir INJETADO);mkdir INJETADO;b'), env = cleanEnv();
    eq(spawnSync('git', ['init', '-q', outer], { env }).status, 0, 'git init');
    const root = project(home, false);
    const got = await ask(c, read(path.posix.join(home.base, c.file)), way, root, 'git status', { ...env, GIT_DIR: path.join(outer, '.git'), GIT_WORK_TREE: outer });
    eq(got.deny, false, 'guard ausente'); assert.ok(!fs.existsSync(path.join(root, 'INJETADO')), 'o nome da pasta foi executado');
  }));

  test(`${client}: falha do hook não bloqueia comando permitido`, () => pool(c.ways(), async (way) => {
    const got = await ask(c, read(c.file), way, project(HOMES[0], false), 'git status');
    eq(got.ran, 1, 'hook executado'); eq(got.deny, false, 'guard ausente');
  }));

  test(`${client}: Windows sem Git Bash no PATH`, { skip: !WIN }, () => pool(c.ways().filter((w) => w !== pwsh), async (way) => {
    const env = cleanEnv();
    for (const k of Object.keys(env)) if (/^path$/i.test(k)) delete env[k];
    const sys = path.join(process.env.SystemRoot, 'System32');
    env.PATH = [sys, path.join(sys, 'WindowsPowerShell', 'v1.0')].join(path.delimiter);
    const root = project(HOMES[0]);
    eq((await ask(c, read(c.file), way, root, 'git add -A', env)).deny, true, 'proibido');
    const ok = await ask(c, read(c.file), way, root, 'git add a.txt', env);
    eq(ok.deny, false, 'permitido'); eq(ok.failed, undefined, 'falha do hook');
  }));
}

test('antigravity: no cmd sem powershell, o bash assume', { skip: !WIN || !bash }, () => pool(HOMES.flatMap((home) => ['raiz', 'subpasta', 'kit em subpasta'].map((where) => ({ home, where }))), async ({ home, where }) => {
  const c = REG.antigravity, env = cleanEnv();
  for (const k of Object.keys(env)) if (/^path$/i.test(k)) delete env[k];
  env.PATH = [path.dirname(bash), path.join(path.dirname(bash), '..', 'cmd'), path.dirname(process.execPath)].join(path.delimiter);
  const top = where === 'kit em subpasta' ? nested(home) : project(home);
  const root = where === 'subpasta' ? path.join(top, 'a b', 'ção') : top;
  fs.mkdirSync(root, { recursive: true });
  const got = await ask(c, read(path.posix.join(home.base, c.file)), 'cmd', root, 'git add -A', env);
  eq(got.deny, true, 'proibido'); eq(got.reason, MSG.add, 'motivo');
}));

test('kits: .gemini/settings.json preserva o bloco context', () => {
  for (const { base } of GEMINI_KITS) {
    const { context } = read(path.posix.join(base, '.gemini/settings.json'));
    assert.deepEqual(context, { fileName: 'GEMINI.md', fileFiltering: { respectGitIgnore: true, respectGeminiIgnore: true } }, base);
  }
});

test('.gemini/hooks.json alinhado ao .agents/hooks.json', () => {
  for (const { base } of HOMES) {
    const [old, now] = ['.gemini/hooks.json', '.agents/hooks.json'].map((f) => read(path.posix.join(base, f))['governance-guard'].PreToolUse);
    assert.deepEqual(old, now, base || 'matriz');
  }
});

// ---------------------------------------------------------------- REQ-149: instaladores do kit Gemini e sync-all-repos
// Área descartável com os instaladores e um kit reduzido: a cópia das skills não muda o que se testa aqui.
const INSTALLER = 'scripts/install-spec-driven-gemini-kit';
let area;
function workspace() {
  if (area) return area;
  area = path.join(tmp, 'área de trabalho', 'ws');
  const put = (rel, crlf) => {
    const to = path.join(area, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, crlf ? lf(path.join(ROOT, rel)).replace(/\n/g, '\r\n') : lf(path.join(ROOT, rel)));
  };
  for (const rel of [`${INSTALLER}.ps1`, `${INSTALLER}.sh`, 'scripts/lib/mdd-memory.ps1', 'scripts/lib/mdd-memory.sh', 'scripts/sync-all-repos.ps1']) put(rel);
  for (const lang of ['pt-br', 'en']) {
    const kit = `templates/${lang}/templates/spec-driven-project-gemini-kit`;
    // Checkout do Windows pode trazer os JSON em CRLF: o kit EN fica assim, para os dois scripts.
    for (const rel of ['GEMINI.md', '.geminiignore', '.aiexclude', '.gemini/settings.json', '.gemini/hooks.json', '.gemini/hooks/pre-tool-guard.ps1', '.gemini/hooks/pre-tool-guard.sh', '.agents/hooks.json']) put(`${kit}/${rel}`, lang === 'en' && rel.endsWith('.json'));
    // Sem fs.cpSync: no Node 22 do Windows, ele grava um destino com acento em outra pasta ("Ã¡rea"), sem erro.
    const memory = `templates/${lang}/mdd-boilerplate/memory`;
    for (const entry of fs.readdirSync(path.join(ROOT, memory), { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const from = path.join(entry.parentPath, entry.name), to = path.join(area, path.relative(ROOT, from));
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(from, to);
    }
  }
  return area;
}
const INSTALLERS = [
  (powershell || hasPwsh) && { name: 'ps1', run: (dir, force, lang) => run(powershell ? 'powershell' : pwsh, [...PS_ARGS, path.join(workspace(), `${INSTALLER}.ps1`), '-TargetRepoPath', dir, '-Language', lang, ...(force ? ['-Force'] : [])], '') },
  bash && { name: 'sh', run: (dir, force, lang) => run(bash, [path.join(workspace(), `${INSTALLER}.sh`).replaceAll('\\', '/'), dir.replaceAll('\\', '/'), '--language', lang, ...(force ? ['--force'] : [])], '') },
].filter(Boolean);
const FILES = { gemini: '.gemini/settings.json', antigravity: '.agents/hooks.json' };
const kitText = (rel, lang = 'pt-br') => lf(path.join(ROOT, `templates/${lang}/templates/spec-driven-project-gemini-kit`, rel));
const guards = (client, text) => { const c = REG[client]; return c.groups(JSON.parse(text.replace(/^\uFEFF/, '')), c.event).flatMap((g) => g.hooks).filter((h) => h.command.includes('pre-tool-guard.')); };
const own = { name: 'meu', type: 'command', command: 'bash meu.sh "ação"' };
// Cada cenário: conteúdo do usuário e resultado esperado (merge, same = já registrado, warn = preservado com aviso).
const SCENARIOS = {
  'sem arquivos': { gemini: [null, 'new'], antigravity: [null, 'new'] },
  'chaves e hooks do usuário': {
    gemini: [JSON.stringify({ theme: 'ação', n: 1.50, mcpServers: { a: { args: [] } }, hooks: { BeforeTool: [{ matcher: 'write_file', hooks: [own] }], AfterTool: [{ hooks: [own] }] } }, null, 2) + '\n', 'merge'],
    antigravity: [JSON.stringify({ meu: { PreToolUse: [{ matcher: 'run_command', hooks: [own] }] } }, null, 4), 'merge'],
  },
  'sem hooks, em CRLF, com BOM e barras escapadas': {
    gemini: ['\uFEFF{\r\n\t"url": "https:\\/\\/x\\u00e7",\r\n\t"big": 12345678901234567890, "date": "2026-01-01T00:00:00Z"\r\n}\r\n', 'merge'],
    antigravity: ['{\r\n  "governance-guard": { "enabled": true }\r\n}\r\n', 'merge'],
  },
  'objetos vazios': { gemini: ['{}', 'merge'], antigravity: ['{"governance-guard":{"PreToolUse":[]}}', 'merge'] },
  'hooks vazio e guarda citada fora do evento': { gemini: ['{"hooks":{},"nota":{"BeforeTool":{"command":"pre-tool-guard.sh"}}}', 'merge'], antigravity: ['{ }\n', 'merge'] },
  'guarda já registrada em outro grupo ou com outra linha': {
    gemini: ['{"hooks":{"BeforeTool":[{"matcher":"run_shell_command|x","hooks":[{"type":"command","command":"bash .gemini\\/hooks\\/pre-tool-guard.sh antigravity || true"}]}]}}', 'differs'],
    antigravity: [kitText('.agents/hooks.json').replace('governance-guard', 'outro'), 'same'],
  },
  'comentários': { gemini: ['{\n  // meu\n  "theme": "x"\n}\n', 'warn'], antigravity: ['{ "a": {} /* x */ }', 'warn'] },
  'JSON inválido': { gemini: ['{"theme": "x",}', 'warn'], antigravity: ['{"a": {}', 'warn'] },
  'formato inesperado': { gemini: ['{"hooks":[]}', 'warn'], antigravity: ['{"governance-guard":{"PreToolUse":{}}}', 'warn'] },
  'chave repetida e arquivo vazio': { gemini: ['{"hooks":{},"hooks":{"BeforeTool":[]}}', 'warn'], antigravity: ['', 'warn'] },
  'raiz não é objeto e lixo no fim': { gemini: ['[]', 'warn'], antigravity: ['{} {}', 'warn'] },
};
const LOG = { new: /Installed: /, merge: /Merged governance hook into: /, same: /Governance hook already registered: /, differs: /command different from the kit\. The file was kept/, warn: /was kept unchanged/ };

test('instaladores Gemini: registram a trava e preservam o que é do usuário', { skip: !INSTALLERS.length }, () => pool(
  Object.entries(SCENARIOS).flatMap(([name, files], i) => (i < 3 ? [false, true] : [false]).map((force) => ({ name, files, force, lang: (i + force) % 2 ? 'en' : 'pt-br' }))), async ({ name, files, force, lang }) => {
    const results = [];
    for (const inst of INSTALLERS) {
      const dir = fs.mkdtempSync(path.join(tmp, "alvo d'ação "));
      for (const [client, rel] of Object.entries(FILES)) {
        fs.mkdirSync(path.join(dir, path.dirname(rel)), { recursive: true });
        fs.writeFileSync(path.join(dir, path.dirname(rel), 'do-usuario.json'), '{}');
        if (files[client][0] !== null) fs.writeFileSync(path.join(dir, rel), files[client][0]);
      }
      const state = () => Object.values(FILES).map((rel) => fs.readFileSync(path.join(dir, rel), 'utf8'));
      const first = await inst.run(dir, force, lang);
      eq(first.code, 0, `${inst.name}: ${utf8(first.err)}`);
      const after = state();
      Object.entries(FILES).forEach(([client, rel], i) => {
        const [before, want] = files[client];
        const text = after[i];
        const line = first.out.toString('latin1').split(/\r?\n/).filter((l) => l.replaceAll('\\', '/').includes(rel) && !l.startsWith('Warning: hook in'));
        eq(line.length, 1, `${inst.name} ${rel}: ${line}`); assert.match(line[0], LOG[want], inst.name);
        assert.ok(fs.existsSync(path.join(dir, path.dirname(rel), 'do-usuario.json')));
        if (want === 'new') return eq(text.replace(/\r\n/g, '\n'), kitText(rel, lang), rel);
        if (want !== 'merge') return eq(text, before, `${inst.name} ${rel}`);
        const kit = guards(client, kitText(rel, lang));
        assert.deepEqual(guards(client, text), kit, 'um registro, igual ao do kit');
        // Retirado o trecho inserido, sobra byte a byte o que era do usuário.
        let a = 0; while (text[a] === before[a] && a < before.length) a++;
        let b = 0; while (b < before.length - a && text[text.length - 1 - b] === before[before.length - 1 - b]) b++;
        eq(a + b, before.length, `${inst.name} ${rel}: conteúdo do usuário mudou`);
        eq(/(^|[^\r])\n/.test(text.slice(a, text.length - b)), !before.includes('\r\n'), 'fim de linha do trecho');
      });
      if (!force) { // a segunda vez é com -Force/--force, que também não pode duplicar nem sobrescrever
        eq((await inst.run(dir, true, lang)).code, 0, 'segunda execução');
        assert.deepEqual(state(), after, `${inst.name}: a segunda execução mudou o arquivo`);
      }
      results.push(after.map((t, i) => (files[Object.keys(FILES)[i]][1] === 'new' ? t.replace(/\r\n/g, '\n') : t)));
    }
    if (results.length > 1) assert.deepEqual(results[0], results[1], 'os dois scripts devem dar o mesmo resultado');
  }));

test('instaladores Gemini: simulação não grava', { skip: !bash }, async () => {
  const dir = path.join(tmp, 'só simulação');
  const res = await run(bash, [path.join(workspace(), `${INSTALLER}.sh`).replaceAll('\\', '/'), dir.replaceAll('\\', '/'), '--dry-run'], '');
  eq(res.code, 0, `saída: ${utf8(res.err)}`); eq(fs.existsSync(dir), false, 'pasta criada');
});

// O script resolve os satélites como pastas irmãs da sua: na área descartável, só existem os repositórios criados aqui.
for (const withHooks of [true, false]) test(`sync-all-repos.ps1 inclui o registro de .agents/ no commit seletivo${withHooks ? '' : ' só se ele existir'}`, { skip: !powershell }, async () => {
  // Sem os instaladores na área, o script segue só com o commit, e .agents/hooks.json não é criado.
  const ws = withHooks ? workspace() : path.join(tmp, 'sem instaladores', 'ws');
  if (!withHooks) { fs.mkdirSync(path.join(ws, 'scripts'), { recursive: true }); fs.copyFileSync(path.join(ROOT, 'scripts/sync-all-repos.ps1'), path.join(ws, 'scripts/sync-all-repos.ps1')); }
  const repo = path.join(path.dirname(ws), 'conn2flow-site'), remote = path.join(tmp, `remoto-${withHooks}.git`);
  const env = { ...cleanEnv(), GIT_CONFIG_GLOBAL: path.join(tmp, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1' };
  fs.writeFileSync(env.GIT_CONFIG_GLOBAL, '[user]\n\tname = Teste\n\temail = teste@example.com\n[core]\n\tautocrlf = false\n');
  const git = (...args) => { const r = spawnSync('git', args, { env, encoding: 'utf8' }); eq(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`); return r.stdout; };
  git('init', '-q', '--bare', remote); git('init', '-q', '-b', 'main', repo); git('-C', repo, 'remote', 'add', 'origin', remote);
  // Os outros kits não estão na área: os caminhos que o script espera deles são criados aqui.
  for (const dir of ['.claude', '.cursor', '.github', '.gemini']) {
    fs.mkdirSync(path.join(repo, dir, 'skills/c2f-tailwind-css-architecture'), { recursive: true });
    fs.writeFileSync(path.join(repo, dir, 'skills/c2f-tailwind-css-architecture/SKILL.md'), 'x\n');
  }
  fs.mkdirSync(path.join(repo, '.codex')); fs.writeFileSync(path.join(repo, '.codex/a.txt'), 'x\n');
  fs.mkdirSync(path.join(repo, '.agents')); fs.writeFileSync(path.join(repo, '.agents/mcp_config.json'), '{}\n');
  fs.writeFileSync(path.join(repo, 'alheio.txt'), 'x\n');
  const res = await run('powershell', [...PS_ARGS, path.join(ws, 'scripts/sync-all-repos.ps1'), '-Force', '-CommitAndPush'], '', { env });
  eq(res.code, 0, `saída: ${res.err.toString('latin1')}`);
  const files = git('-C', repo, 'ls-tree', '-r', '--name-only', 'HEAD').split('\n');
  for (const f of ['.codex/a.txt', ...(withHooks ? ['.agents/hooks.json', '.gemini/settings.json'] : [])]) assert.ok(files.includes(f), `${f} fora do commit`);
  for (const f of ['alheio.txt', '.agents/mcp_config.json']) assert.ok(!files.includes(f), `${f} entrou no commit`);
  eq(git('-C', repo, 'rev-parse', 'HEAD'), git('-C', remote, 'rev-parse', 'main'), 'envio ao remoto');
});
