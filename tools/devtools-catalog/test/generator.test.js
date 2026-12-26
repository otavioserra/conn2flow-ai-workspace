'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { buildCatalog, findForbidden } = require('../src/build');
const { validateCatalog } = require('../src/validate');
const { main, normalizeEol } = require('../bin/generate');

const ROOT = path.resolve(__dirname, '..');
const REAL_EXTENSION = path.resolve(ROOT, '..', '..', 'vscode-extension');
const RULES = JSON.parse(fs.readFileSync(path.join(ROOT, 'rules', 'classification.v1.json'), 'utf8'));
const COMMITTED = path.join(ROOT, 'catalog', 'home-actions.v1.json');
const hasRealExtension = fs.existsSync(path.join(REAL_EXTENSION, 'package.json'));

const created = [];
function tempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'devtools-catalog-'));
  created.push(dir);
  return dir;
}
test.after(() => { for (const dir of created) fs.rmSync(dir, { recursive: true, force: true }); });

/** Extensão fictícia mínima: commands = [{ id, key }], registros por padrão iguais aos ids. */
function fakeExtension({ version = RULES.reviewedFor, commands, nls = true, nlsPt = true, src = true, registrations, extraSrc = '' }) {
  const dir = tempDir();
  const pkg = { name: 'fake', version, contributes: { commands: commands.map(c => ({ command: c.id, title: `%${c.key || `command.${c.id}`}%`, category: 'Conn2Flow' })) } };
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg));
  const table = Object.fromEntries(commands.filter(c => !c.noLabel).map(c => [c.key || `command.${c.id}`, c.label || `Label ${c.id}`]));
  if (nls) fs.writeFileSync(path.join(dir, 'package.nls.json'), JSON.stringify(table));
  if (nlsPt) fs.writeFileSync(path.join(dir, 'package.nls.pt-br.json'), JSON.stringify(table));
  if (src) {
    fs.mkdirSync(path.join(dir, 'src'));
    const ids = registrations || commands.map(c => c.id);
    const body = ids.map(id => `vscode.commands.registerCommand('${id}', () => {});`).join('\n');
    fs.writeFileSync(path.join(dir, 'src', 'extension.ts'), `import * as vscode from 'vscode';\n${body}\n${extraSrc}\n`);
    fs.writeFileSync(path.join(dir, 'src', 'samplePolicy.ts'), 'export function pure(): number { return 1; }\n');
  }
  return dir;
}

const DOC = 'conn2flow.docs.openIndex';
const DEPLOY = 'conn2flow.projects.deployTarget';
const RELEASE = 'conn2flow.release.manager';

test('extensão real 1.3.0: 102 comandos cobertos, sem bloqueios', { skip: !hasRealExtension }, () => {
  const { catalog, blocking, forbidden } = buildCatalog({ extensionDir: REAL_EXTENSION, rules: RULES });
  assert.equal(catalog.version, '1.3.0');
  assert.equal(catalog.actions.length, 102);
  assert.equal(new Set(catalog.actions.map(a => a.id)).size, 102);
  assert.deepEqual(blocking, []);
  assert.deepEqual(forbidden, []);
  assert.deepEqual(catalog.diagnostics.unclassified, []);
  assert.deepEqual(catalog.diagnostics.declaredNotRegistered, []);
  assert.deepEqual(catalog.diagnostics.registeredNotDeclared.map(x => [x.id, x.internal]),
    [['conn2flow.custom.openFile', true], ['conn2flow.custom.runTerminal', true]]);
  for (const action of catalog.actions) assert.ok(action.origin.registeredAt.length === 1, action.id);
  assert.deepEqual(validateCatalog(catalog), { valid: true, errors: [], warnings: [] });
});

test('contrato mínimo da REQ-111 para conn2flow.release.manager', { skip: !hasRealExtension }, () => {
  const { catalog } = buildCatalog({ extensionDir: REAL_EXTENSION, rules: RULES });
  const action = catalog.actions.find(a => a.id === RELEASE);
  const minimal = JSON.parse(fs.readFileSync(path.join(ROOT, 'examples', 'home-actions.minimal.json'), 'utf8')).actions[0];
  for (const field of ['id', 'area', 'effect', 'editorRequired', 'confirmation', 'available']) assert.equal(action[field], minimal[field], field);
});

