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
exports.MAX_CHALLENGE_TTL = exports.MIN_CHALLENGE_TTL = exports.SIGNAL_TTL_SECONDS = exports.MAX_ATTEMPTS = exports.CODE_LENGTH = exports.CODE_ALPHABET = exports.CHALLENGE_SCHEMA = void 0;
exports.isChallengeId = isChallengeId;
exports.openChallenge = openChallenge;
exports.answerChallenge = answerChallenge;
exports.findChallengeByNonce = findChallengeByNonce;
exports.readChallenge = readChallenge;
const crypto = __importStar(require("node:crypto"));
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const taskQueue_js_1 = require("./taskQueue.js");
const signals_js_1 = require("./signals.js");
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
exports.CHALLENGE_SCHEMA = 'c2f-hub-challenge/1';
exports.CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
exports.CODE_LENGTH = 6;
exports.MAX_ATTEMPTS = 3;
exports.SIGNAL_TTL_SECONDS = 300;
exports.MIN_CHALLENGE_TTL = 30;
exports.MAX_CHALLENGE_TTL = 900;
const TASK_ID_PATTERN = /^task-\d+-[a-z0-9]+$/;
const CHALLENGE_ID_PATTERN = /^ch-\d+-[0-9a-f]{16}$/;
const NONCE_PATTERN = /^[0-9a-f]{32}$/;
const SALT_PATTERN = /^[0-9a-f]{32}$/;
const HASH_PATTERN = /^[0-9a-f]{64}$/;
const TASK_KEY_PATTERN = /^[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*__REQ-\d+__BATCH-\d+__a\d+$/;
const REPLY_PATTERN = /^OK +([A-Za-z0-9]{6})$/i;
const CHALLENGE_KEYS = ['schema', 'challengeId', 'taskId', 'taskKey', 'project', 'reqId', 'batchId', 'attempt', 'nonce', 'salt', 'codeHash', 'status', 'createdAt', 'expiresAt', 'attempts', 'answeredAt'];
const LOCK_NAME = 'challenge__queue.lock';
const LOCK_RETRIES = 500;
const LOCK_WAIT_MS = 10;
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
function isChallengeId(value) {
    return typeof value === 'string' && CHALLENGE_ID_PATTERN.test(value);
}
function strictArgs(args, fields) {
    if (args === null || typeof args !== 'object' || Array.isArray(args)) {
        throw new Error('Challenge arguments must be an object');
    }
    const record = args;
    for (const key of Object.keys(record)) {
        if (!fields.includes(key))
            throw new Error(`Unexpected challenge field: '${key}'`);
    }
    for (const field of fields) {
        if (record[field] === undefined)
            throw new Error(`Missing challenge field: '${field}'`);
    }
    return record;
}
function assertQueueDir(queueDir) {
    if (typeof queueDir !== 'string' || queueDir.trim() === '' || !path.isAbsolute(queueDir)) {
        throw new Error('Challenges require an absolute isolated queue directory');
    }
    return path.resolve(queueDir);
}
function assertInside(base, target) {
    const relative = path.relative(base, target);
    if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) {
        throw new Error(`Challenge path escapes the queue: '${target}'`);
    }
    return target;
}
function isIsoDate(value) {
    return typeof value === 'string' && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString() === value;
}
function hashCode(salt, code) {
    return crypto.createHash('sha256').update(salt + code, 'utf-8').digest('hex');
}
function generateCode() {
    let code = '';
    for (let i = 0; i < exports.CODE_LENGTH; i += 1)
        code += exports.CODE_ALPHABET[crypto.randomInt(exports.CODE_ALPHABET.length)];
    return code;
}
function tempName(file) {
    return `${file}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
}
function writeNew(file, record) {
    const temp = tempName(file);
    fs.writeFileSync(temp, JSON.stringify(record, null, 2), { encoding: 'utf-8', flag: 'wx' });
    try {
        fs.linkSync(temp, file);
    }
    finally {
        fs.unlinkSync(temp);
    }
}
function replace(file, record) {
    const temp = tempName(file);
    fs.writeFileSync(temp, JSON.stringify(record, null, 2), { encoding: 'utf-8', flag: 'wx' });
    fs.renameSync(temp, file);
}
/** Queue-wide lock: one mutation of challenges at a time; a stuck lock is reported, never removed. */
async function withChallengeLock(queueDir, fn) {
    const locksDir = path.join(queueDir, 'locks');
    fs.mkdirSync(locksDir, { recursive: true });
    const lockFile = assertInside(locksDir, path.join(locksDir, LOCK_NAME));
    for (let attempt = 0; attempt < LOCK_RETRIES; attempt += 1) {
        let handle = null;
        try {
            handle = fs.openSync(lockFile, 'wx');
        }
        catch (err) {
            if ((0, signals_js_1.isLockBusy)(err)) {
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
    throw new Error(`Challenges are locked by another operation (${lockFile}); inspect it before removing.`);
}
/** Loads a stored challenge and rejects any content that diverges from its location or the schema. */
function readStored(file, taskKey, challengeId) {
    const divergent = (reason) => new Error(`Challenge ${challengeId} has divergent content (${reason})`);
    let parsed;
    try {
        parsed = JSON.parse(fs.readFileSync(file, 'utf-8'));
    }
    catch {
        throw divergent('unreadable');
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
        throw divergent('not an object');
    for (const key of Object.keys(parsed)) {
        if (!CHALLENGE_KEYS.includes(key))
            throw divergent(`unexpected field ${key}`);
    }
    if (parsed.schema !== exports.CHALLENGE_SCHEMA || parsed.challengeId !== challengeId || parsed.taskKey !== taskKey) {
        throw divergent('schema, id or taskKey');
    }
    if (typeof parsed.taskId !== 'string' || !TASK_ID_PATTERN.test(parsed.taskId)
        || typeof parsed.attempt !== 'number' || !Number.isInteger(parsed.attempt) || parsed.attempt < 1
        || typeof parsed.project !== 'string' || typeof parsed.reqId !== 'string' || typeof parsed.batchId !== 'string'
        || (0, taskQueue_js_1.buildTaskKey)(parsed.project, parsed.reqId, parsed.batchId, parsed.attempt) !== taskKey) {
        throw divergent('task correlation');
    }
    if (typeof parsed.nonce !== 'string' || !NONCE_PATTERN.test(parsed.nonce)
        || typeof parsed.salt !== 'string' || !SALT_PATTERN.test(parsed.salt)
        || typeof parsed.codeHash !== 'string' || !HASH_PATTERN.test(parsed.codeHash)) {
        throw divergent('nonce, salt or hash');
    }
    if (!['pending', 'answered', 'expired', 'locked'].includes(parsed.status))
        throw divergent('status');
    if (!isIsoDate(parsed.createdAt) || !isIsoDate(parsed.expiresAt))
        throw divergent('dates');
    const ttl = (Date.parse(parsed.expiresAt) - Date.parse(parsed.createdAt)) / 1000;
    if (!Number.isInteger(ttl) || ttl < exports.MIN_CHALLENGE_TTL || ttl > exports.MAX_CHALLENGE_TTL)
        throw divergent('ttl');
    if (typeof parsed.attempts !== 'number' || !Number.isInteger(parsed.attempts) || parsed.attempts < 0 || parsed.attempts > exports.MAX_ATTEMPTS) {
        throw divergent('attempts');
    }
    if ((parsed.status === 'locked') !== (parsed.attempts === exports.MAX_ATTEMPTS))
        throw divergent('attempts and status');
    if (parsed.status === 'answered') {
        if (!isIsoDate(parsed.answeredAt))
            throw divergent('answeredAt');
    }
    else if (parsed.answeredAt !== undefined) {
        throw divergent('answeredAt without answer');
    }
    return parsed;
}
/** Every challenge of the queue (all tasks). Read-only. */
function listChallenges(queueDir) {
    const root = path.join(queueDir, 'challenges');
    if (!fs.existsSync(root))
        return [];
    const entries = [];
    for (const taskKey of fs.readdirSync(root).sort()) {
        if (!TASK_KEY_PATTERN.test(taskKey))
            continue;
        const dir = assertInside(root, path.join(root, taskKey));
        if (!fs.statSync(dir).isDirectory())
            continue;
        for (const name of fs.readdirSync(dir).sort()) {
            const match = /^(ch-\d+-[0-9a-f]{16})\.json$/.exec(name);
            if (!match)
                continue;
            const file = assertInside(dir, path.join(dir, name));
            entries.push({ file, record: readStored(file, taskKey, match[1]) });
        }
    }
    return entries;
}
function toView(record) {
    const { salt: _salt, codeHash: _hash, ...view } = record;
    return view;
}
const isExpired = (record, now) => now >= Date.parse(record.expiresAt);
/** Opens the only pending challenge of the queue for a task; returns the plain code once. */
async function openChallenge(args, queueDir) {
    const input = strictArgs(args, ['task_id', 'ttl_seconds']);
    const taskId = input.task_id;
    if (typeof taskId !== 'string' || !TASK_ID_PATTERN.test(taskId)) {
        throw new Error(`Invalid task_id: '${String(taskId)}'`);
    }
    const ttl = input.ttl_seconds;
    if (typeof ttl !== 'number' || !Number.isInteger(ttl) || ttl < exports.MIN_CHALLENGE_TTL || ttl > exports.MAX_CHALLENGE_TTL) {
        throw new Error(`Invalid ttl_seconds: '${String(ttl)}' (integer from ${exports.MIN_CHALLENGE_TTL} to ${exports.MAX_CHALLENGE_TTL})`);
    }
    const dir = assertQueueDir(queueDir);
    const task = await (0, signals_js_1.loadTask)(dir, taskId);
    return withChallengeLock(dir, async () => {
        const now = Date.now();
        for (const entry of listChallenges(dir)) {
            if (entry.record.status !== 'pending')
                continue;
            if (isExpired(entry.record, now)) {
                replace(entry.file, { ...entry.record, status: 'expired' });
                continue;
            }
            throw new Error(`A challenge is already pending in this queue (${entry.record.challengeId}); answer it or wait for it to expire`);
        }
        const challengeId = `ch-${now}-${crypto.randomBytes(8).toString('hex')}`;
        const code = generateCode();
        const salt = crypto.randomBytes(16).toString('hex');
        // The nonce is the key of the future mobile_reply: never one already used by a signal of this task.
        const signalsDir = path.join(dir, 'signals', task.taskKey);
        let nonce = crypto.randomBytes(16).toString('hex');
        while (fs.existsSync(path.join(signalsDir, `${nonce}.json`)))
            nonce = crypto.randomBytes(16).toString('hex');
        const record = {
            schema: exports.CHALLENGE_SCHEMA,
            challengeId,
            taskId: task.taskId,
            taskKey: task.taskKey,
            project: task.project,
            reqId: task.reqId,
            batchId: task.batchId,
            attempt: task.attempt,
            nonce,
            salt,
            codeHash: hashCode(salt, code),
            status: 'pending',
            createdAt: new Date(now).toISOString(),
            expiresAt: new Date(now + ttl * 1000).toISOString(),
            attempts: 0
        };
        const root = path.join(dir, 'challenges');
        const taskDir = assertInside(root, path.join(root, task.taskKey));
        fs.mkdirSync(taskDir, { recursive: true });
        writeNew(assertInside(taskDir, path.join(taskDir, `${challengeId}.json`)), record);
        return { ...toView(record), code };
    });
}
/**
 * Checks a raw reply against the pending challenge. Only "OK <CODE>" (trimmed,
 * case-insensitive, one or more spaces) is considered; anything else is ignored
 * without touching the disk. The reply is never stored or returned.
 */
async function answerChallenge(args, queueDir, deps = { emitSignal: signals_js_1.emitSignal }) {
    const input = strictArgs(args, ['reply']);
    if (typeof input.reply !== 'string')
        throw new Error('Invalid reply: expected a string');
    const match = REPLY_PATTERN.exec(input.reply.trim());
    if (!match)
        return { result: 'ignored' };
    const candidate = match[1].toUpperCase();
    const dir = assertQueueDir(queueDir);
    if (!fs.existsSync(path.join(dir, 'challenges')))
        return { result: 'no_pending' };
    return withChallengeLock(dir, async () => {
        const now = Date.now();
        const pending = listChallenges(dir).filter(entry => entry.record.status === 'pending');
        if (pending.length === 0)
            return { result: 'no_pending' };
        if (pending.length > 1) {
            throw new Error('More than one pending challenge in this queue; inspect the challenges directory');
        }
        const { file, record } = pending[0];
        const ref = { challengeId: record.challengeId, taskId: record.taskId };
        if (isExpired(record, now)) {
            replace(file, { ...record, status: 'expired' });
            return { result: 'expired', ...ref };
        }
        const expected = Buffer.from(record.codeHash, 'hex');
        const actual = Buffer.from(hashCode(record.salt, candidate), 'hex');
        if (!crypto.timingSafeEqual(expected, actual)) {
            const attempts = record.attempts + 1;
            if (attempts >= exports.MAX_ATTEMPTS) {
                replace(file, { ...record, attempts: exports.MAX_ATTEMPTS, status: 'locked' });
                return { result: 'locked', ...ref, attemptsLeft: 0 };
            }
            replace(file, { ...record, attempts });
            return { result: 'mismatch', ...ref, attemptsLeft: exports.MAX_ATTEMPTS - attempts };
        }
        // Emit first (idempotent by nonce), then mark answered: an interruption in
        // between leaves the challenge pending and the next correct reply finishes it.
        const signal = await deps.emitSignal({ task_id: record.taskId, nonce: record.nonce, code: 'mobile_reply', ttl_seconds: exports.SIGNAL_TTL_SECONDS }, dir);
        replace(file, { ...record, status: 'answered', answeredAt: new Date(Date.now()).toISOString() });
        return { result: 'answered', ...ref, signal };
    });
}
/**
 * Read-only: the public view of the challenge of `taskId` whose signal nonce is `nonce`, or null.
 * Only that task's directory is read; unreadable or divergent records never match. Never writes.
 */
async function findChallengeByNonce(queueDir, taskId, nonce) {
    if (typeof taskId !== 'string' || !TASK_ID_PATTERN.test(taskId))
        throw new Error('Invalid task_id');
    if (typeof nonce !== 'string' || !NONCE_PATTERN.test(nonce))
        throw new Error('Invalid nonce');
    const dir = assertQueueDir(queueDir);
    const task = await (0, signals_js_1.loadTask)(dir, taskId);
    const root = path.join(dir, 'challenges');
    const taskDir = assertInside(root, path.join(root, task.taskKey));
    if (!fs.existsSync(taskDir))
        return null;
    for (const name of fs.readdirSync(taskDir).sort()) {
        const match = /^(ch-\d+-[0-9a-f]{16})\.json$/.exec(name);
        if (!match)
            continue;
        let record;
        try {
            record = readStored(path.join(taskDir, name), task.taskKey, match[1]);
        }
        catch {
            continue;
        }
        if (record.taskId !== taskId || record.nonce !== nonce)
            continue;
        const view = toView(record);
        return record.status === 'pending' && isExpired(record, Date.now()) ? { ...view, status: 'expired' } : view;
    }
    return null;
}
/** Internal read-only view of one challenge; null when it does not exist. Never writes. */
async function readChallenge(args, queueDir) {
    const input = strictArgs(args, ['challenge_id']);
    if (!isChallengeId(input.challenge_id))
        throw new Error('Invalid challenge_id');
    const dir = assertQueueDir(queueDir);
    const found = listChallenges(dir).find(entry => entry.record.challengeId === input.challenge_id);
    if (!found)
        return null;
    const view = toView(found.record);
    return found.record.status === 'pending' && isExpired(found.record, Date.now()) ? { ...view, status: 'expired' } : view;
}
