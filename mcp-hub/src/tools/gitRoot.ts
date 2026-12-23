import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * Read-only observation of a Git worktree (REQ-131 / BATCH-133).
 *
 * Reads `.git`, `commondir`, `HEAD`, the loose ref and `packed-refs`. Never runs Git and never writes.
 * Everything that cannot be proved from those files is an error, so a caller never works with a guess.
 * Messages carry no path: the path is the caller's private data.
 */

export type GitObservationCode = 'not_a_worktree' | 'unsupported_path' | 'head_unresolved' | 'unsupported_branch_name';

export class GitObservationError extends Error {
  constructor(readonly code: GitObservationCode, message: string) {
    super(message);
    this.name = 'GitObservationError';
  }
}

export interface GitObservation {
  /** Normalized real path of the Git directory shared by every worktree. Private: hash before storing. */
  commonDir: string;
  /** Normalized real path of the Git directory of this worktree. Private: hash before storing. */
  worktreeGitDir: string;
  /** null when HEAD is detached. */
  branch: string | null;
  head: string;
}

const OBJECT_ID = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
export const BRANCH_PATTERN = /^(?!.*\.\.)(?![./])[\p{L}\p{M}\p{N}._/@+#=,%-]{1,200}$/u;

const notWorktree = () => new GitObservationError('not_a_worktree', 'worktree_path must be the absolute top folder of a readable Git worktree');
const network = () => new GitObservationError('unsupported_path', 'the worktree or its Git directory is on a network path; use the local path');
const noHead = () => new GitObservationError('head_unresolved', 'the current commit could not be read (no commit yet, or unsupported ref storage)');

/**
 * Network share on Windows. The same repository opened locally and by a share would look like two roots,
 * so a share is refused. `\\?\C:\` is only another spelling of a local path.
 */
export function isNetworkPath(value: string): boolean {
  return process.platform === 'win32' && /^[\\/]{2}/.test(value) && !/^[\\/]{2}\?[\\/][A-Za-z]:[\\/]/.test(value);
}

/** File content, or null when it does not exist. */
function readOptional(file: string): string | null {
  try {
    return fs.readFileSync(file, 'utf-8');
  } catch (err: any) {
    if (err.code === 'ENOENT' || err.code === 'ENOTDIR') return null;
    throw err;
  }
}

/** One spelling per directory: real letter case, no links or 8.3 names; Windows ignores the case. */
export function normalizeDir(directory: string): string {
  const real = fs.realpathSync.native(directory).normalize('NFC');
  return process.platform === 'win32' ? real.toLowerCase() : real;
}

function locate(worktreePath: string): { gitDir: string; commonDir: string; headText: string } {
  const entry = path.join(worktreePath, '.git');
  let gitDir = entry;
  if (!fs.statSync(entry).isDirectory()) {
    const pointer = /^gitdir: ([^\r\n]+)\r?\n?$/.exec(fs.readFileSync(entry, 'utf-8'));
    if (!pointer) throw notWorktree();
    gitDir = path.resolve(worktreePath, pointer[1]);
    if (isNetworkPath(gitDir)) throw network();
  }
  const common = readOptional(path.join(gitDir, 'commondir'));
  const commonDir = common === null ? gitDir : path.resolve(gitDir, common.trim());
  if (isNetworkPath(commonDir)) throw network();
  if (!fs.statSync(path.join(commonDir, 'objects')).isDirectory()) throw notWorktree();
  return { gitDir, commonDir, headText: fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf-8').trim() };
}

function readRef(commonDir: string, ref: string): string {
  const loose = readOptional(path.join(commonDir, ref));
  if (loose !== null) return loose.trim();
  // A ref being packed right now leaves the loose file after packed-refs has it.
  const packed = readOptional(path.join(commonDir, 'packed-refs')) ?? '';
  for (const line of packed.split(/\r?\n/)) {
    if (line.slice(line.indexOf(' ') + 1) === ref) return line.slice(0, line.indexOf(' '));
  }
  return '';
}

export function observeWorktree(worktreePath: unknown): GitObservation {
  // On Windows '/x' counts as absolute but depends on the current drive.
  if (typeof worktreePath !== 'string' || worktreePath.length > 1024 || worktreePath.includes('\0') || !path.isAbsolute(worktreePath)
    || (process.platform === 'win32' && /^[\\/]$/.test(path.parse(worktreePath).root))) {
    throw notWorktree();
  }
  if (isNetworkPath(worktreePath)) throw network();
  let place: ReturnType<typeof locate>;
  let commonDir: string;
  let worktreeGitDir: string;
  try {
    place = locate(worktreePath);
    commonDir = normalizeDir(place.commonDir);
    worktreeGitDir = normalizeDir(place.gitDir);
  } catch (err) {
    if (err instanceof GitObservationError) throw err;
    throw notWorktree();
  }
  // A mapped drive or a link shows its share only here.
  if (isNetworkPath(commonDir) || isNetworkPath(worktreeGitDir)) throw network();

  let branch: string | null = null;
  let head = place.headText;
  if (head.startsWith('ref: ')) {
    const ref = head.slice(5);
    if (!ref.startsWith('refs/heads/')) throw noHead();
    branch = ref.slice('refs/heads/'.length);
    if (branch === '.invalid') throw noHead(); // reftable storage
    if (!BRANCH_PATTERN.test(branch)) {
      throw new GitObservationError('unsupported_branch_name', 'the current branch name has characters or a length this channel does not accept');
    }
    try {
      head = readRef(place.commonDir, ref);
    } catch {
      throw noHead();
    }
  }
  if (!OBJECT_ID.test(head)) throw noHead();
  return { commonDir, worktreeGitDir, branch, head };
}
