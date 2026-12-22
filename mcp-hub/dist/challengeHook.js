"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HOOK_MESSAGES = void 0;
exports.runChallengeHook = runChallengeHook;
const challenges_js_1 = require("./tools/challenges.js");
const taskQueue_js_1 = require("./tools/taskQueue.js");
/**
 * UserPromptSubmit hook for the single-use challenge (REQ-106 / BATCH-108, adendo 108C).
 *
 *   node dist/challengeHook.js      (stdin: hook JSON with the `prompt` field)
 *
 * Requires C2F_HUB_QUEUE_DIR. Always exits 0 and never blocks the prompt. Writes
 * at most one sanitized JSON line on stdout, only for answered / mismatch /
 * locked / expired, built from a fixed catalogue: the prompt is never echoed.
 */
const NOTICE_SUFFIX = 'Isto não autoriza nenhuma ação.';
/** Fixed catalogue; only a validated challengeId and a small integer are interpolated. */
exports.HOOK_MESSAGES = Object.freeze({
    answered: (id) => `Hub: resposta móvel correlacionada ao desafio ${id}; sinal emitido. ${NOTICE_SUFFIX}`,
    mismatch: (id, left) => `Hub: código incorreto para o desafio ${id}; restam ${left} tentativa(s). ${NOTICE_SUFFIX}`,
    locked: (id) => `Hub: desafio ${id} bloqueado após tentativas incorretas; nenhum sinal emitido. ${NOTICE_SUFFIX}`,
    expired: (id) => `Hub: desafio ${id} expirado; nenhum sinal emitido. ${NOTICE_SUFFIX}`
});
function contextFor(outcome) {
    const id = outcome.challengeId;
    if (!(0, challenges_js_1.isChallengeId)(id))
        return null;
    switch (outcome.result) {
        case 'answered':
            return exports.HOOK_MESSAGES.answered(id);
        case 'mismatch': {
            const left = Number.isInteger(outcome.attemptsLeft) ? Math.max(0, Math.min(9, outcome.attemptsLeft)) : 0;
            return exports.HOOK_MESSAGES.mismatch(id, left);
        }
        case 'locked':
            return exports.HOOK_MESSAGES.locked(id);
        case 'expired':
            return exports.HOOK_MESSAGES.expired(id);
        default:
            return null;
    }
}
/** Pure entry point for tests: takes the raw stdin text and returns what the CLI would print. */
async function runChallengeHook(input, options = {}) {
    const done = (stdout = '', stderr = '') => ({ stdout, stderr, exitCode: 0 });
    let queueDir;
    try {
        queueDir = (0, taskQueue_js_1.resolveQueueDir)(options.env ?? process.env);
    }
    catch {
        queueDir = null;
    }
    if (!queueDir)
        return done('', `challengeHook: ${taskQueue_js_1.QUEUE_DIR_ENV} must be an absolute path; skipped\n`);
    let prompt;
    try {
        const payload = JSON.parse(input);
        prompt = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload.prompt : undefined;
    }
    catch {
        return done('', 'challengeHook: invalid hook input; skipped\n');
    }
    if (typeof prompt !== 'string')
        return done('', 'challengeHook: hook input without prompt; skipped\n');
    let outcome;
    try {
        outcome = await (0, challenges_js_1.answerChallenge)({ reply: prompt }, queueDir, options.deps);
    }
    catch {
        return done('', 'challengeHook: internal error; skipped\n');
    }
    const context = contextFor(outcome);
    if (context === null)
        return done();
    const line = JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: context } });
    return done(`${line}\n`);
}
function readStdin() {
    return new Promise(resolve => {
        let data = '';
        process.stdin.setEncoding('utf-8');
        process.stdin.on('data', chunk => { data += chunk; });
        process.stdin.on('end', () => resolve(data));
        process.stdin.on('error', () => resolve(data));
    });
}
async function main() {
    try {
        const result = await runChallengeHook(await readStdin());
        if (result.stdout)
            process.stdout.write(result.stdout);
        if (result.stderr)
            process.stderr.write(result.stderr);
    }
    catch {
        process.stderr.write('challengeHook: internal error; skipped\n');
    }
    process.exitCode = 0;
}
if (require.main === module) {
    void main();
}
