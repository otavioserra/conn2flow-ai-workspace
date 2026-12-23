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
exports.BRANCH_PATTERN = exports.GitObservationError = void 0;
exports.isNetworkPath = isNetworkPath;
exports.normalizeDir = normalizeDir;
exports.observeWorktree = observeWorktree;
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
class GitObservationError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
        this.name = 'GitObservationError';
    }
}
exports.GitObservationError = GitObservationError;
const OBJECT_ID = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
exports.BRANCH_PATTERN = /^(?!.*\.\.)(?![./])[\p{L}\p{M}\p{N}._/@+#=,%-]{1,200}$/u;
const notWorktree = () => new GitObservationError('not_a_worktree', 'worktree_path must be the absolute top folder of a readable Git worktree');
const network = () => new GitObservationError('unsupported_path', 'the worktree or its Git directory is on a network path; use the local path');
const noHead = () => new GitObservationError('head_unresolved', 'the current commit could not be read (no commit yet, or unsupported ref storage)');
/**
 * Network share on Windows. The same repository opened locally and by a share would look like two roots,
 * so a share is refused. `\\?\C:\` is only another spelling of a local path.
 */
function isNetworkPath(value) {
    return process.platform === 'win32' && /^[\\/]{2}/.test(value) && !/^[\\/]{2}\?[\\/][A-Za-z]:[\\/]/.test(value);
}
/** File content, or null when it does not exist. */
function readOptional(file) {
    try {
        return fs.readFileSync(file, 'utf-8');
    }
    catch (err) {
        if (err.code === 'ENOENT' || err.code === 'ENOTDIR')
            return null;
        throw err;
    }
}
/** One spelling per directory: real letter case, no links or 8.3 names; Windows ignores the case. */
function normalizeDir(directory) {
    const real = fs.realpathSync.native(directory).normalize('NFC');
    return process.platform === 'win32' ? real.toLowerCase() : real;
}
function locate(worktreePath) {
    const entry = path.join(worktreePath, '.git');
    let gitDir = entry;
    if (!fs.statSync(entry).isDirectory()) {
        const pointer = /^gitdir: ([^\r\n]+)\r?\n?$/.exec(fs.readFileSync(entry, 'utf-8'));
        if (!pointer)
            throw notWorktree();
        gitDir = path.resolve(worktreePath, pointer[1]);
        if (isNetworkPath(gitDir))
            throw network();
    }
    const common = readOptional(path.join(gitDir, 'commondir'));
    const commonDir = common === null ? gitDir : path.resolve(gitDir, common.trim());
    if (isNetworkPath(commonDir))
        throw network();
    if (!fs.statSync(path.join(commonDir, 'objects')).isDirectory())
        throw notWorktree();
    return { gitDir, commonDir, headText: fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf-8').trim() };
}
function readRef(commonDir, ref) {
    const loose = readOptional(path.join(commonDir, ref));
    if (loose !== null)
        return loose.trim();
    // A ref being packed right now leaves the loose file after packed-refs has it.
    const packed = readOptional(path.join(commonDir, 'packed-refs')) ?? '';
    for (const line of packed.split(/\r?\n/)) {
        if (line.slice(line.indexOf(' ') + 1) === ref)
            return line.slice(0, line.indexOf(' '));
    }
    return '';
}
function observeWorktree(worktreePath) {
    // On Windows '/x' counts as absolute but depends on the current drive.
    if (typeof worktreePath !== 'string' || worktreePath.length > 1024 || worktreePath.includes('\0') || !path.isAbsolute(worktreePath)
        || (process.platform === 'win32' && /^[\\/]$/.test(path.parse(worktreePath).root))) {
        throw notWorktree();
    }
    if (isNetworkPath(worktreePath))
        throw network();
    let place;
    let commonDir;
    let worktreeGitDir;
    try {
        place = locate(worktreePath);
        commonDir = normalizeDir(place.commonDir);
        worktreeGitDir = normalizeDir(place.gitDir);
    }
    catch (err) {
        if (err instanceof GitObservationError)
            throw err;
        throw notWorktree();
    }
    // A mapped drive or a link shows its share only here.
    if (isNetworkPath(commonDir) || isNetworkPath(worktreeGitDir))
        throw network();
    let branch = null;
    let head = place.headText;
    if (head.startsWith('ref: ')) {
        const ref = head.slice(5);
        if (!ref.startsWith('refs/heads/'))
            throw noHead();
        branch = ref.slice('refs/heads/'.length);
        if (branch === '.invalid')
            throw noHead(); // reftable storage
        if (!exports.BRANCH_PATTERN.test(branch)) {
            throw new GitObservationError('unsupported_branch_name', 'the current branch name has characters or a length this channel does not accept');
        }
        try {
            head = readRef(place.commonDir, ref);
        }
        catch {
            throw noHead();
        }
    }
    if (!OBJECT_ID.test(head))
        throw noHead();
    return { commonDir, worktreeGitDir, branch, head };
}
