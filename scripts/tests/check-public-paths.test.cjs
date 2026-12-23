'use strict';
// REQ-135 e REQ-141 · testes de check-public-paths.cjs. Uso: node --test scripts/tests/check-public-paths.test.cjs
// Cada caso cria um repositório Git temporário fora da árvore, com nomes de usuário fictícios.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, 'check-public-paths.cjs');
const USER = 'fulano';
const RAW = { 'memory/raw/log.txt': `C:/Users/${USER}/x\n` }; // mantém o nome presente em exceção
const RUNNER_REFUSED = 'ERRO: o nome informado é o do runner da CI, que não prova nada sobre o repositório. NADA FOI VERIFICADO\n';
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GIT_|CI$|C2F_PUBLIC_PATHS_USER$)/i.test(k)));

function git(root, ...args) {
  const res = spawnSync('git', ['-C', root, '-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', ...args], { env: cleanEnv, encoding: 'utf8' });
  assert.equal(res.status, 0, res.stderr);
}
function repo(t, files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'public paths ção '));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  git(root, 'init', '-q');
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), content);
    git(root, 'add', '--', name);
  }
  return root;
}
function check(root, { user = USER, before = [], args = [], env = {}, node = [], script = SCRIPT } = {}) {
  const argv = [...node, script, ...before, '--root', root, ...(user ? ['--user', user] : []), ...args];
  const res = spawnSync(process.execPath, argv, { env: { ...cleanEnv, ...env }, encoding: 'utf8' });
  return { code: res.status, out: res.stdout + res.stderr };
}

test('reprova cada forma do caminho e não ecoa o nome', (t) => {
  const forms = {
    'barra.md': 'c:/Users/fulano/proj', 'contrabarra.md': 'C:\\Users\\fulano\\proj',
    'json.json': '{"p":"C:\\\\Users\\\\fulano\\\\proj"}', 'json2.json': 'C:\\\\\\\\Users\\\\\\\\fulano',
    'php.json': '{"p":"C:\\/Users\\/fulano\\/proj"}', 'bash.sh': 'cd /c/Users/fulano',
    'caixa.md': 'c:\\users\\FULANO\\x', 'frase.md': 'fica em C:/Users/fulano.', 'crlf.md': 'a\r\nC:/Users/fulano\r\nb\r\n',
    'enfase.md': '_C:/Users/fulano_', 'url.md': 'file:///c%3A%5CUsers%5Cfulano%5Cx', 'url2.md': 'c%3a%2fusers%2ffulano%2fx',
    'u005c.json': '"C:\\u005cUsers\\u005cfulano\\u005cx"', 'u002f.json': '"C:\\u002FUsers\\u002Ffulano"',
  };
  const { code, out } = check(repo(t, { ...RAW, ...forms }));
  assert.equal(code, 1, out);
  for (const name of Object.keys(forms)) assert.ok(out.includes(`  ${name}: linha(s) `), `${name}\n${out}`);
  assert.match(out, /crlf\.md: linha\(s\) 2\n/);
  assert.doesNotMatch(out, /fulano/i);
});

test('aprova nomes mais longos, placeholders e arquivo não rastreado', (t) => {
  const root = repo(t, {
    ...RAW,
    'ok.md': ['fulanos', 'fulano2', 'fulanoé', 'fulano.silva', 'fulano-2', 'fulano_b', 'fulano\u0335', '<usuário>', 'sicrano']
      .map((n) => `C:/Users/${n}/x`).join('\n') + '\n%USERPROFILE%/x\n$env:USERPROFILE\\x\nfulano\nUsers%20fulano Users%5Cfulanos Users u005cfulano\n',
    'latin1.md': Buffer.from('C:/Users/fulanoé/x', 'latin1'),
    'utf16.log': Buffer.from('\uFEFFC:/Users/fulanoé/x', 'utf16le'),
  });
  fs.writeFileSync(path.join(root, 'solto.md'), 'C:/Users/fulano/x');
  const { code, out } = check(root);
  assert.equal(code, 0, out);
  assert.match(out, /APROVADO/);
});

test('metacaracteres do nome são literais', (t) => {
  const user = 'a.b+(c)$';
  const raw = { 'memory/raw/x': `Users/${user}/` };
  assert.equal(check(repo(t, { ...raw, 'n.md': 'Users/aXb+(c)$/ Users/a.bb(c)/' }), { user }).code, 0);
  assert.equal(check(repo(t, { ...raw, 'n.md': `Users/${user}/` }), { user }).code, 1);
});

