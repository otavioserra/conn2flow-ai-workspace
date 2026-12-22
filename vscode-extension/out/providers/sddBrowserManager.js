"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SddBrowserManager = void 0;
const vscode = require("vscode");
const path = require("path");
const sddScopeManager_1 = require("./sddScopeManager");
const memoryScopePolicy_1 = require("../memoryScopePolicy");
const localizationManager_1 = require("./localizationManager");
class SddBrowserManager {
    static async browseDirectory(subDir, title, openFile) {
        const memoryRoot = sddScopeManager_1.SddScopeManager.requireActiveRoot();
        if (!memoryRoot)
            return;
        const scopeLabel = sddScopeManager_1.SddScopeManager.getScopeLabel();
        // Inclui pastas temáticas: a mesma REQ pode existir em mais de uma delas.
        const files = (0, memoryScopePolicy_1.listMarkdownFiles)(path.join(memoryRoot, subDir));
        if (files.length === 0) {
            vscode.window.setStatusBarMessage(localizationManager_1.LocalizationManager.t('sdd.noFiles', { directory: subDir, scope: scopeLabel }), 3000);
            return;
        }
        // Ordena os arquivos em ordem decrescente (ex: req-145 antes de req-144)
        const fileNumber = (file) => parseInt(path.posix.basename(file).replace(/\D/g, ''), 10) || 0;
        const sortedNames = files.sort((a, b) => {
            const numA = fileNumber(a);
            const numB = fileNumber(b);
            if (numA !== numB) {
                return numB - numA;
            }
            return b.localeCompare(a);
        });
        const items = sortedNames.map(name => {
            const isCurrent = name.toLowerCase() === 'current.md';
            return {
                label: `${isCurrent ? '⭐ ' : '📄 '}${name}`,
                description: isCurrent ? `(${localizationManager_1.LocalizationManager.t('sdd.currentFile')} - ${scopeLabel})` : `[${scopeLabel}] memory/${subDir}/${name}`,
                detail: `memory/${subDir}/${name}`
            };
        });
        const selected = await vscode.window.showQuickPick(items, {
            placeHolder: localizationManager_1.LocalizationManager.t('sdd.selectFile', { scope: scopeLabel, title })
        });
        if (selected && selected.detail) {
            await openFile(selected.detail);
        }
    }
}
exports.SddBrowserManager = SddBrowserManager;
//# sourceMappingURL=sddBrowserManager.js.map