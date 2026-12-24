import { type ChallengeDeps } from './tools/challenges.js';
/**
 * UserPromptSubmit hook for the single-use challenge (REQ-106 / BATCH-108, adendo 108C).
 *
 *   node dist/challengeHook.js      (stdin: hook JSON with the `prompt` field)
 *
 * Requires C2F_HUB_QUEUE_DIR. Always exits 0 and never blocks the prompt. Writes
 * at most one sanitized JSON line on stdout, only for answered / mismatch /
 * locked / expired / not confirmed in time, built from a fixed catalogue: the
 * prompt is never echoed.
 */
/**
 * Longest total wait of the hook (REQ-144). Claude Code kills a UserPromptSubmit hook at 30 s, which would lose
 * the reply in silence and could leave a lock behind. Only this hook has the limit; the other operations keep theirs.
 */
export declare const HOOK_WAIT_MS = 20000;
/** Fixed catalogue; only a validated challengeId and a small integer are interpolated. */
export declare const HOOK_MESSAGES: Readonly<{
    answered: (id: string) => string;
    mismatch: (id: string, left: number) => string;
    locked: (id: string) => string;
    expired: (id: string) => string;
    timeout: () => "Hub: não foi possível confirmar a tempo a resposta ao desafio; envie o mesmo código de novo. Se o aviso se repetir, confira o desafio e a trava da fila. Isto não autoriza nenhuma ação.";
}>;
export interface HookIo {
    stdout: string;
    stderr: string;
    exitCode: 0;
}
export interface HookOptions {
    env?: NodeJS.ProcessEnv;
    deps?: ChallengeDeps;
    /** Replaces HOOK_WAIT_MS in tests. */
    waitMs?: number;
}
/** Pure entry point for tests: takes the raw stdin text and returns what the CLI would print. */
export declare function runChallengeHook(input: string, options?: HookOptions): Promise<HookIo>;
