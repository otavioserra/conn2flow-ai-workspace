'use strict';
// REQ-171 / ARCH-021 · skills locais dos projetos em sync-skills.cjs e rollout-satellites.cjs, e generate-skills-index.cjs --help.
// Uso: node --test scripts/tests/check-local-skills.test.cjs
// Só usa pastas temporárias: matriz de catálogo fictício, projetos, satélite e remoto são criados aqui, sem rede.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPTS = path.resolve(__dirname, '../skills');
const tmp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'local-skills-')));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 }));
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GIT_|CLAUDE_)/i.test(k)));
Object.assign(env, { GIT_CONFIG_GLOBAL: path.join(tmp, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1', TEMP: tmp, TMP: tmp, TMPDIR: tmp });
fs.writeFileSync(env.GIT_CONFIG_GLOBAL, '[user]\n\tname = Teste\n\temail = teste@example.com\n[core]\n\tautocrlf = false\n');

const exec = (cmd, args) => {
  const res = spawnSync(cmd, args, { env, encoding: 'utf8', timeout: 200000 });
  if (res.error) throw res.error;
  return res;
};
const git = (dir, ...args) => { const r = exec('git', ['-C', dir, ...args]); assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`); return r.stdout; };
const put = (dir, rel, content) => { const to = path.join(dir, rel); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, content); };
const read = (dir, rel) => fs.readFileSync(path.join(dir, rel));
const has = (dir, rel) => fs.existsSync(path.join(dir, rel));
/** Pastas, bytes e mtime: igualdade prova que nada foi gravado, criado nem apagado. */
const snapshot = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => ![...e.parentPath.split(path.sep), e.name].includes('.git'))
  .map((e) => { const f = path.join(e.parentPath, e.name); return e.isFile() ? `${f} ${fs.statSync(f).mtimeMs} ${fs.readFileSync(f, 'hex')}` : f; }).sort();
const skill = (name, scope, body = 'corpo') => `---\nname: ${name}\n${scope ? `scope: ${scope}\n` : ''}---\n\n# ${body}\n`;

const TOTAL = Number(/EXPECTED_SKILLS = (\d+)/.exec(fs.readFileSync(path.join(SCRIPTS, 'sync-skills.cjs'), 'utf8'))[1]);
function area(name) {
  const base = path.join(tmp, name), matrix = path.join(base, 'conn2flow-ai-workspace');
  for (const f of ['sync-skills.cjs', 'rollout-satellites.cjs', 'generate-skills-index.cjs', 'skill-customizations.cjs', 'translations.cjs']) put(matrix, `scripts/skills/${f}`, fs.readFileSync(path.join(SCRIPTS, f)));
  put(matrix, 'scripts/skills/translated.json', '{}\n');
  fs.mkdirSync(path.join(matrix, '.git')); fs.mkdirSync(path.join(matrix, 'templates'));
  const names = ['mdd-workflow', ...Array.from({ length: TOTAL - 1 }, (_, i) => `c2f-teste-${i + 1}`)];
  for (const n of names) put(matrix, `.gemini/skills/${n}/SKILL.md`, skill(n, '', 'canônica'));
  put(matrix, '.gemini/skills/c2f-teste-1/subskills/receita.md', 'receita\n');
  const run = (script, ...args) => exec(process.execPath, [path.join(matrix, 'scripts/skills', script), ...args]);
  return { base, matrix, run, sync: (...args) => run('sync-skills.cjs', ...args) };
}

const LOCAL = '.gemini/skills/acme-emissao/SKILL.md';
// CRLF, aspas e comentário: formas válidas do mesmo frontmatter.
const LOCAL_BYTES = Buffer.from(skill('acme-emissao', '"local" # do projeto').replaceAll('\n', '\r\n'));
const ANEXO = Buffer.from([0, 13, 10, 255, 10, 13, 10]);

test('duas sincronizações canônicas preservam a skill local byte a byte', () => {
  const a = area('duas'), projeto = path.join(a.base, 'projeto');
  put(projeto, LOCAL, LOCAL_BYTES); put(projeto, '.gemini/skills/acme-emissao/subskills/anexo.bin', ANEXO);
  put(projeto, '.claude/skills/sem-marca/SKILL.md', 'sem frontmatter\n');
  put(projeto, '.claude/skills/c2f-so-daqui/SKILL.md', skill('c2f-so-daqui', '')); // sem a marca, segue preservada
  put(projeto, '.gemini/skills/mdd-workflow/SKILL.md', 'antiga\n');
  const locais = ['.gemini/skills/acme-emissao', '.claude/skills/sem-marca', '.claude/skills/c2f-so-daqui'].map((d) => path.join(projeto, d));
  const before = locais.map(snapshot);
  for (let i = 0; i < 2; i++) {
    const res = a.sync('--apply', '--all', '--target', projeto);
    assert.equal(res.status, 0, res.stdout + res.stderr);
    assert.deepEqual(locais.map(snapshot), before, `rodada ${i + 1}`);
  }
  assert.match(read(projeto, '.gemini/skills/mdd-workflow/SKILL.md').toString(), /canônica/, 'a sincronização não rodou');
  assert.ok(!has(a.matrix, LOCAL) && !has(projeto, '.claude/skills/acme-emissao'), 'a sincronização canônica copiou a skill local');
});

test('skill local com nome reservado é recusada sem gravar nada', () => {
  const a = area('colisao');
  const casos = {
    'c2f-nova': skill('c2f-nova', 'local'), // prefixo reservado, mesmo sem existir na matriz
    'c2f-teste-2': skill('c2f-teste-2', 'local'),
    'mdd-workflow': skill('mdd-workflow', "'local'"),
    'Mdd-Workflow': skill('Mdd-Workflow', 'local'), // mesma pasta no Windows
    'sdd-workflow': skill('sdd-workflow', 'local'), // alias antigo: seria renomeada
    'acme-disfarce': skill('c2f-teste-3', 'local'), // pasta livre, name canônico
  };
  for (const [nome, texto] of Object.entries(casos)) {
    const projeto = path.join(a.base, `projeto-${nome}-${Object.keys(casos).indexOf(nome)}`);
    put(projeto, `.claude/skills/${nome}/SKILL.md`, texto); put(projeto, LOCAL, LOCAL_BYTES);
    const before = snapshot(projeto);
    for (const args of [['--apply', '--all'], ['--apply', 'c2f-teste-5'], [], ['--local-skills', '--apply'], ['--local-skills']]) {
      const res = a.sync(...args, '--target', projeto);
      assert.notEqual(res.status, 0, `${nome} ${args}`);
      assert.match(res.stderr, /Colisão: /); assert.ok(res.stderr.includes(nome), res.stderr);
      assert.deepEqual(snapshot(projeto), before, `${nome} ${args}: gravou`);
    }
  }
  // Pela lista de satélites, sem --target: a colisão em um deles impede a gravação em todos.
  const [app, nexus] = ['conn2flow-app', 'conn2flow-nexus'].map((r) => path.join(a.base, r));
  for (const dir of [app, nexus]) { fs.mkdirSync(path.join(dir, '.git'), { recursive: true }); put(dir, '.claude/skills/mdd-workflow/SKILL.md', 'antiga\n'); }
  put(nexus, '.claude/skills/c2f-nova/SKILL.md', skill('c2f-nova', 'local'));
  const before = [app, nexus].map(snapshot);
  const res = a.sync('--apply', '--all', '--repos', 'conn2flow-app,conn2flow-nexus');
  assert.notEqual(res.status, 0); assert.match(res.stderr, /Colisão: .*c2f-nova/); assert.deepEqual([app, nexus].map(snapshot), before);
});

test('skill local no catálogo da matriz não é propagada', () => {
  const a = area('catalogo'), projeto = path.join(a.base, 'projeto');
  fs.mkdirSync(projeto); put(a.matrix, LOCAL, LOCAL_BYTES);
  const res = a.sync('--apply', '--all', '--target', projeto);
  assert.notEqual(res.status, 0); assert.match(res.stderr, /catálogo da matriz.*acme-emissao/); assert.deepEqual(snapshot(projeto), []);
});

test('--local-skills espelha só nos clientes instalados do projeto, é idempotente e não apaga', () => {
  const a = area('espelho'), projeto = path.join(a.base, 'projeto acentuação'), outro = path.join(a.base, 'conn2flow-app');
  put(projeto, LOCAL, LOCAL_BYTES); put(projeto, '.gemini/skills/acme-emissao/subskills/anexo.bin', ANEXO);
  put(projeto, '.gemini/skills/acme-sem-marca/SKILL.md', skill('acme-sem-marca', ''));
  put(projeto, 'memory/learnings/proposta/SKILL.md', skill('acme-proposta', 'local'));
  put(projeto, '.claude/skills/mdd-workflow/SKILL.md', 'antiga\n');
  put(projeto, '.claude/skills/acme-emissao/SKILL.md', skill('acme-emissao', 'local', 'versão anterior'));
  put(projeto, '.claude/skills/acme-emissao/nota.md', 'só no cliente\n');
  fs.mkdirSync(path.join(projeto, '.codex/skills'), { recursive: true }); fs.mkdirSync(path.join(projeto, '.github/workflows'), { recursive: true });
  fs.mkdirSync(path.join(outro, '.git'), { recursive: true }); fs.mkdirSync(path.join(outro, '.claude/skills'), { recursive: true });
  const fora = () => [a.matrix, outro, path.join(projeto, '.gemini'), path.join(projeto, '.claude/skills/mdd-workflow')].map(snapshot);
  const before = fora();
  const run = (...args) => { const res = a.sync('--local-skills', '--target', projeto, ...args); return { ...res, json: res.stdout ? JSON.parse(res.stdout) : null }; };

  const inicial = snapshot(projeto), audit = run();
  assert.equal(audit.status, 1, 'espelho pendente'); assert.equal(audit.json.pendentes.length, 4); assert.deepEqual(snapshot(projeto), inicial);

  const first = run('--apply');
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(first.json.skills, ['acme-emissao']); assert.deepEqual(first.json.clientes, ['.claude', '.codex']);
  assert.deepEqual(first.json.kits_sem_pasta_skills, ['.github']); assert.equal(first.json.escritos.length, 4);
  assert.deepEqual(first.json.sobrescritos, ['.claude/skills/acme-emissao/SKILL.md']);
  assert.deepEqual([...first.json.criados, ...first.json.sobrescritos].sort(), [...first.json.escritos].sort());
  const guardada = /^\[SKILL-LOCAL-SOBRESCRITA\] .*\.claude\/skills\/acme-emissao\/SKILL\.md\. Cópia do anterior: (memory\/learnings\/skill-mirror-backups\/acme-emissao\/claude\/[0-9a-f]{16})\r?\n$/.exec(first.stderr);
  assert.ok(guardada, first.stderr);
  assert.equal(read(projeto, `${guardada[1]}/SKILL.md`).toString(), skill('acme-emissao', 'local', 'versão anterior'));
  for (const kit of ['.claude', '.codex']) {
    assert.ok(read(projeto, `${kit}/skills/acme-emissao/SKILL.md`).equals(LOCAL_BYTES), kit);
    assert.ok(read(projeto, `${kit}/skills/acme-emissao/subskills/anexo.bin`).equals(ANEXO), kit);
    for (const ausente of ['acme-sem-marca', 'acme-proposta']) assert.ok(!has(projeto, `${kit}/skills/${ausente}`), `${kit}/${ausente}`);
  }
  assert.ok(!has(projeto, '.cursor') && !has(projeto, '.github/skills'), 'criou kit não instalado');
  assert.ok(has(projeto, '.claude/skills/acme-emissao/nota.md'), 'apagou arquivo do cliente');
  assert.deepEqual(fora(), before, 'mexeu na matriz, em outro projeto, na fonte ou em skill canônica');

  const depois = snapshot(projeto), second = run('--apply');
  assert.equal(second.status, 0); assert.deepEqual(second.json.escritos, []); assert.deepEqual(snapshot(projeto), depois, 'não é idempotente');
  assert.equal(second.stderr, ''); assert.equal(run().status, 0, 'auditoria sem pendência');

  // A mesma edição no cliente, de novo: outra atualização, mas sem segunda cópia. Edição diferente ganha a sua.
  const copiasDe = () => fs.readdirSync(path.join(projeto, 'memory/learnings/skill-mirror-backups/acme-emissao/claude'));
  for (const [texto, total] of [['versão anterior', 1], ['editada no cliente', 2]]) {
    put(projeto, '.claude/skills/acme-emissao/SKILL.md', skill('acme-emissao', 'local', texto));
    const res = run('--apply');
    assert.equal(res.status, 0); assert.match(res.stderr, /SKILL-LOCAL-SOBRESCRITA/); assert.equal(copiasDe().length, total, texto);
    assert.ok(read(projeto, '.claude/skills/acme-emissao/SKILL.md').equals(LOCAL_BYTES));
  }

  // As cópias espelhadas também sobrevivem à sincronização canônica.
  const copias = ['.claude', '.codex'].map((kit) => path.join(projeto, kit, 'skills/acme-emissao')), espelho = copias.map(snapshot);
  for (let i = 0; i < 2; i++) { const res = a.sync('--apply', '--all', '--target', projeto, '--existing-kits'); assert.equal(res.status, 0, res.stdout + res.stderr); }
  assert.deepEqual(copias.map(snapshot), espelho);
});

test('--local-skills acusa a cópia órfã e só retira a citada, depois de copiá-la', () => {
  const a = area('orfas'), projeto = path.join(a.base, 'projeto');
  put(projeto, LOCAL, LOCAL_BYTES); put(projeto, '.gemini/skills/acme-velha/anotacao.md', 'resto da fonte, sem SKILL.md\n');
  for (const kit of ['.claude', '.codex']) {
    put(projeto, `${kit}/skills/acme-velha/SKILL.md`, skill('acme-velha', 'local')); put(projeto, `${kit}/skills/acme-velha/subskills/a.md`, 'a\n');
    put(projeto, `${kit}/skills/sem-marca/SKILL.md`, skill('sem-marca', '')); // sem fonte, mas não é local
    put(projeto, `${kit}/skills/mdd-workflow/SKILL.md`, 'canônica\n');
  }
  put(projeto, '.claude/skills/acme-velha/anexo.bin', ANEXO); // só existe neste cliente
  put(projeto, '.claude/skills/acme-do-cliente/SKILL.md', skill('acme-do-cliente', 'local')); // criada no cliente, nunca teve fonte
  const velhas = ['.claude', '.codex'].map((cliente) => ({ cliente, skill: 'acme-velha' }));
  const doCliente = { cliente: '.claude', skill: 'acme-do-cliente' }, orfaos = [doCliente, ...velhas];
  const run = (...args) => { const res = a.sync('--local-skills', '--target', projeto, ...args); return { ...res, json: res.stdout ? JSON.parse(res.stdout) : null }; };
  const acusa = (res) => {
    assert.equal(res.status, 1); assert.equal(res.json.status, 'FAIL'); assert.deepEqual(res.json.orfaos, orfaos); assert.deepEqual(res.json.retirados, []);
    assert.match(res.stderr, /\[SKILL-LOCAL-ORFA\].*\.claude\/skills\/acme-velha, \.codex\/skills\/acme-velha.*--confirmar-retirada acme-do-cliente,acme-velha\./);
  };
  const inicial = snapshot(projeto);
  acusa(run()); assert.deepEqual(snapshot(projeto), inicial, 'a conferência gravou');
  const semApply = run('--confirmar-retirada', 'acme-velha');
  assert.equal(semApply.status, 1); assert.match(semApply.stderr, /exige --local-skills e --apply/);
  assert.notEqual(a.sync('--apply', '--all', '--target', projeto, '--confirmar-retirada', 'acme-velha').status, 0, 'aceita no sync canônico');
  // Sem nomes, ou com nome que não é órfão, nem o espelho pendente é gravado.
  for (const [args, erro] of [[['--confirmar-retirada'], /exige os nomes/], [['--confirmar-retirada', '--report', 'x.json'], /exige os nomes/], [['--confirmar-retirada', ','], /exige os nomes/],
    ...['sem-marca', 'mdd-workflow', 'acme-emissao', 'inexistente', '../sem-marca'].map((nome) => [['--confirmar-retirada', `acme-velha,${nome}`], new RegExp(`Não são órfãs: ${nome}\\r?\\n`)])]) {
    const res = run('--apply', ...args);
    assert.equal(res.status, 1, `${args}`); assert.match(res.stderr, erro); assert.deepEqual(snapshot(projeto), inicial, `${args}`);
  }
  assert.deepEqual(snapshot(projeto), inicial);

  const semFlag = run('--apply');
  acusa(semFlag); assert.equal(semFlag.json.escritos.length, 2, 'o restante deve ser espelhado');
  const daOrfa = (linha) => linha.includes('acme-velha'), depois = snapshot(projeto);
  assert.deepEqual(depois.filter(daOrfa), inicial.filter(daOrfa), 'mexeu na órfã sem a confirmação');

  const resto = depois.filter((linha) => !daOrfa(linha) || linha.includes('.gemini')), matriz = snapshot(a.matrix);
  const conteudo = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
    .map((e) => { const f = path.join(e.parentPath, e.name); return `${path.relative(dir, f)} ${fs.readFileSync(f, 'hex')}`; }).sort();
  const originais = velhas.map(({ cliente }) => conteudo(path.join(projeto, cliente, 'skills/acme-velha')));
  // Falha ao copiar (um arquivo ocupa o lugar da pasta de cópias): nada é retirado.
  put(projeto, 'memory/learnings/skill-mirror-backups', 'no caminho\n');
  assert.equal(run('--apply', '--confirmar-retirada', 'acme-velha').status, 1);
  assert.deepEqual(snapshot(projeto).filter((linha) => !linha.includes('memory')), depois, 'retirou sem cópia');
  fs.rmSync(path.join(projeto, 'memory'), { recursive: true });

  const comFlag = run('--apply', '--confirmar-retirada', 'acme-velha'), semMemoria = () => snapshot(projeto).filter((linha) => !linha.includes('memory'));
  assert.equal(comFlag.status, 1, 'a órfã não citada continua acusada'); assert.deepEqual(comFlag.json.orfaos, [doCliente]);
  assert.match(comFlag.stderr, /--confirmar-retirada acme-do-cliente\./);
  assert.deepEqual(comFlag.json.retirados.map(({ cliente, skill: nome }) => ({ cliente, skill: nome })), velhas);
  comFlag.json.retirados.forEach(({ cliente, copia }, i) => {
    assert.match(copia, new RegExp(`^memory/learnings/skill-mirror-backups/acme-velha/${cliente.slice(1)}/[0-9a-f]{16}$`));
    assert.deepEqual(conteudo(path.join(projeto, copia)), originais[i], 'cópia diferente do que saiu');
  });
  assert.deepEqual(semMemoria(), resto, 'só a órfã citada pode sair dos clientes'); assert.deepEqual(snapshot(a.matrix), matriz);

  const estavel = snapshot(projeto), repetida = run('--apply');
  assert.equal(repetida.status, 1); assert.deepEqual([repetida.json.escritos, repetida.json.orfaos, repetida.json.retirados], [[], [doCliente], []]);
  assert.equal(run('--apply', '--confirmar-retirada', 'acme-velha').status, 1, 'já retirada: não é mais órfã'); assert.deepEqual(snapshot(projeto), estavel);
  // A mesma versão, de volta e retirada outra vez, reaproveita a cópia.
  put(projeto, '.codex/skills/acme-velha/SKILL.md', skill('acme-velha', 'local')); put(projeto, '.codex/skills/acme-velha/subskills/a.md', 'a\n');
  const denovo = run('--apply', '--confirmar-retirada', 'acme-velha,acme-do-cliente');
  assert.equal(denovo.status, 0, denovo.stderr); assert.equal(denovo.stderr, ''); assert.deepEqual(denovo.json.orfaos, []);
  assert.equal(denovo.json.retirados.find(({ cliente }) => cliente === '.codex').copia, comFlag.json.retirados[1].copia);
  assert.equal(fs.readdirSync(path.join(projeto, 'memory/learnings/skill-mirror-backups/acme-velha/codex')).length, 1);
  assert.equal(run('--apply').status, 0); assert.equal(run().status, 0);

  // Sem a pasta da fonte, a retirada é recusada: ausência da fonte inteira não prova desativação.
  const semFonte = path.join(a.base, 'sem-fonte');
  put(semFonte, '.claude/skills/acme-velha/SKILL.md', skill('acme-velha', 'local'));
  const antes = snapshot(semFonte), recusa = a.sync('--local-skills', '--target', semFonte, '--apply', '--confirmar-retirada', 'acme-velha');
  assert.equal(recusa.status, 1); assert.match(recusa.stderr, /Retirada recusada/); assert.deepEqual(snapshot(semFonte), antes);

  // Vínculo dentro da órfã: a retirada recusa em vez de segui-lo.
  const alvo = path.join(a.base, 'fora'); put(alvo, 'importante.md', 'x\n');
  put(projeto, '.claude/skills/acme-velha/SKILL.md', skill('acme-velha', 'local'));
  fs.symlinkSync(alvo, path.join(projeto, '.claude/skills/acme-velha/atalho'), 'junction');
  assert.equal(run('--apply', '--confirmar-retirada', 'acme-velha').status, 1);
  assert.ok(has(alvo, 'importante.md') && has(projeto, '.claude/skills/acme-velha/SKILL.md'));
});

test('--local-skills acusa a cópia local cuja fonte perdeu a marca', () => {
  const a = area('marca'), projeto = path.join(a.base, 'projeto');
  put(projeto, LOCAL, LOCAL_BYTES); fs.mkdirSync(path.join(projeto, '.codex/skills'), { recursive: true });
  put(projeto, '.gemini/skills/acme-outra/SKILL.md', skill('acme-outra', '', 'nova')); put(projeto, '.claude/skills/acme-outra/SKILL.md', skill('acme-outra', 'local', 'antiga'));
  const before = snapshot(projeto);
  for (const args of [[], ['--apply'], ['--apply', '--confirmar-retirada', 'acme-outra']]) {
    const res = a.sync('--local-skills', '--target', projeto, ...args);
    assert.equal(res.status, 1); assert.match(res.stderr, /Divergência: .*\.claude\/skills.*acme-outra/); assert.deepEqual(snapshot(projeto), before, `${args}`);
  }
});

test('--local-skills recusa conflito, matriz e opções alheias sem gravar', () => {
  const a = area('recusas'), projeto = path.join(a.base, 'projeto');
  put(projeto, LOCAL, LOCAL_BYTES); fs.mkdirSync(path.join(projeto, '.claude/skills'), { recursive: true });
  put(projeto, '.codex/skills/acme-emissao/SKILL.md', skill('acme-emissao', '', 'feita à mão'));
  fs.mkdirSync(path.join(a.matrix, 'templates/pt-br/kit'), { recursive: true });
  const before = snapshot(a.base);
  const casos = [
    [['--target', projeto], /sem "scope: local".*acme-emissao/],
    [['--target', a.matrix], /não roda na matriz/], [['--target', path.join(a.matrix, 'templates/pt-br/kit')], /não roda na matriz/],
    [[], /exige --target/], [['--target'], /exige --target/], [['--target', path.join(a.base, 'ausente')], /exige --target/],
    [['--target', projeto, '--all'], /não aceita: --all/], [['--target', projeto, '--repos', 'conn2flow-app'], /não aceita: --repos/],
    [['--target', projeto, 'mdd-workflow'], /não aceita: mdd-workflow/],
  ];
  for (const [args, erro] of casos) {
    const res = a.sync('--local-skills', '--apply', ...args);
    assert.notEqual(res.status, 0, `${args}`); assert.match(res.stderr, erro, `${args}`); assert.deepEqual(snapshot(a.base), before, `${args}`);
  }
});

test('rollout preserva a skill local em duas publicações e recusa colisão', () => {
  const a = area('rollout'), app = path.join(a.base, 'conn2flow-app'), remote = path.join(a.base, 'app.git');
  git(tmp, 'init', '-q', '--bare', '-b', 'main', remote); git(tmp, 'init', '-q', '-b', 'main', app); git(app, 'remote', 'add', 'origin', remote);
  const commit = () => { git(app, 'add', '--', '.gemini', '.claude'); git(app, 'commit', '-q', '-m', 'x'); git(app, 'push', '-q', '-u', 'origin', 'main'); };
  const copia = '.claude/skills/acme-emissao/SKILL.md';
  put(app, LOCAL, LOCAL_BYTES); put(app, copia, LOCAL_BYTES); put(app, '.claude/skills/mdd-workflow/SKILL.md', 'antiga\n'); commit();
  const tree = () => git(remote, 'ls-tree', 'main', '--', LOCAL, copia), locais = tree(), head = () => git(remote, 'rev-parse', 'main').trim();
  assert.equal(locais.trim().split('\n').length, 2);
  const rollout = (...args) => { const res = a.run('rollout-satellites.cjs', ...args, '--repos', 'conn2flow-app', '--skills', 'mdd-workflow,c2f-teste-1'); return { ...res, entry: JSON.parse(res.stdout) }; };
  for (let i = 0; i < 2; i++) {
    put(a.matrix, '.gemini/skills/mdd-workflow/SKILL.md', skill('mdd-workflow', '', `canônica, versão ${i}`));
    const res = rollout('--apply');
    assert.equal(res.status, 0, res.stdout + res.stderr); assert.equal(res.entry.status, 'PUBLISHED');
    assert.equal(tree(), locais, `rodada ${i + 1}`); assert.match(git(remote, 'show', 'main:.claude/skills/mdd-workflow/SKILL.md'), new RegExp(`versão ${i}`));
    git(app, 'pull', '-q', '--ff-only');
  }
  assert.ok(read(app, LOCAL).equals(LOCAL_BYTES)); assert.ok(!has(a.matrix, LOCAL));

  put(a.matrix, '.gemini/skills/mdd-workflow/SKILL.md', skill('mdd-workflow', '', 'canônica, versão final'));
  put(app, '.claude/skills/c2f-nova/SKILL.md', skill('c2f-nova', 'local')); commit();
  const published = head(), before = snapshot(app);
  for (const mode of ['--dry-run', '--apply', '--local']) {
    const res = rollout(mode);
    assert.equal(res.status, 1, mode); assert.equal(res.entry.status, 'FAILED'); assert.match(res.entry.error, /Colisão: .*c2f-nova/);
    assert.equal(head(), published, `${mode}: publicou`); assert.deepEqual(snapshot(app), before, `${mode}: gravou`);
    assert.equal(git(app, 'worktree', 'list').trim().split('\n').length, 1, 'sobrou worktree');
  }
});

test('generate-skills-index.cjs --help não toca em nenhum arquivo', () => {
  const a = area('indice'), index = path.join(a.matrix, '.gemini/skills/index.md');
  fs.writeFileSync(index, 'desatualizado\n'); fs.utimesSync(index, 1e9, 1e9);
  const before = snapshot(a.matrix);
  for (const args of [['--help'], ['-h'], ['--check', '--help']]) {
    const res = a.run('generate-skills-index.cjs', ...args);
    assert.equal(res.status, 0, res.stderr); assert.equal(res.stderr, ''); assert.match(res.stdout, /^Usage: node scripts\/skills\/generate-skills-index\.cjs/);
    assert.deepEqual(snapshot(a.matrix), before, `${args}`);
  }
  // Sem a opção, o comando grava: prova que a comparação acima detectaria a escrita.
  assert.equal(a.run('generate-skills-index.cjs').status, 0); assert.notDeepEqual(snapshot(a.matrix), before);
});
