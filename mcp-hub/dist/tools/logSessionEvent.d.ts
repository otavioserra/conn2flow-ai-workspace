/** Hub process setting: absolute root of the workspace whose memory/sessions/ receives the events. */
export declare const WORKSPACE_ROOT_ENV = "C2F_HUB_WORKSPACE_ROOT";
export type SessionRole = 'architect' | 'executor' | 'reviewer' | 'human';
export interface LogSessionEventArgs {
    batch_id: string;
    agent_id: string;
    role: SessionRole;
    summary: string;
    details?: string;
    timestamp?: string;
}
export interface SessionEventRecord {
    batchId: string;
    agentId: string;
    role: SessionRole;
    summary: string;
    details?: string;
    timestamp: string;
    sessionFile: string;
    /** Only when the event was recorded but its lock could not be removed. */
    warning?: string;
}
/**
 * Append a structured event to the shared batch session timeline in memory/sessions/.
 *
 * The workspace must already have memory/. Without workspaceRoot (internal, never exposed to the
 * agent) the root comes from C2F_HUB_WORKSPACE_ROOT or, when unset, from the workspace that
 * contains the compiled Hub; never from the caller's working directory.
 */
export declare function logSessionEvent(args: LogSessionEventArgs, workspaceRoot?: string): Promise<SessionEventRecord>;
