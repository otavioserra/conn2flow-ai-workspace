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
exports.SIGNAL_CODE_BY_TARGET = exports.SIGNAL_SCHEMA = void 0;
exports.isLockBusy = isLockBusy;
exports.loadTask = loadTask;
exports.emitSignal = emitSignal;
exports.ackSignal = ackSignal;
exports.listSignals = listSignals;
exports.readSignal = readSignal;
const crypto = __importStar(require("node:crypto"));
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const taskQueue_js_1 = require("./taskQueue.js");
const challengeNonces_js_1 = require("./challengeNonces.js");
/**
 * Correlated signals for the isolated queue (REQ-106 / BATCH-108 adendo 108B).
 *
 * A signal only says "the mobile reply for this task exists"; it carries no free
 * text, never approves, claims or completes a task and never mutates the task
 * record. Layout under the queue directory:
 *   signals/<taskKey>/<nonce>.json            one immutable-key record per task + nonce
 *   locks/signal__<taskKey>__<nonce>.lock     short-lived mutation lock (exclusive create)
 *
 * Replaying an emission returns the stored signal unchanged (no TTL renewal);
 * an expired signal can no longer be acknowledged.
 *
 * Directions (adendo 108C): Claude -> Codex carries `mobile_reply`; Codex ->
 * Claude carries `task_notice` ("there is a task to look at"). A signal may
 * answer one signal of the opposite direction of the same task (`replyTo`,
 * `hop` 1); a reply cannot be answered and a signal is answered at most once.
 * Records written before 108C have no `hop`/`replyTo` and count as hop 0.
 */
