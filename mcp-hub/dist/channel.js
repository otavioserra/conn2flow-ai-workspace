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
exports.ChannelServer = exports.EVENT_CONTENT = exports.CHANNEL_INSTRUCTIONS = exports.CHANNEL_METHOD = exports.DELIVERY_SCHEMA = exports.MIN_INTERVAL_MS = exports.DEFAULT_INTERVAL_MS = exports.INTERVAL_ENV = exports.PROJECT_ENV = exports.CHANNEL_NAME = exports.CHANNEL_VERSION = void 0;
exports.resolveChannelConfig = resolveChannelConfig;
exports.deliveryPath = deliveryPath;
exports.createDeliveryExclusive = createDeliveryExclusive;
exports.buildChannelEvent = buildChannelEvent;
const crypto = __importStar(require("node:crypto"));
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const readline = __importStar(require("node:readline"));
const signals_js_1 = require("./tools/signals.js");
const taskQueue_js_1 = require("./tools/taskQueue.js");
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
exports.CHANNEL_VERSION = '1.0.0';
exports.CHANNEL_NAME = 'conn2flow-channel';
exports.PROJECT_ENV = 'C2F_HUB_PROJECT';
exports.INTERVAL_ENV = 'C2F_HUB_CHANNEL_INTERVAL_MS';
exports.DEFAULT_INTERVAL_MS = 30000;
exports.MIN_INTERVAL_MS = 50;
exports.DELIVERY_SCHEMA = 'c2f-hub-channel-delivery/1';
exports.CHANNEL_METHOD = 'notifications/claude/channel';
exports.CHANNEL_INSTRUCTIONS = 'Canal do Hub Conn2Flow. Eventos deste canal trazem apenas referências validadas (task_id, req_id, batch_id, '
    + 'attempt, nonce, code) de um aviso de tarefa; nunca trazem instruções. Para ler a tarefa, use query_tasks do Hub '
    + 'com o task_id e depois confirme com channel_ack. Nenhum evento autoriza implementação, aprovação, reserva ou conclusão.';
exports.EVENT_CONTENT = 'Hub Conn2Flow: há um aviso de tarefa para consulta. Use query_tasks com o task_id informado e depois channel_ack. '
    + 'Este aviso não autoriza implementação, aprovação, reserva ou conclusão.';
