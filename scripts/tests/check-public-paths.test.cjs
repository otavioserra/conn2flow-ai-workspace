'use strict';
// REQ-135 · testes de check-public-paths.cjs. Uso: node --test scripts/tests/check-public-paths.test.cjs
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
function check(root, { user = USER, args = [], env = {}, node = [] } = {}) {
  const argv = [...node, SCRIPT, '--root', root, ...(user ? ['--user', user] : []), ...args];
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
