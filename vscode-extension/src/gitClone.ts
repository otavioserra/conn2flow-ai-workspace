import { spawn } from 'child_process';
import { randomBytes } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

export type CloneStatus =
  | 'cloned'
  | 'cancelled'
  | 'timeout'
  | 'destination-exists'
  | 'destination-invalid'
  | 'git-missing'
  | 'failed';

export interface CloneResult {
  status: CloneStatus;
  /** Última linha útil do Git ou do sistema, sem credenciais. */
  detail?: string;
  /** Pasta temporária que não pôde ser removida. */
  leftover?: string;
}

export interface CloneRequest {
  /** Caminho absoluto do Git. */
  git: string;
  url: string;
  parent: string;
  name: string;
  signal?: AbortSignal;
  onProgress?: (line: string) => void;
  /** Tempo máximo sem nenhuma saída do Git. Cobre login ignorado e rede parada. */
  idleTimeoutMs?: number;
  env?: NodeJS.ProcessEnv;
}

/** Tempo para o operador concluir um login do gerenciador de credenciais. */
export const CLONE_IDLE_TIMEOUT_MS = 5 * 60_000;

/** Espera pelo fechamento da saída, que um processo neto pode manter aberta. */
const CLOSE_GRACE_MS = 2_000;
/** Espera pelo fim do processo depois de encerrado. */
const KILL_GRACE_MS = 10_000;

/** Variáveis que redirecionam o Git para outro repositório. */
const REPOSITORY_ENV = [
  'GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR',
  'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_NAMESPACE', 'GIT_PREFIX'
];

export function isGithubOwner(value: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(value);
}

/** Nomes de dispositivo do Windows não viram pasta, nem com extensão (`aux.txt`). */
const WINDOWS_DEVICE = /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i;

export function isRepositoryName(value: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(value) && !value.endsWith('.') && !WINDOWS_DEVICE.test(value);
}

function redact(value: string): string {
  return value.replace(/(\w+:\/\/)[^/\s@]+@/g, '$1');
}

/** `lstat` também enxerga link quebrado, que `existsSync` trata como ausente. */
function entryExists(target: string): boolean {
  try {
    fs.lstatSync(target);
    return true;
  } catch (error: any) {
    return error?.code !== 'ENOENT';
  }
}

function isDirectory(target: string): boolean {
  try {
    return fs.statSync(target).isDirectory();
  } catch {
    return false;
  }
}

function killTree(pid: number): void {
  if (process.platform === 'win32') {
    const taskkill = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe');
    spawn(taskkill, ['/PID', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }).on('error', () => {
      try { process.kill(pid); } catch { /* já terminou */ }
    });
    return;
  }
  try { process.kill(-pid, 'SIGKILL'); } catch { /* já terminou */ }
}

interface GitOutcome {
  code: number | null;
  stopped?: 'cancelled' | 'timeout';
  spawnError?: NodeJS.ErrnoException;
  lastLine: string;
}