test('nome com acento e espaço: UTF-8, NFD, Latin-1 e escape JSON', (t) => {
  const user = 'José Ção';
  const { code, out } = check(repo(t, {
    'a.md': `Users/${user}/x`, 'b.md': `Users/${user.normalize('NFD')}/x`,
    'c.md': Buffer.from(`Users/${user}/x`, 'latin1'), 'd.json': '"Users\\\\Jos\\u00e9 \\u00c7\\u00e3o\\\\x"',
  }), { user });
  assert.equal(code, 1, out);
  for (const name of ['a.md', 'b.md', 'c.md', 'd.json']) assert.ok(out.includes(`  ${name}: `), `${name}\n${out}`);
});

test('binário, UTF-16, nomes de arquivo especiais e caminho no próprio nome', (t) => {
  const utf16 = Buffer.from('\uFEFFa\nC:\\Users\\fulano\\x\n', 'utf16le');
  const { code, out } = check(repo(t, {
    ...RAW,
    'bin.dat': Buffer.concat([Buffer.from([0, 1, 2, 255]), Buffer.from('C:/Users/fulano/x')]),
    'bin16.dat': Buffer.concat([Buffer.from([1]), Buffer.from('C:/Users/fulano/x', 'utf16le')]),
    'bin16par.dat': Buffer.from('a\nC:/Users/fulano/x', 'utf16le'), 'cstr.dat': 'C:/Users/fulano\0outro',
    'le.log': utf16, 'be.log': Buffer.from(utf16).swap16(),
    'pasta ção/nota é.md': 'C:/Users/fulano/x', 'c/Users/fulano/vazio.txt': '',
  }));
  assert.equal(code, 1, out);
  assert.match(out, /bin\.dat: binário/);
  assert.match(out, /bin16\.dat: binário/);
  assert.match(out, /bin16par\.dat: binário/);
  assert.match(out, /cstr\.dat: binário/);
  assert.match(out, /le\.log: linha\(s\) 2\n/);
  assert.match(out, /be\.log: linha\(s\) 2/);
  assert.match(out, /pasta ção\/nota é\.md: linha\(s\) 1/);
  assert.match(out, /Users\/<usuário>\/vazio\.txt: no nome do arquivo/);
});

test('log UTF-16 com linhas UTF-8 acrescentadas, em qualquer alinhamento, sem contar linha em dobro', (t) => {
  const u16 = (text) => Buffer.from(text, 'utf16le');
  const { code, out } = check(repo(t, {
    ...RAW,
    'utf8.log': Buffer.concat([u16('\uFEFFlog\n'), Buffer.from('C:/Users/fulano/x\n')]),
    'impar.log': Buffer.concat([u16('\uFEFFlog\n'), Buffer.from('abc\n!'), u16('C:/Users/fulano/x\n')]),
    'misto.log': Buffer.concat([u16('\uFEFFC:/Users/fulano/x\n'), Buffer.from('ok\nC:/Users/fulano/x\n')]),
  }));
  assert.equal(code, 1, out);
  assert.match(out, /FORA DAS EXCEÇÕES: 3 arquivo\(s\), 4 linha\(s\)/);
  assert.match(out, /utf8\.log: linha\(s\) 2\n/);
  assert.match(out, /impar\.log: linha\(s\) 3\n/);
  assert.match(out, /misto\.log: linha\(s\) 1, 3\n/);
});

test('nome fora do Latin-1 em UTF-16, com e sem deslocamento', (t) => {
  const text = Buffer.from('C:/Users/Paweł/x', 'utf16le');
  const { code, out } = check(repo(t, { 'par.dat': text, 'impar.dat': Buffer.concat([Buffer.from('!'), text]) }), { user: 'Paweł' });
  assert.equal(code, 1, out);
  assert.match(out, /FORA DAS EXCEÇÕES: 2 arquivo/);
});

