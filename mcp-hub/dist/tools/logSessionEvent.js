"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.WORKSPACE_ROOT_ENV = void 0;
exports.logSessionEvent = logSessionEvent;
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const sessionLock_js_1 = require("./sessionLock.js");
/** Hub process setting: absolute root of the workspace whose memory/sessions/ receives the events. */
exports.WORKSPACE_ROOT_ENV = 'C2F_HUB_WORKSPACE_ROOT';
/** lstat that treats only a missing entry as absent; dangling links are still reported. */
function entryAt(target) {
    try {
        return fs.lstatSync(target);
    }
    catch (err) {
        if (err.code === 'ENOENT')
            return null;
        throw err;
    }
}
/** Links below the root are refused even when internal: memory/ -> sdd/ would revive the legacy tree. */
function requireEntry(stat, label, kind) {
    if (stat.isSymbolicLink()) {
        throw new Error(`Unsafe session destination: ${label} is a symbolic link or junction. Nothing was written.`);
    }
    if (kind === 'directory' && !stat.isDirectory()) {
        throw new Error(`Unsafe session destination: ${label} is not a directory. Nothing was written.`);
    }
    if (kind === 'file' && !stat.isFile()) {
        throw new Error(`Unsafe session destination: ${label} is not a regular file. Nothing was written.`);
    }
    if (kind === 'file' && stat.nlink > 1) {
        throw new Error(`Unsafe session destination: ${label} is a hard link shared with another path. Nothing was written.`);
    }
}
/** Resolve memory/sessions of an initialized workspace; never creates memory/ itself. */
function resolveSessionsDir(workspaceRoot) {
    const memoryDir = path.join(workspaceRoot, 'memory');
    const memory = entryAt(memoryDir);
    if (!memory) {
        throw new Error(entryAt(path.join(workspaceRoot, 'sdd'))
            ? 'This workspace has only the legacy sdd/ tree: migrate it to memory/ with the MDD installer before logging sessions. Nothing was written.'
            : 'This workspace has no memory/ directory: initialize MDD before logging sessions. Nothing was written.');
    }
    requireEntry(memory, 'memory/', 'directory');
    const sessionsDir = path.join(memoryDir, 'sessions');
    const sessions = entryAt(sessionsDir);
    if (sessions)
        requireEntry(sessions, 'memory/sessions/', 'directory');
    return sessionsDir;
}
/**
 * Check the root configured by the operator. It must be the real directory: a link anywhere in the
 * path could point the sessions at another project, so it is refused instead of followed.
 */
function requireConfiguredRoot(value) {
    if (value.trim() === '') {
        throw new Error('it is empty. Set the absolute workspace root or remove the variable. Nothing was written.');
    }
    // On Windows '/x' and '\\x' count as absolute but depend on the current drive.
    const driveRelative = process.platform === 'win32' && /^[\\/]$/.test(path.parse(value).root);
    if (!path.isAbsolute(value) || driveRelative) {
        throw new Error('it must be an absolute path. Nothing was written.');
    }
    const root = path.resolve(value);
    if (root === path.parse(root).root) {
        throw new Error('it is the filesystem root, not a workspace. Nothing was written.');
    }
    let stat;
    let real;
    try {
        stat = fs.lstatSync(root);
        real = fs.realpathSync(root);
    }
    catch (err) {
        throw new Error(err.code === 'ENOENT' || err.code === 'ENOTDIR'
            ? 'the directory does not exist; check the path or the mount. Nothing was written.'
            : `the directory cannot be read (${err.code}). Nothing was written.`);
    }
    if (stat.isSymbolicLink() || real !== root) {
        throw new Error('the path goes through a symbolic link or junction; use the real path. Nothing was written.');
    }
    if (!stat.isDirectory()) {
        throw new Error('it is not a directory. Nothing was written.');
    }
    return root;
}
/**
 * Sessions directory by precedence: internal argument, C2F_HUB_WORKSPACE_ROOT, workspace that
 * contains the compiled Hub. A setting that is present but invalid fails; it never falls through.
 */
function locateSessionsDir(workspaceRoot) {
    if (workspaceRoot !== undefined)
        return resolveSessionsDir(workspaceRoot);
    const configured = process.env[exports.WORKSPACE_ROOT_ENV];
    if (configured !== undefined) {
        try {
            return resolveSessionsDir(requireConfiguredRoot(configured));
        }
        catch (err) {
            throw new Error(`Invalid ${exports.WORKSPACE_ROOT_ENV} (${JSON.stringify(configured)}): ${err.message}`);
        }
    }
    const hubWorkspace = path.resolve(__dirname, '../../../');
    try {
        return resolveSessionsDir(hubWorkspace);
    }
    catch (err) {
        // Typical of the container image, where the Hub is not inside the mounted workspace.
        if (hubWorkspace !== path.parse(hubWorkspace).root)
            throw err;
        throw new Error(`${err.message} The Hub runs outside a workspace: set ${exports.WORKSPACE_ROOT_ENV} to the mounted one.`);
    }
}
/**
 * Entry adjusted to an existing file: separated when the last line is open, and in the file's
 * line ending. The first line break decides, so a mixed file always gets the same answer.
 */
