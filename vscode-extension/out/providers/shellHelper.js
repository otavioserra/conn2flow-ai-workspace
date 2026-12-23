"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShellHelper = void 0;
const vscode = require("vscode");
const path = require("path");
const fs = require("fs");
const terminalTextPolicy_1 = require("../terminalTextPolicy");
const localizationManager_1 = require("./localizationManager");
class ShellHelper {
    static getActiveShellType() {
        const active = vscode.window.activeTerminal;
        const name = (active?.name || '').toLowerCase();
        if (name.includes('bash') || name.includes('mingw') || name.includes('sh') || name.includes('git')) {
            return 'bash';
        }
        if (name.includes('pwsh') || name.includes('powershell')) {
            return 'powershell';
        }
        if (name.includes('cmd') || name.includes('prompt')) {
            return 'cmd';
        }
        const defaultProfile = vscode.workspace.getConfiguration('terminal.integrated.defaultProfile').get('windows', '').toLowerCase();
        if (defaultProfile.includes('bash') || defaultProfile.includes('git') || defaultProfile.includes('mingw')) {
            return 'bash';
        }
        if (defaultProfile.includes('pwsh') || defaultProfile.includes('powershell')) {
            return 'powershell';
        }
        return 'bash';
    }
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
    static formatPowerShellScript(scriptRelativePath, args = '') {
        const shell = this.getActiveShellType();
        const absolutePath = this.findScript(scriptRelativePath) ?? scriptRelativePath;
        if (!(0, terminalTextPolicy_1.isSafeTerminalPath)(absolutePath))
            throw new Error(localizationManager_1.LocalizationManager.t('command.unsafeText'));
        if (shell === 'bash') {
            const normalized = absolutePath.replace(/\\/g, '/');
            return `powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${normalized}" ${args}`.trim();
        }
        else {
            return `powershell -NoProfile -ExecutionPolicy Bypass -File "${absolutePath}" ${args}`.trim();
        }
    }
}
exports.ShellHelper = ShellHelper;
//# sourceMappingURL=shellHelper.js.map