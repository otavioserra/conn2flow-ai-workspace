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
exports.BridgeUsageError = exports.ALLOWED_ITEM_TYPES = exports.CODEX_BIN_ENV = exports.APP_SERVER_ARGS = exports.TURN_RECORD_SCHEMA = exports.BRIDGE_VERSION = void 0;
exports.parseCliArgs = parseCliArgs;
exports.resolveBridgeCommand = resolveBridgeCommand;
exports.turnRecordPath = turnRecordPath;
exports.createTurnRecordExclusive = createTurnRecordExclusive;
exports.readTurnRecord = readTurnRecord;
exports.decideTurnRecord = decideTurnRecord;
exports.inspectTurn = inspectTurn;
exports.runBridge = runBridge;
exports.formatResult = formatResult;
const node_child_process_1 = require("node:child_process");
const crypto = __importStar(require("node:crypto"));
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const signalListener_js_1 = require("./signalListener.js");
const atomicFile_js_1 = require("./tools/atomicFile.js");
const signals_js_1 = require("./tools/signals.js");
const taskQueue_js_1 = require("./tools/taskQueue.js");
/**
 * Codex App Server bridge (REQ-106 / BATCH-108, addendum 108C-C4).
 *
 *   node dist/codexBridge.js --task-id ID --nonce HEX --thread-id UUID --timeout-seconds N
 *
 * Delivers ONE mobile_reply signal (claude -> codex) to ONE existing Codex
 * conversation: starts `<codex> app-server` (stdio, one JSON message per line,
 * JSON-RPC 2.0 without the "jsonrpc" field), resumes the thread and starts
 * exactly one read-only turn with the fixed prompt of the 108B receiver. Only the
 * exact line "ACK <batchId> <taskId> NO_AUTHORIZATION" is accepted; then the
 * signal is acknowledged. Nothing from the phone or the queue is forwarded as
 * free text; nothing is approved, claimed or completed; the task record is never
 * written.
 *
 * One turn per signal, even across crashes, is guaranteed by the turn record
 * `turns/<taskKey>/<nonce>.json` (exclusive creation, under the per-signal lock):
 *
 *   record found                          | next run
 *   --------------------------------------+---------------------------------------------
 *   absent                                | creates `started` exclusively and delivers
 *   started, recorded pid alive           | locked (run in progress); never re-runs
 *   started, recorded pid gone            | needs_inspection (record_started); never re-runs
 *   completed                             | duplicate; no new turn
 *   failed, turnStartSent = false         | new attempt allowed (record replaced under the
 *     (spawn/handshake/resume/busy/...)   |   lock, attempt + 1, previous failure kept in history)
 *   failed, turnStartSent = true          | needs_inspection (record_failed_after_turn_start)
 *   unreadable or divergent               | needs_inspection (record_unreadable)
 *
 * `turnStartSent` becomes true (atomic rewrite) immediately BEFORE turn/start is
 * written to the server, so a crash after sending always leaves a record that
 * blocks re-execution. Orphaned locks and records are reported, never removed.
 */