function continueSession(sessionFile, entry) {
    const history = fs.readFileSync(sessionFile, 'utf-8');
    const text = history.endsWith('\n') ? entry : `\n\n${entry}`;
    return /^[^\n]*\r\n/.test(history) ? text.replace(/\r?\n/g, '\r\n') : text;
}
/**
 * Append a structured event to the shared batch session timeline in memory/sessions/.
 *
 * The workspace must already have memory/. Without workspaceRoot (internal, never exposed to the
 * agent) the root comes from C2F_HUB_WORKSPACE_ROOT or, when unset, from the workspace that
 * contains the compiled Hub; never from the caller's working directory.
 */
async function logSessionEvent(args, workspaceRoot) {
    if (!args.batch_id || !/^BATCH-\d+$/i.test(args.batch_id)) {
        throw new Error(`Invalid batch_id: '${args.batch_id}'`);
    }
    if (!args.agent_id || typeof args.agent_id !== 'string') {
        throw new Error('agent_id is required');
    }
    if (!['architect', 'executor', 'reviewer', 'human'].includes(args.role)) {
        throw new Error(`Invalid role: '${args.role}'`);
    }
    if (!args.summary || typeof args.summary !== 'string') {
        throw new Error('summary is required');
    }
    const batchNormalized = args.batch_id.toUpperCase();
    const sessionsDir = locateSessionsDir(workspaceRoot);
    const fileName = `${batchNormalized.toLowerCase()}-stream.md`;
    const sessionFile = path.join(sessionsDir, fileName);
    const now = args.timestamp || new Date().toISOString();
    const relativeFile = `memory/sessions/${fileName}`;
    const initialHeader = `# Sessão Compartilhada — ${batchNormalized}\n\n* **Início**: ${now}\n* **Lote**: ${batchNormalized}\n\n## Timeline da Sessão\n\n`;
    let entry = `### [${now}] ${args.agent_id} (${args.role})\n\n- **Resumo**: ${args.summary}\n`;
    if (args.details && args.details.trim().length > 0) {
        entry += `- **Detalhes**:\n${args.details.trim()}\n`;
    }
    entry += '\n';
    // Repeated under the lock: the destination may change while this call waits for its turn.
    const guard = () => {
        if (locateSessionsDir(workspaceRoot) !== sessionsDir)
            throw new Error('The workspace root changed. Nothing was written.');
        const existing = entryAt(sessionFile);
        if (existing)
            requireEntry(existing, relativeFile, 'file');
    };
    guard();
    let writing = false;
    const appendEvent = () => (0, sessionLock_js_1.withSessionLock)(sessionFile.replace(/\.md$/, '.lock'), guard, stillOwner => {
        // Reading may be slow (file still in the cloud), so the checks come after it.
        const isNew = !entryAt(sessionFile);
        if (!isNew)
            guard();
        const text = isNew || fs.statSync(sessionFile).size === 0 ? initialHeader + entry : continueSession(sessionFile, entry);
        guard();
        if (!stillOwner())
            return null;
        writing = true;
        // 'ax' fails when the file exists: a Hub without this lock may have just created it.
        try {
            fs.writeFileSync(sessionFile, text, { encoding: 'utf-8', flag: isNew ? 'ax' : 'a' });
        }
        catch (err) {
            if (err.syscall === 'open')
                writing = false;
            if (isNew && err.code === 'EEXIST')
                return null;
            throw err;
        }
        return true;
    });
    let warning;
    try {
        fs.mkdirSync(sessionsDir, { recursive: true });
        ({ warning } = await appendEvent());
    }
    catch (err) {
        // System errors carry absolute paths of this machine.
        if (!err.syscall)
            throw err;
        throw new Error(`${relativeFile} could not be written (${err.code}, ${err.syscall}). ${writing
            ? 'The event may be incomplete: check the end of the file before repeating it.'
            : 'Nothing was written.'}`);
    }
    return {
        batchId: batchNormalized,
        agentId: args.agent_id,
        role: args.role,
        summary: args.summary,
        details: args.details,
        timestamp: now,
        sessionFile: relativeFile,
        ...(warning ? { warning } : {})
    };
}
