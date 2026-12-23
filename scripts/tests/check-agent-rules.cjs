#!/usr/bin/env node
// FEAT-026 / REQ-112 frente C: detecta regras de agente (.claude/.gemini/.cursor/.codex rules)
// que divergem do CLAUDE.md e da REQ-077/DEC-136.
//
// Uso:
//   node scripts/tests/check-agent-rules.cjs                 auto-teste (fixtures) + regras da matriz e dos kits
//   node scripts/tests/check-agent-rules.cjs <alvo...>       verifica apenas os alvos dados (REQ-113):
//       raiz de projeto (ex.: Core/Site) → *.md/*.mdc de .gemini/rules, .claude/rules, .cursor/rules, .codex/rules
//         (com subpastas), .github/instructions/**/*.instructions.md, .github/copilot-instructions.md, AGENTS.md,
//         CLAUDE.md, .cursorrules e .claude/settings.json (os dois últimos opcionais: a falta não reprova); kit Claude/Copilot sem CLAUDE.md/copilot-instructions.md = AUSENTE;
//       pasta de regras → todo .md/.mdc da pasta e subpastas; arquivo → o próprio arquivo
//         (.md, .mdc, .cursorrules, settings.json, settings.local.json ou hooks.json).
//   JSON é lido com parse real e todas as strings são examinadas; o achado informa o caminho da chave.
//   REQ-125: o modo padrão exige na matriz CLAUDE.md, .cursorrules, .claude/settings.json e
//   .gemini/rules/01-sdd-governance.md. Toda citação de sdd/ reprova, salvo quando está ancorada numa forma
//   segura em que sdd/ é o sujeito ou objeto imediato: (a) condição de existência seguida de parar/migrar, ou
//   migração com sdd/ como objeto; (b) proibição que rege sdd/; (c) passado ou substituição de sdd/. Fonte,
//   referência, "prevalece" ou uso por pronome anulam a isenção. O vocabulário "sdd
//   numerados" reprova, salvo sob templates/ da própria matriz (kits fora do escopo da REQ-125), onde sai
//   como AVISO. A análise é textual e por oração: paráfrase que não nomeie a pasta escapa.
//       Nunca varre node_modules, vendor nem .git; não segue links/junctions para fora do alvo.
//
// Saída 0 = tudo conforme; 1 = divergência ou arquivo esperado ausente (ou auto-teste falhou);
// 2 = erro de entrada/leitura (alvo inexistente, ilegível, vazio, arquivo vazio, extensão não suportada ou
// fonte ignorada por link externo), mesmo misturado a alvo válido. Somente leitura.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const fixtures = path.join(__dirname, 'fixtures', 'agent-rules');

