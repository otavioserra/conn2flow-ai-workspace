'use strict';
// Contrato real dos arquivos do MCP Hub separado da observação feita pela extensão
// (hubTaskWatcherPolicy + globs do HubTaskWatcher). Dois layouts de gravação:
//  - 'workspace': diretório histórico (mcp-hub/src/tools/dispatchTask.ts e reportCompletion.ts),
//    <workspaceRoot>/tasks/<REQ>.json e <workspaceRoot>/completions/<BATCH>[-<role>]-receipt.json;
//  - 'isolated': fila isolada (mcp-hub/src/tools/taskQueue.ts, C2F_HUB_QUEUE_DIR),
//    <fila>/tasks/<taskKey>.json, <fila>/receipts/<taskKey>/<receiptId>.json e <fila>/locks/<taskKey>.lock.
// Opera só sobre objetos e nomes recebidos: não lê filas nem diretórios.

const LAYOUTS = ['workspace', 'isolated'];
const TASK_STATUSES = ['dispatched', 'running', 'completed', 'failed'];
const QUEUE_TASK_STATUSES = ['dispatched', 'approved', 'claimed', 'completed', 'failed'];
const TASK_MODES = ['supervised', 'live_autonomous', 'headless_autonomous'];
const PRIORITIES = ['normal', 'high'];
const RECEIPT_STATUSES = ['success', 'failed'];
const ROLES = ['executor', 'reviewer', 'architect'];
const TASK_SCHEMA = 'c2f-hub-task/1';
const RECEIPT_SCHEMA = 'c2f-hub-receipt/1';

