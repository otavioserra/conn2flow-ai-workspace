/**
 * Run write() as the only writer. guard() rejects unsafe destinations and runs on every attempt.
 * write() is synchronous and receives a check to call right before the bytes go out: false means the
 * lock was lost while this process was suspended, and write() must return null to queue again.
 */
export declare function withSessionLock<T>(lockFile: string, guard: () => void, write: (stillOwner: () => boolean) => T | null): Promise<{
    value: T;
    warning?: string;
}>;
