require('./support/processGuard.cjs');
// REQ-169 / BATCH-171: Webview do quadro. O painel roda com o KanbanBoardManager real; só o `mdd` e o VS Code são dublês.
const test = require('node:test');
const assert = require('node:assert/strict');
const childProcess = require('node:child_process');
const fs = require('node:fs');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const { en, ptBR, translate } = require('../out/localizationCatalog.js');
const policy = require('../out/kanbanBoardPolicy.js');

let state;
const vscode = {
  ViewColumn: { Active: -1 },
  Uri: { file: fsPath => ({ fsPath }) },
  env: { clipboard: { writeText: async text => { if (state.clipboardError) throw state.clipboardError; state.clipboard.push(text); } } },
  workspace: { get isTrusted() { return state.trusted; }, getConfiguration: () => ({ get: () => state.executable }) },
  window: {
    createWebviewPanel: (viewType, title, column, options) => {
      const panel = {
        viewType, title, options, revealed: 0, posted: [], pages: [],
        reveal() { this.revealed += 1; },
        onDidDispose: listener => { panel.dispose = listener; },
        webview: {
          set html(value) { panel.pages.push(value); },
          get html() { return panel.pages.at(-1); },
          postMessage: async message => { panel.posted.push(message); return true; },
          onDidReceiveMessage: listener => { panel.receive = listener; }
        }
      };
      state.panels.push(panel);
      return panel;
    },
    showTextDocument: async uri => { state.opened.push(uri.fsPath); },
    showWarningMessage: async message => { state.warnings.push(message); },
    showErrorMessage: async message => { state.errors.push(message); },
    setStatusBarMessage: message => { state.statusBar.push(message); }
  }
};
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (/kanbanBoard(?:Panel|Manager)\.js$/.test(parent?.filename || '')) {
    if (request === 'vscode') return vscode;
    if (request === './localizationManager') {
      return { LocalizationManager: { get currentLocale() { return state.locale; }, t: (key, values) => translate(state.locale, key, values) } };
    }
    if (request === './sddScopeManager') return { SddScopeManager: { getCurrentScope: () => state.scopes[0], getAvailableScopes: () => state.scopes } };
    if (request === './workspaceLocator') return { WorkspaceLocator: { getAiWorkspaceRoot: () => undefined } };
    if (request === 'child_process') return { ...childProcess, execFile: (...call) => state.execFile(...call) };
  }
  return originalLoad.call(this, request, parent, isMain);
};
const panelModule = require('../out/providers/kanbanBoardPanel.js');
Module._load = originalLoad;
const { BOARD_SCRIPT, BOARD_STYLE, escapeHtml, isCardVisible, KANBAN_COMMAND, KanbanBoardPanel, parseBoardMessage, renderBoardHtml } = panelModule;

const HOSTILE = `</script><img src=x onerror="alert(1)">'\`&`;
const card = (overrides = {}) => ({
  card_id: 'alpha:BATCH-1', project_id: 'alpha', kind: 'batch', id: 'BATCH-1', title: 'Lote', summary: 'Resumo', column: 'IN_PROGRESS', raw_status: 'in-progress',
  reason: 'status_alias', alerts: [], source: { path: 'implementation/batch-001.md' }, links: { request: null, batches: [] }, ...overrides
});
const payload = (cards, overrides = {}) => ({
  schema: 'mdd-board/v1', generated_at: '2026-12-26T10:00:00Z', read_status: 'complete', warnings: [],
  projects: [{ id: 'alpha', name: 'alpha', revision: { branch: 'main' }, alerts: [] }], cards, ...overrides
});
function snapshot(raw, { roots = [['alpha', '/raiz/alpha']], skippedRoots = [] } = {}) {
  const parsed = policy.parseBoard(raw);
  assert.equal(parsed.ok, true);
  return { board: parsed.board, roots: new Map(roots), skippedRoots };
}
const render = (view, locale = 'pt-BR') =>
  renderBoardHtml(view, { nonce: 'NONCE123', language: locale, t: (key, values) => translate(locale, key, values) });
