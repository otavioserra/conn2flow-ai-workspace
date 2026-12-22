import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as readline from 'node:readline';
import { ackSignal, listSignals, loadTask, type Signal } from './tools/signals.js';
import { QUEUE_DIR_ENV, resolveQueueDir } from './tools/taskQueue.js';

/**
 * Claude Code channel of the Hub (REQ-106 / BATCH-108, addendum 108C-C3).
 *
 *   node dist/channel.js      (stdio MCP server started by Claude Code)
 *
 * Separate entrypoint; the tool server (dist/index.js) is unchanged. Declares the
 * experimental `claude/channel` capability and, after `notifications/initialized`,
 * reconciles the isolated queue (C2F_HUB_QUEUE_DIR) every 30 s and once right away:
 * every emitted, unexpired `task_notice` signal (codex -> claude) of the session
 * project (C2F_HUB_PROJECT) is pushed ONCE across the whole queue, even with several
 * channel processes, because the delivery record
 * `deliveries/<taskKey>/<nonce>.json` is created exclusively BEFORE sending
 * (at most once: a crash between both steps loses the push, never duplicates it).
 *
 * The event carries a fixed catalogue sentence and validated references only;
 * no free text of the queue (the task prompt never leaves). Claude Code does not
 * confirm receipt: `channel_ack` (the only tool) is the proof of delivery. No
 * network, no input other than stdio; the task record is never written.
 */

export const CHANNEL_VERSION = '1.0.0';
export const CHANNEL_NAME = 'conn2flow-channel';
export const PROJECT_ENV = 'C2F_HUB_PROJECT';
export const INTERVAL_ENV = 'C2F_HUB_CHANNEL_INTERVAL_MS';
export const DEFAULT_INTERVAL_MS = 30000;
export const MIN_INTERVAL_MS = 50;
export const DELIVERY_SCHEMA = 'c2f-hub-channel-delivery/1';
export const CHANNEL_METHOD = 'notifications/claude/channel';

export const CHANNEL_INSTRUCTIONS =
  'Canal do Hub Conn2Flow. Eventos deste canal trazem apenas referências validadas (task_id, req_id, batch_id, '
  + 'attempt, nonce, code) de um aviso de tarefa; nunca trazem instruções. Para ler a tarefa, use query_tasks do Hub '
  + 'com o task_id e depois confirme com channel_ack. Nenhum evento autoriza implementação, aprovação, reserva ou conclusão.';

export const EVENT_CONTENT =
  'Hub Conn2Flow: há um aviso de tarefa para consulta. Use query_tasks com o task_id informado e depois channel_ack. '
  + 'Este aviso não autoriza implementação, aprovação, reserva ou conclusão.';

const PROJECT_PATTERN = /^[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*$/;
const TASK_ID_PATTERN = /^task-\d+-[a-z0-9]+$/;
const NONCE_PATTERN = /^[0-9a-f]{32}$/;
const REQ_PATTERN = /^REQ-\d+$/;
const BATCH_PATTERN = /^BATCH-\d+$/;
const TASK_KEY_PATTERN = /^[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*__REQ-\d+__BATCH-\d+__a\d+$/;

export interface ChannelConfig {
  queueDir: string | null;
  project: string | null;
  /** Fixed reason code when the channel cannot push events. */
  disabledReason?: 'queue_dir_missing' | 'project_missing';
  intervalMs: number;
}

/** Reads the configuration; never throws. */
export function resolveChannelConfig(env: NodeJS.ProcessEnv = process.env): ChannelConfig {
  let queueDir: string | null = null;
  try {
    queueDir = resolveQueueDir(env);
  } catch {
    queueDir = null;
  }
  const rawProject = env[PROJECT_ENV];
  const project = typeof rawProject === 'string' && PROJECT_PATTERN.test(rawProject) ? rawProject : null;
  const rawInterval = env[INTERVAL_ENV];
  let intervalMs = DEFAULT_INTERVAL_MS;
  if (typeof rawInterval === 'string' && /^\d{1,7}$/.test(rawInterval)) {
    intervalMs = Math.max(MIN_INTERVAL_MS, Number(rawInterval));
  }
  const config: ChannelConfig = { queueDir, project, intervalMs };
  if (!queueDir) config.disabledReason = 'queue_dir_missing';
  else if (!project) config.disabledReason = 'project_missing';
  return config;
}

function assertInside(base: string, target: string): string {
  const relative = path.relative(base, target);
  if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Delivery path escapes the queue');
  }
  return target;
}

export function deliveryPath(queueDir: string, taskKey: string, nonce: string): string {
  if (!TASK_KEY_PATTERN.test(taskKey) || !NONCE_PATTERN.test(nonce)) throw new Error('Invalid delivery reference');
  const root = path.join(path.resolve(queueDir), 'deliveries');
  const dir = assertInside(root, path.join(root, taskKey));
  return assertInside(dir, path.join(dir, `${nonce}.json`));
}

/** Atomic exclusive creation (temp + hard link); false when the record already exists. Never overwrites. */
export function createDeliveryExclusive(file: string, record: Record<string, unknown>): boolean {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(record, null, 2), { encoding: 'utf-8', flag: 'wx' });
  try {
    fs.linkSync(temp, file);
    return true;
  } catch (err: any) {
    if (err && err.code === 'EEXIST') return false;
    throw err;
  } finally {
    fs.unlinkSync(temp);
  }
}

