'use strict';
// REQ-152 · a fonte única dos guias (scripts/docs/public-facts.cjs) reprova cada divergência.
// O repositório de mentira usa outro total e outra versão, para provar que nada está fixo no código.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { check, loadFacts, scanGuide } = require('../docs/public-facts.cjs');

const REPO = path.resolve(__dirname, '../..');
const SKILLS = Array.from({ length: 20 }, (_, i) => `skill-${String(i + 1).padStart(2, '0')}`);
const VERSION = '3.4.5';
const FACTS = { skills: SKILLS, skillCount: 20, extensionVersion: VERSION };
const KITS = ['en/templates/kit-a/.claude', 'pt-br/templates/kit-a/.claude'];

function put(root, file, text) {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), text);
}
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-public-facts-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const dir of ['.gemini', ...KITS.map(kit => `templates/${kit}`)]) for (const id of SKILLS) put(root, `${dir}/skills/${id}/SKILL.md`, id);
  put(root, '.gemini/skills/skill-01/subskills/topic.md', 'topic');
  for (const kit of KITS) put(root, `templates/${kit}/skills/skill-01/subskills/topic.md`, 'topic');
  put(root, 'vscode-extension/package.json', JSON.stringify({ version: VERSION }));
  put(root, 'CHANGELOG.md', `# Changelog\n\n## ${VERSION}\n\n- 20 skills.\n\n## 1.0.0\n\n- 8 skills.\n`);
  put(root, 'README.md', `![20 canonical skills](https://img/skills-20-blue)\r\n\r\nConn2Flow Tools v${VERSION}, **20 skills**.\r\n`);
  put(root, 'docs/en/GUIDE.md', `Run conn2flow-tools-${VERSION}.vsix.\n`);
  return root;
}
const run = root => check(root);
const only = (root, pattern) => { const { failures } = run(root); assert.equal(failures.length, 1, failures.join('\n')); assert.match(failures[0], pattern); };
const scan = text => scanGuide('g.md', text, FACTS).map(p => p.message);

test('repositório em dia passa', t => assert.deepEqual(run(fixture(t)).failures, []));

test('os guias, o CHANGELOG e os kits deste repositório estão em dia', () => assert.deepEqual(check(REPO).failures, []));

test('total errado reprova, perto ou longe do real', () => {
  for (const text of ['19 skills', '21 skills', '15 skills', '3 skills', '**7** skills', '`15` skills', 'the 15-skill catalog', '15\nskills', '15\r\nskills',
    '15 canonical skills', '15 skills canônicas', '15 pastas canônicas', '15 entry points', 'skills: 15', 'Skills (15)', '| Skills | 15 |', 'badge/skills-15-blue',
    '| Skills canônicas | 15 |', '<strong>15</strong> skills', '15+ skills', '15\u00a0skills', '15&nbsp;skills', '15 Conn2Flow skills', '15 agent skills', '15 shared MDD skills']) {
    assert.equal(scan(text).length, 1, JSON.stringify(text));
  }
});

test('subconjunto declarado, identificadores e outras versões passam', () => {
  for (const text of ['At most 3 skills. <!-- docs-fact: subset 3 -->', 'Of 20 skills, 18 skills are core. <!-- docs-fact: subset 18 -->', 'REQ-140 skills', 'Python 3.11 skills',
    '[x](A.md#core--6-skills)', '13 core skills', 'Python 3.12.4 runs the extension', 'http://127.0.0.1:8765 extension', 'VSIX v1.2.0 <!-- docs-fact: history 1.2.0 -->',
    'It had 18 skills. <!-- docs-fact: history 18 -->', 'The extension needs VS Code 1.90.0. <!-- docs-fact: other 1.90.0 -->', 'Python version: 3.12.4', '20+ skills', '| Skills | 2026-12-25 |']) {
    assert.deepEqual(scan(text), [], text);
  }
});

test('a declaração cobre só o número citado, na própria linha, e não pode sobrar', () => {
  assert.equal(scan('3 skills of 15 skills <!-- docs-fact: subset 3 -->').length, 1);
  assert.equal(scan('3 skills\n<!-- docs-fact: subset 3 -->').length, 2);
  assert.equal(scan('No number. <!-- docs-fact: subset 3 -->').length, 1);
  assert.equal(scan('25 skills <!-- docs-fact: subset 25 -->').length, 1);
});

test('seção do catálogo é conferida pelas linhas que lista', () => {
  const section = count => `## Core — ${count} skills\n\n| [\`a\`](a) | x |\n| [\`b\`](b) | x |\n\n## Next\n`;
  assert.deepEqual(scan(section(2)), []);
  assert.match(scan(section(3))[0], /declares 3 skills; lists 2/);
});

