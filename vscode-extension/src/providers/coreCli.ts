import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { findExecutable, gitBashEnvironment } from '../executableLocator';
import { isSafeSubcommand } from '../terminalTextPolicy';
import { CommandRequest } from './commandRunner';
import { LocalizationManager } from './localizationManager';
import { ProjectsManager } from './projectsManager';
import { WorkspaceLocator } from './workspaceLocator';

export interface CoreCliCall {
  /** Subcomando fixo do CLI, como `project:deploy`. */
  command: string;
  /** Identificador do projeto. Vem do `environment.json` ou do que o operador digitou. */
  project?: string;
  /** Texto fixo antes do identificador, para comandos que o recebem como opção. */
  projectPrefix?: string;
  /** Opções fixas da extensão, separadas por espaço. */
  flags?: string;
}

/**
 * O alvo e a marca de VM local vêm do `environment.json` que o painel leu. Se ele
 * for de outro Core, o mesmo identificador pode apontar para outro destino.
 * Sem arquivo lido não há marca local nem opção a enviar, e o CLI decide pelo dele.
 */
function foreignEnvironment(root: string): string | undefined {
  const used = ProjectsManager.getEnvironmentFilePath();
  if (!used) return undefined;
  try {
    const own = path.join(root, 'dev-environment', 'data', 'environment.json');
    return fs.realpathSync.native(own) === fs.realpathSync.native(used) ? undefined : used;
  } catch {
    return used;
  }
}

/**
 * Monta a execução direta do CLI do Core: PHP e `cli/c2f.php` absolutos, um
 * argumento por item e nenhum shell. O terminal ativo não participa.
 * Quando algo impede a execução, avisa e devolve `undefined`.
 */
export function coreCliRequest(call: CoreCliCall): Pick<CommandRequest, 'command' | 'process' | 'cwd'> | undefined {
  const refuse = (message: string) => {
    void vscode.window.showErrorMessage(message);
    return undefined;
  };

  const args = [call.command];
  if (call.project !== undefined) {
    const project = call.project.replace(/^ +| +$/g, '');
    // Espaço interno ou hífen inicial fariam o CLI ler parte do identificador como opção.
    if (!isSafeSubcommand(project) || /^-| /.test(project)) {
      return refuse(LocalizationManager.t('command.invalidProject', { project: call.project }));
    }
    args.push((call.projectPrefix ?? '') + project);
  }
  args.push(...(call.flags ?? '').split(' ').filter(Boolean));

  const roots = WorkspaceLocator.getCoreCliRoots();
  if (roots.length === 0) return refuse(LocalizationManager.t('command.cliMissing'));
  if (roots.length > 1) return refuse(LocalizationManager.t('command.cliAmbiguous', { roots: roots.join(' · ') }));
  const foreign = call.project === undefined ? undefined : foreignEnvironment(roots[0]);
  if (foreign) return refuse(LocalizationManager.t('command.environmentMismatch', { environment: foreign, root: roots[0] }));

  const php = findExecutable('php');
  if (!php) return refuse(LocalizationManager.t('command.phpMissing'));

  return {
    command: `php cli/c2f.php ${args.join(' ')}`,
    process: { file: php, args: [path.join(roots[0], 'cli', 'c2f.php'), ...args], env: gitBashEnvironment() },
    cwd: roots[0]
  };
}
