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
exports.RECEIPT_SCHEMA = exports.TASK_SCHEMA = exports.QUEUE_DIR_ENV = void 0;
exports.resolveQueueDir = resolveQueueDir;
exports.buildTaskKey = buildTaskKey;
exports.queueDispatch = queueDispatch;
exports.approveTask = approveTask;
exports.claimTask = claimTask;
exports.queueReportCompletion = queueReportCompletion;
exports.queryTasks = queryTasks;
exports.requireQueueDir = requireQueueDir;
const crypto = __importStar(require("node:crypto"));
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
/**
 * Isolated, correlated task queue (REQ-105 / BATCH-107 E3).
 *
 * Enabled only when the Hub process has C2F_HUB_QUEUE_DIR set. In that mode
 * nothing is read from or written to <workspace>/tasks or <workspace>/completions;
 * the historical queue keeps working unchanged when the variable is absent.
 *
 * Layout under the queue directory:
 *   tasks/<taskKey>.json                 one record per project + REQ + batch + attempt
 *   receipts/<taskKey>/<receiptId>.json  immutable completion receipts
 *   locks/<taskKey>.lock                 short-lived mutation lock (exclusive create)
 *
 * Lifecycle: dispatched -> approved (human approval recorded) -> claimed (single
 * executor, atomic) -> completed | failed. A failed attempt is resumed only by an
 * explicit dispatch with attempt + 1.
 */