const decode = html => html.replace(/&(lt|gt|quot|#39|#96|amp);/g, (_, name) => ({ lt: '<', gt: '>', quot: '"', '#39': "'", '#96': '`', amp: '&' })[name]);
const notices = html => /<div class="notices">([\s\S]*?)<\/div>\s*(?:<section|<main|<div id="live")/.exec(html)[1];

/** Painel real sobre um projeto em disco e um `mdd` simulado. */
function setup(t, reply) {
  const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-kanban-painel-')));
  const root = path.join(base, 'alpha');
  const file = path.join(root, 'memory', 'implementation', 'batch-001.md');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '# Lote\n');
  fs.writeFileSync(path.join(base, 'fora.md'), 'segredo');
  const executable = path.join(base, 'mdd.exe');
  fs.writeFileSync(executable, '');
  state = {
    trusted: true, locale: 'pt-BR', executable, scopes: [{ id: 'alpha', root, state: 'ready' }], reads: 0,
    panels: [], opened: [], clipboard: [], warnings: [], errors: [], statusBar: [],
    execFile: (_command, _args, _options, callback) => {
      state.reads += 1;
      setImmediate(() => callback(...reply()));
      return { pid: 0, kill: () => true };
    }
  };
  t.after(() => {
    state.panels.at(-1)?.dispose();
    fs.rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });
  return { base, root, file };
}
const ok = raw => [null, JSON.stringify(raw), ''];

// ── Mensagens ──────────────────────────────────────────────────────────────

test('só aceita as três ações da lista fechada, com card conhecido e sem campo a mais', () => {
  const known = id => id === 'alpha:BATCH-1';
  assert.deepEqual(parseBoardMessage({ type: 'refresh' }, known), { type: 'refresh' });
  for (const type of ['open', 'copyPrompt']) assert.deepEqual(parseBoardMessage({ type, cardId: 'alpha:BATCH-1' }, known), { type, cardId: 'alpha:BATCH-1' });
  const refused = [
    undefined, null, 'refresh', 1, [], ['refresh'], {}, { type: null }, { type: ['open'], cardId: 'alpha:BATCH-1' },
    { type: 'homologate', cardId: 'alpha:BATCH-1' }, { type: 'constructor' }, { type: 'OPEN', cardId: 'alpha:BATCH-1' },
    { type: 'open' }, { type: 'open', cardId: 7 }, { type: 'open', cardId: ['alpha:BATCH-1'] }, { type: 'open', cardId: 'alpha:BATCH-404' },
    { type: 'open', cardId: '../../fora.md' }, { type: 'open', path: 'C:/fora.md' },
    { type: 'open', cardId: 'alpha:BATCH-1', path: 'C:/fora.md' }, { type: 'refresh', root: 'C:/' }
  ];
  for (const message of refused) assert.equal(parseBoardMessage(message, known), undefined, JSON.stringify(message));
});

// ── HTML, CSP e escape ─────────────────────────────────────────────────────

test('CSP fechada: script e estilo só com o nonce, sem recurso externo nem manipulador no HTML', () => {
  const html = render({ snapshot: snapshot(payload([card()])) });
  const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  assert.equal(csp, "default-src 'none'; style-src 'nonce-NONCE123'; script-src 'nonce-NONCE123'; base-uri 'none'; form-action 'none';");
  assert.deepEqual(html.match(/<(?:script|style)\b[^>]*>/g), ['<style nonce="NONCE123">', '<script nonce="NONCE123">']);
  assert.doesNotMatch(html, /https?:|\ssrc=|<link|<iframe|\son\w+=|\sstyle=|javascript:/i);
  assert.doesNotMatch(BOARD_SCRIPT, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/);
  assert.doesNotThrow(() => new vm.Script(BOARD_SCRIPT));
});

test('texto hostil em qualquer campo do quadro sai escapado', () => {
  assert.equal(escapeHtml(HOSTILE), '&lt;/script&gt;&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&#39;&#96;&amp;');
  const hostile = {
    card_id: `alpha:${HOSTILE}`, id: HOSTILE, title: HOSTILE, summary: HOSTILE, raw_status: HOSTILE, reason: HOSTILE,
    alerts: [{ code: HOSTILE, detail: HOSTILE }, { code: 'agent_homologation_rejected', detail: HOSTILE }],
    links: { request: { id: HOSTILE, raw_status: HOSTILE }, batches: [] }
  };
  const raw = payload([card({ ...hostile, project_id: HOSTILE }), card({ ...hostile, project_id: HOSTILE, card_id: 'b', column: HOSTILE })], {
    generated_at: HOSTILE, read_status: 'partial', warnings: [{ project_id: HOSTILE, severity: 'failure', code: HOSTILE, path: HOSTILE, detail: HOSTILE }],
    projects: [{ id: HOSTILE, name: HOSTILE, alerts: [{ code: 'x', detail: HOSTILE }] }, { id: 'beta', name: 'beta' }]
  });
  const html = render({ snapshot: snapshot(raw, { skippedRoots: [HOSTILE] }), error: { message: HOSTILE, detail: HOSTILE } });
  assert.doesNotMatch(html, /<img|onerror="/);
  assert.equal(html.match(/<\/script>/g).length, 1);
  // Sem os textos legítimos do painel, o que sobra de cada tag precisa ter atributos bem formados.
  for (const tag of html.replace(/<(style|script)[\s\S]*?<\/\1>/g, '').match(/<[^>]*>/g)) {
    assert.match(tag, /^<(?:!DOCTYPE html|\/?[a-z][a-z0-9]*(?:\s+[a-z-]+(?:="[^"<>]*")?)*)>$/, tag);
  }
  assert.ok(html.includes(`data-card-id="alpha:${escapeHtml(HOSTILE)}"`));
  assert.ok(html.includes(`>${escapeHtml(HOSTILE)}</button>`));
});

test('estilo usa só variáveis do tema do VS Code', () => {
  assert.doesNotMatch(BOARD_STYLE, /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|hwb|lab|lch|oklch|oklab|color|color-mix)a?\(|url\(/i);
  for (const [, value] of BOARD_STYLE.matchAll(/(?:^|[\s;{])(?:color|background|border(?:-[a-z]+)*|outline):\s*([^;]+);/g)) {
    const rest = value.replace(/var\(--vscode-[\w-]+|[(),]|\b(?:transparent|inherit|none|solid|0|\d+px)\b/g, '').trim();
    assert.equal(rest, '', value);
  }
});

test('seis colunas na ordem canônica, com contagem, status original, alertas e faixa de pendências', () => {
  const html = render({ snapshot: snapshot(payload([
    card({ alerts: [{ code: 'agent_homologation_rejected', detail: '1' }, { code: 'external_link_not_followed', detail: '2' }] }),
    card({ card_id: 'alpha:BATCH-2', id: 'BATCH-2', column: 'DONE' }),
    card({ card_id: 'alpha:BATCH-3', id: 'BATCH-3', column: null, raw_status: 'esperando maré', reason: 'unknown_status' })
  ])) });
  assert.deepEqual([...html.matchAll(/<section class="column" data-column="(\w+)">/g)].map(match => match[1]), [...policy.KANBAN_COLUMNS]);
  const totals = Object.fromEntries([...html.matchAll(/data-bucket="(\w+)" data-total="(\d+)"/g)].map(match => [match[1], Number(match[2])]));
  assert.deepEqual(totals, { PENDING: 1, DISCOVERY: 0, READY: 0, APPROVED: 0, IN_PROGRESS: 1, REVIEW_HOMOLOGATION: 0, DONE: 1 });
  assert.match(html, /<section class="pending"[\s\S]*Pendências: status não reconhecido[\s\S]*BATCH-3[\s\S]*Status: esperando maré[\s\S]*Motivo: unknown_status/);
  assert.match(html, /<li class="badge governance" title="agent_homologation_rejected: 1">Homologação assinada por agente<\/li>/);
  assert.match(html, /<li class="badge" title="external_link_not_followed: 2">Link externo não conferido<\/li>/);
  assert.match(html, /Status: in-progress/);
  // O ID não se repete quando o título já começa por ele.
  const titles = render({ snapshot: snapshot(payload([card(), card({ card_id: 'b', id: 'BATCH-2', title: 'BATCH-2 — Outro' }), card({ card_id: 'c', id: 'BATCH-3', title: '' }), card({ card_id: 'd', id: 'BATCH-4', title: 'BATCH-45 depende disto' })])) });
  assert.deepEqual([...titles.matchAll(/data-action="open"[^>]*>([^<]*)</g)].map(match => match[1]), ['BATCH-4 · BATCH-45 depende disto', 'BATCH-3 · Sem título', 'BATCH-2 — Outro', 'BATCH-1 · Lote']);
  assert.doesNotMatch(render({ snapshot: snapshot(payload([card()])) }), /<section class="pending"/);
  assert.match(render({ snapshot: snapshot(payload([card()])) }, 'en'), /Copy Prompt[\s\S]*Review and homologation/);
});

test('leitura parcial, desconhecida, descartes, raízes puladas e avisos aparecem; leitura completa não alerta', () => {
  const complete = render({ snapshot: snapshot(payload([card()])) });
  assert.equal(notices(complete), '');
  assert.match(complete, /Leitura completa/);

  const partial = notices(render({ snapshot: snapshot(payload([card(), { sem: 'campos' }], {
    read_status: 'partial', warnings: [
      { project_id: 'alpha', severity: 'failure', code: 'unreadable_document', path: 'backlog/a.md', detail: 'io' },
      { project_id: 'alpha', severity: 'warning', code: 'frontmatter_errors', path: 'backlog/b.md', detail: 'YAML' }
    ],
    projects: [{ id: 'alpha', name: 'alpha', alerts: [{ code: 'frontmatter_errors', detail: 'backlog/b.md' }, { code: 'project_name_collision', detail: 'alpha' }] }]
  }), { roots: [], skippedRoots: ['/raiz/sem-memoria'] }) }));
  assert.match(partial, /Leitura parcial/);
  assert.match(partial, /1 item\(ns\) sem os campos mínimos/);
  assert.match(partial, /1 projeto\(s\) sem uma pasta memory\/ acessível não foram lidos: \/raiz\/sem-memoria/);
  assert.match(partial, /1 projeto\(s\) sem pasta confirmada[^<]*alpha/);
  assert.match(partial, /1 documento\(s\) ou pasta\(s\) não lidos, 1 lidos com problema/);
  assert.match(partial, /alpha · Documento ilegível · backlog\/a\.md · io/);
  // O alerta de projeto repetido em `warnings` não aparece duas vezes.
  assert.match(partial, /Alertas de projeto: 1<\/summary><ul><li>alpha · Nome de projeto repetido · alpha<\/li>/);

  const unknown = render({ snapshot: snapshot(payload([card()], { read_status: undefined, warnings: undefined })) });
  assert.match(notices(unknown), /não informa se a leitura foi completa/);
  assert.doesNotMatch(notices(unknown), /Leitura parcial/);
  assert.doesNotMatch(unknown, /Leitura completa/);
});

test('erro aparece sem quebrar o painel, e a última leitura boa continua visível com aviso', () => {
  const alone = render({ error: { message: 'O comando mdd não foi encontrado.', detail: 'x' } });
  assert.match(alone, /class="notice error" role="alert">O comando mdd não foi encontrado\. \(x\)</);
  assert.doesNotMatch(alone, /class="board"|id="filter-text"/);
  assert.match(alone, /id="refresh"[^>]*>Atualizar</);
  const stale = render({ error: { message: 'Falhou.' }, snapshot: snapshot(payload([card()])) });
  assert.match(stale, /Falhou\. Mostrando a última leitura bem-sucedida\./);
  assert.match(stale, /class="board"/);
  assert.match(render({ loading: true }), /id="refresh"[^>]* disabled>Carregando o quadro…</);
});

test('card de projeto sem raiz conferida não oferece abrir nem copiar', () => {
  const html = render({ snapshot: snapshot(payload([card()]), { roots: [] }) });
  assert.match(html, /data-available="false"/);
  assert.equal(html.match(/data-action="\w+"[^>]* disabled>/g).length, 2);
});

// ── Filtros ────────────────────────────────────────────────────────────────

const FILTER_CARDS = [
  card({ title: 'Migração do Portão', alerts: [{ code: 'external_link_not_followed' }] }),
  card({ card_id: 'alpha:BATCH-2', id: 'BATCH-2', title: 'Outro', alerts: [{ code: 'agent_homologation_rejected' }], links: { request: { id: 'REQ-166' }, batches: [] } }),
  card({ card_id: 'beta:BATCH-3', project_id: 'beta', id: 'BATCH-3', title: 'Portao', summary: 'migracao', column: null })
];
/** Atributos dos cards como o navegador os entrega ao script. */
const datasets = html => [...html.matchAll(/<li class="card[^"]*"([^>]*)>/g)].map(match =>
  Object.fromEntries([...match[1].matchAll(/data-([a-z-]+)="([^"]*)"/g)].map(([, name, value]) => [name.replace(/-(\w)/g, (_, letter) => letter.toUpperCase()), decode(value)])));

test('o filtro da tela dá o mesmo resultado que o da política', () => {
  const view = snapshot(payload(FILTER_CARDS));
  const rendered = datasets(render({ snapshot: view }));
  assert.equal(rendered.length, 3);
  for (const project of ['', 'alpha', 'beta']) {
    for (const alerts of ['', 'governance', 'any']) {
      for (const text of ['', 'portão MIGRACAO', 'req-166', '  batch  outro ', 'nada']) {
        const terms = policy.foldSearchText(text).split(/\s+/).filter(Boolean);
        const screen = rendered.filter(item => isCardVisible(item, { project, terms, alerts })).map(item => item.cardId).sort();
        const host = policy.filterCards(view.board.cards, {
          projects: project ? [project] : [], text, onlyGovernanceAlerts: alerts === 'governance', onlyWithAlerts: alerts === 'any'
        }).map(item => item.cardId).sort();
        assert.deepEqual(screen, host, JSON.stringify({ project, alerts, text }));
      }
    }
  }
});

/** DOM mínimo, montado a partir do HTML gerado, para executar o script de verdade. */
function browser(html, saved) {
  const posted = [];
  const listeners = {};
  const element = (dataset = {}, extra = {}) => ({ dataset, hidden: false, textContent: '', listeners: {}, addEventListener(type, listener) { this.listeners[type] = listener; }, ...extra });
  const attributes = (pattern, build) => [...html.matchAll(pattern)].map(match => build(match));
  const cards = datasets(html).map(dataset => {
    const copy = element({ label: 'Copiar Prompt', done: 'Prompt copiado', labelName: `Copiar Prompt: ${dataset.cardId}`, doneName: `Prompt copiado: ${dataset.cardId}` }, { setAttribute(name, value) { this[name] = value; } });
    return element(dataset, { copy, querySelector: selector => selector === '.copy' ? copy : null });
  });
  const counters = attributes(/class="count"(?: data-bucket="(\w+)")? data-total="(\d+)"/g, ([, bucket, total]) => element({ ...(bucket ? { bucket } : {}), total }));
  const empties = attributes(/class="empty muted" data-bucket="(\w+)"/g, ([, bucket]) => element({ bucket }));
  const scrollers = attributes(/data-scroll="(\w+)"/g, ([, scroll]) => element({ scroll }, { scrollLeft: 0, scrollTop: 0 }));
  const byId = {
    'filter-project': element({}, { value: '', options: attributes(/<option value="([^"]*)">/g, ([, value]) => ({ value: decode(value) })) }),
    'filter-text': element({}, { value: '' }),
    'filter-alerts': element({}, { value: '', options: ['', 'governance', 'any'].map(value => ({ value })) }),
    refresh: element({ busy: 'Carregando' }), live: element()
  };
  const context = {
    acquireVsCodeApi: () => ({ postMessage: message => posted.push(JSON.parse(JSON.stringify(message))), getState: () => saved, setState: value => { saved = value; } }),
    document: {
      getElementById: id => byId[id] ?? null, addEventListener: (type, listener) => { listeners[type] = listener; },
      querySelectorAll: selector => ({ '.card': cards, '.count': counters, '.empty': empties, '[data-scroll]': scrollers })[selector]
    },
    window: { addEventListener: (type, listener) => { listeners[type] = listener; }, getSelection: () => context.selection }, selection: '',
    setTimeout: callback => { context.later = callback; }, clearTimeout: () => undefined
  };
  vm.runInNewContext(BOARD_SCRIPT, context);
  const click = (item, action) => listeners.click({ target: { closest: selector =>
    selector === '#refresh' ? (item === byId.refresh ? item : null)
      : selector === '.card' ? (item === byId.refresh ? null : item) : action ? { dataset: { action } } : null } });
  return { posted, listeners, cards, counters, scrollers, byId, click, context, saved: () => saved };
}

test('script da tela: filtra em tempo real, guarda o filtro e envia só o tipo e o cardId', () => {
  const html = render({ snapshot: snapshot(payload(FILTER_CARDS)) });
  const page = browser(html);
  const visible = () => page.cards.filter(item => !item.hidden).map(item => item.dataset.cardId).sort();
  const counter = bucket => page.counters.find(item => item.dataset.bucket === bucket).textContent;
  assert.deepEqual(visible(), ['alpha:BATCH-1', 'alpha:BATCH-2', 'beta:BATCH-3']);
  assert.equal(counter('IN_PROGRESS'), '2');

  page.byId['filter-text'].value = 'portão  migração';
  page.byId['filter-text'].listeners.input();
  assert.deepEqual(visible(), ['alpha:BATCH-1', 'beta:BATCH-3']);
  assert.equal(counter('IN_PROGRESS'), '1 / 2');
  assert.equal(counter('DONE'), '0');

  // A página é refeita a cada leitura: o filtro volta do estado da Webview.
  const reloaded = browser(html, page.saved());
  assert.deepEqual(reloaded.cards.filter(item => item.hidden).map(item => item.dataset.cardId), ['alpha:BATCH-2']);

  // A posição das listas também volta.
  const list = page.scrollers.find(item => item.dataset.scroll === 'IN_PROGRESS');
  list.scrollTop = 340;
  list.listeners.scroll();
  page.context.later();
  const scrolled = browser(html, page.saved());
  assert.equal(scrolled.scrollers.find(item => item.dataset.scroll === 'IN_PROGRESS').scrollTop, 340);
  assert.equal(scrolled.byId['filter-text'].value, 'portão  migração');

  const target = page.cards.find(item => item.dataset.cardId === 'alpha:BATCH-1');
  page.click(target);
  page.click(target, 'open');
  page.click(target, 'copyPrompt');
  page.context.selection = 'trecho';
  page.click(target);
  page.click(page.byId.refresh);
  assert.deepEqual(page.posted, [
    { type: 'open', cardId: 'alpha:BATCH-1' }, { type: 'open', cardId: 'alpha:BATCH-1' }, { type: 'copyPrompt', cardId: 'alpha:BATCH-1' }, { type: 'refresh' }
  ]);
  assert.equal(page.byId.refresh.disabled, true);
  // O projeto beta não tem raiz conferida.
  page.context.selection = '';
  page.click(page.cards.find(item => item.dataset.cardId === 'beta:BATCH-3'));
  assert.equal(page.posted.length, 4);

  page.listeners.message({ data: { type: 'copied', cardId: 'alpha:BATCH-1' } });
  assert.deepEqual([target.copy.textContent, target.copy['aria-label'], page.byId.live.textContent],
    ['Prompt copiado', 'Prompt copiado: alpha:BATCH-1', 'Prompt copiado: alpha:BATCH-1']);
  page.context.later();
  assert.deepEqual([target.copy.textContent, target.copy['aria-label'], page.byId.live.textContent], ['Copiar Prompt', 'Copiar Prompt: alpha:BATCH-1', '']);
});

test('script da tela não falha sem quadro', () => {
  const html = render({ error: { message: 'x' } });
  const page = browser(html);
  page.byId['filter-text'] = null;
  page.click(page.byId.refresh);
  assert.deepEqual(page.posted, [{ type: 'refresh' }]);
});

test('cada botão de copiar tem nome acessível próprio, escapado e traduzido', () => {
  const view = { snapshot: snapshot(payload([card(), card({ card_id: `alpha:${HOSTILE}`, id: 'BATCH-2' })])) };
  const names = html => [...html.matchAll(/data-action="copyPrompt" aria-label="([^"]*)"/g)].map(match => decode(match[1])).sort();
  assert.deepEqual(names(render(view)), [`Copiar Prompt: alpha:${HOSTILE}`, 'Copiar Prompt: alpha:BATCH-1'].sort());
  assert.deepEqual(names(render(view, 'en')), [`Copy Prompt: alpha:${HOSTILE}`, 'Copy Prompt: alpha:BATCH-1'].sort());
  assert.match(render(view), /data-done-name="Prompt copiado: alpha:BATCH-1"/);
});

// ── Painel sobre o gerenciador real ────────────────────────────────────────

test('abre o documento validado e copia o prompt com confirmação', async t => {
  const { root, file } = setup(t, () => ok(payload([card()])));
  await KanbanBoardPanel.show();
  const [panel] = state.panels;
  assert.deepEqual(panel.options, { enableScripts: true, retainContextWhenHidden: false, localResourceRoots: [] });
  assert.match(panel.pages[0], /Carregando o quadro…</);
  assert.match(panel.webview.html, /data-card-id="alpha:BATCH-1"[^>]*data-available="true"/);
  assert.equal(new Set(panel.pages.map(page => /nonce-([^']+)'/.exec(page)[1])).size, panel.pages.length, 'nonce novo a cada página');

  await panel.receive({ type: 'open', cardId: 'alpha:BATCH-1' });
  assert.deepEqual(state.opened, [file]);

  await panel.receive({ type: 'copyPrompt', cardId: 'alpha:BATCH-1' });
  assert.equal(state.clipboard.length, 1);
  assert.ok(state.clipboard[0].includes(`em alpha, raiz ${root}, branch main.`), state.clipboard[0]);
  assert.deepEqual(panel.posted.at(-1), { type: 'copied', cardId: 'alpha:BATCH-1' });
  assert.match(state.statusBar.at(-1), /Prompt de alpha:BATCH-1 copiado/);
  // Só leitura: o documento segue como estava.
  assert.equal(fs.readFileSync(file, 'utf8'), '# Lote\n');
});

test('projeto conhecido sem memory/ pronta aparece no aviso; o Core opcional não', async t => {
  const { base } = setup(t, () => ok(payload([card()])));
  const folder = name => { const root = path.join(base, name); fs.mkdirSync(root); return root; };
  const beta = folder('beta');
  const core = { id: 'core', root: folder('conn2flow'), state: 'legacy' };
  state.scopes.push({ id: 'project:beta', root: beta, state: 'missing' }, { id: 'folder:beta', root: beta, state: 'missing' }, core, { id: 'project:sumido', root: '', state: 'unavailable' });
  await KanbanBoardPanel.show();
  const [panel] = state.panels;
  assert.equal(decode(notices(panel.webview.html).replace(/<[^>]+>/g, '')).trim(), `1 projeto(s) sem uma pasta memory/ acessível não foram lidos: ${beta}`);
  assert.match(panel.webview.html, /data-card-id="alpha:BATCH-1"/);

  // Core encontrado sem memória, ou não encontrado: sem aviso, a menos que seja o escopo escolhido.
  state.scopes = [state.scopes[0], core];
  await panel.receive({ type: 'refresh' });
  assert.equal(notices(panel.webview.html), '');
  state.scopes = [state.scopes[0], { id: 'core', root: '', state: 'unavailable' }];
  await panel.receive({ type: 'refresh' });
  assert.equal(notices(panel.webview.html), '');
  state.scopes = [core, { id: 'alpha', root: path.join(base, 'alpha'), state: 'ready' }];
  await panel.receive({ type: 'refresh' });
  assert.ok(decode(notices(panel.webview.html)).includes(core.root));
  assert.match(panel.webview.html, /data-card-id="alpha:BATCH-1"/);
});

test('falha ao copiar ou abrir avisa e não confirma a cópia', async t => {
  setup(t, () => ok(payload([card()])));
  await KanbanBoardPanel.show();
  const [panel] = state.panels;
  state.clipboardError = new Error('área de transferência ocupada');
  await panel.receive({ type: 'copyPrompt', cardId: 'alpha:BATCH-1' });
  assert.match(state.errors[0], /área de transferência ocupada/);
  assert.deepEqual([state.clipboard, state.statusBar, panel.posted.some(message => message.type === 'copied')], [[], [], false]);
});

test('mensagem desconhecida ou com caminho não faz nada, e card com caminho fora da raiz só avisa', async t => {
  setup(t, () => ok(payload([card({ source: { path: '../../fora.md' } })])));
  await KanbanBoardPanel.show();
  const [panel] = state.panels;
  const reads = state.reads;
  for (const message of [null, { type: 'write', cardId: 'alpha:BATCH-1' }, { type: 'open', cardId: 'alpha:BATCH-1', path: '/etc/passwd' }, { type: 'copyPrompt', cardId: 'outro' }]) {
    await panel.receive(message);
  }
  assert.deepEqual([state.opened, state.clipboard, state.warnings, state.reads], [[], [], [], reads]);
  await panel.receive({ type: 'open', cardId: 'alpha:BATCH-1' });
  assert.deepEqual(state.opened, []);
  assert.match(state.warnings[0], /Não foi possível abrir o documento de alpha:BATCH-1/);
});

test('atualizar relê o quadro uma vez por pedido, mantém a leitura anterior na falha e reabre a mesma janela', async t => {
  let reply = () => ok(payload([card()]));
  setup(t, () => reply());
  await KanbanBoardPanel.show();
  const [panel] = state.panels;
  assert.equal(state.reads, 1);
  await Promise.all([panel.receive({ type: 'refresh' }), panel.receive({ type: 'refresh' })]);
  assert.equal(state.reads, 2, 'pedidos simultâneos compartilham a leitura');
  assert.deepEqual(panel.posted.filter(message => message.type === 'loading').length, 2);

  reply = () => [null, 'isto não é JSON', ''];
  await KanbanBoardPanel.show();
  assert.deepEqual([state.panels.length, panel.revealed], [1, 1]);
  assert.match(panel.webview.html, /não é JSON válido\. Mostrando a última leitura bem-sucedida\./);
  assert.match(panel.webview.html, /data-card-id="alpha:BATCH-1"/);
  assert.match(panel.webview.html, /id="refresh"[^>]*>Atualizar</);

  state.locale = 'en';
  KanbanBoardPanel.repaint();
  assert.match(panel.webview.html, /<html lang="en">[\s\S]*Copy Prompt/);
  assert.equal(state.reads, 3, 'trocar o idioma não relê o quadro');
});

// ── Integração ─────────────────────────────────────────────────────────────

test('comando declarado, registrado e com atalho na árvore do MDD Hub', () => {
  const manifest = require('../package.json');
  assert.equal(KANBAN_COMMAND, 'conn2flow.mdd.openKanbanBoard');
  assert.ok(manifest.contributes.commands.some(command => command.command === KANBAN_COMMAND));
  const source = file => fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');
  assert.match(source('extension.ts'), /registerCommand\('conn2flow\.mdd\.openKanbanBoard', \(\) => KanbanBoardPanel\.show\(\)\)/);
  assert.match(source('providers/mddHubTreeProvider.ts'), /return \[this\.kanbanItem\(\)[\s\S]*command: KANBAN_COMMAND/);
  // O painel não importa nada que grave em disco ou execute processo.
  assert.doesNotMatch(source('providers/kanbanBoardPanel.ts'), /from '(?:node:)?(?:fs|child_process)[^']*'|workspace\.fs|applyEdit|writeFile|executeCommand/);
});

test('textos do quadro têm paridade de marcadores e cobrem as colunas e os alertas de governança', () => {
  const keys = Object.keys(en).filter(key => key.startsWith('kanban.'));
  const marks = text => (text.match(/\{\w+\}/g) || []).sort();
  for (const key of keys) {
    assert.ok(en[key].trim() && ptBR[key].trim(), key);
    assert.deepEqual(marks(ptBR[key]), marks(en[key]), key);
  }
  for (const column of policy.KANBAN_COLUMNS) assert.ok(keys.includes(`kanban.column.${column}`), column);
  for (const code of policy.GOVERNANCE_ALERTS) assert.ok(keys.includes(`kanban.alert.${code}`), code);
});
