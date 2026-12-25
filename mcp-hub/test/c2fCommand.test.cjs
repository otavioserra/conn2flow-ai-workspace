const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const SOURCE = path.join(__dirname, '../dist/tools/c2fCommand.js');

// Layout <git>/workspace/mcp-hub/dist/tools with the compiled module, so nothing depends on this machine.
function layout(t) {
  const git = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'c2f core ção ')));
  const cwd = process.cwd();
  const saved = process.env.C2F_CORE_ROOT;
  delete process.env.C2F_CORE_ROOT;
  t.after(() => {
    process.chdir(cwd);
    if (saved === undefined) delete process.env.C2F_CORE_ROOT; else process.env.C2F_CORE_ROOT = saved;
    fs.rmSync(git, { recursive: true, force: true });
  });
  const tools = path.join(git, 'workspace/mcp-hub/dist/tools');
  fs.mkdirSync(tools, { recursive: true });
  fs.copyFileSync(SOURCE, path.join(tools, 'c2fCommand.js'));
  const away = path.join(git, 'a/b/c/away');
  fs.mkdirSync(away, { recursive: true });
  process.chdir(away);
  const core = (relative) => {
    const dir = path.join(git, relative);
    fs.mkdirSync(path.join(dir, 'cli'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'cli/c2f.php'), '<?php');
    return dir;
  };
  return { git, away, core, hub: require(path.join(tools, 'c2fCommand.js')) };
}

test('finds the Core next to the workspace that contains the Hub, from any working directory', t => {
  const { core, hub } = layout(t);
  const sibling = core('conn2flow');
  assert.equal(hub.resolveConn2FlowRoot(), sibling);
  assert.equal(hub.resolveConn2FlowRoot(path.join(sibling, 'missing')), sibling);
});

test('explicit path wins over C2F_CORE_ROOT, which wins over the working directory, which wins over the sibling', t => {
  const { git, core, hub } = layout(t);
  const sibling = core('conn2flow');
  const near = core('a/b/c/conn2flow');
  assert.equal(hub.resolveConn2FlowRoot(), near);
  process.env.C2F_CORE_ROOT = core('elsewhere');
  assert.equal(hub.resolveConn2FlowRoot(), path.join(git, 'elsewhere'));
  assert.equal(hub.resolveConn2FlowRoot(sibling), sibling);
});

test('an invalid C2F_CORE_ROOT is an error and never falls back to another Core', async t => {
  const { git, core, hub } = layout(t);
  core('conn2flow');
  core('a/b/c/away/relative');
  for (const value of ['', 'relative', path.join(git, 'missing'), path.join(git, 'workspace')]) {
    process.env.C2F_CORE_ROOT = value;
    assert.throws(() => hub.resolveConn2FlowRoot(), /Invalid C2F_CORE_ROOT/, value);
    await assert.rejects(hub.executeC2fCommand({ command: 'x' }), /Invalid C2F_CORE_ROOT/);
  }
});

test('without any Core the answer stays relative to the working directory', { skip: fs.existsSync('/workspace/conn2flow') }, t => {
  const { git, hub } = layout(t);
  fs.mkdirSync(path.join(git, 'conn2flow'));
  assert.equal(hub.resolveConn2FlowRoot(), path.join(git, 'a/b/c/conn2flow'));
});
