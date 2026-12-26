import { randomBytes } from 'crypto';
import * as vscode from 'vscode';
import {
  cardSearchText,
  foldSearchText,
  KanbanAlert,
  KanbanBucketId,
  KanbanCard,
  PENDING_COLUMN,
  projectBoard
} from '../kanbanBoardPolicy';
import { en, TranslationKey } from '../localizationCatalog';
import { KanbanBoardManager, KanbanSnapshot } from './kanbanBoardManager';
import { LocalizationManager } from './localizationManager';

export const KANBAN_COMMAND = 'conn2flow.mdd.openKanbanBoard';

// ── Mensagens da Webview para o host ───────────────────────────────────────

/** Lista fechada: a tela pede uma ação e, no máximo, diz de qual card. Nunca envia caminho nem texto. */
export type KanbanBoardMessage =
  | { type: 'refresh' }
  | { type: 'open'; cardId: string }
  | { type: 'copyPrompt'; cardId: string };

/** `undefined` para tudo que não for exatamente uma das mensagens acima, com um card da leitura atual. */
export function parseBoardMessage(raw: unknown, isKnownCard: (cardId: string) => boolean): KanbanBoardMessage | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined;
  const message = raw as Record<string, unknown>;
  const keys = Object.keys(message).sort().join();
  if (message.type === 'refresh') return keys === 'type' ? { type: 'refresh' } : undefined;
  if (message.type !== 'open' && message.type !== 'copyPrompt') return undefined;
  if (keys !== 'cardId,type' || typeof message.cardId !== 'string' || !isKnownCard(message.cardId)) return undefined;
  return { type: message.type, cardId: message.cardId };
}

// ── HTML ───────────────────────────────────────────────────────────────────

export type KanbanTranslate = (key: TranslationKey, values?: Readonly<Record<string, string | number | boolean>>) => string;

export interface KanbanBoardViewState {
  /** Última leitura bem-sucedida, mesmo que a mais recente tenha falhado. */
  snapshot?: KanbanSnapshot;
  error?: { message: string; detail?: string };
  /** Há uma leitura em andamento. */
  loading?: boolean;
}

export interface KanbanRenderOptions {
  nonce: string;
  language: string;
  t: KanbanTranslate;
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };

/** Vale para texto e para atributo entre aspas. Todo valor vindo do quadro passa por aqui. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"'`]/g, character => ESCAPES[character]);
}

/** Filtro da Webview. Autocontido, porque segue como texto no script; o teste confere a paridade com `matchesFilter`. */
export function isCardVisible(
  card: { project: string; search: string; alerts: string },
  filter: { project: string; terms: string[]; alerts: string }
): boolean {
  if (filter.project && card.project !== filter.project) return false;
  if (filter.alerts === 'governance' && card.alerts !== 'governance') return false;
  if (filter.alerts === 'any' && card.alerts === 'none') return false;
  return filter.terms.every(term => card.search.includes(term));
}