test('UTF-16 sem ocorrência é examinado até o fim: par, ímpar, com e sem BOM, no disco e no índice', (t) => {
  const files = { ...RAW, 'um.dat': Buffer.from([0]), 'dois.dat': Buffer.from([0, 0]) };
  for (let i = 0; i < 20; i++) {
    const text = 'linha limpa\r\n'.repeat(20 + 7 * i);
    for (const [kind, content] of [['bom', `\uFEFF${text}`], ['sem-bom', text]]) {
      const even = Buffer.from(content, 'utf16le');
      files[`${kind}-par${i}.log`] = even;
      files[`${kind}-impar${i}.log`] = Buffer.concat([even, Buffer.from('!')]);
    }
  }
  const root = repo(t, files);
  const clean = check(root);
  assert.equal(clean.code, 0, `saída ${clean.code}: ${clean.out}`);
  assert.match(clean.out, /APROVADO/);
  for (const name of ['bom-par3.log', 'bom-impar3.log', 'sem-bom-par3.log', 'sem-bom-impar3.log']) fs.writeFileSync(path.join(root, name), 'limpo');
  const fromIndex = check(root);
  assert.equal(fromIndex.code, 0, `saída ${fromIndex.code}: ${fromIndex.out}`);
});

test('disco e índice divergentes: qualquer das versões reprova', (t) => {
  const root = repo(t, { ...RAW, 'indice.md': 'C:/Users/fulano/x', 'disco.md': 'limpo', 'nenhum.md': 'limpo' });
  fs.writeFileSync(path.join(root, 'indice.md'), 'limpo agora');
  fs.writeFileSync(path.join(root, 'disco.md'), 'C:/Users/fulano/x');
  fs.writeFileSync(path.join(root, 'nenhum.md'), 'limpo agora');
  const { code, out } = check(root);
  assert.equal(code, 1, out);
  assert.match(out, /FORA DAS EXCEÇÕES: 2 arquivo/);
  assert.match(out, /indice\.md \(versão preparada no índice; o disco está limpo\): linha\(s\) 1/);
  assert.match(out, /disco\.md: linha\(s\) 1/);
  git(root, 'add', '--', 'indice.md');
  fs.writeFileSync(path.join(root, 'disco.md'), 'limpo');
  assert.equal(check(root).code, 0);
});

test('GIT_DIR e afins herdados não desviam a verificação; GIT_INDEX_FILE é respeitado', (t) => {
  const root = repo(t, { ...RAW, 'n.md': 'C:/Users/fulano/x' });
  const other = repo(t, RAW);
  const gitDir = path.join(other, '.git');
  assert.equal(check(root, { env: { GIT_DIR: gitDir } }).code, 1);
  assert.equal(check(root, { env: { GIT_DIR: gitDir, GIT_WORK_TREE: other, GIT_COMMON_DIR: gitDir, GIT_PREFIX: 'x/' } }).code, 1);
  // Ocorrência só no índice: depende de o Git comparar com o disco certo e ler o blob do repositório certo.
  // A cópia em "other" imita tamanho e data do arquivo indexado, para o Git desviado não ver diferença.
  git(root, 'config', 'core.checkStat', 'minimal');
  const { atime, mtime } = fs.statSync(path.join(root, 'n.md'));
  fs.writeFileSync(path.join(other, 'n.md'), 'C:/Users/fulano/x');
  fs.utimesSync(path.join(other, 'n.md'), atime, mtime);
  fs.writeFileSync(path.join(root, 'n.md'), 'limpo');
  assert.equal(check(root, { env: { GIT_WORK_TREE: other } }).code, 1);
  assert.equal(check(root, { env: { GIT_COMMON_DIR: gitDir } }).code, 1);
  assert.equal(check(root, { env: { GIT_INDEX_FILE: path.join(gitDir, 'index') } }).code, 0);
});

test('submódulo não examinado sai com 2', (t) => {
  const root = repo(t, RAW);
  git(root, 'update-index', '--add', '--cacheinfo', `160000,${'a'.repeat(40)},sub`);
  const { code, out } = check(root);
  assert.equal(code, 2, out);
  assert.match(out, /submódulo não examinado: sub/);
  assert.doesNotMatch(out, /APROVADO/);
});

