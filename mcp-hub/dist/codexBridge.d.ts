import { type CodexCommand, type SignalApi } from './signalListener.js';
/**
 * Codex App Server bridge (REQ-106 / BATCH-108, addendum 108C-C4).
 *
 *   node dist/codexBridge.js --task-id ID --nonce HEX --thread-id UUID --timeout-seconds N
 *
 * Delivers ONE mobile_reply signal (claude -> codex) to ONE existing Codex
 * conversation: starts `<codex> app-server` (stdio, one JSON message per line,
 * JSON-RPC 2.0 without the "jsonrpc" field), resumes the thread and starts
 * exactly one read-only turn with the fixed prompt of the 108B receiver. Only the
 * exact line "ACK <batchId> <taskId> NO_AUTHORIZATION" is accepted; then the
 * signal is acknowledged. Nothing from the phone or the queue is forwarded as
 * free text; nothing is approved, claimed or completed; the task record is never
 * written.
 *
 * One turn per signal, even across crashes, is guaranteed by the turn record
 * `turns/<taskKey>/<nonce>.json` (exclusive creation, under the per-signal lock):
 *
 *   record found                          | next run
 *   --------------------------------------+---------------------------------------------
 *   absent                                | creates `started` exclusively and delivers
 *   started, recorded pid alive           | locked (run in progress); never re-runs
 *   started, recorded pid gone            | needs_inspection (record_started); never re-runs
 *   completed                             | duplicate; no new turn
 *   failed, turnStartSent = false         | new attempt allowed (record replaced under the
 *     (spawn/handshake/resume/busy/...)   |   lock, attempt + 1, previous failure kept in history)
 *   failed, turnStartSent = true          | needs_inspection (record_failed_after_turn_start)
 *   unreadable or divergent               | needs_inspection (record_unreadable)
 *
 * `turnStartSent` becomes true (atomic rewrite) immediately BEFORE turn/start is
 * written to the server, so a crash after sending always leaves a record that
 * blocks re-execution. Orphaned locks and records are reported, never removed.
 */
export declare const BRIDGE_VERSION = "1.0.0";
export declare const TURN_RECORD_SCHEMA = "c2f-hub-bridge-turn/1";
export declare const APP_SERVER_ARGS: readonly ["app-server"];
export declare const CODEX_BIN_ENV = "C2F_HUB_CODEX_BIN";
/** userMessage = echo of our own input; at most one per turn (see inspectTurn). */
export declare const ALLOWED_ITEM_TYPES: readonly string[];
export type BridgeOutcome = 'acked' | 'duplicate' | 'expired' | 'invalid_signal' | 'locked' | 'needs_inspection' | 'busy_timeout' | 'timeout' | 'codex_rejected' | 'ack_failed';
/** Closed reason codes. */
export type BridgeReason = 'signal_absent' | 'record_started' | 'record_failed_after_turn_start' | 'record_unreadable' | 'spawn_error' | 'handshake_failed' | 'resume_failed' | 'server_exited' | 'protocol_error' | 'output_too_large' | 'server_request' | 'busy_timeout' | 'timeout' | 'turn_start_failed' | 'turn_merged' | 'turn_failed' | 'turn_interrupted' | 'forbidden_item' | 'foreign_input' | 'unexpected_message';
export interface TurnRecordFailure {
    attempt: number;
    reason: BridgeReason;
    turnStartSent: boolean;
    finishedAt: string;
}
export interface TurnRecord {
    schema: typeof TURN_RECORD_SCHEMA;
    taskId: string;
    taskKey: string;
    threadId: string;
    state: 'started' | 'completed' | 'failed';
    turnStartSent: boolean;
    attempt: number;
    pid: number;
    startedAt: string;
    turnId?: string;
    finishedAt?: string;
    durationMs?: number;
    reason?: BridgeReason;
    history?: TurnRecordFailure[];
}
export type TurnRecordDecision = {
    kind: 'proceed';
    previous: TurnRecord | null;
} | {
    kind: 'stop';
    outcome: 'duplicate' | 'needs_inspection';
    reason?: BridgeReason;
};
export interface BridgeOptions {
    taskId: string;
    nonce: string;
    threadId: string;
    timeoutSeconds: number;
    queueDir: string;
    signals?: SignalApi;
    /** App server command; `app-server` is appended to prefixArgs. */
    codex?: CodexCommand;
}
export interface BridgeResult {
    outcome: BridgeOutcome;
    taskId: string;
    threadId: string;
    batchId?: string;
    reason?: BridgeReason;
    attempt?: number;
    latencyMs: number;
    deliveryMs?: number;
    resumeMs?: number;
    turnMs?: number;
}
export declare class BridgeUsageError extends Error {
}
export declare function parseCliArgs(argv: string[]): {
    taskId: string;
    nonce: string;
    threadId: string;
    timeoutSeconds: number;
};
/** C2F_HUB_CODEX_BIN (absolute path to an existing executable file) or the receiver's resolver. */
export declare function resolveBridgeCommand(env?: NodeJS.ProcessEnv): CodexCommand;
export declare function turnRecordPath(queueDir: string, taskKey: string, nonce: string): string;
/** Atomic exclusive creation (temp + hard link); false when the record already exists. Never overwrites. */
export declare function createTurnRecordExclusive(file: string, record: TurnRecord): boolean;
/** null = absent; 'unreadable' = exists but cannot be trusted. */
export declare function readTurnRecord(file: string, taskId: string, taskKey: string): TurnRecord | null | 'unreadable';
/** The state table documented at the top of this file. */
export declare function decideTurnRecord(record: TurnRecord | null | 'unreadable'): TurnRecordDecision;
interface TurnEvent {
    method: string;
    params: any;
}
interface TurnView {
    completedStatus?: string;
    forbidden: boolean;
    /** More than one userMessage in the turn: input merged from another client. */
    foreignInput: boolean;
    messages: string[];
}
/**
 * Only items of `turnId` count; items of other turns are ignored; an item without turnId is forbidden.
 * The echo of our own input arrives as ONE userMessage item (started + completed); it is accepted by
 * count only (item.content is not compared). A second userMessage in the same turn is foreign input.
 */
export declare function inspectTurn(events: TurnEvent[], turnId: string): TurnView;
export declare function runBridge(options: BridgeOptions): Promise<BridgeResult>;
/** One sanitized line: validated IDs, fixed outcome/reason codes and numbers only (no nonce, no turnId). */
export declare function formatResult(result: BridgeResult): string;
export {};
