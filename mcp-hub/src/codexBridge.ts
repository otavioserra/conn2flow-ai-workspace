import { spawn, type ChildProcess } from 'node:child_process';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  buildPrompt, classifySignal, expectedAck, resolveCodexCommand, MAX_TIMEOUT_SECONDS,
  type CodexCommand, type ListenerSignal, type SignalApi
} from './signalListener.js';
import { createFile, createLockFile, replaceFile, retryWindowsBusy } from './tools/atomicFile.js';
import { ackSignal, readSignal } from './tools/signals.js';
import { QUEUE_DIR_ENV, requireQueueDir } from './tools/taskQueue.js';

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

export const BRIDGE_VERSION = '1.0.0';
export const TURN_RECORD_SCHEMA = 'c2f-hub-bridge-turn/1';
export const APP_SERVER_ARGS = ['app-server'] as const;
export const CODEX_BIN_ENV = 'C2F_HUB_CODEX_BIN';
/** userMessage = echo of our own input; at most one per turn (see inspectTurn). */
export const ALLOWED_ITEM_TYPES: readonly string[] = ['userMessage', 'reasoning', 'agentMessage'];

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

export type BridgeOutcome =
  | 'acked' | 'duplicate' | 'expired' | 'invalid_signal' | 'locked' | 'needs_inspection'
  | 'busy_timeout' | 'timeout' | 'codex_rejected' | 'ack_failed';

/** Closed reason codes. */
export type BridgeReason =
  | 'signal_absent' | 'record_started' | 'record_failed_after_turn_start' | 'record_unreadable'
  | 'spawn_error' | 'handshake_failed' | 'resume_failed' | 'server_exited' | 'protocol_error' | 'output_too_large'
  | 'server_request' | 'busy_timeout' | 'timeout' | 'turn_start_failed' | 'turn_merged'
  | 'turn_failed' | 'turn_interrupted' | 'forbidden_item' | 'foreign_input' | 'unexpected_message';

export interface TurnRecordFailure {
  attempt: number;
  reason: BridgeReason;
  turnStartSent: boolean;
  finishedAt: string;
}

export interface TurnRecord {
  schema: typeof TURN_RECORD_SCHEMA;
  taskId: string;
  taskKey: string;
  threadId: string;
  state: 'started' | 'completed' | 'failed';
  turnStartSent: boolean;
  attempt: number;
  pid: number;
  startedAt: string;
  turnId?: string;
  finishedAt?: string;
  durationMs?: number;
  reason?: BridgeReason;
  history?: TurnRecordFailure[];
}

export type TurnRecordDecision =
  | { kind: 'proceed'; previous: TurnRecord | null }
  | { kind: 'stop'; outcome: 'duplicate' | 'needs_inspection'; reason?: BridgeReason };

export interface BridgeOptions {
  taskId: string;
  nonce: string;
  threadId: string;
  timeoutSeconds: number;
  queueDir: string;
  signals?: SignalApi;
  /** App server command; `app-server` is appended to prefixArgs. */
  codex?: CodexCommand;
}

export interface BridgeResult {
  outcome: BridgeOutcome;
  taskId: string;
  threadId: string;
  batchId?: string;
  reason?: BridgeReason;
  attempt?: number;
  latencyMs: number;
  deliveryMs?: number;
  resumeMs?: number;
  turnMs?: number;
}

export class BridgeUsageError extends Error {}

function usage(message: string): never {
  throw new BridgeUsageError(message);
}

function validateInputs(taskId: unknown, nonce: unknown, threadId: unknown): void {
  if (typeof taskId !== 'string' || !TASK_ID_PATTERN.test(taskId)) usage('invalid --task-id');
  if (typeof nonce !== 'string' || !NONCE_PATTERN.test(nonce)) usage('invalid --nonce (32 lowercase hex characters)');
  if (typeof threadId !== 'string' || !THREAD_ID_PATTERN.test(threadId)) usage('invalid --thread-id (lowercase UUID with hyphens)');
}

