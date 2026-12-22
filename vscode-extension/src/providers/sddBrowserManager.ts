import * as vscode from 'vscode';
import * as path from 'path';
import { SddScopeManager } from './sddScopeManager';
import { listMarkdownFiles } from '../memoryScopePolicy';
import { LocalizationManager } from './localizationManager';

export class SddBrowserManager {
  public static async browseDirectory(
    subDir: 'human-requests' | 'implementation' | 'decisions' | 'handoffs',
    title: string,
    openFile: (relPath: string) => Promise<void>
  ): Promise<void> {
    const memoryRoot = SddScopeManager.requireActiveRoot();
    if (!memoryRoot) return;
    const scopeLabel = SddScopeManager.getScopeLabel();

    // Inclui pastas temáticas: a mesma REQ pode existir em mais de uma delas.
    const files = listMarkdownFiles(path.join(memoryRoot, subDir));

    if (files.length === 0) {
      vscode.window.setStatusBarMessage(LocalizationManager.t('sdd.noFiles', { directory: subDir, scope: scopeLabel }), 3000);
      return;
    }

    // Ordena os arquivos em ordem decrescente (ex: req-145 antes de req-144)
    const fileNumber = (file: string) => parseInt(path.posix.basename(file).replace(/\D/g, ''), 10) || 0;
    const sortedNames = files.sort((a, b) => {
      const numA = fileNumber(a);
      const numB = fileNumber(b);
      if (numA !== numB) {
        return numB - numA;
      }
      return b.localeCompare(a);
    });

    const items: vscode.QuickPickItem[] = sortedNames.map(name => {
      const isCurrent = name.toLowerCase() === 'current.md';
      return {
        label: `${isCurrent ? '⭐ ' : '📄 '}${name}`,
        description: isCurrent ? `(${LocalizationManager.t('sdd.currentFile')} - ${scopeLabel})` : `[${scopeLabel}] memory/${subDir}/${name}`,
        detail: `memory/${subDir}/${name}`
      };
    });

    const selected = await vscode.window.showQuickPick(items, {
      placeHolder: LocalizationManager.t('sdd.selectFile', { scope: scopeLabel, title })
    });

    if (selected && selected.detail) {
      await openFile(selected.detail);
    }
  }
}
