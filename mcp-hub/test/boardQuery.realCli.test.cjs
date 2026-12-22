// REQ-110 / BATCH-112 (front G), rodada 2: query_mdd_board against the REAL `mdd board --json`.
// Opt-in: C2F_BOARD_REAL_CLI=1 (skipped otherwise, so `npm test` never depends on the client
// under edition by front C). Optional: MDD_CLI (path or JSON argv) and C2F_BOARD_FIXTURES.
// Disposable server (new McpServer({ boardQuery })), synthetic projects copied to a temp dir,
// disposable queue. Never reads the real queue, the real memory/ or the working Hub.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const { McpServer } = require('../dist/server.js');
const { createBoardQuery, createCliBoardTransport, BOARD_CARD_FIELDS } = require('../dist/tools/boardQuery.js');
const { resolveMddCommand } = require('../dist/tools/skillFeedback.js');

const ENABLED = process.env.C2F_BOARD_REAL_CLI === '1';
const WORKSPACE = path.resolve(__dirname, '..', '..');
const CLIENT = path.join(WORKSPACE, 'tools', 'mdd-client');
const FIXTURES = path.resolve(process.env.C2F_BOARD_FIXTURES || path.join(CLIENT, 'tests', 'fixtures', 'board'));
const SOURCES = ['src/mdd_client/board.py', 'src/mdd_client/cli.py', 'contracts/board-v1/schema.json', 'contracts/board-v1/example.json'];
const ALL_FIELDS = [...BOARD_CARD_FIELDS];
const ENV = { ...process.env, NO_COLOR: '1', PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' };
const opts = { skip: ENABLED ? false : 'set C2F_BOARD_REAL_CLI=1 to compare with the real mdd board' };

function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function sourceHashes() {
  return Object.fromEntries(SOURCES.map((rel) => [rel, sha256File(path.join(CLIENT, rel))]));
}

function snapshotTree(dir) {
  const out = {};
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else out[path.relative(dir, full)] = `${sha256File(full)}:${fs.statSync(full).mtimeMs}`;
    }
  };
  walk(dir);
  return out;
}

const command = () => resolveMddCommand(WORKSPACE);

