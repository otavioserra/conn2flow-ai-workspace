// REQ-110 / BATCH-112 (front G): read-only MDD board query adapter.
// Uses a fake `mdd board` CLI over the frozen mdd-board/v1 example (test/fixtures/board-v1),
// disposable roots and a disposable queue. No Python, no real queue, no network.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { McpServer } = require('../dist/server.js');
const { createBoardQuery, createCliBoardTransport, BOARD_QUERY_SCHEMA } = require('../dist/tools/boardQuery.js');

const FIXTURE = path.join(__dirname, 'fixtures', 'board-v1', 'example.json');
const FIXTURE_SHA256 = '6da514246a47d14f595864bba4b99c9dac7935d7320e180f01318a085afcbe08';
const example = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));

const FAKE_CLI = `
const fs = require('node:fs');
const path = require('node:path');
const [mode, logFile, fixture, ...argv] = process.argv.slice(2);
fs.appendFileSync(logFile, JSON.stringify(argv) + '\\n');
if (mode === 'hang') { setInterval(() => {}, 1000); return; }
if (mode === 'fail') { process.stderr.write('Traceback: C:/secret/server/path/memory/x.md'); process.exit(3); }
if (mode === 'garbage') { process.stdout.write('not json'); process.exit(0); }
const board = JSON.parse(fs.readFileSync(fixture, 'utf8'));
const roots = []; for (let i = 0; i < argv.length; i++) if (argv[i] === '--path') roots.push(argv[++i]);
const names = roots.map((r) => path.basename(r));
board.projects = names.map((n) => board.projects.find((p) => p.id === n) || { id: n, name: n, revision: null, documents: 0, ignored: 0, alerts: [] });
board.cards = board.cards.filter((c) => names.includes(c.project_id));
if (mode === 'v2') board.schema = 'mdd-board/v2';
if (mode === 'leak') { board.cards[0].title = 'see ' + roots[0] + ' and C:\\\\Users\\\\someone\\\\secret.txt'; board.cards[0].summary = 'cat /home/otavio/.ssh/id'; }
process.stdout.write(JSON.stringify(board, null, 2));
`;

function snapshotTree(dir) {
  const out = {};
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        const stat = fs.statSync(full);
        out[path.relative(dir, full)] = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex') + ':' + stat.mtimeMs;
      }
    }
  };
  walk(dir);
  return out;
}

function sandbox(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-board-query-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const script = path.join(dir, 'fake-mdd.cjs');
  fs.writeFileSync(script, FAKE_CLI);
  const logFile = path.join(dir, 'argv.log');
  const roots = {};
  for (const [org, name] of [['org-a', 'alpha'], ['org-a', 'beta'], ['org-b', 'gamma']]) {
    const root = path.join(dir, 'projects', org, name);
    fs.mkdirSync(path.join(root, 'memory'), { recursive: true });
    fs.writeFileSync(path.join(root, 'memory', 'README.md'), `# ${name}\n`);
    roots[name] = { root, organization: org };
  }
  const command = (mode) => [process.execPath, script, mode, logFile, FIXTURE];
  const config = (mode = 'ok', extra = {}) => ({
    projects: roots,
    transport: createCliBoardTransport({ command: command(mode) }),
    ...extra
  });
  const calls = () => fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : [];
  return { dir, roots, config, calls };
}

async function rejectsCode(promise, code) {
  await assert.rejects(promise, (err) => {
    assert.equal(err.code, code, err.message);
    return true;
  });
}

async function pageAll(board, args) {
  const pages = [];
  let cursor;
  do {
    const page = await board.query({ ...args, ...(cursor ? { cursor } : {}) });
    pages.push(page);
    cursor = page.page.next_cursor;
  } while (cursor);
  return pages;
}

test('fixture is the frozen BATCH-111 example', () => {
  const sha = crypto.createHash('sha256').update(fs.readFileSync(FIXTURE)).digest('hex');
  assert.equal(sha, FIXTURE_SHA256);
  assert.equal(example.schema, 'mdd-board/v1');
});

test('default server keeps the tool list and refuses query_mdd_board', async () => {
  const server = new McpServer();
  const list = await server.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  assert.ok(!list.result.tools.some((tool) => tool.name === 'query_mdd_board'));
  const call = await server.handleRequest({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'query_mdd_board', arguments: {} } });
  assert.equal(call.error.code, -32601);
});

