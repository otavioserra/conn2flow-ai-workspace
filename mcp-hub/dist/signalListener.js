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
exports.ListenerUsageError = exports.MAX_TIMEOUT_SECONDS = exports.CODEX_ARGS = exports.SIGNAL_SCHEMA = void 0;
exports.parseCliArgs = parseCliArgs;
exports.classifySignal = classifySignal;
exports.buildPrompt = buildPrompt;
exports.expectedAck = expectedAck;
exports.evaluateCodexOutput = evaluateCodexOutput;
exports.resolveCodexCommand = resolveCodexCommand;
exports.runListener = runListener;
exports.formatResult = formatResult;
const node_child_process_1 = require("node:child_process");
const crypto = __importStar(require("node:crypto"));
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const atomicFile_js_1 = require("./tools/atomicFile.js");
const signals_js_1 = require("./tools/signals.js");
const taskQueue_js_1 = require("./tools/taskQueue.js");
/**
 * Temporary mobile-reply receiver (REQ-106 / BATCH-108, addendum 108B).
 *
 *   node dist/signalListener.js --task-id ID --nonce HEX --timeout-seconds N
 *
 * Polls readSignal in the isolated queue (C2F_HUB_QUEUE_DIR) until the deadline.
 * On the first intact, valid and unexpired signal for the task it takes an
 * exclusive listener lock, re-checks the signal, starts one read-only Codex
 * process with a FIXED diagnostic prompt (validated IDs only), accepts only the
 * exact line "ACK <batchId> <taskId> NO_AUTHORIZATION", then calls ackSignal and
 * exits. The deadline covers the whole run, including the subprocess. Nothing
 * from the phone or the queue is forwarded as free text; nothing is approved.
 */