exports.SIGNAL_SCHEMA = 'c2f-hub-signal/1';
/** Closed table: the only code allowed for each target (the origin is always the other side). */
exports.SIGNAL_CODE_BY_TARGET = Object.freeze({
    codex: 'mobile_reply',
    claude: 'task_notice'
});
const TASK_ID_PATTERN = /^task-\d+-[a-z0-9]+$/;
const NONCE_PATTERN = /^[0-9a-f]{32}$/;
const TASK_KEY_PATTERN = /^[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*__REQ-\d+__BATCH-\d+__a\d+$/;
const SIGNAL_KEYS = ['schema', 'taskId', 'taskKey', 'project', 'reqId', 'batchId', 'attempt', 'nonce', 'code', 'origin', 'target', 'status', 'createdAt', 'expiresAt', 'ackedAt', 'hop', 'replyTo'];
const PARTIES = ['codex', 'claude'];
const MIN_TTL = 1;
const MAX_TTL = 300;
const LOCK_RETRIES = 200;
const LOCK_WAIT_MS = 10;
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const opposite = (party) => (party === 'codex' ? 'claude' : 'codex');
/**
 * Lock contention codes. On Windows a lock file that another process is
 * deleting can briefly answer EPERM/EACCES instead of EEXIST; both mean "busy".
 */
function isLockBusy(err) {
    return !!err && (err.code === 'EEXIST' || (process.platform === 'win32' && (err.code === 'EPERM' || err.code === 'EACCES')));
}
/** Accepts exactly the listed fields (plus the optional ones): missing or extra fields are rejected. */
function strictArgs(args, fields, optional = []) {
    if (args === null || typeof args !== 'object' || Array.isArray(args)) {
        throw new Error('Signal arguments must be an object');
    }
    const record = args;
    for (const key of Object.keys(record)) {
        if (!fields.includes(key) && !optional.includes(key))
            throw new Error(`Unexpected signal field: '${key}'`);
    }
    for (const field of fields) {
        if (record[field] === undefined)
            throw new Error(`Missing signal field: '${field}'`);
    }
    return record;
}
function assertRef(record) {
    const { task_id: taskId, nonce } = record;
    if (typeof taskId !== 'string' || !TASK_ID_PATTERN.test(taskId)) {
        throw new Error(`Invalid task_id: '${String(taskId)}'`);
    }
    if (typeof nonce !== 'string' || !NONCE_PATTERN.test(nonce)) {
        throw new Error('Invalid nonce: expected 32 lowercase hex characters');
    }
    return { taskId, nonce };
}
function assertQueueDir(queueDir) {
    if (typeof queueDir !== 'string' || queueDir.trim() === '' || !path.isAbsolute(queueDir)) {
        throw new Error('Signals require an absolute isolated queue directory');
    }
    return path.resolve(queueDir);
}
function assertInside(base, target) {
    const relative = path.relative(base, target);
    if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) {
        throw new Error(`Signal path escapes the queue: '${target}'`);
    }
    return target;
}
/** Read-only lookup of the task; the record is never written here. */
async function loadTask(queueDir, taskId) {
    const { tasks } = await (0, taskQueue_js_1.queryTasks)({ task_id: taskId }, queueDir);
    if (tasks.length !== 1) {
        throw new Error(`Task record not found for ${taskId}`);
    }
    const task = tasks[0].task;
    if (!TASK_KEY_PATTERN.test(task.taskKey) || task.taskKey !== (0, taskQueue_js_1.buildTaskKey)(task.project, task.reqId, task.batchId, task.attempt)) {
        throw new Error(`Task ${taskId} has an inconsistent taskKey`);
    }
    return task;
}
function signalPaths(queueDir, task, nonce) {
    const signalsDir = path.join(queueDir, 'signals');
    const locksDir = path.join(queueDir, 'locks');
    const dir = assertInside(signalsDir, path.join(signalsDir, task.taskKey));
    return {
        dir,
        locksDir,
        file: assertInside(dir, path.join(dir, `${nonce}.json`)),
        lockFile: assertInside(locksDir, path.join(locksDir, `signal__${task.taskKey}__${nonce}.lock`))
    };
}
function tempName(file) {
    return `${file}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
}
/** Creates the file atomically; false when it already exists (never overwrites). */
function createExclusive(file, signal) {
    const temp = tempName(file);
    fs.writeFileSync(temp, JSON.stringify(signal, null, 2), { encoding: 'utf-8', flag: 'wx' });
    try {
        fs.linkSync(temp, file);
        return true;
    }
    catch (err) {
        if (err && err.code === 'EEXIST')
            return false;
        throw err;
    }
    finally {
        fs.unlinkSync(temp);
    }
}
function replaceSignal(file, signal) {
    const temp = tempName(file);
    fs.writeFileSync(temp, JSON.stringify(signal, null, 2), { encoding: 'utf-8', flag: 'wx' });
    fs.renameSync(temp, file);
}
/** Serializes mutations of one signal across calls and processes; stale locks are reported, never removed. */
async function withSignalLock(lockFile, fn) {
    for (let attempt = 0; attempt < LOCK_RETRIES; attempt += 1) {
        let handle = null;
        try {
            handle = fs.openSync(lockFile, 'wx');
        }
        catch (err) {
            if (isLockBusy(err)) {
                await sleep(LOCK_WAIT_MS);
                continue;
            }
            throw err;
        }
        try {
            fs.writeSync(handle, `${process.pid} ${new Date().toISOString()}`);
            fs.closeSync(handle);
            handle = null;
            return await fn();
        }
        finally {
            if (handle !== null)
                fs.closeSync(handle);
            fs.unlinkSync(lockFile);
        }
    }
    throw new Error(`Signal is locked by another operation (${lockFile}); inspect it before removing.`);
}
/** Takes several signal locks in a fixed (sorted) order so two emitters never wait on each other crosswise. */
async function withSignalLocks(lockFiles, fn) {
    const ordered = Array.from(new Set(lockFiles)).sort();
    const run = async (index) => index >= ordered.length ? fn() : withSignalLock(ordered[index], () => run(index + 1));
    return run(0);
}
function isIsoDate(value) {
    return typeof value === 'string' && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString() === value;
}
function ttlOf(signal) {
    return (Date.parse(signal.expiresAt) - Date.parse(signal.createdAt)) / 1000;
}
/** Loads a stored signal and rejects any content that diverges from the task, the nonce or the schema. */
function readStored(file, task, nonce) {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf-8'));
    const divergent = (reason) => new Error(`Signal ${task.taskId}/${nonce} has divergent content (${reason})`);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
        throw divergent('not an object');
    for (const key of Object.keys(parsed)) {
        if (!SIGNAL_KEYS.includes(key))
            throw divergent(`unexpected field ${key}`);
    }
    if (parsed.schema !== exports.SIGNAL_SCHEMA || !PARTIES.includes(parsed.target) || parsed.origin !== opposite(parsed.target)
        || parsed.code !== exports.SIGNAL_CODE_BY_TARGET[parsed.target]) {
        throw divergent('schema, code, origin or target');
    }
    // Pre-108C records carry neither field and are equivalent to hop 0.
    if (parsed.hop === undefined || parsed.hop === 0) {
        if (parsed.replyTo !== undefined)
            throw divergent('replyTo without hop 1');
    }
    else if (parsed.hop === 1) {
        if (typeof parsed.replyTo !== 'string' || !NONCE_PATTERN.test(parsed.replyTo) || parsed.replyTo === nonce)
            throw divergent('replyTo');
    }
    else {
        throw divergent('hop');
    }
    if (parsed.taskId !== task.taskId || parsed.taskKey !== task.taskKey || parsed.project !== task.project
        || parsed.reqId !== task.reqId || parsed.batchId !== task.batchId || parsed.attempt !== task.attempt || parsed.nonce !== nonce) {
        throw divergent('task correlation or nonce');
    }
    if (!['emitted', 'acked', 'expired'].includes(parsed.status))
        throw divergent('status');
    if (!isIsoDate(parsed.createdAt) || !isIsoDate(parsed.expiresAt))
        throw divergent('dates');
    const ttl = ttlOf(parsed);
    if (!Number.isInteger(ttl) || ttl < MIN_TTL || ttl > MAX_TTL)
        throw divergent('ttl');
    if (parsed.status === 'acked') {
        if (!isIsoDate(parsed.ackedAt) || Date.parse(parsed.ackedAt) >= Date.parse(parsed.expiresAt))
            throw divergent('ackedAt');
    }
    else if (parsed.ackedAt !== undefined) {
        throw divergent('ackedAt without ack');
    }
    return parsed;
}
function isExpired(signal, now) {
    return signal.status === 'emitted' && now >= Date.parse(signal.expiresAt);
}
/** Persists the expiration of an emitted signal (called under the lock). */
function settle(file, signal, now) {
    if (!isExpired(signal, now))
        return signal;
    const expired = { ...signal, status: 'expired' };
    replaceSignal(file, expired);
    return expired;
}
/** Finds a stored signal of the same task that already answers `replyTo` (other than `self`). */
function findReplyTo(dir, task, replyTo, self) {
    for (const name of fs.readdirSync(dir)) {
        const match = /^([0-9a-f]{32})\.json$/.exec(name);
        if (!match || match[1] === self)
            continue;
        const stored = readStored(path.join(dir, name), task, match[1]);
        if (stored.replyTo === replyTo)
            return match[1];
    }
    return null;
}
/**
 * Emits the signal once per task + nonce; a replay returns the stored signal without renewing it.
 * `target` defaults to 'codex' (origin 'claude'); `reply_to` answers one opposite-direction signal of the same task.
 */
async function emitSignal(args, queueDir) {
    const input = strictArgs(args, ['task_id', 'nonce', 'code', 'ttl_seconds'], ['target', 'reply_to']);
    const { taskId, nonce } = assertRef(input);
    const target = input.target === undefined ? 'codex' : input.target;
    if (typeof target !== 'string' || !PARTIES.includes(target)) {
        throw new Error(`Invalid target: '${String(input.target)}'`);
    }
    const party = target;
    const expectedCode = exports.SIGNAL_CODE_BY_TARGET[party];
    if (input.code !== expectedCode) {
        throw new Error(`Invalid code: '${String(input.code)}' (direction ${opposite(party)} -> ${party} only accepts '${expectedCode}')`);
    }
    const ttl = input.ttl_seconds;
    if (typeof ttl !== 'number' || !Number.isInteger(ttl) || ttl < MIN_TTL || ttl > MAX_TTL) {
        throw new Error(`Invalid ttl_seconds: '${String(ttl)}' (integer from ${MIN_TTL} to ${MAX_TTL})`);
    }
    const replyTo = input.reply_to;
    if (replyTo !== undefined && (typeof replyTo !== 'string' || !NONCE_PATTERN.test(replyTo) || replyTo === nonce)) {
        throw new Error('Invalid reply_to: expected the 32 lowercase hex nonce of another signal');
    }
    const dir = assertQueueDir(queueDir);
    const task = await loadTask(dir, taskId);
    const paths = signalPaths(dir, task, nonce);
    const replied = replyTo === undefined ? null : signalPaths(dir, task, replyTo);
    // A task_notice never takes the key of a mobile challenge of the same task.
    // Checked before any directory is created (a refusal changes nothing on disk)
    // and again under the lock, which the hook also takes for that key.
    const assertNotReserved = () => {
        if (party === 'claude' && (0, challengeNonces_js_1.isChallengeNonce)(dir, task.taskKey, nonce)) {
            throw new Error(`Reserved nonce: ${taskId}/${nonce} belongs to a mobile challenge of this task; a task_notice must use its own nonce`);
        }
    };
    assertNotReserved();
    fs.mkdirSync(paths.dir, { recursive: true });
    fs.mkdirSync(paths.locksDir, { recursive: true });
    const locks = replied ? [paths.lockFile, replied.lockFile] : [paths.lockFile];
    return withSignalLocks(locks, () => {
        const now = Date.now();
        assertNotReserved();
        if (fs.existsSync(paths.file)) {
            const existing = readStored(paths.file, task, nonce);
            if (ttlOf(existing) !== ttl) {
                throw new Error(`Signal ${taskId}/${nonce} already exists with different content (ttl_seconds ${ttlOf(existing)})`);
            }
            if (existing.target !== party || existing.code !== input.code || existing.replyTo !== replyTo) {
                throw new Error(`Signal ${taskId}/${nonce} already exists with different content (direction, code or reply_to)`);
            }
            return settle(paths.file, existing, now);
        }
        if (replied && replyTo !== undefined) {
            if (!fs.existsSync(replied.file)) {
                throw new Error(`reply_to signal not found for ${taskId}/${replyTo}`);
            }
            const original = readStored(replied.file, task, replyTo);
            if (original.target !== opposite(party)) {
                throw new Error(`reply_to must answer a signal of the opposite direction (${party} -> ${opposite(party)})`);
            }
            if (original.hop === 1) {
                throw new Error(`Signal ${taskId}/${replyTo} is itself a reply; the hop limit is 1`);
            }
            const answeredBy = findReplyTo(paths.dir, task, replyTo, nonce);
            if (answeredBy !== null) {
                throw new Error(`Signal ${taskId}/${replyTo} was already answered by another signal`);
            }
        }
        const signal = {
            schema: exports.SIGNAL_SCHEMA,
            taskId: task.taskId,
            taskKey: task.taskKey,
            project: task.project,
            reqId: task.reqId,
            batchId: task.batchId,
            attempt: task.attempt,
            nonce,
            code: expectedCode,
            origin: opposite(party),
            target: party,
            status: 'emitted',
            createdAt: new Date(now).toISOString(),
            expiresAt: new Date(now + ttl * 1000).toISOString(),
            hop: replyTo === undefined ? 0 : 1,
            ...(replyTo === undefined ? {} : { replyTo })
        };
        if (!createExclusive(paths.file, signal)) {
            throw new Error(`Signal ${taskId}/${nonce} was created outside the lock; inspect it before retrying`);
        }
        return signal;
    });
}
/**
 * Acknowledges an emitted, unexpired signal; a repeated ACK returns the stored acknowledgement.
 * The receiver must be the signal target. An acknowledgement never creates a signal.
 */
async function ackSignal(args, queueDir) {
    const input = strictArgs(args, ['task_id', 'nonce', 'receiver']);
    const { taskId, nonce } = assertRef(input);
    if (typeof input.receiver !== 'string' || !PARTIES.includes(input.receiver)) {
        throw new Error(`Invalid receiver: '${String(input.receiver)}'`);
    }
    const receiver = input.receiver;
    const dir = assertQueueDir(queueDir);
    const task = await loadTask(dir, taskId);
    const paths = signalPaths(dir, task, nonce);
    if (!fs.existsSync(paths.file)) {
        throw new Error(`Signal not found for ${taskId}/${nonce} (Invalid receiver '${receiver}': nothing to acknowledge)`);
    }
    fs.mkdirSync(paths.locksDir, { recursive: true });
    return withSignalLock(paths.lockFile, () => {
        const now = Date.now();
        const stored = readStored(paths.file, task, nonce);
        if (stored.target !== receiver) {
            throw new Error(`Invalid receiver: '${receiver}' is not the target of signal ${taskId}/${nonce}`);
        }
        const current = settle(paths.file, stored, now);
        if (current.status === 'acked')
            return current;
        if (current.status === 'expired') {
            throw new Error(`Signal ${taskId}/${nonce} expired at ${current.expiresAt}; it cannot be acknowledged`);
        }
        const acked = { ...current, status: 'acked', ackedAt: new Date(now).toISOString() };
        replaceSignal(paths.file, acked);
        return acked;
    });
}
/** Reads tasks/<taskKey>.json directly; null when missing, unreadable or inconsistent. Never writes. */
function readTaskByKey(queueDir, taskKey) {
    try {
        const tasksDir = path.join(queueDir, 'tasks');
        const file = assertInside(tasksDir, path.join(tasksDir, `${taskKey}.json`));
        const task = JSON.parse(fs.readFileSync(file, 'utf-8'));
        if (!task || typeof task !== 'object' || task.taskKey !== taskKey || !TASK_ID_PATTERN.test(task.taskId)
            || (0, taskQueue_js_1.buildTaskKey)(task.project, task.reqId, task.batchId, task.attempt) !== taskKey) {
            return null;
        }
        return task;
    }
    catch {
        return null;
    }
}
/**
 * Read-only listing of every intact signal of the queue (all tasks), with the
 * effective status. A bad file never breaks the listing: it goes to `invalid`.
 */
async function listSignals(queueDir, filter = {}) {
    const dir = assertQueueDir(queueDir);
    if (filter.target !== undefined && !PARTIES.includes(filter.target))
        throw new Error('Invalid target filter');
    if (filter.code !== undefined && !Object.values(exports.SIGNAL_CODE_BY_TARGET).includes(filter.code))
        throw new Error('Invalid code filter');
    if (filter.status !== undefined && !['emitted', 'acked', 'expired'].includes(filter.status))
        throw new Error('Invalid status filter');
    const result = { signals: [], invalid: [] };
    const root = path.join(dir, 'signals');
    if (!fs.existsSync(root))
        return result;
    const now = Date.now();
    for (const taskKey of fs.readdirSync(root).sort()) {
        if (!TASK_KEY_PATTERN.test(taskKey))
            continue;
        const taskDir = assertInside(root, path.join(root, taskKey));
        let names;
        try {
            if (!fs.statSync(taskDir).isDirectory())
                continue;
            names = fs.readdirSync(taskDir).sort();
        }
        catch {
            continue;
        }
        const task = readTaskByKey(dir, taskKey);
        for (const name of names) {
            const match = /^([0-9a-f]{32})\.json$/.exec(name);
            if (!match)
                continue;
            const nonce = match[1];
            let signal;
            try {
                if (!task)
                    throw new Error('task');
                const stored = readStored(path.join(taskDir, name), task, nonce);
                signal = isExpired(stored, now) ? { ...stored, status: 'expired' } : stored;
            }
            catch {
                result.invalid.push({ taskKey, nonce });
                continue;
            }
            if (filter.target !== undefined && signal.target !== filter.target)
                continue;
            if (filter.code !== undefined && signal.code !== filter.code)
                continue;
            if (filter.status !== undefined && signal.status !== filter.status)
                continue;
            if (filter.project !== undefined && signal.project !== filter.project)
                continue;
            result.signals.push(signal);
        }
    }
    return result;
}
/** Internal read-only view; null only when the signal does not exist. Never writes. */
async function readSignal(args, queueDir) {
    const input = strictArgs(args, ['task_id', 'nonce']);
    const { taskId, nonce } = assertRef(input);
    const dir = assertQueueDir(queueDir);
    const task = await loadTask(dir, taskId);
    const paths = signalPaths(dir, task, nonce);
    if (!fs.existsSync(paths.file))
        return null;
    const stored = readStored(paths.file, task, nonce);
    return isExpired(stored, Date.now()) ? { ...stored, status: 'expired' } : stored;
}