test('test server exposes a closed input schema', async (t) => {
  const { config } = sandbox(t);
  const server = new McpServer({ boardQuery: config() });
  const list = await server.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  const tool = list.result.tools.find((item) => item.name === 'query_mdd_board');
  assert.ok(tool);
  assert.equal(tool.inputSchema.additionalProperties, false);
  assert.deepEqual(tool.inputSchema.required, ['organization', 'projects']);
  for (const forbidden of ['path', 'root', 'command', 'args', 'repoPath']) {
    assert.ok(!(forbidden in tool.inputSchema.properties), forbidden);
  }
});

test('equivalence: paged full-field result equals the frozen CLI example', async (t) => {
  const { roots, config, calls } = sandbox(t);
  const board = createBoardQuery(config('ok', { maxPageSize: 4 }));
  const pages = await pageAll(board, { organization: 'org-a', projects: ['alpha', 'beta'], fields: Object.keys(example.cards[0]), limit: 50 });
  assert.equal(pages.length, Math.ceil(example.cards.length / 4));
  const cards = pages.flatMap((page) => page.cards);
  assert.deepEqual(cards, example.cards);
  const first = pages[0];
  assert.equal(first.schema, BOARD_QUERY_SCHEMA);
  assert.equal(first.source_schema, 'mdd-board/v1');
  assert.equal(first.read_only, true);
  assert.equal(first.generated_at, example.generated_at);
  assert.equal(first.total_cards, example.cards.length);
  for (const column of [...example.columns, 'PENDING']) {
    assert.equal(first.totals[column], example.totals[column], column);
  }
  assert.deepEqual(first.projects.map((p) => [p.key, p.board_project_id, p.documents]), example.projects.map((p) => [p.id, p.id, p.documents]));
  assert.ok(pages.every((page) => page.privacy_redactions === 0 && page.snapshot === first.snapshot));
  // The server alone chose executable and argv: fixed subcommand plus authorized roots.
  for (const argv of calls()) {
    assert.deepEqual(argv, ['board', '--json', '--path', roots.alpha.root, '--path', roots.beta.root]);
  }
});

test('equivalence per project, filters and default fields', async (t) => {
  const { config, calls } = sandbox(t);
  const board = createBoardQuery(config());
  const beta = await board.query({ organization: 'org-a', projects: ['beta'], fields: Object.keys(example.cards[0]) });
  assert.deepEqual(beta.cards, example.cards.filter((card) => card.project_id === 'beta'));
  assert.deepEqual(calls().at(-1).filter((a) => a !== '--path').slice(2).map((r) => path.basename(r)), ['beta']);

  const done = await board.query({ organization: 'org-a', projects: ['alpha', 'beta'], columns: ['DONE', 'PENDING'], kinds: ['batch'], limit: 100 });
  const expected = example.cards.filter((c) => (c.column === 'DONE' || c.column === null) && c.kind === 'batch');
  assert.deepEqual(done.cards.map((c) => c.card_id), expected.map((c) => c.card_id));
  assert.deepEqual(Object.keys(done.cards[0]), ['card_id', 'project_id', 'kind', 'id', 'title', 'column', 'raw_status', 'alerts']);

  const slim = await board.query({ organization: 'org-a', projects: ['alpha'], fields: ['column'] });
  assert.deepEqual(Object.keys(slim.cards[0]), ['card_id', 'column']);
});

test('authorization is denied by default and never reaches the transport', async (t) => {
  const { config, calls } = sandbox(t);
  const board = createBoardQuery(config());
  await rejectsCode(board.query({ organization: 'org-a', projects: ['unknown'] }), 'project_not_authorized');
  await rejectsCode(board.query({ organization: 'org-b', projects: ['alpha'] }), 'project_not_authorized');
  await rejectsCode(board.query({ organization: 'org-a', projects: ['alpha', 'gamma'] }), 'project_not_authorized');
  await rejectsCode(board.query({ organization: 'org-a', projects: ['C:/Windows'] }), 'invalid_arguments');
  await rejectsCode(board.query({ organization: 'org-a', projects: ['../alpha'] }), 'invalid_arguments');
  await rejectsCode(board.query({ organization: 'org-a', projects: ['constructor'] }), 'project_not_authorized');
  await rejectsCode(board.query({ organization: 'org-a', projects: ['__proto__'] }), 'invalid_arguments');
  for (const extra of [{ path: 'C:/' }, { root: '/etc' }, { command: 'calc' }, { args: ['--x'] }]) {
    await rejectsCode(board.query({ organization: 'org-a', projects: ['alpha'], ...extra }), 'invalid_arguments');
  }
  await rejectsCode(board.query({ projects: ['alpha'] }), 'invalid_arguments');
  await rejectsCode(board.query({ organization: 'org-a', projects: [] }), 'invalid_arguments');
  await rejectsCode(board.query({ organization: 'org-a', projects: ['alpha'], fields: ['body'] }), 'invalid_arguments');
  assert.equal(calls().length, 0);
});