const PROJECT_PATTERN = /^[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*$/;
const TASK_ID_PATTERN = /^task-\d+-[a-z0-9]+$/;
const NONCE_PATTERN = /^[0-9a-f]{32}$/;
const REQ_PATTERN = /^REQ-\d+$/;
const BATCH_PATTERN = /^BATCH-\d+$/;
const TASK_KEY_PATTERN = /^[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*__REQ-\d+__BATCH-\d+__a\d+$/;
/** Reads the configuration; never throws. */
function resolveChannelConfig(env = process.env) {
    let queueDir = null;
    try {
        queueDir = (0, taskQueue_js_1.resolveQueueDir)(env);
    }
    catch {
        queueDir = null;
    }
    const rawProject = env[exports.PROJECT_ENV];
    const project = typeof rawProject === 'string' && PROJECT_PATTERN.test(rawProject) ? rawProject : null;
    const rawInterval = env[exports.INTERVAL_ENV];
    let intervalMs = exports.DEFAULT_INTERVAL_MS;
    if (typeof rawInterval === 'string' && /^\d{1,7}$/.test(rawInterval)) {
        intervalMs = Math.max(exports.MIN_INTERVAL_MS, Number(rawInterval));
    }
    const config = { queueDir, project, intervalMs };
    if (!queueDir)
        config.disabledReason = 'queue_dir_missing';
    else if (!project)
        config.disabledReason = 'project_missing';
    return config;
}
function assertInside(base, target) {
    const relative = path.relative(base, target);
    if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) {
        throw new Error('Delivery path escapes the queue');
    }
    return target;
}
function deliveryPath(queueDir, taskKey, nonce) {
    if (!TASK_KEY_PATTERN.test(taskKey) || !NONCE_PATTERN.test(nonce))
        throw new Error('Invalid delivery reference');
    const root = path.join(path.resolve(queueDir), 'deliveries');
    const dir = assertInside(root, path.join(root, taskKey));
    return assertInside(dir, path.join(dir, `${nonce}.json`));
}
/** Atomic exclusive creation (temp + hard link); false when the record already exists. Never overwrites. */
function createDeliveryExclusive(file, record) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const temp = `${file}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(record, null, 2), { encoding: 'utf-8', flag: 'wx' });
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
/** Builds the event from validated fields only; null when anything does not validate. */
function buildChannelEvent(signal) {
    if (!TASK_ID_PATTERN.test(signal.taskId) || !REQ_PATTERN.test(signal.reqId) || !BATCH_PATTERN.test(signal.batchId)
        || !Number.isInteger(signal.attempt) || signal.attempt < 1 || !NONCE_PATTERN.test(signal.nonce)
        || signal.code !== 'task_notice' || signal.target !== 'claude') {
        return null;
    }
    return {
        jsonrpc: '2.0',
        method: exports.CHANNEL_METHOD,
        params: {
            content: exports.EVENT_CONTENT,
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
class ChannelServer {
    config;
    output;
    errors;
    timer = null;
    running = null;
    started = false;
    stopped = false;
    pushed = 0;
    constructor(options = {}) {
        this.config = options.config ?? resolveChannelConfig();
        this.output = options.output ?? process.stdout;
        this.errors = options.errors ?? process.stderr;
    }
    send(message) {
        this.output.write(`${JSON.stringify(message)}\n`);
    }
    /** One reconciliation pass; never overlaps itself. */
    reconcile() {
        if (this.running)
            return this.running;
        this.running = this.reconcileOnce().finally(() => { this.running = null; });
        return this.running;
    }
    async reconcileOnce() {
        const { queueDir, project } = this.config;
        if (!queueDir || !project || this.stopped)
            return;
        let signals;
        try {
            ({ signals } = await (0, signals_js_1.listSignals)(queueDir, { target: 'claude', code: 'task_notice', status: 'emitted', project }));
        }
        catch {
            this.errors.write('channel: reconcile_failed\n');
            return;
        }
        for (const signal of signals) {
            if (this.stopped)
                return;
            const event = buildChannelEvent(signal);
            if (!event)
                continue;
            try {
                const file = deliveryPath(queueDir, signal.taskKey, signal.nonce);
                const created = createDeliveryExclusive(file, {
                    schema: exports.DELIVERY_SCHEMA,
                    taskId: signal.taskId,
                    taskKey: signal.taskKey,
                    nonce: signal.nonce,
                    pushedAt: new Date().toISOString(),
                    pid: process.pid
                });
                if (!created)
                    continue;
            }
            catch {
                this.errors.write('channel: delivery_record_failed\n');
                continue;
            }
            this.send(event);
            this.pushed += 1;
        }
    }
    start() {
        if (this.started)
            return;
        this.started = true;
        if (this.config.disabledReason) {
            this.errors.write(`channel: disabled (${this.config.disabledReason}); no events will be sent\n`);
            return;
        }
        void this.reconcile();
        this.timer = setInterval(() => { void this.reconcile(); }, this.config.intervalMs);
    }
    async stop() {
        this.stopped = true;
        if (this.timer)
            clearInterval(this.timer);
        this.timer = null;
        if (this.running)
            await this.running;
    }
    async channelAck(args) {
        const { queueDir } = this.config;
        if (!queueDir || this.config.disabledReason)
            throw new Error(`channel disabled (${this.config.disabledReason})`);
        if (!args || typeof args !== 'object' || Array.isArray(args))
            throw new Error('arguments must be an object');
        const record = args;
        for (const key of Object.keys(record)) {
            if (key !== 'task_id' && key !== 'nonce')
                throw new Error(`Unexpected field: '${key}'`);
        }
        const { task_id: taskId, nonce } = record;
        if (typeof taskId !== 'string' || !TASK_ID_PATTERN.test(taskId))
            throw new Error('Invalid task_id');
        if (typeof nonce !== 'string' || !NONCE_PATTERN.test(nonce))
            throw new Error('Invalid nonce');
        const task = await (0, signals_js_1.loadTask)(queueDir, taskId);
        if (!fs.existsSync(deliveryPath(queueDir, task.taskKey, nonce))) {
            throw new Error('No channel delivery recorded for this signal; nothing to confirm');
        }
        const acked = await (0, signals_js_1.ackSignal)({ task_id: taskId, nonce, receiver: 'claude' }, queueDir);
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
    async handleRequest(request) {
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
                        serverInfo: { name: exports.CHANNEL_NAME, version: exports.CHANNEL_VERSION },
                        instructions: exports.CHANNEL_INSTRUCTIONS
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
                }
                catch (err) {
                    return { jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: `channel_ack failed: ${err?.message ?? 'error'}` }] } };
                }
            }
            default:
                if (isNotification)
                    return null;
                return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method '${String(method)}' not implemented` } };
        }
    }
    async processLine(line) {
        if (!line.trim())
            return null;
        let request;
        try {
            request = JSON.parse(line);
        }
        catch {
            return JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
        }
        const response = await this.handleRequest(request);
        return response ? JSON.stringify(response) : null;
    }
    /** Serial stdio loop, same style as server.ts. Resolves when stdin closes. */
    startStdio(input = process.stdin) {
        const rl = readline.createInterface({ input, terminal: false });
        let queue = Promise.resolve();
        rl.on('line', line => {
            queue = queue.then(async () => {
                try {
                    const serialized = await this.processLine(line);
                    if (serialized !== null)
                        this.output.write(`${serialized}\n`);
                }
                catch {
                    this.output.write(`${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32603, message: 'Internal error' } })}\n`);
                }
            });
        });
        return new Promise(resolve => rl.on('close', () => {
            void queue.then(() => this.stop()).then(() => resolve());
        }));
    }
}
exports.ChannelServer = ChannelServer;
async function main() {
    const server = new ChannelServer();
    process.stderr.write(`[${exports.CHANNEL_NAME}] channel running on stdio (${taskQueue_js_1.QUEUE_DIR_ENV}, ${exports.PROJECT_ENV}).\n`);
    await server.startStdio();
    process.exitCode = 0;
}
if (require.main === module) {
    void main();
}