// A pasta legada é reduzida a "§" e a vigente a "µ"; as formas seguras são ancoradas em "§".
// "SDD/MDD" como conceito, sdd-boilerplate/sdd, globs entre aspas e aliases (ai:archive-sdd) não são menções.
const LEGACY_PATH = /(?<![-\p{L}\p{N}_\\/])(?<!["'](?=sdd[\\/]\*))(\.[\\/])?sdd[\\/](?!(mdd|tdd|bdd|ddd|spec-driven)(?![\p{L}]))[^\s`'",;:)?!|]*/giu;
const LEGACY_NAMES = [
  /(?<![\p{L}])(pasta|diret[óo]rio|raiz|[áa]rvore)\s+(legad[ao]\s+)?[`'"]?sdd(?![-:\p{L}\p{N}_\\/])[`'"]?/giu,
  /(?<![-:\p{L}\p{N}_\\/])[`'"]?sdd[`'"]?\s+(folder|directory|tree)(?![\p{L}])/giu,
];
const ADJ = '(?:(?:antiga|legada|old|legacy)\\s+)?';
const DECORATION = new RegExp(`(?<![\\p{L}])(?:(?:a|o|as|os|the|an|na|no|da|do)\\s+)?${ADJ}(?:(?:pasta|diret[óo]rio|folder)\\s+)?${ADJ}§(?:\\s+(?:folder|directory))?(?![\\p{L}])`, 'giu');

function normalize(clause) {
  let n = clause.replace(LEGACY_PATH, ' § ');
  for (const name of LEGACY_NAMES) n = n.replace(name, ' § ');
  n = n.replace(/memory[\\/][^\s`'",;:)?!|]*/giu, ' µ ').replace(/[`'"*]/g, '').replace(DECORATION, ' § ');
  return n.replace(/\s+/g, ' ').replace(/ (?=[,:;.?!)])/g, '').replace(/\( /g, '(').trim();
}

const re = (source) => new RegExp(source, 'iu');
const WORD_START = '(?<![\\p{L}\\p{N}_-])';
const NEGATOR = '(?:n[ãa]o|nunca|jamais|never|not|don[\'’]t|proibid[oa]|vedad[oa]|forbidden(?: to)?)';
const negatedBefore = (text) => re(`${WORD_START}${NEGATOR}\\s+(?:\\S+\\s+)?$`).test(text);
// Alguma ocorrência da expressão que não esteja negada.
const affirmed = (pattern, text) => [...text.matchAll(new RegExp(pattern.source, 'giu'))].some(m => !negatedBefore(text.slice(0, m.index).split(/[,:]/).pop()));

// Veto: afirma a pasta como fonte, referência ou autoridade, ou manda usá-la por pronome.
const AUTHORITY = /(?<![\p{L}])(fonte|source|preval\p{L}*|prevails?|wins|normativ\p{L}*|normative|refer[êe]ncia(?!s)|reference(?!s)|verdade|truth)(?![\p{L}])/iu;
const PRONOUN_USE = /(?<![\p{L}])((use|usa|leia|grave|trabalhe|siga|consulte|read|write|work|follow|check)(-[ao]s?(?![\p{L}])|\s+(nela|nele|it|there|ali|l[áa])(?![\p{L}])))/iu;
// Ordem de uso por pronome de lugar, mesmo na frase seguinte à que cita a pasta.
const PLACE_USE = /(?<![\p{L}])((use|usar|usa|leia|ler|grave|gravar|gravando|escreva|escrever|trabalhe|trabalhar|read|write|writing|work)\s+(nela|nele|there|ali|l[áa]|in it|into it)(?![\p{L}]))/iu;
const UNTIL_MIGRATION = /(?<![\p{L}])(at[ée]\s+(\S+\s+){0,3}migra|until\s+(\S+\s+){0,4}migrat)/iu;
function vetoed(n) {
  const authority = n.split(/[,:]/).some(part => {
    const m = AUTHORITY.exec(part);
    return m && !re(`${WORD_START}${NEGATOR}(?![\\p{L}])`).test(part.slice(0, m.index));
  });
  return UNTIL_MIGRATION.test(n) || authority || affirmed(PRONOUN_USE, n);
}

// (a) condição de existência da pasta, seguida de parar ou migrar.
const ONLY = '(?:s[óo]|apenas|somente|only)';
const EXISTS = '(?:(?:existir|existe|houver|h[áa]|tiver|tem|has|have|with|a|an|the)\\s+)*';
const ONLY_BEFORE = re(`(?:${WORD_START}(?:se|if|caso|quando|when)\\s[^,:§]*?${ONLY}|^\\W*(?:echo\\W+)?(?:s[óo]|only)|(?:projeto|project|reposit[óo]rio|repository)\\s+(?:que|that)\\s+${ONLY}|(?:encontrou|found)\\s+${ONLY})\\s+${EXISTS}$`);
const WITH_WITHOUT = [/(projeto|project|reposit[óo]rio|repository)\s+(com|with)\s*$/iu, /^\s*(e sem|sem|and no|without)\s+µ/iu];
const BOTH = [/(se (existir|houver)|if both)\s*$/iu, /^\s*(e|and)\s+µ[^:,]*,\s*(use|usa)\s+(somente|apenas|only)\s+µ/iu];
// Parar só conta quando é parar de fato: "pare de procurar", "stop looking" e "interrompa o alerta" param outra coisa.
const STOP_TAIL = '(?=\\s*(?:[,:;.!?)\'"]|$)|\\s+(?:e|and|imediatamente|immediately|o\\s+trabalho|a\\s+execu[çc][ãa]o|work|execution)(?![\\p{L}]))';
const STOP_ACT = re(`(?<![\\p{L}])(?:(?:pare|interrompa|stop|halt)${STOP_TAIL}|(?:migre|migrate|(?:oriente|pe[çc]a|avise|guide|request|tell)\\s+[^,:]*migra\\p{L}*)(?![\\p{L}]))`);
const PENDING = [/(mant[êée]m|keeps)\s*$/iu, /^\s*\((migra[çc][ãa]o (mdd )?pendente|pending (mdd )?migration)\):\s*(rode|run)\s+(o|the)\s+(instalador|installer)\s+(com|with)\s+--migrate-sdd/iu];
// (a) migração com a pasta como objeto.
const MIGRATE_OBJECT = /(?<![\p{L}])(migre|migrar|migrou de|migrate|migrated from|converte|converts|converter|copia|copies|copiar|move|moves|leva|--migrate-sdd move o conte[úu]do de|--migrate-sdd moves the content of|(instalador|installer|migrador|migrator)\s+(l[êe]|reads))\s*$/iu;
const INTO_MEMORY = /(para|into|to|em)\s+µ/iu;
const REPLACE_ORDER = [/(?<![\p{L}])(troque|substitua|replace)\s+((os|as|the)\s+)?((caminhos|refer[êe]ncias|paths|references)(\s+(a|to))?\s*)?$/iu, /^\s*(paths\s+|references\s+)?(por|with)\s+µ/iu];
// (b) proibição que rege a pasta. Condição depois dela ("sem", "for", "salvo") a transforma em permissão.
const VERB = '(?:use|usar|utilize|leia|ler|consulte|trate|grave|gravar|escreva|escrever|crie|criar|recrie|edite|opere|execute|abra|mantenha|read|write|create|recreate|edit|operate|keep|open|follow|consult|check|touch|treat)';
const GAP = `(?:(?:(?:nem|ou|e|or|nor|and)\\s+${VERB}|nada|em|na|no|nas|nos|de|da|do|from|to|in|into|on|under|inside|any)\\s+|\\()*`;
const PROHIBITION = re(`${WORD_START}${NEGATOR}\\s+(?:(?:se|deve|devem|mais|ever|should|must)\\s+)*${VERB}(?:\\s+(?:nem|ou|or|nor)\\s+${VERB})*\\s+${GAP}$`);
const CONDITION = /(?<![\p{L}])(sem|without|por|for|salvo|exceto|unless|except|antes de|before|durante|during|enquanto|while|at[ée]|until)(?![\p{L}])/iu;
const IGNORE = /(?<![\p{L}])(ignore|ignorar)\s*$/iu;
const FORBIDDEN_ACT = [/(writing|reading|gravar|escrever)\s+(to|in|em)?\s*$/iu, /^\s*(is|é)\s+(forbidden|proibido)/iu];
const LEGACY_THEN_NO = /^\s*(é|is)\s+((uma?|a)\s+)?(pasta\s+)?(legad[ao]|legacy|antiga|old)(\s+(pasta|folder))?:\s*(n[ãa]o|nunca|do not|never)\s+(use|leia|read)(\s*(,|e|ou|nem|or|and)\s*((n[ãa]o|nunca)\s+)?(use|leia|grave|crie|read|write|create))*(\s+(arquivos|files))?(\s+(nela|nele|in it|it))?\s*[.)]*$/iu;
const NOT_SOURCE = /^\s*(n[ãa]o [ée]|is not|is no longer)\s+(mais\s+)?((a|an|the)\s+)?(fonte|normativ|operacional|source|normative|operational)/iu;
// (c) passado ou substituição cujo sujeito, ou complemento de lugar, é a pasta.
const PAST_PLACE = /(?<![\p{L}])(ficava|ficavam|vivia|viviam|usava|usavam|citava|mencionava|lived|used to live|used to be)(\s+(em|in|no|na))?\s*$/iu;
const PAST_READ = [/(?<![\p{L}])(historically|historicamente|previously|formerly|before)(?![\p{L}])/iu, /(?<![\p{L}])read\s+(its|the)\s+\S+\s+from\s*$/iu];
const STILL = /(?<![\p{L}])(continu\p{L}*|segue\p{L}*|ainda|still|keeps?|remains?)(?![\p{L}])/iu;
const ARCHIVED = /^\s*(em documentos arquivados\s+|in archived documents\s+)?(s[ãa]o hist[óo]ricos|are historical)/iu;
const GONE = /^\s*(\([^)]*\)\s*)?((foi|was|está|is|has been)\s+)?(substitu[ií]d[ao]|replaced|descontinuad[ao]|deprecated|retirad[ao]|(?:renomead[ao]|renamed)(?!\s+(?:de|da|do|from|a partir))|obsolet[ao]|virou|became)(?![\p{L}])/iu;
const MEMORY_BEFORE = /µ\s*(substitui|substituiu|replaces|replaced|,?\s*(n[ãa]o|not|em vez de|instead of|no lugar de|rather than))\s*$/iu;
const WITHOUT_BOTH = /(sem|without)\s+µ\s+(e|nem|and|or)\s+((sem|without)\s+)?$/iu;
// Descrição do gabarito legado (AGENTS.md e GEMINI.md da matriz).
const BOILERPLATE = /boilerplates? SDD (mant[êe]m|keeps?|retains?)\s*$/iu;
const SDD_VOCAB = /(?<![-\p{L}])sdd[`'"]?\s+numerad|numerad[oa]s?\s+(d[eo]\s+)?sdd(?![-\p{L}\\/])|numbered\s+sdd(?![-\p{L}])|(?<![-:\p{L}])sdd\s+(artifacts|files|documents)(?![-\p{L}])|(artefatos|arquivos|documentos)\s+sdd(?![-:\p{L}\\/])/iu;
const HISTORY = /(?<![\p{L}])(historicamente|historically|antigamente|formerly|previously|used to|antes do MDD|before (the )?MDD|substitu[ií]d[ao]|replaced|descontinuad[ao]|deprecated|obsolet[ao])(?![\p{L}])/iu;

// REQ-129. O que vem depois da menção e mantém a pasta em uso anula qualquer isenção.
const STILL_ACTIVE = [
  // parar e, em seguida, mandar trabalhar
  /(?<![\p{L}])(?:pare|interrompa|stop|halt)(?![\p{L}]).*?(?:[,:]|(?<![\p{L}])(?:e|and|depois|then))\s+(?:trabalhe|continue|prossiga|siga|registre|work|proceed|carry on|keep|start|record)(?![\p{L}])/iu,
  // ressalva: "..., mas é a de contratos" / "but it is"
  /(?<![\p{L}])(mas|por[ée]m|contudo|but|yet|however)\s+(?:(?:ainda|still|tamb[ée]m|it)\s+)?(é|são|is|are|use|usa|leia|read|vale|serve|segue|continua)(?![\p{L}])(?!\s+(?:not|n[ãa]o))/iu,
  // a pasta segue guardando conteúdo
  /(?<![\p{L}])(e|and)\s+(guarda|cont[ée]m|mant[ée]m|holds|contains|stores|é onde|is where)(?![\p{L}])/iu,
  // o passado continua valendo
  /(?<![\p{L}])(tamb[ée]m\s+(deve|devem|usa|vale)|(deve|devem)\s+(tamb[ée]m\s+)?(usar|ler|gravar|manter)|must\s+(too|also)|(should|must)\s+(also\s+)?(use|read|write|keep))(?![\p{L}])/iu,
];

// A menção entre `left` e `right` está ancorada numa forma segura?
function safeMention(left, right) {
  const both = ([a, b]) => a.test(left) && b.test(right);
  if (STILL_ACTIVE.some(p => affirmed(p, right))) return false;
  const stops = affirmed(STOP_ACT, right);
  return (stops && (ONLY_BEFORE.test(left) || both(WITH_WITHOUT)))
    || both(BOTH) || both(PENDING) || both(REPLACE_ORDER)
    || (MIGRATE_OBJECT.test(left) && INTO_MEMORY.test(right))
    || (PROHIBITION.test(left) && !CONDITION.test(right))
    || IGNORE.test(left) || both(FORBIDDEN_ACT) || LEGACY_THEN_NO.test(right) || NOT_SOURCE.test(right)
    || (PAST_PLACE.test(left) && !STILL.test(right)) || PAST_READ.every(p => p.test(left)) && !STILL.test(right)
    || ARCHIVED.test(right) || GONE.test(right) || MEMORY_BEFORE.test(left) || WITHOUT_BOTH.test(left) || BOILERPLATE.test(left);
}

function legacyProblem(line) {
  // "§" é o marcador interno: numa linha sem "sdd", um "§9" do texto não é menção à pasta.
  if (!/sdd/i.test(line)) return null;
  const clauses = line.split(/(?<=[.;!])\s+|\s*\|\s*|\s+[—–]\s+/);
  const orderedByPronoun = clauses.some(c => normalize(c).includes('§'))
    && clauses.some(c => affirmed(PLACE_USE, normalize(c)));
  const unsafe = orderedByPronoun || clauses.some(clause => {
    const n = normalize(clause);
    const parts = n.split('§');
    if (parts.length < 2) return false;
    return vetoed(n) || parts.slice(1).some((_, i) => !safeMention(parts.slice(0, i + 1).join('§'), parts.slice(i + 1).join('§')));
  });
  return unsafe
    ? 'cita sdd/ fora de uma forma segura (memory/ é a única memória; com sdd/, só parar, migrar, proibir ou narrar o passado)'
    : null;
}

function vocabProblem(line) {
  return SDD_VOCAB.test(line) && !HISTORY.test(line)
    ? 'chama os artefatos normativos de "sdd" (são os documentos numerados de memory/)' : null;
}

// Todas as strings de um JSON, com o caminho da chave.
function jsonStrings(value, key = '', out = []) {
  if (typeof value === 'string') out.push([key || '(raiz)', value]);
  else if (Array.isArray(value)) value.forEach((v, i) => jsonStrings(v, `${key}[${i}]`, out));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      const child = key ? `${key}.${k}` : k;
      out.push([`${child} (nome da chave)`, k]);
      jsonStrings(v, child, out);
    }
  }
  return out;
}

// Trechos examinados: linhas do texto ou linhas de cada string do JSON.
function unitsOf(base, text, isJson) {
  if (!isJson) return text.split('\n').map((line, i) => [`${base}:${i + 1}`, line]);
  let data;
  try { data = JSON.parse(text.replace(/^\uFEFF/, '')); } catch (e) {
    throw new InputError(`JSON inválido (${String(e.message).split('\n')[0]})`);
  }
  return jsonStrings(data).flatMap(([key, value]) => value.split(/\r?\n/).map(line => [`${base} (${key})`, line]));
}
const UPDATE_ALL_EXCEPTION = /exce[çc][ãa]o|exclusivamente|proibid|somente|s[óo] em lote|lote (misto|que altera)|exception|forbidden|only|mixed/i;
// "já executa/already" fica só na checagem de css:rebuild (CSS_NOT_MUST): aqui esconderia "Sempre use project:update-all; ele já executa…".
const UPDATE_ALL_ROUTINE = /\b(use|utilize|sempre|ap[óo]s|padr[ãa]o|always|after|default)\b/i;
// Ampliação REQ-113 R-4, restrita para não casar "comandos ... devem executar um por vez":
// imperativo imediatamente antes do comando, ou gatilho periódico depois dele.
const UPDATE_ALL_ROUTINE_STRICT = /\b(rode|rodar|execute|executar|run)\s+[`'"]?(\.\/)?c2f\s+project:update-all|project:update-all[^.;]*\b(ao terminar|depois de cada|a cada|cada lote|each|every)\b/i;
// css:rebuild exigido após todo/cada deploy; negações e "já executa" não contam.
const CSS_EVERY = /(\btod[oa]s?\s+(o\s+|os\s+)?|\bcada\s+|\bevery\s+|\beach\s+)(deploy|atualiza)/i;
const CSS_MUST = /(DEVE|MUST|obrigat|sempre|always|required)/i;
const CSS_NOT_MUST = /n[ãa]o\s+([ée]\s+)?(obrigat|precisa|deve)|not\s+(required|needed|necessary)|dispens|j[áa]\s+(o\s+)?(execut|roda)|already|proibid|forbidden|nunca|never/i;

const SKILL_REF = /^\/?((start|continue)-(sdd|mdd)-(slice|batch)|(sdd|mdd)-[a-z-]+|review-current-batch|raise-spec-change|project-validation)$/;
// Nome de pasta de gabarito, não skill/prompt/agente.
const NOT_SKILL = /^(mdd|sdd)-boilerplate$/;

class InputError extends Error {}

function isWithin(base, p) {
  const rel = path.relative(base, p);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function listDir(p, kind) {
  let st;
  try { st = fs.statSync(p); } catch { return null; }
  if (!st.isDirectory()) throw new InputError(`${relOf(p)} existe mas não é pasta (${kind} do kit, ENOTDIR)`);
  return fs.readdirSync(p);
}

// Raiz do kit = ancestral mais próximo com <cliente>/skills; devolve nomes de skills, prompts e agentes instalados.
// stop: a subida não passa desse diretório (modo com argumentos: alvo ou repositório; modo padrão: a matriz).
function kitInventory(file, stop) {
  let dir = path.dirname(path.resolve(file));
  for (let i = 0; i < 6; i++, dir = path.dirname(dir)) {
    if (stop && !isWithin(stop, dir)) break;
    const names = new Set();
    let found = false;
    for (const c of ['.claude', '.cursor', '.github', '.codex', '.gemini']) {
      const sk = listDir(path.join(dir, c, 'skills'), 'skills');
      if (sk) { found = true; sk.forEach(n => names.add(n)); }
      const pr = listDir(path.join(dir, c, 'prompts'), 'prompts');
      if (pr) pr.forEach(n => names.add(n.replace(/\.prompt\.md$/, '')));
      const ag = listDir(path.join(dir, c, 'agents'), 'agents');
      if (ag) ag.forEach(n => names.add(n.replace(/(\.agent)?\.(md|toml)$/, '')));
    }
    if (found) return { dir, names };
    if (stop && path.resolve(dir) === path.resolve(stop)) break;
  }
  return null;
}

function processFileExists(inv, file, name) {
  const lang = path.resolve(file).split(path.sep);
  const idx = lang.lastIndexOf('templates');
  const cands = [path.join(inv.dir, 'memory', 'process', name), path.join(inv.dir, 'sdd', 'process', name)];
  if (idx > 0) {
    const langRoot = lang.slice(0, idx).join(path.sep);
    for (const bp of ['mdd-boilerplate/memory', 'sdd-boilerplate/sdd']) cands.push(path.join(langRoot, bp, 'process', name));
  }
  return cands.some(c => fs.existsSync(c));
}

function checkRule(file, stop = root, matrix = root) {
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const problems = [];
  problems.warnings = [];
  const base = path.basename(file);
  const isJson = /\.json$/i.test(base);
  const lines = isJson ? [] : text.split('\n');
  const abs = path.resolve(file);
  // Só templates/ da própria matriz rebaixa o vocabulário a aviso.
  const inKit = isWithin(path.join(matrix, 'templates'), abs);
  unitsOf(base, text, isJson).forEach(([at, line]) => {
    const legacy = legacyProblem(line);
    if (legacy) problems.push(`${at} ${legacy}`);
    const vocab = vocabProblem(line);
    if (vocab) (inKit ? problems.warnings : problems).push(`${at} ${vocab}`);
    if (line.includes('project:update-all') && !UPDATE_ALL_EXCEPTION.test(line) && (UPDATE_ALL_ROUTINE.test(line) || UPDATE_ALL_ROUTINE_STRICT.test(line))) {
      problems.push(`${at} recomenda project:update-all como rotina (padrão é project:deploy <id>)`);
    }
    if (CSS_EVERY.test(line) && /css:rebuild/.test(line) && CSS_MUST.test(line) && !CSS_NOT_MUST.test(line)) {
      problems.push(`${at} exige css:rebuild manual após todo deploy (manager/project update-all já o executam; project:deploy compila no empacotamento)`);
    }
  });
  if (/^0[13]-/.test(base)) {
    for (const need of ['project:deploy', 'DEC-136']) {
      if (!text.includes(need)) problems.push(`${base} não menciona ${need}`);
    }
  }
  const inv = isJson ? null : kitInventory(file, stop);
  if (inv) {
    lines.forEach((line, i) => {
      for (const m of line.matchAll(/`([^`\s]+)`/g)) {
        const tok = m[1];
        const name = tok.replace(/^\//, '');
        if (SKILL_REF.test(tok) && !NOT_SKILL.test(name) && !inv.names.has(name)) {
          problems.push(`${base}:${i + 1} referencia \`${tok}\`, que o kit não instala (skills/prompts/agentes em ${path.basename(inv.dir)})`);
        }
        const pf = tok.match(/^memory\/process\/([A-Za-z0-9_.-]+\.md)$/);
        if (pf && !processFileExists(inv, file, pf[1])) {
          problems.push(`${base}:${i + 1} referencia \`${tok}\`, que o boilerplate não traz`);
        }
      }
    });
  }
  const isKitRule = /^sdd\.mdc?$/.test(base) && /(^|[\\/])templates[\\/]/.test(file);
  if (isKitRule) {
    for (const need of ['project:deploy', 'DEC-136']) {
      if (!text.includes(need)) problems.push(`${base} (kit) não menciona ${need}`);
    }
  }
  // .cursorrules só é obrigado a citar memory/ na raiz da matriz: em projetos o conteúdo dele é livre.
  const matrixCursor = base === '.cursorrules' && path.dirname(abs) === path.resolve(matrix);
  if ((matrixCursor || /^(01-.*|sdd\.mdc?|AGENTS\.md|CLAUDE\.md|copilot-instructions\.md)$/.test(base)) && !text.includes('memory/')) problems.push(`${base} não menciona memory/`);
  return problems;
}

const RULE_FILE = /^(0[1-3]-.*\.md|sdd\.mdc?)$/;

function collect(target) {
  const st = fs.statSync(target);
  if (st.isFile()) return [target];
  return fs.readdirSync(target).filter(n => RULE_FILE.test(n)).map(n => path.join(target, n));
}

function relOf(f) { return path.relative(root, f).split(path.sep).join('/'); }

function printResult(label, f, problems) {
  if (problems.length) {
    console.log(`FAIL ${label} ${relOf(f)}`);
    problems.forEach(p => console.log(`     - ${p}`));
  } else {
    console.log(`PASS ${label} ${relOf(f)}`);
  }
  (problems.warnings || []).forEach(w => console.log(`     AVISO ${w}`));
  return (problems.warnings || []).length;
}

function report(label, files, matrix) {
  let bad = 0, warnings = 0;
  for (const f of files) {
    const problems = checkRule(f, matrix, matrix);
    bad += problems.length;
    warnings += printResult(label, f, problems);
  }
  return { bad, warnings };
}

// REQ-113 frente A: alvos como raiz de projeto, pasta de regras ou arquivo.
// Nas pastas de regras, todo .md/.mdc (inclusive em subpastas) é examinado. As regras por linha valem para
// qualquer arquivo; as exigências de conteúdo (memory/, project:deploy, DEC-136) ficam restritas aos nomes de sempre,
// mais CLAUDE.md (mesmo tratamento de AGENTS.md e copilot-instructions.md).
const ANY_RULE = /\.(md|mdc)$/i;
// Entradas aceitas como arquivo avulso, além de .md/.mdc.
const ENTRY_FILE = /^(\.cursorrules|settings(\.local)?\.json|hooks\.json)$/i;
// Entradas que o modo padrão exige na matriz (a regra 01 do Gemini também vem de .gemini/rules).
const MATRIX_ENTRIES = ['CLAUDE.md', '.cursorrules', '.claude/settings.json'];
const MATRIX_REQUIRED = [...MATRIX_ENTRIES, '.gemini/rules/01-sdd-governance.md'];
const SKIP_DIRS = new Set(['node_modules', 'vendor', '.git']);
const MAX_DEPTH = 8;
const ROOT_SOURCES = [
  ['dir', '.gemini/rules', ANY_RULE],
  ['dir', '.claude/rules', ANY_RULE],
  ['dir', '.cursor/rules', ANY_RULE],
  ['dir', '.codex/rules', ANY_RULE],
  ['dir', '.github/instructions', /\.instructions\.md$/i],
  ['file', '.github/copilot-instructions.md'],
  ['file', 'AGENTS.md'],
  ['file', 'CLAUDE.md'],
  ['file', '.cursorrules'],
  ['file', '.claude/settings.json'],
];
// Kit instalado (marcadores) sem o arquivo principal de instruções = divergência específica, não "alvo vazio".
const KIT_EXPECTED = [
  { kit: 'Claude', markers: ['.claude/skills', '.claude/rules'], expect: 'CLAUDE.md' },
  { kit: 'Copilot', markers: ['.github/skills', '.github/instructions', '.github/prompts'], expect: '.github/copilot-instructions.md' },
];

function lexists(p) { try { fs.lstatSync(p); return true; } catch { return false; } }

// true = dentro do alvo; false = fora; null = link quebrado/inacessível.
function realInside(baseReal, p) {
  let real;
  try { real = fs.realpathSync(p); } catch { return null; }
  return isWithin(baseReal, real);
}

// Fora do alvo ou link quebrado = fonte ignorada, registrada como erro de entrada (nunca permite saída 0).
function guardInside(baseReal, p, ignored) {
  const inside = realInside(baseReal, p);
  if (inside === true) return true;
  ignored.push(`fonte ignorada ${relOf(p)}: ${inside === null ? 'link quebrado ou inacessível' : 'link/junction para fora do alvo'}`);
  return false;
}

function walkRuleFiles(dir, baseReal, ignored, pattern, out = [], depth = 0, seen = new Set()) {
  let real;
  try { real = fs.realpathSync(dir); } catch (e) { throw new InputError(`pasta ilegível ${relOf(dir)} (${e.code || e.message})`); }
  if (seen.has(real)) return out;
  seen.add(real);
  let entries;
  try { entries = fs.readdirSync(dir).sort(); } catch (e) { throw new InputError(`pasta ilegível ${relOf(dir)} (${e.code || e.message})`); }
  for (const n of entries) {
    const p = path.join(dir, n);
    let st;
    try { st = fs.statSync(p); } catch { guardInside(baseReal, p, ignored); continue; }
    if (st.isDirectory()) {
      if (SKIP_DIRS.has(n)) continue;
      if (!guardInside(baseReal, p, ignored)) continue;
      if (depth >= MAX_DEPTH) { ignored.push(`fonte ignorada ${relOf(p)}: profundidade acima de ${MAX_DEPTH}`); continue; }
      walkRuleFiles(p, baseReal, ignored, pattern, out, depth + 1, seen);
    } else if (pattern.test(n) && guardInside(baseReal, p, ignored)) {
      out.push(p);
    }
  }
  return out;
}

// Limite da subida do inventário em pasta/arquivo explícitos: repositório que contém o alvo (.git) ou o próprio alvo.
function repoBoundary(dir) {
  for (let d = dir; ; d = path.dirname(d)) {
    if (lexists(path.join(d, '.git'))) return d;
    if (path.dirname(d) === d) return dir;
  }
}

function resolveTarget(arg) {
  const abs = path.resolve(arg);
  let st;
  try { st = fs.statSync(abs); } catch (e) {
    throw new InputError(e.code === 'ENOENT' ? 'inexistente' : `inacessível (${e.code || e.message})`);
  }
  const baseReal = fs.realpathSync(abs);
  const ignored = [];
  const none = { missing: [], sources: [] };
  if (st.isFile()) {
    if (!ANY_RULE.test(abs) && !ENTRY_FILE.test(path.basename(abs))) {
      throw new InputError('arquivo não suportado (use .md, .mdc, .cursorrules, settings.json ou hooks.json)');
    }
    return { kind: 'arquivo', files: [abs], ignored, stop: repoBoundary(path.dirname(abs)), ...none };
  }
  if (!st.isDirectory()) throw new InputError('não é arquivo nem pasta');
  const present = ROOT_SOURCES.filter(([, rel]) => lexists(path.join(abs, rel)));
  const kits = KIT_EXPECTED.map(k => ({ ...k, found: k.markers.filter(m => lexists(path.join(abs, m))) })).filter(k => k.found.length);
  if (!present.length && !kits.length) {
    return { kind: 'pasta', files: walkRuleFiles(abs, baseReal, ignored, ANY_RULE), ignored, stop: repoBoundary(abs), ...none };
  }
  const files = [];
  const sources = [];
  const warnings = [];
  for (const [type, rel, pattern] of present) {
    const p = path.join(abs, rel);
    if (!guardInside(baseReal, p, ignored)) { sources.push(`${rel}=ignorada`); continue; }
    if (type === 'dir') {
      if (!fs.statSync(p).isDirectory()) throw new InputError(`${rel} existe mas não é pasta`);
      const found = walkRuleFiles(p, baseReal, ignored, pattern);
      if (!found.length) warnings.push(`pasta de regras ${rel} existe mas não tem arquivo examinável`);
      sources.push(`${rel}=${found.length}`);
      files.push(...found);
    } else {
      sources.push(`${rel}=1`);
      files.push(p);
    }
  }
  const missing = kits.filter(k => !lexists(path.join(abs, k.expect)))
    .map(k => `arquivo esperado ausente: ${k.expect} (kit ${k.kit} detectado por ${k.found.join(', ')})`);
  return { kind: 'raiz de projeto', files, ignored, sources, missing, warnings, stop: abs };
}

// Examina um alvo resolvido; devolve { bad, missing, errors } sem decidir a saída.
function examineTarget(label, arg, t) {
  t.ignored.forEach(n => console.log(`ERRO alvo ${arg}: ${n}`));
  (t.warnings || []).forEach(n => console.log(`AVISO alvo ${arg}: ${n}`));
  let examined = 0, bad = 0, findings = 0, unreadable = 0, empty = 0, warned = 0;
  for (const f of t.files) {
    let text;
    try { text = fs.readFileSync(f, 'utf8'); } catch (e) {
      console.log(`ERRO alvo ${relOf(f)}: ilegível (${e.code || e.message})`);
      unreadable++;
      continue;
    }
    if (!text.trim()) {
      console.log(`ERRO alvo ${relOf(f)}: arquivo vazio (0 bytes ou só espaços)`);
      empty++;
      continue;
    }
    let problems;
    try { problems = checkRule(f, t.stop, t.matrix); } catch (e) {
      console.log(`ERRO alvo ${relOf(f)}: ${e instanceof InputError ? e.message : `ilegível (${e.code || e.message})`}`);
      unreadable++;
      continue;
    }
    examined++;
    if (problems.length) { bad++; findings += problems.length; }
    warned += printResult(label, f, problems);
  }
  t.missing.forEach(m => console.log(`AUSENTE alvo ${arg}: ${m}`));
  const src = t.sources.length ? ` · fontes: ${t.sources.join(', ')}` : '';
  console.log(`TOTAL alvo ${arg} [${t.kind}]: ${examined} examinado(s), ${bad} divergente(s), ${findings} achado(s), ${unreadable} ilegível(is), ${empty} vazio(s), ${t.ignored.length} ignorado(s), ${t.missing.length} esperado(s) ausente(s)${src}`);
  let errors = (unreadable ? 1 : 0) + (empty ? 1 : 0) + (t.ignored.length ? 1 : 0);
  if (!errors && examined === 0 && !t.missing.length) {
    console.log(`ERRO alvo ${arg}: nenhum arquivo de regra examinado (alvo vazio; fontes conhecidas: ${ROOT_SOURCES.map(([, r]) => r).join(', ')}; em pasta, todo .md/.mdc)`);
    errors++;
  }
  return { bad, missing: t.missing.length, errors, warnings: warned };
}

function checkTargets(targetArgs) {
  let divergentFiles = 0, missingFiles = 0, inputErrors = 0;
  for (const arg of targetArgs) {
    let t;
    try { t = resolveTarget(arg); } catch (e) {
      if (!(e instanceof InputError)) throw e;
      console.log(`ERRO alvo ${arg}: ${e.message}`);
      inputErrors++;
      continue;
    }
    const r = examineTarget('alvo', arg, t);
    divergentFiles += r.bad;
    missingFiles += r.missing;
    inputErrors += r.errors;
  }
  const code = inputErrors ? 2 : (divergentFiles || missingFiles) ? 1 : 0;
  console.log(`RESULTADO: ${targetArgs.length} alvo(s), ${divergentFiles} arquivo(s) divergente(s), ${missingFiles} esperado(s) ausente(s), ${inputErrors} erro(s) de entrada/leitura → saída ${code}`);
  return code;
}

function selfTest() {
  // Auto-teste: a fixture legada TEM de ser detectada; a de projeto legado compatível TEM de passar.
  let selfOk = true;
  const legacy = [...collect(path.join(fixtures, 'legacy')), path.join(fixtures, 'legacy', 'copilot-instructions.md'), ...collect(path.join(fixtures, 'legacy-kit', '.claude', 'rules'))].filter((f, i, a) => a.indexOf(f) === i);
  const legacyProblems = legacy.map(f => checkRule(f).length);
  legacy.forEach((f, i) => {
    const ok = legacyProblems[i] > 0;
    selfOk = selfOk && ok;
    console.log(`${ok ? 'OK  ' : 'ERRO'} auto-teste: fixture legada ${path.basename(f)} ${ok ? 'detectada como divergente (' + legacyProblems[i] + ' achados)' : 'NÃO foi detectada'}`);
  });
  for (const f of collect(path.join(fixtures, 'legacy-project-ok'))) {
    const n = checkRule(f).length;
    const ok = n === 0;
    selfOk = selfOk && ok;
    console.log(`${ok ? 'OK  ' : 'ERRO'} auto-teste: projeto legado compatível ${path.basename(f)} ${ok ? 'aceito' : 'rejeitado indevidamente'}`);
  }

  // Auto-teste REQ-113: modos com argumento (raiz, pasta, arquivo), alvo vazio/ilegível/inexistente e misto.
  const { spawnSync } = require('node:child_process');
  const os = require('node:os');
  const fx = n => path.join(fixtures, n);
  const run = argv => {
    const r = spawnSync(process.execPath, [__filename, ...argv], { encoding: 'utf8' });
    const out = (r.stdout || '') + (r.stderr || '');
    const totals = [...out.matchAll(/^TOTAL alvo .*?: (\d+) examinado/gm)].map(m => Number(m[1]));
    return { code: r.status, out, totals };
  };
  const expectCase = (name, argv, code, check) => {
    const r = run(argv);
    const extra = check ? check(r) : true;
    const noStack = !/^\s+at .+\(.+:\d+:\d+\)$/m.test(r.out);
    const ok = r.code === code && extra === true && noStack;
    selfOk = selfOk && ok;
    const why = r.code !== code ? `saída ${r.code}, esperada ${code}` : !noStack ? 'stack trace na saída' : extra;
    console.log(`${ok ? 'OK  ' : 'ERRO'} auto-teste: ${name}${ok ? ` (saída ${code})` : ` — ${why}`}`);
  };
  const totalIs = n => r => r.totals.length === 1 && r.totals[0] === n ? true : `totais ${JSON.stringify(r.totals)}, esperado [${n}]`;
  const has = re => r => re.test(r.out) ? true : `saída sem ${re}`;
  const hasNot = re => r => !re.test(r.out) ? true : `saída contém ${re}`;
  const all = (...checks) => r => checks.map(c => c(r)).find(x => x !== true) || true;
  const missing = fx('nao-existe-' + process.pid);

  expectCase('pasta legado compatível', [fx('legacy-project-ok')], 0, totalIs(2));
  expectCase('arquivo individual legado compatível', [path.join(fx('legacy-project-ok'), 'sdd.md')], 0, totalIs(1));
  expectCase('pasta com regras antigas', [fx('legacy')], 1, r => r.totals[0] > 0 || 'nenhum arquivo examinado');
  expectCase('arquivo individual divergente', [path.join(fx('legacy'), 'copilot-instructions.md')], 1, totalIs(1));
  expectCase('raiz de projeto conforme (sem vendor/docs)', [fx('project-root-ok')], 0,
    r => totalIs(5)(r) === true && !/vendor|docs/.test(r.out.split('\n').filter(l => /^(PASS|FAIL)/.test(l)).join('\n')) ? true : `contagem/escopo errado: ${JSON.stringify(r.totals)}`);
  expectCase('raiz de projeto com regra antiga (kit legado)', [fx('legacy-kit')], 1, has(/\[raiz de projeto\]: [1-9]/));
  expectCase('raiz sem regras examináveis (alvo vazio)', [fx('empty-root')], 2, has(/alvo vazio/));
  expectCase('pasta sem regras (alvo vazio)', [path.join(fx('empty-root'), '.gemini', 'rules')], 2, has(/alvo vazio/));
  expectCase('alvo inexistente', [missing], 2, has(/inexistente/));
  expectCase('misto: válido + inexistente', [fx('legacy-project-ok'), missing], 2, totalIs(2));
  expectCase('misto: válido + vazio', [fx('project-root-ok'), fx('empty-root')], 2);
  expectCase('misto: divergente + inexistente (erro prevalece)', [fx('legacy'), missing], 2, has(/^FAIL /m));
  expectCase('raiz com regra divergente em subpasta de .claude/rules', [fx('nested-rules-root')], 1,
    all(has(/^FAIL alvo .*\.claude\/rules\/sub\/nivel2\/01-antiga\.md$/m), has(/^PASS alvo .*\.claude\/rules\/sub\/por-path\.md$/m), totalIs(3)));
  expectCase('pasta com subpasta divergente', [path.join(fx('nested-rules-root'), '.claude', 'rules')], 1, totalIs(2));
  expectCase('agentes instalados e mdd-boilerplate não são skill', [fx('agents-root-ok')], 0, totalIs(1));

  // REQ-125: cada entrada da matriz com o texto antigo (reprovado) e o corrigido (aceito).
  for (const rel of MATRIX_REQUIRED) {
    const name = rel.startsWith('.gemini') ? '.gemini 01' : rel;
    expectCase(`REQ-125 texto antigo reprovado: ${name}`, [path.join(fx('req125'), 'antes', rel)], 1, totalIs(1));
    expectCase(`REQ-125 texto corrigido aceito: ${name}`, [path.join(fx('req125'), 'depois', rel)], 0, totalIs(1));
  }
  expectCase('REQ-125 raiz antiga: os 4 arquivos ocultos ou de entrada divergem', [path.join(fx('req125'), 'antes')], 1,
    all(totalIs(4), has(/: 4 examinado\(s\), 4 divergente\(s\)/), has(/settings\.json \(hooks\.SessionStart\[0\]\.hooks\[0\]\.command\) chama/)));
  expectCase('REQ-125 raiz corrigida aceita', [path.join(fx('req125'), 'depois')], 0, totalIs(4));
  const okSdd = '# Projeto\n\n- `memory/`.\n- Edite sdd numerados.\n';
  // O modo padrão sobre uma raiz temporária: ausência, divergência, erro de leitura e avisos.
  const matrixCase = (name, change, code, pattern) => {
    const os = require('node:os');
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'check-agent-matrix-'));
    const log = console.log;
    const out = [];
    let got;
    try {
      fs.cpSync(path.join(fx('req125'), 'depois'), base, { recursive: true });
      change(base);
      console.log = line => out.push(String(line));
      got = checkMatrix(base);
    } finally {
      console.log = log;
      fs.rmSync(base, { recursive: true, force: true });
    }
    const ok = got === code && pattern.test(out.join('\n'));
    selfOk = selfOk && ok;
    console.log(`${ok ? 'OK  ' : 'ERRO'} auto-teste: REQ-125 modo padrão, ${name} (saída ${got}, esperada ${code})`);
  };
  const put = (rel, body) => base => {
    fs.mkdirSync(path.dirname(path.join(base, rel)), { recursive: true });
    fs.writeFileSync(path.join(base, rel), body);
  };
  const hook = t => JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ command: t }] }] } });
  matrixCase('matriz íntegra', () => {}, 0, /conformes\.\nAvisos .*: 0$/);
  for (const rel of MATRIX_REQUIRED) {
    matrixCase(`ausente ${rel}`, base => fs.rmSync(path.join(base, rel)), 1, /arquivo esperado ausente/);
  }
  matrixCase('política de boilerplate regredida', put('templates/pt-br/mdd-boilerplate/memory/02-policy.md',
    '# MDD\n\n`memory/`; `sdd/` permanece apenas como fallback de projetos legados.\n'), 1, /FAIL boilerplate-pt-br/);
  matrixCase('entrada regredida', put('.claude/settings.json', hook('Trate sdd/README.md como normativo.')), 1, /FAIL matriz .*settings\.json/);
  matrixCase('JSON inválido', put('.claude/settings.json', '{"a":1,}'), 2, /Verificação incompleta/);
  matrixCase('BOM não esconde o conteúdo', put('.claude/settings.json', '\uFEFF' + hook('Trate sdd/README.md como normativo.')), 1, /FAIL matriz .*settings\.json/);
  matrixCase('nome de chave em JSON', put('.claude/settings.json', '{"Leia sdd/SPEC.md antes": true}'), 1, /nome da chave/);
  matrixCase('.cursorrules sem memory/', put('.cursorrules', 'Use tabs.\n'), 1, /\.cursorrules não menciona memory\//);
  matrixCase('vocabulário em kit da matriz é aviso', put('templates/en/templates/private-project-claude-kit/CLAUDE.md', okSdd), 0,
    /AVISO CLAUDE\.md[\s\S]*Avisos .*: 1$/);
  matrixCase('avisos somados de raiz de kit e de pasta de regras', base => {
    put('templates/en/templates/private-project-claude-kit/CLAUDE.md', okSdd)(base);
    put('templates/en/templates/spec-driven-project-gemini-kit/.gemini/rules/01-sdd-governance.md',
      '# Regras\n\n- `memory/`, project:deploy, DEC-136.\n- Edite sdd numerados.\n')(base);
  }, 0, /Avisos .*: 2$/);

  const phrases = JSON.parse(fs.readFileSync(path.join(fx('req125'), 'frases.json'), 'utf8'));
  for (const [kind, expected] of [['ruins', true], ['legitimas', false]]) {
    const wrong = phrases[kind].filter(line => Boolean(legacyProblem(line) || vocabProblem(line)) !== expected);
    const ok = phrases[kind].length > 0 && wrong.length === 0;
    selfOk = selfOk && ok;
    console.log(`${ok ? 'OK  ' : 'ERRO'} auto-teste: REQ-125 frases ${kind} (${phrases[kind].length - wrong.length}/${phrases[kind].length})`);
    wrong.forEach(line => console.log(`     - classificada errado: ${line}`));
  }

  // REQ-129: casos recuperados da onda r2, casos novos e textos dos kits antes e depois.
  const cases = JSON.parse(fs.readFileSync(path.join(fx('req129'), 'casos.json'), 'utf8'));
  for (const set of ['recuperados', 'novos']) {
    for (const [kind, expected] of [['ruins', true], ['legitimas', false]].filter(([k]) => cases[set][k])) {
      const list = cases[set][kind];
      const wrong = list.filter(item => item.split('\n').some(line => Boolean(legacyProblem(line) || vocabProblem(line))) !== expected);
      const ok = list.length > 0 && wrong.length === 0;
      selfOk = selfOk && ok;
      console.log(`${ok ? 'OK  ' : 'ERRO'} auto-teste: REQ-129 ${set} ${kind} (${list.length - wrong.length}/${list.length})`);
      wrong.forEach(line => console.log(`     - classificada errado: ${line}`));
    }
  }
  // Falsos positivos conhecidos: frases legítimas que o verificador reprova. Documenta o comportamento atual, não o correto.
  const known = cases.falsosPositivosConhecidos;
  const accepted = known.filter(item => !item.split('\n').some(line => legacyProblem(line)));
  selfOk = selfOk && known.length > 0 && accepted.length === 0;
  console.log(`${accepted.length ? 'ERRO' : 'OK  '} auto-teste: REQ-129 falsos positivos conhecidos ainda reprovados (${known.length - accepted.length}/${known.length})`);
  accepted.forEach(item => console.log(`     - passou a ser aceita; rever a fixture: ${item}`));
  for (const l of ['en', 'pt-br']) {
    const policy = [l, 'mdd-boilerplate', 'memory', '02-policy.md'];
    const kit = [l, 'templates', 'spec-driven-project-claude-kit'];
    expectCase(`REQ-129 política ${l} antiga reprovada`, [path.join(fx('req129'), 'antes', ...policy)], 1, has(/02-policy\.md:4 cita sdd\//));
    expectCase(`REQ-129 política ${l} atual aceita`, [path.join(root, 'templates', ...policy)], 0, totalIs(1));
    for (const rel of [['CLAUDE.md'], ['.claude', 'rules', 'sdd.md']]) {
      expectCase(`REQ-129 kit ${l} ${rel.at(-1)} antigo reprovado`, [path.join(fx('req129'), 'antes', ...kit, ...rel)], 1, has(/chama os artefatos normativos/));
      expectCase(`REQ-129 kit ${l} ${rel.at(-1)} atual sem achado`, [path.join(root, 'templates', ...kit, ...rel)], 0, hasNot(/chama os artefatos|cita sdd/));
    }
  }

  // Fixtures dos kits privados (frente B, private-kits/README.md): raiz instalada de cada kit.
  const pk = n => path.join(fx('private-kits'), n);
  const failsFile = (...names) => r => names.every(n => new RegExp(`^FAIL alvo .*/${n.replace(/[.]/g, '\\.')}$`, 'm').test(r.out)) ? true : `esperado FAIL em ${names.join(', ')}`;
  const absent = re => r => re.test(r.out) && !/alvo vazio/.test(r.out) ? true : `sem mensagem específica de ausência ${re}`;
  if (!fs.existsSync(fx('private-kits'))) {
    selfOk = false;
    console.log('ERRO auto-teste: fixtures private-kits/ ausentes');
  } else {
    expectCase('kit privado Claude conforme (claude-ok)', [pk('claude-ok')], 0, totalIs(2));
    expectCase('kit privado Copilot conforme EN (copilot-ok-en)', [pk('copilot-ok-en')], 0, totalIs(2));
    expectCase('kit privado Claude legado permitido', [pk('claude-legacy-project-ok')], 0, totalIs(2));
    expectCase('kit privado Claude com regra antiga', [pk('claude-legacy-rule')], 1, r => {
      const f = failsFile('CLAUDE.md', 'project-sdd.md')(r);
      if (f !== true) return f;
      return [/CLAUDE\.md:3 cita sdd\//, /CLAUDE\.md:4 cita sdd\//, /CLAUDE\.md:5 referencia `\/start-sdd-slice`/, /CLAUDE\.md:6 recomenda project:update-all/,
        /CLAUDE\.md:7 exige css:rebuild/, /project-sdd\.md:8 cita sdd\//].find(re => !re.test(r.out)) || true;
    });
    expectCase('kit privado Copilot com regra antiga', [pk('copilot-legacy-rule')], 1,
      r => [/copilot-instructions\.md:3 cita sdd\//, /copilot-instructions\.md:4 cita sdd\//, /copilot-instructions\.md:5 referencia `\/start-sdd-slice`/,
        /copilot-instructions\.md não menciona memory\//].find(re => !re.test(r.out)) || true);
    expectCase('kit privado Claude sem CLAUDE.md (ausente)', [pk('claude-missing-file')], 1, absent(/^AUSENTE .*: arquivo esperado ausente: CLAUDE\.md/m));
    expectCase('kit privado Copilot sem copilot-instructions.md (ausente)', [pk('copilot-missing-file')], 1,
      absent(/^AUSENTE .*: arquivo esperado ausente: \.github\/copilot-instructions\.md/m));
    expectCase('misto: kit conforme + kit sem arquivo esperado', [pk('claude-ok'), pk('copilot-missing-file')], 1);
  }

  // Casos que exigem estrutura efêmera (dependências, links, arquivo vazio/ilegível, inventário): pasta temporária.
  let tmp;
  const links = [];
  const okRule = fs.readFileSync(path.join(fx('legacy-project-ok'), '01-sdd-governance.md'));
  const badRule = fs.readFileSync(path.join(fx('legacy'), '01-sdd-governance.md'));
  const okClaude = '# Projeto\n\n- Fonte normativa: `memory/README.md`.\n';
  const write = (base, files) => {
    for (const [rel, body] of files) {
      fs.mkdirSync(path.dirname(path.join(base, rel)), { recursive: true });
      fs.writeFileSync(path.join(base, rel), body);
    }
    return base;
  };
  const junction = (target, at, name) => {
    try { fs.symlinkSync(target, at, 'junction'); links.push(at); return true; } catch (e) {
      console.log(`SKIP auto-teste: ${name} — não foi possível criar o link (${e.code || e.message})`);
      return false;
    }
  };
  try {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-agent-rules-'));
    const deps = write(path.join(tmp, 'deps'), [['.gemini/rules/01-ok.md', okRule], ['node_modules/pkg/.gemini/rules/01-ruim.md', badRule],
      ['vendor/pkg/.claude/rules/01-ruim.md', badRule], ['.git/.claude/rules/01-ruim.md', badRule]]);
    expectCase('raiz não varre node_modules/vendor/.git', [deps], 0, totalIs(1));
    const depsNested = write(path.join(tmp, 'deps-nested'), [['CLAUDE.md', okClaude], ['.claude/rules/node_modules/x/01-ruim.md', badRule],
      ['.claude/rules/vendor/01-ruim.md', badRule], ['.claude/rules/ok/sdd.md', fs.readFileSync(path.join(fx('legacy-project-ok'), 'sdd.md'))]]);
    expectCase('subpastas de regras sem node_modules/vendor', [depsNested], 0, totalIs(2));

    const unreadable = path.join(tmp, 'unreadable');
    fs.mkdirSync(path.join(unreadable, 'AGENTS.md'), { recursive: true });
    expectCase('raiz com fonte ilegível (AGENTS.md é pasta)', [unreadable], 2, has(/ilegível \(/));
    expectCase('misto: válido + ilegível', [fx('legacy-project-ok'), unreadable], 2);

    const emptyFile = write(path.join(tmp, 'empty-file'), [['02-vazio.md', ''], ['03-espacos.md', '  \n\t\n']]);
    expectCase('pasta com arquivos vazios', [emptyFile], 2, has(/arquivo vazio/));
    expectCase('arquivo individual vazio', [path.join(emptyFile, '02-vazio.md')], 2, has(/arquivo vazio/));
    write(tmp, [['a3.json', '{"a":1}']]);
    expectCase('arquivo individual não .md/.mdc', [path.join(tmp, 'a3.json')], 2, has(/arquivo não suportado/));
    const upper = write(path.join(tmp, 'upper'), [['CLAUDE.md', okClaude], ['.claude/rules/bad.MD', 'Trate sdd/README.md como normativo.\n']]);
    expectCase('extensão .MD maiúscula é examinada', [upper], 1, has(/bad\.MD:1 cita sdd\//));

    const heur = write(path.join(tmp, 'heur'), [['01-x.md', 'memory/ project:deploy DEC-136\nRode `./c2f project:update-all <id>` ao terminar cada lote.\nSempre execute c2f css:rebuild depois de cada deploy (obrigatório).\n'],
      ['02-ok.md', 'Não é obrigatório rodar css:rebuild após cada deploy.\n`./c2f project:update-all <id>` já executa o css:rebuild.\n`./c2f project:update-all <id>` é proibido na rotina.\n'],
      ['regra-fn.md', 'Sempre use project:update-all; ele já executa o css:rebuild.\nAlways run project:update-all <id> after edits; it already rebuilds CSS.\n']]);
    expectCase('heurísticas ampliadas (update-all ao terminar, css:rebuild a cada deploy)', [heur], 1,
      all(has(/01-x\.md:2 recomenda project:update-all/), has(/01-x\.md:3 exige css:rebuild/), has(/^PASS alvo .*02-ok\.md$/m),
        has(/regra-fn\.md:1 recomenda project:update-all/), has(/regra-fn\.md:2 recomenda project:update-all/)));
    const emptySrc = write(path.join(tmp, 'empty-src'), [['CLAUDE.md', okClaude], ['.gemini/rules/notas.txt', 'x\n']]);
    expectCase('pasta de regras vazia ao lado de fonte válida: AVISO, saída inalterada', [emptySrc], 0,
      has(/^AVISO alvo .*pasta de regras \.gemini\/rules existe mas não tem arquivo examinável/m));

    const linked = path.join(tmp, 'linked');
    fs.mkdirSync(path.join(linked, '.gemini'), { recursive: true });
    if (junction(fx('legacy'), path.join(linked, '.gemini', 'rules'), 'link/junction para fora do alvo')) {
      expectCase('raiz não segue link/junction para fora do alvo', [linked], 2, has(/fora do alvo/));
    }
    const a8 = write(path.join(tmp, 'a8'), [['CLAUDE.md', okClaude]]);
    fs.mkdirSync(path.join(a8, '.claude'), { recursive: true });
    if (junction(fx('legacy'), path.join(a8, '.claude', 'rules'), 'fonte externa com outra fonte válida')) {
      expectCase('fonte conhecida externa + CLAUDE.md válido não dá 0', [a8], 2, all(has(/\.claude\/rules=ignorada/), has(/fonte ignorada/)));
    }
    const inner = write(path.join(tmp, 'inner'), [['CLAUDE.md', okClaude], ['.claude/rules/01-ok.md', okRule]]);
    fs.mkdirSync(path.join(inner, '.claude', 'rules', 'sub'), { recursive: true });
    if (junction(fx('legacy'), path.join(inner, '.claude', 'rules', 'sub', 'externo'), 'subpasta com link externo')) {
      expectCase('subpasta de regras com link externo', [inner], 2, has(/fonte ignorada .*externo/));
    }

    // REQ-125: JSON aninhado, JSON inválido, alvos opcionais e ausentes.
    const nested = write(path.join(tmp, 'json-nested'), [['.claude/settings.json',
      JSON.stringify({ a: [{ b: { c: 'ok\nTrate sdd/README.md como normativo.' } }] })]]);
    expectCase('REQ-125 string aninhada em JSON é examinada, com o caminho da chave', [nested], 1,
      has(/settings\.json \(a\[0\]\.b\.c\) (autoriza|cita)/));
    const broken = write(path.join(tmp, 'json-broken'), [['CLAUDE.md', okClaude], ['.claude/settings.json', '{"a": "b",}\n']]);
    expectCase('REQ-125 JSON inválido é erro de leitura', [broken], 2, has(/JSON inválido/));
    const brokenFile = write(path.join(tmp, 'json-broken-file'), [['settings.json', 'x\n']]);
    expectCase('REQ-125 arquivo JSON inválido avulso', [path.join(brokenFile, 'settings.json')], 2, has(/JSON inválido/));
    expectCase('REQ-125 projeto sem .cursorrules nem settings.json não reprova',
      [write(path.join(tmp, 'no-optional'), [['CLAUDE.md', okClaude]])], 0, totalIs(1));
    expectCase('REQ-125 .cursorrules de projeto sem citar memory/ não reprova',
      [write(path.join(tmp, 'own-cursor'), [['.cursorrules', 'Use tabs.\n']])], 0, totalIs(1));
    expectCase('REQ-125 .cursorrules avulso inexistente', [path.join(tmp, 'nao', '.cursorrules')], 2, has(/inexistente/));
    expectCase('REQ-125 pasta templates/ fora da matriz não rebaixa o vocabulário',
      [write(path.join(tmp, 'templates', 'kit'), [['CLAUDE.md', okClaude + '- Edite sdd numerados.\n']])], 1,
      has(/CLAUDE\.md:4 chama/));

    // Inventário limitado ao alvo: skills de um ancestral fora do alvo não contam.
    write(path.join(tmp, 'climb'), [['.claude/skills/outra/SKILL.md', 'x\n']]);
    const climbRoot = write(path.join(tmp, 'climb', 'projeto'), [['CLAUDE.md', okClaude + '- Use `sdd-workflow`.\n']]);
    expectCase('inventário não sobe acima da raiz do alvo', [climbRoot], 0, hasNot(/skills\/prompts\/agentes em climb/));
    const stillDetects = write(path.join(tmp, 'detect'), [['.claude/skills/mdd-workflow/SKILL.md', 'x\n'],
      ['CLAUDE.md', okClaude + '- Use `sdd-workflow` e `sdd-memory-gardening`; gabarito `mdd-boilerplate`.\n']]);
    expectCase('detecção de skill não instalada preservada', [stillDetects], 1,
      all(has(/referencia `sdd-workflow`/), has(/referencia `sdd-memory-gardening`/), hasNot(/referencia `mdd-boilerplate`/)));
    const notDir = write(path.join(tmp, 'notdir'), [['CLAUDE.md', okClaude], ['.claude/skills', 'arquivo, não pasta\n']]);
    expectCase('.claude/skills como arquivo (ENOTDIR com causa)', [notDir], 2, has(/\.claude\/skills existe mas não é pasta/));
  } catch (e) {
    selfOk = false;
    console.log(`ERRO auto-teste: preparação da pasta temporária falhou (${e.code || e.message})`);
  } finally {
    if (tmp) {
      // Desfaz os links antes de apagar a pasta temporária, para nunca alcançar as fixtures pelo atalho.
      for (const link of links) {
        if (lexists(link)) { try { fs.unlinkSync(link); } catch { try { fs.rmdirSync(link); } catch { /* verificado abaixo */ } } }
      }
      const left = links.filter(lexists);
      if (left.length) console.log(`AVISO auto-teste: link temporário não removido; pasta preservada em ${tmp}`);
      else fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
  return selfOk;
}

function defaultMode() {
  if (!selfTest()) { console.log('Auto-teste falhou.'); return 1; }
  return checkMatrix(root);
}

// Verificação do modo padrão sobre uma raiz de matriz; devolve o código de saída.
function checkMatrix(base) {
  const kitDir = (l, kit) => path.join(base, 'templates', l, 'templates', kit);
  const targets = [
    ['matriz', path.join(base, '.gemini', 'rules')],
    ['matriz', path.join(base, '.claude', 'rules')],
    ...['en', 'pt-br'].map(l => ['kit-' + l, path.join(kitDir(l, 'spec-driven-project-gemini-kit'), '.gemini', 'rules')]),
    ...['en', 'pt-br'].flatMap(l => [
      ['kit-' + l, path.join(kitDir(l, 'spec-driven-project-cursor-kit'), '.cursor', 'rules')],
      ['kit-' + l, path.join(kitDir(l, 'spec-driven-project-copilot-kit'), '.github', 'copilot-instructions.md')],
      ['kit-' + l, path.join(kitDir(l, 'spec-driven-project-codex-kit'), 'AGENTS.md')],
    ]),
    // REQ-129: a política do boilerplate vai para todo projeto novo e não mora em pasta de regras.
    ...['en', 'pt-br'].map(l => ['boilerplate-' + l, path.join(base, 'templates', l, 'mdd-boilerplate', 'memory', '02-policy.md')]),
  ].filter(([, d]) => fs.existsSync(d));
  let total = 0, warnings = 0;
  for (const [label, d] of targets) {
    const r = report(label, collect(d), base);
    total += r.bad; warnings += r.warnings;
  }
  // REQ-125: entradas da matriz que não moram em pasta de regras.
  const entries = examineTarget('matriz', 'entradas da matriz', {
    kind: 'matriz', stop: base, matrix: base, ignored: [], sources: [],
    files: MATRIX_ENTRIES.map(r => path.join(base, r)).filter(lexists),
    missing: MATRIX_REQUIRED.filter(r => !lexists(path.join(base, r))).map(r => `arquivo esperado ausente: ${r}`),
  });
  // REQ-113 M-5: raízes dos kits Claude spec-driven e private-project (substitui a antiga entrada .claude/rules do
  // kit Claude spec-driven, agora coberta pela raiz junto com CLAUDE.md).
  let rootBad = entries.bad, rootMissing = entries.missing, rootErrors = entries.errors;
  for (const l of ['en', 'pt-br']) {
    for (const kit of ['spec-driven-project-claude-kit', 'private-project-claude-kit', 'private-project-copilot-kit']) {
      const d = kitDir(l, kit);
      if (!fs.existsSync(d)) continue;
      let t;
      try { t = { ...resolveTarget(d), matrix: base }; } catch (e) {
        if (!(e instanceof InputError)) throw e;
        console.log(`ERRO kit-${l} ${relOf(d)}: ${e.message}`);
        rootErrors++;
        continue;
      }
      const r = examineTarget('kit-' + l, relOf(d), t);
      rootBad += r.bad; rootMissing += r.missing; rootErrors += r.errors; warnings += r.warnings;
    }
  }
  const divergences = total + rootBad + rootMissing;
  if (rootErrors) console.log(`Erros de entrada/leitura nas entradas da matriz e raízes dos kits: ${rootErrors}`);
  console.log(divergences ? `Divergências: ${divergences}` : rootErrors ? 'Verificação incompleta: há erros de entrada/leitura.' : 'Todas as regras verificadas estão conformes.');
  console.log(`Avisos (kits em templates/, não reprovam): ${warnings}`);
  return rootErrors ? 2 : divergences ? 1 : 0;
}

const args = process.argv.slice(2);
try {
  process.exit(args.length ? checkTargets(args) : defaultMode());
} catch (e) {
  console.log(`ERRO interno: ${e instanceof InputError ? e.message : `${e.code ? e.code + ' ' : ''}${e.message}`}`);
  process.exit(2);
}