test('organizations are isolated', async (t) => {
  const { roots, config, calls } = sandbox(t);
  const board = createBoardQuery(config());
  const gamma = await board.query({ organization: 'org-b', projects: ['gamma'] });
  assert.deepEqual(gamma.projects.map((p) => p.key), ['gamma']);
  assert.equal(gamma.total_cards, 0);
  const text = JSON.stringify(gamma);
  assert.ok(!text.includes('alpha') && !text.includes('beta'));
  assert.deepEqual(calls(), [['board', '--json', '--path', roots.gamma.root]]);
});

test('a board that returns foreign cards is rejected', async (t) => {
  const { roots } = sandbox(t);
  const board = createBoardQuery({ projects: roots, transport: async () => JSON.parse(JSON.stringify(example)) });
  await rejectsCode(board.query({ organization: 'org-a', projects: ['alpha'] }), 'invalid_board_output');
});

test('timeout kills the transport', async (t) => {
  const { config } = sandbox(t);
  const board = createBoardQuery(config('hang', { timeoutMs: 300 }));
  const started = Date.now();
  await rejectsCode(board.query({ organization: 'org-a', projects: ['alpha'] }), 'timeout');
  assert.ok(Date.now() - started < 5000);
  const never = createBoardQuery({ projects: sandbox(t).roots, timeoutMs: 100, transport: () => new Promise(() => {}) });
  await rejectsCode(never.query({ organization: 'org-a', projects: ['alpha'] }), 'timeout');
});

test('incompatible versions and broken output are refused', async (t) => {
  const { config } = sandbox(t);
  await rejectsCode(createBoardQuery(config('v2')).query({ organization: 'org-a', projects: ['alpha'] }), 'incompatible_board_version');
  await rejectsCode(createBoardQuery(config()).query({ schema_version: 'mdd-board-query/v2', organization: 'org-a', projects: ['alpha'] }), 'incompatible_query_version');
  const ok = await createBoardQuery(config()).query({ schema_version: BOARD_QUERY_SCHEMA, organization: 'org-a', projects: ['alpha'] });
  assert.equal(ok.schema, BOARD_QUERY_SCHEMA);
  await rejectsCode(createBoardQuery(config('garbage')).query({ organization: 'org-a', projects: ['alpha'] }), 'invalid_board_output');
  const failure = createBoardQuery(config('fail')).query({ organization: 'org-a', projects: ['alpha'] });
  await assert.rejects(failure, (err) => {
    assert.equal(err.code, 'transport_failed');
    assert.ok(!err.message.includes('secret'), 'stderr must not leak');
    return true;
  });
});

test('limits: page size cap and response byte budget', async (t) => {
  const { config } = sandbox(t);
  const capped = await createBoardQuery(config('ok', { maxPageSize: 3 })).query({ organization: 'org-a', projects: ['alpha', 'beta'], limit: 1000 });
  assert.equal(capped.page.limit, 3);
  assert.equal(capped.cards.length, 3);

  const budget = 6000;
  const small = createBoardQuery(config('ok', { maxResponseBytes: budget }));
  const args = { organization: 'org-a', projects: ['alpha', 'beta'], fields: Object.keys(example.cards[0]), limit: 50 };
  const pages = await pageAll(small, args);
  assert.ok(pages.length > 1);
  assert.ok(pages.every((page) => Buffer.byteLength(JSON.stringify(page)) <= budget));
  assert.deepEqual(pages.flatMap((page) => page.cards), example.cards);

  const huge = JSON.parse(JSON.stringify(example));
  huge.cards[0].title = 'x'.repeat(5000);
  const tiny = createBoardQuery({ projects: sandbox(t).roots, maxResponseBytes: 2048, transport: async () => huge });
  await rejectsCode(tiny.query(args), 'response_too_large');
  const fits = await tiny.query({ ...args, fields: ['column'] });
  assert.ok(Buffer.byteLength(JSON.stringify(fits)) <= 2048 && fits.cards.length >= 1);
  assert.throws(() => createBoardQuery(config('ok', { maxPageSize: 100000 })), /maxPageSize/);
});

