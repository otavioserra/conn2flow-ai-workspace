import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { createHash } from 'crypto';
import { ProjectsManager } from './projectsManager';
import { buildRepositoryRootCandidates, inferScopeIdFromWorkspace } from '../repositoryLocator';
import { inspectMemoryState, isDirectory, isSamePath, MEMORY_DIRECTORY, MemoryState, stripMemoryPrefix } from '../memoryScopePolicy';
import { LocalizationManager } from './localizationManager';
import {
  DEFAULT_SCOPE_ID,
  PREFERENCE_KEYS,
  PREFERENCE_SECTION,
  recognizeScopeId,
  resolvePersistedPreference
} from '../workspacePreferencesPolicy';

export interface SddScope {
  id: string; // 'core' | 'ai-workspace' | 'project:<id>' | 'folder:<nome>#<hash do caminho>'
  label: string;
  description: string;
  /** Raiz do projeto, escolhida antes de verificar a memória. */
  root: string;
  state: MemoryState;
  /** `memory/` da raiz, ou vazio quando o estado não é `ready`. */
  sddPath: string;
}

export class SddScopeManager {
  private static _currentScopeId: string = 'core';
  /** `false` enquanto o escopo é só inferido, sem escolha do operador. */
  private static _explicit = false;
  private static storage: vscode.Memento | undefined;
  private static readonly storageKey = 'conn2flow.sdd.scopeId';

  /**
   * Precedência de restauração (REQ-049 / BATCH-051): `settings.json` primeiro,
   * `workspaceState` legado em seguida — migrando workspaces já em uso — e por
   * fim a inferência a partir das pastas abertas.
   */
  public static initialize(context: vscode.ExtensionContext): void {
    this.storage = context.workspaceState;
    const workspacePaths = vscode.workspace.workspaceFolders?.map(folder => folder.uri.fsPath) || [];

    const settings = vscode.workspace.getConfiguration(PREFERENCE_SECTION).get<string>(PREFERENCE_KEYS.scopeId);
    const workspaceState = this.storage.get<string>(this.storageKey);

    this._explicit = [settings, workspaceState].some(value => recognizeScopeId(value) !== undefined);
    this._currentScopeId = resolvePersistedPreference(
      {
        settings,
        workspaceState,
        inferred: inferScopeIdFromWorkspace(workspacePaths)
      },
      recognizeScopeId,
      DEFAULT_SCOPE_ID
    );
  }

  public static getCurrentScopeId(): string {
    return this._currentScopeId;
  }

  public static getScopeLabel(): string {
    return this.getCurrentScope().label;
  }

  /** Projetos sem `memory/` continuam listados, para receberem a orientação do seu estado. */
  public static getAvailableScopes(): SddScope[] {
    const scopes: SddScope[] = [
      this.buildScope('core', '🏛️ Core (Sistema)', 'conn2flow', this.findRepoRoot('conn2flow'))
    ];

    // Projetos Satélites do environment.json
    for (const proj of ProjectsManager.getProjectsList()) {
      const root = this.findProjectRoot(proj.id, proj.path);
      if (root) scopes.push(this.buildScope(`project:${proj.id}`, `🚀 Projeto: ${proj.name}`, proj.id, root));
    }

    const aiRoot = this.findRepoRoot('conn2flow-ai-workspace');
    if (aiRoot) scopes.push(this.buildScope('ai-workspace', '📚 AI Workspace Hub', 'conn2flow-ai-workspace', aiRoot));

    // Pastas abertas que nenhum escopo acima representa.
    for (const folder of vscode.workspace.workspaceFolders || []) {
      const root = folder.uri.fsPath;
      if (scopes.some(scope => scope.root && isSamePath(scope.root, root))) continue;
      scopes.push(this.buildScope(this.folderScopeId(folder.name, root), `📁 ${folder.name}`, folder.name, root));
    }

    return scopes;
  }