exports.BRIDGE_VERSION = '1.0.0';
exports.TURN_RECORD_SCHEMA = 'c2f-hub-bridge-turn/1';
exports.APP_SERVER_ARGS = ['app-server'];
exports.CODEX_BIN_ENV = 'C2F_HUB_CODEX_BIN';
/** userMessage = echo of our own input; at most one per turn (see inspectTurn). */
exports.ALLOWED_ITEM_TYPES = ['userMessage', 'reasoning', 'agentMessage'];
const TASK_ID_PATTERN = /^task-\d+-[a-z0-9]+$/;
const NONCE_PATTERN = /^[0-9a-f]{32}$/;
const THREAD_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TURN_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
// thread/resume returns the conversation history, so the cap is larger than the receiver's 256 KiB.
const MAX_LINE_BYTES = 1024 * 1024;
const MAX_OUTPUT_BYTES = 4 * 1024 * 1024;
const INTERRUPT_GRACE_MS = 1000;
/** A write slower than this waited for Windows; also the time given to read what arrived meanwhile. */
const SLOW_WRITE_MS = 50;
const EXIT_GRACE_MS = 200;
const KILL_WAIT_MS = 1000;
const MAX_HISTORY = 20;
class BridgeUsageError extends Error {
}
exports.BridgeUsageError = BridgeUsageError;
function usage(message) {
    throw new BridgeUsageError(message);
}
function validateInputs(taskId, nonce, threadId) {
    if (typeof taskId !== 'string' || !TASK_ID_PATTERN.test(taskId))
        usage('invalid --task-id');
    if (typeof nonce !== 'string' || !NONCE_PATTERN.test(nonce))
        usage('invalid --nonce (32 lowercase hex characters)');
    if (typeof threadId !== 'string' || !THREAD_ID_PATTERN.test(threadId))
        usage('invalid --thread-id (lowercase UUID with hyphens)');
}
function validateTimeout(value) {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > signalListener_js_1.MAX_TIMEOUT_SECONDS) {
        usage(`invalid --timeout-seconds (integer from 1 to ${signalListener_js_1.MAX_TIMEOUT_SECONDS})`);
    }
    return value;
}
const USAGE = 'usage: --task-id ID --nonce HEX --thread-id UUID --timeout-seconds N';
function parseCliArgs(argv) {
    const flags = {};
    const allowed = new Set(['--task-id', '--nonce', '--thread-id', '--timeout-seconds']);
    for (let i = 0; i < argv.length; i += 2) {
        const flag = argv[i];
        const value = argv[i + 1];
        if (!allowed.has(flag) || flag in flags || value === undefined)
            usage(USAGE);
        flags[flag] = value;
    }
    if (Object.keys(flags).length !== allowed.size)
        usage(USAGE);
    validateInputs(flags['--task-id'], flags['--nonce'], flags['--thread-id']);
    const raw = flags['--timeout-seconds'];
    const timeoutSeconds = validateTimeout(/^\d{1,3}$/.test(raw) ? Number(raw) : NaN);
    return { taskId: flags['--task-id'], nonce: flags['--nonce'], threadId: flags['--thread-id'], timeoutSeconds };
}
/** C2F_HUB_CODEX_BIN (absolute path to an existing executable file) or the receiver's resolver. */
function resolveBridgeCommand(env = process.env) {
    const bin = env[exports.CODEX_BIN_ENV];
    if (bin === undefined || bin === '')
        return (0, signalListener_js_1.resolveCodexCommand)(env);
    let ok = false;
    try {
        ok = path.isAbsolute(bin) && fs.statSync(bin).isFile();
        if (ok && process.platform !== 'win32')
            fs.accessSync(bin, fs.constants.X_OK);
    }
    catch {
        ok = false;
    }
    if (!ok)
        usage(`${exports.CODEX_BIN_ENV} must be an absolute path to an existing executable`);
    return { command: bin, prefixArgs: [] };
}
// ---------------------------------------------------------------- turn record
function assertInside(base, target) {
    const relative = path.relative(base, target);
    if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) {
        throw new Error('Turn record path escapes the queue');
    }
    return target;
}
function turnRecordPath(queueDir, taskKey, nonce) {
    const turnsDir = path.join(path.resolve(queueDir), 'turns');
    const dir = assertInside(turnsDir, path.join(turnsDir, taskKey));
    return assertInside(dir, path.join(dir, `${nonce}.json`));
}
/** Atomic exclusive creation (temp + hard link); false when the record already exists. Never overwrites. */
function createTurnRecordExclusive(file, record) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    return (0, atomicFile_js_1.createFile)(file, JSON.stringify(record, null, 2));
}
function replaceTurnRecord(file, record) {
    (0, atomicFile_js_1.replaceFile)(file, JSON.stringify(record, null, 2));
}
/** null = absent; 'unreadable' = exists but cannot be trusted. */
function readTurnRecord(file, taskId, taskKey) {
    let raw;
    try {
        raw = fs.readFileSync(file, 'utf-8');
    }
    catch (err) {
        return err && err.code === 'ENOENT' ? null : 'unreadable';
    }
    try {
        const r = JSON.parse(raw);
        const ok = !!r && typeof r === 'object' && r.schema === exports.TURN_RECORD_SCHEMA && r.taskId === taskId && r.taskKey === taskKey
            && ['started', 'completed', 'failed'].includes(r.state) && typeof r.turnStartSent === 'boolean'
            && Number.isInteger(r.attempt) && r.attempt >= 1;
        return ok ? r : 'unreadable';
    }
    catch {
        return 'unreadable';
    }
}
/** The state table documented at the top of this file. */
function decideTurnRecord(record) {
    if (record === null)
        return { kind: 'proceed', previous: null };
    if (record === 'unreadable')
        return { kind: 'stop', outcome: 'needs_inspection', reason: 'record_unreadable' };
    if (record.state === 'completed')
        return { kind: 'stop', outcome: 'duplicate' };
    if (record.state === 'started')
        return { kind: 'stop', outcome: 'needs_inspection', reason: 'record_started' };
    if (record.turnStartSent)
        return { kind: 'stop', outcome: 'needs_inspection', reason: 'record_failed_after_turn_start' };
    return { kind: 'proceed', previous: record };
}
/** True when a process with this pid exists (another live bridge run). PID reuse only delays, never re-runs. */
function pidAlive(pid) {
    if (typeof pid !== 'number' || !Number.isInteger(pid) || pid <= 0 || pid === process.pid)
        return false;
    try {
        process.kill(pid, 0);
        return true;
    }
    catch (err) {
        return !!err && err.code === 'EPERM';
    }
}
/** Exclusive per task/nonce; an existing lock (foreign or orphaned) is never removed. */
function acquireLock(queueDir, taskId, nonce) {
    const dir = path.join(queueDir, 'locks');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `bridge__${taskId}__${nonce}.lock`);
    const token = crypto.randomBytes(16).toString('hex');
    return (0, atomicFile_js_1.createLockFile)(file, `${process.pid} ${token}\n`) ? { file, token } : null;
}
function releaseLock(lock) {
    try {
        (0, atomicFile_js_1.retryWindowsBusy)(() => {
            if (fs.readFileSync(lock.file, 'utf-8').includes(lock.token))
                fs.unlinkSync(lock.file);
        });
    }
    catch {
        // Lock already gone or replaced: leave whatever is there untouched.
    }
}
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
class AppServerClient {
    onNotification;
    failure = null;
    exited = false;
    serverRequests = 0;
    child;
    buffer = '';
    bytes = 0;
    nextId = 0;
    closing = false;
    responses = new Map();
    waiters = new Set();
    constructor(codex, onNotification) {
        this.onNotification = onNotification;
        const env = { ...process.env };
        delete env[taskQueue_js_1.QUEUE_DIR_ENV];
        this.child = (0, node_child_process_1.spawn)(codex.command, [...codex.prefixArgs, ...exports.APP_SERVER_ARGS], {
            shell: false,
            windowsHide: true,
            stdio: ['pipe', 'pipe', 'ignore'],
            env
        });
        this.child.on('error', () => {
            if (!this.failure)
                this.failure = 'spawn_error';
            this.exited = true;
            this.wake();
        });
        this.child.on('exit', () => {
            this.exited = true;
            if (!this.closing && !this.failure)
                this.failure = 'server_exited';
            this.wake();
        });
        this.child.stdin.on('error', () => undefined);
        this.child.stdout.setEncoding('utf-8');
        this.child.stdout.on('data', (chunk) => this.onData(chunk));
    }
    fail(reason) {
        if (!this.failure)
            this.failure = reason;
        try {
            this.child.kill();
        }
        catch {
            // already gone
        }
        this.wake();
    }
    onData(chunk) {
        if (this.failure)
            return;
        this.bytes += Buffer.byteLength(chunk, 'utf-8');
        if (this.bytes > MAX_OUTPUT_BYTES)
            return this.fail('output_too_large');
        this.buffer += chunk;
        let index;
        while ((index = this.buffer.indexOf('\n')) >= 0) {
            const line = this.buffer.slice(0, index).trim();
            this.buffer = this.buffer.slice(index + 1);
            if (line !== '')
                this.onLine(line);
            if (this.failure)
                return;
        }
        if (Buffer.byteLength(this.buffer, 'utf-8') > MAX_LINE_BYTES)
            this.fail('output_too_large');
    }
    onLine(line) {
        let msg;
        try {
            msg = JSON.parse(line);
        }
        catch {
            return this.fail('protocol_error');
        }
        if (!isObject(msg))
            return this.fail('protocol_error');
        const hasMethod = typeof msg.method === 'string';
        const hasId = typeof msg.id === 'number' || typeof msg.id === 'string';
        if (hasMethod && hasId) {
            // Server -> client request (e.g. approval): always declined; the delivery is rejected.
            this.serverRequests += 1;
            this.write({ id: msg.id, result: { decision: 'decline' } });
        }
        else if (hasMethod) {
            this.onNotification(msg.method, msg.params);
        }
        else if (typeof msg.id === 'number' && ('result' in msg || 'error' in msg)) {
            this.responses.set(msg.id, { result: msg.result, error: msg.error });
        }
        else {
            return this.fail('protocol_error');
        }
        this.wake();
    }
    wake() {
        for (const waiter of [...this.waiters])
            waiter();
    }
    write(message) {
        if (this.exited)
            return;
        try {
            this.child.stdin.write(`${JSON.stringify(message)}\n`);
        }
        catch {
            // stdin closed; the exit handler reports it
        }
    }
    /** Resolves true as soon as `predicate` holds, false at `until` (epoch ms) if it still does not. */
    waitFor(predicate, until) {
        if (predicate())
            return Promise.resolve(true);
        return new Promise(resolve => {
            const cleanup = () => {
                clearTimeout(timer);
                this.waiters.delete(waiter);
            };
            const waiter = () => {
                if (predicate()) {
                    cleanup();
                    resolve(true);
                }
            };
            const timer = setTimeout(() => {
                cleanup();
                resolve(predicate());
            }, Math.max(0, until - Date.now()));
            this.waiters.add(waiter);
        });
    }
    notify(method, params) {
        this.write({ method, params });
    }
    /** Writes the request synchronously and returns a promise for its response. */
    request(method, params, until) {
        const id = this.nextId;
        this.nextId += 1;
        this.write({ method, id, params });
        return this.waitFor(() => this.responses.has(id) || this.failure !== null || this.exited, until).then(ok => {
            const response = this.responses.get(id);
            if (response)
                return { kind: 'response', ...response };
            return ok ? { kind: 'failed' } : { kind: 'timeout' };
        });
    }
    /** Always terminates the child: closes stdin, short grace, then kill (and a harder kill if needed). */
    async close() {
        this.closing = true;
        try {
            this.child.stdin.end();
        }
        catch {
            // ignore
        }
        if (!this.exited)
            await this.waitFor(() => this.exited, Date.now() + EXIT_GRACE_MS);
        if (!this.exited) {
            try {
                this.child.kill();
            }
            catch {
                // ignore
            }
            await this.waitFor(() => this.exited, Date.now() + KILL_WAIT_MS);
        }
        if (!this.exited) {
            try {
                this.child.kill('SIGKILL');
            }
            catch {
                // ignore
            }
        }
    }
}
/**
 * Only items of `turnId` count; items of other turns are ignored; an item without turnId is forbidden.
 * The echo of our own input arrives as ONE userMessage item (started + completed); it is accepted by
 * count only (item.content is not compared). A second userMessage in the same turn is foreign input.
 */
