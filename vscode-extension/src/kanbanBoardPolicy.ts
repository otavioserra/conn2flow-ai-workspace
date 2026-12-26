/**
 * Política do Quadro Kanban MDD sobre o contrato `mdd-board/v1` (REQ-166 / BATCH-168).
 *
 * Módulo puro e sem nenhum import, para o conn2flow-home reaproveitá-lo como está.
 * Somente leitura: a coluna, o status e os alertas vêm prontos do `mdd board` e nunca
 * são recalculados aqui. Nada neste módulo promove, homologa ou grava.
 */
export const BOARD_SCHEMA = 'mdd-board/v1';

export const KANBAN_COLUMNS = ['DISCOVERY', 'READY', 'APPROVED', 'IN_PROGRESS', 'REVIEW_HOMOLOGATION', 'DONE'] as const;
export type KanbanColumnId = typeof KANBAN_COLUMNS[number];
/** Cards com `column: null` no contrato. Ficam em faixa própria, nunca encaixados numa coluna. */
export const PENDING_COLUMN = 'PENDING';
export type KanbanBucketId = KanbanColumnId | typeof PENDING_COLUMN;

export const GOVERNANCE_ALERTS = [
  'agent_homologation_rejected',
  'homologation_negated_in_text',
  'ambiguous_homologation_attribution',
  'review_status_without_decision'
] as const;

export type KanbanLocale = 'pt-BR' | 'en';
export type KanbanCardKind = 'backlog' | 'request' | 'batch';

export interface KanbanAlert {
  code: string;
  detail?: string;
  governance: boolean;
}

export interface KanbanProject {
  id: string;
  name: string;
  branch?: string;
  commit?: string;
  alerts: KanbanAlert[];
}

export interface KanbanCard {
  /** Chave estável do contrato: `<projeto>:<ID>`. */
  cardId: string;
  projectId: string;
  kind: KanbanCardKind;
  /** `id` do contrato (`artifact_id`): BATCH-168, REQ-166, ARCH-HOME-022. */
  artifactId: string;
  title: string;
  summary: string;
  /** `null` = pendência. Uma coluna desconhecida também cai aqui, sem ser adivinhada. */
  column: KanbanColumnId | null;
  /** Status original do documento, sem normalização. */
  rawStatus: string;
  reason: string;
  alerts: KanbanAlert[];
  /** Caminho POSIX relativo a `memory/`, ainda não validado contra o disco. */
  sourcePath: string;
  archived: boolean;
  /** Requisição do card: a própria, num card de requisição, ou a vinculada ao lote. */
  requestId?: string;
  requestPath?: string;
  /** Status original da requisição. */
  requestStatus?: string;
  /** Coluna da requisição no contrato; `null` = não reconhecida. Ausente = lote sem requisição encontrada. */
  requestColumn?: KanbanColumnId | 'TERMINAL' | null;
  /** Lotes do card: o próprio, num card de lote, ou os vinculados à requisição. */
  batchIds: string[];
}

/** Documento ou pasta que o `mdd` não leu (`failure`) ou leu com perda (`warning`). */
export interface KanbanReadWarning {
  projectId: string;
  severity: 'failure' | 'warning';
  code: string;
  path: string;
  detail: string;
}

export interface KanbanBoard {
  schema: string;
  generatedAt: string;
  projects: KanbanProject[];
  cards: KanbanCard[];
  /** `partial` = falta conteúdo no quadro. Ausente = cliente antigo: desconhecido, não completo. */
  readStatus?: 'complete' | 'partial';
  readWarnings: KanbanReadWarning[];
  /** Itens de `cards` sem os campos mínimos. São contados para a perda não ficar invisível. */
  discardedCards: number;
  /** Campos do envelope que esta versão não conhece, repassados sem interpretação. */
  extras: Record<string, unknown>;
}

export type KanbanParseResult =
  | { ok: true; board: KanbanBoard }
  | { ok: false; reason: 'incompatible-schema' | 'invalid-shape' };

export interface KanbanFilter {
  /** Vazio ou ausente = todos. */
  projects?: readonly string[];
  /** Vazio ou ausente = todas, inclusive as pendências. */
  columns?: readonly KanbanBucketId[];
  /** Termos separados por espaço; todos precisam aparecer. Ignora caixa e acentos. */
  text?: string;
  onlyWithAlerts?: boolean;
  /** Restringe aos quatro alertas de `GOVERNANCE_ALERTS`. */
  onlyGovernanceAlerts?: boolean;
}