exports.QUEUE_DIR_ENV = 'C2F_HUB_QUEUE_DIR';
exports.TASK_SCHEMA = 'c2f-hub-task/1';
exports.RECEIPT_SCHEMA = 'c2f-hub-receipt/1';
const PROJECT_PATTERN = /^[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*$/;
const REQ_PATTERN = /^REQ-\d+$/;
const BATCH_PATTERN = /^BATCH-\d+$/;
const TASK_ID_PATTERN = /^task-\d+-[a-z0-9]+$/;
const ACTOR_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._@:-]{0,79}$/;
const MAX_ATTEMPT = 99;
const LOCK_RETRIES = 200;
const LOCK_WAIT_MS = 10;
/** Absolute queue directory from the environment, or null for the historical mode. */
function resolveQueueDir(env = process.env) {
    const value = env[exports.QUEUE_DIR_ENV];
    if (value === undefined || value.trim() === '') {
        return null;
    }
    if (!path.isAbsolute(value)) {
        throw new Error(`${exports.QUEUE_DIR_ENV} must be an absolute path: '${value}'`);
    }
    return path.resolve(value);
}
function assertMatch(label, value, pattern) {
    if (typeof value !== 'string' || !pattern.test(value)) {
        throw new Error(`Invalid ${label}: '${String(value)}'`);
    }
    return value;
}
function assertAttempt(value) {
    const attempt = value === undefined ? 1 : value;
    if (typeof attempt !== 'number' || !Number.isInteger(attempt) || attempt < 1 || attempt > MAX_ATTEMPT) {
        throw new Error(`Invalid attempt: '${String(value)}' (integer from 1 to ${MAX_ATTEMPT})`);
    }
    return attempt;
}
function buildTaskKey(project, reqId, batchId, attempt) {
    return `${project}__${reqId}__${batchId}__a${attempt}`;
}
function queuePaths(queueDir) {
    return {
        tasks: path.join(queueDir, 'tasks'),
        receipts: path.join(queueDir, 'receipts'),
        locks: path.join(queueDir, 'locks')
    };
}
function ensureQueue(queueDir) {
    const paths = queuePaths(queueDir);
    for (const directory of Object.values(paths)) {
        fs.mkdirSync(directory, { recursive: true });
    }
    return paths;
}
function randomSuffix(bytes = 6) {
    return crypto.randomBytes(bytes).toString('hex');
}
/** Writes a new file atomically and fails if it already exists (no overwrite). */
function createExclusive(file, content) {
    const temp = `${file}.${process.pid}.${randomSuffix()}.tmp`;
    fs.writeFileSync(temp, content, { encoding: 'utf-8', flag: 'wx' });
    try {
        fs.linkSync(temp, file);
        return true;
    }
    catch (err) {
        if (err && err.code === 'EEXIST') {
            return false;
        }
        throw err;
    }
    finally {
        fs.unlinkSync(temp);
    }
}
/** Replaces an existing record atomically (temp file + rename). */
function replaceRecord(file, record) {
    const temp = `${file}.${process.pid}.${randomSuffix()}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(record, null, 2), { encoding: 'utf-8', flag: 'wx' });
    fs.renameSync(temp, file);
}
function readRecord(file) {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf-8'));
    if (!parsed || parsed.schema !== exports.TASK_SCHEMA || typeof parsed.taskId !== 'string') {
        throw new Error(`Invalid queue task record: ${file}`);
    }
    return parsed;
}
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
/**
 * Serializes mutations of one task across calls and processes. A lock left by a
 * crashed process is reported, never removed automatically.
 */
async function withTaskLock(queueDir, taskKey, fn) {
    const lockFile = path.join(queuePaths(queueDir).locks, `${taskKey}.lock`);
    for (let attempt = 0; attempt < LOCK_RETRIES; attempt += 1) {
        let handle = null;
        try {
            handle = fs.openSync(lockFile, 'wx');
        }
        catch (err) {
            if (err && err.code === 'EEXIST') {
                await sleep(LOCK_WAIT_MS);
                continue;
            }
            throw err;
        }
        try {
            fs.writeSync(handle, `${process.pid} ${new Date().toISOString()}`);
            fs.closeSync(handle);
            handle = null;
            return fn();
        }
        finally {
            if (handle !== null)
                fs.closeSync(handle);
            fs.unlinkSync(lockFile);
        }
    }
    throw new Error(`Task ${taskKey} is locked by another operation (${lockFile}); inspect it before removing.`);
}
function taskFileFor(queueDir, taskKey) {
    return path.join(queuePaths(queueDir).tasks, `${taskKey}.json`);
}
function findTaskById(queueDir, taskId) {
    assertMatch('task_id', taskId, TASK_ID_PATTERN);
    const tasksDir = queuePaths(queueDir).tasks;
    if (fs.existsSync(tasksDir)) {
        for (const name of fs.readdirSync(tasksDir)) {
            if (!name.endsWith('.json'))
                continue;
            const file = path.join(tasksDir, name);
            const record = readRecord(file);
            if (record.taskId === taskId) {
                return { file, record };
            }
        }
    }
    throw new Error(`Task record not found for ${taskId}`);
}
function withoutSecrets(record) {
    if (!record.claim)
        return record;
    return { ...record, claim: { ...record.claim, token: '<redacted>' } };
}
/** Dispatch into the isolated queue. Same correlation key never creates a duplicate. */
async function queueDispatch(args, queueDir) {
    const repo = assertMatch('repo', args.repo, PROJECT_PATTERN);
    const project = assertMatch('project', args.project ?? args.repo, PROJECT_PATTERN);
    const reqId = assertMatch('req_id', args.req_id, REQ_PATTERN);
    if (args.batch_id === undefined) {
        throw new Error(`batch_id is required when ${exports.QUEUE_DIR_ENV} is set`);
    }
    const batchId = assertMatch('batch_id', args.batch_id, BATCH_PATTERN);
    const attempt = assertAttempt(args.attempt);
    if (typeof args.prompt !== 'string' || args.prompt.trim() === '') {
        throw new Error('prompt must not be empty');
    }
    const mode = args.mode || 'supervised';
    if (!['supervised', 'live_autonomous', 'headless_autonomous'].includes(mode)) {
        throw new Error(`Invalid mode: '${mode}'`);
    }
    const priority = args.priority || 'normal';
    if (!['normal', 'high'].includes(priority)) {
        throw new Error(`Invalid priority: '${priority}'`);
    }
    ensureQueue(queueDir);
    const taskKey = buildTaskKey(project, reqId, batchId, attempt);
    const taskFile = taskFileFor(queueDir, taskKey);
    let previousTaskId = null;
    if (attempt > 1) {
        const previousFile = taskFileFor(queueDir, buildTaskKey(project, reqId, batchId, attempt - 1));
        if (!fs.existsSync(previousFile)) {
            throw new Error(`Attempt ${attempt} requires attempt ${attempt - 1} of ${project} ${reqId} ${batchId}`);
        }
        const previous = readRecord(previousFile);
        if (previous.status !== 'failed') {
            throw new Error(`Attempt ${attempt} is only allowed after attempt ${attempt - 1} failed (current status: ${previous.status})`);
        }
        previousTaskId = previous.taskId;
    }
    const now = new Date().toISOString();
    const record = {
        schema: exports.TASK_SCHEMA,
        taskId: `task-${Date.now()}-${randomSuffix()}`,
        taskKey,
        project,
        repo,
        reqId,
        batchId,
        attempt,
        previousTaskId,
        mode,
        priority,
        prompt: args.prompt,
        status: 'dispatched',
        createdAt: now,
        approval: null,
        claim: null,
        completedAt: null,
        receiptIds: [],
        history: [{ at: now, event: 'dispatched', by: null }]
    };
    if (createExclusive(taskFile, JSON.stringify(record, null, 2))) {
        return { ...record, idempotent: false };
    }
    const existing = readRecord(taskFile);
    if (existing.prompt !== record.prompt || existing.mode !== record.mode || existing.repo !== record.repo) {
        throw new Error(`Task ${taskKey} already exists with different content (${existing.taskId}); use a new attempt or batch`);
    }
    return { ...withoutSecrets(existing), idempotent: true };
}
/** Records the human approval that allows a dispatched task to be claimed. */
async function approveTask(args, queueDir) {
    const approvedBy = assertMatch('approved_by', args.approved_by, ACTOR_PATTERN);
    const { record: found } = findTaskById(queueDir, args.task_id);
    return withTaskLock(queueDir, found.taskKey, () => {
        const file = taskFileFor(queueDir, found.taskKey);
        const record = readRecord(file);
        if (record.status !== 'dispatched') {
            throw new Error(`Task ${record.taskId} is ${record.status}; approval only applies to dispatched tasks`);
        }
        const now = new Date().toISOString();
        record.status = 'approved';
        record.approval = { by: approvedBy, at: now, note: args.note || '' };
        record.history.push({ at: now, event: 'approved', by: approvedBy, detail: args.note || undefined });
        replaceRecord(file, record);
        return record;
    });
}
/** Atomically claims an approved task; only one executor ever wins. */
async function claimTask(args, queueDir) {
    const executor = assertMatch('executor', args.executor, ACTOR_PATTERN);
    const { record: found } = findTaskById(queueDir, args.task_id);
    return withTaskLock(queueDir, found.taskKey, () => {
        const file = taskFileFor(queueDir, found.taskKey);
        const record = readRecord(file);
        if (record.status === 'dispatched') {
            throw new Error(`Task ${record.taskId} has no recorded approval; it cannot be claimed`);
        }
        if (record.status !== 'approved') {
            throw new Error(`Task ${record.taskId} is ${record.status}; it was already claimed or finished`);
        }
        const now = new Date().toISOString();
        record.status = 'claimed';
        record.claim = { by: executor, at: now, token: `clm_${randomSuffix(16)}` };
        record.history.push({ at: now, event: 'claimed', by: executor });
        replaceRecord(file, record);
        return record;
    });
}
/**
 * Records a completion receipt in the isolated queue. The executor receipt needs
 * the claim token and closes the task; reviewer and architect receipts are only
 * accepted after the task is closed and never change its status.
 */
async function queueReportCompletion(args, queueDir) {
    const batchId = assertMatch('batch_id', args.batch_id, BATCH_PATTERN);
    if (!args.task_id) {
        throw new Error(`task_id is required when ${exports.QUEUE_DIR_ENV} is set`);
    }
    if (!['success', 'failed'].includes(args.status)) {
        throw new Error(`Invalid status: '${args.status}'`);
    }
    const role = args.role || 'executor';
    if (!['executor', 'reviewer', 'architect'].includes(role)) {
        throw new Error(`Invalid role: '${role}'`);
    }
    if (typeof args.logs !== 'string') {
        throw new Error('logs must be a string');
    }
    const { record: found } = findTaskById(queueDir, args.task_id);
    if (found.batchId !== batchId) {
        throw new Error(`batch_id '${batchId}' does not match task ${found.taskId} (${found.batchId})`);
    }
    if (args.req_id !== undefined && args.req_id !== found.reqId) {
        throw new Error(`req_id '${args.req_id}' does not match task ${found.taskId} (${found.reqId})`);
    }
    return withTaskLock(queueDir, found.taskKey, () => {
        const file = taskFileFor(queueDir, found.taskKey);
        const record = readRecord(file);
        if (role === 'executor') {
            if (record.status !== 'claimed' || !record.claim) {
                throw new Error(`Task ${record.taskId} is ${record.status}; an executor receipt needs an approved and claimed task`);
            }
            if (args.claim_token !== record.claim.token) {
                throw new Error(`claim_token does not match the claim of task ${record.taskId}`);
            }
        }
        else if (record.status !== 'completed' && record.status !== 'failed') {
            throw new Error(`Task ${record.taskId} is ${record.status}; ${role} receipts are accepted after the executor receipt`);
        }
        const now = new Date().toISOString();
        const receiptId = `rec_${Date.now()}_${randomSuffix()}`;
        const receipt = {
            schema: exports.RECEIPT_SCHEMA,
            receiptId,
            taskId: record.taskId,
            taskKey: record.taskKey,
            project: record.project,
            reqId: record.reqId,
            batchId: record.batchId,
            attempt: record.attempt,
            role,
            status: args.status,
            timestamp: now,
            logSize: args.logs.length,
            summary: args.summary || '',
            logs: args.logs,
            acknowledgement: `${record.project} ${record.reqId} ${record.batchId} attempt ${record.attempt}: ${role} receipt ${args.status.toUpperCase()} recorded by MCP Hub.`
        };
        const receiptDir = path.join(queuePaths(queueDir).receipts, record.taskKey);
        fs.mkdirSync(receiptDir, { recursive: true });
        if (!createExclusive(path.join(receiptDir, `${receiptId}.json`), JSON.stringify(receipt, null, 2))) {
            throw new Error(`Receipt ${receiptId} already exists`);
        }
        record.receiptIds.push(receiptId);
        record.history.push({ at: now, event: 'receipt', by: role, detail: `${receiptId} ${args.status}` });
        if (role === 'executor') {
            record.status = args.status === 'success' ? 'completed' : 'failed';
            record.completedAt = now;
            record.history.push({ at: now, event: record.status, by: record.claim ? record.claim.by : null });
        }
        replaceRecord(file, record);
        return receipt;
    });
}
/** Read-only view of tasks and receipts; claim tokens are redacted. */
async function queryTasks(args, queueDir) {
    if (args.task_id !== undefined)
        assertMatch('task_id', args.task_id, TASK_ID_PATTERN);
    if (args.project !== undefined)
        assertMatch('project', args.project, PROJECT_PATTERN);
    if (args.req_id !== undefined)
        assertMatch('req_id', args.req_id, REQ_PATTERN);
    if (args.batch_id !== undefined)
        assertMatch('batch_id', args.batch_id, BATCH_PATTERN);
    if (args.attempt !== undefined)
        assertAttempt(args.attempt);
    const { tasks: tasksDir, receipts: receiptsDir } = queuePaths(queueDir);
    const result = { queueDir, tasks: [] };
    if (!fs.existsSync(tasksDir)) {
        return result;
    }
    for (const name of fs.readdirSync(tasksDir).sort()) {
        if (!name.endsWith('.json'))
            continue;
        const record = readRecord(path.join(tasksDir, name));
        if (args.task_id !== undefined && record.taskId !== args.task_id)
            continue;
        if (args.project !== undefined && record.project !== args.project)
            continue;
        if (args.req_id !== undefined && record.reqId !== args.req_id)
            continue;
        if (args.batch_id !== undefined && record.batchId !== args.batch_id)
            continue;
        if (args.attempt !== undefined && record.attempt !== args.attempt)
            continue;
        if (args.status !== undefined && record.status !== args.status)
            continue;
        const receipts = [];
        const receiptDir = path.join(receiptsDir, record.taskKey);
        if (fs.existsSync(receiptDir)) {
            for (const receiptName of fs.readdirSync(receiptDir).sort()) {
                if (!receiptName.endsWith('.json'))
                    continue;
                const receipt = JSON.parse(fs.readFileSync(path.join(receiptDir, receiptName), 'utf-8'));
                if (args.include_logs) {
                    receipts.push(receipt);
                }
                else {
                    const { logs: _logs, ...withoutLogs } = receipt;
                    receipts.push(withoutLogs);
                }
            }
        }
        result.tasks.push({ task: withoutSecrets(record), receipts });
    }
    return result;
}
function requireQueueDir(env = process.env) {
    const queueDir = resolveQueueDir(env);
    if (!queueDir) {
        throw new Error(`${exports.QUEUE_DIR_ENV} is not set; this tool only works with the isolated queue`);
    }
    return queueDir;
}
