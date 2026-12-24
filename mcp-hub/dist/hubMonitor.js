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
exports.MonitorUsageError = exports.NO_RETRY_OUTCOMES = exports.BUDGET_OUTCOMES = exports.STOP_FILE = exports.MAX_BRIDGE_TIMEOUT_SECONDS = exports.MIN_TEST_INTERVAL_MS = exports.INTERVAL_TEST_ENV = exports.MAX_MINUTES = exports.STATUS_SCHEMA = exports.MONITOR_VERSION = void 0;
exports.parseCliArgs = parseCliArgs;
exports.runMonitor = runMonitor;
exports.exitCodeOf = exitCodeOf;
const crypto = __importStar(require("node:crypto"));
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const codexBridge_js_1 = require("./codexBridge.js");
const atomicFile_js_1 = require("./tools/atomicFile.js");
const challenges_js_1 = require("./tools/challenges.js");
const signals_js_1 = require("./tools/signals.js");
const taskQueue_js_1 = require("./tools/taskQueue.js");
/**
 * Temporary Hub monitor (REQ-106 / BATCH-108, addendum 108C-C5).
 *
 *   node dist/hubMonitor.js --thread-id UUID --max-minutes N
 *        [--interval-seconds S] [--max-turns T] [--takeover-stale-lock]
 *
 * Local process started by hand (no service). Every S seconds (and right away) it
 * lists the emitted, unexpired `mobile_reply` signals (claude -> codex) of the
 * isolated queue and, ONE AT A TIME, hands each one to the Codex App Server bridge
 * (runBridge) — but only when a single-use challenge with the same task and nonce
 * is `answered`. A signal emitted directly through emit_signal, without the human
 * answering a challenge, is never delivered nor acknowledged (skipped_no_challenge).
 * Nothing is done when there is nothing to deliver: no model is invoked.
 *
 * Loop prevention:
 *   - the monitor NEVER emits a signal; it only reads, calls the bridge, and writes
 *     its own status/log;
 *   - an acknowledgement never creates a signal (ackSignal only rewrites the status);
 *   - the turn budget (--max-turns, at most 5) caps the Codex turns of one run; every
 *     bridge call that reached the app server counts, whatever the result;
 *   - hop/replyTo already allow at most one answer per signal and no answer to a reply;
 *   - outcomes that must not be retried (needs_inspection, codex_rejected, timeout,
 *     ack_failed, locked, duplicate, expired, invalid_signal) are remembered for the
 *     run; only busy_timeout is retried in a later cycle, within the budget.
 * Restart after a crash never duplicates a turn: the bridge's turn record and the
 * signal status decide it (needs_inspection / duplicate), and observation resumes.
 *
 * Single instance: `locks/monitor.lock` (exclusive creation, pid + token). Live pid
 * -> already_running; dead pid -> stale_lock WITHOUT removal, unless
 * --takeover-stale-lock (atomic replacement, logged). Manual stop: the file
 * `monitor.stop` in the queue root ends the run at the next cycle (never deleted;
 * if present at start the monitor does not start). State: `monitor/status.json`
 * (atomic rewrite each cycle) and `monitor/monitor.log` (JSONL: closed codes,
 * validated IDs and numbers only; no nonce, no free text).
 * Exit codes: 0 deadline/stopped, 1 already_running/stale_lock/error, 2 usage.
 */
