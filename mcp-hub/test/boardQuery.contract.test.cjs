// REQ-167 / BATCH-169: query_mdd_board against tools/mdd-client/contracts/board-v1/schema.json.
// The first tests use the frozen example and run everywhere. The last ones read the real
// `mdd board --json` and, like boardQuery.realCli.test.cjs, need C2F_BOARD_REAL_CLI=1.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { createBoardQuery, createCliBoardTransport, BOARD_CARD_FIELDS, BOARD_COLUMNS } = require('../dist/tools/boardQuery.js');
const { resolveMddCommand } = require('../dist/tools/skillFeedback.js');
const { violations } = require('./support/jsonSchema.cjs');

const WORKSPACE = path.resolve(__dirname, '..', '..');
const CLIENT = path.join(WORKSPACE, 'tools', 'mdd-client');
const schema = JSON.parse(fs.readFileSync(path.join(CLIENT, 'contracts', 'board-v1', 'schema.json'), 'utf8'));
const frozen = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'board-v1', 'example.json'), 'utf8'));
const GOVERNANCE = ['agent_homologation_rejected', 'homologation_negated_in_text', 'ambiguous_homologation_attribution', 'review_status_without_decision'];
const opts = { skip: process.env.C2F_BOARD_REAL_CLI === '1' ? false : 'set C2F_BOARD_REAL_CLI=1 to validate the real mdd board' };

const clone = (value) => JSON.parse(JSON.stringify(value));
const codes = (cards) => new Set(cards.flatMap((card) => card.alerts.map((alert) => alert.code)));

function assertConforms(value, node = schema) {
  assert.deepEqual(violations(schema, value, node), []);
}

/** Every piece of the Hub response that comes from the board keeps the shape of the contract. */
function assertHubConforms(res) {
  for (const card of res.cards) assertConforms(card, schema.$defs.card);
  for (const project of res.projects) {
    for (const alert of project.alerts) assertConforms(alert, schema.$defs.alert);
    if (project.root !== null) assertConforms(project.root, schema.$defs.project.properties.root);
  }
  assertConforms(res.columns, schema.properties.columns);
  assertConforms(res.generated_at, schema.properties.generated_at);
  if (res.read_status !== null) assertConforms(res.read_status, schema.properties.read_status);
  assertConforms(res.warnings, schema.properties.warnings);
}

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-board-contract-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** A Hub over a fixed document, with the projects the document declares. */
function hubOver(t, doc, limits = {}) {
  const dir = tempDir(t);
  const projects = Object.fromEntries(doc.projects.map((p) => [p.id, { root: dir, organization: 'org' }]));
  const board = createBoardQuery({ projects, transport: async () => clone(doc), ...limits });
  return (extra = {}) => board.query({ organization: 'org', projects: Object.keys(projects), fields: [...BOARD_CARD_FIELDS], limit: 100, ...extra });
}

test('the test checker reports violations and refuses unknown keywords', () => {
  assertConforms(frozen);
  const broken = clone(frozen);
  broken.cards[0].alerts.push({ code: 'not_a_code' });
  broken.cards[1].extra = 1;
  delete broken.cards[2].alerts;
  broken.totals.DONE = -1;
  assert.equal(violations(schema, broken).length, 4);
  assert.throws(() => violations({ minItems: 1 }, []), /not supported/);
});

test('Hub constants match the contract', () => {
  assert.deepEqual([...BOARD_COLUMNS], schema.properties.columns.const);
  assert.deepEqual([...BOARD_CARD_FIELDS].sort(), Object.keys(schema.$defs.card.properties).sort());
});

test('a payload without the REQ-167 fields still works and is not declared complete', async (t) => {
  assert.ok(!('read_status' in frozen) && !('warnings' in frozen));
  const res = await hubOver(t, frozen)();
  assertHubConforms(res);
  assert.deepEqual(res.cards, frozen.cards);
  assert.equal(res.read_status, null);
  assert.deepEqual(res.warnings, []);
  assert.deepEqual([res.warnings_total, res.warnings_truncated], [0, false]);
  assert.ok(res.projects.every((p) => p.root === null));
});