test('preparo de release: efeito remoto, com confirmação do consumidor e sem execução automática', { skip: !hasRealExtension }, () => {
  // O formulário de preparo oferece salvar e executar, que publica.
  const { catalog } = buildCatalog({ extensionDir: REAL_EXTENSION, rules: RULES });
  for (const id of [RELEASE, 'conn2flow.release.installer']) {
    const a = catalog.actions.find(action => action.id === id);
    assert.deepEqual([a.effect, a.confirmation, a.available, a.reuseBasis], ['remote', true, false, 'future-adapter'], id);
    assert.ok(a.unavailableBecause.includes('effect-remote'), id);
  }
});

test('política conservadora de disponibilidade e confirmação', { skip: !hasRealExtension }, () => {
  const { catalog } = buildCatalog({ extensionDir: REAL_EXTENSION, rules: RULES });
  for (const a of catalog.actions) {
    if (a.available) {
      assert.equal(a.effect, 'read', a.id);
      assert.equal(a.editorRequired, false, a.id);
      assert.equal(a.certainty, 'high', a.id);
      assert.equal(a.reuseBasis, 'data-read', a.id);
      assert.deepEqual(a.unavailableBecause, [], a.id);
    } else {
      assert.ok(a.unavailableBecause.length > 0, a.id);
    }
    if (a.effect === 'remote' || a.effect === 'unknown' || a.destructive) assert.equal(a.confirmation, true, a.id);
  }
  const uncertain = ['conn2flow.docs.openTailwindGuide', 'conn2flow.ai.validateSkills', 'conn2flow.bridge.launchClaudeGoal'];
  for (const id of uncertain) assert.equal(catalog.actions.find(a => a.id === id).available, false, id);
  assert.equal(catalog.actions.find(a => a.id === 'conn2flow.projects.openActive').available, false);
});

test('comandos que gravam em ambiente: formulário na extensão e nunca leitura de dados', { skip: !hasRealExtension }, () => {
  const { catalog } = buildCatalog({ extensionDir: REAL_EXTENSION, rules: RULES });
  const byId = Object.fromEntries(catalog.actions.map(a => [a.id, a]));
  const reviewed = [
    'manager.updateAll', 'manager.cssRebuild', 'projects.deployTarget', 'projects.deployWithSelect', 'projects.deployOther',
    'projects.syncCoreTarget', 'projects.syncFilesTarget', 'projects.updateAllTarget', 'projects.updateAllWithSelect',
    'ai.syncAllRepos', 'mddHub.syncRemoteSkills'
  ];
  for (const id of reviewed) {
    const a = byId[`conn2flow.${id}`];
    assert.deepEqual([a.extensionConfirms, a.confirmation, a.reuseBasis, a.available], ['impact-form', true, 'future-adapter', false], id);
  }
  // O destino vem do environment.json: o efeito não pode ser dado como local.
  for (const id of reviewed.filter(name => /^(manager|projects)\./.test(name))) assert.match(byId[`conn2flow.${id}`].effect, /^(remote|unknown)$/, id);
  for (const a of catalog.actions) if (a.reuseBasis === 'data-read') assert.equal(a.effect, 'read', a.id);
});

test('ações que exigem confirmação no consumidor: lista fechada, por forma de confirmação da extensão', { skip: !hasRealExtension }, () => {
  // Trava a regra curada, não o código da extensão: mudar esta lista pede nova leitura do comando.
  const { catalog } = buildCatalog({ extensionDir: REAL_EXTENSION, rules: RULES });
  const actual = {};
  for (const a of catalog.actions) if (a.confirmation) (actual[a.extensionConfirms] ??= []).push(a.id.replace('conn2flow.', ''));
  for (const ids of Object.values(actual)) ids.sort();
  assert.deepEqual(actual, {
    'final-modal': [
      'release.executeInstaller', 'release.executeManager'
    ],
    'impact-form': [
      'ai.syncAllRepos', 'docker.truncatePhpLog', 'manager.cssRebuild', 'manager.updateAll',
      'mddHub.syncRemoteSkills', 'projects.deployOther', 'projects.deployTarget', 'projects.deployWithSelect',
      'projects.syncCoreTarget', 'projects.syncFilesTarget', 'projects.updateAllTarget', 'projects.updateAllWithSelect'
    ],
    'intake-modal': [
      'sdd.browseBacklog'
    ],
    'modal': [
      'mdd.syncConflicts', 'projects.deleteProjectSelect'
    ],
    'none': [
      'bridge.launchClaudeGoal', 'modes.selectAutonomy', 'modes.selectMode', 'modes.setHeadless',
      'modes.setMonitored', 'projects.syncTemplate', 'release.installer', 'release.manager',
      'sdd.createGardeningRequest', 'sdd.runGardening'
    ],
    'quick-pick': [
      'projects.listConflicts'
    ],
    'trust-gate': [
      'mdd.initProject'
    ]
  });
});