/** Constante: nenhum dado do quadro entra no script. Os textos chegam por atributos já escapados. */
export const BOARD_SCRIPT = `
(() => {
  const vscode = acquireVsCodeApi();
  const foldSearchText = ${foldSearchText.toString()};
  const isCardVisible = ${isCardVisible.toString()};
  const byId = id => document.getElementById(id);
  const cards = [...document.querySelectorAll('.card')];
  const counters = [...document.querySelectorAll('.count')];
  const empties = [...document.querySelectorAll('.empty')];
  const project = byId('filter-project');
  const text = byId('filter-text');
  const alerts = byId('filter-alerts');
  const refresh = byId('refresh');
  const live = byId('live');
  const scrollers = [...document.querySelectorAll('[data-scroll]')];
  const saved = vscode.getState() || {};
  const scroll = { ...saved.scroll };
  const saveState = () => vscode.setState({ project: project.value, text: text.value, alerts: alerts.value, scroll });

  const applyFilter = () => {
    const filter = { project: project.value, terms: foldSearchText(text.value).split(/\\s+/).filter(Boolean), alerts: alerts.value };
    const visible = {};
    let total = 0;
    for (const card of cards) {
      card.hidden = !isCardVisible(card.dataset, filter);
      if (card.hidden) continue;
      visible[card.dataset.bucket] = (visible[card.dataset.bucket] || 0) + 1;
      total += 1;
    }
    for (const counter of counters) {
      const count = counter.dataset.bucket ? visible[counter.dataset.bucket] || 0 : total;
      counter.textContent = String(count) === counter.dataset.total ? counter.dataset.total : count + ' / ' + counter.dataset.total;
    }
    for (const empty of empties) empty.hidden = Boolean(visible[empty.dataset.bucket]);
    saveState();
  };

  if (project && text && alerts) {
    for (const [control, value] of [[project, saved.project], [alerts, saved.alerts]]) {
      if ([...control.options].some(option => option.value === value)) control.value = value;
    }
    if (typeof saved.text === 'string') text.value = saved.text;
    project.addEventListener('change', applyFilter);
    alerts.addEventListener('change', applyFilter);
    text.addEventListener('input', applyFilter);
    applyFilter();
    // Cada leitura refaz a página: a posição das listas volta do estado, como os filtros.
    for (const list of scrollers) [list.scrollLeft, list.scrollTop] = scroll[list.dataset.scroll] || [0, 0];
    let timer;
    for (const list of scrollers) {
      list.addEventListener('scroll', () => {
        scroll[list.dataset.scroll] = [list.scrollLeft, list.scrollTop];
        clearTimeout(timer);
        timer = setTimeout(saveState, 100);
      });
    }
  }

  const setBusy = () => {
    refresh.disabled = true;
    refresh.textContent = refresh.dataset.busy;
  };

  document.addEventListener('click', event => {
    if (event.target.closest('#refresh')) {
      setBusy();
      vscode.postMessage({ type: 'refresh' });
      return;
    }
    const card = event.target.closest('.card');
    if (!card || card.dataset.available !== 'true') return;
    const button = event.target.closest('button');
    if (button && button.dataset.action === 'copyPrompt') {
      vscode.postMessage({ type: 'copyPrompt', cardId: card.dataset.cardId });
      return;
    }
    // Selecionar um trecho do card com o mouse não abre o documento.
    if (!button && String(window.getSelection() || '')) return;
    vscode.postMessage({ type: 'open', cardId: card.dataset.cardId });
  });

  window.addEventListener('message', event => {
    const message = event.data || {};
    if (message.type === 'loading') setBusy();
    if (message.type !== 'copied') return;
    const card = cards.find(item => item.dataset.cardId === message.cardId);
    const button = card && card.querySelector('.copy');
    if (!button) return;
    button.textContent = button.dataset.done;
    button.setAttribute('aria-label', button.dataset.doneName);
    live.textContent = button.dataset.doneName;
    setTimeout(() => {
      button.textContent = button.dataset.label;
      button.setAttribute('aria-label', button.dataset.labelName);
      live.textContent = '';
    }, 2000);
  });
})();
`;

