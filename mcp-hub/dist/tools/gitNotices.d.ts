import { type GitObservationCode } from './gitRoot.js';
/**
 * Local presence and structured notices before a Git operation (REQ-131 / BATCH-133).
 *
 * Off by default: the tools exist only in a server constructed with this option, which the stdio entry
 * fills from C2F_HUB_GIT_NOTICE_DIR. Separate from the task queue and from the reserved signals
 * (task_notice / mobile_reply). The Hub never runs Git, never approves a task and opens no network.
 *
 *   hub.json                             stable hub id, local salt, platform
 *   roots/<rootId>/state.lock            the only lock of a root; reads take it too
 *   roots/<rootId>/sessions/<id>.json    presence; the credential is stored only as a hash
 *   roots/<rootId>/events/<id>.json      one notice, from announced to its final state
 *
 * A root is the Git directory shared by all worktrees, stored as an HMAC: no path is ever written or
 * returned. There is one open notice per root. The state on disk is the only state, so several Hub
 * processes and restarts behave as one Hub. Anything unreadable, late or doubtful blocks the start.
 *
 * Facts that would weaken a start do not end with the notice where they appeared: write-offs, sessions
 * that left without being ready and sessions without support follow every later notice of the root until
 * one whose begin listed them is concluded.
 */
export declare const GIT_NOTICE_DIR_ENV = "C2F_HUB_GIT_NOTICE_DIR";
export type GitNoticeErrorCode = GitObservationCode | 'invalid_arguments' | 'invalid_credential' | 'session_ended' | 'root_mismatch' | 'worktree_mismatch' | 'request_conflict' | 'operation_conflict' | 'event_not_found' | 'not_author' | 'author_cannot_respond' | 'base_head_mismatch' | 'operation_started' | 'operation_not_started' | 'operation_closed' | 'operation_open' | 'head_unchanged' | 'branch_changed' | 'base_changed_after_begin' | 'target_not_found' | 'target_active' | 'target_busy' | 'state_corrupt' | 'platform_mismatch' | 'write_uncertain' | 'store_busy' | 'store_unavailable';
/** Messages never carry a received value, a path or a credential. */
export declare class GitNoticeError extends Error {
    readonly code: GitNoticeErrorCode;
    constructor(code: GitNoticeErrorCode, message: string);
}
export interface GitNoticeConfig {
    dir: string;
    /** Tests only. */
    now?: () => number;
}
/** null keeps the feature off: variable absent or unusable (reported on stderr, without the value). */
export declare function resolveGitNoticeConfig(env?: NodeJS.ProcessEnv, report?: (line: string) => void): GitNoticeConfig | null;
export interface GitNotices {
    tools: Array<{
        name: string;
        description: string;
        inputSchema: Record<string, unknown>;
    }>;
    call(tool: string, args: unknown): Promise<Record<string, unknown>>;
}
export declare function createGitNotices(config: GitNoticeConfig): GitNotices;
