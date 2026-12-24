/**
 * Atomic replacement and lock files that survive a busy file on Windows (REQ-139 / BATCH-141).
 *
 * Windows answers EPERM, EACCES or EBUSY while an antivirus, an indexer or another process has
 * the file open or is deleting it. The refusal is momentary, so the same step is tried again for
 * a limited time. Trying again never decides who wins: exclusive creation still has one winner
 * and EEXIST is never repeated. A refusal that lasts, and any refusal outside Windows, is an error.
 */
/** Measured refusals lasted up to 1.7 s. */
export declare const BUSY_LIMIT_MS = 2500;
/**
 * Runs `fn` with `totalMs` for all its waits together: lock files, refused steps and nested locks (REQ-144).
 * The waits stop early enough to leave time to release up to two nested locks, which is the only step that may
 * still wait after that, so giving up does not leave a lock behind. Past the limit, each step is tried once.
 * Other callers in the same process are not affected. `expired` tells whether the waits have run out.
 */
export declare function withWaitLimit<T>(totalMs: number, fn: (expired: () => boolean) => Promise<T>): Promise<T>;
export declare function isWindowsBusy(err: any): boolean;
/** The same refusal, also when it is the cause of a clearer error. */
export declare function isWindowsRefusal(err: any): boolean;
/**
 * The lock file belongs to someone else. `abandoned`: no running process was identified as its owner. It is a
 * reason to inspect the lock, not a proof: the owner may be in another system that uses the same directory.
 */
export declare class LockHeldError extends Error {
    readonly abandoned: boolean;
    constructor(message: string, abandoned: boolean);
}
/** Synchronous on purpose, to keep the caller's sequence of steps: it blocks the event loop, at most for the limit. */
export declare function retryWindowsBusy<T>(action: () => T): T;
/**
 * Creates a complete file atomically (temp file + hard link); false when it already exists. Never overwrites.
 *
 * The temp file stays open until its name is removed. Closed before that, Windows Defender starts to read it by
 * that name, the removal stays pending, and Windows refuses to replace the new file for a second or much more.
 */
export declare function createFile(file: string, content: string): boolean;
/**
 * Replaces the file atomically (temp file + rename). `stillValid` is asked before every try;
 * when it says no, nothing is replaced and the answer is false.
 */
export declare function replaceFile(file: string, content: string, stillValid?: () => boolean): boolean;
/** Exclusive creation of a lock file; false when it already exists. */
export declare function createLockFile(file: string, content: string): boolean;
/**
 * Runs `fn` alone among calls and processes that use the same lock file. A lock left by a crashed
 * process is reported with `lockedMessage` (LockHeldError), never removed. Windows may answer EPERM instead of
 * EEXIST while the previous owner's file is being deleted, so it also waits; if the file was never
 * there, creation is really being refused and the error says so.
 *
 * After `retries`, it goes on waiting only for an owner that may be alive, up to `liveOwnerMs` in all: that
 * owner may be waiting for Windows too, so the limit has to exceed the longest section it protects.
 * Inside withWaitLimit, it gives up at that limit in any case.
 */
export declare function withFileLock<T>(lockFile: string, retries: number, liveOwnerMs: number, lockedMessage: string, fn: () => T | Promise<T>): Promise<T>;
