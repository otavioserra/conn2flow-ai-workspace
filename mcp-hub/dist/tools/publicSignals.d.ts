import { type AckSignalArgs, type EmitSignalArgs, type Signal } from './signals.js';
/**
 * Public MCP boundary for signals (REQ-107 / BATCH-109).
 *
 * The internal functions in signals.ts serve every direction. Two rights are
 * reserved to local trusted processes and never granted through the public
 * `emit_signal` / `ack_signal` tools:
 *   - the `mobile_reply` signal (target codex) is emitted only by the
 *     UserPromptSubmit hook, inside answerChallenge, when it consumes a challenge;
 *   - the acknowledgement with receiver `codex` is recorded only by the bridge
 *     (codexBridge / signalListener), after the Codex turn passed its checks.
 *
 * Knowing a valid nonce or declaring an origin does not confer those rights: the
 * public tools have no origin or role field and the reserved values are refused
 * here, before the queue is resolved or read, so a refusal never creates a
 * directory, a lock or a signal and never occupies the nonce. What stays public:
 * `task_notice` (codex -> claude, optional `reply_to` of a mobile_reply) and the
 * Claude confirmation (`receiver: claude`).
 *
 * Adendo de revisão: a public task_notice may not use the nonce of a mobile
 * challenge of the same task, because that nonce is the key of the mobile_reply.
 * emitSignal enforces it (challengeNonces.ts) before creating anything and again
 * under the signal lock, so it also holds against a concurrent hook emission.
 */
export declare const PUBLIC_EMIT_TARGET = "claude";
export declare const PUBLIC_EMIT_CODE = "task_notice";
export declare const PUBLIC_ACK_RECEIVER = "claude";
export declare class ReservedSignalError extends Error {
    constructor(message: string);
}
/** Pure check, no I/O: throws unless the call is a public task_notice to claude. */
export declare function assertPublicEmit(args: unknown): void;
/** Pure check, no I/O: throws unless the receiver is claude. */
export declare function assertPublicAck(args: unknown): void;
/** Public emit: the guard runs before the queue directory is resolved. */
export declare function publicEmitSignal(args: EmitSignalArgs, resolveQueueDir: () => string): Promise<Signal>;
/** Public acknowledgement: the guard runs before the queue directory is resolved. */
export declare function publicAckSignal(args: AckSignalArgs, resolveQueueDir: () => string): Promise<Signal>;
