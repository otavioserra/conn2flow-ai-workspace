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
  /** PHP ou PowerShell que roda o lançador. Ausente quando o próprio `file` é um deles. */
  launcher?: string;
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
export function prepareSingleUse({ command, file, args, launcher: host = file, environment, refusal }: SingleUseCommand): { file: string; args: string[]; discard: () => void } {
  const { directory, discard } = createTicketFolder();
  const ticket = path.join(directory, 'ticket.json');
  const expires = Math.floor(Date.now() / 1000) + TICKET_SECONDS;
  fs.writeFileSync(ticket, JSON.stringify({ expires, command, file, args, env: environment ?? {} }), { flag: 'wx', mode: 0o600 });

  const powershell = /^(powershell|pwsh)(\.exe)?$/i.test(path.basename(host));
  const launcher = path.resolve(__dirname, '..', '..', 'resources', powershell ? 'run-once.ps1' : 'run-once.php');
  return {
    file: host,
    args: [...(powershell ? ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File'] : []), launcher, ticket, refusal],
    discard
  };
}

function createTicketFolder(): { directory: string; discard: () => void } {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-run-'));
  return {
    directory,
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

export type ShellSyntax = 'posix' | 'fish' | 'powershell' | 'cmd';

/** Sintaxe do shell pelo nome do programa, ou `undefined` quando o painel não a conhece. */
export function shellSyntax(shell: string): ShellSyntax | undefined {
  // O `bash.exe` do System32 é o do WSL, que não abre os caminhos do Windows.
  if (/[\\/](system32|sysnative)[\\/]bash(\.exe)?$/i.test(shell)) return undefined;
  const name = shell.split(/[\\/]/).pop()!.toLowerCase().replace(/\.exe$/, '');
  if (/^(ba|da|z|k|a)?sh$/.test(name)) return 'posix';
  if (name === 'powershell' || name === 'pwsh') return 'powershell';
  return name === 'fish' || name === 'cmd' ? name : undefined;
}

/**
 * Versão de uso único de um comando de shell. O VS Code continua escolhendo o shell, com o
 * perfil e os argumentos do operador; só a linha muda: antes do comando aceito, ela marca o
 * bilhete como usado. Se não conseguir, mostra a recusa e sai antes de chegar ao comando.
 */
export function prepareShellSingleUse({ command, syntax, refusal }: { command: string; syntax: ShellSyntax; refusal: string }): { commandLine: string; discard: () => void } {
  const { directory, discard } = createTicketFolder();
  const ticket = path.join(directory, 'ticket.txt');
  // O bilhete guarda o texto que o terminal mostra. O `type` do cmd só acerta acentos em UTF-16.
  const shown = `> ${command}\n\n`;
  fs.writeFileSync(ticket, syntax === 'cmd' ? `\uFEFF${shown.replace(/\r?\n/g, '\r\n')}` : shown, { encoding: syntax === 'cmd' ? 'utf16le' : 'utf8', flag: 'wx', mode: 0o600 });

  const quote = (text: string) => {
    if (syntax === 'cmd') return `"${text}"`;
    // Para o PowerShell, as aspas simples curvas (U+2018 a U+201B) também abrem e fecham texto.
    if (syntax === 'powershell') return `'${text.replace(/['\u2018-\u201B]/g, '$&$&')}'`;
    if (syntax === 'fish') return `'${text.replace(/[\\']/g, '\\$&')}'`;
    return `'${text.replace(/'/g, "'\\''")}'`;
  };
  // O bash do Windows também aceita caminhos com `/`.
  const native = (file: string) => quote(syntax === 'posix' || syntax === 'fish' ? file.split(path.sep).join('/') : file);
  const [shownFile, used] = [ticket, path.join(directory, 'used')].map(native);
  // Criar `used` só dá certo uma vez, mesmo em disparos simultâneos, e falha sem a pasta do bilhete.
  // Renomear não serve: no Git Bash, dois `mv` ao mesmo tempo podem dar certo. O `md` do cmd criaria
  // a pasta de novo, por isso ele confere o bilhete antes. Quem apaga a pasta é a extensão.
  const guards: Record<ShellSyntax, string> = {
    posix: `command mkdir ${used} 2>/dev/null || { printf '%s\\n' ${quote(refusal)} >&2; exit 1; }; command cat ${shownFile}; `,
    fish: `command mkdir ${used} 2>/dev/null; or begin; echo ${quote(refusal)} >&2; exit 1; end; command cat ${shownFile}; `,
    powershell: `try { $null = New-Item -ItemType File -Path ${used} -ErrorAction Stop } catch { Write-Host ${quote(refusal)}; exit 1 }; Get-Content -LiteralPath ${shownFile} -Encoding UTF8 | Out-Host; `,
    cmd: `((type ${shownFile} >nul 2>&1 && md ${used} 2>nul) || (>&2 echo ${refusal.replace(/[\^&|<>()]/g, '^$&')}& exit 1)) & type ${shownFile} & `
  };

  // O shell não confere o prazo; quem encerra o bilhete não usado é a extensão, enquanto estiver aberta.
  const timer = setTimeout(discard, TICKET_SECONDS * 1000);
  timer.unref();
  return {
    commandLine: guards[syntax] + command,
    discard: () => {
      clearTimeout(timer);
      discard();
    }
  };
}