function inspectTurn(events, turnId) {
    const view = { forbidden: false, foreignInput: false, messages: [] };
    const userCounts = { 'item/started': 0, 'item/completed': 0 };
    const userIds = new Set();
    for (const { method, params } of events) {
        if (method === 'item/started' || method === 'item/completed') {
            if (!isObject(params) || typeof params.turnId !== 'string') {
                view.forbidden = true;
                continue;
            }
            if (params.turnId !== turnId)
                continue;
            const type = isObject(params.item) ? params.item.type : undefined;
            if (typeof type !== 'string' || !exports.ALLOWED_ITEM_TYPES.includes(type)) {
                view.forbidden = true;
                continue;
            }
            if (type === 'userMessage') {
                userCounts[method] += 1;
                if (typeof params.item.id === 'string')
                    userIds.add(params.item.id);
                if (userCounts[method] > 1 || userIds.size > 1)
                    view.foreignInput = true;
                continue;
            }
            if (type === 'agentMessage' && method === 'item/completed') {
                view.messages.push(typeof params.item.text === 'string' ? params.item.text : '');
            }
        }
        else if (method === 'turn/completed') {
            const turn = isObject(params) && isObject(params.turn) ? params.turn : null;
            if (turn && turn.id === turnId)
                view.completedStatus = typeof turn.status === 'string' ? turn.status : 'unknown';
        }
    }
    return view;
}
async function deliver(codex, threadId, prompt, expected, deadline, beforeTurnStart) {
    const started = Date.now();
    let status = null;
    let sent = false;
    const knownTurns = new Set();
    const events = [];
    const client = new AppServerClient(codex, (method, params) => {
        if (method === 'thread/status/changed' && isObject(params) && params.threadId === threadId
            && isObject(params.status) && typeof params.status.type === 'string') {
            status = params.status.type;
        }
        else if (!sent && (method === 'turn/started' || method === 'turn/completed')
            && isObject(params) && isObject(params.turn) && typeof params.turn.id === 'string') {
            knownTurns.add(params.turn.id);
        }
        if (sent && (method.startsWith('item/') || method.startsWith('turn/')))
            events.push({ method, params });
        // Every other notification (configWarning, account/updated, skills/changed, ...) is ignored.
    });
    let resumeMs;
    let turnStartedAt;
    const fail = (reason, preferClient = true) => ({
        ok: false,
        reason: preferClient && client.failure ? client.failure : reason,
        sent,
        resumeMs,
        turnMs: turnStartedAt === undefined ? undefined : Date.now() - turnStartedAt
    });
    try {
        const init = await client.request('initialize', {
            clientInfo: { name: 'c2f_hub_bridge', title: 'Conn2Flow Hub bridge', version: exports.BRIDGE_VERSION }
        }, deadline);
        if (init.kind === 'timeout')
            return fail('timeout');
        if (init.kind !== 'response' || init.error !== undefined || !isObject(init.result))
            return fail('handshake_failed');
        client.notify('initialized', {});
        const resume = await client.request('thread/resume', { threadId }, deadline);
        if (resume.kind === 'timeout')
            return fail('timeout');
        const thread = resume.kind === 'response' && resume.error === undefined && isObject(resume.result) ? resume.result.thread : null;
        if (!isObject(thread) || thread.id !== threadId || !isObject(thread.status) || typeof thread.status.type !== 'string') {
            return fail('resume_failed');
        }
        resumeMs = Date.now() - started;
        if (status === null)
            status = thread.status.type;
        if (Array.isArray(thread.turns)) {
            for (const turn of thread.turns)
                if (isObject(turn) && typeof turn.id === 'string')
                    knownTurns.add(turn.id);
        }
        const blocked = () => client.failure !== null || client.serverRequests > 0;
        if (status !== 'idle') {
            // Busy conversation: wait (sending nothing) for thread/status/changed -> idle until the deadline.
            await client.waitFor(() => status === 'idle' || blocked(), deadline);
        }
        if (client.serverRequests > 0)
            return fail('server_request');
        if (client.failure)
            return fail('protocol_error');
        if (status !== 'idle')
            return fail('busy_timeout');
        if (Date.now() >= deadline)
            return fail('timeout');
        // Synchronous from here to the write: re-check idle, persist "sent", then send exactly one turn/start.
        if (status !== 'idle' || blocked())
            return fail('busy_timeout');
        const persisting = performance.now();
        beforeTurnStart();
        if (performance.now() - persisting > SLOW_WRITE_MS) {
            // Windows held the record: read what arrived meanwhile and decide again before sending.
            await client.waitFor(blocked, Date.now() + SLOW_WRITE_MS);
            if (client.serverRequests > 0)
                return fail('server_request');
            if (status !== 'idle' || blocked())
                return fail('busy_timeout');
            if (Date.now() >= deadline)
                return fail('timeout');
        }
        sent = true;
        turnStartedAt = Date.now();
        const turnStart = await client.request('turn/start', {
            threadId,
            input: [{ type: 'text', text: prompt }],
            sandboxPolicy: { type: 'readOnly' },
            approvalPolicy: 'never'
        }, deadline);
        if (turnStart.kind === 'timeout')
            return fail('timeout');
        const turn = turnStart.kind === 'response' && turnStart.error === undefined && isObject(turnStart.result) ? turnStart.result.turn : null;
        if (!isObject(turn) || typeof turn.id !== 'string')
            return fail(client.serverRequests > 0 ? 'server_request' : 'turn_start_failed');
        if (!TURN_ID_PATTERN.test(turn.id))
            return fail('protocol_error');
        const turnId = turn.id;
        // A turn/start on an active turn returns the SAME id and merges inputs: never interrupt someone else's turn.
        if (knownTurns.has(turnId))
            return fail('turn_merged', false);
        const settled = await client.waitFor(() => {
            const view = inspectTurn(events, turnId);
            return view.completedStatus !== undefined || view.forbidden || view.foreignInput || blocked();
        }, deadline);
        let view = inspectTurn(events, turnId);
        if (view.completedStatus === undefined) {
            const reason = !settled ? 'timeout'
                : client.serverRequests > 0 ? 'server_request'
                    : view.forbidden ? 'forbidden_item'
                        : view.foreignInput ? 'foreign_input'
                            : (client.failure ?? 'protocol_error');
            if (!client.exited) {
                const graceUntil = Date.now() + INTERRUPT_GRACE_MS;
                void client.request('turn/interrupt', { threadId, turnId }, graceUntil);
                await client.waitFor(() => inspectTurn(events, turnId).completedStatus !== undefined || client.exited, graceUntil);
            }
            return fail(reason, false);
        }
        view = inspectTurn(events, turnId);
        if (client.serverRequests > 0)
            return fail('server_request', false);
        if (view.forbidden)
            return fail('forbidden_item', false);
        if (view.foreignInput)
            return fail('foreign_input', false);
        if (view.completedStatus !== 'completed') {
            return fail(view.completedStatus === 'interrupted' ? 'turn_interrupted' : 'turn_failed', false);
        }
        if (view.messages.length !== 1 || view.messages[0].trim() !== expected)
            return fail('unexpected_message', false);
        return { ok: true, turnId, resumeMs, turnMs: Date.now() - turnStartedAt };
    }
    finally {
        await client.close();
    }
}
async function runBridge(options) {
    const { taskId, nonce, threadId, queueDir } = options;
    validateInputs(taskId, nonce, threadId);
    const timeoutSeconds = validateTimeout(options.timeoutSeconds);
    if (typeof queueDir !== 'string' || !path.isAbsolute(queueDir))
        usage('queue directory must be absolute');
    const signals = options.signals ?? { readSignal: signals_js_1.readSignal, ackSignal: signals_js_1.ackSignal };
    const codex = options.codex ?? (0, signalListener_js_1.resolveCodexCommand)();
    const start = Date.now();
    const deadline = start + timeoutSeconds * 1000;
    const args = { task_id: taskId, nonce };
    const done = (outcome, extra = {}) => ({ outcome, taskId, threadId, ...extra, latencyMs: Date.now() - start });
    const check = async () => {
        let value;
        try {
            value = await signals.readSignal(args, queueDir);
        }
        catch {
            return { kind: 'invalid' };
        }
        if (value === null)
            return { kind: 'absent' };
        const kind = (0, signalListener_js_1.classifySignal)(value, taskId, nonce, Date.now());
        return { kind, signal: kind === 'valid' ? value : undefined };
    };
    const signalStop = (kind) => kind === 'absent' ? done('invalid_signal', { reason: 'signal_absent' })
        : done(kind === 'duplicate' ? 'duplicate' : kind === 'expired' ? 'expired' : 'invalid_signal');
    const first = await check();
    if (first.kind !== 'valid' || !first.signal)
        return signalStop(first.kind);
    const detectedAt = Date.now();
    const { batchId, taskKey } = first.signal;
    const deliveryMs = detectedAt - Date.parse(first.signal.createdAt);
    const recordFile = turnRecordPath(queueDir, taskKey, nonce);
    // Checked before the lock too: a crashed run leaves its lock behind, and must read as needs_inspection.
    // A `started` record whose pid is still alive is a run in progress: reported as `locked` (nothing runs either way).
    const preRecord = readTurnRecord(recordFile, taskId, taskKey);
    const pre = decideTurnRecord(preRecord);
    if (pre.kind === 'stop') {
        if (pre.reason === 'record_started' && preRecord && preRecord !== 'unreadable' && pidAlive(preRecord.pid)) {
            return done('locked', { batchId, deliveryMs });
        }
        return done(pre.outcome, { batchId, deliveryMs, ...(pre.reason ? { reason: pre.reason } : {}) });
    }
    const lock = acquireLock(queueDir, taskId, nonce);
    if (!lock)
        return done('locked', { batchId, deliveryMs });
    try {
        const again = await check();
        if (again.kind !== 'valid' || !again.signal)
            return signalStop(again.kind);
        const decision = decideTurnRecord(readTurnRecord(recordFile, taskId, taskKey));
        if (decision.kind === 'stop') {
            return done(decision.outcome, { batchId, deliveryMs, ...(decision.reason ? { reason: decision.reason } : {}) });
        }
        const previous = decision.previous;
        const history = previous ? [...(previous.history ?? [])] : [];
        if (previous) {
            history.push({
                attempt: previous.attempt,
                reason: previous.reason ?? 'protocol_error',
                turnStartSent: previous.turnStartSent,
                finishedAt: previous.finishedAt ?? previous.startedAt
            });
        }
        let record = {
            schema: exports.TURN_RECORD_SCHEMA,
            taskId,
            taskKey,
            threadId,
            state: 'started',
            turnStartSent: false,
            attempt: previous ? previous.attempt + 1 : 1,
            pid: process.pid,
            startedAt: new Date().toISOString(),
            ...(history.length ? { history: history.slice(-MAX_HISTORY) } : {})
        };
        if (previous) {
            replaceTurnRecord(recordFile, record);
        }
        else if (!createTurnRecordExclusive(recordFile, record)) {
            return done('needs_inspection', { batchId, deliveryMs, reason: 'record_started' });
        }
        const attempt = record.attempt;
        if (Date.now() >= deadline) {
            replaceTurnRecord(recordFile, { ...record, state: 'failed', reason: 'timeout', finishedAt: new Date().toISOString() });
            return done('timeout', { batchId, deliveryMs, attempt, reason: 'timeout' });
        }
        const result = await deliver(codex, threadId, (0, signalListener_js_1.buildPrompt)(batchId, taskId), (0, signalListener_js_1.expectedAck)(batchId, taskId), deadline, () => {
            record = { ...record, turnStartSent: true };
            replaceTurnRecord(recordFile, record);
        });
        const finishedAt = new Date().toISOString();
        const base = { batchId, deliveryMs, attempt, resumeMs: result.resumeMs, turnMs: result.turnMs };
        if (!result.ok) {
            replaceTurnRecord(recordFile, {
                ...record, state: 'failed', turnStartSent: result.sent, reason: result.reason, finishedAt,
                durationMs: Date.now() - Date.parse(record.startedAt)
            });
            const outcome = result.reason === 'busy_timeout' ? 'busy_timeout'
                : result.reason === 'timeout' ? 'timeout' : 'codex_rejected';
            return done(outcome, { ...base, reason: result.reason });
        }
        replaceTurnRecord(recordFile, {
            ...record, state: 'completed', turnId: result.turnId, finishedAt, durationMs: result.turnMs
        });
        try {
            const acked = await signals.ackSignal({ task_id: taskId, nonce, receiver: 'codex' }, queueDir);
            const a = acked;
            if (!a || a.status !== 'acked' || a.taskId !== taskId || a.nonce !== nonce)
                return done('ack_failed', base);
        }
        catch {
            return done('ack_failed', base);
        }
        return done('acked', base);
    }
    finally {
        releaseLock(lock);
    }
}
/** One sanitized line: validated IDs, fixed outcome/reason codes and numbers only (no nonce, no turnId). */
function formatResult(result) {
    const safe = { outcome: result.outcome, taskId: result.taskId, threadId: result.threadId };
    if (result.batchId !== undefined)
        safe.batchId = result.batchId;
    if (result.reason !== undefined)
        safe.reason = result.reason;
    for (const key of ['attempt', 'latencyMs', 'deliveryMs', 'resumeMs', 'turnMs']) {
        if (typeof result[key] === 'number')
            safe[key] = result[key];
    }
    return JSON.stringify(safe);
}
async function main() {
    try {
        const cli = parseCliArgs(process.argv.slice(2));
        let queueDir;
        try {
            queueDir = (0, taskQueue_js_1.requireQueueDir)();
        }
        catch {
            usage(`${taskQueue_js_1.QUEUE_DIR_ENV} must be set to an absolute isolated queue directory`);
        }
        const codex = resolveBridgeCommand();
        const result = await runBridge({ ...cli, queueDir, codex });
        process.stdout.write(`${formatResult(result)}\n`);
        process.exitCode = result.outcome === 'acked' ? 0 : 1;
    }
    catch (err) {
        if (err instanceof BridgeUsageError) {
            process.stderr.write(`codexBridge: ${err.message}\n`);
            process.exitCode = 2;
        }
        else {
            process.stderr.write('codexBridge: internal error\n');
            process.exitCode = 1;
        }
    }
}
if (require.main === module) {
    void main();
}
