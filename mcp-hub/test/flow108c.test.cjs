// REQ-106 / BATCH-108 addendum 108C: integrated flow, temporary directory only, no model.
// dispatch -> openChallenge -> hook CLI "ok <code>" -> mobile_reply -> monitor CLI (fake app server)
// delivers and acks -> second "ok <code>" changes nothing -> task_notice -> channel event -> channel_ack.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const { queueDispatch, QUEUE_DIR_ENV } = require('../dist/tools/taskQueue.js');
const { emitSignal, listSignals, readSignal } = require('../dist/tools/signals.js');
const { openChallenge } = require('../dist/tools/challenges.js');
const { INTERVAL_TEST_ENV } = require('../dist/hubMonitor.js');
const { PROJECT_ENV, INTERVAL_ENV } = require('../dist/channel.js');
const { makeFakeAppServer, THREAD } = require('./fakeAppServer.cjs');

const DIST = path.join(__dirname, '..', 'dist');
const PROJECT = 'conn2flow-ai-workspace';
const sleep = ms => new Promise(r => setTimeout(r, ms));

function cleanEnv(extra) {
  const env = { ...process.env };
  for (const key of [QUEUE_DIR_ENV, PROJECT_ENV, 'C2F_HUB_CODEX_BIN', 'FAKE_APP_CONFIG']) delete env[key];
  return Object.assign(env, extra);
}

function run(script, args, env, { stdin = '', cwd } = {}) {
  const child = spawn(process.execPath, [path.join(DIST, script), ...args], { env, cwd });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', c => { stdout += c; });
  child.stderr.on('data', c => { stderr += c; });
  child.stdin.end(stdin);
  const done = new Promise(resolve => child.on('close', code => resolve({ code, stdout, stderr })));
  return { child, done };
}

async function waitFor(predicate, ms = 10000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (await predicate()) return true;
    await sleep(25);
  }
  return predicate();
}

test('fluxo integrado 108C: 1 sinal, 1 turn/start, 1 evento de canal', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-hub-flow108c-'));
  const kids = [];
  t.after(async () => {
    for (const k of kids) k.kill();
    await sleep(100);
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  const queueDir = path.join(root, 'queue');
  fs.mkdirSync(queueDir);
  const fake = makeFakeAppServer(path.join(root, 'app'), 'ok');

  // 1. Dispatch and challenge.
  const task = await queueDispatch({ repo: PROJECT, req_id: 'REQ-106', batch_id: 'BATCH-108', prompt: 'PROMPT-PRIVADO da tarefa' }, queueDir);
  const taskFile = path.join(queueDir, 'tasks', `${task.taskKey}.json`);
  const sha = () => crypto.createHash('sha256').update(fs.readFileSync(taskFile)).digest('hex');
  const before = sha();
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 300 }, queueDir);

  // 2. Hook CLI receives the UserPromptSubmit JSON with "ok <code>".
  const hookEnv = cleanEnv({ [QUEUE_DIR_ENV]: queueDir });
  const hookInput = prompt => JSON.stringify({ session_id: 's', hook_event_name: 'UserPromptSubmit', prompt });
  const hook1 = await run('challengeHook.js', [], hookEnv, { stdin: hookInput(`ok ${ch.code.toLowerCase()}`) }).done;
  assert.equal(hook1.code, 0);
  assert.match(JSON.parse(hook1.stdout.trim()).hookSpecificOutput.additionalContext, /sinal emitido/);
  const mobile = () => listSignals(queueDir, { target: 'codex', code: 'mobile_reply' });
  assert.equal((await mobile()).signals.length, 1);

  // 3. Monitor CLI delivers through the fake app server and acknowledges.
  const monitorEnv = cleanEnv({ [QUEUE_DIR_ENV]: queueDir, [INTERVAL_TEST_ENV]: '50', ...fake.env });
  const monitor = run('hubMonitor.js', ['--thread-id', THREAD, '--max-minutes', '1'], monitorEnv, { cwd: fake.dir });
  kids.push(monitor.child);
  assert.ok(await waitFor(async () => (await readSignal({ task_id: task.taskId, nonce: ch.nonce }, queueDir)).status === 'acked'));

  // 4. Second "ok <code>": no second signal, no second turn.
  const hook2 = await run('challengeHook.js', [], hookEnv, { stdin: hookInput(`OK ${ch.code}`) }).done;
  assert.deepEqual([hook2.code, hook2.stdout], [0, '']);
  await sleep(400);
  fs.writeFileSync(path.join(queueDir, 'monitor.stop'), '');
  const mon = await monitor.done;
  assert.equal(mon.code, 0, mon.stderr);
  const monResult = JSON.parse(mon.stdout.trim());
  assert.deepEqual([monResult.outcome, monResult.delivered, monResult.budgetUsed], ['stopped', 1, 1]);
  assert.equal((await mobile()).signals.length, 1, 'exactly one mobile_reply signal');
  assert.equal(fake.count('turn/start'), 1, 'exactly one turn/start');

  // 5. Other direction: task_notice -> channel event -> channel_ack.
  const notice = crypto.randomBytes(16).toString('hex');
  await emitSignal({ task_id: task.taskId, nonce: notice, code: 'task_notice', ttl_seconds: 120, target: 'claude' }, queueDir);
  // The channel needs an open stdin (fake Claude Code client).
  const ch2 = spawn(process.execPath, [path.join(DIST, 'channel.js')], { env: cleanEnv({ [QUEUE_DIR_ENV]: queueDir, [PROJECT_ENV]: PROJECT, [INTERVAL_ENV]: '50' }) });
  kids.push(ch2);
  const messages = [];
  let buf = '';
  ch2.stdout.setEncoding('utf-8');
  ch2.stdout.on('data', c => {
    buf += c;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 1);
      if (line.trim()) messages.push(JSON.parse(line));
    }
  });
  const send = m => ch2.stdin.write(`${JSON.stringify(m)}\n`);
  send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  send({ jsonrpc: '2.0', method: 'notifications/initialized' });
  const events = () => messages.filter(m => m.method === 'notifications/claude/channel');
  assert.ok(await waitFor(() => events().length === 1));
  send({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'channel_ack', arguments: { task_id: task.taskId, nonce: notice } } });
  assert.ok(await waitFor(() => messages.some(m => m.id === 2)));
  await sleep(300);
  assert.equal(events().length, 1, 'exactly one channel event');
  assert.equal(events()[0].params.meta.nonce, notice);
  const ack = messages.find(m => m.id === 2);
  assert.equal(JSON.parse(ack.result.content[0].text).status, 'acked');
  assert.equal((await readSignal({ task_id: task.taskId, nonce: notice }, queueDir)).status, 'acked');
  assert.equal(JSON.stringify(messages).includes('PROMPT-PRIVADO'), false);
  ch2.stdin.end();

  // Totals and invariants.
  const all = await listSignals(queueDir);
  assert.equal(all.signals.length, 2);
  assert.deepEqual(all.invalid, []);
  assert.equal(sha(), before, 'task record byte-for-byte unchanged');
});