export interface KanbanColumnView {
  id: KanbanColumnId;
  /** Quantidade depois dos filtros. */
  count: number;
  /** Quantidade antes dos filtros. */
  total: number;
  cards: KanbanCard[];
}

export interface KanbanBoardView {
  /** Sempre as seis colunas, na ordem canônica, mesmo vazias. */
  columns: KanbanColumnView[];
  pending: { count: number; total: number; cards: KanbanCard[] };
  projects: KanbanProject[];
  count: number;
  total: number;
  /** Estado da leitura, igual ao de `KanbanBoard`: o painel precisa mostrar o que falta no quadro. */
  readStatus?: 'complete' | 'partial';
  readWarnings: KanbanReadWarning[];
  discardedCards: number;
}

// ── Leitura tolerante do contrato ──────────────────────────────────────────

const KNOWN_FIELDS = new Set([
  'schema', 'generated_at', 'read_only', 'columns', 'projects', 'cards', 'excluded', 'orphans', 'totals', 'read_status', 'warnings'
]);
const KINDS: readonly string[] = ['backlog', 'request', 'batch'];

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): string => typeof value === 'string' ? value : '';
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];

function parseAlerts(value: unknown): KanbanAlert[] {
  return list(value).filter(isObject).filter(alert => text(alert.code)).map(alert => ({
    code: text(alert.code),
    ...(text(alert.detail) ? { detail: text(alert.detail) } : {}),
    governance: (GOVERNANCE_ALERTS as readonly string[]).includes(text(alert.code))
  }));
}

function parseColumn(value: unknown): KanbanColumnId | null {
  return (KANBAN_COLUMNS as readonly unknown[]).includes(value) ? value as KanbanColumnId : null;
}

function parseCard(value: unknown): KanbanCard | undefined {
  if (!isObject(value)) return undefined;
  const cardId = text(value.card_id);
  const projectId = text(value.project_id);
  const artifactId = text(value.id);
  const kind = text(value.kind);
  if (!cardId || !projectId || !artifactId || !KINDS.includes(kind)) return undefined;

  const source = isObject(value.source) ? value.source : {};
  const links = isObject(value.links) ? value.links : {};
  const request = isObject(links.request) ? links.request : {};
  const requestSource = isObject(request.source) ? request.source : {};
  const own = kind === 'request';
  const requestId = own ? artifactId : text(request.id);
  const requestRef = own ? value : request;
  const requestPath = own ? text(source.path) : text(requestSource.path);
  return {
    cardId,
    projectId,
    kind: kind as KanbanCardKind,
    artifactId,
    title: text(value.title),
    summary: text(value.summary),
    column: parseColumn(value.column),
    rawStatus: text(value.raw_status),
    reason: text(value.reason),
    alerts: parseAlerts(value.alerts),
    sourcePath: text(source.path),
    archived: source.archived === true,
    ...(requestId ? { requestId } : {}),
    ...(requestPath ? { requestPath } : {}),
    ...(requestId ? {
      requestStatus: text(requestRef.raw_status),
      requestColumn: requestRef.column === 'TERMINAL' ? 'TERMINAL' as const : parseColumn(requestRef.column)
    } : {}),
    batchIds: kind === 'batch' ? [artifactId] : list(links.batches).filter((id): id is string => typeof id === 'string' && !!id)
  };
}

function parseProject(value: unknown): KanbanProject | undefined {
  if (!isObject(value) || !text(value.id)) return undefined;
  const revision = isObject(value.revision) ? value.revision : {};
  return {
    id: text(value.id),
    name: text(value.name) || text(value.id),
    ...(text(revision.branch) ? { branch: text(revision.branch) } : {}),
    ...(text(revision.commit) ? { commit: text(revision.commit) } : {}),
    alerts: parseAlerts(value.alerts)
  };
}

function parseReadWarning(value: Json): KanbanReadWarning {
  return {
    projectId: text(value.project_id),
    // Severidade nova é tratada como falha, para não esconder uma perda.
    severity: value.severity === 'warning' ? 'warning' : 'failure',
    code: text(value.code),
    path: text(value.path),
    detail: text(value.detail)
  };
}

