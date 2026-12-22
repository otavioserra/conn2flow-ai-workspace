import { type Signal } from './tools/signals.js';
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
export declare const CHANNEL_VERSION = "1.0.0";
export declare const CHANNEL_NAME = "conn2flow-channel";
export declare const PROJECT_ENV = "C2F_HUB_PROJECT";
export declare const INTERVAL_ENV = "C2F_HUB_CHANNEL_INTERVAL_MS";
export declare const DEFAULT_INTERVAL_MS = 30000;
export declare const MIN_INTERVAL_MS = 50;
export declare const DELIVERY_SCHEMA = "c2f-hub-channel-delivery/1";
export declare const CHANNEL_METHOD = "notifications/claude/channel";
export declare const CHANNEL_INSTRUCTIONS: string;
export declare const EVENT_CONTENT: string;
export interface ChannelConfig {
    queueDir: string | null;
    project: string | null;
    /** Fixed reason code when the channel cannot push events. */
    disabledReason?: 'queue_dir_missing' | 'project_missing';
    intervalMs: number;
}
/** Reads the configuration; never throws. */
export declare function resolveChannelConfig(env?: NodeJS.ProcessEnv): ChannelConfig;
export declare function deliveryPath(queueDir: string, taskKey: string, nonce: string): string;
/** Atomic exclusive creation (temp + hard link); false when the record already exists. Never overwrites. */
export declare function createDeliveryExclusive(file: string, record: Record<string, unknown>): boolean;
/** Builds the event from validated fields only; null when anything does not validate. */
export declare function buildChannelEvent(signal: Signal): Record<string, unknown> | null;
export interface ChannelServerOptions {
    config?: ChannelConfig;
    output?: NodeJS.WritableStream;
    errors?: NodeJS.WritableStream;
}
export declare class ChannelServer {
    readonly config: ChannelConfig;
    private readonly output;
    private readonly errors;
    private timer;
    private running;
    private started;
    private stopped;
    pushed: number;
    constructor(options?: ChannelServerOptions);
    private send;
    /** One reconciliation pass; never overlaps itself. */
    reconcile(): Promise<void>;
    private reconcileOnce;
    start(): void;
    stop(): Promise<void>;
    private channelAck;
    handleRequest(request: Record<string, any>): Promise<Record<string, any> | null>;
    processLine(line: string): Promise<string | null>;
    /** Serial stdio loop, same style as server.ts. Resolves when stdin closes. */
    startStdio(input?: NodeJS.ReadableStream): Promise<void>;
}
