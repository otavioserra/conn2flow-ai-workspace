import * as fs from 'node:fs';
import * as path from 'node:path';
import { queueDispatch, resolveQueueDir, type QueueDispatchResult } from './taskQueue.js';

export interface DispatchTaskArgs {
  repo: string;
  req_id: string;
  prompt: string;
  mode?: 'supervised' | 'live_autonomous' | 'headless_autonomous';
  priority?: 'normal' | 'high';
  /** Isolated queue only (C2F_HUB_QUEUE_DIR): project of the correlation key; defaults to repo. */
  project?: string;
  /** Isolated queue only: batch of the correlation key (required there). */
  batch_id?: string;
  /** Isolated queue only: attempt number, default 1; N > 1 needs attempt N - 1 failed. */
  attempt?: number;
}

export interface TaskRecord {
  taskId: string;
  reqId: string;
  repo: string;
  mode: 'supervised' | 'live_autonomous' | 'headless_autonomous';
  priority: 'normal' | 'high';
  prompt: string;
  createdAt: string;
  status: 'dispatched' | 'running' | 'completed' | 'failed';
  executionToken: string;
  completedAt?: string;
}

/**
 * Dispatch a new task to the orchestration queue with 3-tier autonomy support.
 * With C2F_HUB_QUEUE_DIR set, the task goes to the isolated correlated queue and
 * <workspaceRoot>/tasks is never touched.
 */
export async function dispatchTask(
  args: DispatchTaskArgs,
  workspaceRoot = path.resolve(__dirname, '../../../')
): Promise<TaskRecord | QueueDispatchResult> {
  const queueDir = resolveQueueDir();
  if (queueDir) {
    return queueDispatch(args, queueDir);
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

  const record: TaskRecord = {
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
