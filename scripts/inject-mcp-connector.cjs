const fs = require('fs');
const os = require('os');
const path = require('path');

const targetName = process.argv[2];
const filePath = process.argv[3];
const entryPoint = process.argv[4];

if (!filePath || !entryPoint) {
  console.error('Usage: node inject-mcp-connector.cjs <targetName> <filePath> <entryPoint>');
  process.exit(1);
}

// REQ-162: workspace configs are versioned, so they must not carry the machine's user name.
// Compare real paths: a symlink, junction or 8.3 name must not turn an inner path into an absolute one.
function real(target) {
  try {
    return fs.realpathSync.native(target);
  } catch (e) {
    const parent = path.dirname(target);
    return parent === target ? target : path.join(real(parent), path.basename(target));
  }
}

const WORKSPACE = real(path.resolve(__dirname, '..'));

function relativeInside(base, target) {
  const relative = path.relative(base, target);
  const outside = !relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative);
  return outside ? null : relative.split(path.sep).join('/');
}

function portableEntry(configPath, entry) {
  const config = real(path.resolve(configPath));
  const target = real(path.resolve(entry));
  // Cursor and VS Code expand these variables; other workspace clients resolve paths from the project root.
  const expandsVariables = ['.cursor', '.vscode'].includes(path.basename(path.dirname(config)).toLowerCase());
  const inWorkspace = relativeInside(WORKSPACE, target);
  if (inWorkspace && relativeInside(WORKSPACE, config)) {
    return expandsVariables ? `\${workspaceFolder}/${inWorkspace}` : inWorkspace;
  }
  const inHome = relativeInside(real(os.homedir()), target);
  if (expandsVariables && inHome) return `\${userHome}/${inHome}`;
  // Per-user configs outside any repository (Claude Desktop) need the absolute path: that client expands nothing.
  return entry;
}

try {
  const entry = portableEntry(filePath, entryPoint);
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  let data = {};
  if (fs.existsSync(filePath)) {
    const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '').trim();
    // Never rewrite what could not be read: the other servers in the file would be lost.
    // The parser's own message is left out because it quotes the file, which may hold keys.
    try {
      if (raw) data = JSON.parse(raw);
    } catch (e) {
      data = null;
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error(`${filePath} is not a valid JSON object (comments and trailing commas are not supported). Nothing was written; fix the file and run again.`);
    }
  }

  // 1. Format for Claude Desktop & Cursor (mcpServers)
  if (!data.mcpServers || typeof data.mcpServers !== 'object') {
    data.mcpServers = {};
  }
  data.mcpServers['conn2flow-hub'] = {
    command: 'node',
    args: [entry]
  };

  // 2. Format for VS Code Native MCP & Copilot (servers)
  if (!data.servers || typeof data.servers !== 'object') {
    data.servers = {};
  }
  data.servers['conn2flow-hub'] = {
    type: 'stdio',
    command: 'node',
    args: [entry]
  };

  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  console.log(`  ✔ [${targetName}] Injected into: ${filePath}`);
} catch (err) {
  console.error(`  ✖ [${targetName}] Failed: ${err.message}`);
  process.exit(1);
}
