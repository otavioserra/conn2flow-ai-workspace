import { type BridgeOptions, type BridgeOutcome, type BridgeResult } from './codexBridge.js';
import type { CodexCommand } from './signalListener.js';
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
export declare const MONITOR_VERSION = "1.0.0";
export declare const STATUS_SCHEMA = "c2f-hub-monitor-status/1";
export declare const MAX_MINUTES = 15;
export declare const INTERVAL_TEST_ENV = "C2F_HUB_MONITOR_INTERVAL_MS";
export declare const MIN_TEST_INTERVAL_MS = 50;
export declare const MAX_BRIDGE_TIMEOUT_SECONDS = 120;
export declare const STOP_FILE = "monitor.stop";
/** Outcomes that mean the app server was opened (they consume the turn budget). */
export declare const BUDGET_OUTCOMES: readonly BridgeOutcome[];
/** Outcomes never retried within one run (busy_timeout is the only retryable one). */
export declare const NO_RETRY_OUTCOMES: readonly BridgeOutcome[];
export type MonitorExit = 'deadline' | 'stopped' | 'already_running' | 'stale_lock' | 'error';
export type MonitorEvent = 'started' | 'stale_lock_taken_over' | 'stop_present_at_start' | 'skipped_no_challenge' | 'budget_exhausted' | 'bridge_result' | 'cycle_error' | 'exit';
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
export declare class MonitorUsageError extends Error {
}
export declare function parseCliArgs(argv: string[]): Omit<MonitorOptions, 'queueDir'>;
export declare function runMonitor(options: MonitorOptions): Promise<MonitorResult>;
export declare function exitCodeOf(outcome: MonitorExit): number;