function runCli(roots, includeArchive = false) {
  const [exe, ...prefix] = command();
  const argv = [...prefix, 'board', '--json', ...roots.flatMap((r) => ['--path', r])];
  if (includeArchive) argv.push('--include-archive');
  const res = spawnSync(exe, argv, { env: ENV, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  assert.equal(res.status, 0, `mdd board exited ${res.status}`);
  return JSON.parse(res.stdout);
}

/** Synthetic projects: org-a {alpha, beta}, org-b {home, home-twin, gamma}, org-c {alpha-twin}. */
function sandbox(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-board-real-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const layout = {
    alpha: ['org-a', 'alpha'], beta: ['org-a', 'beta'],
    home: ['org-b', 'home'], 'home-twin': ['org-b', path.join('twin', 'home')], gamma: ['org-b', 'gamma'],
    'alpha-twin': ['org-c', path.join('twin', 'alpha')]
  };
  const projects = {};
  for (const [key, [organization, rel]] of Object.entries(layout)) {
    const root = path.join(dir, 'projects', rel);
    fs.cpSync(path.join(FIXTURES, rel), root, { recursive: true });
    projects[key] = { root, organization };
  }
  const queueDir = path.join(dir, 'queue');
  fs.mkdirSync(path.join(queueDir, 'tasks'), { recursive: true });
  fs.writeFileSync(path.join(queueDir, 'tasks', 'task-1.json'), JSON.stringify({ id: 'task-1', status: 'pending' }));
  return { dir, projects, queueDir };
}

async function allPages(board, args) {
  const cards = [];
  let cursor;
  let first;
  let pages = 0;
  do {
    const res = await board.query({ ...args, ...(cursor ? { cursor } : {}) });
    first = first || res;
    assert.ok(res.page.returned <= args.limit);
    cards.push(...res.cards);
    cursor = res.page.next_cursor;
    pages += 1;
  } while (cursor);
  return { first, cards, pages };
}

/** CLI → expected v1 cards: same filters; nothing else normalized (generated_at is never compared). */
function expectedFromCli(cli, { columns, kinds }) {
  return cli.cards.filter((c) => (!columns || columns.includes(c.column ?? 'PENDING')) && (!kinds || kinds.includes(c.kind)));
}

const SCENARIOS = [
  { name: 'org-a alpha+beta, all cards', organization: 'org-a', projects: ['alpha', 'beta'] },
  { name: 'org-b home+home-twin+gamma (composite ids, name collision, ambiguous homologation)', organization: 'org-b', projects: ['home', 'home-twin', 'gamma'] },
  { name: 'org-b gamma filtered REVIEW_HOMOLOGATION+DONE batches', organization: 'org-b', projects: ['gamma'], columns: ['REVIEW_HOMOLOGATION', 'DONE'], kinds: ['batch'] },
  { name: 'org-a alpha filtered PENDING+DISCOVERY backlog/request', organization: 'org-a', projects: ['alpha'], columns: ['PENDING', 'DISCOVERY', 'READY'], kinds: ['backlog', 'request'] },
  { name: 'org-a alpha with archive', organization: 'org-a', projects: ['alpha'], include_archive: true },
  { name: 'org-c alpha-twin alone', organization: 'org-c', projects: ['alpha-twin'] }
];

test('real CLI: every paged card equals mdd board --json, sources and sandbox untouched', opts, async (t) => {
  const hashesBefore = sourceHashes();
  const { dir, projects, queueDir } = sandbox(t);
  const before = { queue: snapshotTree(queueDir), projects: snapshotTree(path.join(dir, 'projects')) };
  const board = createBoardQuery({ projects, transport: createCliBoardTransport({ command: command() }), timeoutMs: 60000, maxPageSize: 500 });
  const report = [];

  for (const scenario of SCENARIOS) {
    const roots = scenario.projects.map((key) => projects[key].root);
    const cli = runCli(roots, scenario.include_archive === true);
    const expected = expectedFromCli(cli, scenario);
    const args = {
      organization: scenario.organization, projects: scenario.projects, fields: ALL_FIELDS, limit: 4,
      ...(scenario.columns ? { columns: scenario.columns } : {}), ...(scenario.kinds ? { kinds: scenario.kinds } : {}),
      ...(scenario.include_archive ? { include_archive: true } : {})
    };
    const { first, cards, pages } = await allPages(board, args);
    assert.deepEqual(cards, expected, scenario.name);
    assert.equal(first.total_cards, expected.length, scenario.name);
    assert.equal(first.privacy_redactions, 0, scenario.name);
    assert.deepEqual(first.projects.map((p) => [p.key, p.board_project_id, p.revision, p.documents, p.alerts]),
      cli.projects.map((p, i) => [scenario.projects[i], p.id, p.revision, p.documents, p.alerts]), scenario.name);
    if (!scenario.columns && !scenario.kinds) {
      for (const column of ['DISCOVERY', 'READY', 'APPROVED', 'IN_PROGRESS', 'REVIEW_HOMOLOGATION', 'DONE', 'PENDING']) {
        assert.equal(first.totals[column], cli.totals[column], `${scenario.name} ${column}`);
      }
      // excluded/orphans are CLI-only details: outside cards, totals and total_cards.
      assert.equal(first.total_cards, cli.cards.length);
      assert.ok(!('excluded' in first.totals) && !('orphans' in first));
    }
    const text = JSON.stringify(first) + JSON.stringify(cards);
    for (const grant of Object.values(projects)) assert.ok(!text.includes(grant.root) && !text.includes(grant.root.replace(/\\/g, '/')));
    report.push({ scenario: scenario.name, cards: cards.length, pages, excluded: cli.excluded.length, orphans: cli.orphans.length,
      composite: cards.filter((c) => /^[A-Z]+-[A-Z]+-\d+$/.test(c.id)).map((c) => c.card_id),
      project_alerts: cli.projects.flatMap((p) => p.alerts.map((a) => a.code)) });
  }

  assert.deepEqual(snapshotTree(queueDir), before.queue);
  assert.deepEqual(snapshotTree(path.join(dir, 'projects')), before.projects);
  assert.deepEqual(sourceHashes(), hashesBefore, 'mdd-client sources changed during the comparison');
  t.diagnostic(`sources ${JSON.stringify(hashesBefore)}`);
  for (const line of report) t.diagnostic(JSON.stringify(line));
});

test('real CLI: a review edited between pages invalidates the cursor (HEAD, column and main hash unchanged)', opts, async (t) => {
  const { projects } = sandbox(t);
  const board = createBoardQuery({ projects, transport: createCliBoardTransport({ command: command() }), timeoutMs: 60000 });
  const args = { organization: 'org-a', projects: ['alpha'], fields: ['card_id', 'column'], limit: 4 };
  const page1 = await board.query(args);
  const target = runCli([projects.alpha.root]).cards.at(-1);

  // Second read with no change: only generated_at differs, so the cursor stays valid.
  const page2 = await board.query({ ...args, cursor: page1.page.next_cursor });
  assert.equal(page2.page.offset, 4);

  // Re-point the orphan review (a second document) to the last card; its own file is untouched.
  const review = path.join(projects.alpha.root, 'memory', 'human-reviews', 'rev-777.md');
  fs.writeFileSync(review, fs.readFileSync(review, 'utf8').replace('BATCH-777', target.id));
  const after = runCli([projects.alpha.root]);
  const changed = after.cards.find((c) => c.card_id === target.card_id);
  assert.equal(changed.column, target.column);
  assert.equal(changed.source.sha256, target.source.sha256);
  assert.deepEqual(after.projects[0].revision, null);
  assert.notDeepEqual(changed.links, target.links);
  assert.deepEqual(after.cards.map((c) => [c.card_id, c.column, c.source.sha256]), runCli([projects.alpha.root]).cards.map((c) => [c.card_id, c.column, c.source.sha256]));

  await assert.rejects(board.query({ ...args, cursor: page1.page.next_cursor }), (err) => err.code === 'stale_cursor');
  t.diagnostic(JSON.stringify({ card: target.card_id, links_before: target.links, links_after: changed.links, alerts_after: changed.alerts }));
});

test('real CLI: transport errors and timeout through a disposable JSON-RPC server', opts, async (t) => {
  const { dir, projects, queueDir } = sandbox(t);
  const previous = process.env.C2F_HUB_QUEUE_DIR;
  process.env.C2F_HUB_QUEUE_DIR = queueDir;
  t.after(() => { if (previous === undefined) delete process.env.C2F_HUB_QUEUE_DIR; else process.env.C2F_HUB_QUEUE_DIR = previous; });
  const before = { queue: snapshotTree(queueDir), projects: snapshotTree(path.join(dir, 'projects')) };
  const call = async (config, id) => {
    const server = new McpServer({ boardQuery: config });
    const res = await server.handleRequest({ jsonrpc: '2.0', id, method: 'tools/call',
      params: { name: 'query_mdd_board', arguments: { organization: 'org-a', projects: ['alpha', 'beta'], limit: 100 } } });
    return res.result;
  };

  const ok = await call({ projects, transport: createCliBoardTransport({ command: command() }), timeoutMs: 60000 }, 1);
  assert.ok(!ok.isError);
  assert.equal(JSON.parse(ok.content[0].text).total_cards, runCli([projects.alpha.root, projects.beta.root]).cards.length);

  const timeout = await call({ projects, transport: createCliBoardTransport({ command: command() }), timeoutMs: 50 }, 2);
  assert.equal(timeout.isError, true);
  assert.match(timeout.content[0].text, /\[timeout\]/);

  const missing = await call({ projects, transport: createCliBoardTransport({ command: [path.join(dir, 'no-such-mdd.exe')] }) }, 3);
  assert.equal(missing.isError, true);
  assert.match(missing.content[0].text, /\[transport_failed\]/);

  // Real CLI with an unknown option: non-zero exit; stderr (which may hold paths) is never returned.
  const [exe, ...prefix] = command();
  const broken = await call({ projects, transport: createCliBoardTransport({ command: [exe, ...prefix, '--no-such-option'] }) }, 4);
  assert.equal(broken.isError, true);
  assert.match(broken.content[0].text, /\[transport_failed\] mdd board exited with code \d+/);
  for (const result of [timeout, missing, broken]) {
    for (const grant of Object.values(projects)) assert.ok(!result.content[0].text.includes(grant.root));
  }

  assert.deepEqual(snapshotTree(queueDir), before.queue);
  assert.deepEqual(snapshotTree(path.join(dir, 'projects')), before.projects);
  t.diagnostic(JSON.stringify({ timeout: timeout.content[0].text, missing: missing.content[0].text, broken: broken.content[0].text }));
});
