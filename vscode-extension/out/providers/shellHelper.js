"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShellHelper = void 0;
const vscode = require("vscode");
const path = require("path");
const fs = require("fs");
class ShellHelper {
    /** Caminho absoluto do script no workspace ou no ai-workspace. */
    static findScript(scriptRelativePath) {
        for (const f of vscode.workspace.workspaceFolders ?? []) {
            const candidates = [
                path.join(f.uri.fsPath, scriptRelativePath),
                path.join(f.uri.fsPath, '..', 'conn2flow-ai-workspace', scriptRelativePath),
                path.join(f.uri.fsPath, 'ai-workspace', scriptRelativePath)
            ];
            const found = candidates.find(c => fs.existsSync(c));
            if (found)
                return found;
        }
        return undefined;
    }
}
exports.ShellHelper = ShellHelper;
//# sourceMappingURL=shellHelper.js.map