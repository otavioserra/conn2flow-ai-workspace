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
exports.withSessionLock = withSessionLock;
const crypto = __importStar(require("node:crypto"));
const fs = __importStar(require("node:fs"));
const os = __importStar(require("node:os"));
const path = __importStar(require("node:path"));
/**
 * Exclusive writer of one session file, across processes, containers and Windows disks (9p).
 *
 * A lock left by a dead process is recovered by whoever waits. Its age is the time the waiter saw
 * the same lock unchanged, so the clocks of the host, the container and the file system do not matter.
 */
/** The critical section takes milliseconds; the same lock unchanged for this long has no live owner. */
const STALE_MS = 3000;
/** Leaves room for a recovery and for others if the recoverers die too. */
const TIMEOUT_MS = 15000;
/** Unchanged for this long, the lock may be abandoned: start watching the claims for it. */
const SUSPECT_MS = 300;
/** Wait before trying again a recovery that Windows did not allow. */
const RETRY_MS = 500;
/** Total time to take an abandoned lock, well below STALE_MS. */
const RECOVER_MS = 1500;
/** Total time to remove our own lock after the event. */
const RELEASE_MS = 2000;
/** Longest interval credited to one poll: a waiter that was suspended does not count that time. */
const MAX_POLL_CREDIT_MS = 100;
/**
 * Momentary answers: Windows while another process has or removes the file, and a 9p mount while the
 * other side changes it. They mean "look again"; every wait has its own time limit.
 */
const BUSY = ['EPERM', 'EACCES', 'EBUSY', 'ENODATA', 'ENOMEM', 'EIO', 'ESTALE'];
const RECORDED = 'The event was recorded, do not repeat it.';
const pause = () => new Promise(resolve => setTimeout(resolve, 5 + Math.random() * 10));
/** Look at a lock without following links; null when there is none. */
function inspect(file) {
    let stat;
    let text = '';
    try {
        stat = fs.lstatSync(file, { bigint: true });
        if (stat.isFile() && stat.size <= 1024n)
            text = fs.readFileSync(file, 'utf-8');
    }
    catch (err) {
        if (err.code === 'ENOENT')
            return null;
        if (BUSY.includes(err.code))
            return { id: null, sharedId: '', text: '' };
        throw err;
    }
    if (!stat.isFile()) {
        const kind = stat.isSymbolicLink() ? 'a symbolic link or junction' : 'not a regular file';
        const name = `memory/sessions/${path.basename(file)}`;
        throw new Error(`Unsafe session lock: ${name} is ${kind}. Nothing was written. Check where it came from and remove ${name}.`);
    }
    const sharedId = `${stat.mtimeNs}:${stat.size}:${text}`;
    return { id: `${stat.ino}:${sharedId}`, sharedId, text };
}
/** Owner of a lock for messages. The file may hold anything, so only known fields in a strict format go out. */
function describe(text) {
    if (!text.trim())
        return 'no identification';
    try {
        const { pid, host, at } = JSON.parse(text);
        if (Number.isSafeInteger(pid) && /^[\w.-]{1,63}$/.test(host) && /^\d{4}-\d\d-\d\dT[\d:.]{8,12}Z$/.test(at)) {
            return `pid ${pid}, host ${host}, at ${at}`;
        }
    }
    catch { /* not written by a Hub, or cut short */ }
    return `unrecognized content, ${text.length} characters`;
}
/** Exclusive create; false when another process has the name. Never creates through a pending link. */
function createExclusive(file, content) {
    if (inspect(file))
        return false;
    let handle;
    try {
        handle = fs.openSync(file, 'wx');
    }
    catch (err) {
        if (err.code === 'EEXIST' || BUSY.includes(err.code))
            return false;
        if (err.code !== 'ENOENT')
            throw err;
        // A 9p mount may answer ENOENT while the Windows side removes the file.
        if (fs.existsSync(path.dirname(file)))
            return false;
        throw new Error('The folder memory/sessions/ was removed during the call. Nothing was written; try again.');
    }
    try {
        fs.writeSync(handle, content);
    }
    finally {
        fs.closeSync(handle);
    }
    return true;
}
/**
 * Look again while the answer may be momentary: a busy file, or a missing one, since a 9p mount can
 * answer ENOENT right after a rename. A file is missing after so many missing answers in a row.
 */
async function inspectSettled(file, missingAnswers, deadline) {
    let missing = 0;
    for (;;) {
        const current = inspect(file);
        missing = current ? 0 : missing + 1;
        if (current?.id || missing >= missingAnswers || performance.now() >= deadline)
            return current;
        await pause();
    }
}
/** Remove a file only while accept() holds; returns the reason when it is still there at the deadline. */
async function remove(file, deadline, accept = () => true) {
    let reason = 'busy';
    do {
        const current = await inspectSettled(file, 2, deadline);
        if (!current || (current.id && !accept(current)))
            return undefined;
        try {
            if (current.id) {
                fs.unlinkSync(file);
                return undefined;
            }
        }
        catch (err) {
            reason = err.code ?? 'unknown';
        }
        await pause();
    } while (performance.now() < deadline);
    // The time may have run out while this process was suspended and someone else recovered the file.
    const last = inspect(file);
    return !last || (last.id && !accept(last)) ? undefined : reason;
}
/** Claims to recover this very lock, newest first; null when the folder could not be read now. */
function claimsOf(lockFile, abandoned) {
    const key = crypto.createHash('sha256').update(abandoned.sharedId).digest('hex').slice(0, 16);
    const prefix = `${lockFile}.${key}.`;
    const base = path.basename(prefix);
    const found = [];
    let names;
    try {
        names = fs.readdirSync(path.dirname(lockFile));
    }
    catch (err) {
        if (err.code === 'ENOENT' || BUSY.includes(err.code))
            return { prefix, found: null };
        throw err;
    }
    for (const name of names) {
        if (!name.startsWith(base) || !/^\d{1,15}$/.test(name.slice(base.length)))
            continue;
        const claim = inspect(path.join(path.dirname(lockFile), name));
        if (claim)
            found.push({ generation: Number(name.slice(base.length)), id: `${name}:${claim.id}` });
    }
    return { prefix, found: found.sort((a, b) => b.generation - a.generation) };
}
/**
 * Take the abandoned lock out of the way. Exclusive creation gives each claim generation one owner,
 * and only the newest generation may act: a dead recoverer is succeeded, never raced, and one that
 * wakes up late finds its successor and gives up. The renamed file is checked again: if it is not
 * the one evaluated, it goes back and is never destroyed.
 */