test('pagination cursors are bound to query and snapshot', async (t) => {
  const { roots, config } = sandbox(t);
  const board = createBoardQuery(config());
  const first = await board.query({ organization: 'org-a', projects: ['alpha', 'beta'], limit: 5 });
  assert.equal(first.page.returned, 5);
  const second = await board.query({ organization: 'org-a', projects: ['alpha', 'beta'], limit: 5, cursor: first.page.next_cursor });
  assert.equal(second.page.offset, 5);
  assert.notDeepEqual(second.cards[0], first.cards[0]);
  await rejectsCode(board.query({ organization: 'org-a', projects: ['alpha'], limit: 5, cursor: first.page.next_cursor }), 'invalid_cursor');
  await rejectsCode(board.query({ organization: 'org-a', projects: ['alpha', 'beta'], limit: 5, cursor: 'nope' }), 'invalid_cursor');
  const forged = Buffer.from(JSON.stringify({ v: 1, q: 'x', s: 'y', o: -1 })).toString('base64url');
  await rejectsCode(board.query({ organization: 'org-a', projects: ['alpha', 'beta'], cursor: forged }), 'invalid_cursor');

  let calls = 0;
  const changing = createBoardQuery({
    projects: roots,
    transport: async () => {
      const doc = JSON.parse(JSON.stringify(example));
      doc.projects = doc.projects.filter((p) => p.id === 'alpha');
      doc.cards = doc.cards.filter((c) => c.project_id === 'alpha');
      if (calls++ > 0) doc.cards[0].column = 'DONE';
      return doc;
    }
  });
  const page = await changing.query({ organization: 'org-a', projects: ['alpha'], limit: 2 });
  await rejectsCode(changing.query({ organization: 'org-a', projects: ['alpha'], limit: 2, cursor: page.page.next_cursor }), 'stale_cursor');
});

// Rodada 2: alerts and links are derived from other documents, so they can change with
// HEAD, column and source.sha256 untouched. generated_at alone must keep the cursor valid.
test('cursor detects derived alert/link changes and ignores generated_at, excluded and orphans', async (t) => {
  const { roots } = sandbox(t);
  const sequence = (mutate) => {
    let calls = 0;
    return createBoardQuery({
      projects: roots,
      transport: async () => {
        const doc = JSON.parse(JSON.stringify(example));
        doc.projects = doc.projects.filter((p) => p.id === 'alpha');
        doc.cards = doc.cards.filter((c) => c.project_id === 'alpha');
        doc.generated_at = `2026-12-13T00:00:${String(calls).padStart(2, '0')}Z`;
        if (calls++ > 0) mutate(doc);
        return doc;
      }
    });
  };
  const run = async (mutate) => {
    const board = sequence(mutate);
    const first = await board.query({ organization: 'org-a', projects: ['alpha'], limit: 3, fields: ['card_id', 'column'] });
    return board.query({ organization: 'org-a', projects: ['alpha'], limit: 3, fields: ['card_id', 'column'], cursor: first.page.next_cursor });
  };
  const later = (doc) => doc.cards[doc.cards.length - 1];
  const head = (doc) => [doc.projects[0].revision, later(doc).column, later(doc).source.sha256];

  // Alert on a card of a later page, not among the requested fields.
  await rejectsCode(run((doc) => {
    const before = head(doc);
    later(doc).alerts.push({ code: 'agent_homologation_rejected', detail: '1' });
    assert.deepEqual(head(doc), before);
  }), 'stale_cursor');
  // Link derived from a second document (review added to a batch).
  await rejectsCode(run((doc) => { later(doc).links.reviews.push('REV-999'); }), 'stale_cursor');
  // Project-level derived alert.
  await rejectsCode(run((doc) => { doc.projects[0].alerts.push({ code: 'project_name_collision', detail: 'alpha' }); }), 'stale_cursor');

  // Only generated_at differs (it always does in sequence()), plus excluded/orphans: cursor stays valid.
  const stable = await run((doc) => { doc.excluded = []; doc.orphans = []; doc.totals.excluded = 0; doc.totals.orphans = 0; });
  assert.equal(stable.page.offset, 3);
  // Key order of the transport JSON does not matter.
  const reordered = await run((doc) => { doc.cards = doc.cards.map((c) => Object.fromEntries(Object.entries(c).reverse())); });
  assert.equal(reordered.page.offset, 3);
});

