# ⚡ Specialized Context: Core CLI (`cli/`)

When working in the `cli/` directory, you are maintaining Conn2Flow's own automation and orchestration console (`c2f`).

> [!IMPORTANT]
> The console **does not use Symfony Console**. The contracts are its own, in `Conn2Flow\Cli\Contracts`.
> Never write `Symfony\Component\Console\Command\Command`, `configure()`, `InputArgument`, `addOption()`
> or `#[AsCommand]`: none of that exists here and the command will not be registered.

## ⛔ Inviolable Core CLI Rules
1. **Conn2Flow CLI Standard**:
   - New commands implement `Conn2Flow\Cli\Contracts\CommandInterface` (or extend `Conn2Flow\Cli\Commands\BaseProcessCommand`) and are registered in `Application.php`.
   - The interface's required surface is `getName(): string`, `getDescription(): string`, `getAliases(): array`, `getHelp(): string` and `execute(InputInterface $input, OutputInterface $output): int` (`0` = success).
   - Read arguments with `$input->getArgument(<index>, <default>)` — never from `$argv` — and resolve paths from `$this->rootPath`, never from `getcwd()`.
   - `BaseProcessCommand` receives `string $rootPath` in the constructor and offers `runShell(string $cmd, OutputInterface $output, ?string $cwd = null): int` to orchestrate external processes with output streaming and exit code propagation.
   - Always use the console's semantic methods (`$output->title()`, `$output->info()`, `$output->success()`, `$output->error()`).
2. **Mandatory Pipeline Without Parallelism**:
   - Batch commands (`manager:update-all`, `project:update-all`, `css:rebuild`, `resources:sync`, `db:migrate`) must run their steps in strict sequence, ending with `css:rebuild` to avoid the post-deploy hybrid state.
   - Parallelism or batch concurrency in the same environment is forbidden, to avoid PHP lockups and suppressed warnings.
3. **Skill Validation in `AiSyncCommand.php`**:
   - The `c2f ai:sync` command strictly audits all the skills in the `REQUIRED_SKILLS` constant and their contract blocks (`# ⚡ Gatilho Obrigatório` and `**TRIGGER**:`) in the 5 AI kits (`.claude`, `.cursor`, `.gemini`, `.github`, `.codex`).
   - Any new skill must be added to the `REQUIRED_SKILLS` constant in `AiSyncCommand.php` in alphabetical order.