function runClone(request: CloneRequest, target: string): Promise<GitOutcome> {
  const env: NodeJS.ProcessEnv = { ...(request.env || process.env) };
  for (const key of REPOSITORY_ENV) delete env[key];
  // Sem terminal para responder: o Git falha em vez de esperar usuário e senha.
  env.GIT_TERMINAL_PROMPT = '0';

  return new Promise(resolve => {
    let settled = false;
    let stopped: GitOutcome['stopped'];
    let lastLine = '';
    let fatalLine = '';
    let pending = '';
    let idle: NodeJS.Timeout | undefined;
    let grace: NodeJS.Timeout | undefined;

    const child = spawn(request.git, ['clone', '--progress', '--', request.url, target], {
      cwd: request.parent,
      env,
      shell: false,
      windowsHide: true,
      detached: process.platform !== 'win32',
      stdio: ['ignore', 'ignore', 'pipe']
    });

    const finish = (code: number | null, spawnError?: NodeJS.ErrnoException) => {
      if (settled) return;
      settled = true;
      clearTimeout(idle);
      clearTimeout(grace);
      request.signal?.removeEventListener('abort', cancel);
      child.stderr.destroy();
      child.unref();
      resolve({ code, stopped, spawnError, lastLine: fatalLine || lastLine });
    };
    const stop = (reason: 'cancelled' | 'timeout') => {
      if (settled || stopped) return;
      stopped = reason;
      clearTimeout(idle);
      if (child.pid === undefined) return;
      killTree(child.pid);
      grace = setTimeout(() => finish(null), KILL_GRACE_MS);
    };
    const cancel = () => stop('cancelled');
    const touch = () => {
      if (stopped || settled) return;
      clearTimeout(idle);
      idle = setTimeout(() => stop('timeout'), request.idleTimeoutMs ?? CLONE_IDLE_TIMEOUT_MS);
    };

    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk: string) => {
      touch();
      const lines = (pending + chunk).split(/[\r\n]+/);
      pending = (lines.pop() || '').slice(-4096);
      for (const raw of lines) {
        const line = redact(raw.trim()).slice(0, 500);
        if (!line) continue;
        lastLine = line;
        if (/^(?:fatal|error):/i.test(line) && !fatalLine) fatalLine = line;
        request.onProgress?.(line);
      }
    });
    child.on('error', error => {
      // `error` também é emitido quando o encerramento falha; só a partida sem pid é definitiva.
      if (child.pid === undefined) finish(null, error);
    });
    child.on('exit', code => {
      clearTimeout(idle);
      clearTimeout(grace);
      grace = setTimeout(() => finish(code), CLOSE_GRACE_MS);
    });
    child.on('close', code => {
      if (!fatalLine && pending.trim()) lastLine = redact(pending.trim()).slice(0, 500);
      finish(code);
    });

    request.signal?.addEventListener('abort', cancel, { once: true });
    touch();
    if (request.signal?.aborted) cancel();
  });
}

async function removeOwn(target: string): Promise<string | undefined> {
  try {
    await fs.promises.rm(target, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    return undefined;
  } catch {
    return target;
  }
}

/** Antivírus e sincronizadores seguram arquivos recém-criados por instantes no Windows. */
async function renameWithRetry(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await fs.promises.rename(from, to);
      return;
    } catch (error: any) {
      if (attempt >= 8 || !['EPERM', 'EACCES', 'EBUSY'].includes(error?.code) || entryExists(to)) throw error;
      await new Promise(resolve => setTimeout(resolve, 150 * attempt));
    }
  }
}

/**
 * Clona um repositório e só devolve `cloned` depois de confirmar o resultado.
 *
 * O Git grava em uma pasta temporária ao lado do destino, renomeada no fim. Uma
 * clonagem interrompida nunca aparece como repositório presente, e a limpeza
 * só alcança a pasta criada aqui.
 */
export async function cloneRepository(request: CloneRequest): Promise<CloneResult> {
  if (request.signal?.aborted) return { status: 'cancelled' };
  if (!isRepositoryName(request.name) || !path.isAbsolute(request.parent) || !isDirectory(request.parent)) {
    return { status: 'destination-invalid', detail: request.parent };
  }
  const destination = path.join(request.parent, request.name);
  if (entryExists(destination)) return { status: 'destination-exists', detail: destination };

  const temporary = path.join(request.parent, `.c2f${randomBytes(4).toString('hex')}`);
  const discard = async (result: CloneResult): Promise<CloneResult> => {
    const leftover = await removeOwn(temporary);
    return leftover ? { ...result, leftover } : result;
  };

  let outcome: GitOutcome;
  try {
    outcome = await runClone(request, temporary);
  } catch (error: any) {
    return await discard({ status: 'failed', detail: String(error?.message || error) });
  }
  if (outcome.spawnError) {
    const missing = outcome.spawnError.code === 'ENOENT';
    return await discard({ status: missing ? 'git-missing' : 'failed', detail: outcome.spawnError.message });
  }
  if (outcome.stopped) return await discard({ status: outcome.stopped, detail: outcome.lastLine });
  if (outcome.code !== 0) {
    return await discard({ status: 'failed', detail: outcome.lastLine || `git: ${outcome.code}` });
  }
  if (!isDirectory(path.join(temporary, '.git'))) {
    return await discard({ status: 'failed', detail: outcome.lastLine || 'git: .git' });
  }
  if (entryExists(destination)) return await discard({ status: 'destination-exists', detail: destination });
  try {
    await renameWithRetry(temporary, destination);
  } catch (error: any) {
    return await discard({ status: 'failed', detail: String(error?.message || error) });
  }
  return { status: 'cloned' };
}
