"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProjectsManager = void 0;
exports.isReviewedProjectCommand = isReviewedProjectCommand;
const vscode = require("vscode");
const path = require("path");
const fs = require("fs");
const os = require("os");
const localizationManager_1 = require("./localizationManager");
const executableLocator_1 = require("../executableLocator");
const gitClone_1 = require("../gitClone");
const workspacePreferencesPolicy_1 = require("../workspacePreferencesPolicy");
const projectEnvironmentPolicy_1 = require("../projectEnvironmentPolicy");
const vmDiagnosticsPolicy_1 = require("../vmDiagnosticsPolicy");
const projectConfigEditorPolicy_1 = require("../projectConfigEditorPolicy");
/** Vale sem valor. O Core anterior à REQ-437 a ignora onde ainda não a exige. */
const REMOTE_CONFIRMATION = '--confirmar-remoto';
/** Comandos que gravam no ambiente de um projeto e só começam após a conferência do destino. */
const PROJECT_EFFECTS = {
    'project:sync-files': 'projects.syncFilesEffect',
    'project:sync-core': 'projects.syncCoreEffect',
    'project:update-all': 'projects.updateAllEffect',
    'project:deploy': 'projects.deployEffect',
    'css:rebuild': 'core.cssRebuildEffect'
};
function isReviewedProjectCommand(command) {
    return Object.prototype.hasOwnProperty.call(PROJECT_EFFECTS, command);
}
/** Motivo exibido para cada repositório que não foi clonado. */
const CLONE_REASONS = {
    cloned: 'projects.cloneDone',
    cancelled: 'projects.cloneReasonCancelled',
    timeout: 'projects.cloneReasonTimeout',
    'destination-exists': 'projects.cloneReasonExists',
    'destination-invalid': 'projects.cloneReasonInvalid',
    'git-missing': 'projects.cloneGitMissing',
    failed: 'projects.cloneReasonFailed',
    'not-started': 'projects.cloneReasonNotStarted'
};
class ProjectsManager {
    /** Buffers temporários do Editor Isolado de Dados do Projeto (REQ-080). */
    static scopedConfigSessions = new Map();
    static cloneActive = false;
    static targetProjectChangedEmitter = new vscode.EventEmitter();
    static onTargetProjectChanged = this.targetProjectChangedEmitter.event;
    static toGitPath(value) {
        return value.replace(/^([A-Za-z]):[\\/]/, (_, drive) => `/${drive.toLowerCase()}/`).replace(/\\/g, '/');
    }
    static getCoreRoot() {
        const envPath = this.getEnvironmentFilePath();
        return envPath ? path.resolve(path.dirname(envPath), '..', '..') : undefined;
    }
    static getRepositoryParent() {
        const root = this.getCoreRoot() || vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        return root ? path.dirname(root) : undefined;
    }
    static getGithubOwner() {
        const configured = vscode.workspace.getConfiguration('conn2flow').get('githubOwner', '').trim();
        if (configured)
            return configured;
        const root = this.getCoreRoot();
        const configPath = root ? path.join(root, '.git', 'config') : undefined;
        if (!configPath || !fs.existsSync(configPath))
            return undefined;
        const config = fs.readFileSync(configPath, 'utf8');
        return config.match(/github\.com[/:]([^/\s]+)\//i)?.[1];
    }
    static getEnvironmentFilePath() {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders || workspaceFolders.length === 0) {
            return undefined;
        }
        for (const folder of workspaceFolders) {
            const candidates = [
                path.join(folder.uri.fsPath, 'dev-environment', 'data', 'environment.json'),
                path.join(folder.uri.fsPath, '..', 'conn2flow', 'dev-environment', 'data', 'environment.json'),
                path.join(folder.uri.fsPath, 'environment.json')
            ];
            for (const cand of candidates) {
                if (fs.existsSync(cand)) {
                    return cand;
                }
            }
        }
        return undefined;
    }
    static getEnvironmentTemplatePath() {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders || workspaceFolders.length === 0) {
            return undefined;
        }
        for (const folder of workspaceFolders) {
            const candidates = [
                path.join(folder.uri.fsPath, '..', 'conn2flow', 'dev-environment', 'templates', 'environment', 'environment.json'),
                path.join(folder.uri.fsPath, 'dev-environment', 'templates', 'environment', 'environment.json')
            ];
            for (const cand of candidates) {
                if (fs.existsSync(cand)) {
                    return cand;
                }
            }
        }
        return undefined;
    }
    static getEnvironmentData() {
        const envPath = this.getEnvironmentFilePath();
        if (!envPath || !fs.existsSync(envPath)) {
            return undefined;
        }
        try {
            const raw = fs.readFileSync(envPath, 'utf8');
            return JSON.parse(raw);
        }
        catch {
            return undefined;
        }
    }
    /**
     * `environment.json` continua sendo a fonte da verdade do pipeline; a
     * configuração `conn2flow.projects.activeId` só entra quando o arquivo não é
     * alcançável a partir do workspace aberto (REQ-049 / BATCH-051), evitando que
     * a seleção do operador se perca no reload da janela.
     */
    static getTargetProject() {
        const data = this.getEnvironmentData();
        const target = data?.devEnvironment?.projectTarget;
        if (typeof target === 'string' && data?.devProjects?.[target]) {
            return target;
        }
        const persisted = (0, workspacePreferencesPolicy_1.recognizeProjectId)(vscode.workspace.getConfiguration(workspacePreferencesPolicy_1.PREFERENCE_SECTION).get(workspacePreferencesPolicy_1.PREFERENCE_KEYS.activeProjectId));
        if (persisted && (!data?.devProjects || data.devProjects[persisted])) {
            return persisted;
        }
        return undefined;
    }
    static getProject(projectId) {
        return projectId ? this.getProjectsList().find(project => project.id === projectId) : undefined;
    }
    static isTargetVm() {
        const data = this.getEnvironmentData();
        return (0, projectEnvironmentPolicy_1.isVmProject)(data, this.getTargetProject());
    }
    /** O arquivo que o Core em `root` vai ler, e não o que o painel leu. */
    static readCoreEnvironment(root) {
        try {
            return JSON.parse(fs.readFileSync(path.join(root, 'dev-environment', 'data', 'environment.json'), 'utf8'));
        }
        catch {
            return undefined;
        }
    }
    /** Transporte de um destino SSH e, sem `local: true`, o aviso de alvo remoto. */
    static describeSsh(local) {
        return localizationManager_1.LocalizationManager.t(local ? 'projects.syncFilesLocalServer' : 'projects.syncFilesRemoteServer');
    }
    static remoteAlert(project, destination) {
        return localizationManager_1.LocalizationManager.t('command.remoteAlert', { project, destination });
    }
    /** Endereço do site no `environment.json`, para o operador reconhecer o destino. */
    static siteField(project) {
        return typeof project?.url === 'string' && project.url.trim()
            ? [{ id: 'url', label: localizationManager_1.LocalizationManager.t('projects.siteAddress'), value: project.url }] : [];
    }
    /**
     * O transporte que a conferência considerou. O Core o lê do ambiente, onde ele vale mais que
     * o `environment.json`: por isso vai fixado na execução, inclusive quando ausente.
     */
    static transport() {
        const transport = process.env.C2F_PROJECT_TRANSPORT ?? '';
        return { transport, environment: { C2F_PROJECT_TRANSPORT: transport || null } };
    }
    /** `PUBLIC_PATH` do `gestor/.env` do Core: é onde os assets saem quando o alvo não é SSH. */
    static corePublicPath(root) {
        let text;
        try {
            text = fs.readFileSync(path.join(root, 'gestor', '.env'), 'utf8');
        }
        catch {
            return undefined;
        }
        const value = /^[ \t]*PUBLIC_PATH[ \t]*=(.*)$/m.exec(text)?.[1].trim().replace(/^"+|"+$/g, '').replace(/^'+|'+$/g, '').trim();
        return value ? `${value.replace(/\\/g, '/').replace(/\/+$/, '')}/dist` : undefined;
    }
    /** Destino da última etapa das atualizações, que não é a mesma pasta dos arquivos. */
    static assetsPlace(root, ssh, project, installed = false) {
        const server = ssh ? (0, projectEnvironmentPolicy_1.sshAssets)(project, installed) : undefined;
        const destination = ssh ? server?.destination : this.corePublicPath(root);
        if (!destination) {
            return { value: localizationManager_1.LocalizationManager.t('projects.assetsNone', ssh ? { key: 'ssh_public_path', file: 'environment.json' } : { key: 'PUBLIC_PATH', file: 'gestor/.env' }) };
        }
        return { value: server?.optional ? localizationManager_1.LocalizationManager.t('core.updateAssetsIfPublished', { destination }) : destination, destination };
    }
    /** Origem, destino, transporte e efeito reais de um comando que grava no ambiente do projeto. */
    static reviewProjectCommand(command, root, projectId) {
        const data = this.readCoreEnvironment(root);
        const { transport, environment } = this.transport();
        if (command === 'css:rebuild')
            return this.reviewCssRebuild(data, root, projectId);
        const deploy = command === 'project:deploy' ? (0, projectEnvironmentPolicy_1.planDeploy)(data, projectId) : undefined;
        const plan = command === 'project:deploy' ? deploy : (0, projectEnvironmentPolicy_1.planProjectDestination)(data, projectId, transport);
        // Só `project:sync-core` não lê a pasta do projeto; os outros não funcionam sem ela.
        const source = (deploy ?? (0, projectEnvironmentPolicy_1.planSyncFiles)(data, projectId, transport))?.source;
        if (!plan || (!source && command !== 'project:sync-core'))
            return undefined;
        const place = (value) => this.placeInCore(root, value);
        const destinations = [plan.ssh || deploy ? plan.destination : place(plan.destination)];
        const project = data?.devProjects?.[projectId];
        if (command === 'project:update-all' && !plan.ssh && typeof project?.path_tests === 'string') {
            // Os arquivos vão para `target`; manutenção e CSS usam `path_tests`, que pode ser outra pasta.
            const tests = place(project.path_tests.replace(/\/$/, ''));
            if (project.path_tests.trim() && !destinations.includes(tests))
                destinations.push(tests);
        }
        const update = command === 'project:update-all';
        const assets = update ? this.assetsPlace(root, plan.ssh, project) : undefined;
        // Por SSH, o `.env` de uma pasta local vence o do servidor na etapa de CSS.
        const cssNote = update && plan.ssh
            ? ` ${localizationManager_1.LocalizationManager.t('core.cssLocalEnv', { folder: place((0, projectEnvironmentPolicy_1.cssEnvironmentFolder)(project)) })}` : '';
        const written = [...destinations, ...(assets?.destination ? [assets.destination] : [])];
        const sourceLabel = localizationManager_1.LocalizationManager.t('projects.syncFilesSource');
        const coreSource = path.join(root, 'gestor');
        const sources = {
            'project:sync-files': [{ id: 'source', label: sourceLabel, value: place(source ?? '') }],
            'project:sync-core': [{ id: 'source', label: sourceLabel, value: coreSource }],
            'project:update-all': [
                { id: 'source', label: sourceLabel, value: place(source ?? '') },
                { id: 'coreSource', label: localizationManager_1.LocalizationManager.t('projects.coreSource'), value: coreSource },
                { id: 'maintenance', label: localizationManager_1.LocalizationManager.t('projects.maintenance'), value: localizationManager_1.LocalizationManager.t('projects.maintenanceOn') }
            ],
            'project:deploy': [{ id: 'source', label: sourceLabel, value: place(source ?? '') }]
        };
        return {
            summary: localizationManager_1.LocalizationManager.t(PROJECT_EFFECTS[command]) + (plan.local ? cssNote : ''),
            ...(plan.local ? {} : { alert: this.remoteAlert(projectId, written.join(' · ')) + cssNote }),
            environment,
            // Em VM local, as etapas de CSS e de assets de `project:update-all` também rodam no servidor.
            ...(!plan.local || (update && plan.ssh)
                ? { confirmedArgs: [REMOTE_CONFIRMATION] } : {}),
            fields: [
                { id: 'destination', label: localizationManager_1.LocalizationManager.t('projects.syncFilesDestination'), value: destinations.join(' · ') },
                { id: 'destinationKind', label: localizationManager_1.LocalizationManager.t('projects.syncFilesKind'), value: plan.ssh ? this.describeSsh(plan.local) : localizationManager_1.LocalizationManager.t(deploy ? 'core.updateApi' : 'projects.syncFilesFolder') },
                ...(assets ? [{ id: 'assets', label: localizationManager_1.LocalizationManager.t('projects.assets'), value: assets.value }] : []),
                ...(deploy ? [] : this.siteField(project)),
                ...sources[command]
            ]
        };
    }
    /** `css:rebuild` grava no banco do `.env` local ou, sem ele e com a confirmação, dentro do servidor SSH. */
    static reviewCssRebuild(data, root, projectId) {
        const { transport, environment } = this.transport();
        const plan = (0, projectEnvironmentPolicy_1.planCssRebuild)(data, projectId, transport);
        if (!plan)
            return undefined;
        const destination = this.placeInCore(root, plan.destination);
        const say = (key) => localizationManager_1.LocalizationManager.t(key, { project: projectId, destination, server: plan.server ?? '' });
        return {
            summary: say(PROJECT_EFFECTS['css:rebuild']) + (plan.server && plan.local ? ` ${say('core.cssRebuildRefused')}` : ''),
            ...(plan.local ? {} : {
                alert: say('core.cssRebuildRemote') + (plan.server ? ` ${say('core.cssRebuildRemoteServer')}` : ''),
                confirmedArgs: [REMOTE_CONFIRMATION]
            }),
            environment,
            fields: [
                { id: 'destination', label: localizationManager_1.LocalizationManager.t('core.cssRebuildFolder'), value: destination },
                ...(plan.server ? [{ id: 'server', label: localizationManager_1.LocalizationManager.t('core.cssRebuildServer'), value: plan.server }] : []),
                ...this.siteField(data?.devProjects?.[projectId])
            ]
        };
    }
    /** Os scripts rodam na raiz do Core: é dela que parte um caminho relativo. */
    static placeInCore(root, value) {
        return /^([A-Za-z]:)?[\\/]/.test(value) ? value : path.join(root, value);
    }
    /**
     * O alvo de `manager:update-all` vai sempre escrito em `--target=`. Sem alvo utilizável,
     * `--build-only` impede o Core de escolher um por conta própria.
     */
    static reviewCoreUpdate(root) {
        const data = this.readCoreEnvironment(root);
        const { transport, environment } = this.transport();
        const steps = (0, projectEnvironmentPolicy_1.planCoreUpdate)(data, transport);
        if (!steps)
            return undefined;
        // CSS e assets são etapas próprias, com destinos próprios. Pela API, quem as faz é o servidor.
        const [first] = steps;
        const project = first?.id === '__core__' ? data?.devEnvironment : data?.devProjects?.[first?.id ?? ''];
        const ssh = first?.transport === 'ssh';
        const assets = first && first.transport !== 'api' ? this.assetsPlace(root, ssh, project, true) : undefined;
        const cssNote = ssh ? ` ${localizationManager_1.LocalizationManager.t('core.cssLocalEnv', { folder: this.placeInCore(root, (0, projectEnvironmentPolicy_1.cssEnvironmentFolder)(project)) })}` : '';
        const remote = steps.filter(step => !step.local);
        const transports = { docker: () => localizationManager_1.LocalizationManager.t('core.updateDocker'), api: () => localizationManager_1.LocalizationManager.t('core.updateApi') };
        return {
            summary: localizationManager_1.LocalizationManager.t('core.updateEffect') + (remote.length ? '' : cssNote),
            ...(remote.length ? {
                alert: this.remoteAlert(steps[0].id, [...remote.map(step => step.destination), ...(ssh && assets ? [assets.value] : [])].join(' · ')) + cssNote
            } : {}),
            environment,
            confirmedArgs: steps.length ? [`--target=${steps[0].id}`, ...(remote.length ? [REMOTE_CONFIRMATION] : [])] : ['--build-only'],
            fields: [
                { id: 'source', label: localizationManager_1.LocalizationManager.t('projects.syncFilesSource'), value: path.join(root, 'gestor') },
                ...(steps.length ? steps.flatMap((step, index) => [
                    { id: `destination${index || ''}`, label: localizationManager_1.LocalizationManager.t(index ? 'core.updateFallback' : 'core.updatePossible'), value: `${step.destination} [${step.id === '__core__' ? 'devEnvironment' : step.id}]` },
                    { id: `destinationKind${index || ''}`, label: localizationManager_1.LocalizationManager.t('projects.syncFilesKind'), value: step.transport === 'ssh' ? this.describeSsh(step.local) : transports[step.transport]() }
                ]) : [{ id: 'destination', label: localizationManager_1.LocalizationManager.t('core.updatePossible'), value: localizationManager_1.LocalizationManager.t('core.updateBuildOnly') }]),
                ...(assets ? [{ id: 'assets', label: localizationManager_1.LocalizationManager.t('projects.assets'), value: assets.value }] : [])
            ]
        };
    }
    static getTargetVmConnection() {
        const project = this.getProject(this.getTargetProject());
        return (0, vmDiagnosticsPolicy_1.normalizeVmConnection)(project ? {
            user: project.ssh_user,
            host: project.ssh_host,
            port: project.ssh_port ?? 22,
            targetPath: project.ssh_target_path
        } : undefined);
    }
    static getProjectsList() {
        const data = this.getEnvironmentData();
        const list = [];
        if (data && data.devProjects) {
            for (const [id, proj] of Object.entries(data.devProjects)) {
                list.push({
                    id,
                    name: proj.name || id,
                    path: proj.path || '',
                    path_tests: proj.path_tests,
                    local: proj.local,
                    url: proj.url,
                    deploy_mode: proj.deploy_mode,
                    ssh_user: proj.ssh_user,
                    ssh_host: proj.ssh_host,
                    ssh_port: proj.ssh_port,
                    ssh_target_path: proj.ssh_target_path
                });
            }
        }
        return list;
    }
    static async setTargetProject(projectId, onUpdated) {
        const envPath = this.getEnvironmentFilePath();
        if (!envPath || !fs.existsSync(envPath)) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('projects.environmentMissing'));
            return;
        }
        try {
            const data = this.getEnvironmentData();
            if (!data)
                return;
            if (!data.devEnvironment) {
                data.devEnvironment = {};
            }
            data.devEnvironment.projectTarget = projectId;
            fs.writeFileSync(envPath, JSON.stringify(data, null, 2), 'utf8');
            await this.persistActiveProjectId(projectId);
            this.targetProjectChangedEmitter.fire(projectId);
            vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('projects.targetChanged', { target: projectId }), 3000);
            if (onUpdated) {
                onUpdated();
            }
        }
        catch (err) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('common.error', { message: err.message }));
        }
    }
    /** Espelha o projeto alvo em `settings.json` para sobreviver ao reload. */
    static async persistActiveProjectId(projectId) {
        const config = vscode.workspace.getConfiguration(workspacePreferencesPolicy_1.PREFERENCE_SECTION);
        const target = vscode.workspace.workspaceFolders?.length
            ? vscode.ConfigurationTarget.Workspace
            : vscode.ConfigurationTarget.Global;
        try {
            await config.update(workspacePreferencesPolicy_1.PREFERENCE_KEYS.activeProjectId, projectId, target);
        }
        catch {
            // environment.json permanece como fonte da verdade
        }
    }
    static async addNewProject(onUpdated) {
        const envPath = this.getEnvironmentFilePath();
        if (!envPath || !fs.existsSync(envPath)) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('projects.environmentMissing'));
            return;
        }
        const coreRoot = this.getCoreRoot();
        const parent = this.getRepositoryParent();
        if (!coreRoot || !parent) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('common.error', { message: 'Raiz dos repositórios não encontrada.' }));
            return;
        }
        const existingIds = new Set(Object.keys(this.getEnvironmentData()?.devProjects || {}));
        // REQ-080 / BATCH-082: todas as caixas usam ignoreFocusOut para sobreviver
        // ao Alt+Tab (copiar/colar de outra janela) e chegam pré-preenchidas e editáveis.
        const id = (await vscode.window.showInputBox({
            prompt: localizationManager_1.LocalizationManager.t('projects.idPrompt'),
            placeHolder: 'ex: meu-novo-projeto',
            ignoreFocusOut: true,
            validateInput: value => {
                const trimmed = value.trim();
                if (!trimmed)
                    return localizationManager_1.LocalizationManager.t('projects.fieldRequired');
                if (!/^[a-zA-Z0-9._-]+$/.test(trimmed))
                    return localizationManager_1.LocalizationManager.t('projects.idInvalid');
                if (existingIds.has(trimmed))
                    return localizationManager_1.LocalizationManager.t('projects.idExists', { id: trimmed });
                return undefined;
            }
        }))?.trim();
        if (!id)
            return;
        const name = (await vscode.window.showInputBox({
            prompt: localizationManager_1.LocalizationManager.t('projects.namePrompt'),
            placeHolder: 'ex: Meu Novo Projeto',
            value: id,
            ignoreFocusOut: true,
            validateInput: value => value.trim() ? undefined : localizationManager_1.LocalizationManager.t('projects.fieldRequired')
        }))?.trim();
        if (!name)
            return;
        const isLocalChoice = await vscode.window.showQuickPick([localizationManager_1.LocalizationManager.t('common.yesLocal'), localizationManager_1.LocalizationManager.t('common.noRemote')], {
            placeHolder: localizationManager_1.LocalizationManager.t('projects.localPrompt'),
            ignoreFocusOut: true
        });
        if (!isLocalChoice)
            return;
        const isLocal = isLocalChoice === localizationManager_1.LocalizationManager.t('common.yesLocal');
        const defaultUrl = `http://localhost/${id}/`;
        const url = (await vscode.window.showInputBox({
            prompt: localizationManager_1.LocalizationManager.t('projects.urlPrompt'),
            placeHolder: 'ex: http://localhost/meu-novo-projeto/ ou https://meusite.com/',
            value: defaultUrl,
            ignoreFocusOut: true,
            validateInput: value => value.trim() ? undefined : localizationManager_1.LocalizationManager.t('projects.fieldRequired')
        }))?.trim();
        if (!url)
            return;
        const projectPath = (await vscode.window.showInputBox({
            prompt: localizationManager_1.LocalizationManager.t('projects.pathPrompt'),
            value: this.toGitPath(path.join(parent, id, 'gestor')),
            ignoreFocusOut: true,
            validateInput: value => value.trim() ? undefined : localizationManager_1.LocalizationManager.t('projects.fieldRequired')
        }))?.trim();
        if (!projectPath)
            return;
        let pathTests = '';
        if (isLocal) {
            const answer = await vscode.window.showInputBox({
                prompt: localizationManager_1.LocalizationManager.t('projects.pathTestsPrompt'),
                value: this.toGitPath(path.join(coreRoot, 'dev-environment', 'data', 'sites', 'localhost', id)) + '/',
                ignoreFocusOut: true
            });
            if (answer === undefined)
                return;
            pathTests = answer.trim();
        }
        try {
            const data = this.getEnvironmentData();
            if (!data)
                return;
            if (!data.devProjects) {
                data.devProjects = {};
            }
            data.devProjects[id] = {
                name,
                path: projectPath,
                path_tests: pathTests,
                local: isLocal,
                gitDeploy: false,
                gitDeployBaseRef: 'HEAD',
                url,
                api: {}
            };
            fs.writeFileSync(envPath, JSON.stringify(data, null, 2), 'utf8');
            vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('projects.saved', { name, id }), 3000);
            if (onUpdated) {
                onUpdated();
            }
        }
        catch (err) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('common.error', { message: err.message }));
        }
    }
    static async syncWithTemplate(onUpdated) {
        const templatePath = this.getEnvironmentTemplatePath();
        const envPath = this.getEnvironmentFilePath();
        if (!templatePath || !fs.existsSync(templatePath)) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('projects.templateMissing'));
            return;
        }
        if (!envPath) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('projects.environmentMissing'));
            return;
        }
        try {
            const templateRaw = fs.readFileSync(templatePath, 'utf8');
            const template = JSON.parse(templateRaw);
            let targetData = {};
            if (fs.existsSync(envPath)) {
                targetData = JSON.parse(fs.readFileSync(envPath, 'utf8'));
            }
            // Função de deep merge preservando dados existentes
            const mergeMissing = (tmpl, target) => {
                for (const key of Object.keys(tmpl)) {
                    if (key === 'devProjects')
                        continue; // Projetos reais não são sobrescritos
                    if (target[key] === undefined) {
                        target[key] = tmpl[key];
                    }
                    else if (typeof tmpl[key] === 'object' && tmpl[key] !== null && !Array.isArray(tmpl[key])) {
                        mergeMissing(tmpl[key], target[key]);
                    }
                }
            };
            mergeMissing(template, targetData);
            fs.writeFileSync(envPath, JSON.stringify(targetData, null, 2), 'utf8');
            vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('projects.syncSucceeded'), 3000);
            if (onUpdated) {
                onUpdated();
            }
        }
        catch (err) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('common.error', { message: err.message }));
        }
    }
    static sessionKey(filePath) {
        const normalized = path.normalize(filePath);
        return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
    }
    /**
     * REQ-080 / BATCH-082: abre um JSON temporário contendo somente
     * `devProjects[projectId]`, sem expor outros projetos nem chaves globais.
     */
    static async openScopedProjectConfig(projectId) {
        if (!projectId) {
            vscode.window.showWarningMessage(localizationManager_1.LocalizationManager.t('projects.noTargetWarning'));
            return;
        }
        const envPath = this.getEnvironmentFilePath();
        if (!envPath || !fs.existsSync(envPath)) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('projects.environmentMissing'));
            return;
        }
        let project;
        try {
            project = (0, projectConfigEditorPolicy_1.extractProjectConfig)(JSON.parse(fs.readFileSync(envPath, 'utf8')), projectId);
        }
        catch (err) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('projects.configEnvironmentInvalid', { message: err.message }));
            return;
        }
        if (!project) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('projects.conflictProjectMissing', { project: projectId }));
            return;
        }
        try {
            let session = [...this.scopedConfigSessions.values()].find(item => item.projectId === projectId && fs.existsSync(item.filePath));
            const openDoc = session && vscode.workspace.textDocuments.find(doc => this.sessionKey(doc.uri.fsPath) === this.sessionKey(session.filePath));
            if (!session) {
                const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-project-config-'));
                const filePath = path.join(dir, (0, projectConfigEditorPolicy_1.scopedConfigFileName)(projectId));
                session = { projectId, envPath, filePath, dir };
                this.scopedConfigSessions.set(this.sessionKey(filePath), session);
                fs.writeFileSync(filePath, (0, projectConfigEditorPolicy_1.serializeProjectConfig)(project), 'utf8');
            }
            else if (!openDoc?.isDirty) {
                session.envPath = envPath;
                fs.writeFileSync(session.filePath, (0, projectConfigEditorPolicy_1.serializeProjectConfig)(project), 'utf8');
            }
            const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(session.filePath));
            await vscode.window.showTextDocument(doc, { preview: false });
            vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('projects.configOpened', { project: projectId }), 4000);
        }
        catch (err) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('common.error', { message: err.message }));
        }
    }
    /** Registra a sincronização ao salvar (Ctrl+S) e a limpeza ao fechar a aba. */
    static registerScopedProjectConfigEditor(onUpdated) {
        const onSave = vscode.workspace.onDidSaveTextDocument(doc => {
            const session = this.scopedConfigSessions.get(this.sessionKey(doc.uri.fsPath));
            if (session) {
                this.applyScopedProjectConfig(session, doc.getText(), onUpdated);
            }
        });
        const onClose = vscode.workspace.onDidCloseTextDocument(doc => {
            const key = this.sessionKey(doc.uri.fsPath);
            const session = this.scopedConfigSessions.get(key);
            if (session) {
                this.scopedConfigSessions.delete(key);
                this.removeScopedSessionFiles(session);
            }
        });
        return vscode.Disposable.from(onSave, onClose, { dispose: () => this.disposeScopedProjectConfigSessions() });
    }
    static applyScopedProjectConfig(session, editedText, onUpdated) {
        let environmentText;
        try {
            environmentText = fs.readFileSync(session.envPath, 'utf8');
        }
        catch {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('projects.environmentMissing'));
            return false;
        }
        const result = (0, projectConfigEditorPolicy_1.mergeProjectConfig)(environmentText, session.projectId, editedText);
        if (!result.ok) {
            const key = result.reason === 'invalidJson' ? 'projects.configInvalidJson'
                : result.reason === 'notObject' ? 'projects.configNotObject'
                    : result.reason === 'environmentInvalid' ? 'projects.configEnvironmentInvalid'
                        : 'projects.conflictProjectMissing';
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t(key, { project: session.projectId, message: result.message || '' }));
            return false;
        }
        try {
            fs.writeFileSync(session.envPath, result.text, 'utf8');
        }
        catch (err) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('common.error', { message: err.message }));
            return false;
        }
        vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('projects.configSaved', { project: session.projectId }), 4000);
        if (onUpdated) {
            onUpdated();
        }
        return true;
    }
    static removeScopedSessionFiles(session) {
        try {
            fs.rmSync(session.dir, { recursive: true, force: true });
        }
        catch {
            // Limpeza best-effort: o diretório fica em os.tmpdir() e contém apenas o próprio buffer.
        }
    }
    static disposeScopedProjectConfigSessions() {
        for (const session of this.scopedConfigSessions.values()) {
            this.removeScopedSessionFiles(session);
        }
        this.scopedConfigSessions.clear();
    }
    /**
     * REQ-080 / BATCH-082 (pedido iterativo do operador): remove somente
     * `devProjects[projectId]` do `environment.json`, após confirmação modal.
     * Arquivos e repositórios do projeto no disco não são tocados.
     */
    static async deleteProject(projectId, onUpdated) {
        if (!projectId) {
            return false;
        }
        const envPath = this.getEnvironmentFilePath();
        if (!envPath || !fs.existsSync(envPath)) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('projects.environmentMissing'));
            return false;
        }
        const confirmLabel = localizationManager_1.LocalizationManager.t('projects.deleteConfirmButton');
        const answer = await vscode.window.showWarningMessage(localizationManager_1.LocalizationManager.t('projects.deleteConfirm', { project: projectId }), { modal: true, detail: localizationManager_1.LocalizationManager.t('projects.deleteConfirmDetail', { project: projectId }) }, confirmLabel);
        if (answer !== confirmLabel) {
            return false;
        }
        try {
            const result = (0, projectConfigEditorPolicy_1.removeProjectConfig)(fs.readFileSync(envPath, 'utf8'), projectId);
            if (!result.ok) {
                const key = result.reason === 'environmentInvalid' ? 'projects.configEnvironmentInvalid' : 'projects.conflictProjectMissing';
                vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t(key, { project: projectId, message: result.message || '' }));
                return false;
            }
            fs.writeFileSync(envPath, result.text, 'utf8');
            if (result.wasTarget) {
                this.targetProjectChangedEmitter.fire('');
            }
            vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('projects.deleted', { project: projectId }), 5000);
            if (onUpdated) {
                onUpdated();
            }
            return true;
        }
        catch (err) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('common.error', { message: err.message }));
            return false;
        }
    }
    static async openActiveEnvironment() {
        const envPath = this.getEnvironmentFilePath();
        if (envPath && fs.existsSync(envPath)) {
            const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(envPath));
            await vscode.window.showTextDocument(doc);
        }
        else {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('projects.environmentMissing'));
        }
    }
    static async openTemplateEnvironment() {
        const tmplPath = this.getEnvironmentTemplatePath();
        if (tmplPath && fs.existsSync(tmplPath)) {
            const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(tmplPath));
            await vscode.window.showTextDocument(doc);
        }
        else {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('projects.templateMissing'));
        }
    }
    static checkAdjacentRepositories() {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders || workspaceFolders.length === 0)
            return [];
        const rootParent = this.getRepositoryParent() || path.join(workspaceFolders[0].uri.fsPath, '..');
        const repos = ['conn2flow', 'lumix', 'transformamp', 'conn2flow-site'];
        return repos.map(repo => {
            const full = path.join(rootParent, repo);
            return {
                name: repo,
                exists: fs.existsSync(full),
                path: full
            };
        });
    }
    /** `_runInTerminal` permanece na assinatura por compatibilidade; a clonagem não usa mais o terminal. */
    static async cloneMissingRepository(_runInTerminal, onUpdated) {
        if (!vscode.workspace.isTrusted) {
            vscode.window.showWarningMessage(localizationManager_1.LocalizationManager.t('command.trustRequired'));
            return;
        }
        if (this.cloneActive) {
            vscode.window.showWarningMessage(localizationManager_1.LocalizationManager.t('projects.cloneBusy'));
            return;
        }
        const repos = this.checkAdjacentRepositories();
        const missing = repos.filter(r => !r.exists);
        if (missing.length === 0) {
            vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('projects.allPresent'), 3000);
            return;
        }
        let owner = this.getGithubOwner();
        if (!owner) {
            owner = await vscode.window.showInputBox({ prompt: localizationManager_1.LocalizationManager.t('projects.githubOwnerPrompt') });
        }
        if (!owner)
            return;
        if (!(0, gitClone_1.isGithubOwner)(owner)) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('projects.cloneOwnerInvalid', { owner }));
            return;
        }
        const items = missing.map(m => ({
            label: `📥 Clonar ${m.name}`,
            description: `https://github.com/${owner}/${m.name}.git`,
            repo: m.name
        }));
        if (missing.length > 1) {
            items.unshift({
                label: '🚀 Clonar TODOS os Repositórios Faltantes',
                description: missing.map(m => m.name).join(', '),
                repo: '__all__'
            });
        }
        const sel = await vscode.window.showQuickPick(items, {
            placeHolder: localizationManager_1.LocalizationManager.t('projects.clonePrompt')
        });
        if (!sel)
            return;
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders || workspaceFolders.length === 0)
            return;
        const parentPath = this.getRepositoryParent() || path.join(workspaceFolders[0].uri.fsPath, '..');
        const names = sel.repo === '__all__' ? missing.map(m => m.name) : [sel.repo];
        await this.cloneRepositories(owner, names, parentPath);
        onUpdated?.();
    }
    /** Clona em sequência, sem shell, e informa o resultado confirmado de cada repositório. */
    static async cloneRepositories(owner, names, parentPath) {
        const git = (0, executableLocator_1.findExecutable)('git');
        if (!git) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('projects.cloneGitMissing'));
            return;
        }
        // Dois seletores podem estar abertos ao mesmo tempo; a checagem vale também na hora de iniciar.
        if (this.cloneActive) {
            vscode.window.showWarningMessage(localizationManager_1.LocalizationManager.t('projects.cloneBusy'));
            return;
        }
        const results = new Map();
        let cancelled = false;
        this.cloneActive = true;
        try {
            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: localizationManager_1.LocalizationManager.t('projects.cloneTitle'),
                cancellable: true
            }, async (progress, token) => {
                const controller = new AbortController();
                const subscription = token.onCancellationRequested(() => controller.abort());
                if (token.isCancellationRequested)
                    controller.abort();
                try {
                    for (const [index, name] of names.entries()) {
                        if (controller.signal.aborted)
                            break;
                        const step = `${index + 1}/${names.length} · ${name}`;
                        progress.report({ message: step });
                        let shown = '';
                        const result = await (0, gitClone_1.cloneRepository)({
                            git,
                            url: `https://github.com/${owner}/${name}.git`,
                            parent: parentPath,
                            name,
                            signal: controller.signal,
                            onProgress: line => {
                                // O Git repete a mesma etapa a cada 1%; a notificação só muda a cada 10%.
                                const key = line.replace(/(\d)%.*$/, '%');
                                if (key === shown)
                                    return;
                                shown = key;
                                progress.report({ message: `${step} · ${line}` });
                            }
                        });
                        results.set(name, result);
                        if (result.status === 'git-missing')
                            break;
                    }
                }
                finally {
                    subscription.dispose();
                }
                cancelled = controller.signal.aborted;
            });
        }
        finally {
            this.cloneActive = false;
        }
        this.reportCloneResults(names, results, cancelled, parentPath);
    }
    static reportCloneResults(names, results, cancelled, parentPath) {
        const cloned = names.filter(name => results.get(name)?.status === 'cloned');
        if (cloned.length === names.length) {
            vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('projects.cloneDone', { names: cloned.join(', '), path: parentPath }), 10000);
            return;
        }
        const problems = names.filter(name => !cloned.includes(name)).map(name => {
            const result = results.get(name);
            const reason = localizationManager_1.LocalizationManager.t(CLONE_REASONS[result?.status || 'not-started'], { detail: result?.detail || '-' });
            const leftover = result?.leftover
                ? ` ${localizationManager_1.LocalizationManager.t('projects.cloneLeftover', { path: result.leftover })}`
                : '';
            return `${name}: ${reason}${leftover}`;
        }).join(' · ');
        const message = localizationManager_1.LocalizationManager.t(cancelled ? 'projects.cloneCancelled' : 'projects.cloneIncomplete', {
            done: cloned.length,
            total: names.length,
            names: cloned.join(', ') || '-',
            problems
        });
        if (cancelled || cloned.length > 0)
            vscode.window.showWarningMessage(message);
        else
            vscode.window.showErrorMessage(message);
    }
    static async scaffoldNewSatelliteProject(onUpdated) {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders || workspaceFolders.length === 0) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('common.noWorkspace'));
            return;
        }
        const id = await vscode.window.showInputBox({
            prompt: localizationManager_1.LocalizationManager.t('projects.idPrompt'),
            placeHolder: 'ex: meu-satelite'
        });
        if (!id)
            return;
        const name = await vscode.window.showInputBox({
            prompt: localizationManager_1.LocalizationManager.t('projects.namePrompt'),
            placeHolder: 'ex: Meu Projeto Satélite'
        });
        if (!name)
            return;
        const url = await vscode.window.showInputBox({
            prompt: localizationManager_1.LocalizationManager.t('projects.urlPrompt'),
            placeHolder: `ex: http://localhost/${id}/`
        });
        const isLocalChoice = await vscode.window.showQuickPick([localizationManager_1.LocalizationManager.t('common.yesLocal'), localizationManager_1.LocalizationManager.t('common.noRemote')], {
            placeHolder: localizationManager_1.LocalizationManager.t('projects.localPrompt')
        });
        const isLocal = isLocalChoice ? isLocalChoice === localizationManager_1.LocalizationManager.t('common.yesLocal') : true;
        try {
            const parentDir = path.join(workspaceFolders[0].uri.fsPath, '..');
            const projectDir = path.join(parentDir, id);
            // Criar pastas físicas do scaffold
            const subdirs = [
                path.join(projectDir, 'gestor', 'modulos'),
                path.join(projectDir, 'gestor', 'assets'),
                path.join(projectDir, 'gestor', 'resources'),
                path.join(projectDir, 'docs')
            ];
            for (const d of subdirs) {
                if (!fs.existsSync(d)) {
                    fs.mkdirSync(d, { recursive: true });
                }
            }
            // Criar README.md básico
            const readmePath = path.join(projectDir, 'README.md');
            if (!fs.existsSync(readmePath)) {
                const readmeContent = `# ${name}\n\nProjeto satélite Conn2Flow provisionado via Conn2Flow Dev Tools.\n\n- **Identificador**: \`${id}\`\n- **URL**: ${url || `http://localhost/${id}/`}\n- **Criado em**: ${new Date().toISOString()}\n`;
                fs.writeFileSync(readmePath, readmeContent, 'utf8');
            }
            // Cadastrar no environment.json ativo
            const envPath = this.getEnvironmentFilePath();
            if (envPath && fs.existsSync(envPath)) {
                const data = JSON.parse(fs.readFileSync(envPath, 'utf8'));
                if (!data.devProjects)
                    data.devProjects = {};
                const coreRoot = this.getCoreRoot();
                if (!coreRoot)
                    throw new Error('Raiz do Core não encontrada.');
                data.devProjects[id] = {
                    name,
                    path: this.toGitPath(path.join(projectDir, 'gestor')),
                    path_tests: isLocal ? this.toGitPath(path.join(coreRoot, 'dev-environment', 'data', 'sites', 'localhost', id)) + '/' : '',
                    local: isLocal,
                    gitDeploy: false,
                    gitDeployBaseRef: 'HEAD',
                    url: url || `http://localhost/${id}/`,
                    api: {
                        access_token: '',
                        refresh_token: '',
                        token_type: 'Bearer',
                        expires_in: 3600,
                        scope: 'read write'
                    }
                };
                fs.writeFileSync(envPath, JSON.stringify(data, null, 2), 'utf8');
            }
            vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('projects.scaffolded', { name, id }), 3000);
            if (onUpdated) {
                onUpdated();
            }
        }
        catch (err) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('common.error', { message: err.message }));
        }
    }
}
exports.ProjectsManager = ProjectsManager;
//# sourceMappingURL=projectsManager.js.map