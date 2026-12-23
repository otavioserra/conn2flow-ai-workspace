import * as vscode from 'vscode';
import { LocalizationManager } from './localizationManager';
import { ActionFormPanel } from './actionFormPanel';

export type CommandImpact = 'read-only' | 'local' | 'mutating' | 'remote' | 'destructive';

/** Dados que o operador confere antes de um comando começar. */
export interface CommandReview {
  summary: string;
  /** Aviso em destaque, como o de alvo remoto. */
  alert?: string;
  fields: ReadonlyArray<{ id: string; label: string; value: string }>;
}

export interface CommandRequest {
  /** Texto do comando. Só é executado em shell quando `process` está ausente. */
  command: string;
  /** Execução direta, sem shell: cada argumento chega ao programa como foi escrito. */
  process?: { file: string; args: readonly string[]; env?: Record<string, string> };
  cwd: string;
  label: string;
  impact: CommandImpact;
  target?: string;
  confirm?: boolean;
  confirmationSatisfied?: boolean;
  exclusive?: boolean;
  notifySuccess?: boolean;
  progressTitle?: string;
  /**
   * Exige confirmação explícita com estes dados, seja qual for o impacto e mesmo com
   * `confirmationSatisfied`. É chamada
   * de novo depois da confirmação, e uma diferença cancela o início.
   * `undefined` significa que o efeito não é conhecido, e o comando é recusado.
   */
  review?: () => CommandReview | undefined;
}

export interface CommandResult {
  started: boolean;
  exitCode?: number;
  succeeded: boolean;
}

type Confirmable = Pick<CommandRequest, 'command' | 'cwd' | 'label' | 'impact' | 'target' | 'review'>;

/** Só devolve `true` com a caixa marcada. Cancelar e fechar a aba valem como recusa. */
async function acknowledge(request: Confirmable, review?: CommandReview): Promise<boolean> {
  const values = await ActionFormPanel.show({
    id: `confirm-${request.impact}`,
    title: LocalizationManager.t('command.formTitle', { label: request.label }),
    alert: review?.alert,
    impactSummary: review?.summary ?? LocalizationManager.t('command.impact', { impact: request.impact }),
    submitLabel: LocalizationManager.t('command.confirmButton'),
    cancelLabel: LocalizationManager.t('common.cancel'),
    validationErrorLabel: LocalizationManager.t('common.invalidForm'),
    language: LocalizationManager.currentLocale,
    fields: [
      { id: 'target', label: LocalizationManager.t('command.target'), type: 'readonly', value: request.target || request.cwd },
      { id: 'command', label: LocalizationManager.t('command.command'), type: 'readonly', value: request.command },
      ...(review?.fields ?? []).map(field => ({ ...field, type: 'readonly' as const })),
      { id: 'acknowledged', label: LocalizationManager.t('command.acknowledge'), type: 'checkbox', required: true }
    ]
  });
  return values?.acknowledged === true;
}

/**
 * Mostra os dados de `request.review` e só devolve `true` com a confirmação
 * explícita e com os mesmos dados na releitura. Também serve a ações que não são
 * tarefas do VS Code.
 */
export async function confirmReview(request: Confirmable & Required<Pick<CommandRequest, 'review'>>): Promise<boolean> {
  const target = request.target || request.cwd;
  const review = request.review();
  if (!review) {
    vscode.window.showErrorMessage(LocalizationManager.t('command.reviewUnavailable', { target }));
    return false;
  }
  if (!await acknowledge(request, review)) return false;
  // Enquanto o operador decide, a configuração pode mudar.
  if (JSON.stringify(request.review()) !== JSON.stringify(review)) {
    vscode.window.showErrorMessage(LocalizationManager.t('command.reviewChanged', { target }));
    return false;
  }
  return true;
}

export class CommandRunner {
  private exclusiveActive = false;

