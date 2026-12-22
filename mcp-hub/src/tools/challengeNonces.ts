import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * Nonce reservation of mobile challenges (REQ-107 / BATCH-109, adendo de revisão).
 *
 * The nonce of a challenge is the key of the one `mobile_reply` signal the hook
 * emits when it consumes that challenge (signals/<taskKey>/<nonce>.json). A
 * `task_notice` of the same task must never occupy that key, or the mobile reply
 * could no longer be recorded. This module only reads challenge records; it has
 * no dependency on signals.ts or challenges.ts, so both can use it.
 *
 * Every challenge status reserves its nonce (pending, answered, expired, locked):
 * challenge records are never removed, so the reservation is permanent.
 */

const NONCE_PATTERN = /^[0-9a-f]{32}$/;
const CHALLENGE_FILE = /^ch-\d+-[0-9a-f]{16}\.json$/;

/**
 * True when a challenge of `taskKey` holds `nonce`. Read-only: never creates a
 * directory or a file. Unreadable records are skipped here (the challenge flow
 * itself refuses to run while such a record exists).
 */
export function isChallengeNonce(queueDir: string, taskKey: string, nonce: string): boolean {
  if (!NONCE_PATTERN.test(nonce)) return false;
  const root = path.join(queueDir, 'challenges');
  const taskDir = path.join(root, taskKey);
  const relative = path.relative(root, taskDir);
  if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) return false;
  let names: string[];
  try {
    if (!fs.statSync(taskDir).isDirectory()) return false;
    names = fs.readdirSync(taskDir);
  } catch {
    return false;
  }
  for (const name of names) {
    if (!CHALLENGE_FILE.test(name)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(path.join(taskDir, name), 'utf-8'));
      if (parsed && typeof parsed === 'object' && parsed.taskKey === taskKey && parsed.nonce === nonce) return true;
    } catch {
      continue;
    }
  }
  return false;
}
