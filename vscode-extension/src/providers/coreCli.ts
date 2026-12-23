import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { findExecutable, gitBashEnvironment } from '../executableLocator';
import { isSafeSubcommand } from '../terminalTextPolicy';
import { CommandRequest } from './commandRunner';
import { LocalizationManager } from './localizationManager';
import { isReviewedProjectCommand, ProjectsManager } from './projectsManager';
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
 * O único Core que a janela permite usar, ou o motivo da recusa. Com `usesProject`,
 * a lista de projetos que o painel leu também precisa ser a desse Core.
 */
export function selectCore(usesProject: boolean): { root: string } | { refusal: string } {
  const roots = WorkspaceLocator.getCoreCliRoots();
  if (roots.length === 0) return { refusal: LocalizationManager.t('command.cliMissing') };
  if (roots.length > 1) return { refusal: LocalizationManager.t('command.cliAmbiguous', { roots: roots.join(' · ') }) };
  const foreign = usesProject ? foreignEnvironment(roots[0]) : undefined;
  if (foreign) return { refusal: LocalizationManager.t('command.environmentMismatch', { environment: foreign, root: roots[0] }) };
  return { root: roots[0] };
}

/**
 * A conferência que o comando exige antes de começar. Fica aqui, e não em cada
 * botão, para que nenhum ponto de entrada do painel consiga dispensá-la.
 */
function reviewFor(command: string, root: string, project: string | undefined): CommandRequest['review'] {
  if (command === 'manager:update-all') return () => ProjectsManager.reviewCoreUpdate(root);
  if (isReviewedProjectCommand(command)) return () => (project ? ProjectsManager.reviewProjectCommand(command, root, project) : undefined);
  return undefined;
}

/**
 * Monta a execução direta do CLI do Core: PHP e `cli/c2f.php` absolutos, um
 * argumento por item e nenhum shell. O terminal ativo não participa.
 * Quando algo impede a execução, avisa e devolve `undefined`.
 */
export function coreCliRequest(call: CoreCliCall): Pick<CommandRequest, 'command' | 'process' | 'cwd' | 'review'> | undefined {
  const refuse = (message: string) => {
    void vscode.window.showErrorMessage(message);
    return undefined;
  };

  const args = [call.command];
  let projectId: string | undefined;
  if (call.project !== undefined) {
    const project = call.project.replace(/^ +| +$/g, '');
    // Espaço interno ou hífen inicial fariam o CLI ler parte do identificador como opção.
    if (!isSafeSubcommand(project) || /^-| /.test(project)) {
      return refuse(LocalizationManager.t('command.invalidProject', { project: call.project }));
    }
    args.push((call.projectPrefix ?? '') + project);
    projectId = project;
  }
  args.push(...(call.flags ?? '').split(' ').filter(Boolean));

  const core = selectCore(call.project !== undefined);
  if ('refusal' in core) return refuse(core.refusal);

  const php = findExecutable('php');
  if (!php) return refuse(LocalizationManager.t('command.phpMissing'));

  return {
    command: `php cli/c2f.php ${args.join(' ')}`,
    process: { file: php, args: [path.join(core.root, 'cli', 'c2f.php'), ...args], env: gitBashEnvironment() },
    cwd: core.root,
    review: reviewFor(call.command, core.root, projectId)
  };
}