/** Lê a saída já decodificada de `mdd board --json`. Campos extras de `v1` são aceitos. */
export function parseBoard(raw: unknown): KanbanParseResult {
  if (!isObject(raw)) return { ok: false, reason: 'invalid-shape' };
  if (raw.schema !== BOARD_SCHEMA) return { ok: false, reason: 'incompatible-schema' };
  if (!Array.isArray(raw.cards) || !Array.isArray(raw.projects)) return { ok: false, reason: 'invalid-shape' };
  const cards = raw.cards.map(parseCard).filter((card): card is KanbanCard => !!card);
  return {
    ok: true,
    board: {
      schema: BOARD_SCHEMA,
      generatedAt: text(raw.generated_at),
      projects: raw.projects.map(parseProject).filter((project): project is KanbanProject => !!project),
      cards,
      ...(raw.read_status === 'complete' || raw.read_status === 'partial' ? { readStatus: raw.read_status } : {}),
      readWarnings: list(raw.warnings).filter(isObject).map(parseReadWarning),
      discardedCards: raw.cards.length - cards.length,
      extras: Object.fromEntries(Object.entries(raw).filter(([key]) => !KNOWN_FIELDS.has(key)))
    }
  };
}

// ── Ordenação, filtros e projeção ──────────────────────────────────────────

/** Compara por unidade de código: `localeCompare` varia com o ICU de cada máquina. */
const compareText = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

function splitId(id: string): { prefix: string; number: number; suffix: string } {
  const match = /^(.*?)-(\d+)([A-Z]?)$/i.exec(id);
  return match ? { prefix: match[1], number: Number(match[2]), suffix: match[3] } : { prefix: id, number: -1, suffix: '' };
}

/** Projeto, prefixo do ID e número decrescente (o mais recente primeiro). */
export function compareCards(a: KanbanCard, b: KanbanCard): number {
  const left = splitId(a.artifactId);
  const right = splitId(b.artifactId);
  return compareText(a.projectId, b.projectId) || compareText(left.prefix, right.prefix) ||
    right.number - left.number || compareText(right.suffix, left.suffix) || compareText(a.cardId, b.cardId);
}

/** Autocontida: a Webview do quadro recebe o texto desta função para filtrar igual ao host. */
export const foldSearchText = (value: string): string => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Texto pesquisável do card. Os IDs vinculados entram para que "REQ-166" encontre o card do BATCH-168. */
export function cardSearchText(card: KanbanCard): string {
  return foldSearchText([card.artifactId, card.requestId, ...card.batchIds, card.title, card.summary].filter(Boolean).join('\n'));
}

export function matchesFilter(card: KanbanCard, filter: KanbanFilter = {}): boolean {
  if (filter.projects?.length && !filter.projects.includes(card.projectId)) return false;
  if (filter.columns?.length && !filter.columns.includes(card.column ?? PENDING_COLUMN)) return false;
  if (filter.onlyWithAlerts && !card.alerts.length) return false;
  if (filter.onlyGovernanceAlerts && !card.alerts.some(alert => alert.governance)) return false;
  const terms = foldSearchText(filter.text || '').split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const haystack = cardSearchText(card);
  return terms.every(term => haystack.includes(term));
}

export function filterCards(cards: readonly KanbanCard[], filter: KanbanFilter = {}): KanbanCard[] {
  return cards.filter(card => matchesFilter(card, filter));
}

/** Projeta o quadro nas seis colunas. A mesma entrada dá sempre a mesma saída, e a entrada não é alterada. */
export function projectBoard(board: KanbanBoard, filter: KanbanFilter = {}): KanbanBoardView {
  const bucket = (column: KanbanColumnId | null) => {
    const all = board.cards.filter(card => card.column === column);
    const cards = filterCards(all, filter).sort(compareCards);
    return { count: cards.length, total: all.length, cards };
  };
  const columns = KANBAN_COLUMNS.map(id => ({ id, ...bucket(id) }));
  const pending = bucket(null);
  return {
    columns,
    pending,
    projects: board.projects,
    count: columns.reduce((sum, column) => sum + column.count, pending.count),
    total: board.cards.length,
    ...(board.readStatus ? { readStatus: board.readStatus } : {}),
    readWarnings: board.readWarnings,
    discardedCards: board.discardedCards
  };
}

// ── Caminho do artefato (parte léxica) ─────────────────────────────────────

