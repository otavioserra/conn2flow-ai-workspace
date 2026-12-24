import { answerChallenge, isChallengeId, type AnswerChallengeResult, type ChallengeDeps } from './tools/challenges.js';
import { isWindowsRefusal, LockHeldError, withWaitLimit } from './tools/atomicFile.js';
import { QUEUE_DIR_ENV, resolveQueueDir } from './tools/taskQueue.js';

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
export const HOOK_WAIT_MS = 20000;

const NOTICE_SUFFIX = 'Isto não autoriza nenhuma ação.';

/** Fixed catalogue; only a validated challengeId and a small integer are interpolated. */
export const HOOK_MESSAGES = Object.freeze({
  answered: (id: string) => `Hub: resposta móvel correlacionada ao desafio ${id}; sinal emitido. ${NOTICE_SUFFIX}`,
  mismatch: (id: string, left: number) => `Hub: código incorreto para o desafio ${id}; restam ${left} tentativa(s). ${NOTICE_SUFFIX}`,
  locked: (id: string) => `Hub: desafio ${id} bloqueado após tentativas incorretas; nenhum sinal emitido. ${NOTICE_SUFFIX}`,
  expired: (id: string) => `Hub: desafio ${id} expirado; nenhum sinal emitido. ${NOTICE_SUFFIX}`,
  timeout: () => `Hub: não foi possível confirmar a tempo a resposta ao desafio; envie o mesmo código de novo. Se o aviso se repetir, confira o desafio e a trava da fila. ${NOTICE_SUFFIX}`,
  abandonedLock: () => `Hub: não foi possível confirmar a resposta ao desafio: há uma trava na pasta locks da fila sem dono ativo identificado neste sistema. Só o operador decide removê-la, e só depois de conferir que nenhum processo do Hub a usa, neste sistema ou em outro com a mesma fila (WSL, contêiner). Enquanto ela existir, reenviar o código não resolve; depois da remoção, envie o mesmo código de novo. A resposta pode já estar gravada; confira também o desafio. ${NOTICE_SUFFIX}`,
  refused: () => `Hub: não foi possível confirmar a resposta ao desafio: o Windows recusou o acesso a um arquivo da fila. A resposta pode já estar gravada; envie o mesmo código de novo. Se o aviso se repetir, confira o desafio, a trava e as permissões da fila. ${NOTICE_SUFFIX}`
});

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

function contextFor(outcome: AnswerChallengeResult): string | null {
  const id = outcome.challengeId;
  if (!isChallengeId(id)) return null;
  switch (outcome.result) {
    case 'answered':
      return HOOK_MESSAGES.answered(id);
    case 'mismatch': {
      const left = Number.isInteger(outcome.attemptsLeft) ? Math.max(0, Math.min(9, outcome.attemptsLeft as number)) : 0;
      return HOOK_MESSAGES.mismatch(id, left);
    }
    case 'locked':
      return HOOK_MESSAGES.locked(id);
    case 'expired':
      return HOOK_MESSAGES.expired(id);
    default:
      return null;
  }
}

/** Pure entry point for tests: takes the raw stdin text and returns what the CLI would print. */
export async function runChallengeHook(input: string, options: HookOptions = {}): Promise<HookIo> {
  const done = (stdout = '', stderr = ''): HookIo => ({ stdout, stderr, exitCode: 0 });
  let queueDir: string | null;
  try {
    queueDir = resolveQueueDir(options.env ?? process.env);
  } catch {
    queueDir = null;
  }
  if (!queueDir) return done('', `challengeHook: ${QUEUE_DIR_ENV} must be an absolute path; skipped\n`);
  let prompt: unknown;
  try {
    const payload = JSON.parse(input);
    prompt = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload.prompt : undefined;
  } catch {
    return done('', 'challengeHook: invalid hook input; skipped\n');
  }
  if (typeof prompt !== 'string') return done('', 'challengeHook: hook input without prompt; skipped\n');
  const reply = prompt;
  const dir = queueDir;
  const notice = (context: string) => `${JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: context } })}\n`;
  return withWaitLimit(options.waitMs ?? HOOK_WAIT_MS, async expired => {
    let outcome: AnswerChallengeResult;
    try {
      outcome = await answerChallenge({ reply }, dir, options.deps);
    } catch (err) {
      // The reply may already be recorded, when only the release of the lock failed: no notice says otherwise.
      // Sending the code again is safe: a finished challenge ignores it, and an interrupted one is completed by it.
      // An abandoned lock comes first: it needs a person, and sending the code again would not be enough.
      if (err instanceof LockHeldError && err.abandoned) {
        return done(notice(HOOK_MESSAGES.abandonedLock()), 'challengeHook: lock without a known running owner; not confirmed\n');
      }
      if (expired() || err instanceof LockHeldError) return done(notice(HOOK_MESSAGES.timeout()), 'challengeHook: wait limit reached; not confirmed\n');
      if (isWindowsRefusal(err)) return done(notice(HOOK_MESSAGES.refused()), 'challengeHook: file refused by Windows; not confirmed\n');
      return done('', 'challengeHook: internal error; skipped\n');
    }
    const context = contextFor(outcome);
    return context === null ? done() : done(notice(context));
  });
}

function readStdin(): Promise<string> {
  return new Promise(resolve => {
    let data = '';
    process.stdin.setEncoding('utf-8');
    process.stdin.on('data', chunk => { data += chunk; });
    process.stdin.on('end', () => resolve(data));
    process.stdin.on('error', () => resolve(data));
  });
}

async function main(): Promise<void> {
  try {
    const result = await runChallengeHook(await readStdin());
    if (result.stdout) process.stdout.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
  } catch {
    process.stderr.write('challengeHook: internal error; skipped\n');
  }
  process.exitCode = 0;
}

if (require.main === module) {
  void main();
}