test('mensagens de erro não expõem o nome', (t) => {
  const root = repo(t, RAW);
  const nowhere = path.join(root, 'Users', USER, 'nada');
  for (const res of [
    check(nowhere), check(nowhere, { user: 'sicrano' }), check(root, { user: null, args: [`--user=${USER}`] }),
    check(root, { user: null, args: [USER] }), check(root, { args: ['--root', nowhere] }),
    check(path.join(root, USER, 'nada')), check(path.join(root, USER.toUpperCase(), 'nada')),
  ]) {
    assert.equal(res.code, 2, res.out);
    assert.doesNotMatch(res.out, /fulano/i);
  }
  // Exceção inesperada: a pilha do Node cita o caminho do script.
  const dir = path.join(root, 'Users', USER);
  fs.mkdirSync(dir, { recursive: true });
  const copy = path.join(dir, 'c.cjs');
  fs.writeFileSync(copy, fs.readFileSync(SCRIPT, 'utf8').replace('const files = trackedFiles(opts.root);', 'null.x;'));
  for (const user of [USER, 'sicrano']) {
    const res = spawnSync(process.execPath, [copy, '--user', user], { env: cleanEnv, encoding: 'utf8' });
    assert.equal(res.status, 2);
    assert.match(res.stderr, /TypeError[\s\S]*c\.cjs/);
    assert.doesNotMatch(res.stderr, /fulano/i);
  }
});

test('lista de exceções é exatamente a aprovada na REQ-135', (t) => {
  const { out } = check(repo(t, RAW), { args: ['--list'] });
  assert.deepEqual([...out.matchAll(/^  motivo · (.+?) · .+$/gm)].map((m) => m[1]).sort(), [
    'memory/raw/', '.gemini/skills/', '.claude/skills/', '.codex/skills/', '.github/skills/', '.cursor/skills/', 'templates/',
    'mcp-hub/src/tools/c2fCommand.ts', 'mcp-hub/dist/tools/c2fCommand.js',
    '.mcp.json', '.vscode/mcp.json', '.cursor/mcp.json', '.codex/config.toml', '.gemini/mcp_config.json', '.gemini/c2f-infra-state.json',
    'scripts/normalize-symbol.js', 'scripts/generate-pure-symbol.js', 'scripts/extract-symbol.js', 'scripts/archive/extract-icon.js',
    'scripts/git/create-agent-worktree.ps1', 'scripts/memory/batch-069.cjs',
  ].sort());
});

test('rastreado ausente do disco é lido do índice', (t) => {
  const root = repo(t, { ...RAW, 'some.md': 'C:/Users/fulano/x' });
  fs.rmSync(path.join(root, 'some.md'));
  const { code, out } = check(root);
  assert.equal(code, 1, out);
  assert.match(out, /some\.md \(ausente do disco, lido do índice\)/);
});

test('exceções: pasta por prefixo, arquivo só exato, obsoletas avisadas, --list por classe', (t) => {
  const hit = 'C:/Users/fulano/x';
  const excepted = { ...RAW, '.claude/skills/s/SKILL.md': hit, 'templates/en/a.md': hit, '.mcp.json': hit, 'scripts/extract-symbol.js': hit };
  const ok = check(repo(t, excepted));
  assert.equal(ok.code, 0, ok.out);
  assert.match(ok.out, /exceção obsoleta, não casa com nada: \.vscode\/mcp\.json/);
  assert.doesNotMatch(ok.out, /obsoleta[^\n]*(memory\/raw|\.mcp\.json\n[^A])/);
  assert.doesNotMatch(ok.out, /SKILL\.md/);

  const listed = check(repo(t, excepted), { args: ['--list'] });
  assert.equal(listed.code, 0, listed.out);
  assert.match(listed.out, /skills: 1 arquivo\(s\), 1 linha\(s\)[\s\S]*SKILL\.md: linha\(s\) 1/);

  const near = check(repo(t, { ...excepted, 'sub/.mcp.json': hit, 'scripts/extract-symbol.js.md': hit, 'memory/rawx/a.md': hit, 'docs/templates/a.md': hit }), { args: ['--list'] });
  assert.equal(near.code, 1, near.out);
  assert.match(near.out, /FORA DAS EXCEÇÕES: 4 arquivo\(s\)/);
});

test('sem nome, uso inválido e fora do Git saem com 2', (t) => {
  const root = repo(t, RAW);
  const none = check(root, { user: null, env: { USERNAME: USER, USER } });
  assert.equal(none.code, 2, none.out);
  assert.match(none.out, /NADA FOI VERIFICADO/);
  assert.equal(check(root, { user: null, env: { C2F_PUBLIC_PATHS_USER: USER } }).code, 0);
  assert.equal(check(root, { user: '  ' }).code, 2);
  assert.equal(check(root, { user: 'Users/fulano' }).code, 2);
  assert.equal(check(root, { args: ['--lista'] }).code, 2);
  assert.equal(check(root, { args: ['--user'] }).code, 2);
  assert.equal(check(path.join(root, 'memory')).code, 2);
  assert.equal(check(path.join(root, 'nao-existe')).code, 2);
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-'));
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }));
  for (const [dir, message] of [[outside, /git rev-parse falhou/], [repo(t, {}), /nenhum arquivo rastreado/]]) {
    const res = check(dir);
    assert.equal(res.code, 2, res.out);
    assert.match(res.out, message);
  }
});