test('catálogo gravado está em dia e é determinístico', { skip: !hasRealExtension }, () => {
  const first = JSON.stringify(buildCatalog({ extensionDir: REAL_EXTENSION, rules: RULES }).catalog, null, 2);
  const second = JSON.stringify(buildCatalog({ extensionDir: REAL_EXTENSION, rules: RULES }).catalog, null, 2);
  assert.equal(first, second);
  assert.equal(normalizeEol(fs.readFileSync(COMMITTED, 'utf8')), `${first}\n`);
  assert.doesNotMatch(first, /[A-Za-z]:\\\\|\/Users\/|generatedAt/);
});

test('políticas independentes de vscode', { skip: !hasRealExtension }, () => {
  const { catalog } = buildCatalog({ extensionDir: REAL_EXTENSION, rules: RULES });
  const byName = Object.fromEntries(catalog.policies.map(p => [p.module, p]));
  for (const name of ['releasePolicy', 'projectConflictsPolicy', 'agentPromptPolicy', 'hubTaskWatcherPolicy']) {
    assert.equal(byName[name].vscodeFree, true, name);
    assert.ok(byName[name].notes, name);
  }
  assert.deepEqual(byName.projectConflictsPolicy.runtimeImports, ['fs', 'path']);
  assert.deepEqual(byName.agentPromptPolicy.runtimeImports, ['./memoryScopePolicy', 'path']);
  // Um módulo só é independente de vscode se os que ele importa também forem.
  for (const { file } of catalog.policies) {
    const visited = new Set([file]);
    for (const current of visited) {
      const text = fs.readFileSync(path.join(REAL_EXTENSION, current), 'utf8');
      for (const [, name] of text.matchAll(/^(?:import|export)\s+(?!type\s)[^;]*?from\s+['"]([^'"]+)['"]/gm)) {
        assert.notEqual(name, 'vscode', `${file} -> ${current}`);
        if (name.startsWith('.')) visited.add(path.posix.join(path.posix.dirname(current), `${name}.ts`));
      }
    }
  }
  assert.ok(byName.releasePolicy.exports.includes('evaluateReleaseGate'));
});

test('mudança de versão: regras desatualizadas tornam tudo indisponível', () => {
  const dir = fakeExtension({ version: '99.0.0', commands: [{ id: DOC }, { id: DEPLOY }] });
  const { catalog, blocking } = buildCatalog({ extensionDir: dir, rules: RULES });
  assert.equal(catalog.version, '99.0.0');
  assert.equal(catalog.diagnostics.rulesVersionMismatch, true);
  assert.equal(catalog.diagnostics.expectedCount, null);
  assert.ok(catalog.actions.every(a => !a.available && a.unavailableBecause.includes('rules-version-mismatch')));
  assert.ok(blocking.some(p => p.includes('outra versão')));
  assert.equal(catalog.diagnostics.staleRules.length, 100);
});

test('contagem divergente da esperada é sinalizada', () => {
  const dir = fakeExtension({ commands: [{ id: DOC }, { id: DEPLOY }] });
  const implicit = buildCatalog({ extensionDir: dir, rules: RULES });
  assert.equal(implicit.catalog.diagnostics.expectedCount, 102);
  assert.equal(implicit.catalog.diagnostics.countDivergence, true);
  const explicit = buildCatalog({ extensionDir: dir, rules: RULES, expectedCount: 2 });
  assert.equal(explicit.catalog.diagnostics.countDivergence, false);
  assert.equal(explicit.catalog.actions.find(a => a.id === DOC).available, true);
});