test('a partial read reaches the caller whole and invalidates the cursor when it changes', async (t) => {
  const doc = clone(frozen);
  const warning = { project_id: 'alpha', severity: 'failure', code: 'unreadable_document', path: 'implementation/batch-900.md', detail: 'encoding' };
  Object.assign(doc, { read_status: 'partial', warnings: [warning] });
  doc.projects.forEach((p, i) => { p.root = { path_index: i, memory_dir: 'memory' }; });
  assertConforms(doc);
  const res = await hubOver(t, doc)();
  assertHubConforms(res);
  assert.equal(res.read_status, 'partial');
  assert.deepEqual(res.warnings, [warning]);
  assert.deepEqual([res.warnings_total, res.warnings_truncated], [1, false]);
  assert.deepEqual(res.projects.map((p) => p.root.path_index), [0, 1]);

  const complete = await hubOver(t, { ...doc, read_status: 'complete', warnings: [] })({ limit: 2 });
  await assert.rejects(hubOver(t, doc)({ limit: 2, cursor: complete.page.next_cursor }), (err) => err.code === 'stale_cursor');
});

// 700 warnings of the largest detail used to fail with response_too_large at the default 256 KiB.
function manyWarnings(count, failures) {
  const doc = clone(frozen);
  doc.read_status = failures > 0 ? 'partial' : 'complete';
  doc.warnings = Array.from({ length: count }, (_, i) => ({ project_id: 'alpha', severity: 'warning', code: 'frontmatter_errors',
    path: `implementation/batch-${1000 + i}.md`, detail: 'Unsupported value: '.padEnd(160, 'x') }));
  // Failures at the end of the list: the ones a plain cut would lose.
  doc.warnings.splice(count - failures, failures, ...Array.from({ length: failures }, (_, i) => ({ project_id: 'beta',
    severity: 'failure', code: 'unreadable_document', path: `implementation/batch-${9000 + i}.md`, detail: 'io' })));
  assertConforms(doc);
  return doc;
}
const bytes = (res) => Buffer.byteLength(JSON.stringify(res));

test('many warnings are cut with failures first, and the cards still come', async (t) => {
  const doc = manyWarnings(2000, 3);
  const res = await hubOver(t, doc)();
  assertHubConforms(res);
  assert.ok(bytes(res) <= 256 * 1024);
  assert.deepEqual(res.cards, frozen.cards);
  assert.equal(res.read_status, 'partial');
  assert.deepEqual([res.warnings.length, res.warnings_total, res.warnings_truncated], [100, 2000, true]);
  assert.deepEqual(res.warnings, [...doc.warnings.slice(-3), ...doc.warnings.slice(0, 97)]);
  assert.deepEqual((await hubOver(t, doc)()).warnings, res.warnings);
});

test('warnings give way to cards under a small byte limit, on every page', async (t) => {
  const doc = manyWarnings(2000, 2000);
  const query = hubOver(t, doc, { maxResponseBytes: 6000 });
  const cards = [];
  let cursor;
  do {
    const res = await query(cursor ? { cursor } : {});
    assertHubConforms(res);
    assert.ok(bytes(res) <= 6000);
    // Even with the list cut, the read is still declared partial and the total is right.
    assert.deepEqual([res.read_status, res.warnings_total, res.warnings_truncated], ['partial', 2000, true]);
    cards.push(...res.cards);
    cursor = res.page.next_cursor;
  } while (cursor);
  assert.deepEqual(cards, frozen.cards);
});

test('a card that fits only without warnings is returned, not refused', async (t) => {
  const doc = manyWarnings(50, 1);
  doc.cards[0].title = 'x'.repeat(3000);
  const args = { fields: ['title'], limit: 1 };
  const alone = bytes(await hubOver(t, { ...doc, warnings: [] })(args));
  const limit = alone + 60; // Room for the counters, not for a warning.
  const res = await hubOver(t, doc, { maxResponseBytes: limit })(args);
  assert.equal(res.cards.length, 1);
  assert.deepEqual([res.read_status, res.warnings, res.warnings_total, res.warnings_truncated], ['partial', [], 50, true]);
});

test('response_too_large names the real cause', async (t) => {
  const limits = { maxResponseBytes: 6000 };
  const bigCard = manyWarnings(50, 1);
  bigCard.cards[0].title = 'x'.repeat(7000);
  await assert.rejects(hubOver(t, bigCard, limits)(), (err) => err.code === 'response_too_large' && /a single card/.test(err.message));
  const bigProject = manyWarnings(50, 1);
  bigProject.projects[0].alerts = Array.from({ length: 200 }, (_, i) => ({ code: 'frontmatter_errors', detail: `implementation/batch-${i}.md` }));
  await assert.rejects(hubOver(t, bigProject, limits)(), (err) => err.code === 'response_too_large'
    && /projects and their alerts/.test(err.message) && !/card/.test(err.message));
});

