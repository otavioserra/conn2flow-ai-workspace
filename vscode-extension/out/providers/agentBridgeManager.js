"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AgentBridgeManager = void 0;
const vscode = require("vscode");
const path = require("path");
const fs = require("fs");
const sddScopeManager_1 = require("./sddScopeManager");
const localizationManager_1 = require("./localizationManager");
const modesManager_1 = require("./modesManager");
const memoryScopePolicy_1 = require("../memoryScopePolicy");
const terminalTextPolicy_1 = require("../terminalTextPolicy");
const agentPromptPolicy_1 = require("../agentPromptPolicy");
class AgentBridgeManager {
    /** Lê somente o `CURRENT.md` da raiz selecionada; sem ele não há requisição ativa. */
    static getActiveRequestFile() {
        const memoryRoot = sddScopeManager_1.SddScopeManager.getActiveSddRoot();
        const currentPath = sddScopeManager_1.SddScopeManager.resolveSddFile('memory/human-requests/CURRENT.md');
        if (!memoryRoot || !currentPath)
            return undefined;
        const currentContent = fs.readFileSync(currentPath, 'utf8');
        const { fullPath, pointer, multiple } = (0, memoryScopePolicy_1.resolveActiveRequest)(currentContent, memoryRoot);
        return {
            pointer: pointer || 'CURRENT.md',
            multiple,
            fullPath: fullPath || currentPath,
            currentPath,
            content: fullPath ? fs.readFileSync(fullPath, 'utf8') : currentContent
        };
    }
    /** Texto curto da requisição ativa para a barra de status, sem caminhos. */
    static describeActiveRequest(active) {
        if (!active)
            return localizationManager_1.LocalizationManager.t('status.noRequest');
        return active.multiple.length ? (0, memoryScopePolicy_1.summarizeRequests)(active.multiple) : (0, memoryScopePolicy_1.requestLabel)(active.pointer);
    }
    /** Requisição ativa ou a orientação do que falta, sem recorrer a outro projeto. */
    static requireActiveRequest() {
        const memoryRoot = sddScopeManager_1.SddScopeManager.requireActiveRoot();
        if (!memoryRoot)
            return undefined;
        const active = this.getActiveRequestFile();
        if (!active) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('agents.activeMissing', {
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
    static resolvePromptIdentity(active) {
        return (0, agentPromptPolicy_1.buildAgentPromptIdentity)({
            sddRoot: sddScopeManager_1.SddScopeManager.getActiveSddRoot(),
            workspaceRoot: sddScopeManager_1.SddScopeManager.getCurrentScope().root,
            currentPath: active?.currentPath,
            reqPath: active?.fullPath,
            request: active?.multiple.length
                ? localizationManager_1.LocalizationManager.t('agents.multipleActive', { requests: (0, memoryScopePolicy_1.describeRequests)(active.multiple) })
                : active?.pointer
        }, localizationManager_1.LocalizationManager.t('common.unknown'));
    }
    /**
     * Traduz a topologia e a autonomia ativas para o prompt (REQ-049), para que
     * o texto entregue ao agente descreva os papéis realmente selecionados no
     * painel — e não um modelo fixo.
     */
    static resolvePromptModes() {
        const modes = modesManager_1.ModesManager.getCurrentModes();
        const keys = (0, agentPromptPolicy_1.resolvePromptModeKeys)(modes);
        return {
            topology: localizationManager_1.LocalizationManager.t(keys.topologyKey),
            autonomy: localizationManager_1.LocalizationManager.t(keys.autonomyKey),
            roles: localizationManager_1.LocalizationManager.t(keys.rolesKey)
        };
    }
    static async launchClaudeGoal(runInTerminal) {
        const items = [
            {
                label: localizationManager_1.LocalizationManager.t('agents.copyOption'), action: 'copy'
            },
            {
                label: localizationManager_1.LocalizationManager.t('agents.cliOption'), action: 'cli'
            },
            {
                label: localizationManager_1.LocalizationManager.t('agents.npxOption'), action: 'npx'
            },
            {
                label: localizationManager_1.LocalizationManager.t('agents.installOption'), action: 'install'
            }
        ];
        const sel = await vscode.window.showQuickPick(items, {
            placeHolder: localizationManager_1.LocalizationManager.t('agents.launchPrompt')
        });
        if (!sel)
            return;
        if (sel.action === 'copy') {
            await this.copyExecutorPrompt();
            return;
        }
        if (sel.action === 'install') {
            runInTerminal('npm install -g @anthropic-ai/claude-code', 'Conn2Flow: Instalação Claude');
            return;
        }
        const active = this.requireActiveRequest();
        if (!active)
            return;
        const identity = this.resolvePromptIdentity(active);
        // O CURRENT.md é texto livre: ao terminal vão só rótulos e caminhos da lista restrita.
        if (![identity.root, identity.currentPath].every(terminalTextPolicy_1.isSafeTerminalPath)) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('agents.unsafePath', { root: identity.root }));
            return;
        }
        const reqName = active.multiple.length
            ? localizationManager_1.LocalizationManager.t('agents.multipleActive', { requests: (0, memoryScopePolicy_1.summarizeRequests)(active.multiple) })
            : (0, terminalTextPolicy_1.isSafeTerminalPath)(active.pointer) ? active.pointer : (0, memoryScopePolicy_1.requestLabel)(active.pointer);
        const modes = this.resolvePromptModes();
        const instruction = localizationManager_1.LocalizationManager.t('agents.goalInstruction', {
            repo: identity.repo,
            root: identity.root,
            currentPath: identity.currentPath,
            request: reqName,
            topology: modes.topology,
            autonomy: modes.autonomy
        });
        const executable = sel.action === 'npx' ? 'npx -y @anthropic-ai/claude-code' : 'claude';
        runInTerminal(`${executable} "${instruction}"`, 'Conn2Flow: Claude Code');
        vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('agents.started', { request: reqName }), 2500);
    }
    static async copyExecutorPrompt() {
        const active = this.requireActiveRequest();
        if (!active)
            return;
        const identity = this.resolvePromptIdentity(active);
        const modes = this.resolvePromptModes();
        const fullPrompt = localizationManager_1.LocalizationManager.t('agents.executorPrompt', {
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
        vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('agents.promptCopied'), 3000);
    }
    static async recordTerminalHandoff(openMarkdownFile) {
        const sddRoot = sddScopeManager_1.SddScopeManager.requireActiveRoot();
        if (!sddRoot)
            return;
        const handoffPath = path.join(sddRoot, 'handoffs', 'CURRENT-HANDOFF.md');
        if (!fs.existsSync(path.dirname(handoffPath))) {
            fs.mkdirSync(path.dirname(handoffPath), { recursive: true });
        }
        if (!fs.existsSync(handoffPath)) {
            const active = this.getActiveRequestFile();
            const identity = this.resolvePromptIdentity(active);
            const initial = localizationManager_1.LocalizationManager.t('agents.handoffInitial', {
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
        vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('agents.handoffOpened'), 2000);
    }
    static async notifyArchitect(openMarkdownFile) {
        if (!sddScopeManager_1.SddScopeManager.requireActiveRoot())
            return;
        await openMarkdownFile('memory/handoffs/CURRENT-HANDOFF.md');
        await vscode.commands.executeCommand('workbench.view.scm');
        vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('agents.reviewReady'), 2500);
    }
}
exports.AgentBridgeManager = AgentBridgeManager;
//# sourceMappingURL=agentBridgeManager.js.map