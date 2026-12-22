import { type QueueReceipt } from './taskQueue.js';
export type CompletionRole = 'executor' | 'reviewer' | 'architect';
export interface ReportCompletionArgs {
    batch_id: string;
    logs: string;
    status: 'success' | 'failed';
    summary?: string;
    task_id?: string;
    req_id?: string;
    role?: CompletionRole;
    /** Isolated queue only (C2F_HUB_QUEUE_DIR): token returned by claim_task, required for the executor receipt. */
    claim_token?: string;
}
export interface CompletionReceipt {
    receiptId: string;
    batchId: string;
    taskId: string | null;
    reqId: string | null;
    role: CompletionRole | null;
    status: 'success' | 'failed';
    timestamp: string;
    logSize: number;
    acknowledgement: string;
}
/**
 * Record and report task completion back to the orchestrator.
 * With C2F_HUB_QUEUE_DIR set, the receipt goes to the isolated queue and
 * <workspaceRoot>/tasks and <workspaceRoot>/completions are never touched.
 */
export declare function reportCompletion(args: ReportCompletionArgs, workspaceRoot?: string): Promise<CompletionReceipt | QueueReceipt>;
