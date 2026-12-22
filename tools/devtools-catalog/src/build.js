'use strict';
// Monta o catálogo home-actions/1 a partir da leitura estática e das regras curadas.
// Determinístico: sem data/hora, sem caminhos absolutos, ordem estável.

const { readManifest, readRegistrations } = require('./extract');

const SCHEMA = 'home-actions/1';
const GENERATOR = { name: 'devtools-catalog', version: '1.1.0' };
const EFFECTS = ['read', 'local', 'remote', 'unknown'];
const CONFIRMING = new Set(['modal', 'impact-form', 'final-modal', 'intake-modal', 'remote-argument']);
const REUSE_BASES = ['data-read', 'editor-ui', 'future-adapter'];
const FIELD_DEFAULTS = { effect: 'unknown', editorRequired: true, reuse: 'editor-only', reuseBasis: 'future-adapter', mechanism: 'unknown', certainty: 'low' };

const FORBIDDEN_PATTERNS = [
  { name: 'shell-chain', re: /&&|\|\||\$\(|`/ },
  { name: 'shell-program', re: /\b(?:docker|bash|sh|pwsh|powershell|ssh|truncate|git|gh|npm|node|php)\s+(?:-{1,2}\w|[a-z]+:)/i },
  { name: 'c2f-invocation', re: /(?:\.\/)?c2f\s+[a-z-]+:[a-z-]+/i },
  { name: 'cli-flag', re: /\s--[a-z][a-z-]*(?:=|\s)/i },
  { name: 'secret-like', re: /\b(?:token|password|secret|api[_-]?key)\s*[:=]/i },
  { name: 'url', re: /\b(?:https?|ssh):\/\//i }
];

function classify(id, rules) {
  const rule = rules.commands[id];
  if (!rule) return null;
  const profile = (rule.profile && rules.profiles[rule.profile]) || {};
  const merged = { ...FIELD_DEFAULTS, ...profile };
  for (const key of Object.keys(FIELD_DEFAULTS)) if (rule[key] !== undefined) merged[key] = rule[key];
  if (!EFFECTS.includes(merged.effect)) merged.effect = 'unknown';
  // Sem base explícita na regra, reuso exclusivo do editor implica equivalente inexistente fora dele.
  if (rule.reuseBasis === undefined && merged.reuse === 'editor-only') merged.reuseBasis = 'editor-ui';
  if (!REUSE_BASES.includes(merged.reuseBasis)) merged.reuseBasis = 'future-adapter';
  return { rule, merged };
}

function confirmationFor(rule, effect) {
  if (typeof rule.confirmation === 'boolean') return rule.confirmation || effect === 'remote' || effect === 'unknown' || !!rule.destructive;
  return CONFIRMING.has(rule.extensionConfirms) || effect === 'remote' || effect === 'unknown' || !!rule.destructive;
}

function findForbidden(value, trail = '$', hits = []) {
  if (typeof value === 'string') {
    for (const { name, re } of FORBIDDEN_PATTERNS) if (re.test(value)) hits.push({ path: trail, rule: name });
  } else if (Array.isArray(value)) {
    value.forEach((item, i) => findForbidden(item, `${trail}[${i}]`, hits));
  } else if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) findForbidden(value[key], `${trail}.${key}`, hits);
  }
  return hits;
}

function isForbidden(text) {
  return FORBIDDEN_PATTERNS.some(({ re }) => re.test(text));
}

/** Remove trechos entre parênteses com linha de comando; sem saída limpa, devolve null. */
function sanitizeLabel(text) {
  if (!isForbidden(text)) return { text, changed: false };
  const stripped = text.replace(/\s*\([^()]*\)/g, segment => (isForbidden(segment) ? '' : segment)).trim();
  return !stripped || isForbidden(stripped) ? { text: null, changed: true } : { text: stripped, changed: true };
}

/** Expressão when do VS Code vira apenas a lista de chaves de contexto. */
function enablementKeys(expression) {
  if (!expression) return [];
  const keys = expression.match(/[A-Za-z_][\w.]*/g) || [];
  return [...new Set(keys.filter(k => !['true', 'false', 'in', 'not'].includes(k)))].sort();
}

function duplicates(list) {
  const seen = new Map();
  for (const item of list) seen.set(item, (seen.get(item) || 0) + 1);
  return [...seen].filter(([, n]) => n > 1).map(([id, count]) => ({ id, count })).sort((a, b) => a.id.localeCompare(b.id));
}

function buildCatalog({ extensionDir, rules, expectedCount }) {
  const manifest = readManifest(extensionDir);
  const source = readRegistrations(extensionDir);
  const versionMatches = manifest.version === rules.reviewedFor;
  const expected = typeof expectedCount === 'number' ? expectedCount : (versionMatches ? rules.expectedCommandCount : null);

  const declaredIds = manifest.declared.map(d => d.id).filter(Boolean);
  const declaredSet = new Set(declaredIds);
  const registeredIds = source.registrations.map(r => r.id);
  const registeredSet = new Set(registeredIds);
  const internal = rules.internalCommands || {};

  const missingLabels = [];
  const sanitizedLabels = [];
  const unclassified = [];
  const actions = [];
  const seen = new Set();

  for (const decl of manifest.declared) {
    if (!decl.id || seen.has(decl.id)) continue;
    seen.add(decl.id);
    const labels = {};
    for (const locale of Object.keys(manifest.nls).sort()) {
      const table = manifest.nls[locale];
      const text = decl.titleIsKey ? table && table[decl.titleKey] : decl.titleKey;
      if (typeof text === 'string' && text.trim()) {
        const clean = sanitizeLabel(text.trim());
        if (clean.changed) sanitizedLabels.push({ id: decl.id, locale, dropped: clean.text === null });
        if (clean.text) labels[locale] = clean.text;
      } else missingLabels.push({ id: decl.id, locale });
    }
    const label = labels.en || labels['pt-br'] || decl.id;
    const registeredAt = source.registrations.filter(r => r.id === decl.id).map(r => r.at);
    const classified = classify(decl.id, rules);
    if (!classified) unclassified.push(decl.id);
    const rule = classified ? classified.rule : {};
    const fields = classified ? classified.merged : { ...FIELD_DEFAULTS };

    const editorRequired = !!fields.editorRequired;
    const effect = fields.effect;
    const confirmation = classified ? confirmationFor(rule, effect) : true;
    const blockers = [];
    if (!classified) blockers.push('unclassified');
    if (!versionMatches) blockers.push('rules-version-mismatch');
    if (!source.available) blockers.push('source-unavailable');
    else if (registeredAt.length === 0) blockers.push('not-registered');
    if (registeredAt.length > 1) blockers.push('duplicate-registration');
    if (fields.certainty !== 'high') blockers.push('uncertain');
    if (effect !== 'read') blockers.push(`effect-${effect}`);
    if (editorRequired) blockers.push('editor-required');
    if (rule.sensitive) blockers.push('sensitive');
    if (fields.reuse === 'editor-only') blockers.push('editor-only');
    if (fields.reuseBasis === 'editor-ui') blockers.push('editor-ui-only');
    if (fields.reuseBasis === 'future-adapter') blockers.push('needs-adapter');

    const action = {
      id: decl.id,
      label,
      area: rule.area || 'unknown',
      effect,
      editorRequired,
      confirmation,
      available: blockers.length === 0,
      labels,
      reuse: fields.reuse,
      reuseBasis: fields.reuseBasis,
      mechanism: fields.mechanism,
      certainty: fields.certainty,
      extensionConfirms: rule.extensionConfirms || 'unknown',
      destructive: !!rule.destructive,
      unavailableBecause: blockers,
      origin: {
        declaredIndex: decl.index,
        titleKey: decl.titleIsKey ? decl.titleKey : null,
        category: decl.category,
        enablementKeys: enablementKeys(decl.enablement),
        surfaces: decl.surfaces,
        registeredAt
      }
    };
    if (rule.evidence) action.evidence = rule.evidence;
    if (rule.notes) action.notes = rule.notes;
    actions.push(action);
  }

  const registeredNotDeclared = [...registeredSet].filter(id => !declaredSet.has(id)).sort()
    .map(id => ({ id, internal: Object.prototype.hasOwnProperty.call(internal, id), at: source.registrations.filter(r => r.id === id).map(r => r.at) }));

  const diagnostics = {
    expectedCount: expected,
    declaredCount: declaredIds.length,
    uniqueDeclaredCount: declaredSet.size,
    registeredCount: registeredIds.length,
    countDivergence: expected !== null && (declaredIds.length !== expected || declaredSet.size !== expected),
    rulesVersionMismatch: !versionMatches,
    sourceAvailable: source.available,
    invalidDeclarations: manifest.declared.filter(d => !d.id).map(d => d.index),
    duplicateDeclarations: duplicates(declaredIds),
    duplicateRegistrations: duplicates(registeredIds),
    declaredNotRegistered: source.available ? [...declaredSet].filter(id => !registeredSet.has(id)).sort() : [],
    registeredNotDeclared,
    unresolvedRegistrations: source.unresolved,
    unclassified: unclassified.sort(),
    staleRules: Object.keys(rules.commands).filter(id => !declaredSet.has(id)).sort(),
    missingLabels,
    sanitizedLabels,
    missingNlsFiles: manifest.missingNlsFiles
  };

  const policies = source.policies.map(policy => {
    const curated = (rules.policies || {})[policy.module];
    return curated ? { ...policy, reuse: curated.reuse, notes: curated.notes } : { ...policy, reuse: policy.vscodeFree ? 'unreviewed' : 'editor-only' };
  });

  const summary = { byEffect: {}, byArea: {}, byReuseBasis: {}, available: actions.filter(a => a.available).length, total: actions.length };
  for (const action of actions) {
    summary.byEffect[action.effect] = (summary.byEffect[action.effect] || 0) + 1;
    summary.byArea[action.area] = (summary.byArea[action.area] || 0) + 1;
    summary.byReuseBasis[action.reuseBasis] = (summary.byReuseBasis[action.reuseBasis] || 0) + 1;
  }
  summary.byEffect = Object.fromEntries(Object.entries(summary.byEffect).sort());
  summary.byArea = Object.fromEntries(Object.entries(summary.byArea).sort());
  summary.byReuseBasis = Object.fromEntries(Object.entries(summary.byReuseBasis).sort());

  const catalog = {
    schema: SCHEMA,
    version: manifest.version,
    generator: GENERATOR,
    source: { extension: manifest.name, manifest: 'package.json', rulesVersion: rules.rulesVersion, rulesReviewedFor: rules.reviewedFor },
    notice: 'Disponibilidade indica reuso seguro fora do VS Code; nunca concede autorização.',
    summary,
    actions,
    policies,
    diagnostics
  };

  const forbidden = findForbidden(catalog);
  return { catalog, forbidden, blocking: blockingProblems(diagnostics, forbidden) };
}

function blockingProblems(d, forbidden) {
  const problems = [];
  if (d.countDivergence) problems.push(`contagem divergente: esperado ${d.expectedCount}, declarados ${d.declaredCount} (${d.uniqueDeclaredCount} únicos)`);
  if (d.rulesVersionMismatch) problems.push('regras revisadas para outra versão da extensão');
  if (!d.sourceAvailable) problems.push('src/ ausente: registros não conferidos');
  if (d.invalidDeclarations.length) problems.push(`declarações sem id: ${d.invalidDeclarations.join(', ')}`);
  if (d.duplicateDeclarations.length) problems.push(`declarações duplicadas: ${d.duplicateDeclarations.map(x => x.id).join(', ')}`);
  if (d.duplicateRegistrations.length) problems.push(`registros duplicados: ${d.duplicateRegistrations.map(x => x.id).join(', ')}`);
  if (d.declaredNotRegistered.length) problems.push(`declarados sem registro: ${d.declaredNotRegistered.join(', ')}`);
  const unexpected = d.registeredNotDeclared.filter(x => !x.internal);
  if (unexpected.length) problems.push(`registrados sem declaração: ${unexpected.map(x => x.id).join(', ')}`);
  if (d.unresolvedRegistrations.length) problems.push(`registros não resolvidos: ${d.unresolvedRegistrations.map(x => x.symbol).join(', ')}`);
  if (d.unclassified.length) problems.push(`sem classificação: ${d.unclassified.join(', ')}`);
  if (d.missingLabels.length) problems.push(`rótulos ausentes: ${d.missingLabels.length}`);
  if (d.missingNlsFiles.length) problems.push(`traduções ausentes: ${d.missingNlsFiles.join(', ')}`);
  if (forbidden.length) problems.push(`conteúdo proibido: ${forbidden.map(f => `${f.path} (${f.rule})`).join('; ')}`);
  return problems;
}

module.exports = { buildCatalog, findForbidden, SCHEMA, EFFECTS, REUSE_BASES };
