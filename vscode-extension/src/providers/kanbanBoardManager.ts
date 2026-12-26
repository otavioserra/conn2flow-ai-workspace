import { execFile } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { findExecutable } from '../executableLocator';
import {
  buildCardPrompt,
  describeBoardError,
  isSafeArtifactPath,
  KanbanBoard,
  KanbanCard,
  KanbanErrorCode,
  parseBoard,
  parsePromptMetadata
} from '../kanbanBoardPolicy';
import { buildMddEnv } from '../mddHubPolicy';
import { inspectMemoryState, MEMORY_DIRECTORY } from '../memoryScopePolicy';
import { resolveMddExecutable } from '../projectConflictsPolicy';
import { LocalizationManager } from './localizationManager';
import { SddScopeManager } from './sddScopeManager';
import { WorkspaceLocator } from './workspaceLocator';

export const BOARD_TIMEOUT_MS = 60000;
const MAX_OUTPUT_BYTES = 32 * 1024 * 1024;

export interface KanbanSnapshot {
  board: KanbanBoard;
  /** Raiz real de cada `project_id`. Projeto sem raiz conferida não abre arquivo nem gera prompt. */
  roots: ReadonlyMap<string, string>;
  /** Raízes pedidas que não puderam ser lidas. */
  skippedRoots: string[];
}

export type KanbanLoadResult =
  | { state: 'ready'; snapshot: KanbanSnapshot }
  | { state: 'error'; code: KanbanErrorCode; message: string; detail?: string };

export class KanbanReadError extends Error {
  constructor(public readonly code: KanbanErrorCode, public readonly detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
  }
}

/** Raiz real (sem atalhos e na grafia do disco) de um projeto com `memory/`. */
export function resolveBoardRoot(root: string | undefined): string | undefined {
  if (!root || !path.isAbsolute(root) || inspectMemoryState(root) !== 'ready') return undefined;
  try {
    return fs.realpathSync.native(root);
  } catch {
    return undefined;
  }
}

/** `child` estritamente dentro de `parent`. Com `path.win32`, caixa e separador não importam. */
export function isInsideRoot(parent: string, child: string, api: path.PlatformPath = path): boolean {
  const relative = api.relative(parent, child);
  return relative !== '' && !api.isAbsolute(relative) && relative.split(/[\\/]/)[0] !== '..';
}

/**
 * Caminho absoluto do artefato, ou `undefined`. O texto precisa seguir o contrato e o
 * arquivo real, depois de resolver links e junctions, precisa ser um `.md` dentro de
 * `memory/`, com a própria `memory/` dentro da raiz.
 */
export function resolveBoardArtifact(root: string, relativePath: unknown): string | undefined {
  const realRoot = resolveBoardRoot(root);
  if (!realRoot || !isSafeArtifactPath(relativePath)) return undefined;
  const memory = path.join(realRoot, MEMORY_DIRECTORY);
  const file = path.join(memory, ...relativePath.split(/[\\/]/));
  if (!isInsideRoot(memory, file)) return undefined;
  try {
    const realMemory = fs.realpathSync.native(memory);
    const real = fs.realpathSync.native(file);
    return isInsideRoot(realRoot, realMemory) && isInsideRoot(realMemory, real) && /\.md$/i.test(real) && fs.statSync(real).isFile() ? real : undefined;
  } catch {
    return undefined;
  }
}

/** Executável absoluto do `mdd`: um nome solto seria procurado antes na pasta de trabalho no Windows. */
export function locateMdd(matrix: string | undefined, configured: string | undefined): string | undefined {
  const command = resolveMddExecutable(matrix, configured);
  if (path.isAbsolute(command)) return fs.existsSync(command) ? command : undefined;
  return /[\\/]/.test(command) ? undefined : findExecutable(command.replace(/\.exe$/i, ''));
}

