import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

import { SddScopeManager } from './sddScopeManager';
import { LocalizationManager } from './localizationManager';
import { ModesManager } from './modesManager';
import {
  ActiveRequestReference,
  describeRequests,
  requestLabel,
  resolveActiveRequest,
  summarizeRequests
} from '../memoryScopePolicy';
import { isSafeTerminalPath } from '../terminalTextPolicy';
import { AgentPromptIdentity, buildAgentPromptIdentity, resolvePromptModeKeys } from '../agentPromptPolicy';

export interface ActiveRequestFile {
  /** Caminho relativo a `human-requests/`, ou `CURRENT.md` sem ponteiro único. */
  pointer: string;
  /** Requisições do bloco do topo quando há mais de uma ativa. */
  multiple: ActiveRequestReference[];
  fullPath: string;
  currentPath: string;
  content: string;
}

export class AgentBridgeManager {
  /** Lê somente o `CURRENT.md` da raiz selecionada; sem ele não há requisição ativa. */
  public static getActiveRequestFile(): ActiveRequestFile | undefined {
    const memoryRoot = SddScopeManager.getActiveSddRoot();
    const currentPath = SddScopeManager.resolveSddFile('memory/human-requests/CURRENT.md');
    if (!memoryRoot || !currentPath) return undefined;

    const currentContent = fs.readFileSync(currentPath, 'utf8');
    const { fullPath, pointer, multiple } = resolveActiveRequest(currentContent, memoryRoot);

    return {
      pointer: pointer || 'CURRENT.md',
      multiple,
      fullPath: fullPath || currentPath,
      currentPath,
      content: fullPath ? fs.readFileSync(fullPath, 'utf8') : currentContent
    };
  }

  /** Texto curto da requisição ativa para a barra de status, sem caminhos. */
  public static describeActiveRequest(active: ActiveRequestFile | undefined): string {
    if (!active) return LocalizationManager.t('status.noRequest');
    return active.multiple.length ? summarizeRequests(active.multiple) : requestLabel(active.pointer);
  }

  /** Requisição ativa ou a orientação do que falta, sem recorrer a outro projeto. */
  private static requireActiveRequest(): ActiveRequestFile | undefined {
    const memoryRoot = SddScopeManager.requireActiveRoot();
    if (!memoryRoot) return undefined;
    const active = this.getActiveRequestFile();
    if (!active) {
      vscode.window.showErrorMessage(LocalizationManager.t('agents.activeMissing', {
        currentPath: path.join(memoryRoot, 'human-requests', 'CURRENT.md')
      }));
    }
    return active;
  }

  /**
   * Identificação obrigatória do repositório alvo (REQ-044): projeto, raiz
   * absoluta, raiz do MDD e caminhos absolutos de entrada, resolvidos a partir
   * do escopo MDD ativo para evitar ambiguidade entre repositórios abertos.
   */
  public static resolvePromptIdentity(active?: ActiveRequestFile): AgentPromptIdentity {
    return buildAgentPromptIdentity(
      {
        sddRoot: SddScopeManager.getActiveSddRoot(),
        workspaceRoot: SddScopeManager.getCurrentScope().root,
        currentPath: active?.currentPath,
        reqPath: active?.fullPath,
        request: active?.multiple.length
          ? LocalizationManager.t('agents.multipleActive', { requests: describeRequests(active.multiple) })
          : active?.pointer
      },
      LocalizationManager.t('common.unknown')
    );
  }

  /**
   * Traduz a topologia e a autonomia ativas para o prompt (REQ-049), para que
   * o texto entregue ao agente descreva os papéis realmente selecionados no
   * painel — e não um modelo fixo.
   */
  public static resolvePromptModes(): { topology: string; autonomy: string; roles: string } {
    const modes = ModesManager.getCurrentModes();
    const keys = resolvePromptModeKeys(modes);

    return {
      topology: LocalizationManager.t(keys.topologyKey),
      autonomy: LocalizationManager.t(keys.autonomyKey),
      roles: LocalizationManager.t(keys.rolesKey)
    };
  }

