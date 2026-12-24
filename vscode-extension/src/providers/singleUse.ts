import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

/** Tempo para o VS Code abrir o terminal. Depois disso, o bilhete não vale mais. */
const TICKET_SECONDS = 60;

export interface SingleUseCommand {
  /** Texto que o operador aceitou; aparece no terminal. */
  command: string;
  file: string;
  args: readonly string[];
  /** Variáveis fixadas no processo; `null` garante a ausência. */
  environment?: Readonly<Record<string, string | null>>;
  /** Mensagem do terminal quando o aceite já não vale. */
  refusal: string;
}

/**
 * Troca um comando aceito por outro que só funciona uma vez.
 *
 * O VS Code guarda a tarefa e a repete sem passar pela extensão ("Rerun Task", reinício do
 * terminal, sessão restaurada). Por isso ela só leva o caminho de um bilhete temporário; os
 * argumentos aceitos ficam nele, e `resources/run-once.*` o consome antes de executar.
 */
export function prepareSingleUse({ command, file, args, environment, refusal }: SingleUseCommand): { file: string; args: string[]; discard: () => void } {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-run-'));
  const ticket = path.join(directory, 'ticket.json');
  const expires = Math.floor(Date.now() / 1000) + TICKET_SECONDS;
  fs.writeFileSync(ticket, JSON.stringify({ expires, command, file, args, env: environment ?? {} }), { flag: 'wx', mode: 0o600 });

  const powershell = /^(powershell|pwsh)(\.exe)?$/i.test(path.basename(file));
  const launcher = path.resolve(__dirname, '..', '..', 'resources', powershell ? 'run-once.ps1' : 'run-once.php');
  return {
    file,
    args: [...(powershell ? ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File'] : []), launcher, ticket, refusal],
    // Tarefa que não chegou a começar: o aceite dela termina aqui.
    discard: () => {
      try {
        fs.rmSync(directory, { recursive: true, force: true });
      } catch {
        // O prazo do bilhete ainda o invalida.
      }
    }
  };
}
