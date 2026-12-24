"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.LockHeldError = exports.BUSY_LIMIT_MS = void 0;
exports.withWaitLimit = withWaitLimit;
exports.isWindowsBusy = isWindowsBusy;
exports.isWindowsRefusal = isWindowsRefusal;
exports.retryWindowsBusy = retryWindowsBusy;
exports.createFile = createFile;
exports.replaceFile = replaceFile;
exports.createLockFile = createLockFile;
exports.withFileLock = withFileLock;
const node_async_hooks_1 = require("node:async_hooks");
const crypto = __importStar(require("node:crypto"));
const fs = __importStar(require("node:fs"));
/**
 * Atomic replacement and lock files that survive a busy file on Windows (REQ-139 / BATCH-141).
 *
 * Windows answers EPERM, EACCES or EBUSY while an antivirus, an indexer or another process has
 * the file open or is deleting it. The refusal is momentary, so the same step is tried again for
 * a limited time. Trying again never decides who wins: exclusive creation still has one winner
 * and EEXIST is never repeated. A refusal that lasts, and any refusal outside Windows, is an error.
 */
/** Measured refusals lasted up to 1.7 s. */
exports.BUSY_LIMIT_MS = 2500;
const BUSY_PAUSE_MS = 15;
const LOCK_WAIT_MS = 10;
const pause = new Int32Array(new SharedArrayBuffer(4));
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
/** Release of a challenge lock and of the signal lock inside it: each may need the whole BUSY_LIMIT_MS. */
const RELEASE_RESERVE_MS = 2 * exports.BUSY_LIMIT_MS;
const waitLimit = new node_async_hooks_1.AsyncLocalStorage();
/** When the waits of the current caller have to end; Infinity outside withWaitLimit. */
const waitDeadline = () => waitLimit.getStore() ?? Infinity;
/**
 * Runs `fn` with `totalMs` for all its waits together: lock files, refused steps and nested locks (REQ-144).
 * The waits stop early enough to leave time to release up to two nested locks, which is the only step that may
 * still wait after that, so giving up does not leave a lock behind. Past the limit, each step is tried once.
 * Other callers in the same process are not affected. `expired` tells whether the waits have run out.
 */
function withWaitLimit(totalMs, fn) {
    const deadline = performance.now() + totalMs - RELEASE_RESERVE_MS;
    return waitLimit.run(deadline, () => fn(() => performance.now() >= deadline));
}
function isWindowsBusy(err) {
    return process.platform === 'win32' && !!err && ['EPERM', 'EACCES', 'EBUSY'].includes(err.code);
}
/** The same refusal, also when it is the cause of a clearer error. */
function isWindowsRefusal(err) {
    return isWindowsBusy(err) || isWindowsBusy(err?.cause);
}
/**
 * The lock file belongs to someone else. `abandoned`: no running process was identified as its owner. It is a
 * reason to inspect the lock, not a proof: the owner may be in another system that uses the same directory.
 */