/** Última linha útil da saída de erro, sem as molduras e cores do terminal. */
function lastLine(output: string): string {
  const lines = output.replace(/\u001b\[[0-9;]*m/g, '').replace(/[\u2500-\u257f]/g, ' ').split(/\r?\n/).map(line => line.trim());
  return (lines.filter(Boolean).pop() || '').slice(0, 300);
}

/**
 * Executa o `mdd` com argumentos explícitos, sem shell, e devolve o JSON decodificado.
 * No Windows o `mdd.exe` é um lançador: encerrá-lo no timeout encerra também o Python filho.
 */
export function runBoardCommand(command: string, args: string[], cwd: string, timeoutMs = BOARD_TIMEOUT_MS): Promise<unknown> {
  return new Promise((resolve, reject) => execFile(command, args, {
    cwd, windowsHide: true, shell: false, encoding: 'utf8', maxBuffer: MAX_OUTPUT_BYTES,
    timeout: timeoutMs, killSignal: 'SIGKILL', env: { ...buildMddEnv(), NO_COLOR: '1' }
  }, (error, stdout, stderr) => {
    if (error) {
      // `killed` sem código é o timeout; o limite de saída também encerra, mas traz código próprio.
      if (error.killed && !error.code) return reject(new KanbanReadError('timeout'));
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return reject(new KanbanReadError('mdd-missing'));
      if (/No such command/i.test(stderr)) return reject(new KanbanReadError('mdd-outdated'));
      return reject(new KanbanReadError('command-failed', lastLine(stderr) || lastLine(error.message)));
    }
    try {
      resolve(JSON.parse(stdout.replace(/^\uFEFF/, '')));
    } catch {
      reject(new KanbanReadError('invalid-json'));
    }
  }));
}

/**
 * Leitura do quadro para a extensão. Só consulta: nenhuma operação daqui grava em
 * `memory/`, e abrir arquivo ou copiar o prompt cabe a quem chama. As ações recebem o
 * `card_id` da última leitura, nunca um caminho vindo da tela.
 */
export class KanbanBoardManager {
  private static snapshot: KanbanSnapshot | undefined;
  private static sequence = 0;

  /** Raiz do escopo MDD ativo; `undefined` quando a memória não está pronta. */
  public static getActiveRoot(): string | undefined {
    const scope = SddScopeManager.getCurrentScope();
    return scope.state === 'ready' ? resolveBoardRoot(scope.root) : undefined;
  }

  /**
   * Raízes dos projetos conhecidos, com a ativa primeiro. As que não têm `memory/` pronta também vêm:
   * `load` as devolve em `skippedRoots`, para o quadro dizer o que ficou de fora. O Core é listado
   * mesmo sem ser um projeto do operador, então só conta quando está pronto ou é o escopo ativo.
   */
  public static getKnownRoots(): string[] {
    const active = SddScopeManager.getCurrentScope();
    const scopes = SddScopeManager.getAvailableScopes().filter(scope => scope.state === 'ready' || scope.id !== 'core');
    return this.uniqueRoots([active, ...scopes].map(scope => resolveBoardRoot(scope.root) ?? scope.root));
  }

  /** Última leitura bem-sucedida. Uma falha posterior não a apaga. */
  public static getSnapshot(): KanbanSnapshot | undefined {
    return this.snapshot;
  }

  /** Nunca rejeita: toda falha volta como estado de erro com mensagem pronta para a tela. */
  public static async load(requested?: readonly string[], timeoutMs = BOARD_TIMEOUT_MS): Promise<KanbanLoadResult> {
    const sequence = ++this.sequence;
    try {
      const snapshot = await this.read(requested, timeoutMs);
      // Duas leituras simultâneas: a pedida por último prevalece, mesmo que a outra termine depois.
      if (sequence === this.sequence) this.snapshot = snapshot;
      return { state: 'ready', snapshot };
    } catch (error) {
      const known = error instanceof KanbanReadError ? error
        : new KanbanReadError('command-failed', lastLine(error instanceof Error ? error.message : String(error)));
      return {
        state: 'error',
        code: known.code,
        message: describeBoardError(known.code, LocalizationManager.currentLocale),
        ...(known.detail ? { detail: known.detail } : {})
      };
    }
  }

  /** Arquivo do card na última leitura, já validado; `undefined` se não puder ser aberto. */
  public static resolveArtifact(cardId: string): string | undefined {
    const found = this.find(cardId);
    return found && resolveBoardArtifact(found.root, found.card.sourcePath);
  }

  /** Prompt do card na última leitura, com topologia, autonomia e branch lidas da requisição. */
  public static buildPrompt(cardId: string): string | undefined {
    const found = this.find(cardId);
    if (!found) return undefined;
    const { card, root, snapshot } = found;
    const request = resolveBoardArtifact(root, card.requestPath);
    let metadata = {};
    try {
      if (request) metadata = parsePromptMetadata(fs.readFileSync(request, 'utf8'));
    } catch {
      // Requisição ilegível: o prompt sai com os campos "conforme a requisição".
    }
    const branch = snapshot.board.projects.find(project => project.id === card.projectId)?.branch;
    return buildCardPrompt(card, { repository: path.basename(root), root, branch, ...metadata }, LocalizationManager.currentLocale);
  }

  private static find(cardId: string): { card: KanbanCard; root: string; snapshot: KanbanSnapshot } | undefined {
    const snapshot = this.snapshot;
    const card = snapshot?.board.cards.find(item => item.cardId === cardId);
    const root = card && snapshot?.roots.get(card.projectId);
    return snapshot && card && root ? { card, root, snapshot } : undefined;
  }

  private static uniqueRoots(roots: ReadonlyArray<string | undefined>): string[] {
    const unique = new Map<string, string>();
    // O `mdd board` também descarta a raiz repetida sem diferenciar caixa.
    for (const root of roots) if (root && !unique.has(root.toLowerCase())) unique.set(root.toLowerCase(), root);
    return [...unique.values()];
  }

  private static async read(requested: readonly string[] | undefined, timeoutMs: number): Promise<KanbanSnapshot> {
    if (!vscode.workspace.isTrusted) throw new KanbanReadError('untrusted-workspace');
    const roots = this.uniqueRoots(requested ? requested.map(resolveBoardRoot) : [this.getActiveRoot()]);
    if (!roots.length) throw new KanbanReadError('invalid-root');
    const skippedRoots = (requested || []).filter(root => !resolveBoardRoot(root));

    const command = locateMdd(WorkspaceLocator.getAiWorkspaceRoot(), vscode.workspace.getConfiguration('conn2flow').get<string>('mddExecutable'));
    if (!command) throw new KanbanReadError('mdd-missing');
    const raw = await runBoardCommand(command, ['board', '--json', ...roots.flatMap(root => ['--path', root])], roots[0], timeoutMs);
    const parsed = parseBoard(raw);
    if (!parsed.ok) throw new KanbanReadError('incompatible-contract', parsed.reason);
    return { board: parsed.board, roots: this.mapRoots(parsed.board, roots), skippedRoots };
  }

  /** `projects[]` segue a ordem dos `--path`; o nome da pasta confere cada par. */
  private static mapRoots(board: KanbanBoard, roots: readonly string[]): Map<string, string> {
    const mapped = new Map<string, string>();
    if (board.projects.length !== roots.length) return mapped;
    board.projects.forEach((project, index) => {
      if (project.name.toLowerCase() === path.basename(roots[index]).toLowerCase()) mapped.set(project.id, roots[index]);
    });
    return mapped;
  }
}