/** Só variáveis do tema do VS Code: claro, escuro e alto contraste saem do próprio editor. */
export const BOARD_STYLE = `
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  body { color: var(--vscode-foreground); background: var(--vscode-editor-background); font-family: var(--vscode-font-family); font-size: var(--vscode-font-size); display: flex; flex-direction: column; gap: 10px; height: 100vh; min-height: 480px; margin: 0; padding: 14px 16px; }
  h1 { font-size: 1.35em; margin: 0; }
  h2 { font-size: 1em; margin: 0; }
  ul { list-style: none; margin: 0; padding: 0; }
  header, .filters, .column-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
  .muted { color: var(--vscode-descriptionForeground); }
  .push { margin-left: auto; }
  .chip, .count { color: var(--vscode-badge-foreground); background: var(--vscode-badge-background); border-radius: 9px; padding: 1px 8px; font-size: .85em; }
  .filters label { display: flex; align-items: center; gap: 6px; }
  .filters .search { flex: 1 1 220px; }
  .filters .search input { flex: 1; min-width: 0; }
  input, select { color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, var(--vscode-widget-border, transparent)); padding: 4px 6px; font: inherit; max-width: 100%; }
  select { color: var(--vscode-dropdown-foreground); background: var(--vscode-dropdown-background); border-color: var(--vscode-dropdown-border, transparent); }
  button { font: inherit; cursor: pointer; border: 1px solid var(--vscode-button-border, transparent); padding: 4px 12px; color: var(--vscode-button-foreground); background: var(--vscode-button-background); }
  button:hover { background: var(--vscode-button-hoverBackground); }
  button:disabled { cursor: default; opacity: .6; }
  :focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 1px; }
  .notice { border-left: 3px solid var(--vscode-notificationsInfoIcon-foreground); background: var(--vscode-textBlockQuote-background); padding: 6px 10px; overflow-wrap: anywhere; }
  .notice.warning { border-left-color: var(--vscode-notificationsWarningIcon-foreground); }
  .notice.error { border-left-color: var(--vscode-notificationsErrorIcon-foreground); }
  .notices { display: flex; flex-direction: column; gap: 6px; flex: 0 1 auto; max-height: 30vh; overflow-y: auto; }
  .notices:empty { display: none; }
  .board { display: grid; grid-template-columns: repeat(6, minmax(220px, 1fr)); gap: 10px; flex: 1 1 0; min-height: 220px; overflow-x: auto; }
  .column { display: flex; flex-direction: column; gap: 8px; min-height: 0; padding: 8px; background: var(--vscode-sideBar-background); border: 1px solid var(--vscode-widget-border, var(--vscode-contrastBorder, transparent)); }
  .column-head { justify-content: space-between; flex-wrap: nowrap; }
  .cards { display: flex; flex-direction: column; gap: 8px; overflow-y: auto; min-height: 0; padding: 1px; }
  .pending { padding: 8px; border: 1px solid var(--vscode-notificationsWarningIcon-foreground); }
  .pending .cards { flex-direction: row; align-items: flex-start; overflow: auto; max-height: 26vh; margin-top: 8px; }
  .pending .card { flex: 0 0 260px; }
  .card { display: flex; flex-direction: column; gap: 5px; flex-shrink: 0; padding: 8px; cursor: pointer; overflow-wrap: anywhere; background: var(--vscode-editorWidget-background); border: 1px solid var(--vscode-widget-border, var(--vscode-contrastBorder, transparent)); }
  .card:hover { border-color: var(--vscode-focusBorder); }
  .card.unavailable { cursor: default; }
  .card .open { padding: 0; border: 0; text-align: left; font-weight: 600; color: var(--vscode-textLink-foreground); background: none; unicode-bidi: isolate; }
  .card .open:hover { text-decoration: underline; }
  .card .open:disabled { color: inherit; opacity: 1; text-decoration: none; }
  .card .meta { font-size: .9em; }
  .card .summary { font-size: .92em; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
  .card .copy { align-self: flex-start; margin-top: 2px; padding: 2px 10px; color: var(--vscode-button-secondaryForeground); background: var(--vscode-button-secondaryBackground); }
  .card .copy:hover { background: var(--vscode-button-secondaryHoverBackground); }
  .badges { display: flex; flex-wrap: wrap; gap: 4px; }
  .badge { font-size: .82em; padding: 1px 6px; color: var(--vscode-descriptionForeground); border: 1px solid var(--vscode-descriptionForeground); }
  .badge.governance { color: var(--vscode-foreground); background: var(--vscode-inputValidation-warningBackground); border-color: var(--vscode-inputValidation-warningBorder, var(--vscode-notificationsWarningIcon-foreground)); font-weight: 600; }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
`;

/** Texto do alerta; um código que esta versão não conhece aparece como veio. */
function alertLabel(code: string, t: KanbanTranslate): string {
  const key = `kanban.alert.${code}`;
  return Object.hasOwn(en, key) ? t(key as TranslationKey) : code;
}

function renderBadge(alert: KanbanAlert, t: KanbanTranslate): string {
  const title = alert.detail ? `${alert.code}: ${alert.detail}` : alert.code;
  return `<li class="badge${alert.governance ? ' governance' : ''}" title="${escapeHtml(title)}">${escapeHtml(alertLabel(alert.code, t))}</li>`;
}

