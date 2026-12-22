"use strict";
/**
 * Texto externo (arquivos, nomes de pasta, `environment.json`) só chega ao
 * terminal se passar por lista restrita. Não há escape por shell: bash,
 * PowerShell e cmd divergem, e o shell que receberá o texto não é conhecido.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.isSafeTerminalPath = isSafeTerminalPath;
exports.isSafeSubcommand = isSafeSubcommand;
/** Letras (com acento), números, espaço e pontuação sem efeito entre aspas duplas. */
const SAFE_PATH = /^[\p{L}\p{M}\p{N} _.()\-:\\/]+$/u;
/** Partes de um comando do `c2f`. */
const SAFE_SUBCOMMAND = /^[A-Za-z0-9_.:= -]+$/;
function isSafeTerminalPath(value) {
    return SAFE_PATH.test(value);
}
function isSafeSubcommand(value) {
    return SAFE_SUBCOMMAND.test(value);
}
//# sourceMappingURL=terminalTextPolicy.js.map