test('duplicações, ausências e comandos desconhecidos', () => {
  const unknown = 'conn2flow.novo.comando';
  const dir = fakeExtension({
    commands: [{ id: DOC }, { id: DOC }, { id: DEPLOY }, { id: unknown }],
    registrations: [DOC, DOC, unknown, 'conn2flow.oculto'],
    extraSrc: 'vscode.commands.registerCommand(CONSTANTE_SEM_VALOR, () => {});'
  });
  const { catalog, blocking } = buildCatalog({ extensionDir: dir, rules: RULES, expectedCount: 3 });
  const d = catalog.diagnostics;
  assert.deepEqual(d.duplicateDeclarations, [{ id: DOC, count: 2 }]);
  assert.deepEqual(d.duplicateRegistrations, [{ id: DOC, count: 2 }]);
  assert.deepEqual(d.declaredNotRegistered, [DEPLOY]);
  assert.deepEqual(d.registeredNotDeclared.map(x => [x.id, x.internal]), [['conn2flow.oculto', false]]);
  assert.deepEqual(d.unresolvedRegistrations.map(x => x.symbol), ['CONSTANTE_SEM_VALOR']);
  assert.deepEqual(d.unclassified, [unknown]);
  assert.equal(d.countDivergence, true);
  assert.equal(catalog.actions.length, 3, 'id duplicado aparece uma vez, preservando a primeira origem');
  const novo = catalog.actions.find(a => a.id === unknown);
  assert.equal(novo.effect, 'unknown');
  assert.equal(novo.confirmation, true);
  assert.equal(novo.available, false);
  assert.equal(catalog.actions.find(a => a.id === DOC).available, false);
  assert.ok(catalog.actions.find(a => a.id === DOC).unavailableBecause.includes('duplicate-registration'));
  assert.equal(blocking.length >= 6, true);
});

test('entrada incompleta: arquivos e campos ausentes', () => {
  const empty = tempDir();
  assert.throws(() => buildCatalog({ extensionDir: empty, rules: RULES }), e => e.code === 'missing-package');

  fs.writeFileSync(path.join(empty, 'package.json'), '{ quebrado');
  assert.throws(() => buildCatalog({ extensionDir: empty, rules: RULES }), e => e.code === 'invalid-package');

  fs.writeFileSync(path.join(empty, 'package.json'), JSON.stringify({ version: RULES.reviewedFor, contributes: {} }));
  assert.throws(() => buildCatalog({ extensionDir: empty, rules: RULES }), e => e.code === 'incomplete-package');

  const noSrc = fakeExtension({ commands: [{ id: DOC }], src: false });
  const a = buildCatalog({ extensionDir: noSrc, rules: RULES, expectedCount: 1 });
  assert.equal(a.catalog.diagnostics.sourceAvailable, false);
  assert.ok(a.catalog.actions[0].unavailableBecause.includes('source-unavailable'));
  assert.equal(a.catalog.actions[0].available, false);

  const noPt = fakeExtension({ commands: [{ id: DOC }, { id: DEPLOY, noLabel: true }], nlsPt: false });
  const b = buildCatalog({ extensionDir: noPt, rules: RULES, expectedCount: 2 });
  assert.deepEqual(b.catalog.diagnostics.missingNlsFiles, ['package.nls.pt-br.json']);
  const deploy = b.catalog.actions.find(x => x.id === DEPLOY);
  assert.equal(deploy.label, DEPLOY, 'sem tradução, o rótulo cai para o id');
  assert.ok(b.blocking.some(p => p.includes('rótulos ausentes')));
});

test('rótulos com linha de comando são saneados; resto é bloqueado', () => {
  const dir = fakeExtension({ commands: [{ id: DOC, label: 'Abrir índice (./c2f docs:open --all)' }, { id: DEPLOY, label: 'docker exec app && rm' }] , registrations: [DOC, DEPLOY] });
  const { catalog, forbidden } = buildCatalog({ extensionDir: dir, rules: RULES, expectedCount: 2 });
  assert.equal(catalog.actions.find(a => a.id === DOC).label, 'Abrir índice');
  assert.equal(catalog.actions.find(a => a.id === DEPLOY).label, DEPLOY);
  assert.equal(catalog.diagnostics.sanitizedLabels.length, 4);
  assert.deepEqual(forbidden, []);
  assert.ok(findForbidden({ x: 'ssh -i chave host' }).length > 0);
  assert.ok(findForbidden({ x: 'api_key=123' }).length > 0);
});

