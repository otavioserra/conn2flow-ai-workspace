#!/usr/bin/env node
'use strict';
/*
 * REQ-152 · fonte única dos números citados nos guias públicos.
 *
 *   node scripts/docs/public-facts.cjs [--root PASTA]          confere; não escreve
 *   node scripts/docs/public-facts.cjs --write [--root PASTA]  atualiza versões e totais de skills nos guias
 *
 * Fontes: total de skills = pastas de .gemini/skills/ com SKILL.md; versão = vscode-extension/package.json.
 * validate-public-docs.cjs usa a mesma conferência, e é ele que roda na Node CI.
 *
 * Nos guias, todo "N skills" é o total e toda versão da extensão é a atual. O que não for leva, na mesma linha,
 * um comentário que não aparece no Markdown renderizado e vale para aquele número em toda a linha:
 *   <!-- docs-fact: subset 3 -->       3 é parte do catálogo
 *   <!-- docs-fact: history 1.2.0 -->  versão ou total citado como história, mesmo que hoje seja o atual
 *   <!-- docs-fact: other 1.90.0 -->   versão de outro produto
 * As seções "## ... N skills" dos catálogos são conferidas pelas linhas que listam.
 *
 * --write só troca o que é sem dúvida atual: totais próximos do real (de 80% a 120%) e versões nas formas de SURE_VERSION.
 * O resto continua reprovando, para revisão. Frase histórica precisa do comentário para não ser atualizada.
 * O CHANGELOG é histórico: só a primeira versão listada é conferida, e nada nele é reescrito.
 *
 * Saída: 0 = em dia; 1 = divergência; 2 = uso ou fonte ilegível.
 */
const fs = require('node:fs');
const path = require('node:path');

const CLIENTS = ['.gemini', '.claude', '.cursor', '.codex', '.github'];
// Lacunas conhecidas, com a lista exata: faltar outra skill ou completar o kit reprova até esta lista ser corrigida.
const EN_PRIVATE = ['c2f-ai-features', 'c2f-multilingual-skills-governance', 'c2f-persona-curator', 'c2f-persona-optimizer'];
const KNOWN_KIT_GAPS = {
  'en/private-project-claude-kit/.claude': EN_PRIVATE,
  'en/private-project-copilot-kit/.github': EN_PRIVATE,
};
const NEAR_TOTAL = [0.8, 1.2];

const SP = '(?:[ \\t\\u00a0\\u2009\\u202f]|&nbsp;)';
const GAP = `(?:(?:${SP}|-)+|${SP}*\\r?\\n${SP}*)`;
const MARK = '(?:[`*_]|</?(?:strong|b|em|i|code|span|mark)\\b[^<>\\n]*>)*';
const QUALIFIER = `(?:(?:canonical|official|available|registered|total|distinct|shared|agent|MDD|Conn2Flow)${GAP}${MARK}){0,2}`;
const NOUN = '(?:skills?|canonical folders|entry points|pastas can\u00f4nicas|SKILL\\.md)';
const SKILL_TOTALS = [
  new RegExp(`(?<![\\w.-])(\\d+)${MARK}\\+?${MARK}${GAP}${MARK}${QUALIFIER}${NOUN}(?!\\w)`, 'gid'),
  new RegExp(`\\bskills?(?:${SP}+(?:can[o\u00f4]nicas|oficiais|canonical|total))?${MARK}${SP}*(?:[:=(|]|-(?=\\d+-))${SP}*${MARK}(\\d+)(?![\\w.]|-\\d)`, 'gid'),
];
const VERSION = /(?<![\w.])(?<prefix>v|conn2flow-tools-)?(\d+\.\d+\.\d+)(?!\d|\.\d)/gid;
const EXTENSION_LINE = /vsix|conn2flow[ -]tools|extension|extens[a\u00e3]o/i;
const VERSION_WORD = new RegExp(`(?:versions?|vers(?:[a\u00e3]o|[o\u00f5]es))["']?${MARK}${SP}*[:=|]?${SP}*${MARK}["']?$`, 'i');
const OTHER_PRODUCT = /(?:Python|Node(?:\.js)?|npm|PHP|Core|Tailwind(?: CSS)?|Client|Hub)(?:[ /]+(?:version|vers[a\u00e3]o))?[ /:=]+$/i;
// As únicas formas em que o número é sem dúvida o da extensão. O nome do pacote (conn2flow-tools-X) também vale.
const SURE_VERSION = [
  new RegExp(`Conn2Flow Tools${MARK}${SP}+${MARK}(?:(?:version|vers\u00e3o)${SP}+)?$`, 'i'),
  /vscode-extension\/package\.json\)? (?:declares version|declara a vers\u00e3o) $/i,
];
const PAST = new RegExp(`(?<!\\p{L})(?:since|before|after|until|desde|antes|ap\u00f3s|depois|at\u00e9|partir)(?!\\p{L})[^.;:]{0,30}Conn2Flow Tools[^.;:]{0,20}$`, 'iu');
const MARKER = /<!--\s*docs-fact:\s*(\S+)\s+(\S+)\s*-->/g;
const SECTION = /^## .* (\d+) skills\r?$/;

