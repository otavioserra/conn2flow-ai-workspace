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
exports.McpServer = void 0;
const readline = __importStar(require("node:readline"));
const c2fCommand_js_1 = require("./tools/c2fCommand.js");
const dispatchTask_js_1 = require("./tools/dispatchTask.js");
const reportCompletion_js_1 = require("./tools/reportCompletion.js");
const logSessionEvent_js_1 = require("./tools/logSessionEvent.js");
const taskQueue_js_1 = require("./tools/taskQueue.js");
const skillFeedback_js_1 = require("./tools/skillFeedback.js");
const publicSignals_js_1 = require("./tools/publicSignals.js");
const challenges_js_1 = require("./tools/challenges.js");
const boardQuery_js_1 = require("./tools/boardQuery.js");
const gitNotices_js_1 = require("./tools/gitNotices.js");
class McpServer {
    tools = new Map();
    boardQuery;
    gitNotices;
    constructor(options = {}) {
        this.boardQuery = options.boardQuery ? (0, boardQuery_js_1.createBoardQuery)(options.boardQuery) : null;
        this.registerTools();
        if (this.boardQuery) {
            this.tools.set(boardQuery_js_1.BOARD_QUERY_TOOL.name, boardQuery_js_1.BOARD_QUERY_TOOL);
        }
        this.gitNotices = options.gitNotices ? (0, gitNotices_js_1.createGitNotices)(options.gitNotices) : null;
        for (const tool of this.gitNotices?.tools ?? [])
            this.tools.set(tool.name, tool);
    }
    registerTools() {
        this.tools.set('c2f_run_command', {
            name: 'c2f_run_command',
            description: 'Execute modern Conn2Flow CLI (c2f) commands such as resources:sync, ai:sync, module:create, db:test, docker:status.',
            inputSchema: {
                type: 'object',
                properties: {
                    command: {
                        type: 'string',
                        description: 'The c2f command to run (e.g. "resources:sync", "ai:sync", "module:create", "db:test", "docker:status")'
                    },
                    args: {
                        type: 'array',
                        items: { type: 'string' },
                        description: 'Optional arguments or flags (e.g. ["meu-modulo", "--table=custom_table"])'
                    },
                    repoPath: {
                        type: 'string',
                        description: 'Optional absolute path to the conn2flow root repository'
                    }
                },
                required: ['command']
            }
        });
        this.tools.set('dispatch_task', {
            name: 'dispatch_task',
            description: 'Dispatch a development task to the multi-agent orchestration queue with Dual-Mode support (supervised in VS Code or headless background).',
            inputSchema: {
                type: 'object',
                properties: {
                    repo: {
                        type: 'string',
                        description: 'Target repository (e.g. "conn2flow", "lumix", "transformamp", "conn2flow-site")'
                    },
                    req_id: {
                        type: 'string',
                        description: 'Requirement / Batch identifier (e.g. "REQ-012", "BATCH-015")'
                    },
                    prompt: {
                        type: 'string',
                        description: 'Detailed actionable prompt and instructions for the executor agent'
                    },
                    mode: {
                        type: 'string',
                        enum: ['supervised', 'live_autonomous', 'headless_autonomous'],
                        description: 'supervised (human review gate), live_autonomous (live visible autopilot in chat), or headless_autonomous (silent background worktree execution)'
                    },
                    project: {
                        type: 'string',
                        description: 'Isolated queue only (C2F_HUB_QUEUE_DIR): project of the correlation key; defaults to repo'
                    },
                    batch_id: {
                        type: 'string',
                        description: 'Isolated queue only: batch of the correlation key (e.g. "BATCH-107"); required there'
                    },
                    attempt: {
                        type: 'integer',
                        minimum: 1,
                        description: 'Isolated queue only: attempt number (default 1). Attempt N > 1 is a resume and needs attempt N - 1 failed'
                    }
                },
                required: ['repo', 'req_id', 'prompt']
            }
        });
        this.tools.set('report_completion', {
            name: 'report_completion',
            description: 'Notify the Chief Architect of batch execution completion and log evidence receipts.',
            inputSchema: {
                type: 'object',
                properties: {
                    batch_id: {
                        type: 'string',
                        description: 'Batch identifier (e.g. "BATCH-015")'
                    },
                    status: {
                        type: 'string',
                        enum: ['success', 'failed'],
                        description: 'Execution outcome status'
                    },
                    logs: {
                        type: 'string',
                        description: 'Console output and test verification logs'
                    },
                    summary: {
                        type: 'string',
                        description: 'Optional executive summary of accomplishments'
                    },
                    task_id: {
                        type: 'string',
                        description: 'Optional taskId returned by dispatch_task for structured correlation'
                    },
                    req_id: {
                        type: 'string',
                        description: 'Optional REQ identifier used to locate and transition the task record'
                    },
                    role: {
                        type: 'string',
                        enum: ['executor', 'reviewer', 'architect'],
                        description: 'Optional emitting role; creates a role-specific receipt alongside the canonical receipt'
                    },
                    claim_token: {
                        type: 'string',
                        description: 'Isolated queue only (C2F_HUB_QUEUE_DIR): token returned by claim_task; required for the executor receipt'
                    }
                },
                required: ['batch_id', 'status', 'logs']
            }
        });
        this.tools.set('log_session_event', {
            name: 'log_session_event',
            description: 'Append a structured event to the shared batch session timeline in memory/sessions/ of the workspace this Hub serves (the one that contains it, unless its operator configured another). Requires an initialized memory/ directory (never writes to a legacy sdd/ tree) and returns sessionFile relative to that workspace.',
            inputSchema: {
                type: 'object',
                properties: {
                    batch_id: {
                        type: 'string',
                        description: 'Batch identifier (e.g. "BATCH-044")'
                    },
                    agent_id: {
                        type: 'string',
                        description: 'Structured identity of the emitting agent (e.g. "antigravity-architect", "codex-executor", "claude-reviewer")'
                    },
                    role: {
                        type: 'string',
                        enum: ['architect', 'executor', 'reviewer', 'human'],
                        description: 'Role of the emitting participant'
                    },
                    summary: {
                        type: 'string',
                        description: 'Actionable summary of the event or milestone'
                    },
                    details: {
                        type: 'string',
                        description: 'Optional detailed description, code diffs or test logs'
                    },
                    timestamp: {
                        type: 'string',
                        description: 'Optional ISO 8601 timestamp'
                    }
                },
                required: ['batch_id', 'agent_id', 'role', 'summary']
            }
        });
        this.tools.set('submit_skill_feedback', {
            name: 'submit_skill_feedback',
            description: 'Record structured skill feedback (FB-XXX) in the matrix inbox memory/inbox/feedback/ via `mdd feedback submit`; optionally opens a GitHub Issue labelled skill-feedback.',
            inputSchema: {
                type: 'object',
                properties: {
                    persona: { type: 'string', enum: ['architect', 'executor', 'reviewer', 'curator', 'optimizer'] },
                    skill: { type: 'string', description: 'Canonical skill name (e.g. "c2f-persona-executor")' },
                    kind: { type: 'string', enum: ['gap', 'bug', 'bloat', 'proposal', 'learning'] },
                    severity: { type: 'string', enum: ['high', 'medium', 'low'] },
                    summary: { type: 'string', description: 'One-line summary of the finding' },
                    evidence: { type: 'string', description: 'Verifiable evidence: file:line, command, measurement or test' },
                    proposal: { type: 'string', description: 'Optional concrete change proposal' },
                    repo: { type: 'string', description: 'Origin repository (e.g. "conn2flow-site")' },
                    req: { type: 'string', description: 'Origin request (e.g. "REQ-089")' },
                    batch: { type: 'string', description: 'Origin batch (e.g. "BATCH-091")' },
                    scope: { type: 'string', enum: ['global', 'local'], description: 'global (matrix inbox, default) or local (repo_path inbox)' },
                    matrix: { type: 'string', description: 'Optional matrix root; defaults to MDD_MATRIX or this workspace' },
                    repo_path: { type: 'string', description: 'Repository root for scope=local' },
                    github: { type: 'boolean', description: 'Also create a GitHub Issue (label skill-feedback) via gh CLI' },
                    github_repo: { type: 'string', description: 'Optional owner/name for the GitHub Issue' },
                    force_ready: { type: 'boolean', description: 'Skip the anti-bloat first-occurrence QUARANTINE for medium/low severity' }
                },
                required: ['persona', 'skill', 'kind', 'severity', 'summary', 'evidence']
            }
        });
        this.tools.set('list_skill_feedback', {
            name: 'list_skill_feedback',
            description: 'List skill feedback from memory/inbox/feedback/ as JSON (filters: status, verdict, skill, repo, severity) for the Curator persona and dashboards.',
            inputSchema: {
                type: 'object',
                properties: {
                    status: { type: 'string', description: 'e.g. READY, QUARANTINE or TRIAGED (legacy PENDING)' },
                    verdict: { type: 'string', enum: ['PENDING', 'ACCEPT', 'NEEDS_EVIDENCE', 'QUARANTINE', 'REJECT', 'LOCAL_ONLY'] },
                    skill: { type: 'string' },
                    repo: { type: 'string' },
                    severity: { type: 'string', enum: ['high', 'medium', 'low'] },
                    include_github: { type: 'boolean', description: 'Also list GitHub Issues labelled skill-feedback via gh CLI' },
                    matrix: { type: 'string', description: 'Optional matrix root; defaults to MDD_MATRIX or this workspace' }
                }
            }
        });
        this.tools.set('approve_task', {
            name: 'approve_task',
            description: 'Isolated queue only (C2F_HUB_QUEUE_DIR): record the human approval that allows a dispatched task to be claimed.',
            inputSchema: {
                type: 'object',
                properties: {
                    task_id: { type: 'string', description: 'taskId returned by dispatch_task' },
                    approved_by: { type: 'string', description: 'Identity of the approving human (e.g. "otavio")' },
                    note: { type: 'string', description: 'Optional approval note' }
                },
                required: ['task_id', 'approved_by']
            }
        });
        this.tools.set('claim_task', {
            name: 'claim_task',
            description: 'Isolated queue only (C2F_HUB_QUEUE_DIR): atomically claim an approved task. Only one executor wins; returns the claim_token needed by report_completion.',
            inputSchema: {
                type: 'object',
                properties: {
                    task_id: { type: 'string', description: 'taskId returned by dispatch_task' },
                    executor: { type: 'string', description: 'Identity of the claiming executor (e.g. "claude-code-mdd-implementer")' }
                },
                required: ['task_id', 'executor']
            }
        });
        this.tools.set('query_tasks', {
            name: 'query_tasks',
            description: 'Isolated queue only (C2F_HUB_QUEUE_DIR): read-only view of tasks and their correlated receipts (project, REQ, batch, attempt, task). Claim tokens are redacted.',
            inputSchema: {
                type: 'object',
                properties: {
                    task_id: { type: 'string' },
                    project: { type: 'string' },
                    req_id: { type: 'string' },
                    batch_id: { type: 'string' },
                    attempt: { type: 'integer', minimum: 1 },
                    status: { type: 'string', enum: ['dispatched', 'approved', 'claimed', 'completed', 'failed'] },
                    include_logs: { type: 'boolean', description: 'Include receipt logs (default false)' }
                }
            }
        });
        this.tools.set('emit_signal', {
            name: 'emit_signal',
            description: 'Isolated queue only (C2F_HUB_QUEUE_DIR): emit a task_notice signal (codex -> claude) for a task. The public tool only accepts target claude with code task_notice; the mobile_reply signal (claude -> codex) is reserved to the UserPromptSubmit hook that consumes a challenge, and knowing a nonce does not grant it. reply_to answers one mobile_reply of the same task (hop 1; a reply cannot be answered; each signal is answered once). Carries no free text, never approves, claims or completes the task; a replay with the same nonce returns the stored signal without renewing it.',
            inputSchema: {
                type: 'object',
                properties: {
                    task_id: { type: 'string', description: 'taskId returned by dispatch_task' },
                    nonce: { type: 'string', pattern: '^[0-9a-f]{32}$', description: '32 lowercase hex characters; deduplication key per task' },
                    code: { type: 'string', enum: ['task_notice'], description: 'Only task_notice is public' },
                    ttl_seconds: { type: 'integer', minimum: 1, maximum: 300 },
                    target: { type: 'string', enum: ['claude'], description: 'Receiver side: only claude is public (origin codex)' },
                    reply_to: { type: 'string', pattern: '^[0-9a-f]{32}$', description: 'Optional nonce of a mobile_reply of the same task being answered' }
                },
                required: ['task_id', 'nonce', 'code', 'ttl_seconds', 'target'],
                additionalProperties: false
            }
        });
        this.tools.set('ack_signal', {
            name: 'ack_signal',
            description: 'Isolated queue only (C2F_HUB_QUEUE_DIR): confirm, as the Claude receiver, an emitted and unexpired task_notice. The codex acknowledgement of a mobile_reply is reserved to the bridge. The confirmation authorizes no new work and never creates a signal.',
            inputSchema: {
                type: 'object',
                properties: {
                    task_id: { type: 'string', description: 'taskId returned by dispatch_task' },
                    nonce: { type: 'string', pattern: '^[0-9a-f]{32}$' },
                    receiver: { type: 'string', enum: ['claude'], description: 'Only claude is public; must equal the target of the signal' }
                },
                required: ['task_id', 'nonce', 'receiver'],
                additionalProperties: false
            }
        });
        this.tools.set('open_challenge', {
            name: 'open_challenge',
            description: 'Isolated queue only (C2F_HUB_QUEUE_DIR): open the single pending single-use challenge of the queue for a task. Returns the 6-character code ONCE (only its salted hash is stored) and the nonce of the mobile_reply signal emitted when the human answers "OK <CODE>". The answer is accepted only by the UserPromptSubmit hook CLI, never by a tool; the challenge authorizes no action.',
            inputSchema: {
                type: 'object',
                properties: {
                    task_id: { type: 'string', description: 'taskId returned by dispatch_task' },
                    ttl_seconds: { type: 'integer', minimum: 30, maximum: 900 }
                },
                required: ['task_id', 'ttl_seconds'],
                additionalProperties: false
            }
        });
    }
    async handleRequest(request) {
        const { id, method, params } = request;
        switch (method) {
            case 'initialize':
                return {
                    jsonrpc: '2.0',
                    id,
                    result: {
                        protocolVersion: '2024-11-05',
                        capabilities: {
                            tools: {}
                        },
                        serverInfo: {
                            name: 'conn2flow-mcp-hub',
                            version: '1.0.0'
                        }
                    }
                };
            case 'notifications/initialized':
                return { jsonrpc: '2.0' };
            case 'tools/list':
                return {
                    jsonrpc: '2.0',
                    id,
                    result: {
                        tools: Array.from(this.tools.values())
                    }
                };
            case 'tools/call': {
                const toolName = params?.name;
                const toolArgs = params?.arguments || {};
                try {
                    let contentResult;
                    if (toolName === 'c2f_run_command') {
                        contentResult = await (0, c2fCommand_js_1.executeC2fCommand)(toolArgs);
                    }
                    else if (toolName === 'dispatch_task') {
                        contentResult = await (0, dispatchTask_js_1.dispatchTask)(toolArgs);
                    }
                    else if (toolName === 'report_completion') {
                        contentResult = await (0, reportCompletion_js_1.reportCompletion)(toolArgs);
                    }
                    else if (toolName === 'approve_task') {
                        contentResult = await (0, taskQueue_js_1.approveTask)(toolArgs, (0, taskQueue_js_1.requireQueueDir)());
                    }
                    else if (toolName === 'claim_task') {
                        contentResult = await (0, taskQueue_js_1.claimTask)(toolArgs, (0, taskQueue_js_1.requireQueueDir)());
                    }
                    else if (toolName === 'query_tasks') {
                        contentResult = await (0, taskQueue_js_1.queryTasks)(toolArgs, (0, taskQueue_js_1.requireQueueDir)());
                    }
                    else if (toolName === 'emit_signal') {
                        contentResult = await (0, publicSignals_js_1.publicEmitSignal)(toolArgs, taskQueue_js_1.requireQueueDir);
                    }
                    else if (toolName === 'ack_signal') {
                        contentResult = await (0, publicSignals_js_1.publicAckSignal)(toolArgs, taskQueue_js_1.requireQueueDir);
                    }
                    else if (toolName === 'open_challenge') {
                        contentResult = await (0, challenges_js_1.openChallenge)(toolArgs, (0, taskQueue_js_1.requireQueueDir)());
                    }
                    else if (toolName === 'log_session_event') {
                        contentResult = await (0, logSessionEvent_js_1.logSessionEvent)(toolArgs);
                    }
                    else if (toolName === 'submit_skill_feedback') {
                        contentResult = await (0, skillFeedback_js_1.submitSkillFeedback)(toolArgs);
                    }
                    else if (toolName === 'list_skill_feedback') {
                        contentResult = await (0, skillFeedback_js_1.listSkillFeedback)(toolArgs);
                    }
                    else if (toolName === boardQuery_js_1.BOARD_QUERY_TOOL.name && this.boardQuery) {
                        contentResult = await this.boardQuery.query(params?.arguments);
                    }
                    else if (this.gitNotices?.tools.some(tool => tool.name === toolName)) {
                        contentResult = await this.gitNotices.call(toolName, toolArgs);
                    }
                    else {
                        return {
                            jsonrpc: '2.0',
                            id,
                            error: {
                                code: -32601,
                                message: `Tool '${toolName}' not found`
                            }
                        };
                    }
                    return {
                        jsonrpc: '2.0',
                        id,
                        result: {
                            content: [
                                {
                                    type: 'text',
                                    text: typeof contentResult === 'string' ? contentResult : JSON.stringify(contentResult, null, 2)
                                }
                            ]
                        }
                    };
                }
                catch (err) {
                    return {
                        jsonrpc: '2.0',
                        id,
                        result: {
                            isError: true,
                            content: [
                                {
                                    type: 'text',
                                    text: `Execution failed: ${err.message}`
                                }
                            ]
                        }
                    };
                }
            }
            default:
                return {
                    jsonrpc: '2.0',
                    id,
                    error: {
                        code: -32601,
                        message: `Method '${method}' not implemented`
                    }
                };
        }
    }
    /**
     * Processes one stdin line and returns the serialized response (or null for
     * notifications/blank lines). Parse errors become JSON-RPC -32700 replies.
     */
    async processLine(line) {
        if (!line.trim())
            return null;
        let request;
        try {
            request = JSON.parse(line);
        }
        catch (err) {
            return JSON.stringify({
                jsonrpc: '2.0',
                id: null,
                error: {
                    code: -32700,
                    message: `Parse error: ${err.message}`
                }
            });
        }
        const response = await this.handleRequest(request);
        if (response.id !== undefined || response.error !== undefined) {
            return JSON.stringify(response);
        }
        return null;
    }
    /**
     * Starts the stdio transport. Lines are handled through a serial queue
     * (REQ-090 / REP-011): each request finishes, and its response is written,
     * before the next line starts, so `submit_skill_feedback` followed by
     * `list_skill_feedback` on the same stdin always observes the write.
     */
    startStdio(input = process.stdin, output = process.stdout) {
        const rl = readline.createInterface({ input, terminal: false });
        let queue = Promise.resolve();
        rl.on('line', (line) => {
            queue = queue.then(async () => {
                try {
                    const serialized = await this.processLine(line);
                    if (serialized !== null)
                        output.write(serialized + '\n');
                }
                catch (err) {
                    output.write(JSON.stringify({
                        jsonrpc: '2.0',
                        id: null,
                        error: { code: -32603, message: `Internal error: ${err?.message ?? String(err)}` }
                    }) + '\n');
                }
            });
        });
        process.stderr.write('[MCP Hub] Conn2Flow MCP Server running on stdio.\n');
        return new Promise(resolve => rl.on('close', () => { void queue.then(() => resolve()); }));
    }
}
exports.McpServer = McpServer;
