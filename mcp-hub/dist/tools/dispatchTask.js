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
exports.dispatchTask = dispatchTask;
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const taskQueue_js_1 = require("./taskQueue.js");
/**
 * Dispatch a new task to the orchestration queue with 3-tier autonomy support.
 * With C2F_HUB_QUEUE_DIR set, the task goes to the isolated correlated queue and
 * <workspaceRoot>/tasks is never touched.
 */
async function dispatchTask(args, workspaceRoot = path.resolve(__dirname, '../../../')) {
    const queueDir = (0, taskQueue_js_1.resolveQueueDir)();
    if (queueDir) {
        return (0, taskQueue_js_1.queueDispatch)(args, queueDir);
    }
    const mode = args.mode || 'supervised';
    const priority = args.priority || 'normal';
    const now = new Date().toISOString();
    const taskId = `task-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const executionToken = `tok_${Buffer.from(`${taskId}:${args.req_id}`).toString('base64url')}`;
    const taskDir = path.join(workspaceRoot, 'tasks');
    if (!fs.existsSync(taskDir)) {
        fs.mkdirSync(taskDir, { recursive: true });
    }
    const record = {
        taskId,
        reqId: args.req_id,
        repo: args.repo,
        mode,
        priority,
        prompt: args.prompt,
        createdAt: now,
        status: 'dispatched',
        executionToken
    };
    const taskFile = path.join(taskDir, `${args.req_id}.json`);
    fs.writeFileSync(taskFile, JSON.stringify(record, null, 2), 'utf-8');
    return record;
}
