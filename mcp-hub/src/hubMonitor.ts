import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  BridgeUsageError, resolveBridgeCommand, runBridge as realRunBridge,
  type BridgeOptions, type BridgeOutcome, type BridgeResult
} from './codexBridge.js';
import type { CodexCommand } from './signalListener.js';
import { findChallengeByNonce } from './tools/challenges.js';
import { listSignals, type Signal } from './tools/signals.js';
import { QUEUE_DIR_ENV, requireQueueDir } from './tools/taskQueue.js';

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

export const MONITOR_VERSION = '1.0.0';
export const STATUS_SCHEMA = 'c2f-hub-monitor-status/1';
export const MAX_MINUTES = 15;
export const INTERVAL_TEST_ENV = 'C2F_HUB_MONITOR_INTERVAL_MS';
export const MIN_TEST_INTERVAL_MS = 50;
export const MAX_BRIDGE_TIMEOUT_SECONDS = 120;
export const STOP_FILE = 'monitor.stop';

const THREAD_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TASK_ID_PATTERN = /^task-\d+-[a-z0-9]+$/;
const BATCH_PATTERN = /^BATCH-\d+$/;

/** Outcomes that mean the app server was opened (they consume the turn budget). */
export const BUDGET_OUTCOMES: readonly BridgeOutcome[] = ['acked', 'busy_timeout', 'timeout', 'codex_rejected', 'ack_failed'];
/** Outcomes never retried within one run (busy_timeout is the only retryable one). */
export const NO_RETRY_OUTCOMES: readonly BridgeOutcome[] = [
  'needs_inspection', 'codex_rejected', 'timeout', 'ack_failed', 'locked', 'duplicate', 'expired', 'invalid_signal'
];

export type MonitorExit = 'deadline' | 'stopped' | 'already_running' | 'stale_lock' | 'error';
export type MonitorEvent =
  | 'started' | 'stale_lock_taken_over' | 'stop_present_at_start' | 'skipped_no_challenge' | 'budget_exhausted'
  | 'bridge_result' | 'cycle_error' | 'exit';

export interface MonitorLogEntry {
  at: string;
  event: MonitorEvent;
  taskId?: string;
  batchId?: string;
  outcome?: BridgeOutcome | MonitorExit;
  reason?: string;
  attempt?: number;
  budgetUsed?: number;
}

export interface MonitorOptions {
  threadId: string;
  maxMinutes: number;
  intervalSeconds?: number;
  maxTurns?: number;
  takeoverStaleLock?: boolean;
  queueDir: string;
  /** Injected bridge (tests). */
  runBridge?: (options: BridgeOptions) => Promise<BridgeResult>;
  codex?: CodexCommand;
  /** Interval override in ms (tests); floor 50 ms. */
  intervalMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  onLog?: (entry: MonitorLogEntry) => void;
}

export interface MonitorPending {
  toCodex: number;
  toClaude: number;
  expiredToClaude: number;
}

export interface MonitorResult {
  outcome: MonitorExit;
  ticks: number;
  delivered: number;
  skipped: number;
  budgetUsed: number;
  maxTurns: number;
  pending: MonitorPending;
  reason?: string;
}

export class MonitorUsageError extends Error {}

function usage(message: string): never {
  throw new MonitorUsageError(message);
}

function intIn(value: unknown, min: number, max: number, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    usage(`invalid ${label} (integer from ${min} to ${max})`);
  }
  return value;
}

const USAGE = 'usage: --thread-id UUID --max-minutes N [--interval-seconds S] [--max-turns T] [--takeover-stale-lock]';

export function parseCliArgs(argv: string[]): Omit<MonitorOptions, 'queueDir'> {
  const values: Record<string, string> = {};
  let takeover = false;
  const valued = new Set(['--thread-id', '--max-minutes', '--interval-seconds', '--max-turns']);
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === '--takeover-stale-lock') {
      if (takeover) usage(USAGE);
      takeover = true;
      continue;
    }
    const value = argv[i + 1];
    if (!valued.has(flag) || flag in values || value === undefined) usage(USAGE);
    values[flag] = value;
    i += 1;
  }
  if (values['--thread-id'] === undefined || values['--max-minutes'] === undefined) usage(USAGE);
  const num = (raw: string | undefined) => (raw !== undefined && /^\d{1,3}$/.test(raw) ? Number(raw) : NaN);
  const threadId = values['--thread-id'];
  if (!THREAD_ID_PATTERN.test(threadId)) usage('invalid --thread-id (lowercase UUID with hyphens)');
  return {
    threadId,
    maxMinutes: intIn(num(values['--max-minutes']), 1, MAX_MINUTES, '--max-minutes'),
    intervalSeconds: values['--interval-seconds'] === undefined ? 30 : intIn(num(values['--interval-seconds']), 5, 60, '--interval-seconds'),
    maxTurns: values['--max-turns'] === undefined ? 3 : intIn(num(values['--max-turns']), 1, 5, '--max-turns'),
    takeoverStaleLock: takeover
  };
}

