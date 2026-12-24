const assert = require('node:assert/strict');
const fs = require('node:fs');

const LAUNCHER = /[\\/]resources[\\/]run-once\.(php|ps1)$/;

/** Caminho do bilhete de uma tarefa de execução única, ou `undefined` nas demais. */
function ticketOf(execution) {
  const at = (execution.args ?? []).findIndex(arg => LAUNCHER.test(arg));
  return at < 0 ? undefined : execution.args[at + 1];
}

/**
 * A tarefa como o lançador a executaria: `execution` traz o programa e os argumentos aceitos,
 * e `launched` o que o VS Code recebeu e pode repetir. Tarefa comum volta como está.
 */
function accepted(task) {
  const file = ticketOf(task.execution);
  if (!file) return task;
  const ticket = JSON.parse(fs.readFileSync(file, 'utf8'));
  const launched = task.execution;
  // Nada do comando aceito pode ficar na tarefa: é ela que o VS Code guarda e repete.
  for (const arg of ticket.args) assert.ok(!launched.args.includes(arg) || arg.startsWith('-') && !arg.startsWith('--') || arg === 'Bypass', `a tarefa carrega "${arg}"`);
  return { ...task, launched, ticket, execution: { file: ticket.file, args: ticket.args, options: launched.options } };
}

module.exports = { accepted, ticketOf };
