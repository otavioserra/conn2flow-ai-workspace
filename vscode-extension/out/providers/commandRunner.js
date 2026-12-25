"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommandRunner = void 0;
exports.confirmReview = confirmReview;
const vscode = require("vscode");
const localizationManager_1 = require("./localizationManager");
const actionFormPanel_1 = require("./actionFormPanel");
const singleUse_1 = require("./singleUse");
const commandText = (command, review) => [command, ...(review?.confirmedArgs ?? [])].join(' ');
/** Só devolve `true` com a caixa marcada. Cancelar e fechar a aba valem como recusa. */
async function acknowledge(request, review) {
    const values = await actionFormPanel_1.ActionFormPanel.show({
        id: `confirm-${request.impact}`,
        title: localizationManager_1.LocalizationManager.t('command.formTitle', { label: request.label }),
        alert: review?.alert,
        impactSummary: review?.summary ?? localizationManager_1.LocalizationManager.t('command.impact', { impact: request.impact }),
        submitLabel: localizationManager_1.LocalizationManager.t('command.confirmButton'),
        cancelLabel: localizationManager_1.LocalizationManager.t('common.cancel'),
        validationErrorLabel: localizationManager_1.LocalizationManager.t('common.invalidForm'),
        language: localizationManager_1.LocalizationManager.currentLocale,
        fields: [
            { id: 'target', label: localizationManager_1.LocalizationManager.t('command.target'), type: 'readonly', value: request.target || request.cwd },
            { id: 'command', label: localizationManager_1.LocalizationManager.t('command.command'), type: 'readonly', value: commandText(request.command, review) },
            ...(review?.fields ?? []).map(field => ({ ...field, type: 'readonly' })),
            { id: 'acknowledged', label: localizationManager_1.LocalizationManager.t('command.acknowledge'), type: 'checkbox', required: true }
        ]
    });
    return values?.acknowledged === true;
}
/**
 * Mostra os dados de `request.review` e só os devolve com a confirmação
 * explícita e com os mesmos dados na releitura. O aceite
 * vale para uma execução. Também serve a ações que não são tarefas do VS Code.
 */
async function confirmReview(request) {
    const target = request.target || request.cwd;
    const review = request.review();
    if (!review) {
        vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('command.reviewUnavailable', { target }));
        return undefined;
    }
    if (!await acknowledge(request, review))
        return undefined;
    // Enquanto o operador decide, a configuração pode mudar.
    if (JSON.stringify(request.review()) !== JSON.stringify(review)) {
        vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('command.reviewChanged', { target }));
        return undefined;
    }
    return review;
}
/**
 * O shell em que o VS Code roda tarefas: o perfil de automação, quando configurado, ou o
 * perfil padrão do terminal (`vscode.env.shell`).
 */