  /**
   * A escolha do operador nunca é trocada: se o projeto não está acessível, o
   * escopo é devolvido como indisponível. Só um escopo inferido cede lugar ao
   * projeto que está de fato aberto.
   */
  public static getCurrentScope(): SddScope {
    const scopes = this.getAvailableScopes();
    const found = scopes.find(s => s.id === this._currentScopeId);
    if (this._explicit) {
      const name = this._currentScopeId.replace(/^folder:(.+)#[0-9a-f]{8}$/, '$1');
      return found || this.buildScope(this._currentScopeId, name, name, undefined);
    }

    const open = (vscode.workspace.workspaceFolders || [])
      .map(folder => scopes.find(scope => scope.root && isSamePath(scope.root, folder.uri.fsPath)))
      .filter((scope): scope is SddScope => !!scope);
    if (found && open.some(scope => isSamePath(scope.root, found.root))) return found;
    return open.find(scope => scope.state === 'ready') || open[0] || found || scopes[0];
  }

  /** O hash impede que uma pasta homônima herde a escolha, sem gravar o caminho da máquina. */
  private static folderScopeId(name: string, root: string): string {
    const resolved = path.resolve(root);
    const key = process.platform === 'win32' ? resolved.toLowerCase() : resolved;
    return `folder:${name}#${createHash('sha256').update(key).digest('hex').slice(0, 8)}`;
  }

  /** `memory/` do escopo ativo; `undefined` sem procurar em outro projeto. */
  public static getActiveSddRoot(): string | undefined {
    return this.getCurrentScope().sddPath || undefined;
  }

  /** Como `getActiveSddRoot`, orientando o operador quando a memória não está pronta. */
  public static requireActiveRoot(): string | undefined {
    const scope = this.getCurrentScope();
    if (scope.state === 'ready') return scope.sddPath;
    this.warnState(scope.state, scope.label, scope.root);
    return undefined;
  }

  public static warnState(state: Exclude<MemoryState, 'ready'>, scope: string, root: string): void {
    const key = state === 'legacy' ? 'sdd.legacyOnly' : state === 'missing' ? 'sdd.folderMissing' : 'sdd.scopeUnavailable';
    vscode.window.showWarningMessage(LocalizationManager.t(key, { scope, root }));
  }

  public static resolveSddFile(relativePathInSdd: string): string | undefined {
    const memoryRoot = this.getActiveSddRoot();
    if (!memoryRoot) return undefined;
    const full = path.join(memoryRoot, stripMemoryPrefix(relativePathInSdd));
    return fs.existsSync(full) ? full : undefined;
  }

  private static buildScope(id: string, label: string, name: string, root: string | undefined): SddScope {
    const state = inspectMemoryState(root);
    return {
      id,
      label,
      description: state === 'ready' ? `${name}/${MEMORY_DIRECTORY}` : `${name} · ${LocalizationManager.t(`sdd.state.${state}`)}`,
      root: root || '',
      state,
      sddPath: root && state === 'ready' ? path.join(root, MEMORY_DIRECTORY) : ''
    };
  }

  public static async selectScope(onChanged?: () => void): Promise<void> {
    const scopes = this.getAvailableScopes();
    const targetProject = ProjectsManager.getTargetProject();
    const activeId = this.getCurrentScope().id;

    const items: vscode.QuickPickItem[] = scopes.map(s => {
      const isActive = s.id === activeId;
      const isTarget = s.id === `project:${targetProject}`;
      let extra = '';
      if (isActive) extra = ' ● ATIVO';
      if (isTarget) extra += ' (Projeto Alvo Atual)';

      return {
        label: `${s.label}${extra}`,
        description: s.description,
        detail: s.id
      };
    });

    const sel = await vscode.window.showQuickPick(items, {
      placeHolder: LocalizationManager.t('sdd.scopePrompt')
    });

    if (sel && sel.detail) {
      this._currentScopeId = sel.detail;
      this._explicit = true;
      await this.storage?.update(this.storageKey, this._currentScopeId);
      await this.persistScopeSetting(this._currentScopeId);
      const chosen = scopes.find(s => s.id === sel.detail);
      vscode.window.setStatusBarMessage(LocalizationManager.t('sdd.scopeChanged', { scope: chosen?.label || sel.detail }), 2500);
      if (onChanged) {
        onChanged();
      }
    }
  }

  /** Espelha o escopo ativo em `settings.json` para sobreviver ao reload. */
  private static async persistScopeSetting(scopeId: string): Promise<void> {
    const config = vscode.workspace.getConfiguration(PREFERENCE_SECTION);
    const target = vscode.workspace.workspaceFolders?.length
      ? vscode.ConfigurationTarget.Workspace
      : vscode.ConfigurationTarget.Global;

    try {
      await config.update(PREFERENCE_KEYS.scopeId, scopeId, target);
    } catch {
      // workspaceState permanece como fallback
    }
  }

  /** Primeira raiz candidata existente; o estado da memória é avaliado depois. */
  private static findRepoRoot(repoName: string): string | undefined {
    const folders = vscode.workspace.workspaceFolders || [];
    return buildRepositoryRootCandidates(folders.map(folder => folder.uri.fsPath), repoName).find(isDirectory);
  }

  private static findProjectRoot(projectId: string, projPathConfig?: string): string | undefined {
    const candidates: string[] = [];

    if (projPathConfig) {
      let clean = projPathConfig;
      clean = clean.replace(/^\/([a-zA-Z])\//, '$1:/');
      clean = clean.replace(/[/\\]gestor(?:-distribuido)?[/\\]?$/, '');
      candidates.push(path.resolve(clean));
    }

    for (const folder of vscode.workspace.workspaceFolders || []) {
      candidates.push(path.join(folder.uri.fsPath, '..', projectId));
      candidates.push(path.join(folder.uri.fsPath, 'projects', projectId));
      candidates.push(path.join(folder.uri.fsPath, projectId));
    }

    return candidates.find(isDirectory);
  }
}
