"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SddScopeManager = void 0;
const vscode = require("vscode");
const path = require("path");
const fs = require("fs");
const crypto_1 = require("crypto");
const projectsManager_1 = require("./projectsManager");
const repositoryLocator_1 = require("../repositoryLocator");
const memoryScopePolicy_1 = require("../memoryScopePolicy");
const localizationManager_1 = require("./localizationManager");
const workspacePreferencesPolicy_1 = require("../workspacePreferencesPolicy");
class SddScopeManager {
    static _currentScopeId = 'core';
    /** `false` enquanto o escopo é só inferido, sem escolha do operador. */
    static _explicit = false;
    static storage;
    static storageKey = 'conn2flow.sdd.scopeId';
    /**
     * Precedência de restauração (REQ-049 / BATCH-051): `settings.json` primeiro,
     * `workspaceState` legado em seguida — migrando workspaces já em uso — e por
     * fim a inferência a partir das pastas abertas.
     */
    static initialize(context) {
        this.storage = context.workspaceState;
        const workspacePaths = vscode.workspace.workspaceFolders?.map(folder => folder.uri.fsPath) || [];
        const settings = vscode.workspace.getConfiguration(workspacePreferencesPolicy_1.PREFERENCE_SECTION).get(workspacePreferencesPolicy_1.PREFERENCE_KEYS.scopeId);
        const workspaceState = this.storage.get(this.storageKey);
        this._explicit = [settings, workspaceState].some(value => (0, workspacePreferencesPolicy_1.recognizeScopeId)(value) !== undefined);
        this._currentScopeId = (0, workspacePreferencesPolicy_1.resolvePersistedPreference)({
            settings,
            workspaceState,
            inferred: (0, repositoryLocator_1.inferScopeIdFromWorkspace)(workspacePaths)
        }, workspacePreferencesPolicy_1.recognizeScopeId, workspacePreferencesPolicy_1.DEFAULT_SCOPE_ID);
    }
    static getCurrentScopeId() {
        return this._currentScopeId;
    }
    static getScopeLabel() {
        return this.getCurrentScope().label;
    }
    /** Projetos sem `memory/` continuam listados, para receberem a orientação do seu estado. */
    static getAvailableScopes() {
        const scopes = [
            this.buildScope('core', '🏛️ Core (Sistema)', 'conn2flow', this.findRepoRoot('conn2flow'))
        ];
        // Projetos Satélites do environment.json
        for (const proj of projectsManager_1.ProjectsManager.getProjectsList()) {
            const root = this.findProjectRoot(proj.id, proj.path);
            if (root)
                scopes.push(this.buildScope(`project:${proj.id}`, `🚀 Projeto: ${proj.name}`, proj.id, root));
        }
        const aiRoot = this.findRepoRoot('conn2flow-ai-workspace');
        if (aiRoot)
            scopes.push(this.buildScope('ai-workspace', '📚 AI Workspace Hub', 'conn2flow-ai-workspace', aiRoot));
        // Pastas abertas que nenhum escopo acima representa.
        for (const folder of vscode.workspace.workspaceFolders || []) {
            const root = folder.uri.fsPath;
            if (scopes.some(scope => scope.root && (0, memoryScopePolicy_1.isSamePath)(scope.root, root)))
                continue;
            scopes.push(this.buildScope(this.folderScopeId(folder.name, root), `📁 ${folder.name}`, folder.name, root));
        }
        return scopes;
    }
    /**
     * A escolha do operador nunca é trocada: se o projeto não está acessível, o
     * escopo é devolvido como indisponível. Só um escopo inferido cede lugar ao
     * projeto que está de fato aberto.
     */
    static getCurrentScope() {
        const scopes = this.getAvailableScopes();
        const found = scopes.find(s => s.id === this._currentScopeId);
        if (this._explicit) {
            const name = this._currentScopeId.replace(/^folder:(.+)#[0-9a-f]{8}$/, '$1');
            return found || this.buildScope(this._currentScopeId, name, name, undefined);
        }
        const open = (vscode.workspace.workspaceFolders || [])
            .map(folder => scopes.find(scope => scope.root && (0, memoryScopePolicy_1.isSamePath)(scope.root, folder.uri.fsPath)))
            .filter((scope) => !!scope);
        if (found && open.some(scope => (0, memoryScopePolicy_1.isSamePath)(scope.root, found.root)))
            return found;
        return open.find(scope => scope.state === 'ready') || open[0] || found || scopes[0];
    }
    /** O hash impede que uma pasta homônima herde a escolha, sem gravar o caminho da máquina. */
    static folderScopeId(name, root) {
        const resolved = path.resolve(root);
        const key = process.platform === 'win32' ? resolved.toLowerCase() : resolved;
        return `folder:${name}#${(0, crypto_1.createHash)('sha256').update(key).digest('hex').slice(0, 8)}`;
    }
    /** `memory/` do escopo ativo; `undefined` sem procurar em outro projeto. */
    static getActiveSddRoot() {
        return this.getCurrentScope().sddPath || undefined;
    }
    /** Como `getActiveSddRoot`, orientando o operador quando a memória não está pronta. */
    static requireActiveRoot() {
        const scope = this.getCurrentScope();
        if (scope.state === 'ready')
            return scope.sddPath;
        this.warnState(scope.state, scope.label, scope.root);
        return undefined;
    }
    static warnState(state, scope, root) {
        const key = state === 'legacy' ? 'sdd.legacyOnly' : state === 'missing' ? 'sdd.folderMissing' : 'sdd.scopeUnavailable';
        vscode.window.showWarningMessage(localizationManager_1.LocalizationManager.t(key, { scope, root }));
    }
    static resolveSddFile(relativePathInSdd) {
        const memoryRoot = this.getActiveSddRoot();
        if (!memoryRoot)
            return undefined;
        const full = path.join(memoryRoot, (0, memoryScopePolicy_1.stripMemoryPrefix)(relativePathInSdd));
        return fs.existsSync(full) ? full : undefined;
    }
    static buildScope(id, label, name, root) {
        const state = (0, memoryScopePolicy_1.inspectMemoryState)(root);
        return {
            id,
            label,
            description: state === 'ready' ? `${name}/${memoryScopePolicy_1.MEMORY_DIRECTORY}` : `${name} · ${localizationManager_1.LocalizationManager.t(`sdd.state.${state}`)}`,
            root: root || '',
            state,
            sddPath: root && state === 'ready' ? path.join(root, memoryScopePolicy_1.MEMORY_DIRECTORY) : ''
        };
    }
    static async selectScope(onChanged) {
        const scopes = this.getAvailableScopes();
        const targetProject = projectsManager_1.ProjectsManager.getTargetProject();
        const activeId = this.getCurrentScope().id;
        const items = scopes.map(s => {
            const isActive = s.id === activeId;
            const isTarget = s.id === `project:${targetProject}`;
            let extra = '';
            if (isActive)
                extra = ' ● ATIVO';
            if (isTarget)
                extra += ' (Projeto Alvo Atual)';
            return {
                label: `${s.label}${extra}`,
                description: s.description,
                detail: s.id
            };
        });
        const sel = await vscode.window.showQuickPick(items, {
            placeHolder: localizationManager_1.LocalizationManager.t('sdd.scopePrompt')
        });
        if (sel && sel.detail) {
            this._currentScopeId = sel.detail;
            this._explicit = true;
            await this.storage?.update(this.storageKey, this._currentScopeId);
            await this.persistScopeSetting(this._currentScopeId);
            const chosen = scopes.find(s => s.id === sel.detail);
            vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('sdd.scopeChanged', { scope: chosen?.label || sel.detail }), 2500);
            if (onChanged) {
                onChanged();
            }
        }
    }
    /** Espelha o escopo ativo em `settings.json` para sobreviver ao reload. */
    static async persistScopeSetting(scopeId) {
        const config = vscode.workspace.getConfiguration(workspacePreferencesPolicy_1.PREFERENCE_SECTION);
        const target = vscode.workspace.workspaceFolders?.length
            ? vscode.ConfigurationTarget.Workspace
            : vscode.ConfigurationTarget.Global;
        try {
            await config.update(workspacePreferencesPolicy_1.PREFERENCE_KEYS.scopeId, scopeId, target);
        }
        catch {
            // workspaceState permanece como fallback
        }
    }
    /** Primeira raiz candidata existente; o estado da memória é avaliado depois. */
    static findRepoRoot(repoName) {
        const folders = vscode.workspace.workspaceFolders || [];
        return (0, repositoryLocator_1.buildRepositoryRootCandidates)(folders.map(folder => folder.uri.fsPath), repoName).find(memoryScopePolicy_1.isDirectory);
    }
    static findProjectRoot(projectId, projPathConfig) {
        const candidates = [];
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
        return candidates.find(memoryScopePolicy_1.isDirectory);
    }
}
exports.SddScopeManager = SddScopeManager;
//# sourceMappingURL=sddScopeManager.js.map