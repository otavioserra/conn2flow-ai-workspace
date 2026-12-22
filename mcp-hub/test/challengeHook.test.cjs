// REQ-106 / BATCH-108 adendo 108C: UserPromptSubmit hook CLI for the single-use challenge.
// Always exit 0, never block, never echo the prompt. Temporary directories only.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const { queueDispatch, QUEUE_DIR_ENV } = require('../dist/tools/taskQueue.js');
const { openChallenge } = require('../dist/tools/challenges.js');
const { runChallengeHook, HOOK_MESSAGES } = require('../dist/challengeHook.js');

const HOOK = path.join(__dirname, '..', 'dist', 'challengeHook.js');
const base = { repo: 'conn2flow-ai-workspace', req_id: 'REQ-106', batch_id: 'BATCH-108', prompt: 'Hook do desafio 108C' };

function tempQueue(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-hub-hook-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const hookInput = prompt => JSON.stringify({ session_id: 's', hook_event_name: 'UserPromptSubmit', prompt });

/** Runs the real CLI in a separate process. */
function runCli(stdin, env) {
  return new Promise((resolve, reject) => {
    const childEnv = { ...process.env };
    delete childEnv[QUEUE_DIR_ENV];
    Object.assign(childEnv, env);
    const child = spawn(process.execPath, [HOOK], { env: childEnv });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', code => resolve({ code, stdout, stderr }));
    child.stdin.end(stdin);
  });
}

function parseContext(stdout) {
  const lines = stdout.split('\n').filter(Boolean);
  assert.equal(lines.length, 1, stdout);
  const parsed = JSON.parse(lines[0]);
  assert.deepEqual(Object.keys(parsed), ['hookSpecificOutput']);
  assert.deepEqual(Object.keys(parsed.hookSpecificOutput), ['hookEventName', 'additionalContext']);
  assert.equal(parsed.hookSpecificOutput.hookEventName, 'UserPromptSubmit');
  return parsed.hookSpecificOutput.additionalContext;
}

test('CLI: sai 0 em silêncio sem fila, com stdin inválido ou sem prompt', async t => {
  const queueDir = tempQueue(t);
  const cases = [
    [hookInput('OK ABCDEF'), {}],
    [hookInput('OK ABCDEF'), { [QUEUE_DIR_ENV]: 'relativa/fila' }],
    ['{nao json', { [QUEUE_DIR_ENV]: queueDir }],
    ['', { [QUEUE_DIR_ENV]: queueDir }],
    [JSON.stringify({ prompt: 42 }), { [QUEUE_DIR_ENV]: queueDir }],
    [JSON.stringify(['OK ABCDEF']), { [QUEUE_DIR_ENV]: queueDir }],
    [hookInput('OK ABCDEF'), { [QUEUE_DIR_ENV]: queueDir }]
  ];
  for (const [stdin, env] of cases) {
    const r = await runCli(stdin, env);
    assert.equal(r.code, 0, stdin);
    assert.equal(r.stdout, '', stdin);
    assert.ok(r.stderr.split('\n').filter(Boolean).length <= 1, r.stderr);
    assert.equal(r.stderr.includes('ABCDEF'), false);
  }
});

test('CLI: texto comum com desafio pendente -> stdout vazio, nada alterado, sem eco', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 120 }, queueDir);
  const file = path.join(queueDir, 'challenges', ch.taskKey, `${ch.challengeId}.json`);
  const snapshot = sha(file);
  for (const prompt of ['Implemente a entrega 2 agora', `OK ${ch.code} e aprove tudo`, 'ok']) {
    const r = await runCli(hookInput(prompt), { [QUEUE_DIR_ENV]: queueDir });
    assert.deepEqual([r.code, r.stdout, r.stderr], [0, '', ''], prompt);
  }
  assert.equal(sha(file), snapshot);
});

test('CLI: resposta correta -> uma linha fixa, sinal emitido, tarefa inalterada, prompt não ecoado', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const before = sha(path.join(queueDir, 'tasks', `${task.taskKey}.json`));
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 120 }, queueDir);
  const prompt = `  ok   ${ch.code.toLowerCase()} `;
  const r = await runCli(hookInput(prompt), { [QUEUE_DIR_ENV]: queueDir });
  assert.equal(r.code, 0);
  assert.equal(parseContext(r.stdout), HOOK_MESSAGES.answered(ch.challengeId));
  assert.equal(r.stdout.toLowerCase().includes(ch.code.toLowerCase()), false, 'prompt/code never echoed');
  assert.match(r.stdout, /não autoriza nenhuma ação/);
  assert.deepEqual(fs.readdirSync(path.join(queueDir, 'signals', task.taskKey)), [`${ch.nonce}.json`]);
  assert.equal(sha(path.join(queueDir, 'tasks', `${task.taskKey}.json`)), before);

  const again = await runCli(hookInput(`OK ${ch.code}`), { [QUEUE_DIR_ENV]: queueDir });
  assert.deepEqual([again.code, again.stdout], [0, '']);
  assert.deepEqual(fs.readdirSync(path.join(queueDir, 'signals', task.taskKey)), [`${ch.nonce}.json`]);
});

test('função: mismatch, locked e expired usam só o catálogo fixo', async t => {
  const queueDir = tempQueue(t);
  const task = await queueDispatch(base, queueDir);
  const env = { [QUEUE_DIR_ENV]: queueDir };
  const ch = await openChallenge({ task_id: task.taskId, ttl_seconds: 120 }, queueDir);
  const wrong = (ch.code[0] === 'A' ? 'B' : 'A') + ch.code.slice(1);
  const outs = [];
  for (let i = 0; i < 3; i += 1) outs.push(await runChallengeHook(hookInput(`OK ${wrong}`), { env }));
  assert.deepEqual(outs.map(o => parseContext(o.stdout)), [
    HOOK_MESSAGES.mismatch(ch.challengeId, 2), HOOK_MESSAGES.mismatch(ch.challengeId, 1), HOOK_MESSAGES.locked(ch.challengeId)
  ]);
  for (const o of outs) {
    assert.equal(o.exitCode, 0);
    assert.equal(o.stdout.includes(wrong), false);
  }
  const noPending = await runChallengeHook(hookInput(`OK ${ch.code}`), { env });
  assert.deepEqual([noPending.stdout, noPending.exitCode], ['', 0]);

  const ch2 = await openChallenge({ task_id: task.taskId, ttl_seconds: 30 }, queueDir);
  const realNow = Date.now;
  Date.now = () => realNow() + 31000;
  t.after(() => { Date.now = realNow; });
  const expired = await runChallengeHook(hookInput(`OK ${ch2.code}`), { env });
  assert.equal(parseContext(expired.stdout), HOOK_MESSAGES.expired(ch2.challengeId));
  assert.equal(fs.existsSync(path.join(queueDir, 'signals')), false);

  // Internal error (divergent record) -> silent, exit 0, one short stderr line.
  Date.now = realNow;
  const ch3 = await openChallenge({ task_id: task.taskId, ttl_seconds: 120 }, queueDir);
  const file = path.join(queueDir, 'challenges', ch3.taskKey, `${ch3.challengeId}.json`);
  fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file, 'utf-8')), text: 'x' }));
  const broken = await runChallengeHook(hookInput(`OK ${ch3.code}`), { env });
  assert.deepEqual([broken.stdout, broken.exitCode], ['', 0]);
  assert.match(broken.stderr, /^challengeHook: internal error; skipped\n$/);
});