exports.MONITOR_VERSION = '1.0.0';
exports.STATUS_SCHEMA = 'c2f-hub-monitor-status/1';
exports.MAX_MINUTES = 15;
exports.INTERVAL_TEST_ENV = 'C2F_HUB_MONITOR_INTERVAL_MS';
exports.MIN_TEST_INTERVAL_MS = 50;
exports.MAX_BRIDGE_TIMEOUT_SECONDS = 120;
exports.STOP_FILE = 'monitor.stop';
const THREAD_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TASK_ID_PATTERN = /^task-\d+-[a-z0-9]+$/;
const BATCH_PATTERN = /^BATCH-\d+$/;
/** Outcomes that mean the app server was opened (they consume the turn budget). */
exports.BUDGET_OUTCOMES = ['acked', 'busy_timeout', 'timeout', 'codex_rejected', 'ack_failed'];
/** Outcomes never retried within one run (busy_timeout is the only retryable one). */
exports.NO_RETRY_OUTCOMES = [
    'needs_inspection', 'codex_rejected', 'timeout', 'ack_failed', 'locked', 'duplicate', 'expired', 'invalid_signal'
];
class MonitorUsageError extends Error {
}
exports.MonitorUsageError = MonitorUsageError;
function usage(message) {
    throw new MonitorUsageError(message);
}
function intIn(value, min, max, label) {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
        usage(`invalid ${label} (integer from ${min} to ${max})`);
    }
    return value;
}
const USAGE = 'usage: --thread-id UUID --max-minutes N [--interval-seconds S] [--max-turns T] [--takeover-stale-lock]';
function parseCliArgs(argv) {
    const values = {};
    let takeover = false;
    const valued = new Set(['--thread-id', '--max-minutes', '--interval-seconds', '--max-turns']);
    for (let i = 0; i < argv.length; i += 1) {
        const flag = argv[i];
        if (flag === '--takeover-stale-lock') {
            if (takeover)
                usage(USAGE);
            takeover = true;
            continue;
        }
        const value = argv[i + 1];
        if (!valued.has(flag) || flag in values || value === undefined)
            usage(USAGE);
        values[flag] = value;
        i += 1;
    }
    if (values['--thread-id'] === undefined || values['--max-minutes'] === undefined)
        usage(USAGE);
    const num = (raw) => (raw !== undefined && /^\d{1,3}$/.test(raw) ? Number(raw) : NaN);
    const threadId = values['--thread-id'];
    if (!THREAD_ID_PATTERN.test(threadId))
        usage('invalid --thread-id (lowercase UUID with hyphens)');
    return {
        threadId,
        maxMinutes: intIn(num(values['--max-minutes']), 1, exports.MAX_MINUTES, '--max-minutes'),
        intervalSeconds: values['--interval-seconds'] === undefined ? 30 : intIn(num(values['--interval-seconds']), 5, 60, '--interval-seconds'),
        maxTurns: values['--max-turns'] === undefined ? 3 : intIn(num(values['--max-turns']), 1, 5, '--max-turns'),
        takeoverStaleLock: takeover
    };
}
function pidAlive(pid) {
    if (typeof pid !== 'number' || !Number.isInteger(pid) || pid <= 0)
        return false;
    if (pid === process.pid)
        return true;
    try {
        process.kill(pid, 0);
        return true;
    }
    catch (err) {
        return !!err && err.code === 'EPERM';
    }
}
function lockBody(token, now) {
    return JSON.stringify({ pid: process.pid, token, startedAt: new Date(now).toISOString() });
}
function acquireMonitorLock(queueDir, takeover, now) {
    const dir = path.join(queueDir, 'locks');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'monitor.lock');
    const token = crypto.randomBytes(16).toString('hex');
    if ((0, atomicFile_js_1.createLockFile)(file, lockBody(token, now)))
        return { kind: 'acquired', lock: { file, token }, tookOver: false };
    // A busy file is not an abandoned one: its owner may be alive.
    const read = () => {
        try {
            return fs.readFileSync(file, 'utf-8');
        }
        catch (err) {
            if ((0, atomicFile_js_1.isWindowsBusy)(err))
                throw err;
            return null;
        }
    };
    const seen = (0, atomicFile_js_1.retryWindowsBusy)(read);
    let pid;
    try {
        pid = JSON.parse(seen ?? '').pid;
    }
    catch {
        pid = undefined;
    }
    if (pidAlive(pid))
        return { kind: 'already_running' };
    if (!takeover)
        return { kind: 'stale_lock' };
    // Atomic replacement of the lock evaluated above, then verify we really own it (another takeover may have won).
    if (!(0, atomicFile_js_1.replaceFile)(file, lockBody(token, now), () => read() === seen))
        return { kind: 'already_running' };
    try {
        if (JSON.parse((0, atomicFile_js_1.retryWindowsBusy)(read) ?? '').token !== token)
            return { kind: 'already_running' };
    }
    catch {
        return { kind: 'already_running' };
    }
    return { kind: 'acquired', lock: { file, token }, tookOver: true };
}
function releaseMonitorLock(lock) {
    try {
        (0, atomicFile_js_1.retryWindowsBusy)(() => {
            if (JSON.parse(fs.readFileSync(lock.file, 'utf-8')).token === lock.token)
                fs.unlinkSync(lock.file);
        });
    }
    catch {
        // Gone or replaced: leave whatever is there untouched.
    }
}
// ---------------------------------------------------------------- state
function writeAtomic(file, content) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    (0, atomicFile_js_1.replaceFile)(file, content);
}
/** Keeps only closed codes, validated IDs and numbers. */
function sanitize(entry) {
    const safe = { at: entry.at, event: entry.event };
    if (entry.taskId !== undefined && TASK_ID_PATTERN.test(entry.taskId))
        safe.taskId = entry.taskId;
    if (entry.batchId !== undefined && BATCH_PATTERN.test(entry.batchId))
        safe.batchId = entry.batchId;
    if (entry.outcome !== undefined && /^[a-z_]+$/.test(entry.outcome))
        safe.outcome = entry.outcome;
    if (entry.reason !== undefined && /^[a-z_]+$/.test(entry.reason))
        safe.reason = entry.reason;
    if (Number.isInteger(entry.attempt))
        safe.attempt = entry.attempt;
    if (Number.isInteger(entry.budgetUsed))
        safe.budgetUsed = entry.budgetUsed;
    return safe;
}
// ---------------------------------------------------------------- run
async function runMonitor(options) {
    const { threadId, queueDir } = options;
    if (typeof threadId !== 'string' || !THREAD_ID_PATTERN.test(threadId))
        usage('invalid --thread-id (lowercase UUID with hyphens)');
    const maxMinutes = intIn(options.maxMinutes, 1, exports.MAX_MINUTES, '--max-minutes');
    const intervalSeconds = options.intervalSeconds === undefined ? 30 : intIn(options.intervalSeconds, 5, 60, '--interval-seconds');
    const maxTurns = options.maxTurns === undefined ? 3 : intIn(options.maxTurns, 1, 5, '--max-turns');
    if (typeof queueDir !== 'string' || !path.isAbsolute(queueDir))
        usage('queue directory must be absolute');
    const intervalMs = options.intervalMs !== undefined ? Math.max(exports.MIN_TEST_INTERVAL_MS, options.intervalMs) : intervalSeconds * 1000;
    const now = options.now ?? Date.now;
    const sleep = options.sleep ?? ((ms) => new Promise(resolve => setTimeout(resolve, ms)));
    const bridge = options.runBridge ?? codexBridge_js_1.runBridge;
    const root = path.resolve(queueDir);
    const statusFile = path.join(root, 'monitor', 'status.json');
    const logFile = path.join(root, 'monitor', 'monitor.log');
    const stopFile = path.join(root, exports.STOP_FILE);
    const state = {
        startedAt: new Date(now()).toISOString(),
        lastTickAt: null,
        ticks: 0,
        delivered: 0,
        skipped: 0,
        budgetUsed: 0,
        pending: { toCodex: 0, toClaude: 0, expiredToClaude: 0 }
    };
    const result = (outcome, reason) => ({
        outcome, ticks: state.ticks, delivered: state.delivered, skipped: state.skipped,
        budgetUsed: state.budgetUsed, maxTurns, pending: { ...state.pending }, ...(reason ? { reason } : {})
    });
    const log = (entry) => {
        const safe = sanitize({ at: new Date(now()).toISOString(), ...entry });
        try {
            fs.mkdirSync(path.dirname(logFile), { recursive: true });
            fs.appendFileSync(logFile, `${JSON.stringify(safe)}\n`, 'utf-8');
        }
        catch {
            // logging never breaks the run
        }
        options.onLog?.(safe);
    };
    const writeStatus = (exitReason) => {
        writeAtomic(statusFile, JSON.stringify({
            schema: exports.STATUS_SCHEMA,
            version: exports.MONITOR_VERSION,
            pid: process.pid,
            threadId,
            startedAt: state.startedAt,
            lastTickAt: state.lastTickAt,
            ticks: state.ticks,
            delivered: state.delivered,
            skipped: state.skipped,
            budgetUsed: state.budgetUsed,
            maxTurns,
            pending: state.pending,
            ...(exitReason ? { exitReason } : {})
        }, null, 2));
    };
    // Before taking the lock: a stop file present at start prevents the run.
    if (fs.existsSync(stopFile)) {
        log({ event: 'stop_present_at_start', outcome: 'stopped' });
        return result('stopped', 'stop_present_at_start');
    }
    const attempt = acquireMonitorLock(root, options.takeoverStaleLock === true, now());
    if (attempt.kind !== 'acquired') {
        log({ event: 'exit', outcome: attempt.kind });
        return result(attempt.kind);
    }
    const deadline = now() + maxMinutes * 60000;
    const skippedLogged = new Set();
    const noRetry = new Set();
    let budgetLogged = false;
    let exit = 'deadline';
    const cycle = async () => {
        state.ticks += 1;
        state.lastTickAt = new Date(now()).toISOString();
        const toCodex = (await (0, signals_js_1.listSignals)(root, { target: 'codex', code: 'mobile_reply', status: 'emitted' })).signals;
        const toClaude = (await (0, signals_js_1.listSignals)(root, { target: 'claude', code: 'task_notice' })).signals;
        state.pending = {
            toCodex: toCodex.length,
            toClaude: toClaude.filter(s => s.status === 'emitted').length,
            expiredToClaude: toClaude.filter(s => s.status === 'expired' && s.ackedAt === undefined).length
        };
        for (const signal of toCodex)
            await handle(signal);
    };
    const handle = async (signal) => {
        const key = `${signal.taskKey}/${signal.nonce}`;
        if (noRetry.has(key))
            return;
        const ids = { taskId: signal.taskId, batchId: signal.batchId };
        let challengeOk = false;
        try {
            const challenge = await (0, challenges_js_1.findChallengeByNonce)(root, signal.taskId, signal.nonce);
            challengeOk = !!challenge && challenge.status === 'answered' && challenge.taskId === signal.taskId
                && challenge.taskKey === signal.taskKey && challenge.nonce === signal.nonce;
        }
        catch {
            challengeOk = false;
        }
        if (!challengeOk) {
            if (!skippedLogged.has(key)) {
                skippedLogged.add(key);
                state.skipped += 1;
                log({ event: 'skipped_no_challenge', ...ids });
            }
            return;
        }
        if (state.budgetUsed >= maxTurns) {
            if (!budgetLogged) {
                budgetLogged = true;
                log({ event: 'budget_exhausted', ...ids, budgetUsed: state.budgetUsed });
            }
            return;
        }
        const remainingSeconds = Math.floor((deadline - now()) / 1000);
        const timeoutSeconds = Math.min(exports.MAX_BRIDGE_TIMEOUT_SECONDS, remainingSeconds);
        if (timeoutSeconds < 1)
            return;
        let outcome;
        try {
            outcome = await bridge({ taskId: signal.taskId, nonce: signal.nonce, threadId, timeoutSeconds, queueDir: root, ...(options.codex ? { codex: options.codex } : {}) });
        }
        catch {
            noRetry.add(key);
            log({ event: 'cycle_error', ...ids, reason: 'bridge_error' });
            return;
        }
        if (exports.BUDGET_OUTCOMES.includes(outcome.outcome))
            state.budgetUsed += 1;
        if (outcome.outcome === 'acked')
            state.delivered += 1;
        if (exports.NO_RETRY_OUTCOMES.includes(outcome.outcome))
            noRetry.add(key);
        log({ event: 'bridge_result', ...ids, outcome: outcome.outcome, reason: outcome.reason, attempt: outcome.attempt, budgetUsed: state.budgetUsed });
    };
    try {
        log({ event: attempt.tookOver ? 'stale_lock_taken_over' : 'started', budgetUsed: 0 });
        for (;;) {
            if (fs.existsSync(stopFile)) {
                exit = 'stopped';
                break;
            }
            try {
                await cycle();
            }
            catch {
                log({ event: 'cycle_error', reason: 'list_failed' });
            }
            writeStatus();
            const remaining = deadline - now();
            if (remaining <= 0) {
                exit = 'deadline';
                break;
            }
            await sleep(Math.min(intervalMs, remaining));
            if (now() >= deadline) {
                exit = 'deadline';
                break;
            }
        }
        writeStatus(exit);
        log({ event: 'exit', outcome: exit, budgetUsed: state.budgetUsed });
        return result(exit);
    }
    finally {
        releaseMonitorLock(attempt.lock);
    }
}
function exitCodeOf(outcome) {
    return outcome === 'deadline' || outcome === 'stopped' ? 0 : 1;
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
        const codex = (0, codexBridge_js_1.resolveBridgeCommand)();
        const rawInterval = process.env[exports.INTERVAL_TEST_ENV];
        const intervalMs = typeof rawInterval === 'string' && /^\d{1,7}$/.test(rawInterval) ? Number(rawInterval) : undefined;
        const result = await runMonitor({ ...cli, queueDir, codex, ...(intervalMs !== undefined ? { intervalMs } : {}) });
        process.stdout.write(`${JSON.stringify(result)}\n`);
        process.exitCode = exitCodeOf(result.outcome);
    }
    catch (err) {
        if (err instanceof MonitorUsageError || err instanceof codexBridge_js_1.BridgeUsageError) {
            process.stderr.write(`hubMonitor: ${err.message}\n`);
            process.exitCode = 2;
        }
        else {
            process.stderr.write('hubMonitor: internal error\n');
            process.exitCode = 1;
        }
    }
}
if (require.main === module) {
    void main();
}
