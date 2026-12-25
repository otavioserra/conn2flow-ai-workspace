import { spawn } from 'node:child_process';
import * as path from 'node:path';
import * as fs from 'node:fs';

export interface C2fRunCommandArgs {
  command: string;
  args?: string[];
  repoPath?: string;
}

export interface C2fCommandResult {
  command: string;
  exitCode: number;
  stdout: string;
  stderr: string;
  durationMs: number;
  success: boolean;
}

export const CORE_ROOT_ENV = 'C2F_CORE_ROOT';

const isCoreRoot = (dir: string): boolean => fs.existsSync(path.join(dir, 'cli/c2f.php'));

/**
 * Locate the conn2flow root repository path: explicit path, C2F_CORE_ROOT, folders near the
 * working directory, the sibling of the workspace that contains this Hub, container mount.
 */
export function resolveConn2FlowRoot(customPath?: string): string {
  if (customPath && fs.existsSync(customPath)) {
    return path.resolve(customPath);
  }

  // An operator setting that is present and wrong is an error: never run another Core instead.
  const configured = process.env[CORE_ROOT_ENV];
  if (configured !== undefined) {
    if (!path.isAbsolute(configured) || !isCoreRoot(configured)) {
      throw new Error(`Invalid ${CORE_ROOT_ENV}: expected the absolute path of a conn2flow checkout with cli/c2f.php`);
    }
    return path.resolve(configured);
  }

  // Look in parent directory or adjacent folders
  const candidates = [
    path.resolve(process.cwd(), '../conn2flow'),
    path.resolve(process.cwd(), '../../conn2flow'),
    path.resolve(process.cwd(), 'conn2flow'),
    path.resolve(__dirname, '../../../../conn2flow'),
    '/workspace/conn2flow'
  ];

  for (const candidate of candidates) {
    if (isCoreRoot(candidate)) {
      return candidate;
    }
  }

  return path.resolve(process.cwd(), '../conn2flow');
}

/**
 * Execute a Conn2Flow CLI (c2f) command.
 */
export async function executeC2fCommand(args: C2fRunCommandArgs): Promise<C2fCommandResult> {
  const startTime = Date.now();
  const repoRoot = resolveConn2FlowRoot(args.repoPath);
  const cliScript = path.join(repoRoot, 'cli/c2f.php');

  const fullArgs = [cliScript, args.command, ...(args.args || [])];

  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';

    const proc = spawn('php', fullArgs, {
      cwd: repoRoot,
      env: { ...process.env, NO_COLOR: '1' }
    });

    proc.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    proc.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    proc.on('close', (code) => {
      const durationMs = Date.now() - startTime;
      resolve({
        command: `c2f ${args.command} ${(args.args || []).join(' ')}`.trim(),
        exitCode: code ?? 1,
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        durationMs,
        success: (code === 0)
      });
    });

    proc.on('error', (err) => {
      const durationMs = Date.now() - startTime;
      resolve({
        command: `c2f ${args.command}`,
        exitCode: 1,
        stdout: '',
        stderr: `Process spawn error: ${err.message}`,
        durationMs,
        success: false
      });
    });
  });
}