// ---------------------------------------------------------------- lock

interface MonitorLock {
  file: string;
  token: string;
}

function pidAlive(pid: unknown): boolean {
  if (typeof pid !== 'number' || !Number.isInteger(pid) || pid <= 0) return false;
  if (pid === process.pid) return true;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err: any) {
    return !!err && err.code === 'EPERM';
  }
}

function lockBody(token: string, now: number): string {
  return JSON.stringify({ pid: process.pid, token, startedAt: new Date(now).toISOString() });
}

type LockAttempt = { kind: 'acquired'; lock: MonitorLock; tookOver: boolean } | { kind: 'already_running' } | { kind: 'stale_lock' };

function acquireMonitorLock(queueDir: string, takeover: boolean, now: number): LockAttempt {
  const dir = path.join(queueDir, 'locks');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'monitor.lock');
  const token = crypto.randomBytes(16).toString('hex');
  try {
    fs.writeFileSync(file, lockBody(token, now), { encoding: 'utf-8', flag: 'wx' });
    return { kind: 'acquired', lock: { file, token }, tookOver: false };
  } catch (err: any) {
    if (!err || (err.code !== 'EEXIST' && !(process.platform === 'win32' && (err.code === 'EPERM' || err.code === 'EACCES')))) throw err;
  }
  let pid: unknown;
  try {
    pid = JSON.parse(fs.readFileSync(file, 'utf-8')).pid;
  } catch {
    pid = undefined;
  }
  if (pidAlive(pid)) return { kind: 'already_running' };
  if (!takeover) return { kind: 'stale_lock' };
  // Atomic replacement, then verify we really own it (another takeover may have won).
  const temp = `${file}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(temp, lockBody(token, now), { encoding: 'utf-8', flag: 'wx' });
  fs.renameSync(temp, file);
  try {
    if (JSON.parse(fs.readFileSync(file, 'utf-8')).token !== token) return { kind: 'already_running' };
  } catch {
    return { kind: 'already_running' };
  }
  return { kind: 'acquired', lock: { file, token }, tookOver: true };
}

function releaseMonitorLock(lock: MonitorLock): void {
  try {
    if (JSON.parse(fs.readFileSync(lock.file, 'utf-8')).token === lock.token) fs.unlinkSync(lock.file);
  } catch {
    // Gone or replaced: leave whatever is there untouched.
  }
}

// ---------------------------------------------------------------- state

function writeAtomic(file: string, content: string): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(temp, content, { encoding: 'utf-8', flag: 'wx' });
  fs.renameSync(temp, file);
}

/** Keeps only closed codes, validated IDs and numbers. */
function sanitize(entry: MonitorLogEntry): MonitorLogEntry {
  const safe: MonitorLogEntry = { at: entry.at, event: entry.event };
  if (entry.taskId !== undefined && TASK_ID_PATTERN.test(entry.taskId)) safe.taskId = entry.taskId;
  if (entry.batchId !== undefined && BATCH_PATTERN.test(entry.batchId)) safe.batchId = entry.batchId;
  if (entry.outcome !== undefined && /^[a-z_]+$/.test(entry.outcome)) safe.outcome = entry.outcome;
  if (entry.reason !== undefined && /^[a-z_]+$/.test(entry.reason)) safe.reason = entry.reason;
  if (Number.isInteger(entry.attempt)) safe.attempt = entry.attempt;
  if (Number.isInteger(entry.budgetUsed)) safe.budgetUsed = entry.budgetUsed;
  return safe;
}

// ---------------------------------------------------------------- run

export async function runMonitor(options: MonitorOptions): Promise<MonitorResult> {
  const { threadId, queueDir } = options;
  if (typeof threadId !== 'string' || !THREAD_ID_PATTERN.test(threadId)) usage('invalid --thread-id (lowercase UUID with hyphens)');
  const maxMinutes = intIn(options.maxMinutes, 1, MAX_MINUTES, '--max-minutes');
  const intervalSeconds = options.intervalSeconds === undefined ? 30 : intIn(options.intervalSeconds, 5, 60, '--interval-seconds');
  const maxTurns = options.maxTurns === undefined ? 3 : intIn(options.maxTurns, 1, 5, '--max-turns');
  if (typeof queueDir !== 'string' || !path.isAbsolute(queueDir)) usage('queue directory must be absolute');
  const intervalMs = options.intervalMs !== undefined ? Math.max(MIN_TEST_INTERVAL_MS, options.intervalMs) : intervalSeconds * 1000;
  const now = options.now ?? Date.now;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)));
  const bridge = options.runBridge ?? realRunBridge;
  const root = path.resolve(queueDir);
  const statusFile = path.join(root, 'monitor', 'status.json');
  const logFile = path.join(root, 'monitor', 'monitor.log');
  const stopFile = path.join(root, STOP_FILE);

  const state = {
    startedAt: new Date(now()).toISOString(),
    lastTickAt: null as string | null,
    ticks: 0,
    delivered: 0,
    skipped: 0,
    budgetUsed: 0,
    pending: { toCodex: 0, toClaude: 0, expiredToClaude: 0 } as MonitorPending
  };
  const result = (outcome: MonitorExit, reason?: string): MonitorResult => ({
    outcome, ticks: state.ticks, delivered: state.delivered, skipped: state.skipped,
    budgetUsed: state.budgetUsed, maxTurns, pending: { ...state.pending }, ...(reason ? { reason } : {})
  });
  const log = (entry: Omit<MonitorLogEntry, 'at'>): void => {
    const safe = sanitize({ at: new Date(now()).toISOString(), ...entry });
    try {
      fs.mkdirSync(path.dirname(logFile), { recursive: true });
      fs.appendFileSync(logFile, `${JSON.stringify(safe)}\n`, 'utf-8');
    } catch {
      // logging never breaks the run
    }
    options.onLog?.(safe);
  };
  const writeStatus = (exitReason?: MonitorExit): void => {
    writeAtomic(statusFile, JSON.stringify({
      schema: STATUS_SCHEMA,
      version: MONITOR_VERSION,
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
  const skippedLogged = new Set<string>();
  const noRetry = new Set<string>();
  let budgetLogged = false;
  let exit: MonitorExit = 'deadline';

  const cycle = async (): Promise<void> => {
    state.ticks += 1;
    state.lastTickAt = new Date(now()).toISOString();
    const toCodex = (await listSignals(root, { target: 'codex', code: 'mobile_reply', status: 'emitted' })).signals;
    const toClaude = (await listSignals(root, { target: 'claude', code: 'task_notice' })).signals;
    state.pending = {
      toCodex: toCodex.length,
      toClaude: toClaude.filter(s => s.status === 'emitted').length,
      expiredToClaude: toClaude.filter(s => s.status === 'expired' && s.ackedAt === undefined).length
    };
    for (const signal of toCodex) await handle(signal);
  };

  const handle = async (signal: Signal): Promise<void> => {
    const key = `${signal.taskKey}/${signal.nonce}`;
    if (noRetry.has(key)) return;
    const ids = { taskId: signal.taskId, batchId: signal.batchId };
    let challengeOk = false;
    try {
      const challenge = await findChallengeByNonce(root, signal.taskId, signal.nonce);
      challengeOk = !!challenge && challenge.status === 'answered' && challenge.taskId === signal.taskId
        && challenge.taskKey === signal.taskKey && challenge.nonce === signal.nonce;
    } catch {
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
    const timeoutSeconds = Math.min(MAX_BRIDGE_TIMEOUT_SECONDS, remainingSeconds);
    if (timeoutSeconds < 1) return;
    let outcome: BridgeResult;
    try {
      outcome = await bridge({ taskId: signal.taskId, nonce: signal.nonce, threadId, timeoutSeconds, queueDir: root, ...(options.codex ? { codex: options.codex } : {}) });
    } catch {
      noRetry.add(key);
      log({ event: 'cycle_error', ...ids, reason: 'bridge_error' });
      return;
    }
    if (BUDGET_OUTCOMES.includes(outcome.outcome)) state.budgetUsed += 1;
    if (outcome.outcome === 'acked') state.delivered += 1;
    if (NO_RETRY_OUTCOMES.includes(outcome.outcome)) noRetry.add(key);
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
      } catch {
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
  } finally {
    releaseMonitorLock(attempt.lock);
  }
}

export function exitCodeOf(outcome: MonitorExit): number {
  return outcome === 'deadline' || outcome === 'stopped' ? 0 : 1;
}

async function main(): Promise<void> {
  try {
    const cli = parseCliArgs(process.argv.slice(2));
    let queueDir: string;
    try {
      queueDir = requireQueueDir();
    } catch {
      usage(`${QUEUE_DIR_ENV} must be set to an absolute isolated queue directory`);
    }
    const codex = resolveBridgeCommand();
    const rawInterval = process.env[INTERVAL_TEST_ENV];
    const intervalMs = typeof rawInterval === 'string' && /^\d{1,7}$/.test(rawInterval) ? Number(rawInterval) : undefined;
    const result = await runMonitor({ ...cli, queueDir, codex, ...(intervalMs !== undefined ? { intervalMs } : {}) });
    process.stdout.write(`${JSON.stringify(result)}\n`);
    process.exitCode = exitCodeOf(result.outcome);
  } catch (err) {
    if (err instanceof MonitorUsageError || err instanceof BridgeUsageError) {
      process.stderr.write(`hubMonitor: ${err.message}\n`);
      process.exitCode = 2;
    } else {
      process.stderr.write('hubMonitor: internal error\n');
      process.exitCode = 1;
    }
  }
}

if (require.main === module) {
  void main();
}