test('versão errada da extensão reprova', () => {
  for (const text of ['conn2flow-tools-3.4.4.vsix', 'Conn2Flow Tools v3.4.4', 'declares version 3.4.4', 'declara a versão 3.4.4', 'A extensão 3.4.4', 'v3.4.4.',
    'Current version: 3.4.4', 'Versão: 3.4.4 da extensao', '"version": "3.4.4"', 'Version\u00a03.4.4', '| Version | 3.4.4 |']) {
    assert.equal(scan(text).length, 1, text);
  }
});

const written = (root, text, version) => {
  put(root, 'docs/en/GUIDE.md', text);
  put(root, 'vscode-extension/package.json', JSON.stringify({ version }));
  put(root, 'CHANGELOG.md', `## ${version}\n`);
  const { failures } = check(root, { write: true });
  return { failures, text: fs.readFileSync(path.join(root, 'docs/en/GUIDE.md'), 'utf8') };
};

test('--write não troca versão de outro produto: reprova e cita o marcador', t => {
  const root = fixture(t);
  for (const [text, count] of [['The extension needs VS Code 1.90.0 or newer. The Core release is gestor-v3.0.0.', 2], ['@vscode/vsce 3.2.1 packages the extension', 1],
    ['TypeScript 5.4.5 compiles the extension', 1], ['v2.1.0 of the MCP SDK', 1], ['MCP protocol version 1.1.0', 1], ['Keep a Changelog v1.1.0', 1],
    ['Current version: 1.1.0', 1], ['Since Conn2Flow Tools v3.4.4, it works.', 1], ['Desde a extensão Conn2Flow Tools v3.4.4, funciona.', 1],
    ['Até o Conn2Flow Tools v3.4.4, era assim.', 1], ['Após o Conn2Flow Tools v3.4.4, mudou.', 1]]) {
    const result = written(root, text, VERSION);
    assert.equal(result.text, text);
    assert.equal(result.failures.length, count, text);
    assert.match(result.failures[0], /docs-fact: other \d/);
  }
});

test('--write só troca total de skills entre 80% e 120% do real', t => {
  const root = fixture(t);
  const far = 'The marketplace lists 1200 skills. Em 2026 skills foram revistas. Old: 25 skills, 15 skills.';
  assert.deepEqual([written(root, far, VERSION)].map(r => [r.text, r.failures.length]), [[far, 4]]);
  assert.deepEqual(written(root, '24 skills, 16 skills', VERSION), { failures: [], text: '20 skills, 20 skills' });
});

test('--write troca as formas que são sem dúvida da extensão', t => {
  const root = fixture(t);
  const guide = v => `conn2flow-tools-${v}.vsix, Conn2Flow Tools v${v}, **Conn2Flow Tools** ${v}.\nO [manifesto](../../vscode-extension/package.json) declara a versão ${v}.\nThe [manifest](../../vscode-extension/package.json) declares version ${v}.\n`;
  assert.deepEqual(written(root, guide(VERSION), '3.4.6'), { failures: [], text: guide('3.4.6') });
});

test('história com a versão atual passa, e o próximo bump não a altera', t => {
  const root = fixture(t);
  const text = `Since v${VERSION}, commands run once. <!-- docs-fact: history ${VERSION} -->\n`;
  assert.deepEqual(written(root, text, VERSION), { failures: [], text });
  assert.deepEqual(written(root, text, '3.4.6'), { failures: [], text });
});

test('versão nova no manifesto reprova os guias e o CHANGELOG', t => {
  const root = fixture(t);
  put(root, 'vscode-extension/package.json', JSON.stringify({ version: '3.4.6' }));
  const { failures } = run(root);
  assert.equal(failures.filter(f => f.startsWith('Extension version')).length, 2);
  assert.equal(failures.filter(f => f.startsWith('Changelog')).length, 1);
});

test('skill nova na fonte reprova os guias e todos os kits', t => {
  const root = fixture(t);
  put(root, '.gemini/skills/skill-21/SKILL.md', 'new');
  const { failures } = run(root);
  assert.equal(failures.filter(f => f.startsWith('Skill count')).length, 3);
  assert.equal(failures.filter(f => /^Incomplete kit.*missing or empty: skill-21$/.test(f)).length, 2);
});

test('kit sem uma skill, sem uma subskill, sem skills ou ausente num idioma reprova', async t => {
  const cases = [
    [`templates/${KITS[1]}/skills/skill-07`, /pt-br\/kit-a\/\.claude has 19 of 20 canonical skills; missing or empty: skill-07/],
    [`templates/${KITS[1]}/skills/skill-07/SKILL.md`, /missing or empty: skill-07/],
    [`templates/${KITS[0]}/skills/skill-01/subskills`, /lacks skill-01\/subskills\/topic\.md/],
    [`templates/${KITS[0]}/skills`, /Kit without skills/],
    ['templates/en/templates/kit-a', /Missing kit: templates\/en\/templates\/kit-a/],
  ];
  for (const [target, pattern] of cases) await t.test(target, s => {
    const root = fixture(s);
    fs.rmSync(path.join(root, target), { recursive: true });
    only(root, pattern);
  });
});