function renderCard(card: KanbanCard, available: boolean, projectName: string | undefined, t: KanbanTranslate): string {
  const alerts = card.alerts.some(alert => alert.governance) ? 'governance' : card.alerts.length ? 'any' : 'none';
  const disabled = available ? '' : ' disabled';
  // Muitos títulos já começam pelo próprio ID. "BATCH-12" não vale como começo para o ID "BATCH-1".
  const hasId = card.title.startsWith(card.artifactId) && !/^[\p{L}\p{N}]/u.test(card.title.slice(card.artifactId.length));
  const title = hasId ? card.title : `${card.artifactId} · ${card.title || t('kanban.untitled')}`;
  // Nome acessível próprio: sem ele, todos os botões da tela seriam lidos igual.
  const copyName = escapeHtml(t('kanban.copyName', { id: card.cardId }));
  const meta = [t(`kanban.kind.${card.kind}`), projectName].filter((part): part is string => !!part).map(escapeHtml).join(' · ');
  return `<li class="card${available ? '' : ' unavailable'}" data-card-id="${escapeHtml(card.cardId)}" data-project="${escapeHtml(card.projectId)}" data-bucket="${card.column ?? PENDING_COLUMN}" data-alerts="${alerts}" data-available="${available}" data-search="${escapeHtml(cardSearchText(card))}">
  <button type="button" class="open" data-action="open" title="${escapeHtml(t('kanban.open'))}"${disabled}>${escapeHtml(title)}</button>
  <div class="meta muted">${meta}</div>
  <div class="meta">${escapeHtml(t('kanban.status', { status: card.rawStatus || t('kanban.noStatus') }))}</div>
  ${card.column === null && card.reason ? `<div class="meta">${escapeHtml(t('kanban.reason', { reason: card.reason }))}</div>` : ''}
  ${card.summary ? `<div class="summary" title="${escapeHtml(card.summary)}">${escapeHtml(card.summary)}</div>` : ''}
  ${card.alerts.length ? `<ul class="badges">${card.alerts.map(alert => renderBadge(alert, t)).join('')}</ul>` : ''}
  <button type="button" class="copy" data-action="copyPrompt" aria-label="${copyName}" data-label="${escapeHtml(t('kanban.copy'))}" data-label-name="${copyName}" data-done="${escapeHtml(t('kanban.copied'))}" data-done-name="${escapeHtml(t('kanban.copiedName', { id: card.cardId }))}"${disabled}>${escapeHtml(t('kanban.copy'))}</button>
</li>`;
}

const notice = (severity: 'info' | 'warning' | 'error', text: string, items: readonly string[] = []): string => {
  if (!items.length) return `<div class="notice ${severity}"${severity === 'error' ? ' role="alert"' : ''}>${escapeHtml(text)}</div>`;
  return `<details class="notice ${severity}"><summary>${escapeHtml(text)}</summary><ul>${items.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul></details>`;
};

/** O que falta no quadro ou o que não foi possível conferir. */
function renderNotices({ snapshot, error }: KanbanBoardViewState, t: KanbanTranslate): string {
  const notices: string[] = [];
  if (error) {
    const stale = snapshot ? ` ${t('kanban.notice.stale')}` : '';
    notices.push(notice('error', `${error.message}${error.detail ? ` (${error.detail})` : ''}${stale}`));
  }
  if (!snapshot) return notices.join('\n');

  const { board, roots, skippedRoots } = snapshot;
  if (board.readStatus === 'partial') notices.push(notice('warning', t('kanban.notice.partial')));
  if (!board.readStatus) notices.push(notice('warning', t('kanban.notice.unknownRead')));
  if (board.discardedCards > 0) notices.push(notice('warning', t('kanban.notice.discarded', { count: board.discardedCards })));
  if (skippedRoots.length) {
    notices.push(notice('warning', `${t('kanban.notice.skippedRoots', { count: skippedRoots.length })} ${skippedRoots.join(', ')}`));
  }
  const unmapped = board.projects.filter(project => !roots.has(project.id)).map(project => project.name);
  if (unmapped.length) {
    notices.push(notice('warning', `${t('kanban.notice.unmappedProjects', { count: unmapped.length })} ${unmapped.join(', ')}`));
  }
  if (board.readWarnings.length) {
    const failures = board.readWarnings.filter(warning => warning.severity === 'failure').length;
    notices.push(notice(failures ? 'warning' : 'info',
      t('kanban.notice.readWarnings', { failures, warnings: board.readWarnings.length - failures }),
      board.readWarnings.map(warning => [warning.projectId, alertLabel(warning.code, t), warning.path, warning.detail].filter(Boolean).join(' · '))));
  }
  // O `mdd` repete nos alertas do projeto o que já está em `warnings`; um cliente antigo só tem os alertas.
  const projectAlerts = board.projects.flatMap(project => project.alerts
    .filter(alert => !board.readWarnings.some(warning => warning.projectId === project.id && warning.code === alert.code))
    .map(alert => [project.name, alertLabel(alert.code, t), alert.detail].filter(Boolean).join(' · ')));
  if (projectAlerts.length) notices.push(notice('info', t('kanban.notice.projectAlerts', { count: projectAlerts.length }), projectAlerts));
  return notices.join('\n');
}

