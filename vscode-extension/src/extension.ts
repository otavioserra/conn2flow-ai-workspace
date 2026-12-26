import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { Conn2FlowTreeProvider } from './providers/conn2flowTreeProvider';
import { ModesManager } from './providers/modesManager';
import { ProjectsManager } from './providers/projectsManager';
import { customActionImpact, CustomActionsManager } from './providers/customActionsManager';
import { LogFollowManager } from './providers/logFollowManager';
import { AgentBridgeManager } from './providers/agentBridgeManager';
import { SddViewModeManager } from './providers/sddViewModeManager';
import { SddBrowserManager } from './providers/sddBrowserManager';
import { SddScopeManager } from './providers/sddScopeManager';
import { isScopedMemoryPath } from './memoryScopePolicy';
import { GardeningManager } from './providers/gardeningManager';
import { ShellHelper } from './providers/shellHelper';
import { findExecutable } from './executableLocator';
import { LocalizationManager } from './providers/localizationManager';
import { CommandRunner, CommandImpact, CommandRequest } from './providers/commandRunner';
import { CoreCliCall, coreCliRequest } from './providers/coreCli';
import { reviewDistribution } from './providers/skillDistribution';
import { WorkspaceLocator } from './providers/workspaceLocator';
import { BacklogManager } from './providers/backlogManager';
import { ReleaseManager } from './providers/releaseManager';
import { HubTaskWatcher } from './providers/hubTaskWatcher';
import { ProjectConflictsManager } from './providers/projectConflictsManager';
import { MddConflictsManager } from './providers/mddConflictsManager';
import { MddHubManager } from './providers/mddHubManager';
import { MddHubTreeItem, MddHubTreeProvider } from './providers/mddHubTreeProvider';
import { MddServerId } from './mddHubPolicy';
import { KanbanBoardPanel } from './providers/kanbanBoardPanel';
import { MddBootstrapManager } from './providers/mddBootstrapManager';
import { MddRemoteSyncManager } from './providers/mddRemoteSyncManager';
import { REMOTE_SKILLS_COMMAND } from './mddRemoteSyncPolicy';
import {
  getPreviewCloseReason,
  isTargetMpePreview,
  MPE_VIEW_TYPE,
  PreviewTabDescriptor,
  runPreviewLifecycle,
  shouldRedirectMarkdownSourceToPreview
} from './markdownPreviewPolicy';
import { collectMarkdownDocuments, DocumentationRoot } from './documentationSearchPolicy';
import { buildVmLogCommand, describeVmConnection, VmLogName } from './vmDiagnosticsPolicy';

let dockerStatusBarItem: vscode.StatusBarItem;
let sddStatusBarItem: vscode.StatusBarItem;
let modesStatusBarItem: vscode.StatusBarItem;