class LockHeldError extends Error {
    abandoned;
    constructor(message, abandoned) {
        super(message);
        this.abandoned = abandoned;
    }
}
exports.LockHeldError = LockHeldError;
/** Synchronous on purpose, to keep the caller's sequence of steps: it blocks the event loop, at most for the limit. */
function retryWindowsBusy(action) {
    const deadline = Math.min(performance.now() + exports.BUSY_LIMIT_MS, waitDeadline());
    for (;;) {
        try {
            return action();
        }
        catch (err) {
            if (!isWindowsBusy(err) || performance.now() >= deadline)
                throw err;
        }
        Atomics.wait(pause, 0, 0, BUSY_PAUSE_MS);
    }
}
/** Never throws: the caller is already reporting something more important. */
function discard(file) {
    try {
        retryWindowsBusy(() => fs.unlinkSync(file));
    }
    catch {
        // never created, or still refused at the limit
    }
}
const tempName = (file) => `${file}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
/**
 * Creates a complete file atomically (temp file + hard link); false when it already exists. Never overwrites.
 *
 * The temp file stays open until its name is removed. Closed before that, Windows Defender starts to read it by
 * that name, the removal stays pending, and Windows refuses to replace the new file for a second or much more.
 */
function createFile(file, content) {
    const temp = tempName(file);
    const handle = fs.openSync(temp, 'wx');
    try {
        fs.writeFileSync(handle, content, 'utf-8');
        retryWindowsBusy(() => fs.linkSync(temp, file));
        return true;
    }
    catch (err) {
        if (err && err.code === 'EEXIST')
            return false;
        throw err;
    }
    finally {
        discard(temp);
        fs.closeSync(handle);
    }
}
/**
 * Replaces the file atomically (temp file + rename). `stillValid` is asked before every try;
 * when it says no, nothing is replaced and the answer is false.
 */
function replaceFile(file, content, stillValid = () => true) {
    const temp = tempName(file);
    let replaced = false;
    try {
        fs.writeFileSync(temp, content, { encoding: 'utf-8', flag: 'wx' });
        replaced = retryWindowsBusy(() => {
            if (!stillValid())
                return false;
            fs.renameSync(temp, file);
            return true;
        });
        return replaced;
    }
    finally {
        if (!replaced)
            discard(temp);
    }
}
/** Exclusive creation of a lock file; false when it already exists. */
function createLockFile(file, content) {
    const handle = retryWindowsBusy(() => {
        try {
            return fs.openSync(file, 'wx');
        }
        catch (err) {
            if (err && err.code === 'EEXIST')
                return null;
            throw err;
        }
    });
    if (handle === null)
        return false;
    let written = false;
    try {
        fs.writeSync(handle, content);
        written = true;
    }
    finally {
        fs.closeSync(handle);
        if (!written)
            discard(file);
    }
    return true;
}
/** Not bound by withWaitLimit, which reserves the time for it. */
async function removeOwnLock(lockFile) {
    const deadline = performance.now() + exports.BUSY_LIMIT_MS;
    for (;;) {
        try {
            fs.unlinkSync(lockFile);
            return;
        }
        catch (err) {
            if (!isWindowsBusy(err) || performance.now() >= deadline)
                throw err;
        }
        await sleep(BUSY_PAUSE_MS);
    }
}
/** False only when the lock names a process that is gone or is not in the known format; in doubt, it may be alive. */
function ownerMayBeAlive(lockFile) {
    let content;
    try {
        content = fs.readFileSync(lockFile, 'utf-8');
    }
    catch {
        return true; // just released, or busy
    }
    if (content === '')
        return true; // just created
    const pid = Number(/^(\d+) /.exec(content)?.[1]);
    if (!pid)
        return false;
    try {
        process.kill(pid, 0);
        return true;
    }
    catch (err) {
        return !!err && err.code === 'EPERM';
    }
}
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
async function withFileLock(lockFile, retries, liveOwnerMs, lockedMessage, fn) {
    let refusal = null;
    let existed = false;
    const deadline = performance.now() + liveOwnerMs;
    const mayWait = () => performance.now() < waitDeadline();
    for (let attempt = 0; attempt === 0 || (mayWait() && (attempt < retries || (existed && performance.now() < deadline && ownerMayBeAlive(lockFile)))); attempt += 1) {
        let handle;
        try {
            handle = fs.openSync(lockFile, 'wx');
        }
        catch (err) {
            if (err && err.code === 'EEXIST')
                existed = true;
            else if (isWindowsBusy(err))
                refusal = err;
            else
                throw err;
            await sleep(LOCK_WAIT_MS);
            continue;
        }
        let result;
        try {
            try {
                fs.writeSync(handle, `${process.pid} ${new Date().toISOString()}`);
            }
            finally {
                fs.closeSync(handle);
            }
            result = await fn();
        }
        catch (err) {
            await removeOwnLock(lockFile).catch(() => undefined); // the first error is the one that explains
            throw err;
        }
        await removeOwnLock(lockFile);
        return result;
    }
    if (existed || !refusal)
        throw new LockHeldError(lockedMessage, existed && !ownerMayBeAlive(lockFile));
    throw new Error(`Cannot create the lock file (${lockFile}): ${refusal.message}`, { cause: refusal });
}
