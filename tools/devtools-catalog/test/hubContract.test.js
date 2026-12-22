'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const hub = require('../src/hubContract');

const ROOT = path.resolve(__dirname, '..');
const readExample = name => JSON.parse(fs.readFileSync(path.join(ROOT, 'examples', 'hub', name), 'utf8')).files;
const EVENTS = readExample('synthetic-events.json');
const QUEUE = readExample('synthetic-isolated-queue.json');
const EXTENSION_POLICY = path.resolve(ROOT, '..', '..', 'vscode-extension', 'out', 'hubTaskWatcherPolicy.js');
const snap = n => QUEUE.find(f => f.snapshot.startsWith(`${n} `));

// ---------- Diretório histórico (layout 'workspace') ----------

test('exemplos sintéticos seguem o contrato real do Hub', () => {
  const valid = EVENTS.filter(e => e.path !== 'completions/notes.json');
  for (const { path: p, payload } of valid) {
    const meaning = hub.contractMeaning(p, payload);
    assert.equal(meaning.valid, true, `${p}: ${meaning.problems.join(', ')}`);
  }
  assert.equal(hub.contractMeaning('completions/notes.json', EVENTS.at(-1).payload).event, 'ignored');
  assert.deepEqual(hub.classifyHubPath('tasks/archive/REQ-899.json'), { kind: 'task', archived: true, reqId: 'REQ-899' });
  assert.equal(hub.contractMeaning('completions/BATCH-900-receipt.json', EVENTS[3].payload).duplicateOfRoleReceipt, true);
});

test('validação rejeita registros incompletos', () => {
  const task = { ...EVENTS[0].payload };
  delete task.executionToken;
  assert.ok(hub.validateTaskRecord(task).includes('executionToken ausente'));
  assert.ok(hub.validateTaskRecord({ ...EVENTS[0].payload, status: 'completed' }).includes('status final sem completedAt'));
  assert.ok(hub.validateReceipt({ ...EVENTS[2].payload, role: 'curador' }).includes('role inválido'));
  const mismatch = hub.contractMeaning('completions/BATCH-999-executor-receipt.json', EVENTS[2].payload);
  assert.deepEqual(mismatch.problems, ['batchId do nome difere do conteúdo']);
});

test('observação da extensão diverge do contrato do Hub (diretório histórico)', () => {
  const { findings } = hub.compareObservation(EVENTS);
  assert.deepEqual(findings, [
    { path: 'completions/BATCH-901-receipt.json', finding: 'conclusao-sem-papel-nao-notificada', event: 'unassigned-success' },
    { path: 'completions/BATCH-902-executor-receipt.json', finding: 'falha-do-executor-nao-notificada', event: 'executor-failed' },
    { path: 'completions/notes.json', finding: 'notifica-arquivo-fora-do-contrato' },
    { event: 'receipt:BATCH-900:executor-success', finding: 'notificacao-duplicada', count: 2 }
  ]);
  assert.equal(hub.watcherObservation('tasks/archive/REQ-899.json', EVENTS[1].payload).notified, false);
  assert.equal(hub.watcherObservation('tasks/archive/REQ-899.json', EVENTS[1].payload).globMatched, false);
  assert.equal(hub.watcherObservation('tasks/REQ-900.json', EVENTS[0].payload, false).notified, false);
});

test('diretório histórico fora da raiz observada: nada exibido, eventos relevantes marcados', () => {
  const { findings, rows } = hub.compareObservation(EVENTS, { root: null });
  assert.ok(rows.every(r => !r.watcher.displayed && !r.watcher.insideObservedRoot));
  assert.deepEqual(findings.map(f => [f.path, f.finding]), [
    ['tasks/REQ-900.json', 'fora-da-raiz-observada'],
    ['completions/BATCH-900-executor-receipt.json', 'fora-da-raiz-observada'],
    ['completions/BATCH-900-receipt.json', 'fora-da-raiz-observada'],
    ['completions/BATCH-901-receipt.json', 'fora-da-raiz-observada'],
    ['completions/BATCH-902-executor-receipt.json', 'fora-da-raiz-observada']
  ]);
});

// ---------- Fila isolada (layout 'isolated', C2F_HUB_QUEUE_DIR) ----------

