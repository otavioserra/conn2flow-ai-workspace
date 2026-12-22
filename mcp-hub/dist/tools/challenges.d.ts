import { emitSignal, type Signal } from './signals.js';
/**
 * Single-use pending challenge for the isolated queue (REQ-106 / BATCH-108, adendo 108C).
 *
 * Correlates ONE mobile reply of the human with ONE challenge without trusting
 * free text. Layout under the queue directory:
 *   challenges/<taskKey>/<challengeId>.json   one record per challenge
 *   locks/challenge__queue.lock               queue-wide mutation lock (exclusive create)
 *
 * The plain code is returned once by openChallenge and never written: only a
 * salted SHA-256 hash is stored. The reply text is never written or returned.
 * A correct reply emits the Claude -> Codex `mobile_reply` signal with the
 * challenge nonce BEFORE the challenge is marked answered; the emission is
 * idempotent by nonce, so an interruption between both steps is recovered by
 * the next correct reply without a second signal or a TTL renewal.
 */
export declare const CHALLENGE_SCHEMA = "c2f-hub-challenge/1";
export declare const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export declare const CODE_LENGTH = 6;
export declare const MAX_ATTEMPTS = 3;
export declare const SIGNAL_TTL_SECONDS = 300;
export declare const MIN_CHALLENGE_TTL = 30;
export declare const MAX_CHALLENGE_TTL = 900;
export type ChallengeStatus = 'pending' | 'answered' | 'expired' | 'locked';
export interface StoredChallenge {
    schema: typeof CHALLENGE_SCHEMA;
    challengeId: string;
    taskId: string;
    taskKey: string;
    project: string;
    reqId: string;
    batchId: string;
    attempt: number;
    nonce: string;
    salt: string;
    codeHash: string;
    status: ChallengeStatus;
    createdAt: string;
    expiresAt: string;
    attempts: number;
    answeredAt?: string;
}
/** Public view: never carries the code, the salt or the hash. */
export type ChallengeView = Omit<StoredChallenge, 'salt' | 'codeHash'>;
export interface OpenChallengeArgs {
    task_id: string;
    ttl_seconds: number;
}
export interface OpenChallengeResult extends ChallengeView {
    /** Plain code, returned only here and only once. */
    code: string;
}
export interface AnswerChallengeArgs {
    reply: string;
}
export type AnswerOutcome = 'answered' | 'mismatch' | 'locked' | 'expired' | 'ignored' | 'no_pending';
export interface AnswerChallengeResult {
    result: AnswerOutcome;
    challengeId?: string;
    taskId?: string;
    attemptsLeft?: number;
    signal?: Signal;
}
/** Injectable dependencies (tests simulate an interruption after the emission). */
export interface ChallengeDeps {
    emitSignal: typeof emitSignal;
}
export declare function isChallengeId(value: unknown): value is string;
/** Opens the only pending challenge of the queue for a task; returns the plain code once. */
export declare function openChallenge(args: OpenChallengeArgs, queueDir: string): Promise<OpenChallengeResult>;
/**
 * Checks a raw reply against the pending challenge. Only "OK <CODE>" (trimmed,
 * case-insensitive, one or more spaces) is considered; anything else is ignored
 * without touching the disk. The reply is never stored or returned.
 */
export declare function answerChallenge(args: AnswerChallengeArgs, queueDir: string, deps?: ChallengeDeps): Promise<AnswerChallengeResult>;
/**
 * Read-only: the public view of the challenge of `taskId` whose signal nonce is `nonce`, or null.
 * Only that task's directory is read; unreadable or divergent records never match. Never writes.
 */
export declare function findChallengeByNonce(queueDir: string, taskId: string, nonce: string): Promise<ChallengeView | null>;
/** Internal read-only view of one challenge; null when it does not exist. Never writes. */
export declare function readChallenge(args: {
    challenge_id: string;
}, queueDir: string): Promise<ChallengeView | null>;