function renderBoard({ board, roots }: KanbanSnapshot, t: KanbanTranslate): string {
  const view = projectBoard(board);
  const names = new Map(view.projects.map(project => [project.id, project.name]));
  const list = (bucket: KanbanBucketId, cards: readonly KanbanCard[]) => `<ul class="cards" data-scroll="${bucket}">
${cards.map(card => renderCard(card, roots.has(card.projectId), names.size > 1 ? names.get(card.projectId) ?? card.projectId : undefined, t)).join('\n')}
</ul>
<div class="empty muted" data-bucket="${bucket}"${cards.length ? ' hidden' : ''}>${escapeHtml(t('kanban.empty'))}</div>`;
  const head = (bucket: KanbanBucketId, label: TranslationKey, total: number) =>
    `<div class="column-head"><h2 title="${bucket}">${escapeHtml(t(label))}</h2><span class="count" data-bucket="${bucket}" data-total="${total}">${total}</span></div>`;

  const pending = view.pending.total ? `<section class="pending" data-column="${PENDING_COLUMN}">
${head(PENDING_COLUMN, 'kanban.pending', view.pending.total)}
<div class="muted">${escapeHtml(t('kanban.pendingHint'))}</div>
${list(PENDING_COLUMN, view.pending.cards)}
</section>` : '';
  return `${pending}
<main class="board" data-scroll="board">
${view.columns.map(column => `<section class="column" data-column="${column.id}">
${head(column.id, `kanban.column.${column.id}`, column.total)}
${list(column.id, column.cards)}
</section>`).join('\n')}
</main>`;
}