export function activate(context: vscode.ExtensionContext) {
  SddScopeManager.initialize(context);
  SddViewModeManager.initialize(context);
  GardeningManager.initialize(context);
  ReleaseManager.initialize(context);
  const hubWatcher = HubTaskWatcher.initialize(context, () => refreshAll());
  context.subscriptions.push(hubWatcher);
  let refreshAll = () => undefined;
  const treeProvider = new Conn2FlowTreeProvider(context);
  const commandRunner = new CommandRunner();
  vscode.window.registerTreeDataProvider('conn2flow-explorer', treeProvider);

  // MDD Hub & Skills Control (REQ-090): visual client of mdd-client and conn2flow-hub.
  context.subscriptions.push(MddHubManager.initialize(context));
  let remoteSync: MddRemoteSyncManager | undefined;
  const mddHubTreeProvider = new MddHubTreeProvider(() => remoteSync?.pendingUpdates() ?? 0);
  const mddHubView = vscode.window.createTreeView('conn2flow-mdd-hub', { treeDataProvider: mddHubTreeProvider });
  const resolveServer = async (item?: MddHubTreeItem): Promise<MddServerId | undefined> =>
    item?.serverId || await MddHubManager.pickServer(LocalizationManager.t('mddHub.selectServer'));
  const runServerAction = async (item: MddHubTreeItem | undefined, action: (id: MddServerId) => Promise<void>) => {
    const id = await resolveServer(item);
    if (!id) return;
    const running = action(id);
    mddHubTreeProvider.repaint();
    await running;
    await mddHubTreeProvider.refresh();
  };
  // Visible progress on the view (and in the status bar) so Refresh/Toggle never look frozen.
  const withHubProgress = (title: string) => vscode.window.withProgress(
    { location: { viewId: 'conn2flow-mdd-hub' }, title },
    () => vscode.window.withProgress({ location: vscode.ProgressLocation.Window, title }, () => mddHubTreeProvider.refresh())
  );
  context.subscriptions.push(
    mddHubView,
    vscode.commands.registerCommand(REMOTE_SKILLS_COMMAND, () => remoteSync?.runManual()),
    vscode.commands.registerCommand('conn2flow.mddHub.refresh', async () => {
      await withHubProgress(LocalizationManager.t('mddHub.refreshing'));
      vscode.window.setStatusBarMessage(LocalizationManager.t('mddHub.refreshed', { count: String(MddHubManager.getFeedback().length) }), 4000);
    }),
    vscode.commands.registerCommand('conn2flow.mddHub.start', (item?: MddHubTreeItem) => runServerAction(item, id => MddHubManager.start(id))),
    vscode.commands.registerCommand('conn2flow.mddHub.stop', (item?: MddHubTreeItem) => runServerAction(item, id => MddHubManager.stop(id))),
    vscode.commands.registerCommand('conn2flow.mddHub.restart', (item?: MddHubTreeItem) => runServerAction(item, id => MddHubManager.restart(id))),
    vscode.commands.registerCommand('conn2flow.mddHub.triageFeedback', async (item?: MddHubTreeItem) => {
      if (await MddHubManager.triage(item?.feedback)) await mddHubTreeProvider.refresh();
    }),
    vscode.commands.registerCommand('conn2flow.mddHub.openFeedback', async (item?: MddHubTreeItem) => {
      if (item?.feedback) await MddHubManager.open(item.feedback);
    }),
    vscode.commands.registerCommand('conn2flow.mddHub.toggleGithub', async () => {
      await MddHubManager.toggleGithub();
      const state = LocalizationManager.t(MddHubManager.includeGithub() ? 'mddHub.githubStateOn' : 'mddHub.githubStateOff');
      vscode.window.setStatusBarMessage(LocalizationManager.t('mddHub.githubToggling', { state }), 4000);
      mddHubTreeProvider.repaint();
      await withHubProgress(LocalizationManager.t('mddHub.githubToggling', { state }));
      vscode.window.setStatusBarMessage(LocalizationManager.t('mddHub.githubToggled', {
        state, count: String(MddHubManager.getFeedback().length)
      }), 5000);
    }),
    vscode.commands.registerCommand('conn2flow.mdd.openKanbanBoard', () => KanbanBoardPanel.show()),
    vscode.commands.registerCommand('conn2flow.mdd.initProject', async () => {
      if (await MddBootstrapManager.initializeProject()) {
        refreshAll();
        await mddHubTreeProvider.refresh();
      }
    })
  );

  // Status Bar Items
  dockerStatusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  dockerStatusBarItem.command = 'conn2flow.docker.status';
  context.subscriptions.push(dockerStatusBarItem);

  sddStatusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 99);
  sddStatusBarItem.command = 'conn2flow.sdd.openCurrent';
  context.subscriptions.push(sddStatusBarItem);

  modesStatusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 98);
  modesStatusBarItem.command = 'conn2flow.modes.selectAutonomy';
  context.subscriptions.push(modesStatusBarItem);

  refreshAll = () => {
    treeProvider.refresh();
    updateStatusBar();
    GardeningManager.checkAndNotify();
  };

  LocalizationManager.initialize(context, () => {
    refreshAll();
    mddHubView.title = LocalizationManager.t('view.mddHub');
    mddHubTreeProvider.repaint();
    void mddHubTreeProvider.refresh();
  });
  remoteSync = new MddRemoteSyncManager(context.workspaceState, () => mddHubTreeProvider.repaint());
  context.subscriptions.push(remoteSync);
  mddHubView.title = LocalizationManager.t('view.mddHub');
  void mddHubTreeProvider.refresh();
  refreshAll();
  context.subscriptions.push(
    ProjectsManager.onTargetProjectChanged(() => updateStatusBar()),
    vscode.workspace.onDidChangeConfiguration(event => {
      if (event.affectsConfiguration('conn2flow.projects.activeId')) updateStatusBar();
      // Registrado depois do LocalizationManager: o idioma novo já está em vigor aqui.
      if (event.affectsConfiguration('conn2flow.language')) KanbanBoardPanel.repaint();
      if (event.affectsConfiguration('conn2flow.projectDomain')) refreshAll();
    })
  );

  const managedPreviewStateKey = 'conn2flow.sdd.managedMpePreviewPath';
  let managedMpePreviewPath = context.workspaceState.get<string>(managedPreviewStateKey);
  let managedNativePreviewTab: vscode.Tab | undefined;

  const describeTab = (tab: vscode.Tab): PreviewTabDescriptor => {
    if (tab.input instanceof vscode.TabInputText) {
      return { kind: 'text', uriPath: tab.input.uri.fsPath };
    }
    if (tab.input instanceof vscode.TabInputCustom) {
      return {
        kind: 'custom',
        uriPath: tab.input.uri.fsPath,
        viewType: tab.input.viewType
      };
    }
    return { kind: 'other' };
  };

  const closeTabsForPreview = async (
    targetUri: vscode.Uri,
    reasons: ReadonlySet<'target-source' | 'managed-preview'>
  ): Promise<void> => {
    const tabsToClose: vscode.Tab[] = [];

    for (const group of vscode.window.tabGroups.all) {
      for (const tab of group.tabs) {
        const reason = getPreviewCloseReason(describeTab(tab), targetUri.fsPath, managedMpePreviewPath);
        if (reason && reasons.has(reason)) {
          tabsToClose.push(tab);
        }
      }
    }

    if (tabsToClose.length > 0) {
      await vscode.window.tabGroups.close(tabsToClose, true);
    }
  };

  const waitForMpePreview = async (targetUri: vscode.Uri): Promise<boolean> => {
    for (let attempt = 0; attempt < 10; attempt++) {
      const found = vscode.window.tabGroups.all.some(group =>
        group.tabs.some(tab => tab.isActive && isTargetMpePreview(describeTab(tab), targetUri.fsPath))
      );
      if (found) {
        return true;
      }
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    return false;
  };

  const closeManagedNativePreview = async (): Promise<void> => {
    if (!managedNativePreviewTab) return;
    const stillOpen = vscode.window.tabGroups.all.some(group => group.tabs.includes(managedNativePreviewTab!));
    if (stillOpen) await vscode.window.tabGroups.close(managedNativePreviewTab, true);
    managedNativePreviewTab = undefined;
  };

  const waitForNativePreview = async (): Promise<boolean> => {
    for (let attempt = 0; attempt < 10; attempt++) {
      const active = vscode.window.tabGroups.activeTabGroup.activeTab;
      if (active?.isActive && active.input instanceof vscode.TabInputWebview) {
        managedNativePreviewTab = active;
        return true;
      }
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    return false;
  };

  const closeAllManagedPreviews = async (targetUri: vscode.Uri): Promise<void> => {
    await closeTabsForPreview(targetUri, new Set(['managed-preview']));
    await closeManagedNativePreview();
  };

  // Watcher para .c2f/actions.json (Hot Reload Plug & Play!)
  const actionsWatcher = CustomActionsManager.setupWatcher(refreshAll);
  context.subscriptions.push(actionsWatcher);

  // Monitorar fechamento de terminais de log
  context.subscriptions.push(ProjectsManager.registerScopedProjectConfigEditor(() => refreshAll()));
  context.subscriptions.push(vscode.window.onDidCloseTerminal(t => LogFollowManager.handleTerminalClosed(t, refreshAll)));

  const interval = setInterval(refreshAll, 30000);
  context.subscriptions.push({ dispose: () => clearInterval(interval) });

  const startCommand = (
    request: Pick<CommandRequest, 'command' | 'process' | 'cwd' | 'review' | 'form'>,
    name = 'Conn2Flow',
    impact: CommandImpact = 'mutating',
    target?: string,
    exclusive = false,
    confirmationSatisfied = false,
    showProgress = false
  ) => {
    void commandRunner.run({
      ...request,
      label: name,
      impact,
      target,
      exclusive,
      confirmationSatisfied,
      progressTitle: showProgress ? LocalizationManager.t('command.progressTitle', { label: name }) : undefined
    });
  };

  type CommandOptions = Parameters<typeof startCommand> extends [unknown, ...infer Rest] ? Rest : never;

  const terminalCwd = () => WorkspaceLocator.getCoreRoot() || vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;

  const runInTerminal = (command: string, ...options: CommandOptions) => {
    const cwd = terminalCwd();
    if (cwd) startCommand({ command, cwd }, ...options);
  };

  /** Comandos do CLI do Core: PHP direto, sem shell. Os que gravam em um ambiente já trazem a conferência. */
  const runC2f = (call: CoreCliCall, ...options: CommandOptions) => {
    const request = coreCliRequest(call);
    if (request) startCommand(request, ...options);
  };

  // Markdown Opener com suporte a Modos: Código, Preview ou Ambos Lado a Lado
  const openMarkdownFile = async (relativePath: string) => {
    vscode.window.setStatusBarMessage(`$(file-text) ${LocalizationManager.t('common.loading')}`, 1200);
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
      vscode.window.showWarningMessage(LocalizationManager.t('common.noWorkspace'));
      return;
    }

    let resolvedFullPath = path.isAbsolute(relativePath) && fs.existsSync(relativePath)
      ? relativePath
      : SddScopeManager.resolveSddFile(relativePath);

    // Caminho de memória pertence ao escopo selecionado: nunca é procurado em outro repositório.
    const isMemoryPath = isScopedMemoryPath(relativePath);
    if (!resolvedFullPath && isMemoryPath && !SddScopeManager.requireActiveRoot()) return;
    if (!resolvedFullPath && !isMemoryPath) {
      const candidates: string[] = [];
      for (const folder of workspaceFolders) {
        candidates.push(path.join(folder.uri.fsPath, relativePath));
        candidates.push(path.join(folder.uri.fsPath, '..', 'conn2flow', relativePath));
        candidates.push(path.join(folder.uri.fsPath, '..', 'conn2flow-ai-workspace', relativePath));
        candidates.push(path.join(folder.uri.fsPath, '..', 'conn2flow', 'ai-workspace', relativePath));
        candidates.push(path.join(folder.uri.fsPath, 'ai-workspace', relativePath));
      }

      for (const fullPath of candidates) {
        if (fs.existsSync(fullPath)) {
          resolvedFullPath = fullPath;
          break;
        }
      }
    }

    if (!resolvedFullPath || !fs.existsSync(resolvedFullPath)) {
      vscode.window.showErrorMessage(LocalizationManager.t('sdd.fileMissing', { path: relativePath, scope: SddScopeManager.getScopeLabel() }));
      return;
    }

    const uri = vscode.Uri.file(resolvedFullPath);

    try {
      const viewMode = SddViewModeManager.mode;

      // Garante que o MPE esteja ativo se instalado
      const mpe = vscode.extensions.getExtension('shd101wyy.markdown-preview-enhanced');
      if (mpe && !mpe.isActive) {
        try {
          await mpe.activate();
        } catch {
          // continua
        }
      }

      // 1. Modo Apenas Renderizado (Preview direto via Custom Editor MPE)
      if (viewMode === 'preview') {
        if (mpe) {
          try {
            // Fecha somente o preview que uma chamada anterior desta extensão registrou.
            // Previews MPE abertos manualmente nunca são adotados implicitamente.
            await runPreviewLifecycle({
              closePreviousManagedPreview: () => closeAllManagedPreviews(uri),

              openPreview: async () => {
                await vscode.commands.executeCommand(
                  'vscode.openWith',
                  uri,
                  MPE_VIEW_TYPE,
                  vscode.ViewColumn.Active
                );
              },
              waitUntilPreviewIsActive: () => waitForMpePreview(uri),

              // Remove somente a fonte do documento solicitado, preservando o foco.
              closeTargetSource: () => closeTabsForPreview(uri, new Set(['target-source']))
            });

            // Revela explicitamente o Custom Editor depois da limpeza para garantir foco.
            managedMpePreviewPath = uri.fsPath;
            await context.workspaceState.update(managedPreviewStateKey, managedMpePreviewPath);
            return;
          } catch {
            // fallback para preview nativo
          }
        }
        try {
          await runPreviewLifecycle({
            closePreviousManagedPreview: () => closeAllManagedPreviews(uri),
            openPreview: async () => {
              await vscode.commands.executeCommand('markdown.showPreview', uri, vscode.ViewColumn.Active);
            },
            waitUntilPreviewIsActive: waitForNativePreview,
            closeTargetSource: () => closeTabsForPreview(uri, new Set(['target-source']))
          });
          return;
        } catch {
          // fallback
        }
        return;
      }

      // 2. Modo Apenas Código-Fonte (Editor normal)
      if (viewMode === 'code') {
        const doc = await vscode.workspace.openTextDocument(uri);
        await vscode.window.showTextDocument(doc, { preview: false, viewColumn: vscode.ViewColumn.One });
        return;
      }

      // 3. Modo Ambos Lado a Lado (Código na esquerda + Preview MPE na direita)
      const doc = await vscode.workspace.openTextDocument(uri);
      await vscode.window.showTextDocument(doc, { preview: false, viewColumn: vscode.ViewColumn.One });

      if (mpe) {
        try {
          await vscode.commands.executeCommand('markdown-preview-enhanced.openPreviewToTheSide', uri);
          return;
        } catch {
          // fallback para nativo
        }
      }

      try {
        await vscode.commands.executeCommand('markdown.showPreviewToSide');
      } catch {
        // documento já aberto na tela
      }
      return;
    } catch (err: any) {
      vscode.window.showErrorMessage(LocalizationManager.t('common.error', { message: err.message }));
      return;
    }
  };

  let managedPreviewNavigationInProgress = false;
  context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(editor => {
    const candidatePath = editor?.document.uri.fsPath;
    if (!candidatePath || !shouldRedirectMarkdownSourceToPreview(
      candidatePath,
      managedMpePreviewPath,
      SddViewModeManager.mode,
      managedPreviewNavigationInProgress
    )) return;

    managedPreviewNavigationInProgress = true;
    void openMarkdownFile(candidatePath).finally(() => {
      managedPreviewNavigationInProgress = false;
    });
  }));

  const documentationRoots = (): DocumentationRoot[] => {
    const roots: DocumentationRoot[] = [];
    const locale = LocalizationManager.currentLocale === 'en' ? 'en' : 'pt-br';
    for (const folder of vscode.workspace.workspaceFolders || []) {
      const workspaceRoot = folder.uri.fsPath;
      roots.push(
        { rootPath: path.join(workspaceRoot, 'docs', locale), label: `${path.basename(workspaceRoot)}/docs/${locale}` },
        { rootPath: path.join(workspaceRoot, 'docs'), label: `${path.basename(workspaceRoot)}/docs` },
        { rootPath: path.join(workspaceRoot, 'ai-workspace', 'pt-br', 'docs'), label: 'conn2flow/ai-workspace/pt-br/docs' },
        { rootPath: path.join(workspaceRoot, '..', 'conn2flow', 'ai-workspace', 'pt-br', 'docs'), label: 'conn2flow/ai-workspace/pt-br/docs' },
        { rootPath: path.join(workspaceRoot, '..', 'conn2flow-ai-workspace', 'docs', locale), label: `conn2flow-ai-workspace/docs/${locale}` }
      );
    }
    return roots;
  };

  const runVmLog = (logName: VmLogName) => {
    const connection = ProjectsManager.getTargetVmConnection();
    const target = ProjectsManager.getTargetProject();
    if (!connection || !target) {
      vscode.window.showErrorMessage(LocalizationManager.t('diagnostics.vmConfigMissing'));
      return;
    }
    runInTerminal(
      buildVmLogCommand(connection, logName),
      LocalizationManager.t(logName === 'php-error.log' ? 'diagnostics.vmPhpLogs' : 'diagnostics.vmNginxLogs'),
      'read-only',
      target
    );
  };

  // Helper para seleção de projeto do environment.json
  const selectProjectFromEnvironment = async (placeHolder: string): Promise<string | undefined> => {
    const list = ProjectsManager.getProjectsList();
    if (list.length === 0) {
      return await promptProjectIdManual(placeHolder);
    }

    const items = list.map(p => ({
      label: p.name,
      description: `[${p.id}] ${p.url || ''}`,
      detail: p.path,
      id: p.id
    }));

    items.push({
      label: LocalizationManager.t('projects.enterId'),
      description: '',
      detail: LocalizationManager.t('projects.enterIdDetail'),
      id: '__manual__'
    });

    const sel = await vscode.window.showQuickPick(items, { placeHolder });
    if (!sel) return undefined;
    if (sel.id === '__manual__') {
      return await promptProjectIdManual(placeHolder);
    }
    return sel.id;
  };

  const promptProjectIdManual = async (placeHolder: string): Promise<string | undefined> => {
    return await vscode.window.showInputBox({
      prompt: placeHolder,
      placeHolder: 'ex: transformamp-local, conn2flow-site, etc.'
    });
  };

  const localizedDoc = (ptBr: string, english?: string): string =>
    LocalizationManager.currentLocale === 'en' && english ? english : ptBr;

  // Register Commands
  context.subscriptions.push(
    vscode.commands.registerCommand('conn2flow.refreshTree', () => {
      refreshAll();
    }),
    vscode.commands.registerCommand('conn2flow.expandAll', () => {
      treeProvider.expandAll();
    }),
    vscode.commands.registerCommand('conn2flow.collapseAll', () => {
      treeProvider.collapseAll();
    }),

    // Custom Actions Commands (Plug & Play!)
    vscode.commands.registerCommand('conn2flow.custom.runTerminal', (cmd?: string, impact?: string) => {
      if (cmd) {
        if (!vscode.workspace.isTrusted) {
          vscode.window.showWarningMessage(LocalizationManager.t('custom.trustRequired'));
          return;
        }
        const cwd = terminalCwd();
        // O comando vem do repositório: é mostrado antes de rodar, mesmo quando declarado como leitura.
        if (cwd) startCommand({ command: cmd, cwd, form: true }, 'Conn2Flow Custom Action', customActionImpact(impact), CustomActionsManager.getManifestPath());
      }
    }),
    vscode.commands.registerCommand('conn2flow.custom.openFile', (filePath?: string) => {
      if (filePath) {
        if (filePath.endsWith('.md')) {
          openMarkdownFile(filePath);
        } else {
          openFileGeneral(filePath);
        }
      }
    }),
    vscode.commands.registerCommand('conn2flow.custom.editManifest', async () => {
      const p = CustomActionsManager.getManifestPath();
      if (p && fs.existsSync(p)) {
        const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(p));
        await vscode.window.showTextDocument(doc);
      } else {
        await CustomActionsManager.initSampleManifest(refreshAll);
      }
    }),
    vscode.commands.registerCommand('conn2flow.custom.initManifest', async () => {
      await CustomActionsManager.initSampleManifest(refreshAll);
    }),

    // Modes & Autonomy Commands
    vscode.commands.registerCommand('conn2flow.modes.setDoubleAgent', async () => {
      await ModesManager.setTopology('duplo', refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.modes.setTriAgent', async () => {
      await ModesManager.setTopology('triade', refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.modes.setSupervised', async () => {
      await ModesManager.setAutonomy('supervisionado', refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.modes.setMonitored', async () => {
      await ModesManager.setAutonomy('autonomo_monitorado', refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.modes.setHeadless', async () => {
      await ModesManager.setAutonomy('autonomo_headless', refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.modes.selectTopology', async () => {
      await ModesManager.selectTopology(refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.modes.selectAutonomy', async () => {
      await ModesManager.selectAutonomy(refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.modes.selectMode', async () => {
      const items = [
        { label: LocalizationManager.t('mode.triad'), action: () => ModesManager.setTopology('triade', refreshAll) },
        { label: LocalizationManager.t('mode.dual'), action: () => ModesManager.setTopology('duplo', refreshAll) },
        { label: LocalizationManager.t('mode.supervised'), action: () => ModesManager.setAutonomy('supervisionado', refreshAll) },
        { label: LocalizationManager.t('mode.monitored'), action: () => ModesManager.setAutonomy('autonomo_monitorado', refreshAll) },
        { label: LocalizationManager.t('mode.headless'), action: () => ModesManager.setAutonomy('autonomo_headless', refreshAll) }
      ];

      const sel = await vscode.window.showQuickPick(items, { placeHolder: LocalizationManager.t('agents.selectMode') });
      if (sel) {
        await sel.action();
      }
    }),

    // MDD Commands & Interactive Browsers (command IDs keep the legacy sdd prefix)
    vscode.commands.registerCommand('conn2flow.mdd.syncConflicts', () => MddConflictsManager.open()),
    vscode.commands.registerCommand('conn2flow.sdd.selectScope', async () => {
      // Trocar de escopo troca o CURRENT.md de referência: recarrega os modos
      // persistidos antes de repintar a árvore (REQ-049 / BATCH-051).
      await SddScopeManager.selectScope(() => {
        ModesManager.reload();
        refreshAll();
      });
    }),
    vscode.commands.registerCommand('conn2flow.sdd.toggleViewMode', () => {
      SddViewModeManager.toggle(refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.sdd.toggleAutoGardening', () => {
      GardeningManager.toggleAutoGardening(refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.sdd.runGardening', () => {
      runC2f({ command: 'ai:prune-memories' });
    }),
    vscode.commands.registerCommand('conn2flow.sdd.createGardeningRequest', async () => {
      await GardeningManager.createGardeningRequest(openMarkdownFile, refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.sdd.openCurrent', () => {
      openMarkdownFile('memory/human-requests/CURRENT.md');
    }),
    vscode.commands.registerCommand('conn2flow.sdd.openSpec', () => {
      openMarkdownFile('memory/SPEC.md');
    }),
    vscode.commands.registerCommand('conn2flow.sdd.openChecklist', () => {
      openMarkdownFile('memory/validation/VALIDATION-CHECKLIST.md');
    }),
    vscode.commands.registerCommand('conn2flow.sdd.browseRequests', async () => {
      await SddBrowserManager.browseDirectory('human-requests', LocalizationManager.t('sdd.browseRequests'), openMarkdownFile);
    }),
    vscode.commands.registerCommand('conn2flow.sdd.browseBatches', async () => {
      await SddBrowserManager.browseDirectory('implementation', LocalizationManager.t('sdd.browseBatches'), openMarkdownFile);
    }),
    vscode.commands.registerCommand('conn2flow.sdd.browseBacklog', async () => {
      await BacklogManager.browse(openMarkdownFile);
    }),
    vscode.commands.registerCommand('conn2flow.sdd.browseDecisions', async () => {
      await SddBrowserManager.browseDirectory('decisions', LocalizationManager.t('sdd.browseDecisions'), openMarkdownFile);
    }),
    vscode.commands.registerCommand('conn2flow.sdd.browseHandoffs', async () => {
      await SddBrowserManager.browseDirectory('handoffs', LocalizationManager.t('sdd.browseHandoffs'), openMarkdownFile);
    }),

    // Triad Bridge Commands (Agent Handoff & Goal Mode)
    vscode.commands.registerCommand('conn2flow.bridge.launchClaudeGoal', async () => {
      await AgentBridgeManager.launchClaudeGoal(runInTerminal);
    }),
    vscode.commands.registerCommand('conn2flow.bridge.copyPrompt', async () => {
      await AgentBridgeManager.copyExecutorPrompt();
    }),
    vscode.commands.registerCommand('conn2flow.bridge.recordHandoff', async () => {
      await AgentBridgeManager.recordTerminalHandoff(openMarkdownFile);
    }),
    vscode.commands.registerCommand('conn2flow.bridge.notifyArchitect', async () => {
      await AgentBridgeManager.notifyArchitect(openMarkdownFile);
    }),
    vscode.commands.registerCommand('conn2flow.hub.toggleWatcher', () => {
      HubTaskWatcher.toggle(refreshAll);
    }),

    // Docker Commands
    vscode.commands.registerCommand('conn2flow.docker.status', () => {
      runInTerminal('docker ps');
    }),
    vscode.commands.registerCommand('conn2flow.docker.logsApache', () => {
      LogFollowManager.toggleApacheLogs(refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.docker.logsPhp', () => {
      LogFollowManager.togglePhpLogs(refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.docker.truncatePhpLog', () => {
      const cwd = terminalCwd();
      if (!cwd) return;
      const docker = findExecutable('docker');
      if (!docker) return void vscode.window.showErrorMessage(LocalizationManager.t('diagnostics.dockerMissing'));
      const launcher = findExecutable('php') ?? findExecutable('powershell') ?? findExecutable('pwsh');
      if (!launcher) return void vscode.window.showErrorMessage(LocalizationManager.t('diagnostics.launcherMissing'));
      const args = ['exec', 'conn2flow-app', 'truncate', '-s', '0', '/var/log/php_errors.log'];
      startCommand({ command: `docker ${args.join(' ')}`, process: { file: docker, args, launcher }, cwd }, LocalizationManager.t('diagnostics.truncatePhp'), 'destructive', 'conn2flow-app:/var/log/php_errors.log');
    }),

    // Manager & Core Commands
    vscode.commands.registerCommand('conn2flow.manager.updateAll', () => {
      runC2f({ command: 'manager:update-all' }, LocalizationManager.t('core.updateAll'), 'mutating', 'Core', true, false, true);
    }),
    vscode.commands.registerCommand('conn2flow.manager.syncResources', () => {
      runC2f({ command: 'resources:sync' }, LocalizationManager.t('core.syncResources'), 'mutating', 'Core', true, false, true);
    }),
    vscode.commands.registerCommand('conn2flow.manager.cssRebuild', () => {
      const target = ProjectsManager.getTargetProject();
      if (!target) return void vscode.window.showWarningMessage(LocalizationManager.t('projects.noTargetWarning'));
      runC2f({ command: 'css:rebuild', project: target, projectPrefix: '--project=' }, LocalizationManager.t('core.cssRebuild', { target }), 'mutating', target, true, false, true);
    }),
    vscode.commands.registerCommand('conn2flow.manager.cssAudit', () => {
      const target = ProjectsManager.getTargetProject();
      if (!target) return void vscode.window.showWarningMessage(LocalizationManager.t('projects.noTargetWarning'));
      runC2f({ command: 'css:audit', project: target, projectPrefix: '--project=' }, LocalizationManager.t('core.cssAudit', { target }), 'read-only', target);
    }),

    // Projects Commands
    vscode.commands.registerCommand('conn2flow.projects.setTarget', async () => {
      const list = ProjectsManager.getProjectsList();
      const items = list.map(p => ({
        label: p.name,
        description: `[${p.id}]`,
        id: p.id
      }));

      const sel = await vscode.window.showQuickPick(items, { placeHolder: LocalizationManager.t('projects.targetPrompt') });
      if (sel) {
        await ProjectsManager.setTargetProject(sel.id, refreshAll);
      }
    }),
    vscode.commands.registerCommand('conn2flow.projects.listConflicts', async (projectId?: string) => {
      await ProjectConflictsManager.openForProject(projectId, refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.projects.editTargetConfig', async () => {
      await ProjectsManager.openScopedProjectConfig(ProjectsManager.getTargetProject());
    }),
    vscode.commands.registerCommand('conn2flow.projects.deleteProjectSelect', async () => {
      const projectId = await selectProjectFromEnvironment(LocalizationManager.t('projects.deleteSelectPrompt'));
      if (projectId) {
        await ProjectsManager.deleteProject(projectId, refreshAll);
      }
    }),
    vscode.commands.registerCommand('conn2flow.projects.editProjectConfigSelect', async () => {
      const projectId = await selectProjectFromEnvironment(LocalizationManager.t('projects.configSelectPrompt'));
      if (projectId) {
        await ProjectsManager.openScopedProjectConfig(projectId);
      }
    }),
    vscode.commands.registerCommand('conn2flow.projects.deployTarget', () => {
      const target = ProjectsManager.getTargetProject();
      if (!target) return void vscode.window.showWarningMessage(LocalizationManager.t('projects.noTargetWarning'));
      runC2f({ command: 'project:deploy', project: target }, LocalizationManager.t('projects.deploy', { target }), 'remote', target, true, false, true);
    }),
    vscode.commands.registerCommand('conn2flow.projects.syncCoreTarget', () => {
      const target = ProjectsManager.getTargetProject();
      if (!target) return void vscode.window.showWarningMessage(LocalizationManager.t('projects.noTargetWarning'));
      runC2f({ command: 'project:sync-core', project: target }, LocalizationManager.t('projects.syncCore', { target }), 'mutating', target, true, false, true);
    }),
    vscode.commands.registerCommand('conn2flow.projects.syncFilesTarget', () => {
      const target = ProjectsManager.getTargetProject();
      if (!target) return void vscode.window.showWarningMessage(LocalizationManager.t('projects.noTargetWarning'));
      runC2f({ command: 'project:sync-files', project: target }, LocalizationManager.t('projects.syncFiles', { target }), 'mutating', target, true);
    }),
    vscode.commands.registerCommand('conn2flow.projects.deployWithSelect', async () => {
      const projectId = await selectProjectFromEnvironment('Selecione o projeto para Deploy:');
      if (projectId) {
        runC2f({ command: 'project:deploy', project: projectId }, LocalizationManager.t('projects.deploy', { target: projectId }), 'remote', projectId, true, false, true);
      }
    }),
    vscode.commands.registerCommand('conn2flow.projects.updateAllTarget', () => {
      const target = ProjectsManager.getTargetProject();
      if (!target) return void vscode.window.showWarningMessage(LocalizationManager.t('projects.noTargetWarning'));
      runC2f({ command: 'project:update-all', project: target }, LocalizationManager.t('projects.updateAll', { target }), 'mutating', target, true, false, true);
    }),
    vscode.commands.registerCommand('conn2flow.projects.updateAllWithSelect', async () => {
      const projectId = await selectProjectFromEnvironment('Selecione o projeto para Update All (6 etapas):');
      if (projectId) {
        runC2f({ command: 'project:update-all', project: projectId }, LocalizationManager.t('projects.updateAll', { target: projectId }), 'mutating', projectId, true, false, true);
      }
    }),
    vscode.commands.registerCommand('conn2flow.projects.addNew', async () => {
      await ProjectsManager.addNewProject(refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.projects.scaffoldProject', async () => {
      await ProjectsManager.scaffoldNewSatelliteProject(refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.projects.cloneRepository', async () => {
      await ProjectsManager.cloneMissingRepository(runInTerminal, refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.projects.checkRepositories', () => {
      const status = ProjectsManager.checkAdjacentRepositories();
      const missing = status.filter(s => !s.exists);

      if (missing.length === 0) {
        vscode.window.setStatusBarMessage(LocalizationManager.t('projects.allPresent'), 3000);
      } else {
        const names = missing.map(m => m.name).join(', ');
        vscode.window.showWarningMessage(LocalizationManager.t('projects.missingRepositories', { names }));
      }
    }),
    vscode.commands.registerCommand('conn2flow.projects.syncTemplate', async () => {
      await ProjectsManager.syncWithTemplate(refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.projects.openTemplate', async () => {
      await ProjectsManager.openTemplateEnvironment();
    }),
    vscode.commands.registerCommand('conn2flow.projects.openActive', async () => {
      await ProjectsManager.openActiveEnvironment();
    }),

    // AI Workspace Hub Commands
    vscode.commands.registerCommand('conn2flow.ai.sync', () => {
      runC2f({ command: 'ai:sync' });
    }),
    vscode.commands.registerCommand('conn2flow.ai.syncSkills', () => {
      runC2f({ command: 'ai:sync' });
    }),
    vscode.commands.registerCommand('conn2flow.ai.syncAllRepos', () => {
      const language = LocalizationManager.currentLocale === 'pt-BR' ? 'pt-br' : 'en';
      const script = ShellHelper.findScript('scripts/sync-all-repos.ps1');
      if (!script || !reviewDistribution(script)) {
        return void vscode.window.showErrorMessage(LocalizationManager.t('diagnostics.syncAllUnavailable'));
      }
      const powershell = findExecutable('powershell') ?? findExecutable('pwsh');
      if (!powershell) return void vscode.window.showErrorMessage(LocalizationManager.t('diagnostics.powershellMissing'));
      const options = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File'];
      const parameters = ['-Force', '-Language', language];
      const matrix = path.resolve(script, '..', '..');
      startCommand({
        command: ['powershell', ...options, `"${script}"`, ...parameters].join(' '),
        process: { file: powershell, args: [...options, script, ...parameters] },
        cwd: matrix,
        review: () => reviewDistribution(script)
      },
        LocalizationManager.t('diagnostics.syncAll'), 'mutating', path.dirname(matrix), true);
    }),
    vscode.commands.registerCommand('conn2flow.ai.validateSkills', () => {
      runC2f({ command: 'ai:sync' });
    }),
    vscode.commands.registerCommand('conn2flow.ai.openPlaybook', () => {
      openMarkdownFile(localizedDoc('docs/pt-br/PLAYBOOK-ORQUESTRACAO-MULTI-AGENTES.md', 'docs/en/MULTI-AGENT-ORCHESTRATION-PLAYBOOK.md'));
    }),
    vscode.commands.registerCommand('conn2flow.ai.openCatalog', () => {
      openMarkdownFile(localizedDoc('docs/pt-br/CATALOGO-DE-SKILLS.md', 'docs/en/SKILLS-CATALOG.md'));
    }),
    vscode.commands.registerCommand('conn2flow.ai.openAgents', () => {
      openMarkdownFile('AGENTS.md');
    }),
    vscode.commands.registerCommand('conn2flow.ai.openGemini', () => {
      openMarkdownFile('GEMINI.md');
    }),

    // Documentation & Guides Commands
    vscode.commands.registerCommand('conn2flow.docs.openDevToolsGuide', () => {
      openMarkdownFile(localizedDoc('docs/pt-br/GUIA-PAINEL-DEV-TOOLS-VSCODE.md', 'docs/en/VSCODE-DEV-TOOLS-PANEL-GUIDE.md'));
    }),
    vscode.commands.registerCommand('conn2flow.docs.openIndex', () => {
      openMarkdownFile(localizedDoc('docs/pt-br/README.md', 'docs/en/README.md'));
    }),
    vscode.commands.registerCommand('conn2flow.docs.openPanelGuide', () => {
      openMarkdownFile(localizedDoc('docs/pt-br/GUIA-PAINEL-DEV-TOOLS-VSCODE.md', 'docs/en/VSCODE-DEV-TOOLS-PANEL-GUIDE.md'));
    }),
    vscode.commands.registerCommand('conn2flow.docs.openMarketplaceGuide', () => {
      openMarkdownFile('docs/pt-br/GUIA-PUBLICACAO-VSCODE-MARKETPLACE.md');
    }),
    vscode.commands.registerCommand('conn2flow.docs.openDevGuide', () => {
      openMarkdownFile(localizedDoc('docs/pt-br/GUIA-RAPIDO-CLI-E-MCP.md', 'docs/en/QUICKSTART-CLI-AND-MCP.md'));
    }),
    vscode.commands.registerCommand('conn2flow.docs.openSddGuide', () => {
      openMarkdownFile(localizedDoc('docs/pt-br/PLAYBOOK-ORQUESTRACAO-MULTI-AGENTES.md', 'docs/en/MULTI-AGENT-ORCHESTRATION-PLAYBOOK.md'));
    }),
    vscode.commands.registerCommand('conn2flow.docs.openTailwindGuide', () => {
      openMarkdownFile(localizedDoc('docs/pt-br/ARQUITETURA-AGENTE-DUPLO.md', 'docs/en/DOUBLE-AGENT-ARCHITECTURE.md'));
    }),
    vscode.commands.registerCommand('conn2flow.docs.openArchitectureGuide', () => {
      openMarkdownFile(localizedDoc('docs/pt-br/ARQUITETURA-AGENTE-DUPLO.md', 'docs/en/DOUBLE-AGENT-ARCHITECTURE.md'));
    }),
    vscode.commands.registerCommand('conn2flow.docs.openDockerGuide', () => {
      openMarkdownFile(localizedDoc('docs/pt-br/GUIA-RAPIDO-CLI-E-MCP.md', 'docs/en/QUICKSTART-CLI-AND-MCP.md'));
    }),
    vscode.commands.registerCommand('conn2flow.docs.openResourcesGuide', () => {
      openMarkdownFile(localizedDoc('docs/pt-br/CATALOGO-DE-SKILLS.md', 'docs/en/SKILLS-CATALOG.md'));
    }),
    vscode.commands.registerCommand('conn2flow.docs.openRoadmap', () => {
      openMarkdownFile(localizedDoc('docs/pt-br/ROTEIRO-EVOLUCAO-FUTURA.md', 'docs/en/FUTURE-EVOLUTION-ROADMAP.md'));
    }),
    vscode.commands.registerCommand('conn2flow.docs.search', async () => {
      const documents = collectMarkdownDocuments(documentationRoots());
      if (documents.length === 0) {
        vscode.window.showWarningMessage(LocalizationManager.t('docs.searchEmpty'));
        return;
      }
      const selected = await vscode.window.showQuickPick(documents, {
        placeHolder: LocalizationManager.t('docs.searchPlaceholder'),
        matchOnDescription: true,
        matchOnDetail: true
      });
      if (selected) await openMarkdownFile(selected.path);
    }),
    vscode.commands.registerCommand('conn2flow.vm.logsPhp', () => runVmLog('php-error.log')),
    vscode.commands.registerCommand('conn2flow.vm.logsNginx', () => runVmLog('nginx-error.log')),
    vscode.commands.registerCommand('conn2flow.vm.diagnostics', async () => {
      const selected = await vscode.window.showQuickPick([
        { label: LocalizationManager.t('diagnostics.vmPhpLogs'), command: 'conn2flow.vm.logsPhp' },
        { label: LocalizationManager.t('diagnostics.vmNginxLogs'), command: 'conn2flow.vm.logsNginx' }
      ], { placeHolder: LocalizationManager.t('diagnostics.vmSelectLog') });
      if (selected) await vscode.commands.executeCommand(selected.command);
    }),
    vscode.commands.registerCommand('conn2flow.projects.deployOther', async () => {
      const projectId = await selectProjectFromEnvironment('Selecione o projeto para Deploy:');
      if (projectId) {
        runC2f({ command: 'project:deploy', project: projectId }, LocalizationManager.t('projects.deploy', { target: projectId }), 'remote', projectId, true, false, true);
      }
    }),
    vscode.commands.registerCommand('conn2flow.projects.scaffoldNew', async () => {
      await ProjectsManager.scaffoldNewSatelliteProject(refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.projects.registerExisting', async () => {
      await ProjectsManager.addNewProject(refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.projects.cloneMissing', async () => {
      await ProjectsManager.cloneMissingRepository(runInTerminal, refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.settings.selectLanguage', async () => {
      await LocalizationManager.selectLanguage();
      refreshAll();
    }),
    vscode.commands.registerCommand('conn2flow.release.verifyPermission', async () => {
      await ReleaseManager.verifyPermission(refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.release.manager', async () => {
      await ReleaseManager.prepare('manager', refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.release.installer', async () => {
      await ReleaseManager.prepare('installer', refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.release.executeManager', async () => {
      await ReleaseManager.execute('manager', commandRunner, refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.release.executeInstaller', async () => {
      await ReleaseManager.execute('installer', commandRunner, refreshAll);
    }),
    vscode.commands.registerCommand('conn2flow.release.openActions', async () => {
      await ReleaseManager.openActions();
    })
  );
}

async function openFileGeneral(relativePath: string) {
  const workspaceFolders = vscode.workspace.workspaceFolders;
  if (!workspaceFolders || workspaceFolders.length === 0) return;

  for (const folder of workspaceFolders) {
    const full = path.join(folder.uri.fsPath, relativePath);
    if (fs.existsSync(full)) {
      const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(full));
      await vscode.window.showTextDocument(doc);
      return;
    }
  }
}

function updateStatusBar() {
  const workspaceFolders = vscode.workspace.workspaceFolders;
  if (!workspaceFolders || workspaceFolders.length === 0) {
    dockerStatusBarItem.hide();
    modesStatusBarItem.hide();
    sddStatusBarItem.hide();
    return;
  }

  const modes = ModesManager.getCurrentModes();
  const topLabel = LocalizationManager.t(modes.topology === 'triade' ? 'mode.triad' : 'mode.dual');
  const autoMap: Record<string, string> = {
    supervisionado: LocalizationManager.t('mode.supervised'),
    autonomo_monitorado: LocalizationManager.t('mode.monitored'),
    autonomo_headless: LocalizationManager.t('mode.headless')
  };
  const autoLabel = autoMap[modes.autonomy] || LocalizationManager.t('mode.supervised');

  modesStatusBarItem.text = `$(organization) ${topLabel} | ${autoLabel}`;
  modesStatusBarItem.tooltip = LocalizationManager.t('status.modesTooltip');
  modesStatusBarItem.show();

  // Mesma resolução dos prompts, para que a barra e o texto entregue ao agente concordem.
  const scope = SddScopeManager.getCurrentScope();
  let activeReq = LocalizationManager.t('common.unknown');
  try {
    activeReq = scope.state === 'ready'
      ? AgentBridgeManager.describeActiveRequest(AgentBridgeManager.getActiveRequestFile())
      : LocalizationManager.t(`sdd.state.${scope.state}`);
  } catch {
    // Leitura concorrente do CURRENT.md; a próxima atualização periódica repete a consulta.
  }

  sddStatusBarItem.text = `$(git-commit) MDD: ${activeReq}`;
  sddStatusBarItem.tooltip = LocalizationManager.t('status.sddTooltip');
  sddStatusBarItem.show();

  if (ProjectsManager.isTargetVm()) {
    const connection = ProjectsManager.getTargetVmConnection();
    dockerStatusBarItem.text = `$(vm) Conn2Flow VM`;
    dockerStatusBarItem.tooltip = LocalizationManager.t('status.vmTooltip', {
      connection: describeVmConnection(connection) || LocalizationManager.t('common.unknown')
    });
    dockerStatusBarItem.command = 'conn2flow.vm.diagnostics';
    dockerStatusBarItem.show();
  } else {
    dockerStatusBarItem.text = `$(server) Conn2Flow Docker`;
    dockerStatusBarItem.tooltip = LocalizationManager.t('status.dockerTooltip');
    dockerStatusBarItem.command = 'conn2flow.docker.status';
    dockerStatusBarItem.show();
  }
}

export function deactivate() { }