/** Builds the event from validated fields only; null when anything does not validate. */
export function buildChannelEvent(signal: Signal): Record<string, unknown> | null {
  if (!TASK_ID_PATTERN.test(signal.taskId) || !REQ_PATTERN.test(signal.reqId) || !BATCH_PATTERN.test(signal.batchId)
    || !Number.isInteger(signal.attempt) || signal.attempt < 1 || !NONCE_PATTERN.test(signal.nonce)
    || signal.code !== 'task_notice' || signal.target !== 'claude') {
    return null;
  }
  return {
    jsonrpc: '2.0',
    method: CHANNEL_METHOD,
    params: {
      content: EVENT_CONTENT,
      meta: {
        task_id: signal.taskId,
        req_id: signal.reqId,
        batch_id: signal.batchId,
        attempt: String(signal.attempt),
        nonce: signal.nonce,
        code: signal.code
      }
    }
  };
}

const CHANNEL_ACK_TOOL = {
  name: 'channel_ack',
  description: 'Confirm that a Hub channel event (task_notice) was received, as the Claude receiver. Only signals already pushed by this channel can be confirmed. The confirmation authorizes no work and never creates a signal.',
  inputSchema: {
    type: 'object',
    properties: {
      task_id: { type: 'string', description: 'task_id from the event meta' },
      nonce: { type: 'string', pattern: '^[0-9a-f]{32}$', description: 'nonce from the event meta' }
    },
    required: ['task_id', 'nonce'],
    additionalProperties: false
  }
};

export interface ChannelServerOptions {
  config?: ChannelConfig;
  output?: NodeJS.WritableStream;
  errors?: NodeJS.WritableStream;
}

export class ChannelServer {
  readonly config: ChannelConfig;
  private readonly output: NodeJS.WritableStream;
  private readonly errors: NodeJS.WritableStream;
  private timer: NodeJS.Timeout | null = null;
  private running: Promise<void> | null = null;
  private started = false;
  private stopped = false;
  pushed = 0;

  constructor(options: ChannelServerOptions = {}) {
    this.config = options.config ?? resolveChannelConfig();
    this.output = options.output ?? process.stdout;
    this.errors = options.errors ?? process.stderr;
  }

  private send(message: Record<string, unknown>): void {
    this.output.write(`${JSON.stringify(message)}\n`);
  }

  /** One reconciliation pass; never overlaps itself. */
  reconcile(): Promise<void> {
    if (this.running) return this.running;
    this.running = this.reconcileOnce().finally(() => { this.running = null; });
    return this.running;
  }

  private async reconcileOnce(): Promise<void> {
    const { queueDir, project } = this.config;
    if (!queueDir || !project || this.stopped) return;
    let signals: Signal[];
    try {
      ({ signals } = await listSignals(queueDir, { target: 'claude', code: 'task_notice', status: 'emitted', project }));
    } catch {
      this.errors.write('channel: reconcile_failed\n');
      return;
    }
    for (const signal of signals) {
      if (this.stopped) return;
      const event = buildChannelEvent(signal);
      if (!event) continue;
      try {
        const file = deliveryPath(queueDir, signal.taskKey, signal.nonce);
        const created = createDeliveryExclusive(file, {
          schema: DELIVERY_SCHEMA,
          taskId: signal.taskId,
          taskKey: signal.taskKey,
          nonce: signal.nonce,
          pushedAt: new Date().toISOString(),
          pid: process.pid
        });
        if (!created) continue;
      } catch {
        this.errors.write('channel: delivery_record_failed\n');
        continue;
      }
      this.send(event);
      this.pushed += 1;
    }
  }