/**
 * Aceita só o que o contrato promete: `.md` em caminho relativo a `memory/`, sem voltar
 * pastas. A regra é a mesma em todo sistema: `\` conta como separador, `:` é recusado
 * (unidade e fluxo alternativo) e nenhum segmento termina em ponto ou espaço, que o
 * Windows descarta ao abrir. O host ainda precisa conferir o caminho real no disco.
 */
export function isSafeArtifactPath(value: unknown): value is string {
  if (typeof value !== 'string' || !/\.md$/i.test(value) || /[\u0000-\u001f\u007f:]/.test(value)) return false;
  return value.split(/[\\/]/).every(segment => segment !== '' && !/[. ]$/.test(segment));
}

// ── Prompt copiável 1-clique (REQ-081 / REQ-102) ───────────────────────────

export type KanbanPromptSkill = 'c2f-persona-architect' | 'c2f-persona-executor' | 'c2f-persona-reviewer';

/** Dados que o contrato `board-v1` não traz; o host os lê da requisição. */
export interface KanbanPromptMetadata {
  branch?: string;
  topology?: string;
  autonomy?: string;
}

export interface KanbanPromptContext extends KanbanPromptMetadata {
  repository: string;
  /** Raiz absoluta do repositório (a pasta que contém `memory/`). */
  root: string;
}

const METADATA_PATTERNS: Record<keyof KanbanPromptMetadata, RegExp> = {
  branch: /^(?!-)[\w./-]{1,120}$/,
  topology: /^(?:solo|dupla|triade)$/,
  autonomy: /^(?:supervisionado|autonomo_monitorado|autonomo_headless)$/
};

