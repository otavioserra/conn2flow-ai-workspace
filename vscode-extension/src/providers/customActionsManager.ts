import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { CommandImpact } from './commandRunner';
import { LocalizationManager } from './localizationManager';

export interface CustomActionItem {
  label: string;
  command?: string;
  /** `read` (ou `read-only`), `remote` ou `destructive`. Ausente ou desconhecido vale `destructive`. */
  impact?: string;
  type?: 'terminal' | 'file';
  path?: string;
  icon?: string;
  description?: string;
}

export interface CustomActionsManifest {
  title?: string;
  actions: CustomActionItem[];
}

/** Só a ação declarada como leitura pode ser repetida pelo VS Code; na dúvida, vale a regra mais rígida. */
export function customActionImpact(declared: unknown): CommandImpact {
  if (declared === 'read' || declared === 'read-only') return 'read-only';
  return declared === 'remote' ? 'remote' : 'destructive';
}

export class CustomActionsManager {
  private static watcher: vscode.FileSystemWatcher | undefined;

  public static getManifestPath(): string | undefined {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
      return undefined;
    }

    for (const folder of workspaceFolders) {
      const candidates = [
        path.join(folder.uri.fsPath, '.c2f', 'actions.json'),
        path.join(folder.uri.fsPath, '.conn2flow', 'actions.json'),
        path.join(folder.uri.fsPath, 'c2f.actions.json')
      ];

      for (const cand of candidates) {
        if (fs.existsSync(cand)) {
          return cand;
        }
      }
    }

    return undefined;
  }

  public static getActionsManifest(): CustomActionsManifest | undefined {
    const manifestPath = this.getManifestPath();
    if (!manifestPath || !fs.existsSync(manifestPath)) {
      return undefined;
    }

    try {
      const raw = fs.readFileSync(manifestPath, 'utf8');
      const data = JSON.parse(raw);
      if (data && Array.isArray(data.actions)) {
        return {
          title: data.title || 'Ações do Projeto',
          actions: data.actions
        };
      }
    } catch {
      // Ignora erro de sintaxe JSON temporário enquanto o usuário digita
    }

    return undefined;
  }

  public static setupWatcher(onChanged: () => void): vscode.Disposable {
    if (this.watcher) {
      this.watcher.dispose();
    }

    const pattern = new vscode.RelativePattern(
      vscode.workspace.workspaceFolders?.[0] || '',
      '{.c2f/actions.json,.conn2flow/actions.json,c2f.actions.json}'
    );

    this.watcher = vscode.workspace.createFileSystemWatcher(pattern);
    this.watcher.onDidChange(() => onChanged());
    this.watcher.onDidCreate(() => onChanged());
    this.watcher.onDidDelete(() => onChanged());

    return {
      dispose: () => {
        if (this.watcher) {
          this.watcher.dispose();
        }
      }
    };
  }

  public static async initSampleManifest(onCreated?: () => void): Promise<void> {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
      vscode.window.showErrorMessage(LocalizationManager.t('common.noWorkspace'));
      return;
    }

    const targetDir = path.join(workspaceFolders[0].uri.fsPath, '.c2f');
    const targetFile = path.join(targetDir, 'actions.json');

    if (fs.existsSync(targetFile)) {
      const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(targetFile));
      await vscode.window.showTextDocument(doc);
      return;
    }

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const sample: CustomActionsManifest = {
      title: '⚡ Ações Locais do Projeto',
      actions: [
        {
          label: '📋 Listar Worktrees',
          icon: 'list-unordered',
          description: 'Só leitura: pode ser repetida pelo VS Code sem nova confirmação',
          type: 'terminal',
          impact: 'read',
          command: 'git worktree list'
        },
        {
          label: '🌿 Sincronizar Todos os Worktrees',
          icon: 'git-branch',
          description: 'Atualiza o estado e variáveis de ambiente em múltiplos worktrees locais',
          type: 'terminal',
          impact: 'destructive',
          command: 'powershell -NoProfile -Command "Write-Host \'Sincronizando worktrees locais...\' -ForegroundColor Cyan"'
        },
        {
          label: '🧹 Limpeza de Cache & Temporários',
          icon: 'trash',
          description: 'Remove arquivos temporários e caches de build',
          type: 'terminal',
          impact: 'destructive',
          command: 'powershell -NoProfile -Command "Write-Host \'Limpando caches temporários...\' -ForegroundColor Green"'
        },
        {
          label: '📄 Abrir Guia Local do Projeto',
          icon: 'file-text',
          type: 'file',
          path: 'README.md'
        }
      ]
    };

    fs.writeFileSync(targetFile, JSON.stringify(sample, null, 2), 'utf8');

    // Abre o arquivo para o usuário editar
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(targetFile));
    await vscode.window.showTextDocument(doc);

    vscode.window.setStatusBarMessage(LocalizationManager.t('custom.created'), 3000);

    if (onCreated) {
      onCreated();
    }
  }
}