test('CLI: --check, --strict e erro de entrada', () => {
  const dir = fakeExtension({ commands: [{ id: DOC }] });
  const out = path.join(tempDir(), 'catalogo.json');
  const silence = fn => { const w = process.stdout.write; const e = process.stderr.write; process.stdout.write = () => true; process.stderr.write = () => true; try { return fn(); } finally { process.stdout.write = w; process.stderr.write = e; } };
  assert.equal(silence(() => main(['--extension', dir, '--out', out, '--expected-count', '1', '--strict'])), 0);
  assert.equal(silence(() => main(['--extension', dir, '--out', out, '--expected-count', '1', '--check'])), 0);
  fs.writeFileSync(out, fs.readFileSync(out, 'utf8').replace(/\n/g, '\r\n'));
  assert.equal(silence(() => main(['--extension', dir, '--out', out, '--expected-count', '1', '--check'])), 0, 'CRLF do checkout no Windows');
  fs.appendFileSync(out, ' ');
  assert.equal(silence(() => main(['--extension', dir, '--out', out, '--expected-count', '1', '--check'])), 1);
  assert.equal(silence(() => main(['--extension', dir, '--out', out, '--strict'])), 1, 'contagem 102 esperada diverge');
  assert.equal(silence(() => main(['--extension', tempDir(), '--out', out])), 2);
  assert.equal(silence(() => main(['--opcao-invalida'])), 2);
});

test('validador do contrato mínimo', () => {
  const minimal = JSON.parse(fs.readFileSync(path.join(ROOT, 'examples', 'home-actions.minimal.json'), 'utf8'));
  assert.deepEqual(validateCatalog(minimal), { valid: true, errors: [], warnings: [] });
  const extra = { ...minimal, futuro: true, actions: [{ ...minimal.actions[0], campoNovo: 1 }] };
  assert.equal(validateCatalog(extra).valid, true, 'campos adicionais são opcionais');
  assert.deepEqual(validateCatalog({ ...minimal, schema: 'home-actions/2' }).warnings, ['versão de esquema incompatível: home-actions/2']);
  assert.equal(validateCatalog({ ...minimal, schema: 'outro/1' }).valid, false);
  assert.equal(validateCatalog({ ...minimal, actions: [{ ...minimal.actions[0], effect: 'talvez' }] }).valid, false);
  assert.equal(validateCatalog({ ...minimal, actions: [{ ...minimal.actions[0], effect: 'remote', confirmation: false }] }).valid, false);
  assert.equal(validateCatalog({ ...minimal, actions: [{ ...minimal.actions[0], effect: 'unknown', available: true, editorRequired: false }] }).valid, false);
  const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'schema', 'home-actions.v1.schema.json'), 'utf8'));
  assert.deepEqual(schema.$defs.action.required, require('../src/validate').REQUIRED_ACTION_FIELDS);
  assert.deepEqual(schema.$defs.action.properties.effect.enum, require('../src/validate').EFFECTS);
});

// ---------- Rodada 2: reclassificação das candidatas e compatibilidade com a Frente F ----------

const FRONT_F_READER = path.resolve(ROOT, '..', '..', '..', 'conn2flow-home', 'desktop', 'dev-console', 'src', 'js', 'contratos.js');

test('rodada 2: bridge.notifyArchitect depende do editor e fica indisponível', { skip: !hasRealExtension }, () => {
  const { catalog } = buildCatalog({ extensionDir: REAL_EXTENSION, rules: RULES });
  const notify = catalog.actions.find(a => a.id === 'conn2flow.bridge.notifyArchitect');
  assert.deepEqual(
    [notify.effect, notify.editorRequired, notify.reuse, notify.reuseBasis, notify.available],
    ['read', true, 'editor-only', 'editor-ui', false]
  );
  assert.ok(notify.unavailableBecause.includes('editor-ui-only'));
  assert.match(notify.notes, /Não envia mensagem ao Master/);
});