function validateTimeout(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > MAX_TIMEOUT_SECONDS) {
    usage(`invalid --timeout-seconds (integer from 1 to ${MAX_TIMEOUT_SECONDS})`);
  }
  return value;
}

const USAGE = 'usage: --task-id ID --nonce HEX --thread-id UUID --timeout-seconds N';

export function parseCliArgs(argv: string[]): { taskId: string; nonce: string; threadId: string; timeoutSeconds: number } {
  const flags: Record<string, string> = {};
  const allowed = new Set(['--task-id', '--nonce', '--thread-id', '--timeout-seconds']);
  for (let i = 0; i < argv.length; i += 2) {
    const flag = argv[i];
    const value = argv[i + 1];
    if (!allowed.has(flag) || flag in flags || value === undefined) usage(USAGE);
    flags[flag] = value;
  }
  if (Object.keys(flags).length !== allowed.size) usage(USAGE);
  validateInputs(flags['--task-id'], flags['--nonce'], flags['--thread-id']);
  const raw = flags['--timeout-seconds'];
  const timeoutSeconds = validateTimeout(/^\d{1,3}$/.test(raw) ? Number(raw) : NaN);
  return { taskId: flags['--task-id'], nonce: flags['--nonce'], threadId: flags['--thread-id'], timeoutSeconds };
}

/** C2F_HUB_CODEX_BIN (absolute path to an existing executable file) or the receiver's resolver. */
export function resolveBridgeCommand(env: NodeJS.ProcessEnv = process.env): CodexCommand {
  const bin = env[CODEX_BIN_ENV];
  if (bin === undefined || bin === '') return resolveCodexCommand(env);
  let ok = false;
  try {
    ok = path.isAbsolute(bin) && fs.statSync(bin).isFile();
    if (ok && process.platform !== 'win32') fs.accessSync(bin, fs.constants.X_OK);
  } catch {
    ok = false;
  }
  if (!ok) usage(`${CODEX_BIN_ENV} must be an absolute path to an existing executable`);
  return { command: bin, prefixArgs: [] };
}

// ---------------------------------------------------------------- turn record

function assertInside(base: string, target: string): string {
  const relative = path.relative(base, target);
  if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Turn record path escapes the queue');
  }
  return target;
}

export function turnRecordPath(queueDir: string, taskKey: string, nonce: string): string {
  const turnsDir = path.join(path.resolve(queueDir), 'turns');
  const dir = assertInside(turnsDir, path.join(turnsDir, taskKey));
  return assertInside(dir, path.join(dir, `${nonce}.json`));
}

/** Atomic exclusive creation (temp + hard link); false when the record already exists. Never overwrites. */
export function createTurnRecordExclusive(file: string, record: TurnRecord): boolean {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return createFile(file, JSON.stringify(record, null, 2));
}

function replaceTurnRecord(file: string, record: TurnRecord): void {
  replaceFile(file, JSON.stringify(record, null, 2));
}

/** null = absent; 'unreadable' = exists but cannot be trusted. */
export function readTurnRecord(file: string, taskId: string, taskKey: string): TurnRecord | null | 'unreadable' {
  let raw: string;
  try {
    raw = fs.readFileSync(file, 'utf-8');
  } catch (err: any) {
    return err && err.code === 'ENOENT' ? null : 'unreadable';
  }
  try {
    const r = JSON.parse(raw) as TurnRecord;
    const ok = !!r && typeof r === 'object' && r.schema === TURN_RECORD_SCHEMA && r.taskId === taskId && r.taskKey === taskKey
      && ['started', 'completed', 'failed'].includes(r.state) && typeof r.turnStartSent === 'boolean'
      && Number.isInteger(r.attempt) && r.attempt >= 1;
    return ok ? r : 'unreadable';
  } catch {
    return 'unreadable';
  }
}

