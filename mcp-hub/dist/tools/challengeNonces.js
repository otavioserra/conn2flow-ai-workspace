"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.isChallengeNonce = isChallengeNonce;
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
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
function isChallengeNonce(queueDir, taskKey, nonce) {
    if (!NONCE_PATTERN.test(nonce))
        return false;
    const root = path.join(queueDir, 'challenges');
    const taskDir = path.join(root, taskKey);
    const relative = path.relative(root, taskDir);
    if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative))
        return false;
    let names;
    try {
        if (!fs.statSync(taskDir).isDirectory())
            return false;
        names = fs.readdirSync(taskDir);
    }
    catch {
        return false;
    }
    for (const name of names) {
        if (!CHALLENGE_FILE.test(name))
            continue;
        try {
            const parsed = JSON.parse(fs.readFileSync(path.join(taskDir, name), 'utf-8'));
            if (parsed && typeof parsed === 'object' && parsed.taskKey === taskKey && parsed.nonce === nonce)
                return true;
        }
        catch {
            continue;
        }
    }
    return false;
}