  public static async launchClaudeGoal(runInTerminal: (cmd: string, name?: string) => void): Promise<void> {
    const items = [
      {
        label: LocalizationManager.t('agents.copyOption'), action: 'copy'
      },
      {
        label: LocalizationManager.t('agents.cliOption'), action: 'cli'
      },
      {
        label: LocalizationManager.t('agents.npxOption'), action: 'npx'
      },
      {
        label: LocalizationManager.t('agents.installOption'), action: 'install'
      }
    ];

    const sel = await vscode.window.showQuickPick(items, {
      placeHolder: LocalizationManager.t('agents.launchPrompt')
    });

    if (!sel) return;

    if (sel.action === 'copy') {
      await this.copyExecutorPrompt();
      return;
    }
    if (sel.action === 'install') {
      runInTerminal('npm install -g @anthropic-ai/claude-code', 'Conn2Flow: Instalação Claude');
      return;
    }

    const active = this.requireActiveRequest();
    if (!active) return;
    const identity = this.resolvePromptIdentity(active);
    // O CURRENT.md é texto livre: ao terminal vão só rótulos e caminhos da lista restrita.
    if (![identity.root, identity.currentPath].every(isSafeTerminalPath)) {
      vscode.window.showErrorMessage(LocalizationManager.t('agents.unsafePath', { root: identity.root }));
      return;
    }
    const reqName = active.multiple.length
      ? LocalizationManager.t('agents.multipleActive', { requests: summarizeRequests(active.multiple) })
      : isSafeTerminalPath(active.pointer) ? active.pointer : requestLabel(active.pointer);

    const modes = this.resolvePromptModes();
    const instruction = LocalizationManager.t('agents.goalInstruction', {
      repo: identity.repo,
      root: identity.root,
      currentPath: identity.currentPath,
      request: reqName,
      topology: modes.topology,
      autonomy: modes.autonomy
    });
    const executable = sel.action === 'npx' ? 'npx -y @anthropic-ai/claude-code' : 'claude';
    runInTerminal(`${executable} "${instruction}"`, 'Conn2Flow: Claude Code');
    vscode.window.setStatusBarMessage(LocalizationManager.t('agents.started', { request: reqName }), 2500);
  }

  public static async copyExecutorPrompt(): Promise<void> {
    const active = this.requireActiveRequest();
    if (!active) return;

    const identity = this.resolvePromptIdentity(active);

    const modes = this.resolvePromptModes();
    const fullPrompt = LocalizationManager.t('agents.executorPrompt', {
      repo: identity.repo,
      root: identity.root,
      sddRoot: identity.sddRoot,
      currentPath: identity.currentPath,
      currentLink: identity.currentLink,
      reqPath: identity.reqPath,
      request: identity.request,
      topology: modes.topology,
      autonomy: modes.autonomy,
      roles: modes.roles,
      content: active.content
    });

    await vscode.env.clipboard.writeText(fullPrompt);
    vscode.window.setStatusBarMessage(LocalizationManager.t('agents.promptCopied'), 3000);
  }

  public static async recordTerminalHandoff(openMarkdownFile: (file: string) => Promise<void>): Promise<void> {
    const sddRoot = SddScopeManager.requireActiveRoot();
    if (!sddRoot) return;

    const handoffPath = path.join(sddRoot, 'handoffs', 'CURRENT-HANDOFF.md');
    if (!fs.existsSync(path.dirname(handoffPath))) {
      fs.mkdirSync(path.dirname(handoffPath), { recursive: true });
    }

    if (!fs.existsSync(handoffPath)) {
      const active = this.getActiveRequestFile();
      const identity = this.resolvePromptIdentity(active);
      const initial = LocalizationManager.t('agents.handoffInitial', {
        repo: identity.repo,
        root: identity.root,
        sddRoot: identity.sddRoot,
        currentPath: identity.currentPath,
        reqPath: identity.reqPath,
        request: identity.request,
        timestamp: new Date().toISOString()
      });
      fs.writeFileSync(handoffPath, initial, 'utf8');
    }

    await openMarkdownFile('memory/handoffs/CURRENT-HANDOFF.md');
    vscode.window.setStatusBarMessage(LocalizationManager.t('agents.handoffOpened'), 2000);
  }

  public static async notifyArchitect(openMarkdownFile: (file: string) => Promise<void>): Promise<void> {
    if (!SddScopeManager.requireActiveRoot()) return;
    await openMarkdownFile('memory/handoffs/CURRENT-HANDOFF.md');
    await vscode.commands.executeCommand('workbench.view.scm');
    vscode.window.setStatusBarMessage(LocalizationManager.t('agents.reviewReady'), 2500);
  }
}
