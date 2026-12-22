import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { buildRepositoryRootCandidates } from '../repositoryLocator';

export class WorkspaceLocator {
  public static getWorkspacePaths(): string[] {
    return vscode.workspace.workspaceFolders?.map(folder => folder.uri.fsPath) || [];
  }

  public static findRepositoryRoot(repoName: string): string | undefined {
    return buildRepositoryRootCandidates(this.getWorkspacePaths(), repoName).find(candidate =>
      fs.existsSync(candidate)
    );
  }

  public static getCoreRoot(): string | undefined {
    return this.findRepositoryRoot('conn2flow');
  }

  /**
   * Raízes do Core que têm o CLI. A pasta `conn2flow` aberta na janela vence as
   * vizinhas. Mais de um resultado significa que não há como saber qual usar.
   */
  public static getCoreCliRoots(): string[] {
    const folders = this.getWorkspacePaths();
    const opened = folders.filter(folder => path.basename(path.resolve(folder)).toLowerCase() === 'conn2flow');
    const roots = new Map<string, string>();
    for (const root of opened.length > 0 ? opened : buildRepositoryRootCandidates(folders, 'conn2flow')) {
      try {
        if (!fs.statSync(path.join(root, 'cli', 'c2f.php')).isFile()) continue;
        roots.set(fs.realpathSync.native(root), path.resolve(root));
      } catch {
        // Pasta ausente ou sem CLI: não é um Core utilizável.
      }
    }
    return [...roots.values()];
  }

  public static getAiWorkspaceRoot(): string | undefined {
    return this.findRepositoryRoot('conn2flow-ai-workspace');
  }
}