function taskShell() {
    const platform = process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'osx' : 'linux';
    const profile = vscode.workspace.getConfiguration('terminal.integrated').get(`automationProfile.${platform}`);
    return typeof profile?.path === 'string' ? profile.path : vscode.env.shell;
}
class CommandRunner {
    exclusiveActive = false;
    async run(request) {
        if (request.impact !== 'read-only' && !vscode.workspace.isTrusted) {
            vscode.window.showWarningMessage(localizationManager_1.LocalizationManager.t('command.trustRequired'));
            return { started: false, succeeded: false };
        }
        if (request.exclusive && this.exclusiveActive) {
            vscode.window.showWarningMessage(localizationManager_1.LocalizationManager.t('command.busy'));
            return { started: false, succeeded: false };
        }
        const singleUse = !!request.review || request.impact === 'remote' || request.impact === 'destructive';
        const formRequired = request.form || request.impact === 'remote' || request.impact === 'destructive';
        let environment;
        if (request.review || ((request.confirm || formRequired) && !request.confirmationSatisfied)) {
            if (request.review) {
                const accepted = await confirmReview({ ...request, review: request.review });
                if (!accepted)
                    return { started: false, succeeded: false };
                environment = accepted.environment;
                request = {
                    ...request,
                    command: commandText(request.command, accepted),
                    process: request.process && { ...request.process, args: [...request.process.args, ...(accepted.confirmedArgs ?? [])] }
                };
            }
            else if (formRequired) {
                if (!await acknowledge(request))
                    return { started: false, succeeded: false };
            }
            else {
                const confirmed = await vscode.window.showWarningMessage(localizationManager_1.LocalizationManager.t('command.confirm', { label: request.label, target: request.target || request.cwd }), { modal: true }, localizationManager_1.LocalizationManager.t('command.confirmButton'));
                if (!confirmed)
                    return { started: false, succeeded: false };
            }
            // Outro comando pode ter começado enquanto a confirmação estava aberta.
            if (request.exclusive && this.exclusiveActive) {
                vscode.window.showWarningMessage(localizationManager_1.LocalizationManager.t('command.busy'));
                return { started: false, succeeded: false };
            }
        }
        if (request.exclusive) {
            this.exclusiveActive = true;
        }
        // O que passou por conferência vale para uma execução: repetir a tarefa no VS Code não a refaz.
        const execute = () => this.executeTask(request, singleUse, environment);
        try {
            if (request.progressTitle) {
                return await vscode.window.withProgress({
                    location: vscode.ProgressLocation.Notification,
                    title: request.progressTitle,
                    cancellable: false
                }, progress => {
                    progress.report({
                        message: localizationManager_1.LocalizationManager.t('command.progressRunning', { label: request.label })
                    });
                    return execute();
                });
            }
            return await execute();
        }
        finally {
            if (request.exclusive) {
                this.exclusiveActive = false;
            }
        }
    }
    async executeTask(request, singleUse, environment) {
        let direct = request.process;
        let commandLine = request.command;
        let once;
        try {
            const refusal = localizationManager_1.LocalizationManager.t('command.alreadyUsed');
            if (singleUse && request.process) {
                once = direct = (0, singleUse_1.prepareSingleUse)({ ...request.process, command: request.command, environment, refusal });
            }
            else if (singleUse) {
                const shell = taskShell();
                const syntax = (0, singleUse_1.shellSyntax)(shell);
                // Sem saber a sintaxe, não há como impedir a repetição: o comando não começa.
                if (!syntax) {
                    vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('command.shellUnsupported', { shell }));
                    return { started: false, succeeded: false };
                }
                const prepared = (0, singleUse_1.prepareShellSingleUse)({ command: request.command, syntax, refusal });
                commandLine = prepared.commandLine;
                once = prepared;
            }
        }
        catch (error) {
            vscode.window.showErrorMessage(String(error));
            return { started: false, succeeded: false };
        }
        const definition = {
            type: 'conn2flow',
            impact: request.impact
        };
        const execution = direct
            ? new vscode.ProcessExecution(direct.file, [...direct.args], { cwd: request.cwd, env: request.process?.env })
            : new vscode.ShellExecution(commandLine, { cwd: request.cwd });
        const task = new vscode.Task(definition, vscode.TaskScope.Workspace, request.label, 'Conn2Flow', execution);
        task.presentationOptions = {
            reveal: vscode.TaskRevealKind.Always,
            panel: vscode.TaskPanelKind.Dedicated,
            focus: true,
            // Na execução única, quem mostra o comando aceito é o lançador ou a linha do shell.
            echo: !once,
            clear: false,
            showReuseMessage: true
        };
        return await new Promise(resolve => {
            let completed = false;
            let processDisposable;
            let taskDisposable;
            const finish = (exitCode) => {
                if (completed)
                    return;
                completed = true;
                once?.discard();
                processDisposable?.dispose();
                taskDisposable?.dispose();
                const succeeded = exitCode === 0;
                if (succeeded && request.notifySuccess !== false) {
                    vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('command.succeeded', { label: request.label }), 3000);
                }
                else if (!succeeded) {
                    vscode.window.showErrorMessage(localizationManager_1.LocalizationManager.t('command.failed', {
                        label: request.label,
                        code: exitCode ?? 'unknown'
                    }));
                }
                resolve({ started: true, exitCode, succeeded });
            };
            processDisposable = vscode.tasks.onDidEndTaskProcess(event => {
                if (event.execution.task === task) {
                    finish(event.exitCode);
                }
            });
            taskDisposable = vscode.tasks.onDidEndTask(event => {
                if (event.execution.task === task) {
                    setTimeout(() => finish(undefined), 50);
                }
            });
            void vscode.tasks.executeTask(task).then(() => {
                vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('command.started', { label: request.label }), 2500);
            }, error => {
                vscode.window.showErrorMessage(String(error));
                finish(undefined);
            });
        });
    }
}
exports.CommandRunner = CommandRunner;
//# sourceMappingURL=commandRunner.js.map