exports.SIGNAL_SCHEMA = 'c2f-hub-signal/1';
exports.CODEX_ARGS = ['exec', '--ephemeral', '--ignore-user-config', '--sandbox', 'read-only', '--json', '-'];
exports.MAX_TIMEOUT_SECONDS = 300;
const TASK_ID_PATTERN = /^task-\d+-[a-z0-9]+$/;
const NONCE_PATTERN = /^[0-9a-f]{32}$/;
const PROJECT_PATTERN = /^[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*$/;
const REQ_PATTERN = /^REQ-\d+$/;
const BATCH_PATTERN = /^BATCH-\d+$/;
const MAX_ATTEMPT = 99;
const MAX_TTL_MS = exports.MAX_TIMEOUT_SECONDS * 1000;
const MAX_OUTPUT_BYTES = 256 * 1024;
const DEFAULT_POLL_MS = 200;
class ListenerUsageError extends Error {
}
exports.ListenerUsageError = ListenerUsageError;
function usage(message) {
    throw new ListenerUsageError(message);
}
function validateIds(taskId, nonce) {
    if (typeof taskId !== 'string' || !TASK_ID_PATTERN.test(taskId))
        usage('invalid --task-id');
    if (typeof nonce !== 'string' || !NONCE_PATTERN.test(nonce))
        usage('invalid --nonce (32 lowercase hex characters)');
}
function validateTimeout(value) {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > exports.MAX_TIMEOUT_SECONDS) {
        usage(`invalid --timeout-seconds (integer from 1 to ${exports.MAX_TIMEOUT_SECONDS})`);
    }
    return value;
}
function parseCliArgs(argv) {
    const flags = {};
    const allowed = new Set(['--task-id', '--nonce', '--timeout-seconds']);
    for (let i = 0; i < argv.length; i += 2) {
        const flag = argv[i];
        const value = argv[i + 1];
        if (!allowed.has(flag) || flag in flags || value === undefined)
            usage('usage: --task-id ID --nonce HEX --timeout-seconds N');
        flags[flag] = value;
    }
    if (Object.keys(flags).length !== allowed.size)
        usage('usage: --task-id ID --nonce HEX --timeout-seconds N');
    validateIds(flags['--task-id'], flags['--nonce']);
    const raw = flags['--timeout-seconds'];
    const timeoutSeconds = validateTimeout(/^\d{1,3}$/.test(raw) ? Number(raw) : NaN);
    return { taskId: flags['--task-id'], nonce: flags['--nonce'], timeoutSeconds };
}
/** Integrity and correlation check of a stored signal; never trusts its content. */
function classifySignal(value, taskId, nonce, now) {
    if (!value || typeof value !== 'object')
        return 'invalid';
    const s = value;
    const createdAt = typeof s.createdAt === 'string' ? Date.parse(s.createdAt) : NaN;
    const expiresAt = typeof s.expiresAt === 'string' ? Date.parse(s.expiresAt) : NaN;
    const intact = s.schema === exports.SIGNAL_SCHEMA &&
        s.taskId === taskId &&
        s.nonce === nonce &&
        s.code === 'mobile_reply' &&
        s.origin === 'claude' &&
        s.target === 'codex' &&
        typeof s.project === 'string' && PROJECT_PATTERN.test(s.project) &&
        typeof s.reqId === 'string' && REQ_PATTERN.test(s.reqId) &&
        typeof s.batchId === 'string' && BATCH_PATTERN.test(s.batchId) &&
        typeof s.attempt === 'number' && Number.isInteger(s.attempt) && s.attempt >= 1 && s.attempt <= MAX_ATTEMPT &&
        s.taskKey === (0, taskQueue_js_1.buildTaskKey)(s.project, s.reqId, s.batchId, s.attempt) &&
        Number.isFinite(createdAt) && Number.isFinite(expiresAt) &&
        expiresAt > createdAt && expiresAt - createdAt <= MAX_TTL_MS;
    if (!intact)
        return 'invalid';
    if (s.status === 'acked')
        return 'duplicate';
    if (s.status === 'expired')
        return 'expired';
    if (s.status !== 'emitted')
        return 'invalid';
    return expiresAt <= now ? 'expired' : 'valid';
}
/** Fixed diagnostic prompt; only strictly validated IDs are interpolated. */
function buildPrompt(batchId, taskId) {
    return [
        'Diagnóstico fixo do piloto Conn2Flow MCP Hub, somente leitura.',
        'Não use ferramentas, não execute comandos, não leia nem altere arquivos e não acesse a rede.',
        'Este diagnóstico não autoriza implementação, aprovação, reserva ou conclusão de tarefa.',
        `Responda somente com esta linha exata, sem nada antes ou depois: ${expectedAck(batchId, taskId)}`
    ].join('\n') + '\n';
}
function expectedAck(batchId, taskId) {
    return `ACK ${batchId} ${taskId} NO_AUTHORIZATION`;
}
/** Accepts only a clean turn with exactly one agent message equal to the expected line. */
function evaluateCodexOutput(stdout, expected) {
    const messages = [];
    let completed = false;
    for (const line of stdout.split(/\r?\n/)) {
        if (line.trim() === '')
            continue;
        let event;
        try {
            event = JSON.parse(line);
        }
        catch {
            return { ok: false, reason: 'unparseable_output' };
        }
        const type = event && typeof event.type === 'string' ? event.type : '';
        if (type === 'thread.started' || type === 'turn.started')
            continue;
        if (type === 'turn.completed') {
            completed = true;
            continue;
        }
        if (type === 'item.started' || type === 'item.updated' || type === 'item.completed') {
            const itemType = event.item && event.item.type;
            if (itemType === 'reasoning')
                continue;
            if (itemType === 'agent_message') {
                if (type === 'item.completed')
                    messages.push(typeof event.item.text === 'string' ? event.item.text : '');
                continue;
            }
            return { ok: false, reason: 'forbidden_item' };
        }
        return { ok: false, reason: type === 'turn.failed' || type === 'error' ? 'codex_error' : 'unexpected_event' };
    }
    if (!completed)
        return { ok: false, reason: 'incomplete_turn' };
    if (messages.length !== 1 || messages[0].trim() !== expected)
        return { ok: false, reason: 'unexpected_message' };
    return { ok: true };
}
function runCodex(codex, prompt, expected, deadline) {
    return new Promise(resolve => {
        const env = { ...process.env };
        delete env[taskQueue_js_1.QUEUE_DIR_ENV];
        const child = (0, node_child_process_1.spawn)(codex.command, [...codex.prefixArgs, ...exports.CODEX_ARGS], {
            shell: false,
            windowsHide: true,
            stdio: ['pipe', 'pipe', 'ignore'],
            env
        });
        let stdout = '';
        let failure = null;
        let settled = false;
        const finish = (value) => {
            if (settled)
                return;
            settled = true;
            clearTimeout(timer);
            resolve(value);
        };
        // Counted from here: starting the process is synchronous and may have used part of the time.
        const timer = setTimeout(() => {
            failure = 'timeout';
            child.kill();
        }, Math.max(1, deadline - Date.now()));
        child.on('error', () => finish({ ok: false, reason: 'spawn_error' }));
        child.stdout.setEncoding('utf-8');
        child.stdout.on('data', (chunk) => {
            stdout += chunk;
            if (stdout.length > MAX_OUTPUT_BYTES && !failure) {
                failure = 'output_too_large';
                child.kill();
            }
        });
        child.on('close', code => {
            if (failure)
                return finish({ ok: false, reason: failure });
            if (code !== 0)
                return finish({ ok: false, reason: 'exit_nonzero' });
            finish(evaluateCodexOutput(stdout, expected));
        });
        child.stdin.on('error', () => undefined);
        child.stdin.end(prompt);
    });
}
/** Exclusive per task/nonce; an existing lock (foreign or orphaned) is never removed. */
function acquireLock(queueDir, taskId, nonce) {
    const dir = path.join(queueDir, 'locks');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `listener__${taskId}__${nonce}.lock`);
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
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
/** Resolves the Codex CLI without a shell (npm .cmd shims cannot be spawned directly on Windows). */
function resolveCodexCommand(env = process.env) {
    if (process.platform !== 'win32')
        return { command: 'codex', prefixArgs: [] };
    for (const dir of (env.PATH || env.Path || '').split(path.delimiter).filter(Boolean)) {
        const exe = path.join(dir, 'codex.exe');
        if (fs.existsSync(exe))
            return { command: exe, prefixArgs: [] };
        const entry = path.join(dir, 'node_modules', '@openai', 'codex', 'bin', 'codex.js');
        if (fs.existsSync(path.join(dir, 'codex.cmd')) && fs.existsSync(entry)) {
            return { command: process.execPath, prefixArgs: [entry] };
        }
    }
    return { command: 'codex.exe', prefixArgs: [] };
}
async function runListener(options) {
    const { taskId, nonce, queueDir } = options;
    validateIds(taskId, nonce);
    const timeoutSeconds = validateTimeout(options.timeoutSeconds);
    if (typeof queueDir !== 'string' || !path.isAbsolute(queueDir))
        usage('queue directory must be absolute');
    const signals = options.signals ?? { readSignal: signals_js_1.readSignal, ackSignal: signals_js_1.ackSignal };
    const codex = options.codex ?? resolveCodexCommand();
    const pollMs = options.pollMs ?? DEFAULT_POLL_MS;
    const start = Date.now();
    const deadline = start + timeoutSeconds * 1000;
    const args = { task_id: taskId, nonce };
    const done = (outcome, extra = {}) => ({ outcome, taskId, ...extra, latencyMs: Date.now() - start });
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
        const kind = classifySignal(value, taskId, nonce, Date.now());
        return { kind, signal: kind === 'valid' ? value : undefined };
    };
    const outcomeOf = (kind) => kind === 'duplicate' ? 'duplicate' : kind === 'expired' ? 'expired' : 'invalid_signal';
    let first = await check();
    while (first.kind === 'absent') {
        const remaining = deadline - Date.now();
        if (remaining <= 0)
            return done('timeout');
        await sleep(Math.min(pollMs, remaining));
        first = await check();
    }
    if (first.kind !== 'valid')
        return done(outcomeOf(first.kind));
    const detectedAt = Date.now();
    const lock = acquireLock(queueDir, taskId, nonce);
    if (!lock)
        return done('locked');
    try {
        const again = await check();
        if (again.kind !== 'valid' || !again.signal)
            return done(again.kind === 'absent' ? 'invalid_signal' : outcomeOf(again.kind));
        const signal = again.signal;
        const deliveryMs = detectedAt - Date.parse(signal.createdAt);
        if (Date.now() >= deadline)
            return done('timeout', { batchId: signal.batchId, deliveryMs, reason: 'timeout' });
        const codexStart = Date.now();
        const run = await runCodex(codex, buildPrompt(signal.batchId, signal.taskId), expectedAck(signal.batchId, signal.taskId), deadline);
        const codexMs = Date.now() - codexStart;
        const base = { batchId: signal.batchId, deliveryMs, codexMs };
        if (!run.ok)
            return done(run.reason === 'timeout' ? 'timeout' : 'codex_rejected', { ...base, reason: run.reason });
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
/** One sanitized line: validated IDs, fixed outcome/reason codes and numbers only (no nonce). */
function formatResult(result) {
    return JSON.stringify(result);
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
        const result = await runListener({ ...cli, queueDir });
        process.stdout.write(`${formatResult(result)}\n`);
        process.exitCode = result.outcome === 'acked' ? 0 : 1;
    }
    catch (err) {
        const message = err instanceof ListenerUsageError ? err.message : 'internal error';
        process.stderr.write(`signalListener: ${message}\n`);
        process.exitCode = 2;
    }
}
if (require.main === module) {
    void main();
}
