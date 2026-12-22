/**
 * Isolated, correlated task queue (REQ-105 / BATCH-107 E3).
 *
 * Enabled only when the Hub process has C2F_HUB_QUEUE_DIR set. In that mode
 * nothing is read from or written to <workspace>/tasks or <workspace>/completions;
 * the historical queue keeps working unchanged when the variable is absent.
 *
 * Layout under the queue directory:
 *   tasks/<taskKey>.json                 one record per project + REQ + batch + attempt
 *   receipts/<taskKey>/<receiptId>.json  immutable completion receipts
 *   locks/<taskKey>.lock                 short-lived mutation lock (exclusive create)
 *
 * Lifecycle: dispatched -> approved (human approval recorded) -> claimed (single
 * executor, atomic) -> completed | failed. A failed attempt is resumed only by an
 * explicit dispatch with attempt + 1.
 */
export declare const QUEUE_DIR_ENV = "C2F_HUB_QUEUE_DIR";
export declare const TASK_SCHEMA = "c2f-hub-task/1";
export declare const RECEIPT_SCHEMA = "c2f-hub-receipt/1";
export type QueueTaskStatus = 'dispatched' | 'approved' | 'claimed' | 'completed' | 'failed';
export type QueueMode = 'supervised' | 'live_autonomous' | 'headless_autonomous';
export type QueueRole = 'executor' | 'reviewer' | 'architect';
export interface QueueTaskEvent {
    at: string;
    event: 'dispatched' | 'approved' | 'claimed' | 'completed' | 'failed' | 'receipt';
    by: string | null;
    detail?: string;
}
export interface QueueTaskRecord {
    schema: typeof TASK_SCHEMA;
    taskId: string;
    taskKey: string;
    project: string;
    repo: string;
    reqId: string;
    batchId: string;
    attempt: number;
    previousTaskId: string | null;
    mode: QueueMode;
    priority: 'normal' | 'high';
    prompt: string;
    status: QueueTaskStatus;
    createdAt: string;
    approval: {
        by: string;
        at: string;
        note: string;
    } | null;
    claim: {
        by: string;
        at: string;
        token: string;
    } | null;
    completedAt: string | null;
    receiptIds: string[];
    history: QueueTaskEvent[];
}
export interface QueueReceipt {
    schema: typeof RECEIPT_SCHEMA;
    receiptId: string;
    taskId: string;
    taskKey: string;
    project: string;
    reqId: string;
    batchId: string;
    attempt: number;
    role: QueueRole;
    status: 'success' | 'failed';
    timestamp: string;
    logSize: number;
    summary: string;
    logs: string;
    acknowledgement: string;
}
export interface QueueDispatchArgs {
    repo: string;
    req_id: string;
    prompt: string;
    mode?: QueueMode;
    priority?: 'normal' | 'high';
    project?: string;
    batch_id?: string;
    attempt?: number;
}
export interface QueueDispatchResult extends QueueTaskRecord {
    idempotent: boolean;
}
/** Absolute queue directory from the environment, or null for the historical mode. */
export declare function resolveQueueDir(env?: NodeJS.ProcessEnv): string | null;
export declare function buildTaskKey(project: string, reqId: string, batchId: string, attempt: number): string;
/** Dispatch into the isolated queue. Same correlation key never creates a duplicate. */
export declare function queueDispatch(args: QueueDispatchArgs, queueDir: string): Promise<QueueDispatchResult>;
export interface ApproveTaskArgs {
    task_id: string;
    approved_by: string;
    note?: string;
}
/** Records the human approval that allows a dispatched task to be claimed. */
export declare function approveTask(args: ApproveTaskArgs, queueDir: string): Promise<QueueTaskRecord>;
export interface ClaimTaskArgs {
    task_id: string;
    executor: string;
}
/** Atomically claims an approved task; only one executor ever wins. */
export declare function claimTask(args: ClaimTaskArgs, queueDir: string): Promise<QueueTaskRecord>;
export interface QueueReportArgs {
    batch_id: string;
    logs: string;
    status: 'success' | 'failed';
    summary?: string;
    task_id?: string;
    req_id?: string;
    role?: QueueRole;
    claim_token?: string;
}
/**
 * Records a completion receipt in the isolated queue. The executor receipt needs
 * the claim token and closes the task; reviewer and architect receipts are only
 * accepted after the task is closed and never change its status.
 */
export declare function queueReportCompletion(args: QueueReportArgs, queueDir: string): Promise<QueueReceipt>;
export interface QueryTasksArgs {
    task_id?: string;
    project?: string;
    req_id?: string;
    batch_id?: string;
    attempt?: number;
    status?: QueueTaskStatus;
    include_logs?: boolean;
}
export interface QueryTasksResult {
    queueDir: string;
    tasks: Array<{
        task: QueueTaskRecord;
        receipts: Array<Omit<QueueReceipt, 'logs'> & {
            logs?: string;
        }>;
    }>;
}
/** Read-only view of tasks and receipts; claim tokens are redacted. */
export declare function queryTasks(args: QueryTasksArgs, queueDir: string): Promise<QueryTasksResult>;
export declare function requireQueueDir(env?: NodeJS.ProcessEnv): string;
