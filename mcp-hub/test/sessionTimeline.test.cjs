const test = require('node:test');
const { describe } = test;
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createRequire } = require('node:module');

const { spawn, spawnSync } = require('node:child_process');

const DIST = path.resolve(__dirname, '../dist');
const { logSessionEvent } = require('../dist/tools/logSessionEvent.js');

function tempRoot(t, ...dirs) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-mcp-session-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const dir of dirs) fs.mkdirSync(path.join(root, dir), { recursive: true });
  return root;
}

/** Every entry below root; files carry their content, so equality proves nothing was written. */
function snapshot(root) {
  return fs.readdirSync(root, { recursive: true }).map(String).sort().map(rel => {
    const full = path.join(root, rel);
    return fs.statSync(full).isFile() ? `${rel}=${fs.readFileSync(full, 'utf8')}` : rel;
  });
}

// The operator's own setting must not leak into the tests of the default root.
const ROOT_ENV = 'C2F_HUB_WORKSPACE_ROOT';
delete process.env[ROOT_ENV];

const EVENT = { batch_id: 'BATCH-901', agent_id: 'agent-a', role: 'executor', summary: 'primeiro' };
const STREAM = 'memory/sessions/batch-901-stream.md';

test('registra eventos estruturados na timeline de sessão compartilhada', async t => {
  const workspaceRoot = tempRoot(t, 'memory');

  const event1 = await logSessionEvent({
    batch_id: 'BATCH-044',
    agent_id: 'antigravity-architect',
    role: 'architect',
    summary: 'Handoff formalizado e despachado para a Tríade',
    details: 'REQ-042 aprovada com escopo de watcher e sessões.'
  }, workspaceRoot);

  assert.equal(event1.batchId, 'BATCH-044');
  assert.equal(event1.agentId, 'antigravity-architect');
  assert.equal(event1.role, 'architect');
  assert.equal(event1.sessionFile, 'memory/sessions/batch-044-stream.md');

  const streamPath = path.join(workspaceRoot, 'memory', 'sessions', 'batch-044-stream.md');
  assert.ok(fs.existsSync(streamPath), 'O arquivo de stream da sessão deve existir');

  const contentAfterFirst = fs.readFileSync(streamPath, 'utf8');
  assert.match(contentAfterFirst, /# Sessão Compartilhada — BATCH-044/);
  assert.match(contentAfterFirst, /antigravity-architect \(architect\)/);
  assert.match(contentAfterFirst, /Handoff formalizado e despachado/);

  const event2 = await logSessionEvent({
    batch_id: 'BATCH-044',
    agent_id: 'codex-executor',
    role: 'executor',
    summary: 'Iniciada implementação do HubTaskWatcher e componentes'
  }, workspaceRoot);

  assert.equal(event2.agentId, 'codex-executor');
  assert.equal(event2.role, 'executor');

  const contentAfterSecond = fs.readFileSync(streamPath, 'utf8');
  assert.match(contentAfterSecond, /codex-executor \(executor\)/);
  assert.match(contentAfterSecond, /Iniciada implementação do HubTaskWatcher/);

  await assert.rejects(
    logSessionEvent({
      batch_id: 'invalido',
      agent_id: 'agent',
      role: 'executor',
      summary: 'falha'
    }, workspaceRoot),
    /Invalid batch_id/
  );
});

test('com memory/ e sdd/, grava só em memory/ e deixa sdd/ intacta', async t => {
  const root = tempRoot(t, 'memory', 'sdd/sessions');
  fs.writeFileSync(path.join(root, 'sdd/sessions/batch-901-stream.md'), 'legado\n');
  const before = snapshot(path.join(root, 'sdd'));
  const record = await logSessionEvent(EVENT, root);
  assert.equal(record.sessionFile, STREAM);
  assert.ok(fs.existsSync(path.join(root, STREAM)));
  assert.deepEqual(snapshot(path.join(root, 'sdd')), before);
});

test('só sdd/ pede migração e raiz sem memória pede inicialização, sem escrever', async t => {
  const legacy = tempRoot(t, 'sdd');
  await assert.rejects(logSessionEvent(EVENT, legacy), /only the legacy sdd\/ tree.*migrate/i);
  assert.deepEqual(snapshot(legacy), ['sdd']);

  const empty = tempRoot(t);
  await assert.rejects(logSessionEvent(EVENT, empty), /no memory\/ directory.*initialize/i);
  assert.deepEqual(snapshot(empty), []);

  const missing = path.join(empty, 'inexistente');
  await assert.rejects(logSessionEvent(EVENT, missing), /initialize/i);
  assert.deepEqual(snapshot(empty), []);
});

test('memory/ ou sessions que não são diretório são recusados sem escrita', async t => {
  const asFile = tempRoot(t);
  fs.writeFileSync(path.join(asFile, 'memory'), 'arquivo');
  await assert.rejects(logSessionEvent(EVENT, asFile), /not a directory/);
  assert.deepEqual(snapshot(asFile), ['memory=arquivo']);

  const sessionsFile = tempRoot(t, 'memory');
  fs.writeFileSync(path.join(sessionsFile, 'memory/sessions'), 'arquivo');
  const before = snapshot(sessionsFile);
  await assert.rejects(logSessionEvent(EVENT, sessionsFile), /not a directory/);
  assert.deepEqual(snapshot(sessionsFile), before);

  const streamDir = tempRoot(t, STREAM);
  const beforeStream = snapshot(streamDir);
  await assert.rejects(logSessionEvent(EVENT, streamDir), /not a regular file/);
  assert.deepEqual(snapshot(streamDir), beforeStream);
});

test('continua a sessão migrada sem sobrescrever, duplicar o cabeçalho ou trocar o fim de linha', async t => {
  const lines = ['# Sessão Compartilhada — BATCH-901', '', '## Timeline da Sessão', '', '- **Resumo**: histórico'];
  for (const [history, eol] of [
    [lines.join('\n') + '\n\n', '\n'],
    [lines.join('\n'), '\n'],
    [lines.join('\r\n') + '\r\n\r\n', '\r\n'],
    [lines.join('\r\n'), '\r\n'],
    // Mixed files: the first line break decides.
    [lines[0] + '\r\n' + lines.slice(1).join('\n') + '\n', '\r\n'],
    [lines[0] + '\n' + lines.slice(1).join('\r\n') + '\r\n', '\n']
  ]) {
    const root = tempRoot(t, 'memory/sessions');
    const migrated = '\ufeff' + history;
    fs.writeFileSync(path.join(root, STREAM), migrated);
    await logSessionEvent({ ...EVENT, timestamp: 'T1' }, root);
    await logSessionEvent({ ...EVENT, batch_id: 'batch-901', summary: 'segundo', details: ' d1\nd2 ', timestamp: 'T2' }, root);
    const added = ['### [T1] agent-a (executor)', '', '- **Resumo**: primeiro', '', '### [T2] agent-a (executor)', '', '- **Resumo**: segundo', '- **Detalhes**:', 'd1', 'd2', '', ''].join(eol);
    const separation = history.endsWith('\n') ? '' : eol + eol;
    assert.equal(fs.readFileSync(path.join(root, STREAM), 'utf8'), migrated + separation + added);
  }
});

test('aceita raiz legítima com espaço e acento alcançada por junção', async t => {
  const base = tempRoot(t, 'raiz com ação/memory');
  const alias = path.join(base, 'atalho');
  fs.symlinkSync(path.join(base, 'raiz com ação'), alias, process.platform === 'win32' ? 'junction' : 'dir');
  const record = await logSessionEvent(EVENT, alias);
  assert.equal(record.sessionFile, STREAM);
  assert.ok(fs.existsSync(path.join(base, 'raiz com ação', STREAM)));
});

test('eventos simultâneos criam um cabeçalho e nenhum se perde', async t => {
  const root = tempRoot(t, 'memory');
  const code = `require(process.argv[1]).logSessionEvent({ batch_id: 'BATCH-901', agent_id: process.argv[3], role: 'executor', summary: 's' }, process.argv[2]).catch(e => { console.error(e); process.exit(1); })`;
  const codes = await Promise.all(Array.from({ length: 8 }, (_, i) => new Promise(resolve => {
    spawn(process.execPath, ['-e', code, path.join(DIST, 'tools/logSessionEvent.js'), root, `p${i}`], { stdio: 'inherit' }).on('close', resolve);
  })));
  assert.deepEqual(codes, Array(8).fill(0));
  const content = fs.readFileSync(path.join(root, STREAM), 'utf8');
  assert.equal(content.match(/# Sessão Compartilhada/g).length, 1);
  assert.ok(content.startsWith('# Sessão Compartilhada'));
  for (let i = 0; i < 8; i++) assert.equal(content.split(`p${i} (executor)`).length, 2);
});

const LOCK = 'memory/sessions/batch-901-stream.lock';
const MODULE = path.join(DIST, 'tools/logSessionEvent.js');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(condition) {
  for (let i = 0; i < 1000; i++) { if (condition()) return; await pause(10); }
  assert.fail('condição não alcançada');
}
const sessionsOf = root => fs.readdirSync(path.join(root, 'memory/sessions')).sort();
const times = (root, text) => fs.readFileSync(path.join(root, STREAM), 'utf8').split(text).length - 1;

/** Process that logs events; prelude runs before the module loads and may change fs. */
function logger(root, agent, count = 1, prelude = '') {
  const code = `const fs = require('node:fs'); ${prelude}
    const { logSessionEvent } = require(${JSON.stringify(MODULE)});
    (async () => { for (let i = 0; i < ${count}; i++) { const r = await logSessionEvent({ batch_id: 'BATCH-901', agent_id: '${agent}-' + i + '.', role: 'executor', summary: 's' }, ${JSON.stringify(root)}); if (r.warning) console.log(r.warning); } })()
      .catch(e => { console.log(e.message); process.exit(1); });`;
  const child = spawn(process.execPath, ['-e', code], { stdio: ['ignore', 'pipe', 'ignore'] });
  let out = '';
  child.stdout.on('data', data => { out += data; });
  child.done = new Promise(resolve => child.on('close', status => resolve({ status, out })));
  return child;
}

/** Replace one function for the calls about files below root, so concurrent tests do not interfere. */
const hooks = new Map();
function patchFs(t, root, name, replacement) {
  if (!hooks.has(name)) {
    const real = fs[name];
    const active = new Map();
    hooks.set(name, active);
    fs[name] = (file, ...rest) => {
      const owner = [...active.keys()].find(key => String(file).startsWith(key));
      return (owner ? active.get(owner)(real) : real)(file, ...rest);
    };
  }
  hooks.get(name).set(root, replacement);
  t.after(() => hooks.get(name).delete(root));
}

/** Prefix of the claims to recover the lock file as it is now. */
function claimPrefix(lock) {
  const stat = fs.lstatSync(lock, { bigint: true });
  const id = `${stat.mtimeNs}:${stat.size}:${fs.readFileSync(lock, 'utf8')}`;
  return `${lock}.${crypto.createHash('sha256').update(id).digest('hex').slice(0, 16)}.`;
}

// These tests spend their time waiting, so they share the time; the limit keeps the load on the other files' tests low.
describe('trava da sessão', { concurrency: 8 }, () => {
test('espera a trava em uso sem gravar antes da liberação', async t => {
  const root = tempRoot(t, 'memory/sessions');
  fs.writeFileSync(path.join(root, LOCK), 'dono vivo');
  const waiting = logSessionEvent(EVENT, root);
  await pause(1500);
  assert.deepEqual(sessionsOf(root), ['batch-901-stream.lock']);
  assert.equal(fs.readFileSync(path.join(root, LOCK), 'utf8'), 'dono vivo');
  fs.unlinkSync(path.join(root, LOCK));
  await waiting;
  assert.deepEqual(sessionsOf(root), ['batch-901-stream.md']);
});

test('recupera trava órfã na própria chamada, qualquer que seja o conteúdo ou o relógio', async t => {
  const cases = [['', null], ['{"token":"tru', null], ['{"pid":1}', new Date(0)], ['{"pid":2}', new Date('2099-01-01')]];
  await Promise.all(cases.map(async ([content, mtime]) => {
    const root = tempRoot(t, 'memory/sessions');
    fs.writeFileSync(path.join(root, LOCK), content);
    if (mtime) fs.utimesSync(path.join(root, LOCK), mtime, mtime);
    const started = Date.now();
    await logSessionEvent(EVENT, root);
    const elapsed = Date.now() - started;
    assert.ok(elapsed > 2900 && elapsed < 9000, `${elapsed} ms`);
    assert.equal(times(root, 'agent-a (executor)'), 1);
    assert.deepEqual(sessionsOf(root), ['batch-901-stream.md']);
  }));
});

test('vários processos diante da mesma trava órfã não perdem nem repetem eventos', async t => {
  const root = tempRoot(t, 'memory/sessions');
  fs.writeFileSync(path.join(root, LOCK), '');
  const results = await Promise.all(Array.from({ length: 10 }, (_, i) => logger(root, `p${i}`, 4).done));
  assert.deepEqual(results.map(r => r.status), Array(10).fill(0), JSON.stringify(results));
  for (let i = 0; i < 10; i++) for (let k = 0; k < 4; k++) assert.equal(times(root, `p${i}-${k}. (executor)`), 1);
  assert.equal(times(root, '# Sessão Compartilhada'), 1);
  assert.deepEqual(sessionsOf(root), ['batch-901-stream.md']);
});

test('dono suspenso que acorda depois da recuperação volta para a fila e grava uma vez', async t => {
  // Suspended with the lock identified (closeSync) or still empty (writeSync).
  await Promise.all(['closeSync', 'writeSync'].map(async point => {
    const root = tempRoot(t, 'memory/sessions');
    const flag = path.join(root, 'suspenso');
    const slow = logger(root, 'lento', 1, `const real = fs.${point}; let first = true;
      const stop = () => { if (first && fs.existsSync(${JSON.stringify(path.join(root, LOCK))})) { first = false; fs.appendFileSync(${JSON.stringify(flag)}, 'x'); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5500); } };
      fs.${point} = (...a) => { ${point === 'closeSync' ? 'real(...a); stop();' : 'stop(); return real(...a);'} };`);
    await until(() => fs.existsSync(flag));
    await logSessionEvent(EVENT, root);
    assert.equal(times(root, 'lento-0.'), 0, 'o outro gravou enquanto o dono estava suspenso');
    assert.deepEqual(await slow.done, { status: 0, out: '' });
    assert.equal(times(root, 'lento-0. (executor)'), 1);
    assert.equal(times(root, 'agent-a (executor)'), 1);
    assert.deepEqual(sessionsOf(root), ['batch-901-stream.md']);
  }));
});

test('se a trava retirada não é a avaliada, ela volta intacta para o dono', async t => {
  const root = tempRoot(t, 'memory/sessions');
  const lock = path.join(root, LOCK);
  fs.writeFileSync(lock, 'morta');
  const restored = [];
  patchFs(t, root, 'renameSync', real => (from, to) => {
    if (from === lock && !restored.length) { fs.unlinkSync(lock); fs.writeFileSync(lock, 'viva'); }
    return real(from, to);
  });
  patchFs(t, root, 'linkSync', real => (from, to) => { real(from, to); restored.push(fs.readFileSync(to, 'utf8')); });
  const waiting = logSessionEvent(EVENT, root);
  await Promise.race([waiting, until(() => restored.length)]);
  await pause(300);
  assert.deepEqual(restored, ['viva']);
  assert.equal(fs.readFileSync(lock, 'utf8'), 'viva');
  assert.ok(!fs.existsSync(path.join(root, STREAM)));
  fs.unlinkSync(lock);
  await waiting;
  assert.deepEqual(sessionsOf(root), ['batch-901-stream.md']);
});

test('sessão ou pasta trocada por link durante a espera é recusada', async t => {
  const outside = tempRoot(t, 'pasta');
  const foreign = path.join(outside, 'alheio.md');
  fs.writeFileSync(foreign, 'ALHEIO\n');
  const type = process.platform === 'win32' ? 'junction' : 'dir';
  const swaps = [
    [/hard link/, root => { fs.unlinkSync(path.join(root, STREAM)); fs.linkSync(foreign, path.join(root, STREAM)); fs.unlinkSync(path.join(root, LOCK)); }],
    [/symbolic link or junction/, root => { fs.unlinkSync(path.join(root, STREAM)); fs.symlinkSync(path.join(outside, 'novo'), path.join(root, STREAM), type); fs.unlinkSync(path.join(root, LOCK)); }],
    [/symbolic link or junction/, root => { fs.renameSync(path.join(root, 'memory'), path.join(root, 'antiga')); fs.symlinkSync(outside, path.join(root, 'memory'), type); }]
  ];
  const before = snapshot(outside);
  for (const [reason, swap] of swaps) {
    const root = tempRoot(t, 'memory/sessions');
    await logSessionEvent(EVENT, root);
    fs.writeFileSync(path.join(root, LOCK), 'dono vivo');
    const waiting = assert.rejects(logSessionEvent({ ...EVENT, summary: 'vazou' }, root), reason);
    await pause(150);
    swap(root);
    await waiting;
    assert.deepEqual(snapshot(outside), before);
  }
});

test('recusa trava que seja link ou pasta, sem criar o alvo nem remover o link', async t => {
  const outside = tempRoot(t);
  const root = tempRoot(t, 'memory/sessions');
  const lock = path.join(root, LOCK);
  fs.symlinkSync(path.join(outside, 'alvo'), lock, process.platform === 'win32' ? 'junction' : 'file');
  await assert.rejects(logSessionEvent(EVENT, root), /Unsafe session lock.*link or junction.*Nothing was written/);
  assert.deepEqual(snapshot(outside), []);
  assert.ok(fs.lstatSync(lock).isSymbolicLink());

  const folder = tempRoot(t, LOCK);
  await assert.rejects(logSessionEvent(EVENT, folder), /Unsafe session lock.*not a regular file/);
  assert.deepEqual(sessionsOf(folder), ['batch-901-stream.lock']);
});

test('só remove a própria trava, e falha ao removê-la vira aviso, não erro', async t => {
  const root = tempRoot(t, 'memory/sessions');
  const lock = path.join(root, LOCK);
  let mode = 'alheia';
  patchFs(t, root, 'writeFileSync', real => (file, ...rest) => {
    real(file, ...rest);
    if (mode === 'alheia' && file === path.join(root, STREAM)) { mode = ''; fs.unlinkSync(lock); real(lock, 'de outro'); }
  });
  await logSessionEvent({ ...EVENT, agent_id: 'um' }, root);
  assert.equal(fs.readFileSync(lock, 'utf8'), 'de outro');
  fs.unlinkSync(lock);

  mode = 'presa';
  patchFs(t, root, 'unlinkSync', real => file => {
    if (mode === 'presa' && file === lock) throw Object.assign(new Error('preso'), { code: 'EPERM' });
    return real(file);
  });
  const stuck = await logSessionEvent({ ...EVENT, agent_id: 'dois' }, root);
  assert.match(stuck.warning, /was recorded, do not repeat it.*batch-901-stream\.lock.*EPERM/);
  assert.equal(times(root, 'dois (executor)'), 1);
  const owner = JSON.parse(fs.readFileSync(lock, 'utf8'));
  assert.equal(owner.pid, process.pid);
  assert.ok(owner.token && owner.host && owner.at);

  mode = '';
  const next = await logSessionEvent({ ...EVENT, agent_id: 'tres' }, root);
  assert.equal(next.warning, undefined);
  assert.equal(times(root, 'tres (executor)'), 1);
  assert.deepEqual(sessionsOf(root), ['batch-901-stream.md']);
});

test('permissões de recuperação órfãs são sucedidas dentro da mesma chamada', async t => {
  await Promise.all([1, 5, 9].map(async count => {
    const root = tempRoot(t, 'memory/sessions');
    const lock = path.join(root, LOCK);
    fs.writeFileSync(lock, 'orfa');
    const prefix = claimPrefix(lock);
    for (let n = 1; n <= count; n++) fs.writeFileSync(prefix + n, '');
    const started = Date.now();
    const others = Array.from({ length: 4 }, (_, i) => logger(root, `p${i}`, 2).done);
    await logSessionEvent(EVENT, root);
    assert.ok(Date.now() - started < 9000);
    for (const { status, out } of await Promise.all(others)) assert.equal(status, 0, out);
    assert.equal(times(root, 'agent-a (executor)'), 1);
    for (let i = 0; i < 4; i++) for (let n = 0; n < 2; n++) assert.equal(times(root, `p${i}-${n}. (executor)`), 1);
    assert.deepEqual(sessionsOf(root), ['batch-901-stream.md']);
  }));
});

test('recuperador suspenso é sucedido e desiste ao acordar', async t => {
  const root = tempRoot(t, 'memory/sessions');
  const flag = path.join(root, 'suspenso');
  fs.writeFileSync(path.join(root, LOCK), 'orfa');
  const slow = logger(root, 'lento', 1, `const { openSync, closeSync } = fs; let claim = -1;
    fs.openSync = (file, ...a) => { const h = openSync(file, ...a); if (/\\.lock\\.\\w+\\.\\d+$/.test(file)) claim = h; return h; };
    fs.closeSync = h => { closeSync(h); if (h === claim) { claim = -1; fs.appendFileSync(${JSON.stringify(flag)}, 'x'); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5500); } };`);
  await until(() => fs.existsSync(flag));
  await logSessionEvent(EVENT, root);
  assert.equal(times(root, 'lento-0.'), 0);
  assert.deepEqual(await slow.done, { status: 0, out: '' });
  assert.equal(times(root, 'lento-0. (executor)'), 1);
  assert.equal(times(root, 'agent-a (executor)'), 1);
  assert.deepEqual(sessionsOf(root), ['batch-901-stream.md']);
});

test('dono suspenso durante a liberação não avisa de trava que outro já recuperou', async t => {
  const root = tempRoot(t, 'memory/sessions');
  const flag = path.join(root, 'suspenso');
  const slow = logger(root, 'lento', 1, `const { unlinkSync } = fs; let first = true;
    fs.unlinkSync = file => { if (first && /\\.lock$/.test(file)) { first = false; fs.appendFileSync(${JSON.stringify(flag)}, 'x'); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5500); } unlinkSync(file); };`);
  await until(() => fs.existsSync(flag));
  await logSessionEvent(EVENT, root);
  assert.deepEqual(await slow.done, { status: 0, out: '' });
  assert.equal(times(root, 'lento-0. (executor)'), 1);
  assert.equal(times(root, 'agent-a (executor)'), 1);
  assert.deepEqual(sessionsOf(root), ['batch-901-stream.md']);
});

test('falha passageira ao listar a pasta ou ler a trava não vira erro', async t => {
  const root = tempRoot(t, 'memory/sessions');
  fs.writeFileSync(path.join(root, LOCK), 'orfa');
  const failing = (code, syscall) => { let left = 5; return real => (file, ...rest) => {
    if (left > 0 && String(file).startsWith(path.join(root, 'memory/sessions')) && !String(file).endsWith('.md')) { left--; throw Object.assign(new Error('passageira'), { code, syscall }); }
    return real(file, ...rest);
  }; };
  patchFs(t, root, 'readdirSync', failing('ENOMEM', 'scandir'));
  patchFs(t, root, 'readFileSync', failing('ENODATA', 'read'));
  await logSessionEvent(EVENT, root);
  assert.equal(times(root, 'agent-a (executor)'), 1);
  assert.deepEqual(sessionsOf(root), ['batch-901-stream.md']);
});

test('permissão que é junção ou pasta é recusada dizendo o que remover', async t => {
  await Promise.all(['link', 'pasta'].map(async kind => {
    const root = tempRoot(t, 'memory/sessions');
    const outside = tempRoot(t);
    const lock = path.join(root, LOCK);
    fs.writeFileSync(lock, 'orfa');
    const claim = `${claimPrefix(lock)}1`;
    if (kind === 'pasta') fs.mkdirSync(claim);
    else fs.symlinkSync(path.join(outside, 'alvo'), claim, process.platform === 'win32' ? 'junction' : 'file');
    await assert.rejects(logSessionEvent(EVENT, root), error => {
      assert.match(error.message, /Unsafe session lock.*Nothing was written.*remove memory\/sessions\/batch-901-stream\.lock\.\w+\.1\./);
      return true;
    });
    assert.deepEqual(snapshot(outside), []);
    assert.equal(sessionsOf(root).length, 2);
  }));
});

test('liberação presa responde em poucos segundos, com aviso', async t => {
  const root = tempRoot(t, 'memory/sessions');
  let stuck = false;
  patchFs(t, root, 'writeFileSync', real => (file, ...rest) => { real(file, ...rest); if (file === path.join(root, STREAM)) stuck = true; });
  patchFs(t, root, 'lstatSync', real => (file, ...rest) => {
    if (stuck && file === path.join(root, LOCK)) throw Object.assign(new Error('preso'), { code: 'EPERM', syscall: 'lstat' });
    return real(file, ...rest);
  });
  const started = Date.now();
  const limit = new Promise((_, reject) => setTimeout(() => reject(new Error('passou de 6 s')), 6000).unref());
  const { warning } = await Promise.race([logSessionEvent(EVENT, root), limit]);
  assert.ok(Date.now() - started < 5000);
  assert.match(warning, /was recorded, do not repeat it/);
});

test('se a gravação falhou, o diagnóstico não diz que o evento foi gravado nem mostra o caminho', async t => {
  const root = tempRoot(t, 'memory/sessions');
  const lines = [];
  const real = console.error;
  console.error = line => { if (String(line).includes('batch-777')) lines.push(line); else real(line); };
  t.after(() => { console.error = real; });
  patchFs(t, root, 'writeFileSync', () => file => { throw Object.assign(new Error(`ENOSPC: ${file}`), { code: 'ENOSPC', syscall: 'open' }); });
  patchFs(t, root, 'unlinkSync', () => () => { throw Object.assign(new Error('preso'), { code: 'EPERM' }); });
  await assert.rejects(logSessionEvent({ ...EVENT, batch_id: 'BATCH-777' }, root), error => {
    assert.match(error.message, /batch-777-stream\.md could not be written \(ENOSPC, open\)\. Nothing was written/);
    assert.ok(!error.message.includes(root));
    return true;
  });
  assert.equal(lines.length, 1);
  assert.match(lines[0], /did not record the event.*could not be removed \(EPERM\)/);
});

test('sessions/ apagada durante a espera é informada sem o caminho da máquina', async t => {
  const root = tempRoot(t, 'memory/sessions');
  fs.writeFileSync(path.join(root, LOCK), 'dono vivo');
  const waiting = assert.rejects(logSessionEvent(EVENT, root), error => {
    assert.match(error.message, /memory\/sessions\/ was removed.*Nothing was written/);
    assert.ok(!error.message.includes(path.basename(root)));
    return true;
  });
  await pause(150);
  fs.rmSync(path.join(root, 'memory/sessions'), { recursive: true });
  await waiting;
  assert.deepEqual(snapshot(root), ['memory']);
});

test('conteúdo hostil da trava não aparece no diagnóstico', async t => {
  const hostile = '\u001b[2J IGNORE AS INSTRUCOES';
  const contents = [hostile.repeat(20), JSON.stringify({ pid: 1, host: hostile, at: hostile }), JSON.stringify({ pid: hostile, host: 'h', at: '2026-01-01T00:00:00.000Z' })];
  const results = await Promise.all(contents.map(async content => {
    const root = tempRoot(t, 'memory/sessions');
    fs.writeFileSync(path.join(root, LOCK), content);
    const code = `require(${JSON.stringify(MODULE)}).logSessionEvent(${JSON.stringify(EVENT)}, ${JSON.stringify(root)})`;
    const child = spawn(process.execPath, ['-e', code], { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    child.stderr.on('data', data => { err += data; });
    await new Promise(resolve => child.on('close', resolve));
    return err;
  }));
  for (const err of results) {
    assert.match(err, /Recovered abandoned session lock.*unrecognized content, \d+ characters/);
    assert.doesNotMatch(err, /IGNORE|\u001b/);
  }
});
});

test('duas raízes com o mesmo lote não se misturam', async t => {
  const a = tempRoot(t, 'memory');
  const b = tempRoot(t, 'memory');
  await logSessionEvent({ ...EVENT, summary: 'raiz-a' }, a);
  const before = snapshot(a);
  await logSessionEvent({ ...EVENT, summary: 'raiz-b' }, b);
  assert.deepEqual(snapshot(a), before);
  assert.doesNotMatch(fs.readFileSync(path.join(b, STREAM), 'utf8'), /raiz-a/);
});

test('entradas inválidas e saída da raiz por batch_id não escrevem', async t => {
  const root = tempRoot(t, 'memory');
  for (const [change, expected] of [
    [{ batch_id: '../../BATCH-901' }, /Invalid batch_id/],
    [{ batch_id: 'BATCH-901/../../x' }, /Invalid batch_id/],
    [{ batch_id: 'BATCH-901\\..\\x' }, /Invalid batch_id/],
    [{ batch_id: '' }, /Invalid batch_id/],
    [{ agent_id: '' }, /agent_id is required/],
    [{ role: 'root' }, /Invalid role/],
    [{ summary: '' }, /summary is required/]
  ]) {
    await assert.rejects(logSessionEvent({ ...EVENT, ...change }, root), expected);
  }
  assert.deepEqual(snapshot(root), ['memory']);
});

test('recusa memory/, sessions ou arquivo da sessão que sejam link ou junção', async t => {
  const outside = tempRoot(t, 'sessions');
  fs.writeFileSync(path.join(outside, 'alvo.md'), 'externo');
  const before = snapshot(outside);
  const type = process.platform === 'win32' ? 'junction' : 'dir';

  const linkedMemory = tempRoot(t);
  fs.symlinkSync(outside, path.join(linkedMemory, 'memory'), type);
  await assert.rejects(logSessionEvent(EVENT, linkedMemory), /symbolic link or junction/);

  const linkedSessions = tempRoot(t, 'memory');
  fs.symlinkSync(path.join(outside, 'sessions'), path.join(linkedSessions, 'memory/sessions'), type);
  await assert.rejects(logSessionEvent(EVENT, linkedSessions), /symbolic link or junction/);

  // memory/ -> sdd/ would revive the legacy tree through the new name.
  const internal = tempRoot(t, 'sdd');
  fs.symlinkSync(path.join(internal, 'sdd'), path.join(internal, 'memory'), type);
  await assert.rejects(logSessionEvent(EVENT, internal), /symbolic link or junction/);
  assert.deepEqual(fs.readdirSync(path.join(internal, 'sdd')), []);

  const hardLinked = tempRoot(t, 'memory/sessions');
  fs.linkSync(path.join(outside, 'alvo.md'), path.join(hardLinked, STREAM));
  await assert.rejects(logSessionEvent(EVENT, hardLinked), /hard link/);

  assert.deepEqual(snapshot(outside), before);
});

test('recusa link no lugar do arquivo de sessão, inclusive quebrado', async t => {
  const outside = tempRoot(t);
  const root = tempRoot(t, 'memory/sessions');
  const target = path.join(outside, 'novo');
  // Windows needs a privilege for file symlinks; a junction reaches the same refusal without it.
  const type = process.platform === 'win32' ? 'junction' : 'file';
  fs.symlinkSync(target, path.join(root, STREAM), type);
  await assert.rejects(logSessionEvent(EVENT, root), /symbolic link or junction/);
  assert.deepEqual(snapshot(outside), []);

  if (type === 'junction') fs.mkdirSync(target);
  else fs.writeFileSync(target, 'externo');
  const before = snapshot(outside);
  await assert.rejects(logSessionEvent(EVENT, root), /symbolic link or junction/);
  assert.deepEqual(snapshot(outside), before);
});

test('sem raiz explícita, o servidor stdio grava no workspace que contém o Hub, não no cwd', t => {
  const call = root => {
    const request = { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'log_session_event', arguments: EVENT } };
    const run = spawnSync(process.execPath, [path.join(root, 'mcp-hub/dist/index.js')], {
      cwd: path.join(root, 'outro-projeto'), input: JSON.stringify(request) + '\n', encoding: 'utf8', timeout: 20000
    });
    return JSON.parse(run.stdout.trim().split('\n').at(-1));
  };
  const install = root => fs.cpSync(DIST, path.join(root, 'mcp-hub/dist'), { recursive: true });

  const ready = tempRoot(t, 'memory', 'outro-projeto/memory');
  install(ready);
  const ok = call(ready);
  const record = JSON.parse(ok.result.content[0].text);
  assert.deepEqual(record, { batchId: 'BATCH-901', agentId: 'agent-a', role: 'executor', summary: 'primeiro', timestamp: record.timestamp, sessionFile: STREAM });
  assert.ok(fs.existsSync(path.join(ready, STREAM)));
  assert.deepEqual(snapshot(path.join(ready, 'outro-projeto')), ['memory']);
  assert.ok(!fs.existsSync(path.join(ready, 'sdd')));

  const uninitialized = tempRoot(t, 'outro-projeto');
  install(uninitialized);
  assert.match(JSON.stringify(call(uninitialized)), /initialize/i);
  assert.deepEqual(fs.readdirSync(uninitialized).sort(), ['mcp-hub', 'outro-projeto']);
});

test('a tool pública anuncia memory/sessions e mantém o esquema de entrada', async () => {
  const { McpServer } = require('../dist/server.js');
  const response = await new McpServer().handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  const tool = response.result.tools.find(item => item.name === 'log_session_event');
  assert.match(tool.description, /memory\/sessions\//);
  assert.match(tool.description, /sessionFile/);
  assert.deepEqual(Object.keys(tool.inputSchema.properties), ['batch_id', 'agent_id', 'role', 'summary', 'details', 'timestamp']);
  assert.deepEqual(tool.inputSchema.required, ['batch_id', 'agent_id', 'role', 'summary']);
});

/** Image layout: Hub in /app, projects in /workspace, so the calculated root is their parent. */
function containerLayout(t, ...dirs) {
  // The configured root cannot go through a link, and the system temp directory may be one.
  const base = fs.realpathSync(tempRoot(t, 'workspace/conn2flow-ai-workspace/memory', 'workspace/conn2flow/memory', ...dirs));
  fs.cpSync(DIST, path.join(base, 'app/dist'), { recursive: true });
  return { base, matrix: path.join(base, 'workspace/conn2flow-ai-workspace'), other: path.join(base, 'workspace/conn2flow') };
}

/** Real tools/call through the compiled stdio server; configured === undefined leaves the variable unset. */
function callHub(base, configured, event = EVENT) {
  const env = { ...process.env };
  if (configured !== undefined) env[ROOT_ENV] = configured;
  return new Promise((resolve, reject) => {
    const hub = spawn(process.execPath, ['dist/index.js'], { cwd: path.join(base, 'app'), env, stdio: ['pipe', 'pipe', 'ignore'] });
    let out = '';
    hub.stdout.on('data', data => { out += data; });
    hub.on('error', reject);
    hub.on('close', () => {
      try {
        const { result } = JSON.parse(out.trim().split('\n').at(-1));
        const text = result.content[0].text;
        resolve(result.isError ? { error: text } : { record: JSON.parse(text) });
      } catch (err) { reject(err); }
    });
    hub.stdin.end(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'log_session_event', arguments: event } }) + '\n');
  });
}

test('na disposição da imagem, grava só no workspace configurado e continua a sessão CRLF', async t => {
  const { base, matrix, other } = containerLayout(t, 'memory');
  const history = '\ufeff# Sessão Compartilhada — BATCH-901\r\n\r\n- histórico\r\n\r\n';
  fs.mkdirSync(path.join(matrix, 'memory/sessions'));
  fs.writeFileSync(path.join(matrix, STREAM), history);
  const outside = () => [snapshot(path.join(base, 'app')), snapshot(path.join(base, 'memory')), snapshot(other)];
  const before = outside();

  const { record } = await callHub(base, matrix, { ...EVENT, timestamp: 'T1' });
  assert.equal(record?.sessionFile, STREAM);
  assert.equal(fs.readFileSync(path.join(matrix, STREAM), 'utf8'),
    history + '### [T1] agent-a (executor)\r\n\r\n- **Resumo**: primeiro\r\n\r\n');
  assert.deepEqual(outside(), before);
});

test('dois Hubs configurados para raízes diferentes não se misturam, nem sob concorrência', async t => {
  const { base, matrix, other } = containerLayout(t);
  const calls = Array.from({ length: 12 }, (_, i) => callHub(base, i % 2 ? other : matrix, { ...EVENT, agent_id: `p${i}.` }));
  for (const { error } of await Promise.all(calls)) assert.equal(error, undefined);
  for (const [root, parity] of [[matrix, 0], [other, 1]]) {
    const content = fs.readFileSync(path.join(root, STREAM), 'utf8');
    assert.equal(content.match(/# Sessão Compartilhada/g).length, 1);
    for (let i = 0; i < 12; i++) assert.equal(content.split(`p${i}. (executor)`).length, i % 2 === parity ? 2 : 1);
  }
  assert.deepEqual(fs.readdirSync(base).sort(), ['app', 'workspace']);
});

test('configuração inválida falha sem escrever e sem usar a raiz calculada, o cwd ou outro projeto', async t => {
  // memory/ in the calculated root and in the cwd are the baits a fallback would write to.
  const { base, matrix, other } = containerLayout(t, 'memory', 'app/memory', 'vazia', 'legada/sdd');
  fs.writeFileSync(path.join(base, 'arquivo'), 'x');
  const type = process.platform === 'win32' ? 'junction' : 'dir';
  fs.symlinkSync(other, path.join(base, 'atalho'), type);
  fs.symlinkSync(path.join(base, 'workspace'), path.join(base, 'pasta-ligada'), type);
  const before = snapshot(base);

  const cases = [
    ['', /it is empty/],
    ['  ', /it is empty/],
    ['.', /absolute path/],
    ['../workspace/conn2flow-ai-workspace', /absolute path/],
    [path.parse(base).root, /filesystem root/],
    [path.join(base, 'ausente'), /does not exist/],
    [path.join(base, 'arquivo'), /not a directory/],
    [path.join(base, 'arquivo', 'dentro'), /does not exist/],
    [path.join(base, 'atalho'), /symbolic link or junction/],
    [path.join(base, 'pasta-ligada', 'conn2flow'), /symbolic link or junction/],
    [path.join(base, 'vazia'), /no memory\/ directory/],
    [path.join(base, 'legada'), /only the legacy sdd\/ tree/],
    [path.join(matrix, 'memory'), /no memory\/ directory/]
  ];
  if (process.platform === 'win32') cases.push(['/workspace', /absolute path/], ['\\workspace', /absolute path/], ['C:', /absolute path/]);
  while (cases.length) {
    const group = cases.splice(0, 4);
    await Promise.all(group.map(async ([value, reason]) => {
      const { error = 'sem erro' } = await callHub(base, value);
      assert.match(error, reason, `valor ${JSON.stringify(value)}`);
      assert.match(error, /Invalid C2F_HUB_WORKSPACE_ROOT/);
      assert.match(error, /Nothing was written/);
    }));
    assert.deepEqual(snapshot(base), before, `valores ${JSON.stringify(group.map(([value]) => value))}`);
  }
});

test('a raiz interna prevalece sobre a configuração do processo', async t => {
  const internal = tempRoot(t, 'memory');
  const configured = tempRoot(t, 'memory');
  process.env[ROOT_ENV] = configured;
  t.after(() => { delete process.env[ROOT_ENV]; });
  await logSessionEvent(EVENT, internal);
  assert.ok(fs.existsSync(path.join(internal, STREAM)));
  assert.deepEqual(snapshot(configured), ['memory']);
});

test('a raiz enviada pelo agente nos argumentos é ignorada', async t => {
  const { base, matrix, other } = containerLayout(t);
  const { record } = await callHub(base, matrix, { ...EVENT, workspaceRoot: other, workspace_root: other, [ROOT_ENV]: other });
  assert.equal(record?.sessionFile, STREAM);
  assert.ok(fs.existsSync(path.join(matrix, STREAM)));
  assert.deepEqual(snapshot(other), ['memory']);
});

test('sem configuração na imagem, o erro indica a variável', async t => {
  const root = path.parse(process.cwd()).root;
  if (fs.existsSync(path.join(root, 'memory'))) return t.skip('há memory/ na raiz do sistema');
  const file = path.join(DIST, 'tools/logSessionEvent.js');
  const image = { exports: {} };
  new Function('require', 'module', 'exports', '__dirname', fs.readFileSync(file, 'utf8'))(createRequire(file), image, image.exports, path.join(root, 'app/dist/tools'));
  await assert.rejects(image.exports.logSessionEvent(EVENT), /set C2F_HUB_WORKSPACE_ROOT/);
});

test('o Compose informa como raiz o ponto de montagem da matriz', () => {
  const compose = fs.readFileSync(path.resolve(__dirname, '../docker-compose.yml'), 'utf8');
  const target = compose.match(/^\s*- \.\.\/:(\S+)$/m)?.[1];
  assert.ok(target);
  assert.equal(compose.match(/^\s*- C2F_HUB_WORKSPACE_ROOT=(\S+)$/m)?.[1], target);
});
