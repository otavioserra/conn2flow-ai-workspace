// REQ-132 / BATCH-134: what both rehearsal consumers share. They know the Hub only through its stdio process.
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const { spawn, execFileSync } = require('node:child_process');

const HUB = path.join(__dirname, '..', '..', 'dist', 'index.js');
const TOOLS = ['git_notice_join', 'git_notice_list', 'git_notice_open', 'git_notice_respond', 'git_notice_advance', 'git_notice_leave'];

// An exit with an error always says so. A process ended by another one cannot: on Windows it also shows code 1 and
// no signal, and without this line the two would look the same.
process.on('exit', code => { if (code) fs.writeSync(2, `[ensaio] own exit, code ${code}\n`); });

/** Error answered by a Git notice tool, with the code between brackets. */
class HubRefusal extends Error {
  constructor(text) {
    super(text);
    this.code = /\[([a-z_]+)\]/.exec(text)?.[1] ?? 'unknown';
  }
}

/** MCP client with its own Hub process. `pushed` keeps everything the Hub sent without being asked. */
async function connect() {
  const child = spawn(process.execPath, [HUB], { stdio: ['pipe', 'pipe', 'inherit'] });
  const waiting = new Map();
  const pushed = [];
  // A Hub that ends answers nothing else: whoever waits, or asks later, gets how it ended instead of silence.
  let ended = null;
  const closed = new Promise(resolve => child.on('close', (code, signal) => {
    ended = new Error(`the Hub ended (code ${code}, signal ${signal})`);
    for (const { reject } of waiting.values()) reject(ended);
    waiting.clear();
    resolve();
  }));
  child.stdin.on('error', () => {}); // written to a Hub that is ending: 'close' reports it
  readline.createInterface({ input: child.stdout }).on('line', line => {
    const message = JSON.parse(line);
    if (!waiting.has(message.id)) return pushed.push(message);
    waiting.get(message.id).resolve(message);
    waiting.delete(message.id);
  });
  let next = 0;
  const send = message => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
  const request = (method, params) => new Promise((resolve, reject) => {
    if (ended) return reject(ended);
    waiting.set(++next, { resolve, reject });
    send({ id: next, method, params });
  });

  const { result } = await request('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'ensaio-req-132', version: '1' } });
  send({ method: 'notifications/initialized' });
  const names = (await request('tools/list', {})).result.tools.map(tool => tool.name);
  return {
    pushed,
    request,
    capabilities: result.capabilities,
    supported: TOOLS.every(name => names.includes(name)),
    async call(name, args) {
      const { result: answer } = await request('tools/call', { name, arguments: args });
      const text = answer.content[0].text;
      if (answer.isError) throw new HubRefusal(text);
      const value = JSON.parse(text);
      // A notice is never a permission: a consumer that saw anything else must stop.
      if (value.authorizesGit !== false || value.approvesTask !== false) throw new Error('the Hub must not authorize anything');
      return value;
    },
    close: () => { child.stdin.end(); return closed; }
  };
}

/** Git of the consumer itself, always inside the disposable repository. The Hub never runs any of this. */
function git(cwd, ...args) {
  return execFileSync('git', ['-c', 'user.name=ensaio', '-c', 'user.email=ensaio@example.invalid', '-c', 'commit.gpgsign=false', ...args],
    { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}
const base = cwd => ({ head: git(cwd, 'rev-parse', 'HEAD'), branch: git(cwd, 'branch', '--show-current') || null });

/** One JSON line in, one JSON line out: each line is a turn of the agent that this program stands for. */
function serveTurns(hub, turns) {
  const input = readline.createInterface({ input: process.stdin });
  let queue = Promise.resolve();
  input.on('line', line => {
    queue = queue.then(async () => {
      const { turn, ...args } = JSON.parse(line);
      let answer;
      try {
        answer = await turns[turn](args);
      } catch (err) {
        // Only an answer of the Hub is a refusal: a Hub that ended is a failure of the rehearsal.
        answer = { outcome: err instanceof HubRefusal ? 'refused_by_hub' : 'failed', code: err.code ?? 'unexpected', message: err.message };
      }
      process.stdout.write(`${JSON.stringify(answer)}\n`);
    });
  });
  input.on('close', () => { queue.then(() => hub.close()); });
}

const readState = file => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {});
const writeState = (file, state) => fs.writeFileSync(file, JSON.stringify(state));

module.exports = { connect, git, base, serveTurns, readState, writeState };
