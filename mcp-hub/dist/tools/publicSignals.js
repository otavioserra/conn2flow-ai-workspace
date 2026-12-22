"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReservedSignalError = exports.PUBLIC_ACK_RECEIVER = exports.PUBLIC_EMIT_CODE = exports.PUBLIC_EMIT_TARGET = void 0;
exports.assertPublicEmit = assertPublicEmit;
exports.assertPublicAck = assertPublicAck;
exports.publicEmitSignal = publicEmitSignal;
exports.publicAckSignal = publicAckSignal;
const signals_js_1 = require("./signals.js");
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
exports.PUBLIC_EMIT_TARGET = 'claude';
exports.PUBLIC_EMIT_CODE = 'task_notice';
exports.PUBLIC_ACK_RECEIVER = 'claude';
const EMIT_FIELDS = ['task_id', 'nonce', 'code', 'ttl_seconds', 'target', 'reply_to'];
const ACK_FIELDS = ['task_id', 'nonce', 'receiver'];
class ReservedSignalError extends Error {
    constructor(message) {
        super(message);
        this.name = 'ReservedSignalError';
    }
}
exports.ReservedSignalError = ReservedSignalError;
function asRecord(args) {
    if (args === null || typeof args !== 'object' || Array.isArray(args)) {
        throw new ReservedSignalError('Signal arguments must be an object');
    }
    return args;
}
function rejectUnknown(record, allowed) {
    for (const key of Object.keys(record)) {
        if (!allowed.includes(key))
            throw new ReservedSignalError(`Unexpected signal field: '${key}'`);
    }
}
/** Pure check, no I/O: throws unless the call is a public task_notice to claude. */
function assertPublicEmit(args) {
    const record = asRecord(args);
    rejectUnknown(record, EMIT_FIELDS);
    if (record.target !== exports.PUBLIC_EMIT_TARGET || record.code !== exports.PUBLIC_EMIT_CODE) {
        throw new ReservedSignalError("Reserved signal: the public emit_signal only accepts target 'claude' with code 'task_notice'; mobile_reply is emitted only by the UserPromptSubmit hook");
    }
}
/** Pure check, no I/O: throws unless the receiver is claude. */
function assertPublicAck(args) {
    const record = asRecord(args);
    rejectUnknown(record, ACK_FIELDS);
    if (record.receiver !== exports.PUBLIC_ACK_RECEIVER) {
        throw new ReservedSignalError("Reserved acknowledgement: the public ack_signal only accepts receiver 'claude'; the codex acknowledgement is recorded only by the bridge");
    }
}
/** Public emit: the guard runs before the queue directory is resolved. */
async function publicEmitSignal(args, resolveQueueDir) {
    assertPublicEmit(args);
    return (0, signals_js_1.emitSignal)(args, resolveQueueDir());
}
/** Public acknowledgement: the guard runs before the queue directory is resolved. */
async function publicAckSignal(args, resolveQueueDir) {
    assertPublicAck(args);
    return (0, signals_js_1.ackSignal)(args, resolveQueueDir());
}
