<?php
/**
 * Runs one accepted command, once. Usage: php run-once.php <ticket.json> <refusal text>
 *
 * The VS Code task carries only the path of the ticket. The ticket holds the program and the
 * accepted arguments, and taking it is a rename: a task rerun, a restarted terminal or a restored
 * session finds no ticket and runs nothing. The command shares this terminal (input, output,
 * signals and exit code) and stays in the process tree that VS Code ends when the task is cancelled.
 */
$ticket = $argv[1] ?? '';
$claimed = $ticket . '.' . getmypid();
$data = null;
if ($ticket !== '' && @rename($ticket, $claimed)) {
    $data = json_decode((string)file_get_contents($claimed), true);
    @unlink($claimed);
    @rmdir(dirname($claimed));
}
if (!is_array($data) || time() > (int)($data['expires'] ?? 0)) {
    fwrite(STDERR, ($argv[2] ?? 'Not executed: the confirmation was already used.') . PHP_EOL);
    exit(1);
}

foreach ($data['env'] as $name => $value) {
    putenv($value === null ? $name : $name . '=' . $value);
}
fwrite(STDOUT, '> ' . $data['command'] . PHP_EOL . PHP_EOL);

$process = proc_open(array_merge([$data['file']], $data['args']), [STDIN, STDOUT, STDERR], $pipes);
$code = is_resource($process) ? proc_close($process) : 1;
exit($code === -1 ? 1 : $code);