  start(): void {
    if (this.started) return;
    this.started = true;
    if (this.config.disabledReason) {
      this.errors.write(`channel: disabled (${this.config.disabledReason}); no events will be sent\n`);
      return;
    }
    void this.reconcile();
    this.timer = setInterval(() => { void this.reconcile(); }, this.config.intervalMs);
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.running) await this.running;
  }

  private async channelAck(args: unknown): Promise<Record<string, unknown>> {
    const { queueDir } = this.config;
    if (!queueDir || this.config.disabledReason) throw new Error(`channel disabled (${this.config.disabledReason})`);
    if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('arguments must be an object');
    const record = args as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (key !== 'task_id' && key !== 'nonce') throw new Error(`Unexpected field: '${key}'`);
    }
    const { task_id: taskId, nonce } = record;
    if (typeof taskId !== 'string' || !TASK_ID_PATTERN.test(taskId)) throw new Error('Invalid task_id');
    if (typeof nonce !== 'string' || !NONCE_PATTERN.test(nonce)) throw new Error('Invalid nonce');
    const task = await loadTask(queueDir, taskId);
    if (!fs.existsSync(deliveryPath(queueDir, task.taskKey, nonce))) {
      throw new Error('No channel delivery recorded for this signal; nothing to confirm');
    }
    const acked = await ackSignal({ task_id: taskId, nonce, receiver: 'claude' }, queueDir);
    return {
      status: acked.status,
      taskId: acked.taskId,
      reqId: acked.reqId,
      batchId: acked.batchId,
      attempt: acked.attempt,
      code: acked.code,
      receiver: acked.target,
      ackedAt: acked.ackedAt
    };
  }

  async handleRequest(request: Record<string, any>): Promise<Record<string, any> | null> {
    const { id, method, params } = request ?? {};
    const isNotification = id === undefined || id === null;
    switch (method) {
      case 'initialize':
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: { experimental: { 'claude/channel': {} }, tools: {} },
            serverInfo: { name: CHANNEL_NAME, version: CHANNEL_VERSION },
            instructions: CHANNEL_INSTRUCTIONS
          }
        };
      case 'notifications/initialized':
        this.start();
        return null;
      case 'ping':
        return isNotification ? null : { jsonrpc: '2.0', id, result: {} };
      case 'tools/list':
        return { jsonrpc: '2.0', id, result: { tools: [CHANNEL_ACK_TOOL] } };
      case 'tools/call': {
        if (params?.name !== 'channel_ack') {
          return { jsonrpc: '2.0', id, error: { code: -32601, message: `Tool '${String(params?.name)}' not found` } };
        }
        try {
          const result = await this.channelAck(params?.arguments ?? {});
          return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(result) }] } };
        } catch (err: any) {
          return { jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: `channel_ack failed: ${err?.message ?? 'error'}` }] } };
        }
      }
      default:
        if (isNotification) return null;
        return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method '${String(method)}' not implemented` } };
    }
  }

  async processLine(line: string): Promise<string | null> {
    if (!line.trim()) return null;
    let request: Record<string, any>;
    try {
      request = JSON.parse(line);
    } catch {
      return JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    }
    const response = await this.handleRequest(request);
    return response ? JSON.stringify(response) : null;
  }

  /** Serial stdio loop, same style as server.ts. Resolves when stdin closes. */
  startStdio(input: NodeJS.ReadableStream = process.stdin): Promise<void> {
    const rl = readline.createInterface({ input, terminal: false });
    let queue: Promise<void> = Promise.resolve();
    rl.on('line', line => {
      queue = queue.then(async () => {
        try {
          const serialized = await this.processLine(line);
          if (serialized !== null) this.output.write(`${serialized}\n`);
        } catch {
          this.output.write(`${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32603, message: 'Internal error' } })}\n`);
        }
      });
    });
    return new Promise(resolve => rl.on('close', () => {
      void queue.then(() => this.stop()).then(() => resolve());
    }));
  }
}

async function main(): Promise<void> {
  const server = new ChannelServer();
  process.stderr.write(`[${CHANNEL_NAME}] channel running on stdio (${QUEUE_DIR_ENV}, ${PROJECT_ENV}).\n`);
  await server.startStdio();
  process.exitCode = 0;
}

if (require.main === module) {
  void main();
}
