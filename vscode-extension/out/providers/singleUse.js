"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.prepareSingleUse = prepareSingleUse;
const fs = require("fs");
const os = require("os");
const path = require("path");
/** Tempo para o VS Code abrir o terminal. Depois disso, o bilhete não vale mais. */
const TICKET_SECONDS = 60;
/**
 * Troca um comando aceito por outro que só funciona uma vez.
 *
 * O VS Code guarda a tarefa e a repete sem passar pela extensão ("Rerun Task", reinício do
 * terminal, sessão restaurada). Por isso ela só leva o caminho de um bilhete temporário; os
 * argumentos aceitos ficam nele, e `resources/run-once.*` o consome antes de executar.
 */
function prepareSingleUse({ command, file, args, environment, refusal }) {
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
            }
            catch {
                // O prazo do bilhete ainda o invalida.
            }
        }
    };
}
//# sourceMappingURL=singleUse.js.map