test('excluded and orphans stay out of cards, the v1 response and total_cards', async (t) => {
  const { config } = sandbox(t);
  const board = createBoardQuery(config());
  const res = await board.query({ organization: 'org-a', projects: ['alpha', 'beta'], limit: 100, fields: ['card_id', 'id'] });
  assert.ok(example.excluded.length > 0 && example.orphans.length > 0);
  assert.equal(res.total_cards, example.cards.length);
  assert.equal(res.total_cards, Object.values(res.totals).reduce((a, b) => a + b, 0));
  assert.ok(!('excluded' in res) && !('orphans' in res) && !('excluded' in res.totals) && !('orphans' in res.totals));
  const ids = new Set(res.cards.map((c) => c.id));
  for (const item of [...example.excluded, ...example.orphans]) assert.ok(!ids.has(item.id), item.id);
});

test('privacy: server paths are redacted and never returned', async (t) => {
  const { roots, config } = sandbox(t);
  const leak = await createBoardQuery(config('leak')).query({ organization: 'org-a', projects: ['alpha'], fields: ['title', 'summary', 'source'] });
  const text = JSON.stringify(leak);
  assert.ok(leak.privacy_redactions >= 3);
  assert.ok(!text.includes(roots.alpha.root) && !text.includes(roots.alpha.root.replace(/\\/g, '/')));
  assert.ok(!text.includes('someone') && !text.includes('/home/otavio'));
  assert.match(leak.cards[0].title, /\[path\]/);

  const clean = await createBoardQuery(config()).query({ organization: 'org-a', projects: ['alpha', 'beta'], fields: Object.keys(example.cards[0]), limit: 100 });
  assert.equal(clean.privacy_redactions, 0);
  const cleanText = JSON.stringify(clean);
  for (const grant of Object.values(roots)) assert.ok(!cleanText.includes(grant.root));
  assert.ok(!cleanText.includes(os.tmpdir()));
});

test('config validation rejects unsafe grants', (t) => {
  const { roots } = sandbox(t);
  assert.throws(() => createBoardQuery({ projects: { alpha: { root: 'relative/dir', organization: 'org-a' } } }), /absolute root/);
  assert.throws(() => createBoardQuery({ projects: { alpha: { root: path.join(roots.alpha.root, 'missing'), organization: 'org-a' } } }), /absolute root/);
  assert.throws(() => createBoardQuery({ projects: { alpha: { root: roots.alpha.root, organization: '../org' } } }), /organization/);
  assert.throws(() => createBoardQuery({ projects: { 'a b': roots.alpha } }), /key is invalid/);
});

test('JSON-RPC calls read without mutating queue or memory', async (t) => {
  const { dir, roots, config } = sandbox(t);
  const queueDir = path.join(dir, 'queue');
  fs.mkdirSync(path.join(queueDir, 'tasks'), { recursive: true });
  fs.writeFileSync(path.join(queueDir, 'tasks', 'task-1.json'), JSON.stringify({ id: 'task-1', status: 'pending' }));
  const previous = process.env.C2F_HUB_QUEUE_DIR;
  process.env.C2F_HUB_QUEUE_DIR = queueDir;
  t.after(() => { if (previous === undefined) delete process.env.C2F_HUB_QUEUE_DIR; else process.env.C2F_HUB_QUEUE_DIR = previous; });

  const before = { queue: snapshotTree(queueDir), projects: snapshotTree(path.join(dir, 'projects')), fixture: snapshotTree(path.dirname(FIXTURE)) };
  const server = new McpServer({ boardQuery: config() });
  const ok = await server.handleRequest({
    jsonrpc: '2.0', id: 1, method: 'tools/call',
    params: { name: 'query_mdd_board', arguments: { organization: 'org-a', projects: ['alpha', 'beta'], limit: 100 } }
  });
  assert.ok(!ok.result.isError);
  const payload = JSON.parse(ok.result.content[0].text);
  assert.equal(payload.total_cards, example.cards.length);
  const denied = await server.handleRequest({
    jsonrpc: '2.0', id: 2, method: 'tools/call',
    params: { name: 'query_mdd_board', arguments: { organization: 'org-b', projects: ['alpha'] } }
  });
  assert.equal(denied.result.isError, true);
  assert.match(denied.result.content[0].text, /project_not_authorized/);
  assert.ok(!denied.result.content[0].text.includes(roots.alpha.root));

  assert.deepEqual(snapshotTree(queueDir), before.queue);
  assert.deepEqual(snapshotTree(path.join(dir, 'projects')), before.projects);
  assert.deepEqual(snapshotTree(path.dirname(FIXTURE)), before.fixture);
});
