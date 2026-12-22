"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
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
    if (call.project !== undefined) {
        const project = call.project.replace(/^ +| +$/g, '');
        // Espaço interno ou hífen inicial fariam o CLI ler parte do identificador como opção.
        if (!(0, terminalTextPolicy_1.isSafeSubcommand)(project) || /^-| /.test(project)) {
            return refuse(localizationManager_1.LocalizationManager.t('command.invalidProject', { project: call.project }));
        }
        args.push((call.projectPrefix ?? '') + project);
    }
    args.push(...(call.flags ?? '').split(' ').filter(Boolean));
    const roots = workspaceLocator_1.WorkspaceLocator.getCoreCliRoots();
    if (roots.length === 0)
        return refuse(localizationManager_1.LocalizationManager.t('command.cliMissing'));
    if (roots.length > 1)
        return refuse(localizationManager_1.LocalizationManager.t('command.cliAmbiguous', { roots: roots.join(' · ') }));
    const foreign = call.project === undefined ? undefined : foreignEnvironment(roots[0]);
    if (foreign)
        return refuse(localizationManager_1.LocalizationManager.t('command.environmentMismatch', { environment: foreign, root: roots[0] }));
    const php = (0, executableLocator_1.findExecutable)('php');
    if (!php)
        return refuse(localizationManager_1.LocalizationManager.t('command.phpMissing'));
    return {
        command: `php cli/c2f.php ${args.join(' ')}`,
        process: { file: php, args: [path.join(roots[0], 'cli', 'c2f.php'), ...args], env: (0, executableLocator_1.gitBashEnvironment)() },
        cwd: roots[0]
    };
}
//# sourceMappingURL=coreCli.js.map