test('SKILL.md vazio reprova em qualquer idioma; no kit PT-BR, o conteúdo segue a fonte', t => {
  for (const kit of KITS) {
    const root = fixture(t);
    put(root, `templates/${kit}/skills/skill-07/SKILL.md`, '\r\n');
    only(root, /missing or empty: skill-07/);
  }
  const root = fixture(t);
  put(root, '.gemini/skills/skill-07/SKILL.md', 'a\nb\n');
  put(root, `templates/${KITS[1]}/skills/skill-07/SKILL.md`, 'a\r\nb\r\n');
  assert.deepEqual(run(root).failures, []);
  put(root, `templates/${KITS[1]}/skills/skill-01/subskills/topic.md`, 'old');
  only(root, /Outdated kit: pt-br.*skill-01\/subskills\/topic\.md differs.*--apply skill-01 --repos conn2flow-ai-workspace$/);
});

test('kit privado EN com 49 de 50 skills reprova, sem exceção para as que já faltaram', async t => {
  const formerGaps = ['c2f-ai-features', 'c2f-multilingual-skills-governance', 'c2f-persona-curator', 'c2f-persona-optimizer'];
  const privateKits = ['private-project-claude-kit/.claude', 'private-project-copilot-kit/.github'];
  const skills = [...formerGaps, ...Array.from({ length: 46 }, (_, i) => `skill-${i + 1}`)];
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-public-facts-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dirs = ['.gemini', ...['en', 'pt-br'].flatMap(language => privateKits.map(kit => `templates/${language}/templates/${kit}`))];
  for (const dir of dirs) for (const id of skills) put(root, `${dir}/skills/${id}/SKILL.md`, id);
  put(root, 'vscode-extension/package.json', JSON.stringify({ version: VERSION }));
  put(root, 'CHANGELOG.md', `## ${VERSION}\n`);
  assert.deepEqual(run(root).failures, []);
  for (const kit of privateKits) for (const skill of formerGaps) await t.test(`${kit} sem ${skill}`, () => {
    const file = `templates/en/templates/${kit}/skills/${skill}/SKILL.md`;
    fs.rmSync(path.join(root, file));
    assert.deepEqual(run(root).failures, [`Incomplete kit: en/${kit} has 49 of 50 canonical skills; missing or empty: ${skill}`]);
    put(root, file, skill);
  });
});

test('os 14 kits deste repositório trazem todas as skills', () => {
  const { facts, kits } = check(REPO);
  assert.equal(kits.length, 14);
  assert.deepEqual(kits.filter(kit => kit.canonical !== facts.skillCount), []);
});

test('--write atualiza guias, preserva CRLF e o CHANGELOG e deixa número distante para revisão', t => {
  const root = fixture(t);
  put(root, '.gemini/skills/skill-21/SKILL.md', 'new');
  for (const kit of KITS) put(root, `templates/${kit}/skills/skill-21/SKILL.md`, 'new');
  put(root, 'vscode-extension/package.json', JSON.stringify({ version: '3.4.6' }));
  put(root, 'docs/en/SUBSET.md', 'Load 3 skills.\nskills: 20 skills\n');
  const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  const { failures } = check(root, { write: true });
  assert.equal(fs.readFileSync(path.join(root, 'README.md'), 'utf8'),
    '![21 canonical skills](https://img/skills-21-blue)\r\n\r\nConn2Flow Tools v3.4.6, **21 skills**.\r\n');
  assert.equal(fs.readFileSync(path.join(root, 'docs/en/SUBSET.md'), 'utf8'), 'Load 3 skills.\nskills: 21 skills\n');
  assert.equal(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'), changelog);
  assert.equal(failures.length, 2, failures.join('\n'));
  assert.match(failures[0], /declares 3;.*docs-fact: subset 3/);
  assert.match(failures[1], /^Changelog/);
});

test('fonte vazia ou versão ilegível não passa', t => {
  const root = fixture(t);
  put(root, 'vscode-extension/package.json', '{}');
  assert.throws(() => loadFacts(root), /Unsupported version/);
  fs.rmSync(path.join(root, '.gemini'), { recursive: true });
  assert.throws(() => loadFacts(root), /No canonical skills/);
});

test('validate-public-docs usa esta conferência e sai com 1', t => {
  const root = fixture(t);
  put(root, 'README.md', '15 skills\n');
  const result = spawnSync(process.execPath, [path.join(REPO, 'scripts/docs/validate-public-docs.cjs'), '--root', root], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.ok(JSON.parse(result.stdout).failures.some(f => f.startsWith('Skill count: README.md:1 declares 15')), result.stdout);
});
