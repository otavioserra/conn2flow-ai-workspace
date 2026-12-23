// Shared test helper (not a test file): a FAKE Codex app server, same technique as
// codexBridge.test.cjs. Written to a temporary directory; no real Codex, no model.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const THREAD = '0193a7c2-1f2e-7a10-9b3c-4d5e6f708192';

const FAKE_SERVER = String.raw`
const fs = require('node:fs');
const readline = require('node:readline');
const args = process.argv.slice(2);
const cfgPath = args[0] && args[0] !== 'app-server' ? args[0] : process.env.FAKE_APP_CONFIG;
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
const mode = cfg.mode;
const THREAD = cfg.threadId;
const log = e => fs.appendFileSync(cfg.log, JSON.stringify({ pid: process.pid, ...e }) + '\n');
log({ event: 'start', queueEnv: process.env.C2F_HUB_QUEUE_DIR || null });
const send = m => process.stdout.write(JSON.stringify(m) + '\n');
setInterval(() => {}, 1000);
process.stdin.on('end', () => process.exit(0));
let turnCount = 0;
const item = (turnId, it) => {
  send({ method: 'item/started', params: { threadId: THREAD, turnId, item: it } });
  send({ method: 'item/completed', params: { threadId: THREAD, turnId, item: it } });
};
readline.createInterface({ input: process.stdin }).on('line', line => {
  const msg = JSON.parse(line);
  log({ event: 'recv', method: msg.method || null, id: msg.id === undefined ? null : msg.id });
  if (!msg.method) return;
  if (msg.method === 'initialize') return send({ id: msg.id, result: { userAgent: 'fake/0.0' } });
  if (msg.method === 'initialized') return;
  if (msg.method === 'thread/resume') {
    if (mode === 'busy_after_resume') {
      setTimeout(() => send({ method: 'thread/status/changed', params: { threadId: THREAD, status: { type: 'active', activeFlags: [] } } }), 200);
    }
    if (mode === 'request_after_resume') {
      setTimeout(() => send({ method: 'item/commandExecution/requestApproval', id: 900, params: { threadId: THREAD } }), 200);
    }
    return send({ id: msg.id, result: { thread: { id: msg.params.threadId, status: { type: 'idle' }, turns: [{ id: 'turn-old-1', status: 'completed', items: [] }] } } });
  }
  if (msg.method === 'turn/start') {
    turnCount += 1;
    const turnId = 'turn-new-' + turnCount;
    if (mode === 'kill_parent') {
      try { process.kill(process.ppid); } catch {}
      setTimeout(() => process.exit(0), 50);
      return;
    }
    const text = msg.params.input[0].text;
    const m = text.match(/ACK BATCH-\d+ task-\d+-[a-z0-9]+ NO_AUTHORIZATION/);
    send({ method: 'turn/started', params: { threadId: THREAD, turn: { id: turnId, status: 'inProgress' } } });
    send({ id: msg.id, result: { turn: { id: turnId, status: 'inProgress', items: [] } } });
    item(turnId, { id: 'u1', type: 'userMessage', content: [{ type: 'text', text }] });
    item(turnId, { id: 'm1', type: 'agentMessage', text: m ? m[0] : 'missing' });
    return send({ method: 'turn/completed', params: { threadId: THREAD, turn: { id: turnId, status: 'completed', items: [] } } });
  }
  if (msg.method === 'turn/interrupt') return send({ id: msg.id, result: {} });
  send({ id: msg.id, error: { code: -32601, message: 'unknown method' } });
});
`;

/**
 * Creates the fake in `dir`. For CLIs: run them with cwd = dir, C2F_HUB_CODEX_BIN = node
 * and FAKE_APP_CONFIG = config (`node app-server` then runs the fake).
 */
function makeFakeAppServer(dir, mode) {
  fs.mkdirSync(dir, { recursive: true });
  const script = path.join(dir, 'fake-app-server.cjs');
  if (!fs.existsSync(script)) fs.writeFileSync(script, FAKE_SERVER);
  fs.writeFileSync(path.join(dir, 'app-server'), `require(${JSON.stringify(script)});\n`);
  const log = path.join(dir, 'calls.jsonl');
  const config = path.join(dir, `config-${mode}-${crypto.randomBytes(3).toString('hex')}.json`);
  fs.writeFileSync(config, JSON.stringify({ mode, log, threadId: THREAD }));
  const entries = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf-8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : []);
  return {
    dir, script, config, log, entries,
    codex: { command: process.execPath, prefixArgs: [script, config] },
    count: method => entries().filter(e => e.event === 'recv' && e.method === method).length,
    env: { C2F_HUB_CODEX_BIN: process.execPath, FAKE_APP_CONFIG: config }
  };
}

module.exports = { makeFakeAppServer, THREAD };
