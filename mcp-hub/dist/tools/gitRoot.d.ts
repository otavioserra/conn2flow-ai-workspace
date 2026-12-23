/**
 * Read-only observation of a Git worktree (REQ-131 / BATCH-133).
 *
 * Reads `.git`, `commondir`, `HEAD`, the loose ref and `packed-refs`. Never runs Git and never writes.
 * Everything that cannot be proved from those files is an error, so a caller never works with a guess.
 * Messages carry no path: the path is the caller's private data.
 */
export type GitObservationCode = 'not_a_worktree' | 'unsupported_path' | 'head_unresolved' | 'unsupported_branch_name';
export declare class GitObservationError extends Error {
    readonly code: GitObservationCode;
    constructor(code: GitObservationCode, message: string);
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
export declare const BRANCH_PATTERN: RegExp;
/**
 * Network share on Windows. The same repository opened locally and by a share would look like two roots,
 * so a share is refused. `\\?\C:\` is only another spelling of a local path.
 */
export declare function isNetworkPath(value: string): boolean;
/** One spelling per directory: real letter case, no links or 8.3 names; Windows ignores the case. */
export declare function normalizeDir(directory: string): string;
export declare function observeWorktree(worktreePath: unknown): GitObservation;
