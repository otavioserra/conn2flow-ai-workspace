/**
 * Texto externo (arquivos, nomes de pasta, `environment.json`) só chega ao
 * terminal se passar por lista restrita. Não há escape por shell: bash,
 * PowerShell e cmd divergem, e o shell que receberá o texto não é conhecido.
 */

/** Letras (com acento), números, espaço e pontuação sem efeito entre aspas duplas. */
const SAFE_PATH = /^[\p{L}\p{M}\p{N} _.()\-:\\/]+$/u;
/** Partes de um comando do `c2f`. */
const SAFE_SUBCOMMAND = /^[A-Za-z0-9_.:= -]+$/;

export function isSafeTerminalPath(value: string): boolean {
  return SAFE_PATH.test(value);
}

export function isSafeSubcommand(value: string): boolean {
  return SAFE_SUBCOMMAND.test(value);
}
