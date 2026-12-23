import { type BoardQueryConfig } from './tools/boardQuery.js';
import { type GitNoticeConfig } from './tools/gitNotices.js';
export interface McpTool {
    name: string;
    description: string;
    inputSchema: Record<string, unknown>;
}
export interface McpServerOptions {
    /**
     * REQ-110 / BATCH-112: read-only MDD board query. Off by default; only a server
     * constructed with this option (test servers) exposes `query_mdd_board`.
     */
    boardQuery?: BoardQueryConfig;
    /**
     * REQ-131 / BATCH-133: local presence and notices before a Git operation. Off by default; the stdio
     * entry fills it from C2F_HUB_GIT_NOTICE_DIR.
     */
    gitNotices?: GitNoticeConfig;
}
export declare class McpServer {
    private tools;
    private readonly boardQuery;
    private readonly gitNotices;
    constructor(options?: McpServerOptions);
    private registerTools;
    handleRequest(request: Record<string, any>): Promise<Record<string, any>>;
    /**
     * Processes one stdin line and returns the serialized response (or null for
     * notifications/blank lines). Parse errors become JSON-RPC -32700 replies.
     */
    processLine(line: string): Promise<string | null>;
    /**
     * Starts the stdio transport. Lines are handled through a serial queue
     * (REQ-090 / REP-011): each request finishes, and its response is written,
     * before the next line starts, so `submit_skill_feedback` followed by
     * `list_skill_feedback` on the same stdin always observes the write.
     */
    startStdio(input?: NodeJS.ReadableStream, output?: NodeJS.WritableStream): Promise<void>;
}