test('nome ausente é inconclusivo e o nome do runner é recusado na CI', (t) => {
  const root = repo(t, RAW);
  const absent = check(root, { user: 'sicrano' });
  assert.equal(absent.code, 2, absent.out);
  assert.match(absent.out, /INCONCLUSIVO/);
  assert.doesNotMatch(absent.out, /APROVADO/);
  assert.equal(check(root, { user: 'sicrano', args: ['--allow-absent'] }).code, 0);
  const account = os.userInfo().username;
  for (const user of [account.toLowerCase(), account.toUpperCase()]) {
    const runner = check(root, { user, env: { CI: 'true' } });
    assert.equal(runner.code, 2, runner.out);
    assert.equal(runner.out, RUNNER_REFUSED);
  }
});

test('conta da CI chamada runner ou runneradmin: o texto fixo sobrevive e o nome não vaza', (t) => {
  const root = repo(t, RAW);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const account of ['runner', 'runneradmin', 'nome', 'git']) {
    const preload = path.join(dir, `${account}.cjs`);
    fs.writeFileSync(preload, `const os = require('node:os'); const real = os.userInfo; os.userInfo = () => ({ ...real(), username: '${account}' });`);
    const as = (options) => check(root, { node: ['--require', preload], ...options });
    const refused = as({ user: account.toUpperCase(), env: { CI: 'true' } });
    assert.deepEqual([refused.code, refused.out], [2, RUNNER_REFUSED]);
    // O que vem de fora continua sem o nome, seja o da conta ou o informado.
    const argument = as({ args: [`--${account}`] });
    assert.deepEqual([argument.code, argument.out], [2, 'ERRO: argumento desconhecido: --<usuário>\n']);
    const nowhere = as({ args: ['--root', path.join(root, account, USER, 'nada')] });
    assert.equal(nowhere.code, 2, nowhere.out);
    assert.match(nowhere.out, /^ERRO: git rev-parse falhou .*<usuário>.<usuário>.nada/);
  }
});

test('B2: argumento desconhecido antes do nome e caminho com o nome fora de Users/ não o expõem', (t) => {
  const root = repo(t, { ...RAW, 'notas/fulano/a.md': 'C:/Users/fulano/x', 'notas/Fulano-2.md': 'C:/Users/fulano/x', 'src/Users/tela/fulanos.md': 'C:/Users/fulano/x' });
  const unknown = 'ERRO: argumento desconhecido: --<usuário>\n';
  for (const options of [
    { before: ['--fulano'] }, { before: ['--FULANO=1'] }, { before: ['--fulano'], user: ' fulano ' }, { before: ['--fulano'], user: 'C:/Users/fulano' },
    { before: ['--fulano', '--user', USER], user: 'sicrano' }, { before: ['--fulano'], user: null, args: ['--user=fulano'] },
    { before: ['--fulano'], user: null, env: { C2F_PUBLIC_PATHS_USER: USER } },
  ]) {
    const res = check(root, options);
    assert.deepEqual([res.code, res.out], [2, unknown], JSON.stringify(options));
  }
  const { code, out } = check(root, { args: ['--list'] });
  assert.equal(code, 1, out);
  assert.match(out, /^  notas\/<usuário>\/a\.md: linha\(s\) 1$/m);
  assert.match(out, /^  notas\/<usuário>-2\.md: linha\(s\) 1$/m);
  assert.match(out, /^  src\/Users\/tela\/fulanos\.md: linha\(s\) 1$/m, 'caminho sem o nome continua localizável');
  // Nome igual a uma palavra das mensagens: só o valor de fora é trocado.
  const word = check(root, { user: 'exige', before: ['--root', 'x', '--exige'] });
  assert.equal(word.out, 'ERRO: argumento desconhecido: --<usuário>\n');
  assert.equal(check(root, { user: 'valor', args: ['--root'] }).out, 'ERRO: --root exige um valor\n');
  const own = check(repo(t, { 'arquivo/a.md': 'C:/Users/arquivo/x' }), { user: 'arquivo' });
  assert.match(own.out, /^FORA DAS EXCEÇÕES: 1 arquivo\(s\), 1 linha\(s\)\n  <usuário>\/a\.md: linha\(s\) 1\n/);
  assert.match(own.out, /REPROVADO: 1 arquivo\(s\)/);
});

