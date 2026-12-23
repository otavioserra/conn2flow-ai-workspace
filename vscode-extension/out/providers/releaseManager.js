"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReleaseManager = void 0;
const vscode = require("vscode");
const path = require("path");
const fs = require("fs");
const crypto_1 = require("crypto");
const child_process_1 = require("child_process");
const util_1 = require("util");
const executableLocator_1 = require("../executableLocator");
const actionFormPanel_1 = require("./actionFormPanel");
const commandRunner_1 = require("./commandRunner");
const coreCli_1 = require("./coreCli");
const localizationManager_1 = require("./localizationManager");
const workspaceLocator_1 = require("./workspaceLocator");
const releasePolicy_1 = require("../releasePolicy");
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
class ReleaseManager {
    static permission = 'unknown';
    static viewerPermission = '';
    static repositoryUrl;
    /** Core ao qual `repositoryUrl` pertence. */
    static repositoryRoot;
    static context;
    static executionGates = new Map();
    static initialize(context) {
        this.context = context;
        this.executionGates.clear();
    }
    static get permissionState() {
        return this.permission;
    }
    static get permissionLabel() {
        return this.viewerPermission || localizationManager_1.LocalizationManager.t('common.unknown');
    }
    static canExecute(product) {
        return this.executionGates.get(product)?.canExecute === true;
    }
    static executionBlockerLabel(product) {
        const blockers = this.executionGates.get(product)?.blockers;
        return blockers?.length
            ? blockers.map(blocker => this.blockerLabel(blocker)).join('; ')
            : localizationManager_1.LocalizationManager.t('release.notPrepared');
    }
    /** O Core da seleção válida. Sem ele, avisa e nada começa, nem consulta ao Git ou ao GitHub. */
    static requireCore() {
        const core = (0, coreCli_1.selectCore)(false);
        if ('root' in core)
            return core.root;
        vscode.window.showErrorMessage(core.refusal);
        return undefined;
    }
    static async verifyPermission(onChanged, silent = false, root = this.requireCore()) {
        if (!root) {
            this.permission = 'unknown';
            this.viewerPermission = '';
            onChanged?.();
            return;
        }
        if (!silent)
            vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('release.permissionChecking'), 2500);
        try {
            await execFileAsync('gh', ['auth', 'status'], { cwd: root, windowsHide: true });
            const { stdout } = await execFileAsync('gh', ['repo', 'view', '--json', 'viewerPermission,nameWithOwner,url'], { cwd: root, windowsHide: true });
            const info = JSON.parse(stdout);
            this.viewerPermission = String(info.viewerPermission || '').toUpperCase();
            this.permission = (0, releasePolicy_1.classifyViewerPermission)(this.viewerPermission);
            this.repositoryUrl = typeof info.url === 'string' ? info.url : undefined;
            this.repositoryRoot = root;
            if (!silent && this.permission === 'allowed') {
                vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('release.permissionAllowed', { permission: this.viewerPermission }), 3000);
            }
            else if (!silent) {
                vscode.window.showWarningMessage(localizationManager_1.LocalizationManager.t('release.permissionDenied', { permission: this.viewerPermission || '?' }));
            }
        }
        catch (error) {
            this.permission = 'unknown';
            this.viewerPermission = '';
            if (!silent) {
                vscode.window.showWarningMessage(localizationManager_1.LocalizationManager.t('release.permissionUnknown', { reason: error?.message || String(error) }));
            }
        }
        finally {
            onChanged?.();
        }
    }
    static async prepare(product, onChanged) {
        const root = this.requireCore();
        if (!root || !this.context)
            return;
        const definition = this.definition(product);
        vscode.window.setStatusBarMessage(`$(sync~spin) ${localizationManager_1.LocalizationManager.t('release.preparingFeedback', { product: definition.label })}`, 3000);
        await this.verifyPermission(undefined, true, root);
        const currentVersion = this.readVersion(root, definition);
        if (!currentVersion) {
            vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('release.preflightFailed', {
                reason: (0, releasePolicy_1.productVersionCandidates)(definition.versionSources).join(' | ')
            }));
            return;
        }
        const existing = this.loadDraft(product);
        const generated = (0, releasePolicy_1.createReleaseDraftSuggestion)(product, currentVersion, existing?.increment || 'patch', await this.recentCommits(root), this.activeBatch());
        const initial = {
            ...generated,
            ...(existing?.currentVersion === currentVersion ? existing : {}),
            documentationFingerprint: '',
            coreRoot: root,
            preparedAt: new Date().toISOString()
        };
        const initialDiagnostics = await this.diagnose(root, definition, initial.increment, false);
        initial.documentationFingerprint = initialDiagnostics.documentation.fingerprint;
        await this.saveDraft(initial);
        this.executionGates.set(product, initialDiagnostics.gate);
        onChanged?.();
        const commandTemplate = `php cli/c2f.php ${definition.command} {type} <tag-message> <commit-message> <mode>`;
        const changedFiles = initialDiagnostics.dirtyFiles.length > 0
            ? initialDiagnostics.dirtyFiles.join(', ')
            : localizationManager_1.LocalizationManager.t('release.cleanTree');
        const documentationLabel = initialDiagnostics.documentation.ready
            ? localizationManager_1.LocalizationManager.t('release.docsReady', { count: initialDiagnostics.documentation.files.length })
            : localizationManager_1.LocalizationManager.t('release.docsBlocked', {
                issues: [...initialDiagnostics.documentation.missing, ...initialDiagnostics.documentation.issues].join(', ')
            });
        const submission = await actionFormPanel_1.ActionFormPanel.show({
            id: `release-prepare-${product}`,
            title: localizationManager_1.LocalizationManager.t('release.prepareTitle', { product: definition.label }),
            description: localizationManager_1.LocalizationManager.t('release.prepareDescription'),
            impactSummary: localizationManager_1.LocalizationManager.t('release.prepareImpact'),
            submitLabel: localizationManager_1.LocalizationManager.t('release.saveDraft'),
            saveAndExecuteLabel: localizationManager_1.LocalizationManager.t('release.saveAndExecute'),
            loadingLabel: localizationManager_1.LocalizationManager.t('release.executing'),
            keepOpenOnSaveAndExecute: true,
            cancelLabel: localizationManager_1.LocalizationManager.t('common.cancel'),
            validationErrorLabel: localizationManager_1.LocalizationManager.t('common.invalidForm'),
            language: localizationManager_1.LocalizationManager.currentLocale,
            fields: [
                { id: 'currentVersion', label: localizationManager_1.LocalizationManager.t('release.currentVersion'), type: 'readonly', value: currentVersion },
                { id: 'branch', label: localizationManager_1.LocalizationManager.t('release.branch'), type: 'readonly', value: initialDiagnostics.branch || '-' },
                { id: 'permission', label: localizationManager_1.LocalizationManager.t('release.permission'), type: 'readonly', value: this.permissionLabel },
                { id: 'modifiedFiles', label: localizationManager_1.LocalizationManager.t('release.modifiedFiles'), type: 'readonly', value: changedFiles },
                { id: 'documentation', label: localizationManager_1.LocalizationManager.t('release.documentation'), type: 'readonly', value: documentationLabel },
                {
                    id: 'releaseType',
                    label: localizationManager_1.LocalizationManager.t('release.type'),
                    type: 'select',
                    required: true,
                    value: initial.increment,
                    options: ['patch', 'minor', 'major'].map(value => ({ label: value, value }))
                },
                { id: 'nextVersion', label: localizationManager_1.LocalizationManager.t('release.nextVersion'), type: 'readonly', value: initial.nextVersion },
                { id: 'tag', label: localizationManager_1.LocalizationManager.t('release.tag'), type: 'readonly', value: initial.tag },
                { id: 'tagMessage', label: localizationManager_1.LocalizationManager.t('release.tagMessage'), type: 'text', required: true, value: initial.tagMessage },
                { id: 'commitMessage', label: localizationManager_1.LocalizationManager.t('release.commitMessage'), type: 'textarea', required: true, value: initial.commitMessage },
                { id: 'releaseNotes', label: localizationManager_1.LocalizationManager.t('release.releaseNotes'), type: 'textarea', required: true, value: initial.releaseNotes },
                {
                    id: 'mode',
                    label: localizationManager_1.LocalizationManager.t('release.mode'),
                    type: 'select',
                    required: true,
                    value: initial.mode,
                    options: [
                        { label: localizationManager_1.LocalizationManager.t('release.modeAutomatic'), value: 'automatic' },
                        { label: localizationManager_1.LocalizationManager.t('release.modeManual'), value: 'manual' }
                    ]
                },
                { id: 'command', label: localizationManager_1.LocalizationManager.t('release.command'), type: 'readonly', value: commandTemplate.replace('{type}', initial.increment) }
            ],
            semverPreview: {
                currentVersion,
                typeFieldId: 'releaseType',
                nextFieldId: 'nextVersion',
                tagFieldId: 'tag',
                commandFieldId: 'command',
                messageFieldIds: ['tagMessage', 'commitMessage', 'releaseNotes'],
                tagPrefix: definition.tagPrefix,
                commandTemplate
            }
        });
        if (!submission)
            return;
        const values = submission.values || submission;
        const increment = values.releaseType;
        const recalculated = (0, releasePolicy_1.createReleaseDraftSuggestion)(product, currentVersion, increment);
        const draft = {
            ...recalculated,
            tagMessage: String(values.tagMessage),
            commitMessage: String(values.commitMessage),
            releaseNotes: String(values.releaseNotes),
            mode: values.mode === 'manual' ? 'manual' : 'automatic',
            documentationFingerprint: initialDiagnostics.documentation.fingerprint,
            coreRoot: root,
            preparedAt: new Date().toISOString()
        };
        await this.saveDraft(draft);
        const diagnostics = await this.diagnose(root, definition, increment, true, draft.documentationFingerprint);
        this.executionGates.set(product, diagnostics.gate);
        onChanged?.();
        if (submission.action === 'save_and_execute') {
            try {
                if (!diagnostics.gate.canExecute) {
                    await this.showBlockedActions(product, localizationManager_1.LocalizationManager.t('release.executionBlocked', {
                        blockers: diagnostics.gate.blockers.map(blocker => this.blockerLabel(blocker)).join('; ')
                    }));
                    return;
                }
                await this.execute(product, new commandRunner_1.CommandRunner(), onChanged);
                return;
            }
            finally {
                submission.close?.();
            }
        }
        const resultMessage = diagnostics.gate.canExecute
            ? localizationManager_1.LocalizationManager.t('release.executeReady')
            : localizationManager_1.LocalizationManager.t('release.executionBlocked', { blockers: diagnostics.gate.blockers.join(', ') });
        vscode.window.setStatusBarMessage(`${localizationManager_1.LocalizationManager.t('release.draftSaved')} ${resultMessage}`, 3000);
        if (diagnostics.dirtyFiles.length > 0) {
            await this.offerSourceControl();
        }
    }
    static async execute(product, runner, onChanged) {
        const root = this.requireCore();
        if (!root)
            return;
        const draft = this.loadDraft(product);
        if (!draft || draft.coreRoot !== root) {
            await this.showBlockedActions(product, localizationManager_1.LocalizationManager.t('release.executionBlocked', {
                blockers: this.blockerLabel('draft-missing')
            }));
            return;
        }
        for (const [field, message] of [['tagMessage', draft.tagMessage], ['commitMessage', draft.commitMessage]]) {
            const issue = (0, releasePolicy_1.releaseMessageIssue)(message);
            if (!issue)
                continue;
            await this.showBlockedActions(product, localizationManager_1.LocalizationManager.t(`release.messageIssue.${issue}`, {
                field: localizationManager_1.LocalizationManager.t(`release.${field}`)
            }));
            return;
        }
        await this.verifyPermission(undefined, true, root);
        const definition = this.definition(product);
        const diagnostics = await this.diagnose(root, definition, draft.increment, true, draft.documentationFingerprint);
        this.executionGates.set(product, diagnostics.gate);
        onChanged?.();
        if (!diagnostics.gate.canExecute || !diagnostics.version) {
            await this.showBlockedActions(product, localizationManager_1.LocalizationManager.t('release.executionBlocked', {
                blockers: diagnostics.gate.blockers.map(blocker => this.blockerLabel(blocker)).join('; ')
            }));
            return;
        }
        const php = (0, executableLocator_1.findExecutable)('php');
        if (!php) {
            await this.showBlockedActions(product, localizationManager_1.LocalizationManager.t('release.phpMissing'));
            return;
        }
        const next = (0, releasePolicy_1.bumpSemver)(diagnostics.version, draft.increment);
        const tag = definition.tagPrefix + next;
        const finalConfirmation = await vscode.window.showWarningMessage(localizationManager_1.LocalizationManager.t('release.confirm', {
            product: definition.label,
            current: diagnostics.version,
            next,
            tag,
            mode: draft.mode,
            root
        }), { modal: true }, localizationManager_1.LocalizationManager.t('command.confirmButton'));
        if (!finalConfirmation)
            return;
        const triggeredAfter = new Date();
        const result = await runner.run({
            command: `php cli/c2f.php ${definition.command}`,
            process: {
                file: php,
                args: (0, releasePolicy_1.releaseProcessArgs)(definition.command, [draft.increment, draft.tagMessage, draft.commitMessage, draft.mode]),
                env: (0, executableLocator_1.gitBashEnvironment)()
            },
            cwd: root,
            label: localizationManager_1.LocalizationManager.t(product === 'manager' ? 'release.executeManager' : 'release.executeInstaller'),
            impact: 'remote',
            target: tag,
            exclusive: true,
            confirmationSatisfied: true,
            notifySuccess: false,
            progressTitle: localizationManager_1.LocalizationManager.t('release.progress', { product: definition.label })
        });
        if (result.succeeded && draft.mode === 'automatic') {
            const workflowRun = await this.findWorkflowRun(root, definition.workflow, tag, triggeredAfter);
            if (!workflowRun) {
                vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('release.preflightFailed', { reason: localizationManager_1.LocalizationManager.t('release.workflowMissing') }));
                return;
            }
            if (!(workflowRun.status.toLocaleLowerCase('en-US') === 'completed' &&
                workflowRun.conclusion?.toLocaleLowerCase('en-US') === 'success')) {
                const workflow = await runner.run({
                    command: `gh run watch ${workflowRun.databaseId} --exit-status`,
                    cwd: root,
                    label: `${definition.label} · GitHub Actions`,
                    impact: 'read-only',
                    target: tag,
                    exclusive: true,
                    progressTitle: localizationManager_1.LocalizationManager.t('release.workflowProgress', { product: definition.label })
                });
                if (!workflow.succeeded)
                    return;
            }
        }
        if (result.succeeded) {
            await this.context?.workspaceState.update(this.draftKey(product), undefined);
            this.executionGates.delete(product);
            onChanged?.();
            vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('release.completed', { product: definition.label }), 3000);
        }
    }
    static async openActions() {
        const root = this.requireCore();
        if (!root)
            return;
        let base = this.repositoryRoot === root ? this.repositoryUrl : undefined;
        if (!base) {
            try {
                base = (0, releasePolicy_1.githubRepositoryUrl)(await this.git(root, ['remote', 'get-url', 'origin']));
            }
            catch {
                // no-op
            }
        }
        if (base)
            await vscode.env.openExternal(vscode.Uri.parse(`${base}/actions`));
    }
    static definition(product) {
        return product === 'manager' ? {
            product,
            label: localizationManager_1.LocalizationManager.t('release.productManager'),
            command: 'manager:release',
            versionSources: releasePolicy_1.PRODUCT_VERSION_SOURCES.manager,
            tagPrefix: 'gestor-v',
            workflow: '.github/workflows/release-gestor.yml'
        } : {
            product,
            label: localizationManager_1.LocalizationManager.t('release.productInstaller'),
            command: 'installer:release',
            versionSources: releasePolicy_1.PRODUCT_VERSION_SOURCES.installer,
            tagPrefix: 'instalador-v',
            workflow: '.github/workflows/release-instalador.yml'
        };
    }
    static async diagnose(root, definition, increment, draftReady, expectedDocumentationFingerprint) {
        const required = [definition.workflow, 'c2f'];
        const requiredFilesReady = required.every(file => fs.existsSync(path.join(root, file))) &&
            this.versionSourcesReady(root, definition);
        const version = this.readVersion(root, definition);
        let dirtyFiles = [];
        let branch;
        let remote = '';
        try {
            dirtyFiles = (await this.git(root, ['status', '--porcelain', '--untracked-files=all']))
                .split(/\r?\n/)
                .filter(Boolean)
                .map(line => line.slice(3).trim());
            branch = (await this.git(root, ['symbolic-ref', '--short', '-q', 'HEAD'])).trim() || undefined;
            remote = (await this.git(root, ['remote', 'get-url', 'origin'])).trim();
        }
        catch {
            dirtyFiles = ['git-status'];
        }
        const tag = version ? definition.tagPrefix + (0, releasePolicy_1.bumpSemver)(version, increment) : '';
        let tagCollision = !tag;
        if (tag) {
            try {
                const local = await this.git(root, ['tag', '--list', tag]);
                const remoteTag = await this.git(root, ['ls-remote', '--tags', 'origin', `refs/tags/${tag}`]);
                tagCollision = Boolean(local.trim() || remoteTag.trim());
            }
            catch {
                tagCollision = true;
            }
        }
        let workflowIdle = false;
        if (this.permission === 'allowed') {
            try {
                workflowIdle = true;
                for (const status of ['in_progress', 'queued']) {
                    const { stdout } = await execFileAsync('gh', ['run', 'list', '--workflow', path.basename(definition.workflow), '--status', status, '--json', 'databaseId', '--limit', '1'], { cwd: root, windowsHide: true });
                    if (JSON.parse(stdout).length > 0)
                        workflowIdle = false;
                }
            }
            catch {
                workflowIdle = false;
            }
        }
        const documentation = this.inspectDocumentation(root);
        const documentationReady = documentation.ready &&
            (!expectedDocumentationFingerprint || documentation.fingerprint === expectedDocumentationFingerprint);
        const gate = (0, releasePolicy_1.evaluateReleaseGate)({
            workspaceTrusted: vscode.workspace.isTrusted,
            permission: this.permission,
            dirtyFiles,
            branch,
            githubRemote: Boolean((0, releasePolicy_1.githubRepositoryUrl)(remote)),
            tagCollision,
            documentationReady,
            draftReady,
            requiredFilesReady,
            workflowIdle
        });
        return {
            version,
            branch,
            dirtyFiles,
            githubRemote: Boolean((0, releasePolicy_1.githubRepositoryUrl)(remote)),
            tag,
            tagCollision,
            requiredFilesReady,
            workflowIdle,
            documentation,
            gate
        };
    }
    static inspectDocumentation(root) {
        const workflowsDir = path.join(root, '.github', 'workflows');
        const workflowFiles = fs.existsSync(workflowsDir)
            ? fs.readdirSync(workflowsDir)
                .filter(file => /\.ya?ml$/i.test(file))
                .map(file => path.posix.join('.github', 'workflows', file))
            : [];
        const candidateFiles = ['README.md', 'README-PT-BR.md', 'CHANGELOG.md', ...workflowFiles];
        const inventory = (0, releasePolicy_1.inspectReleaseDocumentPaths)(candidateFiles.filter(file => fs.existsSync(path.join(root, file))));
        const files = [...inventory.required, ...inventory.workflows].sort();
        const contents = new Map();
        for (const file of files)
            contents.set(file, fs.readFileSync(path.join(root, file), 'utf8'));
        const managerVersion = this.readVersion(root, this.definition('manager'));
        const installerVersion = this.readVersion(root, this.definition('installer'));
        const issues = (0, releasePolicy_1.inspectReleaseDocumentContents)(Object.fromEntries(contents), managerVersion, installerVersion);
        const hash = (0, crypto_1.createHash)('sha256');
        for (const file of files) {
            hash.update(file.replace(/\\/g, '/'));
            hash.update('\0');
            hash.update(contents.get(file) || '');
            hash.update('\0');
        }
        return {
            files,
            missing: inventory.missing,
            issues,
            fingerprint: hash.digest('hex'),
            ready: inventory.ready && issues.length === 0
        };
    }
    static readSource(root, file) {
        const fullPath = path.join(root, ...file.split('/'));
        if (!fs.existsSync(fullPath))
            return undefined;
        return fs.readFileSync(fullPath, 'utf8');
    }
    static readVersion(root, definition) {
        return (0, releasePolicy_1.resolveProductVersion)(definition.versionSources, file => this.readSource(root, file)).version;
    }
    static versionSourcesReady(root, definition) {
        return definition.versionSources.some(source => typeof this.readSource(root, source.file) === 'string');
    }
    static async recentCommits(root) {
        try {
            return (await this.git(root, ['log', '-5', '--pretty=format:%s']))
                .split(/\r?\n/)
                .map(line => line.trim())
                .filter(Boolean);
        }
        catch {
            return [];
        }
    }
    static activeBatch() {
        const aiRoot = workspaceLocator_1.WorkspaceLocator.getAiWorkspaceRoot();
        if (!aiRoot)
            return '';
        const current = path.join(aiRoot, 'memory', 'human-requests', 'CURRENT.md');
        if (!fs.existsSync(current))
            return '';
        return fs.readFileSync(current, 'utf8').match(/BATCH-\d+/i)?.[0].toUpperCase() || '';
    }
    static draftKey(product) {
        return `conn2flow.release.draft.${product}`;
    }
    static loadDraft(product) {
        return this.context?.workspaceState.get(this.draftKey(product));
    }
    static async saveDraft(draft) {
        await this.context?.workspaceState.update(this.draftKey(draft.product), draft);
    }
    static async offerSourceControl() {
        const action = localizationManager_1.LocalizationManager.t('release.openScm');
        const selected = await vscode.window.showWarningMessage(localizationManager_1.LocalizationManager.t('release.cleanRequired'), action);
        if (selected === action)
            await vscode.commands.executeCommand('workbench.view.scm');
    }
    static blockerLabel(blocker) {
        return localizationManager_1.LocalizationManager.t(`release.blocker.${blocker}`);
    }
    static async showBlockedActions(product, message) {
        const openPreparation = localizationManager_1.LocalizationManager.t('release.openPreparation');
        const openSourceControl = localizationManager_1.LocalizationManager.t('release.openScm');
        const selected = await vscode.window.showWarningMessage(message, openPreparation, openSourceControl);
        if (selected === openPreparation) {
            await vscode.commands.executeCommand(product === 'manager' ? 'conn2flow.release.manager' : 'conn2flow.release.installer');
        }
        else if (selected === openSourceControl) {
            await vscode.commands.executeCommand('workbench.view.scm');
        }
    }
    static async git(root, args) {
        const { stdout } = await execFileAsync('git', ['-c', `safe.directory=${root.replace(/\\/g, '/')}`, '-C', root, ...args], { windowsHide: true });
        return stdout;
    }
    static async findWorkflowRun(root, workflow, tag, triggeredAfter) {
        for (let attempt = 0; attempt < 20; attempt++) {
            const { stdout } = await execFileAsync('gh', [
                'run', 'list',
                '--workflow', path.basename(workflow),
                '--json', 'databaseId,headBranch,status,conclusion,createdAt',
                '--limit', '20'
            ], { cwd: root, windowsHide: true });
            const run = (0, releasePolicy_1.selectWorkflowRun)(JSON.parse(stdout), tag, triggeredAfter);
            if (run)
                return run;
            await new Promise(resolve => setTimeout(resolve, 1500));
        }
        return undefined;
    }
}
exports.ReleaseManager = ReleaseManager;
//# sourceMappingURL=releaseManager.js.map