  public async run(request: CommandRequest): Promise<CommandResult> {
    if (request.impact !== 'read-only' && !vscode.workspace.isTrusted) {
      vscode.window.showWarningMessage(LocalizationManager.t('command.trustRequired'));
      return { started: false, succeeded: false };
    }

    if (request.exclusive && this.exclusiveActive) {
      vscode.window.showWarningMessage(LocalizationManager.t('command.busy'));
      return { started: false, succeeded: false };
    }

    const formRequired = request.impact === 'remote' || request.impact === 'destructive';
    if (request.review || ((request.confirm || formRequired) && !request.confirmationSatisfied)) {
      if (request.review) {
        if (!await confirmReview({ ...request, review: request.review })) return { started: false, succeeded: false };
      } else if (formRequired) {
        if (!await acknowledge(request)) return { started: false, succeeded: false };
      } else {
        const confirmed = await vscode.window.showWarningMessage(
          LocalizationManager.t('command.confirm', { label: request.label, target: request.target || request.cwd }),
          { modal: true },
          LocalizationManager.t('command.confirmButton')
        );
        if (!confirmed) return { started: false, succeeded: false };
      }

      // Outro comando pode ter começado enquanto a confirmação estava aberta.
      if (request.exclusive && this.exclusiveActive) {
        vscode.window.showWarningMessage(LocalizationManager.t('command.busy'));
        return { started: false, succeeded: false };
      }
    }

    if (request.exclusive) {
      this.exclusiveActive = true;
    }

    try {
      if (request.progressTitle) {
        return await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: request.progressTitle,
            cancellable: false
          },
          progress => {
            progress.report({
              message: LocalizationManager.t('command.progressRunning', { label: request.label })
            });
            return this.executeTask(request);
          }
        );
      }
      return await this.executeTask(request);
    } finally {
      if (request.exclusive) {
        this.exclusiveActive = false;
      }
    }
  }

  private async executeTask(request: CommandRequest): Promise<CommandResult> {
    const definition: vscode.TaskDefinition = {
      type: 'conn2flow',
      impact: request.impact
    };
    const execution = request.process
      ? new vscode.ProcessExecution(request.process.file, [...request.process.args], { cwd: request.cwd, env: request.process.env })
      : new vscode.ShellExecution(request.command, { cwd: request.cwd });
    const task = new vscode.Task(
      definition,
      vscode.TaskScope.Workspace,
      request.label,
      'Conn2Flow',
      execution
    );
    task.presentationOptions = {
      reveal: vscode.TaskRevealKind.Always,
      panel: vscode.TaskPanelKind.Dedicated,
      focus: true,
      echo: true,
      clear: false,
      showReuseMessage: true
    };

    return await new Promise<CommandResult>(resolve => {
      let completed = false;
      let processDisposable: vscode.Disposable | undefined;
      let taskDisposable: vscode.Disposable | undefined;
      const finish = (exitCode?: number) => {
        if (completed) return;
        completed = true;
        processDisposable?.dispose();
        taskDisposable?.dispose();
        const succeeded = exitCode === 0;
        if (succeeded && request.notifySuccess !== false) {
          vscode.window.setStatusBarMessage(
            LocalizationManager.t('command.succeeded', { label: request.label }),
            3000
          );
        } else if (!succeeded) {
          vscode.window.showErrorMessage(
            LocalizationManager.t('command.failed', {
              label: request.label,
              code: exitCode ?? 'unknown'
            })
          );
        }
        resolve({ started: true, exitCode, succeeded });
      };

      processDisposable = vscode.tasks.onDidEndTaskProcess(event => {
        if (event.execution.task === task) {
          finish(event.exitCode);
        }
      });
      taskDisposable = vscode.tasks.onDidEndTask(event => {
        if (event.execution.task === task) {
          setTimeout(() => finish(undefined), 50);
        }
      });

      void vscode.tasks.executeTask(task).then(() => {
        vscode.window.setStatusBarMessage(
          LocalizationManager.t('command.started', { label: request.label }),
          2500
        );
      }, error => {
        vscode.window.showErrorMessage(String(error));
        finish(undefined);
      });
    });
  }
}