const LIMIT = 256 * 1024;
const text = (size, eol = '\n') => `${'x'.repeat(63)}${eol}`.repeat(Math.ceil(size / (63 + eol.length))).slice(0, size);

test('evidência: cada extensão recusada, em qualquer caixa, só em completions/ e memory/raw/', (t) => {
  const types = ['zip', '7z', 'rar', 'tar', 'gz', 'tgz', 'vsix', 'sqlite', 'db', 'tar.gz', 'ZIP', 'Tar.Gz'];
  const bad = types.flatMap((type, i) => [`completions/p${i}.${type}`, `memory/raw/active/x/p${i}.${type}`]);
  const { code, out } = check(repo(t, { ...RAW, ...Object.fromEntries(bad.map((name) => [name, 'x'])) }));
  assert.equal(code, 1, out);
  for (const name of bad) assert.ok(out.includes(`\n  ${name}: pacote ou binário\n`), `${name}\n${out}`);
  assert.match(out, new RegExp(`EVIDÊNCIAS: ${bad.length} recusada\\(s\\), 0 legada`));
  assert.match(out, /REPROVADO: 24 evidência\(s\) recusada\(s\)/);
  assert.doesNotMatch(out, /APROVADO/);
  const ok = check(repo(t, {
    ...RAW, 'dist/a.zip': 'x', 'completionsx/a.zip': 'x', 'memory/rawx/a.db': 'x', 'sub/completions/a.zip': 'x', 'docs/g.txt': text(LIMIT + 1),
    'completions/zip': 'x', 'completions/a.zip.md': 'x', 'completions/a.dbx': 'x', 'completions/azip': 'x', 'completions/a.png': 'x', 'completions/a.json': '{}',
  }));
  assert.equal(ok.code, 0, ok.out);
  assert.match(ok.out, /EVIDÊNCIAS: 0 recusada/);
});

test('evidência: 262144 bytes passam e 262145 reprovam', (t) => {
  const { code, out } = check(repo(t, {
    ...RAW, 'completions/igual.json': text(LIMIT), 'memory/raw/igual.log': text(LIMIT),
    'completions/mais.json': text(LIMIT + 1), 'memory/raw/mais.log': text(LIMIT + 1),
  }));
  assert.equal(code, 1, out);
  assert.match(out, /EVIDÊNCIAS: 2 recusada/);
  for (const name of ['completions/mais.json', 'memory/raw/mais.log']) assert.ok(out.includes(`  ${name}: 262145 bytes, acima de 262144\n`), out);
});

test('evidência: índice e disco divergentes, ausente do disco, CRLF do checkout e nome oculto', (t) => {
  const file = 'completions/a.json';
  const root = repo(t, { ...RAW, [file]: text(LIMIT + 1) });
  fs.writeFileSync(path.join(root, file), 'leve');
  assert.match(check(root).out, /a\.json: 262145 bytes, acima de 262144\n/);
  fs.rmSync(path.join(root, file));
  assert.equal(check(root).code, 1, 'pesado só no índice');
  fs.writeFileSync(path.join(root, file), 'leve');
  git(root, 'add', '--', file);
  assert.equal(check(root).code, 0);
  fs.writeFileSync(path.join(root, file), text(LIMIT + 1));
  const disk = check(root);
  assert.equal(disk.code, 1, disk.out);
  assert.match(disk.out, /a\.json: 262145 bytes, acima de 262144 \(versão do disco\)/);
  // No limite com LF, acima dele com CRLF: o Git guarda LF.
  fs.writeFileSync(path.join(root, file), text(LIMIT).replace(/\n/g, '\r\n'));
  const crlf = check(root);
  assert.equal(crlf.code, 0, crlf.out);

  const named = check(repo(t, { ...RAW, 'completions/fulano/a.zip': 'x' }));
  assert.equal(named.code, 1, named.out);
  assert.match(named.out, /completions\/<usuário>\/a\.zip: pacote ou binário/);
  assert.doesNotMatch(named.out, /fulano/i);
});

