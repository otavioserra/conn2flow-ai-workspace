import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

export class ShellHelper {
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
}
