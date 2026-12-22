import { type QueueDispatchResult } from './taskQueue.js';
export interface DispatchTaskArgs {
    repo: string;
    req_id: string;
    prompt: string;
    mode?: 'supervised' | 'live_autonomous' | 'headless_autonomous';
    priority?: 'normal' | 'high';
    /** Isolated queue only (C2F_HUB_QUEUE_DIR): project of the correlation key; defaults to repo. */
    project?: string;
    /** Isolated queue only: batch of the correlation key (required there). */
    batch_id?: string;
    /** Isolated queue only: attempt number, default 1; N > 1 needs attempt N - 1 failed. */
    attempt?: number;
}
export interface TaskRecord {
    taskId: string;
    reqId: string;
    repo: string;
    mode: 'supervised' | 'live_autonomous' | 'headless_autonomous';
    priority: 'normal' | 'high';
    prompt: string;
    createdAt: string;
    status: 'dispatched' | 'running' | 'completed' | 'failed';
    executionToken: string;
    completedAt?: string;
}
/**
 * Dispatch a new task to the orchestration queue with 3-tier autonomy support.
 * With C2F_HUB_QUEUE_DIR set, the task goes to the isolated correlated queue and
 * <workspaceRoot>/tasks is never touched.
 */
export declare function dispatchTask(args: DispatchTaskArgs, workspaceRoot?: string): Promise<TaskRecord | QueueDispatchResult>;