test('evidência não rastreada só gera aviso; preparada, reprova', (t) => {
  const root = repo(t, RAW);
  fs.mkdirSync(path.join(root, 'completions'));
  fs.writeFileSync(path.join(root, 'completions/a.zip'), 'x');
  fs.writeFileSync(path.join(root, 'memory/raw/b.log'), text(LIMIT + 1));
  fs.writeFileSync(path.join(root, 'memory/raw/leve.log'), 'x');
  const loose = check(root);
  assert.equal(loose.code, 0, loose.out);
  assert.match(loose.out, /AVISO: 2 arquivo\(s\) não rastreado\(s\)/);
  git(root, 'add', '--', 'completions/a.zip', 'memory/raw/b.log');
  const staged = check(root);
  assert.equal(staged.code, 1, staged.out);
  assert.match(staged.out, /EVIDÊNCIAS: 2 recusada/);
  assert.doesNotMatch(staged.out, /não rastreado/);
});

test('exceção legada vale só para o mesmo caminho com o mesmo conteúdo', (t) => {
  const file = 'completions/legado.json';
  const content = text(LIMIT + 100);
  const root = repo(t, { ...RAW, [file]: content });
  assert.equal(check(root).code, 1, 'sem exceção');
  const oid = spawnSync('git', ['-C', root, 'rev-parse', `:${file}`], { env: cleanEnv, encoding: 'utf8' }).stdout.trim();
  const script = path.join(root, 'copia.cjs');
  const source = fs.readFileSync(SCRIPT, 'utf8');
  const anchor = 'const LEGACY = new Map([';
  assert.equal(source.split(anchor).length, 2);
  fs.writeFileSync(script, source.replace(anchor, `${anchor}['${file}', '${oid}'],`));
  const write = (value) => fs.writeFileSync(path.join(root, file), value);

  const intact = check(root, { script, args: ['--list'] });
  assert.equal(intact.code, 0, intact.out);
  assert.match(intact.out, /EVIDÊNCIAS: 0 recusada\(s\), 1 legada/);
  assert.ok(intact.out.includes(`  legada · ${file} · blob ${oid}\n`), intact.out);
  write(content.replace(/\n/g, '\r\n'));
  assert.equal(check(root, { script }).code, 0, 'CRLF do checkout não é alteração');

  // Mesmo tamanho, um byte diferente: primeiro só no disco, depois no índice.
  write(`y${content.slice(1)}`);
  const disk = check(root, { script });
  assert.equal(disk.code, 1, disk.out);
  assert.match(disk.out, /legado\.json: 262244 bytes, acima de 262144 \(versão do disco\)/);
  git(root, 'add', '--', file);
  const staged = check(root, { script });
  assert.equal(staged.code, 1, staged.out);
  assert.match(staged.out, /EVIDÊNCIAS: 1 recusada\(s\), 0 legada/);
  write(content);
  assert.equal(check(root, { script }).code, 1, 'índice alterado, disco restaurado');
  git(root, 'add', '--', file);
  assert.equal(check(root, { script }).code, 0);

  git(root, 'mv', file, 'completions/outro.json');
  assert.equal(check(root, { script }).code, 1, 'mesmo conteúdo em outro caminho');
});

test('lista de evidências legadas é exatamente a aprovada na REQ-141', (t) => {
  const { out } = check(repo(t, RAW), { args: ['--list'] });
  assert.deepEqual([...out.matchAll(/^  legada · (.+?) · blob ([0-9a-f]{40}) · não está no índice$/gm)].map((m) => [m[1], m[2]]), [
    ['completions/BATCH-078-css-audit.json', '13610530a600f4cc42d89da846a68d69e14803e1'],
    ['completions/BATCH-079-worktree-audit.json', '5c9aa973434cc1ec82502853ead5334c202b59de'],
    ['memory/raw/active/onda-2212-r2/coordenacao/manifest-sha256.txt', '80fd6a07ed95529a53c7a5e2da29ee3f40e7e5b8'],
    ['memory/raw/active/onda-2212-r3/coordenacao/manifest-sha256.txt', '0f1015157b9f39511c8e613bb98bc4da0d42427a'],
  ]);
});

test('B2: nome composto ou decomposto e nome dentro de outra palavra', (t) => {
  const nfc = 'José';
  const nfd = nfc.normalize('NFD');
  const root = repo(t, { 'memory/raw/x': 'Users/José/', 'notas/José/a.md': 'Users/José/', 'notas/banana/a.md': 'Users/ana/' });
  for (const [user, argument] of [[nfc, nfd], [nfd, nfc]]) {
    const res = check(root, { user, before: [`--${argument}`] });
    assert.deepEqual([res.code, res.out], [2, 'ERRO: argumento desconhecido: --<usuário>\n']);
    assert.match(check(root, { user }).out, /^  notas\/<usuário>\/a\.md: linha/m);
  }
  assert.match(check(root, { user: 'ana' }).out, /^  notas\/banana\/a\.md: linha/m);
});

