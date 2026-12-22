/**
 * Read-only MDD Kanban query (REQ-110 / BATCH-112, front G).
 *
 * The Hub never reads memory files itself: it asks a replaceable transport for the
 * `mdd-board/v1` projection (REQ-109 / BATCH-111) and only filters, pages, trims and
 * redacts it. Projects are resolved exclusively from the server-side authorization map;
 * the caller names a project key and an organization, never a directory, executable or
 * shell argument. Nothing here writes to disk, takes a lock or touches the task queue.
 *
 * The tool is registered only when an McpServer is constructed with `boardQuery`
 * (test servers). The stdio entry point does not enable it.
 */
export declare const BOARD_QUERY_SCHEMA = "mdd-board-query/v1";
export declare const BOARD_SOURCE_SCHEMA = "mdd-board/v1";
export declare const BOARD_COLUMNS: readonly ["DISCOVERY", "READY", "APPROVED", "IN_PROGRESS", "REVIEW_HOMOLOGATION", "DONE"];
export declare const BOARD_COLUMN_FILTERS: readonly ["DISCOVERY", "READY", "APPROVED", "IN_PROGRESS", "REVIEW_HOMOLOGATION", "DONE", "PENDING"];
export declare const BOARD_KINDS: readonly ["backlog", "request", "batch"];
export declare const BOARD_CARD_FIELDS: readonly ["card_id", "project_id", "kind", "id", "title", "summary", "column", "raw_status", "status_key", "reason", "alerts", "source", "links", "attempts", "homologation_evidence", "timeline", "external_refs"];
export declare const DEFAULT_CARD_FIELDS: readonly ["card_id", "project_id", "kind", "id", "title", "column", "raw_status", "alerts"];
export type BoardQueryErrorCode = 'invalid_arguments' | 'incompatible_query_version' | 'project_not_authorized' | 'invalid_cursor' | 'stale_cursor' | 'timeout' | 'transport_failed' | 'incompatible_board_version' | 'invalid_board_output' | 'response_too_large';
export declare class BoardQueryError extends Error {
    readonly code: BoardQueryErrorCode;
    constructor(code: BoardQueryErrorCode, message: string);
}
export interface BoardProjectGrant {
    /** Absolute project root (the folder that contains memory/). Never exposed to callers. */
    root: string;
    /** Organization that owns the project; a query only sees projects of the organization it names. */
    organization: string;
}
export interface BoardTransportRequest {
    roots: string[];
    includeArchive: boolean;
    timeoutMs: number;
    signal: AbortSignal;
}
/** Produces the raw `mdd-board/v1` document for the given roots (replaceable: CLI, HTTP, fixture). */
export type BoardTransport = (request: BoardTransportRequest) => Promise<unknown>;
export interface BoardQueryConfig {
    projects: Record<string, BoardProjectGrant>;
    transport?: BoardTransport;
    timeoutMs?: number;
    defaultPageSize?: number;
    maxPageSize?: number;
    maxResponseBytes?: number;
}
export interface QueryBoardArgs {
    schema_version?: string;
    organization: string;
    projects: string[];
    columns?: string[];
    kinds?: string[];
    fields?: string[];
    limit?: number;
    cursor?: string;
    include_archive?: boolean;
}
interface ResolvedConfig {
    projects: Map<string, BoardProjectGrant>;
    transport: BoardTransport;
    timeoutMs: number;
    defaultPageSize: number;
    maxPageSize: number;
    maxResponseBytes: number;
}
export interface CliBoardTransportOptions {
    command?: string[];
    workspaceRoot?: string;
    maxOutputBytes?: number;
}
export declare function createCliBoardTransport(options?: CliBoardTransportOptions): BoardTransport;
export declare function resolveBoardQueryConfig(config: BoardQueryConfig): ResolvedConfig;
export interface BoardQuery {
    query(args: unknown): Promise<Record<string, unknown>>;
}
export declare function createBoardQuery(config: BoardQueryConfig): BoardQuery;
export declare const BOARD_QUERY_TOOL: {
    name: string;
    description: string;
    inputSchema: {
        type: string;
        properties: {
            schema_version: {
                type: string;
                enum: string[];
            };
            organization: {
                type: string;
                description: string;
            };
            projects: {
                type: string;
                items: {
                    type: string;
                };
                minItems: number;
                maxItems: number;
                description: string;
            };
            columns: {
                type: string;
                items: {
                    type: string;
                    enum: ("DISCOVERY" | "READY" | "APPROVED" | "IN_PROGRESS" | "REVIEW_HOMOLOGATION" | "DONE" | "PENDING")[];
                };
            };
            kinds: {
                type: string;
                items: {
                    type: string;
                    enum: ("backlog" | "request" | "batch")[];
                };
            };
            fields: {
                type: string;
                items: {
                    type: string;
                    enum: ("summary" | "attempts" | "id" | "reason" | "kind" | "card_id" | "project_id" | "title" | "column" | "raw_status" | "status_key" | "alerts" | "source" | "links" | "homologation_evidence" | "timeline" | "external_refs")[];
                };
                description: string;
            };
            limit: {
                type: string;
                minimum: number;
                description: string;
            };
            cursor: {
                type: string;
                description: string;
            };
            include_archive: {
                type: string;
            };
        };
        required: string[];
        additionalProperties: boolean;
    };
};
export {};