/** Lê `branch`, `topology` e `autonomy` do frontmatter. Valor fora do vocabulário é ignorado. */
export function parsePromptMetadata(markdown: string): KanbanPromptMetadata {
  const frontmatter = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(markdown)?.[1] ?? '';
  const result: KanbanPromptMetadata = {};
  for (const key of ['branch', 'topology', 'autonomy'] as const) {
    const line = new RegExp(`^${key}:[ \\t]*(.*)$`, 'm').exec(frontmatter)?.[1] ?? '';
    const value = line.replace(/\s+#.*$/, '').trim().replace(/^(["'])(.*)\1$/, '$2');
    if (METADATA_PATTERNS[key].test(value)) result[key] = value;
  }
  return result;
}

type Stage = 'intake' | 'approval' | 'unapproved' | 'unlinked' | 'execute' | 'resume' | 'review' | 'done' | 'pending';

/** Colunas em que a requisição já passou pela aprovação humana. */
const APPROVED_REQUEST: readonly unknown[] = ['APPROVED', 'IN_PROGRESS', 'REVIEW_HOMOLOGATION', 'DONE'];

function resolveStage(card: KanbanCard): Stage {
  if (card.column === null) return 'pending';
  // Item de backlog nunca é executado diretamente, em nenhuma coluna.
  if (card.kind === 'backlog') return 'intake';
  // O status do lote não autoriza execução: sem requisição aprovada, o caso volta ao Arquiteto.
  const execution = card.column === 'APPROVED' || card.column === 'IN_PROGRESS';
  if (execution && card.kind === 'batch' && !APPROVED_REQUEST.includes(card.requestColumn)) return card.requestId ? 'unapproved' : 'unlinked';
  switch (card.column) {
    case 'APPROVED': return 'execute';
    case 'IN_PROGRESS': return 'resume';
    case 'REVIEW_HOMOLOGATION': return 'review';
    case 'DONE': return 'done';
    default: return 'approval';
  }
}

const STAGE_SKILL: Record<Stage, KanbanPromptSkill> = {
  intake: 'c2f-persona-architect',
  approval: 'c2f-persona-architect',
  unapproved: 'c2f-persona-architect',
  unlinked: 'c2f-persona-architect',
  execute: 'c2f-persona-executor',
  resume: 'c2f-persona-executor',
  review: 'c2f-persona-reviewer',
  done: 'c2f-persona-architect',
  pending: 'c2f-persona-architect'
};

/** Estágios sem escopo aprovado a cumprir: o prompt manda partir do documento, não executá-lo. */
const START_FROM: readonly Stage[] = ['intake', 'unapproved', 'unlinked', 'done', 'pending'];

export function resolvePromptSkill(card: KanbanCard): KanbanPromptSkill {
  return STAGE_SKILL[resolveStage(card)];
}

const PROMPT_TEXT = {
  'pt-BR': {
    activate: (skill: string, repo: string, root: string, branch: string) => `Ative ${skill} em ${repo}, raiz ${root}, branch ${branch}.`,
    unknownBranch: 'a confirmar com git branch --show-current',
    read: (files: string, ids: string) => `Leia ${files} (${ids}).`,
    and: ' e ',
    modes: (topology: string, autonomy: string) => `Topologia ${topology} | Autonomia ${autonomy}`,
    undeclared: 'conforme a requisição',
    subject: (title: string, status: string) => `Objetivo: "${title}" (status registrado: "${status}").`,
    requestState: (id: string, status: string) => `A requisição ${id} está com o status "${status}".`,
    noRequest: 'Nenhuma requisição vinculada a este lote foi encontrada.',
    alerts: (codes: string) => `Confira os alertas do quadro: ${codes}.`,
    stage: {
      intake: 'Avalie o item e proponha a requisição. Não implemente a partir do backlog: a promoção exige aprovação humana explícita.',
      approval: 'Prepare a requisição para aprovação. Não inicie a execução antes da aprovação humana explícita.',
      unapproved: 'Apure a divergência entre o lote e a requisição. Não execute o lote: a execução exige aprovação humana explícita da requisição.',
      unlinked: 'Localize ou proponha a requisição do lote. Não execute o lote: a execução exige aprovação humana explícita da requisição.',
      execute: 'Execute o menor slice aprovado e registre as evidências no lote. A homologação é exclusivamente humana.',
      resume: 'Retome a execução do ponto registrado no lote e resolva as pendências. A homologação é exclusivamente humana.',
      review: 'Faça a revisão independente e registre o parecer. Não registre homologação: ela é exclusivamente humana.',
      done: 'Consulte as evidências do trabalho já homologado e indique próximos passos. Não reabra sem pedido humano.',
      pending: 'O quadro não reconheceu o status deste item. Apure o estado real e proponha a correção, sem presumir aprovação ou homologação.'
    },
    start: (target: string) => `Comece agora. Renderize a Live Todo List e siga o escopo e os critérios de aceite de ${target}.`,
    startFrom: (target: string) => `Comece agora. Renderize a Live Todo List e parta de ${target}.`
  },
  en: {
    activate: (skill: string, repo: string, root: string, branch: string) => `Activate ${skill} in ${repo}, root ${root}, branch ${branch}.`,
    unknownBranch: 'to be confirmed with git branch --show-current',
    read: (files: string, ids: string) => `Read ${files} (${ids}).`,
    and: ' and ',
    modes: (topology: string, autonomy: string) => `Topology ${topology} | Autonomy ${autonomy}`,
    undeclared: 'as stated in the request',
    subject: (title: string, status: string) => `Goal: "${title}" (recorded status: "${status}").`,
    requestState: (id: string, status: string) => `Request ${id} has the status "${status}".`,
    noRequest: 'No request linked to this batch was found.',
    alerts: (codes: string) => `Check the board alerts: ${codes}.`,
    stage: {
      intake: 'Assess the item and propose the request. Do not implement from the backlog: promotion requires explicit human approval.',
      approval: 'Prepare the request for approval. Do not start execution before explicit human approval.',
      unapproved: 'Establish why the batch and the request diverge. Do not execute the batch: execution requires explicit human approval of the request.',
      unlinked: 'Locate or propose the request for this batch. Do not execute the batch: execution requires explicit human approval of the request.',
      execute: 'Implement the smallest approved slice and record the evidence in the batch. Homologation is exclusively human.',
      resume: 'Resume execution from the point recorded in the batch and resolve what is pending. Homologation is exclusively human.',
      review: 'Carry out the independent review and record your findings. Do not record homologation: it is exclusively human.',
      done: 'Consult the evidence of the homologated work and suggest next steps. Do not reopen it without a human request.',
      pending: 'The board did not recognize the status of this item. Establish its real state and propose the fix, without assuming approval or homologation.'
    },
    start: (target: string) => `Start now. Render the Live Todo List and follow the scope and acceptance criteria in ${target}.`,
    startFrom: (target: string) => `Start now. Render the Live Todo List and work from ${target}.`
  }
};

/** Texto do documento numa linha só, sem crase nem aspas que fechem a citação no prompt. */
const inline = (value: string): string =>
  value.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/[`"]/g, "'").replace(/ {2,}/g, ' ').trim();

/**
 * Conteúdo da caixinha enxuta da REQ-102, conforme o estágio do card: skill, repositório,
 * raiz, CURRENT.md, requisição, REQ/BATCH, branch, topologia, autonomia e o objetivo curto.
 * Só monta texto: o que o card não informa sai como "a confirmar", nunca inventado.
 */
export function buildCardPrompt(card: KanbanCard, context: KanbanPromptContext, locale: KanbanLocale = 'pt-BR'): string {
  const copy = PROMPT_TEXT[locale] ?? PROMPT_TEXT['pt-BR'];
  const stage = resolveStage(card);
  const document = [card.requestPath, card.sourcePath].find(isSafeArtifactPath);
  const files = ['memory/human-requests/CURRENT.md', ...(document ? [`memory/${document}`] : [])];
  const ids = [...new Set([card.requestId, ...(card.kind === 'backlog' ? [card.artifactId] : []), ...card.batchIds].filter(Boolean))];
  const known = (key: keyof KanbanPromptMetadata, fallback: string) => {
    const value = context[key];
    return value && METADATA_PATTERNS[key].test(value) ? value : fallback;
  };
  const target = document ? document.split(/[\\/]/).pop()! : 'CURRENT.md';
  const codes = [...new Set(card.alerts.map(alert => alert.code))].filter(code => code !== 'external_link_not_followed');

  const requestNote = stage === 'unapproved' ? `${copy.requestState(inline(card.requestId || ''), inline(card.requestStatus || '') || '-')} `
    : stage === 'unlinked' ? `${copy.noRequest} ` : '';

  return [
    copy.activate(STAGE_SKILL[stage], inline(context.repository), inline(context.root), known('branch', copy.unknownBranch)),
    copy.read(files.join(copy.and), ids.map(id => inline(id!)).join(' / ')),
    copy.modes(known('topology', copy.undeclared), known('autonomy', copy.undeclared)),
    copy.subject(inline(card.title) || inline(card.artifactId), inline(card.rawStatus) || '-'),
    requestNote + copy.stage[stage] + (codes.length ? ` ${copy.alerts(codes.map(inline).join(', '))}` : ''),
    (START_FROM.includes(stage) ? copy.startFrom : copy.start)(target)
  ].join('\n');
}

// ── Erros de leitura ───────────────────────────────────────────────────────

export type KanbanErrorCode =
  | 'untrusted-workspace'
  | 'invalid-root'
  | 'mdd-missing'
  | 'mdd-outdated'
  | 'timeout'
  | 'command-failed'
  | 'invalid-json'
  | 'incompatible-contract';

const ERROR_TEXT: Record<KanbanLocale, Record<KanbanErrorCode, string>> = {
  'pt-BR': {
    'untrusted-workspace': 'Confie neste workspace para consultar o quadro.',
    'invalid-root': 'O projeto ativo não tem uma pasta memory/ acessível. Selecione outro escopo MDD.',
    'mdd-missing': 'O comando mdd não foi encontrado. Instale o mdd-client ou informe o caminho em conn2flow.mddExecutable.',
    'mdd-outdated': 'O mdd instalado não tem o comando board. Atualize o mdd-client.',
    timeout: 'A leitura do quadro demorou demais e foi interrompida. Tente atualizar de novo.',
    'command-failed': 'O mdd não conseguiu ler o quadro.',
    'invalid-json': 'O mdd respondeu com um conteúdo que não é JSON válido.',
    'incompatible-contract': 'A resposta do mdd não segue o contrato mdd-board/v1. Atualize a extensão ou o mdd-client.'
  },
  en: {
    'untrusted-workspace': 'Trust this workspace to load the board.',
    'invalid-root': 'The active project has no accessible memory/ folder. Select another MDD scope.',
    'mdd-missing': 'The mdd command was not found. Install mdd-client or set its path in conn2flow.mddExecutable.',
    'mdd-outdated': 'The installed mdd has no board command. Update mdd-client.',
    timeout: 'Loading the board took too long and was stopped. Try refreshing again.',
    'command-failed': 'mdd could not read the board.',
    'invalid-json': 'mdd replied with content that is not valid JSON.',
    'incompatible-contract': 'The mdd reply does not follow the mdd-board/v1 contract. Update the extension or mdd-client.'
  }
};

export function describeBoardError(code: KanbanErrorCode, locale: KanbanLocale = 'pt-BR'): string {
  return (ERROR_TEXT[locale] ?? ERROR_TEXT['pt-BR'])[code];
}
