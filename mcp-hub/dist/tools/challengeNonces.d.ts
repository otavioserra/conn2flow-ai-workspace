/**
 * True when a challenge of `taskKey` holds `nonce`. Read-only: never creates a
 * directory or a file. Unreadable records are skipped here (the challenge flow
 * itself refuses to run while such a record exists).
 */
export declare function isChallengeNonce(queueDir: string, taskKey: string, nonce: string): boolean;