/** The state table documented at the top of this file. */
export function decideTurnRecord(record: TurnRecord | null | 'unreadable'): TurnRecordDecision {
  if (record === null) return { kind: 'proceed', previous: null };
  if (record === 'unreadable') return { kind: 'stop', outcome: 'needs_inspection', reason: 'record_unreadable' };
  if (record.state === 'completed') return { kind: 'stop', outcome: 'duplicate' };
  if (record.state === 'started') return { kind: 'stop', outcome: 'needs_inspection', reason: 'record_started' };
  if (record.turnStartSent) return { kind: 'stop', outcome: 'needs_inspection', reason: 'record_failed_after_turn_start' };
  return { kind: 'proceed', previous: record };
}

/** True when a process with this pid exists (another live bridge run). PID reuse only delays, never re-runs. */
function pidAlive(pid: unknown): boolean {
  if (typeof pid !== 'number' || !Number.isInteger(pid) || pid <= 0 || pid === process.pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err: any) {
    return !!err && err.code === 'EPERM';
  }
}

// ---------------------------------------------------------------- lock

interface BridgeLock {
  file: string;
  token: string;
}

/** Exclusive per task/nonce; an existing lock (foreign or orphaned) is never removed. */
function acquireLock(queueDir: string, taskId: string, nonce: string): BridgeLock | null {
  const dir = path.join(queueDir, 'locks');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `bridge__${taskId}__${nonce}.lock`);
  const token = crypto.randomBytes(16).toString('hex');
  return createLockFile(file, `${process.pid} ${token}\n`) ? { file, token } : null;
}

function releaseLock(lock: BridgeLock): void {
  try {
    retryWindowsBusy(() => {
      if (fs.readFileSync(lock.file, 'utf-8').includes(lock.token)) fs.unlinkSync(lock.file);
    });
  } catch {
    // Lock already gone or replaced: leave whatever is there untouched.
  }
}

// ---------------------------------------------------------------- app server client

type RequestResult = { kind: 'response'; result?: unknown; error?: unknown } | { kind: 'timeout' } | { kind: 'failed' };

const isObject = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);

class AppServerClient {
  failure: BridgeReason | null = null;
  exited = false;
  serverRequests = 0;
  private readonly child: ChildProcess;
  private buffer = '';
  private bytes = 0;
  private nextId = 0;
  private closing = false;
  private readonly responses = new Map<number, { result?: unknown; error?: unknown }>();
  private readonly waiters = new Set<() => void>();

  constructor(codex: CodexCommand, private readonly onNotification: (method: string, params: any) => void) {
    const env = { ...process.env };
    delete env[QUEUE_DIR_ENV];
    this.child = spawn(codex.command, [...codex.prefixArgs, ...APP_SERVER_ARGS], {
      shell: false,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore'],
      env
    });
    this.child.on('error', () => {
      if (!this.failure) this.failure = 'spawn_error';
      this.exited = true;
      this.wake();
    });
    this.child.on('exit', () => {
      this.exited = true;
      if (!this.closing && !this.failure) this.failure = 'server_exited';
      this.wake();
    });
    this.child.stdin!.on('error', () => undefined);
    this.child.stdout!.setEncoding('utf-8');
    this.child.stdout!.on('data', (chunk: string) => this.onData(chunk));
  }

  private fail(reason: BridgeReason): void {
    if (!this.failure) this.failure = reason;
    try {
      this.child.kill();
    } catch {
      // already gone
    }
    this.wake();
  }

  private onData(chunk: string): void {
    if (this.failure) return;
    this.bytes += Buffer.byteLength(chunk, 'utf-8');
    if (this.bytes > MAX_OUTPUT_BYTES) return this.fail('output_too_large');
    this.buffer += chunk;
    let index: number;
    while ((index = this.buffer.indexOf('\n')) >= 0) {
      const line = this.buffer.slice(0, index).trim();
      this.buffer = this.buffer.slice(index + 1);
      if (line !== '') this.onLine(line);
      if (this.failure) return;
    }
    if (Buffer.byteLength(this.buffer, 'utf-8') > MAX_LINE_BYTES) this.fail('output_too_large');
  }