const SOURCE_LANGUAGE = 'pt-br';
const filled = file => fs.existsSync(file) && fs.readFileSync(file, 'utf8').trim() !== '';
const sameText = (a, b) => fs.readFileSync(a, 'utf8').replace(/\r\n/g, '\n') === fs.readFileSync(b, 'utf8').replace(/\r\n/g, '\n');
const hasSkill = (dir, id) => filled(path.join(dir, id, 'SKILL.md'));
const listDirs = dir => fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort() : [];

function loadFacts(root) {
  const source = path.join(root, '.gemini/skills');
  const skills = listDirs(source).filter(id => hasSkill(source, id));
  if (!skills.length) throw new Error('No canonical skills found in .gemini/skills');
  const { version } = JSON.parse(fs.readFileSync(path.join(root, 'vscode-extension/package.json'), 'utf8'));
  if (!/^\d+\.\d+\.\d+$/.test(version || '')) throw new Error(`Unsupported version in vscode-extension/package.json: ${version}`);
  return { skills, skillCount: skills.length, extensionVersion: version };
}

// Devolve as divergências de um guia, com a posição exata do número para o --write.
function scanGuide(file, text, facts) {
  const lines = text.split('\n');
  const starts = [0];
  for (const line of lines) starts.push(starts[starts.length - 1] + line.length + 1);
  const lineOf = at => { let n = 0; while (starts[n + 1] <= at) n++; return n; };
  const markers = lines.flatMap((line, index) => [...line.matchAll(MARKER)].map(m => ({ index, kind: m[1], value: m[2], used: false })));
  const exempt = (index, kind, value) => {
    const found = markers.filter(m => m.index === index && m.kind === kind && m.value === value);
    found.forEach(m => { m.used = true; });
    return found.length > 0;
  };
  const inMarker = at => { const open = text.lastIndexOf('<!--', at); return open >= 0 && text.indexOf('-->', open) > at; };
  const problems = [], seen = new Set();
  lines.forEach((line, index) => {
    const section = line.match(SECTION);
    if (!section) return;
    const next = lines.findIndex((other, at) => at > index && /^#{1,2} /.test(other));
    const rows = lines.slice(index, next < 0 ? undefined : next).filter(row => /^\| \[`/.test(row)).length;
    if (Number(section[1]) !== rows) problems.push({ automatic: false, message: `Section count: ${file}:${index + 1} declares ${section[1]} skills; lists ${rows}` });
  });
  for (const pattern of SKILL_TOTALS) for (const match of text.matchAll(pattern)) {
    const [start, end] = match.indices[1], index = lineOf(start), declared = Number(match[1]);
    if (seen.has(start) || inMarker(start) || SECTION.test(lines[index])) continue;
    seen.add(start);
    if (exempt(index, 'history', match[1]) || (exempt(index, 'subset', match[1]) && declared < facts.skillCount)) continue;
    const hint = ` (if it is ${declared < facts.skillCount ? 'a subset or ' : ''}history, add <!-- docs-fact: ${declared < facts.skillCount ? 'subset' : 'history'} ${declared} --> to the line)`;
    if (declared !== facts.skillCount) problems.push({ start, end, value: String(facts.skillCount), hint,
      automatic: declared >= facts.skillCount * NEAR_TOTAL[0] && declared <= facts.skillCount * NEAR_TOTAL[1],
      message: `Skill count: ${file}:${index + 1} declares ${declared}; .gemini/skills has ${facts.skillCount}` });
  }
  for (const match of text.matchAll(VERSION)) {
    const [start, end] = match.indices[2], index = lineOf(start);
    const before = text.slice(starts[index], match.index);
    // A declaração vem antes de tudo: vale também para a versão atual, que o próximo bump tornaria falsa.
    if (inMarker(start) || exempt(index, 'history', match[2]) || exempt(index, 'other', match[2])) continue;
    if (match[2] === facts.extensionVersion || OTHER_PRODUCT.test(before)) continue;
    if (!match.groups.prefix && !VERSION_WORD.test(before) && !EXTENSION_LINE.test(lines[index])) continue;
    const automatic = (match.groups.prefix || '').length > 1 || (SURE_VERSION.some(form => form.test(before)) && !PAST.test(before));
    problems.push({ start, end, value: facts.extensionVersion, automatic,
      hint: ` (if it is history or another product, add <!-- docs-fact: history ${match[2]} --> or <!-- docs-fact: other ${match[2]} --> to the line)`,
      message: `Extension version: ${file}:${index + 1} declares ${match[2]}; vscode-extension/package.json has ${facts.extensionVersion}` });
  }
  for (const marker of markers) if (!marker.used) problems.push({ automatic: false,
    message: `Unused docs-fact marker: ${file}:${marker.index + 1} (${marker.kind} ${marker.value})` });
  return problems;
}

function checkChangelog(root, facts) {
  const file = path.join(root, 'CHANGELOG.md');
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const latest = (text.match(/^## \[?v?(\d+\.\d+\.\d+)\b/m) || [])[1];
  return latest === facts.extensionVersion ? [] : [`Changelog: CHANGELOG.md starts at ${latest || 'no version'}; vscode-extension/package.json has ${facts.extensionVersion}`];
}

function subskillFiles(dir, prefix = 'subskills') {
  const base = path.join(dir, prefix);
  if (!fs.existsSync(base)) return [];
  return fs.readdirSync(base, { withFileTypes: true }).flatMap(e => e.isDirectory() ? subskillFiles(dir, `${prefix}/${e.name}`) : [`${prefix}/${e.name}`]);
}

function checkKits(root, facts, knownGaps = KNOWN_KIT_GAPS) {
  const failures = [], kits = [], byLanguage = new Map();
  const source = path.join(root, '.gemini/skills');
  for (const language of listDirs(path.join(root, 'templates'))) {
    const base = path.join(root, 'templates', language, 'templates');
    if (!fs.existsSync(base)) continue;
    byLanguage.set(language, listDirs(base));
    for (const kit of listDirs(base)) {
      const clients = CLIENTS.filter(client => fs.existsSync(path.join(base, kit, client, 'skills')));
      if (!clients.length) failures.push(`Kit without skills: templates/${language}/templates/${kit}`);
      for (const client of clients) {
        const id = `${language}/${kit}/${client}`, dir = path.join(base, kit, client, 'skills');
        const missing = facts.skills.filter(skill => !hasSkill(dir, skill)), known = knownGaps[id] || [];
        kits.push({ kit: id, canonical: facts.skillCount - missing.length, missing });
        const unexpected = missing.filter(skill => !known.includes(skill)), closed = known.filter(skill => !missing.includes(skill));
        if (unexpected.length) failures.push(`Incomplete kit: ${id} has ${facts.skillCount - missing.length} of ${facts.skillCount} canonical skills; missing or empty: ${unexpected.join(', ')}`);
        if (closed.length) failures.push(`Outdated KNOWN_KIT_GAPS in scripts/docs/public-facts.cjs: ${id} no longer lacks ${closed.join(', ')}`);
        for (const skill of facts.skills) if (!missing.includes(skill)) for (const file of subskillFiles(path.join(source, skill))) {
          if (!filled(path.join(dir, skill, file))) failures.push(`Incomplete kit: ${id} lacks ${skill}/${file}`);
        }
        // Os kits no idioma da fonte são cópias; os traduzidos têm conferência própria no sync-skills.cjs.
        if (language === SOURCE_LANGUAGE) for (const skill of facts.skills) for (const file of ['SKILL.md', ...subskillFiles(path.join(source, skill))]) {
          const copy = path.join(dir, skill, file);
          if (filled(copy) && !sameText(copy, path.join(source, skill, file))) failures.push(`Outdated kit: ${id}/skills/${skill}/${file} differs from .gemini/skills; run node scripts/skills/sync-skills.cjs --apply ${skill} --repos conn2flow-ai-workspace`);
        }
      }
    }
  }
  if (!kits.length) failures.push('No kits found in templates/');
  const names = new Set([...byLanguage.values()].flat());
  for (const [language, present] of byLanguage) for (const kit of names) if (!present.includes(kit)) failures.push(`Missing kit: templates/${language}/templates/${kit}`);
  return { kits, failures };
}

// Os guias públicos: os README da raiz e tudo em docs/.
function guideFiles(root) {
  const walk = dir => fs.existsSync(path.join(root, dir)) ? fs.readdirSync(path.join(root, dir), { withFileTypes: true })
    .flatMap(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : e.name.endsWith('.md') ? [`${dir}/${e.name}`] : []) : [];
  return [...['README.md', 'README-PT-BR.md'].filter(file => fs.existsSync(path.join(root, file))), ...walk('docs')].sort();
}

function check(root, { write = false, knownGaps } = {}) {
  const facts = loadFacts(root), failures = [], updated = [];
  for (const file of guideFiles(root)) {
    const full = path.join(root, file), text = fs.readFileSync(full, 'utf8');
    const problems = scanGuide(file, text, facts);
    const edits = write ? problems.filter(p => p.automatic).sort((a, b) => b.start - a.start) : [];
    failures.push(...problems.filter(p => !edits.includes(p)).map(p => p.message + (p.hint || '')));
    if (!edits.length) continue;
    fs.writeFileSync(full, edits.reduce((out, p) => out.slice(0, p.start) + p.value + out.slice(p.end), text));
    updated.push(...edits.map(p => p.message).reverse());
  }
  const kits = checkKits(root, facts, knownGaps);
  failures.push(...checkChangelog(root, facts), ...kits.failures);
  return { facts, kits: kits.kits, failures, updated };
}

module.exports = { check, loadFacts, scanGuide };

if (require.main === module) {
  const args = process.argv.slice(2), at = args.indexOf('--root');
  const unknown = args.filter((arg, index) => arg !== '--write' && arg !== '--root' && !(at >= 0 && index === at + 1));
  try {
    if (unknown.length || (at >= 0 && !args[at + 1])) throw new Error('Usage: node scripts/docs/public-facts.cjs [--write] [--root PATH]');
    const result = check(path.resolve(at >= 0 ? args[at + 1] : path.join(__dirname, '../..')), { write: args.includes('--write') });
    for (const message of result.updated) console.log(`Updated · ${message}`);
    for (const message of result.failures) console.error(message);
    console.log(`${result.facts.skillCount} skills · extension ${result.facts.extensionVersion} · ${result.kits.length} kits · ${result.failures.length} failure(s)`);
    process.exitCode = result.failures.length ? 1 : 0;
  } catch (error) { console.error(error.message); process.exitCode = 2; }
}