test('fila isolada: exemplos sintéticos seguem c2f-hub-task/1 e c2f-hub-receipt/1', () => {
  for (const { snapshot, path: p, payload } of QUEUE) {
    const meaning = hub.contractMeaning(p, payload, 'isolated');
    if (snapshot.startsWith('13 ')) {
      assert.equal(meaning.valid, false, snapshot);
      continue;
    }
    assert.equal(meaning.valid, true, `${snapshot}: ${meaning.problems.join(', ')}`);
  }
  assert.deepEqual(hub.classifyHubPath(snap(10).path, 'isolated'),
    { kind: 'queue-task', taskKey: 'demo__REQ-911__BATCH-911__a2', project: 'demo', reqId: 'REQ-911', batchId: 'BATCH-911', attempt: 2 });
  assert.equal(hub.classifyHubPath(snap(4).path, 'isolated').receiptId, 'rec_1765703600000_0a1b2c3d4e5f');
  assert.equal(hub.contractMeaning(snap(11).path, null, 'isolated').event, 'internal');
  assert.equal(hub.contractMeaning(snap(12).path, null, 'isolated').kind, 'temp');
  assert.deepEqual(hub.contractMeaning(snap(4).path, snap(4).payload, 'isolated').correlation,
    { project: 'demo', reqId: 'REQ-910', batchId: 'BATCH-910', attempt: 1 });
  // Layout histórico não reconhece a fila isolada e vice-versa.
  assert.equal(hub.classifyHubPath(snap(4).path).kind, 'unknown');
  assert.equal(hub.classifyHubPath('completions/BATCH-900-receipt.json', 'isolated').kind, 'unknown');
  assert.throws(() => hub.classifyHubPath('tasks/x.json', 'outro'), /layout desconhecido/);
});

test('fila isolada: status approved e claimed exigem aprovação e reivindicação coerentes', () => {
  const approved = snap(2).payload;
  const claimed = snap(3).payload;
  assert.deepEqual(hub.validateQueueTask(approved), []);
  assert.deepEqual(hub.validateQueueTask(claimed), []);
  assert.ok(hub.validateQueueTask({ ...approved, approval: null }).includes('approval incoerente com o status'));
  assert.ok(hub.validateQueueTask({ ...claimed, claim: null }).includes('claim incoerente com o status'));
  assert.ok(hub.validateQueueTask({ ...approved, claim: claimed.claim }).includes('claim incoerente com o status'));
  assert.ok(hub.validateQueueTask({ ...snap(1).payload, status: 'running' }).includes('status inválido'));
  assert.ok(hub.validateQueueTask({ ...snap(5).payload, receiptIds: [] }).includes('status final sem recibo do executor'));
  assert.ok(hub.validateQueueTask({ ...snap(10).payload, previousTaskId: null }).includes('previousTaskId incoerente com a tentativa'));
  assert.ok(hub.validateQueueTask({ ...snap(1).payload, attempt: 2 }).includes('taskKey não corresponde a projeto, REQ, lote e tentativa'));
  const wrongName = hub.contractMeaning('tasks/demo__REQ-910__BATCH-910__a9.json', snap(1).payload, 'isolated');
  assert.deepEqual(wrongName.problems, ['taskKey do nome difere do conteúdo']);
});

test('fila isolada: recibos imutáveis por tarefa e tentativa', () => {
  const receipt = snap(4).payload;
  assert.deepEqual(hub.validateQueueReceipt(receipt), []);
  assert.ok(hub.validateQueueReceipt({ ...receipt, receiptId: 'rec_1765703600000' }).includes('receiptId fora do padrão rec_<ms>_<hex>'));
  assert.ok(hub.validateQueueReceipt({ ...receipt, role: null }).includes('role inválido'));
  assert.ok(hub.validateQueueReceipt({ ...receipt, attempt: 2 }).includes('taskKey não corresponde a projeto, REQ, lote e tentativa'));
  const otherDir = hub.contractMeaning('receipts/demo__REQ-911__BATCH-911__a1/rec_1765703600000_0a1b2c3d4e5f.json', receipt, 'isolated');
  assert.deepEqual(otherDir.problems, ['taskKey da pasta difere do conteúdo']);
  const otherName = hub.contractMeaning('receipts/demo__REQ-910__BATCH-910__a1/rec_1_ab.json', receipt, 'isolated');
  assert.deepEqual(otherName.problems, ['receiptId do nome difere do conteúdo']);
});