async function recover(lockFile, abandoned, generation) {
    const deadline = performance.now() + RECOVER_MS;
    const { prefix } = claimsOf(lockFile, abandoned);
    const claim = `${prefix}${generation}`;
    if (!createExclusive(claim, ''))
        return;
    const taken = `${lockFile}.${crypto.randomUUID()}.old`;
    let done = [claim];
    try {
        const newest = claimsOf(lockFile, abandoned).found?.[0];
        if (newest?.generation !== generation || inspect(lockFile)?.id !== abandoned.id)
            return;
        fs.renameSync(lockFile, taken);
        const piece = await inspectSettled(taken, Infinity, deadline);
        if (piece?.id === abandoned.id) {
            done = [taken, claim, ...(claimsOf(lockFile, abandoned).found ?? []).map(c => `${prefix}${c.generation}`).filter(name => name !== claim)];
            console.error(`[MCP Hub] Recovered abandoned session lock ${path.basename(lockFile)}: ${describe(abandoned.text)}`);
            return;
        }
        fs.linkSync(taken, lockFile);
        done.push(taken);
    }
    catch (err) {
        // Lost to the owner or to Windows; the waiter keeps polling and tries again.
        if (err.code !== 'ENOENT' && err.code !== 'EEXIST' && !BUSY.includes(err.code))
            throw err;
    }
    finally {
        for (const file of done)
            await remove(file, Math.max(deadline, performance.now() + 100));
    }
}
function owns(lockFile, token) {
    return inspect(lockFile)?.text.includes(token) ?? false;
}
async function acquire(lockFile, token, guard) {
    const content = JSON.stringify({ token, pid: process.pid, host: os.hostname(), at: new Date().toISOString() });
    let seen = null;
    let unchanged = 0;
    let claimSeen = '';
    let claimUnchanged = 0;
    let waited = 0;
    let last = performance.now();
    for (;;) {
        guard();
        const current = inspect(lockFile);
        if (!current && createExclusive(lockFile, content))
            return;
        // Taken by mistake and put back while this call was already waiting again.
        if (current?.text.includes(token))
            return;
        const now = performance.now();
        const credit = Math.min(now - last, MAX_POLL_CREDIT_MS);
        last = now;
        waited += credit;
        if (current?.id && current.id === seen?.id) {
            unchanged += credit;
            if (unchanged >= SUSPECT_MS) {
                const { found } = claimsOf(lockFile, current);
                const newest = found?.[0];
                claimUnchanged = newest && newest.id === claimSeen ? claimUnchanged + credit : 0;
                claimSeen = newest?.id ?? '';
                // Someone may be recovering: a claim gets the same time as the lock before it is succeeded.
                if (found && unchanged >= STALE_MS && (!newest || claimUnchanged >= STALE_MS)) {
                    await recover(lockFile, current, (newest?.generation ?? 0) + 1);
                    unchanged = STALE_MS - RETRY_MS;
                }
            }
        }
        else if (!current || current.id) {
            seen = current;
            unchanged = 0;
        }
        if (waited >= TIMEOUT_MS) {
            const name = `memory/sessions/${path.basename(lockFile)}`;
            throw new Error(current
                ? `The session is locked by another operation (${name}: ${describe(current.text)}). Nothing was written; try again.`
                : `The session lock ${name} could not be created; check the permissions of the folder. Nothing was written.`);
        }
        await pause();
    }
}
/** Remove the lock only while it is ours; returns why it could not be removed. */
async function release(lockFile, token) {
    try {
        return await remove(lockFile, performance.now() + RELEASE_MS, current => current.text.includes(token));
    }
    catch (err) {
        return err.code ?? 'it is now a link or folder of someone else';
    }
}
/**
 * Run write() as the only writer. guard() rejects unsafe destinations and runs on every attempt.
 * write() is synchronous and receives a check to call right before the bytes go out: false means the
 * lock was lost while this process was suspended, and write() must return null to queue again.
 */
async function withSessionLock(lockFile, guard, write) {
    const token = crypto.randomUUID();
    for (let round = 0; round < 5; round++) {
        await acquire(lockFile, token, guard);
        let value = null;
        let stuck;
        try {
            value = write(() => owns(lockFile, token));
        }
        finally {
            stuck = await release(lockFile, token);
            if (stuck) {
                stuck = `The lock memory/sessions/${path.basename(lockFile)} could not be removed (${stuck}); the next event recovers it.`;
                // After a failed write the caller gets the error itself; the log must not say otherwise.
                console.error(`[MCP Hub] ${value !== null ? RECORDED : 'This attempt did not record the event.'} ${stuck}`);
            }
        }
        if (value !== null)
            return { value, ...(stuck ? { warning: `${RECORDED} ${stuck}` } : {}) };
    }
    throw new Error('The session lock was lost repeatedly. Nothing was written; try again.');
}