function renderFilters({ board }: KanbanSnapshot, t: KanbanTranslate): string {
  const option = (value: string, label: string) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`;
  return `<div class="filters">
  <label>${escapeHtml(t('kanban.filter.project'))} <select id="filter-project">${option('', t('kanban.filter.allProjects'))}${board.projects.map(project => option(project.id, project.id)).join('')}</select></label>
  <label class="search">${escapeHtml(t('kanban.filter.text'))} <input id="filter-text" type="search" placeholder="${escapeHtml(t('kanban.filter.textHint'))}"></label>
  <label>${escapeHtml(t('kanban.filter.alerts'))} <select id="filter-alerts">${option('', t('kanban.filter.alertsAll'))}${option('governance', t('kanban.filter.alertsGovernance'))}${option('any', t('kanban.filter.alertsAny'))}</select></label>
</div>`;
}

function renderHeader(state: KanbanBoardViewState, language: string, t: KanbanTranslate): string {
  const board = state.snapshot?.board;
  const date = new Date(board?.generatedAt ?? '');
  const readAt = Number.isNaN(date.getTime()) ? board?.generatedAt : date.toLocaleString(language);
  const total = board?.cards.length ?? 0;
  return `<header>
  <h1>${escapeHtml(t('kanban.title'))}</h1>
  <span class="chip">${escapeHtml(t('kanban.readOnly'))}</span>
  ${board ? `<span class="muted"><span class="count" data-total="${total}">${total}</span> ${escapeHtml(t('kanban.cards'))}</span>` : ''}
  <span class="muted push">${escapeHtml([
    readAt ? t('kanban.readAt', { date: readAt }) : '', board?.readStatus === 'complete' ? t('kanban.readComplete') : ''
  ].filter(Boolean).join(' · '))}</span>
  <button type="button" id="refresh" data-busy="${escapeHtml(t('kanban.loading'))}"${state.loading ? ' disabled' : ''}>${escapeHtml(t(state.loading ? 'kanban.loading' : 'kanban.refresh'))}</button>
</header>`;
}

/** Página completa do painel. Função pura: o mesmo estado, idioma e nonce dão sempre o mesmo HTML. */
export function renderBoardHtml(state: KanbanBoardViewState, { nonce, language, t }: KanbanRenderOptions): string {
  return `<!DOCTYPE html>
<html lang="${escapeHtml(language)}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none';">
<title>${escapeHtml(t('kanban.title'))}</title>
<style nonce="${nonce}">${BOARD_STYLE}</style>
</head>
<body>
${renderHeader(state, language, t)}
${state.snapshot ? renderFilters(state.snapshot, t) : ''}
<div class="notices">${renderNotices(state, t)}</div>
${state.snapshot ? renderBoard(state.snapshot, t) : ''}
<div id="live" class="sr-only" role="status" aria-live="polite"></div>
<script nonce="${nonce}">${BOARD_SCRIPT}</script>
</body>
</html>`;
}

// ── Painel ─────────────────────────────────────────────────────────────────

/** Quadro Kanban MDD somente leitura (REQ-169): atualiza, filtra, abre o documento e copia o prompt. */
export class KanbanBoardPanel {
  private static panel: vscode.WebviewPanel | undefined;
  private static error: KanbanBoardViewState['error'];
  private static loading: Promise<void> | undefined;

  /** Abre o quadro ou traz o já aberto para a frente, sempre com uma leitura nova. */
  public static async show(): Promise<void> {
    if (this.panel) {
      this.panel.reveal();
      return this.refresh();
    }
    const panel = vscode.window.createWebviewPanel('conn2flow.kanbanBoard', LocalizationManager.t('kanban.title'), vscode.ViewColumn.Active, {
      enableScripts: true, retainContextWhenHidden: false, localResourceRoots: []
    });
    this.panel = panel;
    this.error = undefined;
    panel.webview.onDidReceiveMessage(message => this.handle(message));
    panel.onDidDispose(() => { this.panel = undefined; });
    const reading = this.refresh();
    this.repaint();
    return reading;
  }

  /** Redesenha com a última leitura, sem consultar o `mdd`. */
  public static repaint(): void {
    if (!this.panel) return;
    this.panel.title = LocalizationManager.t('kanban.title');
    this.panel.webview.html = renderBoardHtml({ snapshot: KanbanBoardManager.getSnapshot(), error: this.error, loading: !!this.loading }, {
      nonce: randomBytes(18).toString('base64'),
      language: LocalizationManager.currentLocale,
      t: (key, values) => LocalizationManager.t(key, values)
    });
  }

  /** Uma leitura por vez: um pedido durante a leitura espera a que já está em andamento. */
  private static refresh(): Promise<void> {
    this.loading ??= this.load().finally(() => {
      this.loading = undefined;
      this.repaint();
    });
    return this.loading;
  }

  private static async load(): Promise<void> {
    void this.panel?.webview.postMessage({ type: 'loading' });
    const result = await KanbanBoardManager.load(KanbanBoardManager.getKnownRoots());
    this.error = result.state === 'error' ? { message: result.message, detail: result.detail } : undefined;
  }

  private static async handle(raw: unknown): Promise<void> {
    const message = parseBoardMessage(raw, cardId => !!KanbanBoardManager.getSnapshot()?.board.cards.some(card => card.cardId === cardId));
    if (!message) return;
    if (message.type === 'refresh') return this.refresh();
    if (message.type === 'open') return this.open(message.cardId);
    return this.copyPrompt(message.cardId);
  }

  private static async open(cardId: string): Promise<void> {
    const file = KanbanBoardManager.resolveArtifact(cardId);
    if (!file) {
      void vscode.window.showWarningMessage(LocalizationManager.t('kanban.openUnavailable', { id: cardId }));
      return;
    }
    try {
      await vscode.window.showTextDocument(vscode.Uri.file(file), { preview: true });
    } catch (error) {
      this.showError(error);
    }
  }

  private static showError(error: unknown): void {
    void vscode.window.showErrorMessage(LocalizationManager.t('common.error', { message: error instanceof Error ? error.message : String(error) }));
  }

  private static async copyPrompt(cardId: string): Promise<void> {
    const prompt = KanbanBoardManager.buildPrompt(cardId);
    if (!prompt) {
      void vscode.window.showWarningMessage(LocalizationManager.t('kanban.promptUnavailable', { id: cardId }));
      return;
    }
    try {
      await vscode.env.clipboard.writeText(prompt);
    } catch (error) {
      this.showError(error);
      return;
    }
    vscode.window.setStatusBarMessage(LocalizationManager.t('kanban.copiedStatus', { id: cardId }), 4000);
    void this.panel?.webview.postMessage({ type: 'copied', cardId });
  }
}
