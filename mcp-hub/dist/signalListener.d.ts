/**
 * Temporary mobile-reply receiver (REQ-106 / BATCH-108, addendum 108B).
 *
 *   node dist/signalListener.js --task-id ID --nonce HEX --timeout-seconds N
 *
 * Polls readSignal in the isolated queue (C2F_HUB_QUEUE_DIR) until the deadline.
 * On the first intact, valid and unexpired signal for the task it takes an
 * exclusive listener lock, re-checks the signal, starts one read-only Codex
 * process with a FIXED diagnostic prompt (validated IDs only), accepts only the
 * exact line "ACK <batchId> <taskId> NO_AUTHORIZATION", then calls ackSignal and
 * exits. The deadline covers the whole run, including the subprocess. Nothing
 * from the phone or the queue is forwarded as free text; nothing is approved.
 */
export declare const SIGNAL_SCHEMA = "c2f-hub-signal/1";
export declare const CODEX_ARGS: readonly ["exec", "--ephemeral", "--ignore-user-config", "--sandbox", "read-only", "--json", "-"];
export declare const MAX_TIMEOUT_SECONDS = 300;
export interface ListenerSignal {
    schema: typeof SIGNAL_SCHEMA;
    taskId: string;
    taskKey: string;
    project: string;
    reqId: string;
    batchId: string;
    attempt: number;
    nonce: string;
    code: 'mobile_reply';
    origin: 'claude';
    target: 'codex';
    status: 'emitted' | 'acked' | 'expired';
    createdAt: string;
    expiresAt: string;
    ackedAt?: string;
}
/** Subset of ./tools/signals.js used here; injectable for tests. */
export interface SignalApi {
    readSignal(args: {
        task_id: string;
        nonce: string;
    }, queueDir: string): Promise<unknown>;
    ackSignal(args: {
        task_id: string;
        nonce: string;
        receiver: 'codex';
    }, queueDir: string): Promise<unknown>;
}
export interface CodexCommand {
    command: string;
    prefixArgs: string[];
}
export interface ListenerOptions {
    taskId: string;
    nonce: string;
    timeoutSeconds: number;
    queueDir: string;
    signals?: SignalApi;
    codex?: CodexCommand;
    pollMs?: number;
}
export type ListenerOutcome = 'acked' | 'timeout' | 'duplicate' | 'expired' | 'invalid_signal' | 'locked' | 'codex_rejected' | 'ack_failed';
export interface ListenerResult {
    outcome: ListenerOutcome;
    taskId: string;
    batchId?: string;
    reason?: string;
    latencyMs: number;
    deliveryMs?: number;
    codexMs?: number;
}
export declare class ListenerUsageError extends Error {
}
export declare function parseCliArgs(argv: string[]): {
    taskId: string;
    nonce: string;
    timeoutSeconds: number;
};
type SignalCheck = 'valid' | 'duplicate' | 'expired' | 'invalid';
/** Integrity and correlation check of a stored signal; never trusts its content. */
export declare function classifySignal(value: unknown, taskId: string, nonce: string, now: number): SignalCheck;
/** Fixed diagnostic prompt; only strictly validated IDs are interpolated. */
export declare function buildPrompt(batchId: string, taskId: string): string;
export declare function expectedAck(batchId: string, taskId: string): string;
/** Accepts only a clean turn with exactly one agent message equal to the expected line. */
export declare function evaluateCodexOutput(stdout: string, expected: string): {
    ok: true;
} | {
    ok: false;
    reason: string;
};
/** Resolves the Codex CLI without a shell (npm .cmd shims cannot be spawned directly on Windows). */
export declare function resolveCodexCommand(env?: NodeJS.ProcessEnv): CodexCommand;
export declare function runListener(options: ListenerOptions): Promise<ListenerResult>;
/** One sanitized line: validated IDs, fixed outcome/reason codes and numbers only (no nonce). */
export declare function formatResult(result: ListenerResult): string;
export {};
