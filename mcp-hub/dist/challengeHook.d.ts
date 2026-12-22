import { type ChallengeDeps } from './tools/challenges.js';
/** Fixed catalogue; only a validated challengeId and a small integer are interpolated. */
export declare const HOOK_MESSAGES: Readonly<{
    answered: (id: string) => string;
    mismatch: (id: string, left: number) => string;
    locked: (id: string) => string;
    expired: (id: string) => string;
}>;
export interface HookIo {
    stdout: string;
    stderr: string;
    exitCode: 0;
}
export interface HookOptions {
    env?: NodeJS.ProcessEnv;
    deps?: ChallengeDeps;
}
/** Pure entry point for tests: takes the raw stdin text and returns what the CLI would print. */
export declare function runChallengeHook(input: string, options?: HookOptions): Promise<HookIo>;
