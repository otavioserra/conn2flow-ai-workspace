"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HOOK_MESSAGES = exports.HOOK_WAIT_MS = void 0;
exports.runChallengeHook = runChallengeHook;
const challenges_js_1 = require("./tools/challenges.js");
const atomicFile_js_1 = require("./tools/atomicFile.js");
const taskQueue_js_1 = require("./tools/taskQueue.js");
/**
 * UserPromptSubmit hook for the single-use challenge (REQ-106 / BATCH-108, adendo 108C).
 *
 *   node dist/challengeHook.js      (stdin: hook JSON with the `prompt` field)
 *
 * Requires C2F_HUB_QUEUE_DIR. Always exits 0 and never blocks the prompt. Writes
 * at most one sanitized JSON line on stdout, only for answered / mismatch /
 * locked / expired / not confirmed (time, abandoned lock or refusal by Windows),
 * built from a fixed catalogue: the prompt is never echoed.
 */
/**
 * Longest total wait of the hook (REQ-144). Claude Code kills a UserPromptSubmit hook at 30 s, which would lose
 * the reply in silence and could leave a lock behind. Only this hook has the limit; the other operations keep theirs.
 */
exports.HOOK_WAIT_MS = 20000;
const NOTICE_SUFFIX = 'Isto não autoriza nenhuma ação.';
/** Fixed catalogue; only a validated challengeId and a small integer are interpolated. */
exports.HOOK_MESSAGES = Object.freeze({
    answered: (id) => `Hub: resposta móvel correlacionada ao desafio ${id}; sinal emitido. ${NOTICE_SUFFIX}`,
    mismatch: (id, left) => `Hub: código incorreto para o desafio ${id}; restam ${left} tentativa(s). ${NOTICE_SUFFIX}`,
    locked: (id) => `Hub: desafio ${id} bloqueado após tentativas incorretas; nenhum sinal emitido. ${NOTICE_SUFFIX}`,
    expired: (id) => `Hub: desafio ${id} expirado; nenhum sinal emitido. ${NOTICE_SUFFIX}`,
    timeout: () => `Hub: não foi possível confirmar a tempo a resposta ao desafio; envie o mesmo código de novo. Se o aviso se repetir, confira o desafio e a trava da fila. ${NOTICE_SUFFIX}`,
    abandonedLock: () => `Hub: não foi possível confirmar a resposta ao desafio: há uma trava na pasta locks da fila sem dono ativo identificado neste sistema. Só o operador decide removê-la, e só depois de conferir que nenhum processo do Hub a usa, neste sistema ou em outro com a mesma fila (WSL, contêiner). Enquanto ela existir, reenviar o código não resolve; depois da remoção, envie o mesmo código de novo. A resposta pode já estar gravada; confira também o desafio. ${NOTICE_SUFFIX}`,
    refused: () => `Hub: não foi possível confirmar a resposta ao desafio: o Windows recusou o acesso a um arquivo da fila. A resposta pode já estar gravada; envie o mesmo código de novo. Se o aviso se repetir, confira o desafio, a trava e as permissões da fila. ${NOTICE_SUFFIX}`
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
    const reply = prompt;
    const dir = queueDir;
    const notice = (context) => `${JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: context } })}\n`;
    return (0, atomicFile_js_1.withWaitLimit)(options.waitMs ?? exports.HOOK_WAIT_MS, async (expired) => {
        let outcome;
        try {
            outcome = await (0, challenges_js_1.answerChallenge)({ reply }, dir, options.deps);
        }
        catch (err) {
            // The reply may already be recorded, when only the release of the lock failed: no notice says otherwise.
            // Sending the code again is safe: a finished challenge ignores it, and an interrupted one is completed by it.
            // An abandoned lock comes first: it needs a person, and sending the code again would not be enough.
            if (err instanceof atomicFile_js_1.LockHeldError && err.abandoned) {
                return done(notice(exports.HOOK_MESSAGES.abandonedLock()), 'challengeHook: lock without a known running owner; not confirmed\n');
            }
            if (expired() || err instanceof atomicFile_js_1.LockHeldError)
                return done(notice(exports.HOOK_MESSAGES.timeout()), 'challengeHook: wait limit reached; not confirmed\n');
            if ((0, atomicFile_js_1.isWindowsRefusal)(err))
                return done(notice(exports.HOOK_MESSAGES.refused()), 'challengeHook: file refused by Windows; not confirmed\n');
            return done('', 'challengeHook: internal error; skipped\n');
        }
        const context = contextFor(outcome);
        return context === null ? done() : done(notice(context));
    });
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
