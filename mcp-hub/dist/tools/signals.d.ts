import { type QueueTaskRecord } from './taskQueue.js';
/**
 * Correlated signals for the isolated queue (REQ-106 / BATCH-108 adendo 108B).
 *
 * A signal only says "the mobile reply for this task exists"; it carries no free
 * text, never approves, claims or completes a task and never mutates the task
 * record. Layout under the queue directory:
 *   signals/<taskKey>/<nonce>.json            one immutable-key record per task + nonce
 *   locks/signal__<taskKey>__<nonce>.lock     short-lived mutation lock (exclusive create)
 *
 * Replaying an emission returns the stored signal unchanged (no TTL renewal);
 * an expired signal can no longer be acknowledged.
 *
 * Directions (adendo 108C): Claude -> Codex carries `mobile_reply`; Codex ->
 * Claude carries `task_notice` ("there is a task to look at"). A signal may
 * answer one signal of the opposite direction of the same task (`replyTo`,
 * `hop` 1); a reply cannot be answered and a signal is answered at most once.
 * Records written before 108C have no `hop`/`replyTo` and count as hop 0.
 */
export declare const SIGNAL_SCHEMA = "c2f-hub-signal/1";
export type SignalStatus = 'emitted' | 'acked' | 'expired';
export type SignalParty = 'claude' | 'codex';
export type SignalCode = 'mobile_reply' | 'task_notice';
/** Closed table: the only code allowed for each target (the origin is always the other side). */
export declare const SIGNAL_CODE_BY_TARGET: Readonly<Record<SignalParty, SignalCode>>;
export interface Signal {
    schema: typeof SIGNAL_SCHEMA;
    taskId: string;
    taskKey: string;
    project: string;
    reqId: string;
    batchId: string;
    attempt: number;
    nonce: string;
    code: SignalCode;
    origin: SignalParty;
    target: SignalParty;
    status: SignalStatus;
    createdAt: string;
    expiresAt: string;
    ackedAt?: string;
    hop?: 0 | 1;
    replyTo?: string;
}
export interface SignalRefArgs {
    task_id: string;
    nonce: string;
}
export interface EmitSignalArgs extends SignalRefArgs {
    code: SignalCode;
    ttl_seconds: number;
    target?: SignalParty;
    reply_to?: string;
}
export interface AckSignalArgs extends SignalRefArgs {
    receiver: SignalParty;
}
/**
 * Lock contention codes. On Windows a lock file that another process is
 * deleting can briefly answer EPERM/EACCES instead of EEXIST; both mean "busy".
 */
export declare function isLockBusy(err: any): boolean;
/** Read-only lookup of the task; the record is never written here. */
export declare function loadTask(queueDir: string, taskId: string): Promise<QueueTaskRecord>;
/**
 * Emits the signal once per task + nonce; a replay returns the stored signal without renewing it.
 * `target` defaults to 'codex' (origin 'claude'); `reply_to` answers one opposite-direction signal of the same task.
 */
export declare function emitSignal(args: EmitSignalArgs, queueDir: string): Promise<Signal>;
/**
 * Acknowledges an emitted, unexpired signal; a repeated ACK returns the stored acknowledgement.
 * The receiver must be the signal target. An acknowledgement never creates a signal.
 */
export declare function ackSignal(args: AckSignalArgs, queueDir: string): Promise<Signal>;
export interface ListSignalsFilter {
    target?: SignalParty;
    code?: SignalCode;
    /** Effective status: an emitted signal past its deadline counts as 'expired'. */
    status?: SignalStatus;
    project?: string;
}
export interface ListSignalsResult {
    signals: Signal[];
    /** Unreadable or divergent files: only the location (from the file name), never the content. */
    invalid: Array<{
        taskKey: string;
        nonce: string;
    }>;
}
/**
 * Read-only listing of every intact signal of the queue (all tasks), with the
 * effective status. A bad file never breaks the listing: it goes to `invalid`.
 */
export declare function listSignals(queueDir: string, filter?: ListSignalsFilter): Promise<ListSignalsResult>;
/** Internal read-only view; null only when the signal does not exist. Never writes. */
export declare function readSignal(args: SignalRefArgs, queueDir: string): Promise<Signal | null>;