test('fila isolada dentro da raiz observada: o que casa, o que a política aceita e o que é exibido', () => {
  const { findings, rows } = hub.compareObservation(QUEUE, { layout: 'isolated', root: 'hub-queue' });
  const shown = rows.filter(r => r.watcher.displayed).map(r => [r.path, r.watcher.label]);
  assert.deepEqual(shown, [
    ['tasks/demo__REQ-910__BATCH-910__a1.json', 'REQ-910'],
    ['tasks/outro__REQ-910__BATCH-910__a1.json', 'REQ-910'],
    ['tasks/demo__REQ-911__BATCH-911__a2.json', 'REQ-911'],
    ['tasks/notas.json', 'REQ-999']
  ]);
  const receiptRow = rows.find(r => r.path === snap(4).path);
  assert.deepEqual([receiptRow.watcher.insideObservedRoot, receiptRow.watcher.globMatched, receiptRow.watcher.displayed], [true, false, false]);
  const approvedRow = rows[1];
  assert.deepEqual([approvedRow.watcher.globMatched, approvedRow.watcher.policyAccepted, approvedRow.watcher.displayed], [true, false, false]);
  assert.deepEqual(findings, [
    { path: snap(2).path, finding: 'aprovacao-nao-exibida', event: 'task-approved' },
    { path: snap(3).path, finding: 'reivindicacao-nao-exibida', event: 'task-claimed' },
    { path: snap(4).path, finding: 'padrao-nao-alcanca', event: 'executor-success' },
    { path: snap(8).path, finding: 'padrao-nao-alcanca', event: 'executor-failed' },
    { path: 'tasks/notas.json', finding: 'notifica-arquivo-fora-do-contrato' },
    { label: 'task:REQ-910', finding: 'rotulo-ambiguo', taskKeys: ['demo__REQ-910__BATCH-910__a1', 'outro__REQ-910__BATCH-910__a1'] }
  ]);
});

test('fila isolada fora da raiz observada: nenhum aviso, inclusive indevido', () => {
  const { findings, rows } = hub.compareObservation(QUEUE, { layout: 'isolated', root: null });
  assert.ok(rows.every(r => r.watcher.observedPath === null && !r.watcher.displayed));
  assert.ok(findings.every(f => f.finding === 'fora-da-raiz-observada'));
  assert.deepEqual(findings.map(f => f.event), [
    'task-dispatched', 'task-approved', 'task-claimed', 'executor-success', 'task-dispatched', 'executor-failed', 'task-dispatched'
  ]);
});

test('avisos indevidos: trava, temporário e observador desligado nunca exibem', () => {
  for (const n of [11, 12]) {
    const w = hub.watcherObservation(snap(n).path, snap(n).payload, { root: 'hub-queue' });
    assert.deepEqual([w.globMatched, w.displayed], [false, false], snap(n).snapshot);
  }
  const off = hub.compareObservation(QUEUE, { layout: 'isolated', root: 'hub-queue', enabled: false });
  assert.ok(off.rows.every(r => !r.watcher.displayed));
  assert.deepEqual(off.findings.filter(f => f.finding === 'observador-desligado').map(f => f.path),
    [snap(1).path, snap(7).path, snap(10).path]);
  assert.equal(hub.watcherObservation('hub-queue/tasks/x.json', { status: 'dispatched' }, { root: '' }).observedPath, 'hub-queue/tasks/x.json');
});

test('paridade com a política compilada da extensão (módulo puro, sem vscode)', { skip: !fs.existsSync(EXTENSION_POLICY) }, () => {
  const source = fs.readFileSync(EXTENSION_POLICY, 'utf8');
  assert.doesNotMatch(source, /require\(["']vscode["']\)/);
  const policy = require(EXTENSION_POLICY);
  const cases = [...EVENTS, ...QUEUE.filter(f => f.payload)];
  for (const { path: p, payload } of cases) {
    const ours = hub.watcherObservation(p, payload);
    const dir = p.split('/').at(-2);
    if (dir === 'tasks') assert.equal(policy.evaluateTaskEvent(true, payload).shouldHandle, ours.policyAccepted, p);
    if (dir === 'completions') assert.equal(policy.evaluateCompletionEvent(true, payload).shouldHandle, ours.policyAccepted, p);
  }
  for (const status of ['approved', 'claimed']) assert.equal(policy.evaluateTaskEvent(true, { status }).shouldHandle, false, status);
  assert.equal(policy.parseHubPayload('{ quebrado'), undefined);
});