  private onLine(line: string): void {
    let msg: unknown;
    try {
      msg = JSON.parse(line);
    } catch {
      return this.fail('protocol_error');
    }
    if (!isObject(msg)) return this.fail('protocol_error');
    const hasMethod = typeof msg.method === 'string';
    const hasId = typeof msg.id === 'number' || typeof msg.id === 'string';
    if (hasMethod && hasId) {
      // Server -> client request (e.g. approval): always declined; the delivery is rejected.
      this.serverRequests += 1;
      this.write({ id: msg.id, result: { decision: 'decline' } });
    } else if (hasMethod) {
      this.onNotification(msg.method, msg.params);
    } else if (typeof msg.id === 'number' && ('result' in msg || 'error' in msg)) {
      this.responses.set(msg.id, { result: msg.result, error: msg.error });
    } else {
      return this.fail('protocol_error');
    }
    this.wake();
  }

  private wake(): void {
    for (const waiter of [...this.waiters]) waiter();
  }

  private write(message: Record<string, unknown>): void {
    if (this.exited) return;
    try {
      this.child.stdin!.write(`${JSON.stringify(message)}\n`);
    } catch {
      // stdin closed; the exit handler reports it
    }
  }

  /** Resolves true as soon as `predicate` holds, false at `until` (epoch ms) if it still does not. */
  waitFor(predicate: () => boolean, until: number): Promise<boolean> {
    if (predicate()) return Promise.resolve(true);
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

  notify(method: string, params: Record<string, unknown>): void {
    this.write({ method, params });
  }

  /** Writes the request synchronously and returns a promise for its response. */
  request(method: string, params: Record<string, unknown>, until: number): Promise<RequestResult> {
    const id = this.nextId;
    this.nextId += 1;
    this.write({ method, id, params });
    return this.waitFor(() => this.responses.has(id) || this.failure !== null || this.exited, until).then(ok => {
      const response = this.responses.get(id);
      if (response) return { kind: 'response', ...response };
      return ok ? { kind: 'failed' } : { kind: 'timeout' };
    });
  }

  /** Always terminates the child: closes stdin, short grace, then kill (and a harder kill if needed). */
  async close(): Promise<void> {
    this.closing = true;
    try {
      this.child.stdin!.end();
    } catch {
      // ignore
    }
    if (!this.exited) await this.waitFor(() => this.exited, Date.now() + EXIT_GRACE_MS);
    if (!this.exited) {
      try {
        this.child.kill();
      } catch {
        // ignore
      }
      await this.waitFor(() => this.exited, Date.now() + KILL_WAIT_MS);
    }
    if (!this.exited) {
      try {
        this.child.kill('SIGKILL');
      } catch {
        // ignore
      }
    }
  }
}

// ---------------------------------------------------------------- delivery

interface TurnEvent {
  method: string;
  params: any;
}

interface TurnView {
  completedStatus?: string;
  forbidden: boolean;
  /** More than one userMessage in the turn: input merged from another client. */
  foreignInput: boolean;
  messages: string[];
}

/**
 * Only items of `turnId` count; items of other turns are ignored; an item without turnId is forbidden.
 * The echo of our own input arrives as ONE userMessage item (started + completed); it is accepted by
 * count only (item.content is not compared). A second userMessage in the same turn is foreign input.
 */
export function inspectTurn(events: TurnEvent[], turnId: string): TurnView {
  const view: TurnView = { forbidden: false, foreignInput: false, messages: [] };
  const userCounts: Record<string, number> = { 'item/started': 0, 'item/completed': 0 };
  const userIds = new Set<string>();
  for (const { method, params } of events) {
    if (method === 'item/started' || method === 'item/completed') {
      if (!isObject(params) || typeof params.turnId !== 'string') {
        view.forbidden = true;
        continue;
      }
      if (params.turnId !== turnId) continue;
      const type = isObject(params.item) ? params.item.type : undefined;
      if (typeof type !== 'string' || !ALLOWED_ITEM_TYPES.includes(type)) {
        view.forbidden = true;
        continue;
      }
      if (type === 'userMessage') {
        userCounts[method] += 1;
        if (typeof params.item.id === 'string') userIds.add(params.item.id);
        if (userCounts[method] > 1 || userIds.size > 1) view.foreignInput = true;
        continue;
      }
      if (type === 'agentMessage' && method === 'item/completed') {
        view.messages.push(typeof params.item.text === 'string' ? params.item.text : '');
      }
    } else if (method === 'turn/completed') {
      const turn = isObject(params) && isObject(params.turn) ? params.turn : null;
      if (turn && turn.id === turnId) view.completedStatus = typeof turn.status === 'string' ? turn.status : 'unknown';
    }
  }
  return view;
}

type DeliveryResult =
  | { ok: true; turnId: string; resumeMs: number; turnMs: number }
  | { ok: false; reason: BridgeReason; sent: boolean; resumeMs?: number; turnMs?: number };

async function deliver(
  codex: CodexCommand,
  threadId: string,
  prompt: string,
  expected: string,
  deadline: number,
  beforeTurnStart: () => void
): Promise<DeliveryResult> {
  const started = Date.now();
  let status: string | null = null;
  let sent = false;
  const knownTurns = new Set<string>();
  const events: TurnEvent[] = [];
  const client = new AppServerClient(codex, (method, params) => {
    if (method === 'thread/status/changed' && isObject(params) && params.threadId === threadId
      && isObject(params.status) && typeof params.status.type === 'string') {
      status = params.status.type;
    } else if (!sent && (method === 'turn/started' || method === 'turn/completed')
      && isObject(params) && isObject(params.turn) && typeof params.turn.id === 'string') {
      knownTurns.add(params.turn.id);
    }
    if (sent && (method.startsWith('item/') || method.startsWith('turn/'))) events.push({ method, params });
    // Every other notification (configWarning, account/updated, skills/changed, ...) is ignored.
  });
  let resumeMs: number | undefined;
  let turnStartedAt: number | undefined;
  const fail = (reason: BridgeReason, preferClient = true): DeliveryResult => ({
    ok: false,
    reason: preferClient && client.failure ? client.failure : reason,
    sent,
    resumeMs,
    turnMs: turnStartedAt === undefined ? undefined : Date.now() - turnStartedAt
  });

  try {
    const init = await client.request('initialize', {
      clientInfo: { name: 'c2f_hub_bridge', title: 'Conn2Flow Hub bridge', version: BRIDGE_VERSION }
    }, deadline);
    if (init.kind === 'timeout') return fail('timeout');
    if (init.kind !== 'response' || init.error !== undefined || !isObject(init.result)) return fail('handshake_failed');
    client.notify('initialized', {});

    const resume = await client.request('thread/resume', { threadId }, deadline);
    if (resume.kind === 'timeout') return fail('timeout');
    const thread = resume.kind === 'response' && resume.error === undefined && isObject(resume.result) ? resume.result.thread : null;
    if (!isObject(thread) || thread.id !== threadId || !isObject(thread.status) || typeof thread.status.type !== 'string') {
      return fail('resume_failed');
    }
    resumeMs = Date.now() - started;
    if (status === null) status = thread.status.type;
    if (Array.isArray(thread.turns)) {
      for (const turn of thread.turns) if (isObject(turn) && typeof turn.id === 'string') knownTurns.add(turn.id);
    }

    const blocked = () => client.failure !== null || client.serverRequests > 0;
    if (status !== 'idle') {
      // Busy conversation: wait (sending nothing) for thread/status/changed -> idle until the deadline.
      await client.waitFor(() => status === 'idle' || blocked(), deadline);
    }
    if (client.serverRequests > 0) return fail('server_request');
    if (client.failure) return fail('protocol_error');
    if (status !== 'idle') return fail('busy_timeout');
    if (Date.now() >= deadline) return fail('timeout');

    // Synchronous from here to the write: re-check idle, persist "sent", then send exactly one turn/start.
    if (status !== 'idle' || blocked()) return fail('busy_timeout');
    const persisting = performance.now();
    beforeTurnStart();
    if (performance.now() - persisting > SLOW_WRITE_MS) {
      // Windows held the record: read what arrived meanwhile and decide again before sending.
      await client.waitFor(blocked, Date.now() + SLOW_WRITE_MS);
      if (client.serverRequests > 0) return fail('server_request');
      if (status !== 'idle' || blocked()) return fail('busy_timeout');
      if (Date.now() >= deadline) return fail('timeout');
    }
    sent = true;
    turnStartedAt = Date.now();
    const turnStart = await client.request('turn/start', {
      threadId,
      input: [{ type: 'text', text: prompt }],
      sandboxPolicy: { type: 'readOnly' },
      approvalPolicy: 'never'
    }, deadline);
    if (turnStart.kind === 'timeout') return fail('timeout');
    const turn = turnStart.kind === 'response' && turnStart.error === undefined && isObject(turnStart.result) ? turnStart.result.turn : null;
    if (!isObject(turn) || typeof turn.id !== 'string') return fail(client.serverRequests > 0 ? 'server_request' : 'turn_start_failed');
    if (!TURN_ID_PATTERN.test(turn.id)) return fail('protocol_error');
    const turnId = turn.id;
    // A turn/start on an active turn returns the SAME id and merges inputs: never interrupt someone else's turn.
    if (knownTurns.has(turnId)) return fail('turn_merged', false);

    const settled = await client.waitFor(() => {
      const view = inspectTurn(events, turnId);
      return view.completedStatus !== undefined || view.forbidden || view.foreignInput || blocked();
    }, deadline);
    let view = inspectTurn(events, turnId);
    if (view.completedStatus === undefined) {
      const reason: BridgeReason = !settled ? 'timeout'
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
    if (client.serverRequests > 0) return fail('server_request', false);
    if (view.forbidden) return fail('forbidden_item', false);
    if (view.foreignInput) return fail('foreign_input', false);
    if (view.completedStatus !== 'completed') {
      return fail(view.completedStatus === 'interrupted' ? 'turn_interrupted' : 'turn_failed', false);
    }
    if (view.messages.length !== 1 || view.messages[0].trim() !== expected) return fail('unexpected_message', false);
    return { ok: true, turnId, resumeMs, turnMs: Date.now() - turnStartedAt };
  } finally {
    await client.close();
  }
}

// ---------------------------------------------------------------- runBridge

type SignalCheck = ReturnType<typeof classifySignal>;

export async function runBridge(options: BridgeOptions): Promise<BridgeResult> {
  const { taskId, nonce, threadId, queueDir } = options;
  validateInputs(taskId, nonce, threadId);
  const timeoutSeconds = validateTimeout(options.timeoutSeconds);
  if (typeof queueDir !== 'string' || !path.isAbsolute(queueDir)) usage('queue directory must be absolute');
  const signals: SignalApi = options.signals ?? { readSignal, ackSignal };
  const codex = options.codex ?? resolveCodexCommand();

  const start = Date.now();
  const deadline = start + timeoutSeconds * 1000;
  const args = { task_id: taskId, nonce };
  const done = (outcome: BridgeOutcome, extra: Partial<BridgeResult> = {}): BridgeResult =>
    ({ outcome, taskId, threadId, ...extra, latencyMs: Date.now() - start });

  const check = async (): Promise<{ kind: SignalCheck | 'absent'; signal?: ListenerSignal }> => {
    let value: unknown;
    try {
      value = await signals.readSignal(args, queueDir);
    } catch {
      return { kind: 'invalid' };
    }
    if (value === null) return { kind: 'absent' };
    const kind = classifySignal(value, taskId, nonce, Date.now());
    return { kind, signal: kind === 'valid' ? (value as ListenerSignal) : undefined };
  };
  const signalStop = (kind: SignalCheck | 'absent'): BridgeResult =>
    kind === 'absent' ? done('invalid_signal', { reason: 'signal_absent' })
      : done(kind === 'duplicate' ? 'duplicate' : kind === 'expired' ? 'expired' : 'invalid_signal');

  const first = await check();
  if (first.kind !== 'valid' || !first.signal) return signalStop(first.kind);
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
  if (!lock) return done('locked', { batchId, deliveryMs });
  try {
    const again = await check();
    if (again.kind !== 'valid' || !again.signal) return signalStop(again.kind);
    const decision = decideTurnRecord(readTurnRecord(recordFile, taskId, taskKey));
    if (decision.kind === 'stop') {
      return done(decision.outcome, { batchId, deliveryMs, ...(decision.reason ? { reason: decision.reason } : {}) });
    }
    const previous = decision.previous;
    const history: TurnRecordFailure[] = previous ? [...(previous.history ?? [])] : [];
    if (previous) {
      history.push({
        attempt: previous.attempt,
        reason: previous.reason ?? 'protocol_error',
        turnStartSent: previous.turnStartSent,
        finishedAt: previous.finishedAt ?? previous.startedAt
      });
    }
    let record: TurnRecord = {
      schema: TURN_RECORD_SCHEMA,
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
    } else if (!createTurnRecordExclusive(recordFile, record)) {
      return done('needs_inspection', { batchId, deliveryMs, reason: 'record_started' });
    }
    const attempt = record.attempt;
    if (Date.now() >= deadline) {
      replaceTurnRecord(recordFile, { ...record, state: 'failed', reason: 'timeout', finishedAt: new Date().toISOString() });
      return done('timeout', { batchId, deliveryMs, attempt, reason: 'timeout' });
    }

    const result = await deliver(
      codex, threadId, buildPrompt(batchId, taskId), expectedAck(batchId, taskId), deadline,
      () => {
        record = { ...record, turnStartSent: true };
        replaceTurnRecord(recordFile, record);
      }
    );
    const finishedAt = new Date().toISOString();
    const base = { batchId, deliveryMs, attempt, resumeMs: result.resumeMs, turnMs: result.turnMs };
    if (!result.ok) {
      replaceTurnRecord(recordFile, {
        ...record, state: 'failed', turnStartSent: result.sent, reason: result.reason, finishedAt,
        durationMs: Date.now() - Date.parse(record.startedAt)
      });
      const outcome: BridgeOutcome = result.reason === 'busy_timeout' ? 'busy_timeout'
        : result.reason === 'timeout' ? 'timeout' : 'codex_rejected';
      return done(outcome, { ...base, reason: result.reason });
    }
    replaceTurnRecord(recordFile, {
      ...record, state: 'completed', turnId: result.turnId, finishedAt, durationMs: result.turnMs
    });

    try {
      const acked = await signals.ackSignal({ task_id: taskId, nonce, receiver: 'codex' }, queueDir);
      const a = acked as Partial<ListenerSignal> | null;
      if (!a || a.status !== 'acked' || a.taskId !== taskId || a.nonce !== nonce) return done('ack_failed', base);
    } catch {
      return done('ack_failed', base);
    }
    return done('acked', base);
  } finally {
    releaseLock(lock);
  }
}

/** One sanitized line: validated IDs, fixed outcome/reason codes and numbers only (no nonce, no turnId). */
export function formatResult(result: BridgeResult): string {
  const safe: Record<string, unknown> = { outcome: result.outcome, taskId: result.taskId, threadId: result.threadId };
  if (result.batchId !== undefined) safe.batchId = result.batchId;
  if (result.reason !== undefined) safe.reason = result.reason;
  for (const key of ['attempt', 'latencyMs', 'deliveryMs', 'resumeMs', 'turnMs'] as const) {
    if (typeof result[key] === 'number') safe[key] = result[key];
  }
  return JSON.stringify(safe);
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
    const result = await runBridge({ ...cli, queueDir, codex });
    process.stdout.write(`${formatResult(result)}\n`);
    process.exitCode = result.outcome === 'acked' ? 0 : 1;
  } catch (err) {
    if (err instanceof BridgeUsageError) {
      process.stderr.write(`codexBridge: ${err.message}\n`);
      process.exitCode = 2;
    } else {
      process.stderr.write('codexBridge: internal error\n');
      process.exitCode = 1;
    }
  }
}

if (require.main === module) {
  void main();
}