test('a board that lost alerts or invents a column or envelope is refused, never shown as clean', async (t) => {
  const cases = {
    'card without alerts': (doc) => { delete doc.cards[0].alerts; },
    'alert without code': (doc) => { doc.cards[0].alerts = [{ detail: 'x' }]; },
    'project without alerts': (doc) => { delete doc.projects[0].alerts; },
    'unknown column': (doc) => { doc.cards[0].column = 'HOMOLOGATED'; },
    'missing column': (doc) => { delete doc.cards[0].column; },
    'unknown read_status': (doc) => { doc.read_status = 'ok'; },
    'warnings not a list': (doc) => { doc.warnings = {}; }
  };
  for (const [name, mutate] of Object.entries(cases)) {
    const doc = clone(frozen);
    mutate(doc);
    assert.notDeepEqual(violations(schema, doc), [], name);
    await assert.rejects(hubOver(t, doc)(), (err) => err.code === 'invalid_board_output', name);
  }
});

function realBoard(t, names) {
  const dir = tempDir(t);
  const projects = {};
  for (const name of names) {
    projects[name] = { root: path.join(dir, name), organization: 'org' };
    fs.cpSync(path.join(CLIENT, 'tests', 'fixtures', 'board', name), projects[name].root, { recursive: true });
  }
  const cli = createCliBoardTransport({ command: resolveMddCommand(WORKSPACE) });
  const raw = [];
  const board = createBoardQuery({
    projects, timeoutMs: 60000,
    transport: async (request) => { const doc = await cli(request); raw.push(clone(doc)); return doc; }
  });
  const query = () => board.query({ organization: 'org', projects: names, fields: [...BOARD_CARD_FIELDS], limit: 100 });
  return { projects, raw, query };
}

test('real CLI: payload and Hub response conform, governance alerts intact', opts, async (t) => {
  const { raw, query } = realBoard(t, ['alpha', 'gamma', 'home']);
  const res = await query();
  assertConforms(raw[0]);
  assertHubConforms(res);
  assert.equal(raw[0].read_status, 'complete');
  assert.equal(res.read_status, 'complete');
  assert.deepEqual(res.cards, raw[0].cards);
  assert.deepEqual(res.projects.map((p) => [p.alerts, p.root]), raw[0].projects.map((p) => [p.alerts, p.root]));
  const seen = codes(res.cards);
  for (const code of GOVERNANCE) assert.ok(seen.has(code), code);
  // Approval is never inferred: DONE carries its human evidence.
  assert.ok(res.cards.filter((c) => c.column === 'DONE').every((c) => c.homologation_evidence.length > 0));
});

test('real CLI: a degraded read is declared by the client and by the Hub', opts, async (t) => {
  const { projects, raw, query } = realBoard(t, ['alpha']);
  const before = await query();
  const batches = path.join(projects.alpha.root, 'memory', 'implementation');
  fs.writeFileSync(path.join(batches, 'batch-900.md'), Buffer.from([0x23, 0x20, 0xff, 0xfe, 0x0a]));
  fs.writeFileSync(path.join(batches, 'batch-901.md'), '---\nid: "BATCH-901"\nid: "BATCH-901"\nstatus: "planned"\n---\n# BATCH-901\n');
  const res = await query();
  assertConforms(raw[1]);
  assertHubConforms(res);
  assert.equal(res.read_status, 'partial');
  assert.deepEqual(res.warnings, raw[1].warnings);
  assert.deepEqual(res.warnings.map((w) => [w.severity, w.code, w.path]), [
    ['failure', 'unreadable_document', 'implementation/batch-900.md'],
    ['warning', 'frontmatter_errors', 'implementation/batch-901.md']
  ]);
  // The readable cards are still there, unchanged.
  assert.deepEqual(res.cards.filter((c) => c.id !== 'BATCH-901'), before.cards);
  assert.ok(!JSON.stringify(res).includes(path.basename(path.dirname(projects.alpha.root))));
});