test('evidência: pasta com outra caixa também é examinada', (t) => {
  const { code, out } = check(repo(t, { ...RAW, 'Completions/a.zip': 'x', 'docs/a.md': 'x' }));
  assert.equal(code, 1, out);
  assert.match(out, /^  Completions\/a\.zip: pacote ou binário$/m);
});

test('evidência: objeto do índice ausente sai com 2, sem aprovar', (t) => {
  const root = repo(t, { ...RAW, 'completions/a.json': 'conteúdo só deste arquivo' });
  const oid = spawnSync('git', ['-C', root, 'rev-parse', ':completions/a.json'], { env: cleanEnv, encoding: 'utf8' }).stdout.trim();
  fs.rmSync(path.join(root, '.git', 'objects', oid.slice(0, 2), oid.slice(2)), { force: true });
  const { code, out } = check(root);
  assert.equal(code, 2, out);
  assert.match(out, /objeto do índice ausente: não foi possível medir as evidências/);
});

test('exceção legada em repositório SHA-256', (t) => {
  const file = 'completions/legado.json';
  const content = text(LIMIT + 100);
  const root = repo(t, {});
  fs.rmSync(path.join(root, '.git'), { recursive: true, force: true });
  git(root, 'init', '-q', '--object-format=sha256');
  for (const [name, value] of [['memory/raw/log.txt', RAW['memory/raw/log.txt']], [file, content]]) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), value);
    git(root, 'add', '--', name);
  }
  const oid = spawnSync('git', ['-C', root, 'rev-parse', `:${file}`], { env: cleanEnv, encoding: 'utf8' }).stdout.trim();
  assert.equal(oid.length, 64);
  const script = path.join(root, 'copia.cjs');
  const anchor = 'const LEGACY = new Map([';
  fs.writeFileSync(script, fs.readFileSync(SCRIPT, 'utf8').replace(anchor, `${anchor}['${file}', '${oid}'],`));
  fs.writeFileSync(path.join(root, file), content.replace(/\n/g, '\r\n'));
  const res = check(root, { script });
  assert.equal(res.code, 0, res.out);
  assert.match(res.out, /EVIDÊNCIAS: 0 recusada\(s\), 1 legada/);
});

test('aviso de não rastreado ignora o que o Git ignora e pasta com nome de pacote', (t) => {
  const root = repo(t, { ...RAW, '.gitignore': 'ignorado.zip\n' });
  fs.mkdirSync(path.join(root, 'completions/pasta.zip'), { recursive: true });
  git(path.join(root, 'completions/pasta.zip'), 'init', '-q');
  fs.writeFileSync(path.join(root, 'completions/ignorado.zip'), 'x');
  const quiet = check(root);
  assert.equal(quiet.code, 0, quiet.out);
  assert.doesNotMatch(quiet.out, /não rastreado/);
  fs.writeFileSync(path.join(root, 'completions/outro.zip'), 'x');
  assert.match(check(root).out, /AVISO: 1 arquivo\(s\) não rastreado\(s\)/);
});

test('submódulo nas pastas de evidência é recusado pelo caminho', (t) => {
  for (const dir of ['completions/sub', 'memory/raw/sub']) {
    const root = repo(t, RAW);
    git(root, 'update-index', '--add', '--cacheinfo', `160000,${'a'.repeat(40)},${dir}`);
    const { code, out } = check(root);
    assert.deepEqual([code, out], [2, `ERRO: submódulo não examinado: ${dir}\n`]);
  }
});

test('link simbólico não rastreado com nome de pacote gera aviso', (t) => {
  const root = repo(t, RAW);
  try {
    fs.symlinkSync('log.txt', path.join(root, 'memory/raw/a.zip'));
  } catch (e) {
    if (process.platform !== 'win32' || e.code !== 'EPERM') throw e;
    t.skip('o Windows negou a criação do link simbólico (falta privilégio)');
    return;
  }
  const { code, out } = check(root);
  assert.equal(code, 0, out);
  assert.match(out, /AVISO: 1 arquivo\(s\) não rastreado\(s\)/);
});