test('rodada 2: leitura de dados, interface do VS Code e adaptação futura', { skip: !hasRealExtension }, () => {
  const { catalog } = buildCatalog({ extensionDir: REAL_EXTENSION, rules: RULES });
  const byId = Object.fromEntries(catalog.actions.map(a => [a.id, a]));
  const scoped = ['sdd.openCurrent', 'sdd.openSpec', 'sdd.openChecklist', 'sdd.browseRequests', 'sdd.browseBatches', 'sdd.browseDecisions', 'sdd.browseHandoffs', 'sdd.browseBacklog', 'release.openActions'];
  for (const id of scoped) {
    const a = byId[`conn2flow.${id}`];
    assert.equal(a.reuseBasis, 'future-adapter', id);
    assert.equal(a.available, false, id);
    assert.ok(a.unavailableBecause.includes('needs-adapter'), id);
  }
  for (const a of catalog.actions) {
    if (a.reuse === 'editor-only') assert.equal(a.reuseBasis, 'editor-ui', a.id);
    if (a.reuseBasis === 'editor-ui') assert.equal(a.available, false, a.id);
  }
  assert.deepEqual(catalog.actions.filter(a => a.available).map(a => a.id).sort(), [
    'conn2flow.ai.openAgents', 'conn2flow.ai.openCatalog', 'conn2flow.ai.openGemini', 'conn2flow.ai.openPlaybook',
    'conn2flow.docs.openArchitectureGuide', 'conn2flow.docs.openDevGuide', 'conn2flow.docs.openDevToolsGuide',
    'conn2flow.docs.openIndex', 'conn2flow.docs.openMarketplaceGuide', 'conn2flow.docs.openPanelGuide',
    'conn2flow.docs.openRoadmap', 'conn2flow.docs.openSddGuide', 'conn2flow.docs.search',
    'conn2flow.projects.checkRepositories', 'conn2flow.projects.openTemplate'
  ]);
  assert.equal(catalog.summary.available, 15);
  assert.deepEqual(catalog.summary.byReuseBasis, { 'data-read': 19, 'editor-ui': 16, 'future-adapter': 67 });
  assert.deepEqual(catalog.summary.byEffect, { local: 46, read: 41, remote: 7, unknown: 8 });
  assert.equal(catalog.source.rulesVersion, '1.5.0');
});

test('validador rejeita disponível sem equivalente de leitura de dados', () => {
  const minimal = JSON.parse(fs.readFileSync(path.join(ROOT, 'examples', 'home-actions.minimal.json'), 'utf8'));
  const base = { ...minimal.actions[0], effect: 'read', editorRequired: false, available: true };
  assert.equal(validateCatalog({ ...minimal, actions: [{ ...base, reuseBasis: 'data-read' }] }).valid, true);
  assert.equal(validateCatalog({ ...minimal, actions: [{ ...base, reuseBasis: 'editor-ui' }] }).valid, false);
  assert.equal(validateCatalog({ ...minimal, actions: [{ ...base, reuseBasis: 'future-adapter' }] }).valid, false);
  assert.equal(validateCatalog({ ...minimal, actions: [base] }).valid, true, 'campo opcional para o contrato mínimo');
  const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'schema', 'home-actions.v1.schema.json'), 'utf8'));
  assert.deepEqual(schema.$defs.action.properties.reuseBasis.enum, require('../src/build').REUSE_BASES);
});

test('compatibilidade com o leitor da Frente F (somente leitura)', { skip: !fs.existsSync(FRONT_F_READER) && 'exige o repositório vizinho conn2flow-home, ausente em clone limpo' }, async () => {
  const { pathToFileURL } = require('node:url');
  const { lerCatalogoAcoes, VERSAO_EXTENSAO_ESPERADA } = await import(pathToFileURL(FRONT_F_READER).href);
  // O leitor fica em outro repositório e só aceita a versão menor para a qual foi preparado. Fora dela,
  // precisa mostrar as ações sem liberar nenhuma e dizer o motivo.
  const { version } = JSON.parse(fs.readFileSync(COMMITTED, 'utf8'));
  const minor = value => value.split('.').slice(0, 2).join('.');
  const prepared = minor(version) === minor(VERSAO_EXTENSAO_ESPERADA);
  const notices = prepared ? [] : [`Catálogo da versão ${version}; a estação foi preparada para ${VERSAO_EXTENSAO_ESPERADA}.`];
  const minimal = fs.readFileSync(path.join(ROOT, 'examples', 'home-actions.minimal.json'), 'utf8');
  const fromMinimal = lerCatalogoAcoes(minimal);
  assert.deepEqual([fromMinimal.ok, fromMinimal.avisos], [true, notices]);
  const committed = lerCatalogoAcoes(fs.readFileSync(COMMITTED, 'utf8'));
  assert.deepEqual([committed.ok, committed.avisos, committed.acoes.length], [true, notices, 102]);
  assert.equal(committed.acoes.filter(a => a.disponivel).length, prepared ? 15 : 0);
  assert.ok(committed.acoes.every(a => a.autorizada === false));
  const release = committed.acoes.find(a => a.id === RELEASE);
  assert.deepEqual(release, { ...fromMinimal.acoes[0], label: release.label });
  assert.equal(committed.acoes.find(a => a.id === 'conn2flow.bridge.notifyArchitect').disponivel, false);
});
