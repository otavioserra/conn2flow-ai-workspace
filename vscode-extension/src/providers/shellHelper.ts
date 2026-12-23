import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { isSafeTerminalPath } from '../terminalTextPolicy';
import { LocalizationManager } from './localizationManager';

export type ShellType = 'bash' | 'powershell' | 'cmd';

export class ShellHelper {
  public static getActiveShellType(): ShellType {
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

    const defaultProfile = vscode.workspace.getConfiguration('terminal.integrated.defaultProfile').get<string>('windows', '').toLowerCase();
    if (defaultProfile.includes('bash') || defaultProfile.includes('git') || defaultProfile.includes('mingw')) {
      return 'bash';
    }
    if (defaultProfile.includes('pwsh') || defaultProfile.includes('powershell')) {
      return 'powershell';
    }

    return 'bash';
  }

  /** Caminho absoluto do script no workspace ou no ai-workspace. */
  public static findScript(scriptRelativePath: string): string | undefined {
    for (const f of vscode.workspace.workspaceFolders ?? []) {
      const candidates = [
        path.join(f.uri.fsPath, scriptRelativePath),
        path.join(f.uri.fsPath, '..', 'conn2flow-ai-workspace', scriptRelativePath),
        path.join(f.uri.fsPath, 'ai-workspace', scriptRelativePath)
      ];
      const found = candidates.find(c => fs.existsSync(c));
      if (found) return found;
    }
    return undefined;
  }

  public static formatPowerShellScript(scriptRelativePath: string, args: string = ''): string {
    const shell = this.getActiveShellType();
    const absolutePath = this.findScript(scriptRelativePath) ?? scriptRelativePath;
    if (!isSafeTerminalPath(absolutePath)) throw new Error(LocalizationManager.t('command.unsafeText'));

    if (shell === 'bash') {
      const normalized = absolutePath.replace(/\\/g, '/');
      return `powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${normalized}" ${args}`.trim();
    } else {
      return `powershell -NoProfile -ExecutionPolicy Bypass -File "${absolutePath}" ${args}`.trim();
    }
  }
}
