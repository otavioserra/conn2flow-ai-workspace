"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkspaceLocator = void 0;
const vscode = require("vscode");
const fs = require("fs");
const path = require("path");
const repositoryLocator_1 = require("../repositoryLocator");
class WorkspaceLocator {
    static getWorkspacePaths() {
        return vscode.workspace.workspaceFolders?.map(folder => folder.uri.fsPath) || [];
    }
    static findRepositoryRoot(repoName) {
        return (0, repositoryLocator_1.buildRepositoryRootCandidates)(this.getWorkspacePaths(), repoName).find(candidate => fs.existsSync(candidate));
    }
    static getCoreRoot() {
        return this.findRepositoryRoot('conn2flow');
    }
    /**
     * Raízes do Core que têm o CLI. A pasta `conn2flow` aberta na janela vence as
     * vizinhas. Mais de um resultado significa que não há como saber qual usar.
     */
    static getCoreCliRoots() {
        const folders = this.getWorkspacePaths();
        const opened = folders.filter(folder => path.basename(path.resolve(folder)).toLowerCase() === 'conn2flow');
        const roots = new Map();
        for (const root of opened.length > 0 ? opened : (0, repositoryLocator_1.buildRepositoryRootCandidates)(folders, 'conn2flow')) {
            try {
                if (!fs.statSync(path.join(root, 'cli', 'c2f.php')).isFile())
                    continue;
                roots.set(fs.realpathSync.native(root), path.resolve(root));
            }
            catch {
                // Pasta ausente ou sem CLI: não é um Core utilizável.
            }
        }
        return [...roots.values()];
    }
    static getAiWorkspaceRoot() {
        return this.findRepositoryRoot('conn2flow-ai-workspace');
    }
}
exports.WorkspaceLocator = WorkspaceLocator;
//# sourceMappingURL=workspaceLocator.js.map