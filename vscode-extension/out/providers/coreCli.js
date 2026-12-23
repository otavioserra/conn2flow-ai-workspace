"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.selectCore = selectCore;
exports.coreCliRequest = coreCliRequest;
const vscode = require("vscode");
const fs = require("fs");
const path = require("path");
const executableLocator_1 = require("../executableLocator");
const terminalTextPolicy_1 = require("../terminalTextPolicy");
const localizationManager_1 = require("./localizationManager");
const projectsManager_1 = require("./projectsManager");
const workspaceLocator_1 = require("./workspaceLocator");
/**
 * O alvo e a marca de VM local vêm do `environment.json` que o painel leu. Se ele
 * for de outro Core, o mesmo identificador pode apontar para outro destino.
 * Sem arquivo lido não há marca local nem opção a enviar, e o CLI decide pelo dele.
 */
function foreignEnvironment(root) {
    const used = projectsManager_1.ProjectsManager.getEnvironmentFilePath();
    if (!used)
        return undefined;
    try {
        const own = path.join(root, 'dev-environment', 'data', 'environment.json');
        return fs.realpathSync.native(own) === fs.realpathSync.native(used) ? undefined : used;
    }
    catch {
        return used;
    }
}
/**
 * O único Core que a janela permite usar, ou o motivo da recusa. Com `usesProject`,
 * a lista de projetos que o painel leu também precisa ser a desse Core.
 */
function selectCore(usesProject) {
    const roots = workspaceLocator_1.WorkspaceLocator.getCoreCliRoots();
    if (roots.length === 0)
        return { refusal: localizationManager_1.LocalizationManager.t('command.cliMissing') };
    if (roots.length > 1)
        return { refusal: localizationManager_1.LocalizationManager.t('command.cliAmbiguous', { roots: roots.join(' · ') }) };
    const foreign = usesProject ? foreignEnvironment(roots[0]) : undefined;
    if (foreign)
        return { refusal: localizationManager_1.LocalizationManager.t('command.environmentMismatch', { environment: foreign, root: roots[0] }) };
    return { root: roots[0] };
}
/**
 * A conferência que o comando exige antes de começar. Fica aqui, e não em cada
 * botão, para que nenhum ponto de entrada do painel consiga dispensá-la.
 */
function reviewFor(command, root, project) {
    if (command === 'manager:update-all')
        return () => projectsManager_1.ProjectsManager.reviewCoreUpdate(root);
    if ((0, projectsManager_1.isReviewedProjectCommand)(command))
        return () => (project ? projectsManager_1.ProjectsManager.reviewProjectCommand(command, root, project) : undefined);
    return undefined;
}
/**
 * Monta a execução direta do CLI do Core: PHP e `cli/c2f.php` absolutos, um
 * argumento por item e nenhum shell. O terminal ativo não participa.
 * Quando algo impede a execução, avisa e devolve `undefined`.
 */
function coreCliRequest(call) {
    const refuse = (message) => {
        void vscode.window.showErrorMessage(message);
        return undefined;
    };
    const args = [call.command];
    let projectId;
    if (call.project !== undefined) {
        const project = call.project.replace(/^ +| +$/g, '');
        // Espaço interno ou hífen inicial fariam o CLI ler parte do identificador como opção.
        if (!(0, terminalTextPolicy_1.isSafeSubcommand)(project) || /^-| /.test(project)) {
            return refuse(localizationManager_1.LocalizationManager.t('command.invalidProject', { project: call.project }));
        }
        args.push((call.projectPrefix ?? '') + project);
        projectId = project;
    }
    args.push(...(call.flags ?? '').split(' ').filter(Boolean));
    const core = selectCore(call.project !== undefined);
    if ('refusal' in core)
        return refuse(core.refusal);
    const php = (0, executableLocator_1.findExecutable)('php');
    if (!php)
        return refuse(localizationManager_1.LocalizationManager.t('command.phpMissing'));
    return {
        command: `php cli/c2f.php ${args.join(' ')}`,
        process: { file: php, args: [path.join(core.root, 'cli', 'c2f.php'), ...args], env: (0, executableLocator_1.gitBashEnvironment)() },
        cwd: core.root,
        review: reviewFor(call.command, core.root, projectId)
    };
}
//# sourceMappingURL=coreCli.js.map