const TASK_ID = /^task-\d+-[a-z0-9]+$/;
const PROJECT = /^[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*$/;
const TASK_KEY = /^([A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*)__(REQ-\d+)__(BATCH-\d+)__a(\d+)$/;
const QUEUE_RECEIPT_ID = /^rec_\d+_[0-9a-f]+$/;
const MAX_ATTEMPT = 99;

/** Eventos que uma pessoa espera ver; os demais não geram achado quando ficam sem aviso. */
const RELEVANT_EVENTS = {
  workspace: new Set(['task-dispatched', 'executor-success', 'executor-failed', 'unassigned-success']),
  isolated: new Set(['task-dispatched', 'task-approved', 'task-claimed', 'executor-success', 'executor-failed'])
};
/** Nome do achado quando a política da extensão descarta um evento relevante. */
const POLICY_FINDINGS = {
  'unassigned-success': 'conclusao-sem-papel-nao-notificada',
  'executor-failed': 'falha-do-executor-nao-notificada',
  'task-approved': 'aprovacao-nao-exibida',
  'task-claimed': 'reivindicacao-nao-exibida'
};

function splitPath(relPath) {
  return String(relPath).replace(/\\/g, '/').split('/').filter(Boolean);
}

function assertLayout(layout) {
  if (!LAYOUTS.includes(layout)) throw new Error(`layout desconhecido: ${layout}`);
  return layout;
}

function buildTaskKey(project, reqId, batchId, attempt) {
  return `${project}__${reqId}__${batchId}__a${attempt}`;
}

function parseTaskKey(taskKey) {
  const m = TASK_KEY.exec(taskKey);
  return m ? { taskKey, project: m[1], reqId: m[2], batchId: m[3], attempt: Number(m[4]) } : null;
}

/** Classifica um caminho relativo à raiz de gravação do Hub (workspace ou diretório da fila). */
function classifyHubPath(relPath, layout = 'workspace') {
  assertLayout(layout);
  const parts = splitPath(relPath);
  const name = parts[parts.length - 1] || '';
  const dir = parts[parts.length - 2] || '';
  const parent = parts[parts.length - 3] || '';

  if (layout === 'isolated') {
    if (/\.tmp$/.test(name)) return { kind: 'temp' };
    if (parts.length === 2 && dir === 'locks' && /\.lock$/.test(name)) {
      const key = parseTaskKey(name.slice(0, -5));
      return key ? { kind: 'lock', ...key } : { kind: 'unknown' };
    }
    if (parts.length === 2 && dir === 'tasks' && /\.json$/.test(name)) {
      const key = parseTaskKey(name.slice(0, -5));
      return key ? { kind: 'queue-task', ...key } : { kind: 'unknown' };
    }
    if (parts.length === 3 && parent === 'receipts' && QUEUE_RECEIPT_ID.test(name.replace(/\.json$/, '')) && /\.json$/.test(name)) {
      const key = parseTaskKey(dir);
      return key ? { kind: 'queue-receipt', ...key, receiptId: name.slice(0, -5) } : { kind: 'unknown' };
    }
    return { kind: 'unknown' };
  }

  if (dir === 'tasks' && /\.json$/.test(name)) return { kind: 'task', archived: false, reqId: name.slice(0, -5) };
  if (dir === 'archive' && parent === 'tasks' && /\.json$/.test(name)) return { kind: 'task', archived: true, reqId: name.slice(0, -5) };
  if (dir === 'completions') {
    const role = name.match(/^(BATCH-\d+)-(executor|reviewer|architect)-receipt\.json$/);
    if (role) return { kind: 'role-receipt', batchId: role[1], role: role[2] };
    const canonical = name.match(/^(BATCH-\d+)-receipt\.json$/);
    if (canonical) return { kind: 'canonical-receipt', batchId: canonical[1] };
  }
  return { kind: 'unknown' };
}

function problemsOf(checks) {
  return checks.filter(([ok]) => !ok).map(([, message]) => message);
}

const isDate = v => typeof v === 'string' && !Number.isNaN(Date.parse(v));
const isAttempt = v => Number.isInteger(v) && v >= 1 && v <= MAX_ATTEMPT;

function validateTaskRecord(record) {
  if (!record || typeof record !== 'object') return ['registro ausente ou não objeto'];
  return problemsOf([
    [typeof record.taskId === 'string' && TASK_ID.test(record.taskId), 'taskId fora do padrão task-<ms>-<sufixo>'],
    [typeof record.reqId === 'string' && record.reqId.length > 0, 'reqId ausente'],
    [typeof record.repo === 'string' && record.repo.length > 0, 'repo ausente'],
    [TASK_MODES.includes(record.mode), 'mode inválido'],
    [PRIORITIES.includes(record.priority), 'priority inválida'],
    [typeof record.prompt === 'string', 'prompt ausente'],
    [isDate(record.createdAt), 'createdAt inválido'],
    [TASK_STATUSES.includes(record.status), 'status inválido'],
    [typeof record.executionToken === 'string' && record.executionToken.startsWith('tok_'), 'executionToken ausente'],
    [record.completedAt === undefined || isDate(record.completedAt), 'completedAt inválido'],
    [!['completed', 'failed'].includes(record.status) || typeof record.completedAt === 'string', 'status final sem completedAt']
  ]);
}

function validateReceipt(receipt) {
  if (!receipt || typeof receipt !== 'object') return ['recibo ausente ou não objeto'];
  return problemsOf([
    [typeof receipt.receiptId === 'string' && /^rec_\d+$/.test(receipt.receiptId), 'receiptId fora do padrão rec_<ms>'],
    [typeof receipt.batchId === 'string' && /^BATCH-\d+$/.test(receipt.batchId), 'batchId inválido'],
    [receipt.taskId === null || (typeof receipt.taskId === 'string' && TASK_ID.test(receipt.taskId)), 'taskId inválido'],
    [receipt.reqId === null || typeof receipt.reqId === 'string', 'reqId inválido'],
    [receipt.role === null || ROLES.includes(receipt.role), 'role inválido'],
    [RECEIPT_STATUSES.includes(receipt.status), 'status inválido'],
    [isDate(receipt.timestamp), 'timestamp inválido'],
    [Number.isInteger(receipt.logSize) && receipt.logSize >= 0, 'logSize inválido'],
    [typeof receipt.acknowledgement === 'string', 'acknowledgement ausente']
  ]);
}

/** Registro c2f-hub-task/1 da fila isolada, com as transições de taskQueue.ts. */
function validateQueueTask(record) {
  if (!record || typeof record !== 'object') return ['registro ausente ou não objeto'];
  const status = record.status;
  const afterApproval = ['approved', 'claimed', 'completed', 'failed'].includes(status);
  const afterClaim = ['claimed', 'completed', 'failed'].includes(status);
  const finished = ['completed', 'failed'].includes(status);
  return problemsOf([
    [record.schema === TASK_SCHEMA, `schema diferente de ${TASK_SCHEMA}`],
    [typeof record.taskId === 'string' && TASK_ID.test(record.taskId), 'taskId fora do padrão task-<ms>-<sufixo>'],
    [typeof record.project === 'string' && PROJECT.test(record.project), 'project inválido'],
    [typeof record.repo === 'string' && PROJECT.test(record.repo), 'repo inválido'],
    [typeof record.reqId === 'string' && /^REQ-\d+$/.test(record.reqId), 'reqId inválido'],
    [typeof record.batchId === 'string' && /^BATCH-\d+$/.test(record.batchId), 'batchId inválido'],
    [isAttempt(record.attempt), 'attempt fora de 1..99'],
    [record.taskKey === buildTaskKey(record.project, record.reqId, record.batchId, record.attempt), 'taskKey não corresponde a projeto, REQ, lote e tentativa'],
    [record.attempt === 1 ? record.previousTaskId === null : typeof record.previousTaskId === 'string' && TASK_ID.test(record.previousTaskId), 'previousTaskId incoerente com a tentativa'],
    [TASK_MODES.includes(record.mode), 'mode inválido'],
    [PRIORITIES.includes(record.priority), 'priority inválida'],
    [typeof record.prompt === 'string' && record.prompt.trim() !== '', 'prompt ausente'],
    [QUEUE_TASK_STATUSES.includes(status), 'status inválido'],
    [isDate(record.createdAt), 'createdAt inválido'],
    [afterApproval ? !!record.approval && typeof record.approval.by === 'string' && isDate(record.approval.at) : record.approval === null, 'approval incoerente com o status'],
    [afterClaim ? !!record.claim && typeof record.claim.by === 'string' && isDate(record.claim.at) && typeof record.claim.token === 'string' : record.claim === null, 'claim incoerente com o status'],
    [finished ? isDate(record.completedAt) : record.completedAt === null, 'completedAt incoerente com o status'],
    [Array.isArray(record.receiptIds) && record.receiptIds.every(id => QUEUE_RECEIPT_ID.test(id)), 'receiptIds inválido'],
    [!finished || (Array.isArray(record.receiptIds) && record.receiptIds.length > 0), 'status final sem recibo do executor'],
    [Array.isArray(record.history) && record.history.length > 0 && record.history[0].event === 'dispatched', 'history sem dispatched inicial']
  ]);
}

/** Recibo c2f-hub-receipt/1 da fila isolada. */
function validateQueueReceipt(receipt) {
  if (!receipt || typeof receipt !== 'object') return ['recibo ausente ou não objeto'];
  return problemsOf([
    [receipt.schema === RECEIPT_SCHEMA, `schema diferente de ${RECEIPT_SCHEMA}`],
    [typeof receipt.receiptId === 'string' && QUEUE_RECEIPT_ID.test(receipt.receiptId), 'receiptId fora do padrão rec_<ms>_<hex>'],
    [typeof receipt.taskId === 'string' && TASK_ID.test(receipt.taskId), 'taskId inválido'],
    [typeof receipt.project === 'string' && PROJECT.test(receipt.project), 'project inválido'],
    [typeof receipt.reqId === 'string' && /^REQ-\d+$/.test(receipt.reqId), 'reqId inválido'],
    [typeof receipt.batchId === 'string' && /^BATCH-\d+$/.test(receipt.batchId), 'batchId inválido'],
    [isAttempt(receipt.attempt), 'attempt fora de 1..99'],
    [receipt.taskKey === buildTaskKey(receipt.project, receipt.reqId, receipt.batchId, receipt.attempt), 'taskKey não corresponde a projeto, REQ, lote e tentativa'],
    [ROLES.includes(receipt.role), 'role inválido'],
    [RECEIPT_STATUSES.includes(receipt.status), 'status inválido'],
    [isDate(receipt.timestamp), 'timestamp inválido'],
    [Number.isInteger(receipt.logSize) && receipt.logSize >= 0, 'logSize inválido'],
    [typeof receipt.acknowledgement === 'string', 'acknowledgement ausente']
  ]);
}

function correlationOf(source) {
  return { project: source.project, reqId: source.reqId, batchId: source.batchId, attempt: source.attempt };
}

/** O que o Hub quer dizer com o arquivo, no layout indicado. */
function contractMeaning(relPath, payload, layout = 'workspace') {
  const where = classifyHubPath(relPath, layout);
  if (where.kind === 'temp' || where.kind === 'lock') {
    return { ...where, valid: true, problems: [], event: 'internal' };
  }
  if (where.kind === 'queue-task') {
    const problems = validateQueueTask(payload);
    if (!problems.length && payload.taskKey !== where.taskKey) problems.push('taskKey do nome difere do conteúdo');
    const valid = problems.length === 0;
    return { ...where, valid, problems, event: valid ? `task-${payload.status}` : 'invalid', correlation: correlationOf(where) };
  }
  if (where.kind === 'queue-receipt') {
    const problems = validateQueueReceipt(payload);
    if (!problems.length && payload.taskKey !== where.taskKey) problems.push('taskKey da pasta difere do conteúdo');
    if (!problems.length && payload.receiptId !== where.receiptId) problems.push('receiptId do nome difere do conteúdo');
    const valid = problems.length === 0;
    return { ...where, valid, problems, event: valid ? `${payload.role}-${payload.status}` : 'invalid', correlation: correlationOf(where) };
  }
  if (where.kind === 'task') {
    const problems = validateTaskRecord(payload);
    return { ...where, valid: problems.length === 0, problems, event: problems.length ? 'invalid' : `task-${payload.status}` };
  }
  if (where.kind === 'role-receipt' || where.kind === 'canonical-receipt') {
    const problems = validateReceipt(payload);
    if (!problems.length && where.batchId !== payload.batchId) problems.push('batchId do nome difere do conteúdo');
    if (!problems.length && where.kind === 'role-receipt' && where.role !== payload.role) problems.push('role do nome difere do conteúdo');
    // O Hub grava o canônico sempre e o de papel só quando há role: um par descreve o mesmo evento.
    const event = problems.length ? 'invalid' : `${payload.role || 'unassigned'}-${payload.status}`;
    return { ...where, valid: problems.length === 0, problems, event, duplicateOfRoleReceipt: where.kind === 'canonical-receipt' && !!(payload && payload.role) };
  }
  return { ...where, valid: false, problems: ['caminho fora do contrato do Hub'], event: 'ignored' };
}

function normalizeOptions(options) {
  if (typeof options === 'boolean') return { enabled: options, root: '' };
  const opts = options || {};
  return { enabled: opts.enabled !== false, root: opts.root === undefined ? '' : opts.root };
}

/** Caminho como a extensão o enxerga: relativo à pasta aberta, ou null quando fica fora dela. */
function observedPathOf(relPath, root) {
  if (root === null) return null;
  return [...splitPath(root), ...splitPath(relPath)].join('/');
}

/** Glob da extensão: '**' + '/tasks/*.json' e '**' + '/completions/*.json' ('**' aceita zero pastas). */
function watcherGlobOf(observedPath) {
  const parts = splitPath(observedPath);
  const name = parts[parts.length - 1] || '';
  const dir = parts[parts.length - 2] || '';
  if (!/\.json$/.test(name)) return null;
  if (dir === 'tasks') return 'tasks';
  if (dir === 'completions') return 'completions';
  return null;
}

/**
 * Reprodução da observação da extensão 1.2.5, em quatro etapas separadas:
 * arquivo dentro da raiz observada, correspondência do glob, aceitação da política
 * (evaluateTaskEvent / evaluateCompletionEvent) e aviso realmente exibido na barra de status.
 * options: boolean (compatibilidade: observador ligado) ou { enabled, root }, em que root é a
 * pasta da raiz de gravação dentro da raiz observada ('' = a própria raiz; null = fora dela).
 */
function watcherObservation(relPath, payload, options) {
  const { enabled, root } = normalizeOptions(options);
  const observedPath = observedPathOf(relPath, root);
  const insideObservedRoot = observedPath !== null;
  const glob = insideObservedRoot ? watcherGlobOf(observedPath) : null;
  let policyAccepted = false;
  let label;
  if (glob === 'tasks' && payload && payload.status === 'dispatched') {
    policyAccepted = true;
    label = payload.reqId || splitPath(relPath).pop().slice(0, -5);
  }
  if (glob === 'completions' && payload && payload.status === 'success' && payload.role === 'executor') {
    policyAccepted = true;
    label = payload.batchId || splitPath(relPath).pop().replace(/-executor-receipt\.json$/, '');
  }
  const displayed = enabled && policyAccepted;
  const result = { observedPath, insideObservedRoot, globMatched: glob !== null, policyAccepted, displayed, notified: displayed };
  if (displayed) {
    result.kind = glob === 'tasks' ? 'task' : 'completion';
    result.label = label;
  }
  return result;
}

function hiddenReason(watcher, enabled) {
  if (!watcher.insideObservedRoot) return 'fora-da-raiz-observada';
  if (!watcher.globMatched) return 'padrao-nao-alcanca';
  if (!watcher.policyAccepted) return 'politica-ignora';
  if (!enabled) return 'observador-desligado';
  return null;
}

/**
 * Divergências entre observação e contrato para arquivos sintéticos.
 * options: { layout: 'workspace' | 'isolated', root, enabled }.
 */
function compareObservation(files, options = {}) {
  const layout = assertLayout(options.layout || 'workspace');
  const { enabled, root } = normalizeOptions(options);
  const relevant = RELEVANT_EVENTS[layout];
  const rows = files.map(({ path: relPath, payload }) => ({
    path: relPath,
    contract: contractMeaning(relPath, payload, layout),
    watcher: watcherObservation(relPath, payload, { enabled, root })
  }));
  const findings = [];
  const displayedByEvent = new Map();
  const keysByLabel = new Map();
  for (const row of rows) {
    const { contract, watcher } = row;
    if (watcher.displayed && !contract.valid) findings.push({ path: row.path, finding: 'notifica-arquivo-fora-do-contrato' });
    if (watcher.displayed && contract.valid) {
      const key = contract.kind === 'task' ? `task:${contract.reqId}`
        : contract.kind === 'queue-task' ? `task:${contract.taskKey}:${contract.event}`
          : `receipt:${contract.batchId}:${contract.event}`;
      displayedByEvent.set(key, (displayedByEvent.get(key) || 0) + 1);
      if (contract.correlation) {
        const labelKey = `${watcher.kind}:${watcher.label}`;
        if (!keysByLabel.has(labelKey)) keysByLabel.set(labelKey, new Set());
        keysByLabel.get(labelKey).add(contract.taskKey);
      }
    }
    if (contract.valid && relevant.has(contract.event) && !watcher.displayed) {
      const reason = hiddenReason(watcher, enabled);
      const finding = reason === 'politica-ignora' && POLICY_FINDINGS[contract.event] ? POLICY_FINDINGS[contract.event] : reason;
      findings.push({ path: row.path, finding, event: contract.event });
    }
  }
  for (const [key, count] of [...displayedByEvent].sort()) if (count > 1) findings.push({ event: key, finding: 'notificacao-duplicada', count });
  for (const [label, keys] of [...keysByLabel].sort()) {
    if (keys.size > 1) findings.push({ label, finding: 'rotulo-ambiguo', taskKeys: [...keys].sort() });
  }
  return { layout, rows, findings };
}

module.exports = {
  classifyHubPath, validateTaskRecord, validateReceipt, validateQueueTask, validateQueueReceipt,
  contractMeaning, watcherObservation, compareObservation, buildTaskKey, parseTaskKey,
  LAYOUTS, TASK_STATUSES, QUEUE_TASK_STATUSES, TASK_MODES, RECEIPT_STATUSES, ROLES, TASK_SCHEMA, RECEIPT_SCHEMA
};
