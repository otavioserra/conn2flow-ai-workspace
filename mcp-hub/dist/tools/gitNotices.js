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
exports.GitNoticeError = exports.GIT_NOTICE_DIR_ENV = void 0;
exports.resolveGitNoticeConfig = resolveGitNoticeConfig;
exports.createGitNotices = createGitNotices;
const crypto = __importStar(require("node:crypto"));
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const gitRoot_js_1 = require("./gitRoot.js");
const sessionLock_js_1 = require("./sessionLock.js");
const taskQueue_js_1 = require("./taskQueue.js");
/**
 * Local presence and structured notices before a Git operation (REQ-131 / BATCH-133).
 *
 * Off by default: the tools exist only in a server constructed with this option, which the stdio entry
 * fills from C2F_HUB_GIT_NOTICE_DIR. Separate from the task queue and from the reserved signals
 * (task_notice / mobile_reply). The Hub never runs Git, never approves a task and opens no network.
 *
 *   hub.json                             stable hub id, local salt, platform
 *   roots/<rootId>/state.lock            the only lock of a root; reads take it too
 *   roots/<rootId>/sessions/<id>.json    presence; the credential is stored only as a hash
 *   roots/<rootId>/events/<id>.json      one notice, from announced to its final state
 *
 * A root is the Git directory shared by all worktrees, stored as an HMAC: no path is ever written or
 * returned. There is one open notice per root. The state on disk is the only state, so several Hub
 * processes and restarts behave as one Hub. Anything unreadable, late or doubtful blocks the start.
 *
 * Facts that would weaken a start do not end with the notice where they appeared: write-offs, sessions
 * that left without being ready and sessions without support follow every later notice of the root until
 * one whose begin listed them is concluded.
 */
exports.GIT_NOTICE_DIR_ENV = 'C2F_HUB_GIT_NOTICE_DIR';
const HUB_SCHEMA = 'c2f-hub-git-notice-hub/1';
const SESSION_SCHEMA = 'c2f-hub-git-notice-session/1';
const EVENT_SCHEMA = 'c2f-hub-git-notice/1';
const DEFAULT_TTL = 900;
const MIN_TTL = 60;
const MAX_TTL = 3600;
/** A presence renewed this far in the future means the clock went back; it does not count. */
const CLOCK_TOLERANCE_MS = 5000;
/** Below the 3 s after which sessionLock considers the owner dead. */
const WRITE_RETRY_MS = 1000;
const BUSY = ['EPERM', 'EACCES', 'EBUSY'];
const ROLES = ['architect', 'executor', 'reviewer', 'human'];
const OPERATIONS = ['commit', 'commit_push', 'push', 'merge', 'rebase', 'pull', 'switch', 'reset'];
const RESPONSES = ['received', 'ready', 'busy'];
const STEPS = ['begin', 'conclude', 'cancel'];
const CANCEL_REASONS = ['author', 'base_changed', 'author_expired', 'author_retired', 'lock_lost'];
const SESSION_ID = /^ses_[0-9a-f]{32}$/;
const TOKEN = /^gnt_[0-9a-f]{64}$/;
const EVENT_ID = /^evt_[0-9a-f]{32}$/;
const ROOT_ID = /^root_[0-9a-f]{32}$/;
const WORKTREE_ID = /^wt_[0-9a-f]{32}$/;
const HUB_ID = /^hub_[0-9a-f]{32}$/;
const REQUEST_ID = /^[0-9a-f]{32}$/;
const HASH = /^[0-9a-f]{64}$/;
const HEAD = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const LABEL = /^(?=.{1,64}$)[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*$/;
const REQ = /^REQ-\d{1,6}$/;
const BATCH = /^BATCH-\d{1,6}$/;
const EVIDENCE = /^(?:REQ|BATCH|REP|REV)-\d{1,6}$/;
const SECRET = /(?:^|[._/-])(?:gh[a-z]_|github_pat_|glpat-|sk-|xox[a-z]-|AKIA|eyJ|clm_|gnt_)/i;
const LONG_RUN = /[A-Za-z0-9]{32}/;
/** Messages never carry a received value, a path or a credential. */
class GitNoticeError extends Error {
    code;
    constructor(code, message) {
        super(`[${code}] ${message}`);
        this.code = code;
        this.name = 'GitNoticeError';
    }
}
exports.GitNoticeError = GitNoticeError;
const fail = (code, message) => new GitNoticeError(code, message);
// --- Configuration -------------------------------------------------------------------------------
const within = (base, target) => {
    const relative = path.relative(base, target);
    return relative === '' || (!path.isAbsolute(relative) && relative.split(path.sep)[0] !== '..');
};
/** Real spelling of a directory that may not exist yet. */
function comparable(directory) {
    const missing = [];
    let current = path.resolve(directory);
    while (!fs.existsSync(current) && path.dirname(current) !== current) {
        missing.unshift(path.basename(current));
        current = path.dirname(current);
    }
    const full = path.join(fs.existsSync(current) ? (0, gitRoot_js_1.normalizeDir)(current) : current, ...missing);
    return process.platform === 'win32' ? full.toLowerCase() : full;
}
/** null keeps the feature off: variable absent or unusable (reported on stderr, without the value). */
function resolveGitNoticeConfig(env = process.env, report = line => { process.stderr.write(`${line}\n`); }) {
    const value = env[exports.GIT_NOTICE_DIR_ENV];
    if (value === undefined)
        return null;
    const refuse = (reason) => {
        report(`[MCP Hub] ${exports.GIT_NOTICE_DIR_ENV} ignored: ${reason}. The Git notice tools are off.`);
        return null;
    };
    const root = path.parse(value).root;
    if (!path.isAbsolute(value) || (process.platform === 'win32' && /^[\\/]$/.test(root)))
        return refuse('it must be an absolute path');
    const dir = path.resolve(value);
    if (dir === path.parse(dir).root)
        return refuse('it is a filesystem root');
    if ((0, gitRoot_js_1.isNetworkPath)(value))
        return refuse('it is a network path');
    const queue = env[taskQueue_js_1.QUEUE_DIR_ENV];
    try {
        if ((0, gitRoot_js_1.isNetworkPath)(comparable(dir)))
            return refuse('it is a network path');
        if (queue && path.isAbsolute(queue)) {
            const [own, other] = [comparable(dir), comparable(queue)];
            if (within(own, other) || within(other, own))
                return refuse(`it overlaps ${taskQueue_js_1.QUEUE_DIR_ENV}`);
        }
    }
    catch {
        return refuse('it cannot be read');
    }
    return { dir };
}
const text = (pattern) => value => typeof value === 'string' && pattern.test(value);
const oneOf = (values) => value => values.includes(value);
const integer = (min, max) => value => Number.isInteger(value) && value >= min && value <= max;
const label = value => text(LABEL)(value) && !SECRET.test(value) && !LONG_RUN.test(value);
const unsupportedItem = value => exact(value, { label, role: oneOf(ROLES) });
const unsupportedList = value => Array.isArray(value) && value.length <= 16
    && value.every(unsupportedItem);
function exact(value, fields) {
    if (value === null || typeof value !== 'object' || Array.isArray(value))
        return false;
    const record = value;
    return Object.keys(record).length === Object.keys(fields).length
        && Object.entries(fields).every(([key, check]) => Object.hasOwn(record, key) && check(record[key]));
}
const pattern = (expression, description, required = true, check = text(expression)) => ({ check, required, schema: { type: 'string', pattern: expression.source, description } });
const choice = (values, description, required = true) => ({ check: oneOf(values), required, schema: { type: 'string', enum: values, description } });
const treePath = (description, required = true) => ({ check: value => typeof value === 'string' && value !== '', required, schema: { type: 'string', description } });
const count = (min, max, description) => ({ check: integer(min, max), required: false, schema: { type: 'integer', minimum: min, maximum: max, description } });
const PATH_NOTE = 'Absolute top folder of the worktree. Used only to read branch and HEAD in this call; never stored or returned';
const CREDENTIAL = {
    session_id: pattern(SESSION_ID, 'sessionId returned by git_notice_join'),
    session_token: pattern(TOKEN, 'sessionToken returned once by git_notice_join; do not print or store it in memory files')
};
const EVENT = pattern(EVENT_ID, 'eventId of the notice');
const EVIDENCE_TEXT = 'REQ, BATCH, REP or REV identifier; only the format is checked and it is recorded as your declaration';
const TOOLS = {
    git_notice_join: {
        description: 'Register this session as present in a Git root (shared by all its worktrees) and get its credential. Presence expires without calls. Returns the open notice of the root, if any. Joining authorizes nothing.',
        fields: {
            worktree_path: treePath(PATH_NOTE),
            project: pattern(LABEL, 'Declared project label', true, label),
            agent_label: pattern(LABEL, 'Declared agent label (e.g. "claude-code-executor")', true, label),
            role: choice(ROLES, 'Declared role; it grants no right'),
            ttl_seconds: count(MIN_TTL, MAX_TTL, `Presence without calls, default ${DEFAULT_TTL}`)
        }
    },
    git_notice_list: {
        description: 'Read the notices of the Git root of this session and renew its presence. There is no push: a notice is delivered only when the recipient calls this tool or joins. Sessions that never joined are invisible to the Hub.',
        fields: {
            ...CREDENTIAL,
            event_id: { ...EVENT, required: false },
            limit: count(1, 50, 'Most recent notices, default 10')
        }
    },
    git_notice_open: {
        description: 'Announce a Git operation to the other sessions of the root, before running it. One open notice per root, all worktrees included. Does not run Git and does not authorize it.',
        fields: {
            ...CREDENTIAL,
            worktree_path: treePath(PATH_NOTE),
            request_id: pattern(REQUEST_ID, '32 lowercase hex characters; repeating the call with the same value returns the same notice'),
            operation: choice(OPERATIONS, 'Operation about to be run by the author'),
            req_id: pattern(REQ, 'e.g. "REQ-131"'),
            batch_id: pattern(BATCH, 'e.g. "BATCH-133"'),
            unsupported_sessions: {
                check: unsupportedList,
                required: false,
                schema: {
                    type: 'array',
                    maxItems: 16,
                    description: 'Affected sessions that do not use the Hub. They are never marked as notified and need manual evidence at begin',
                    items: {
                        type: 'object',
                        properties: { label: { type: 'string', pattern: LABEL.source }, role: { type: 'string', enum: ROLES } },
                        required: ['label', 'role'],
                        additionalProperties: false
                    }
                }
            }
        }
    },
    git_notice_respond: {
        description: 'Answer a notice for this session only: received (aware), ready (will not write until it closes) or busy. The last answer counts until the operation begins.',
        fields: {
            ...CREDENTIAL,
            event_id: EVENT,
            response: choice(RESPONSES, 'Answer of this session'),
            base_head: pattern(HEAD, 'baseHead of the notice being answered')
        }
    },
    git_notice_advance: {
        description: 'Author only. begin rereads branch and HEAD, checks every answer and records the start, or returns the blockers; repeating it does not start again (newStart false); conclude records the new HEAD; cancel releases the root. The result never authorizes Git: that belongs to the workflow and the operator.',
        fields: {
            ...CREDENTIAL,
            event_id: EVENT,
            step: choice(STEPS, 'begin, conclude or cancel'),
            worktree_path: treePath(`${PATH_NOTE}. Required except to cancel before begin`, false),
            manual_evidence_ref: pattern(EVIDENCE, `begin only, when nobody is connected or there are unsupported sessions. ${EVIDENCE_TEXT}`, false)
        }
    },
    git_notice_leave: {
        description: 'End this session. With target_session_id, event_id and evidence_ref: write off another session whose presence has expired, recorded as your act and never as its answer. The write-off follows the later notices of the root, with manual basis, until one that listed it is concluded. An active session, or one whose answer to that notice is busy, cannot be written off.',
        fields: {
            ...CREDENTIAL,
            target_session_id: pattern(SESSION_ID, 'Expired session to write off', false),
            event_id: { ...EVENT, required: false },
            evidence_ref: pattern(EVIDENCE, EVIDENCE_TEXT, false)
        }
    }
};
/** Closed schema: names a known field in the message, never what was received. */
function readArguments(tool, args) {
    const { fields } = TOOLS[tool];
    if (args === null || typeof args !== 'object' || Array.isArray(args))
        throw fail('invalid_arguments', 'arguments must be an object');
    const record = args;
    if (Object.keys(record).some(key => !Object.hasOwn(fields, key)))
        throw fail('invalid_arguments', 'there is a field this tool does not accept');
    for (const [name, field] of Object.entries(fields)) {
        if (record[name] === undefined ? field.required : !field.check(record[name])) {
            throw fail('invalid_arguments', `${name} is ${record[name] === undefined ? 'required' : 'not in the accepted format'}`);
        }
    }
    return record;
}
// --- Records -------------------------------------------------------------------------------------
const iso = value => typeof value === 'string' && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString() === value;
const nullable = (check) => value => value === null || check(value);
const listOf = (check) => value => Array.isArray(value) && value.every(check);
const bySession = (check) => value => value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.entries(value).every(([key, item]) => SESSION_ID.test(key) && check(item));
const branchName = nullable(text(gitRoot_js_1.BRANCH_PATTERN));
function isSession(value) {
    if (!exact(value, {
        schema: oneOf([SESSION_SCHEMA]), hubId: text(HUB_ID), sessionId: text(SESSION_ID), tokenHash: text(HASH), rootId: text(ROOT_ID),
        worktreeId: text(WORKTREE_ID), project: label, agentLabel: label, role: oneOf(ROLES), ttlSeconds: integer(MIN_TTL, MAX_TTL),
        joinedAt: iso, renewedAt: iso, leaseSeq: integer(1, Number.MAX_SAFE_INTEGER),
        seenSeq: integer(0, Number.MAX_SAFE_INTEGER), leftDuring: nullable(text(EVENT_ID)), status: oneOf(['joined', 'left', 'retired']),
        endedAt: nullable(iso),
        retirement: nullable(item => exact(item, { bySessionId: text(SESSION_ID), evidenceRef: text(EVIDENCE), eventId: text(EVENT_ID), at: iso }))
    }))
        return false;
    const session = value;
    return (session.status === 'joined') === (session.endedAt === null) && (session.status === 'retired') === (session.retirement !== null)
        && (session.status === 'left' || session.leftDuring === null);
}
function isNotice(value) {
    const unsupported = unsupportedList;
    if (!exact(value, {
        schema: oneOf([EVENT_SCHEMA]), hubId: text(HUB_ID), eventId: text(EVENT_ID), seq: integer(1, Number.MAX_SAFE_INTEGER),
        rootId: text(ROOT_ID), worktreeId: text(WORKTREE_ID), branch: branchName, baseHead: text(HEAD), project: label, operation: oneOf(OPERATIONS), reqId: text(REQ), batchId: text(BATCH),
        authorSessionId: text(SESSION_ID), authorLabel: label, authorRole: oneOf(ROLES),
        recipients: listOf(item => exact(item, {
            sessionId: text(SESSION_ID), worktreeId: text(WORKTREE_ID), project: label, agentLabel: label, role: oneOf(ROLES),
            expiredAtOpen: oneOf([true, false]), previousResponse: nullable(oneOf(RESPONSES))
        })),
        unsupported,
        deliveries: bySession(iso),
        responses: bySession(item => exact(item, { response: oneOf(RESPONSES), at: iso, leaseSeq: integer(1, Number.MAX_SAFE_INTEGER) })),
        state: oneOf(['announced', 'started', 'concluded', 'cancelled']),
        openedAt: iso, startedAt: nullable(iso), closedAt: nullable(iso),
        readiness: nullable(item => exact(item, {
            basis: oneOf(['confirmed', 'manual']), confirmed: listOf(text(SESSION_ID)),
            left: listOf(entry => exact(entry, { sessionId: text(SESSION_ID), lastResponse: nullable(oneOf(RESPONSES)), settled: oneOf([true, false]) })),
            retired: listOf(entry => exact(entry, {
                sessionId: text(SESSION_ID), bySessionId: text(SESSION_ID), evidenceRef: text(EVIDENCE), eventId: text(EVENT_ID),
                lastResponse: nullable(oneOf(RESPONSES)), interruptedOperation: oneOf([true, false])
            })),
            unsupported: listOf(unsupportedItem), manualEvidenceRef: nullable(text(EVIDENCE))
        })),
        branchAfter: branchName, headAfter: nullable(text(HEAD)), cancelReason: nullable(oneOf(CANCEL_REASONS))
    }))
        return false;
    const notice = value;
    const closed = notice.state === 'concluded' || notice.state === 'cancelled';
    return (notice.startedAt === null) === (notice.readiness === null)
        && (notice.state !== 'announced' || notice.startedAt === null)
        && (notice.state !== 'started' && notice.state !== 'concluded' || notice.startedAt !== null)
        && closed === (notice.closedAt !== null)
        && (notice.state === 'cancelled') === (notice.cancelReason !== null)
        && (notice.state !== 'concluded' || notice.headAfter !== null);
}
const isHub = (value) => exact(value, {
    schema: oneOf([HUB_SCHEMA]), hubId: text(HUB_ID), salt: text(HASH), platform: text(/^[a-z0-9]{1,20}$/)
});
// --- Files ---------------------------------------------------------------------------------------
/** The lock was lost while this process was suspended: nothing else is written and the call queues again. */
class LostLock extends Error {
}
const pause = new Int32Array(new SharedArrayBuffer(4));
/** Windows refuses a file that a scanner or a sync client has open; it is a matter of milliseconds. */
function retryBusy(action) {
    const deadline = performance.now() + WRITE_RETRY_MS;
    for (;;) {
        try {
            return action();
        }
        catch (err) {
            if (!BUSY.includes(err.code))
                throw err;
            if (performance.now() >= deadline)
                throw fail('store_busy', 'the notice folder is busy; nothing was recorded by this step, try again');
        }
        Atomics.wait(pause, 0, 0, 15);
    }
}
function writeTemp(file, value) {
    const temp = `${file}.${crypto.randomUUID()}.tmp`;
    const handle = fs.openSync(temp, 'wx');
    try {
        fs.writeSync(handle, JSON.stringify(value, null, 2));
        fs.fsyncSync(handle);
    }
    finally {
        fs.closeSync(handle);
    }
    return temp;
}
const discard = (temp) => { try {
    fs.unlinkSync(temp);
}
catch { /* already moved, or left as an ignored .tmp */ } };
/** Folder that is really there: a link could lead the state to another place. */
function requireFolder(folder, create) {
    if (create)
        fs.mkdirSync(folder, { recursive: true });
    if (!fs.lstatSync(folder).isDirectory())
        throw fail('store_unavailable', 'a folder of the notice store is a link or a file');
}
function readJson(file) {
    const content = retryBusy(() => {
        if (!fs.lstatSync(file).isFile())
            return null;
        return fs.readFileSync(file, 'utf-8');
    });
    try {
        return content === null ? null : JSON.parse(content);
    }
    catch {
        return null;
    }
}
const hash = (value) => crypto.createHash('sha256').update(value).digest('hex');
const hashToken = (token) => hash(`c2f-hub-git-notice-token:${token}`);
const randomId = () => crypto.randomBytes(16).toString('hex');
/** Everything a call may see or change in one root, loaded and saved under the lock of that root. */
class RootState {
    folder;
    rootId;
    hub;
    now;
    stillOwner;
    sessions = new Map();
    events = new Map();
    corrupt = [];
    constructor(folder, rootId, hub, now, stillOwner) {
        this.folder = folder;
        this.rootId = rootId;
        this.hub = hub;
        this.now = now;
        this.stillOwner = stillOwner;
        this.load('sessions', SESSION_ID, isSession, record => record.sessionId, this.sessions);
        this.load('events', EVENT_ID, isNotice, record => record.eventId, this.events);
        this.findMissing();
    }
    /** A record that others mention, or a number missing in the sequence, was removed by hand: it could be the one that blocks. */
    findMissing() {
        const missing = new Set();
        const needSession = (id) => { if (!this.sessions.has(id))
            missing.add(`sessions/${id}.json`); };
        const needEvent = (id) => { if (id !== null && !this.events.has(id))
            missing.add(`events/${id}.json`); };
        const numbers = new Set();
        for (const notice of this.events.values()) {
            numbers.add(notice.seq);
            needSession(notice.authorSessionId);
            for (const recipient of notice.recipients)
                needSession(recipient.sessionId);
            for (const id of [...Object.keys(notice.deliveries), ...Object.keys(notice.responses)])
                needSession(id);
        }
        let last = Math.max(0, ...numbers);
        for (const session of this.sessions.values()) {
            last = Math.max(last, session.seenSeq);
            needEvent(session.leftDuring);
            needEvent(session.retirement?.eventId ?? null);
            if (session.retirement)
                needSession(session.retirement.bySessionId);
        }
        if (numbers.size < last && ![...this.corrupt, ...missing].some(name => name.startsWith('events/')))
            missing.add('events/<missing>');
        this.corrupt.push(...[...missing].filter(name => !this.corrupt.includes(name)));
    }
    load(kind, idPattern, valid, idOf, into) {
        for (const name of fs.readdirSync(path.join(this.folder, kind)).sort()) {
            if (name.endsWith('.tmp'))
                continue; // interrupted write, never part of the state
            const id = name.replace(/\.json$/, '');
            const known = name.endsWith('.json') && idPattern.test(id);
            const record = known ? readJson(path.join(this.folder, kind, name)) : null;
            if (valid(record) && idOf(record) === id && record.rootId === this.rootId && record.hubId === this.hub.hubId)
                into.set(id, record);
            else
                this.corrupt.push(`${kind}/${known ? name : '<unrecognized>'}`);
        }
    }
    get iso() {
        return new Date(this.now).toISOString();
    }
    /** A damaged record may be the session or the notice that should block. */
    requireIntact() {
        if (this.corrupt.length) {
            throw fail('state_corrupt', `unreadable record in this Git root (${this.corrupt.slice(0, 5).join(', ')}); check it by hand, nothing is repaired automatically`);
        }
    }
    save(kind, id, record) {
        const file = path.join(this.folder, kind, `${id}.json`);
        const temp = writeTemp(file, record);
        try {
            retryBusy(() => {
                if (!this.stillOwner())
                    throw new LostLock();
                fs.renameSync(temp, file);
            });
        }
        catch (err) {
            discard(temp);
            throw err;
        }
        // Suspended between the check and the rename, this process may have written over the next owner.
        for (let look = 0; !this.stillOwner(); look++) {
            if (look === 10)
                throw fail('write_uncertain', 'the lock was lost during this write, so its result is not guaranteed; read the notice again and do not run Git based on this call');
            Atomics.wait(pause, 0, 0, 15); // the lock file may only be busy
        }
    }
    saveSession(session) {
        this.save('sessions', session.sessionId, session);
        this.sessions.set(session.sessionId, session);
    }
    saveNotice(notice) {
        this.save('events', notice.eventId, notice);
        this.events.set(notice.eventId, notice);
    }
    isActive(session) {
        const renewed = Date.parse(session.renewedAt);
        return session.status === 'joined' && renewed - CLOCK_TOLERANCE_MS <= this.now && this.now < renewed + session.ttlSeconds * 1000;
    }
    /** More than one only if a suspended process wrote after losing the lock; begin refuses that. */
    openNotices() {
        return [...this.events.values()].filter(notice => notice.state === 'announced' || notice.state === 'started');
    }
    get lastSeq() {
        return Math.max(0, ...[...this.events.values()].map(notice => notice.seq));
    }
    /**
     * Release what is safe to release. Before begin nothing touched Git, so an absent author loses the
     * notice. After begin Git may be halfway: only the author, or a recorded write-off of it, closes it.
     */
    settle() {
        for (const notice of this.openNotices()) {
            const author = this.sessions.get(notice.authorSessionId);
            if (!author)
                continue;
            if (notice.state === 'announced' && !this.isActive(author))
                this.close(notice, 'author_expired');
            else if (notice.state === 'started' && author.status === 'retired')
                this.close(notice, 'author_retired');
        }
    }
    close(notice, cancelReason, after) {
        const closed = {
            ...notice,
            state: cancelReason ? 'cancelled' : 'concluded',
            closedAt: this.iso,
            cancelReason,
            branchAfter: after?.branch ?? null,
            headAfter: after?.head ?? null
        };
        this.saveNotice(closed);
        return closed;
    }
    renew(session) {
        const renewed = { ...session, renewedAt: this.iso, seenSeq: Math.max(session.seenSeq, this.lastSeq), leaseSeq: this.isActive(session) ? session.leaseSeq : session.leaseSeq + 1 };
        this.saveSession(renewed);
        return renewed;
    }
    /** Sessions that must answer: everyone in the root now, including who arrived after the opening. */
    required(notice) {
        return [...this.sessions.values()].filter(session => session.status === 'joined' && session.sessionId !== notice.authorSessionId);
    }
    answerState(notice, session) {
        if (session.status !== 'joined')
            return session.status;
        if (!this.isActive(session))
            return 'expired';
        const answer = Object.hasOwn(notice.responses, session.sessionId) ? notice.responses[session.sessionId] : undefined;
        if (answer)
            return answer.leaseSeq === session.leaseSeq ? answer.response : 'response_lapsed';
        return Object.hasOwn(notice.deliveries, session.sessionId) ? 'delivered' : 'pending';
    }
    /** What weakens a start of this notice: facts of its own and the ones no concluded notice has listed yet. */
    facts(notice) {
        const listed = [...this.events.values()].filter(other => other.state === 'concluded' && other.readiness !== null);
        const absorbed = new Set(listed.flatMap(other => [...other.readiness.retired, ...other.readiness.left].map(fact => fact.sessionId)));
        const sessions = [...this.sessions.values()].filter(session => !absorbed.has(session.sessionId));
        const retired = sessions.flatMap(({ sessionId, retirement }) => (retirement ? [{
                sessionId,
                bySessionId: retirement.bySessionId,
                evidenceRef: retirement.evidenceRef,
                eventId: retirement.eventId,
                lastResponse: this.lastResponse(sessionId),
                interruptedOperation: this.events.get(retirement.eventId)?.authorSessionId === sessionId
            }] : []));
        const left = sessions.filter(session => session.status === 'left').map((session) => {
            const lastResponse = this.lastResponse(session.sessionId);
            const during = session.leftDuring === null ? undefined : this.events.get(session.leftDuring);
            const settled = during ? during.responses[session.sessionId]?.response === 'ready' : lastResponse !== 'busy';
            return { sessionId: session.sessionId, lastResponse, settled, here: session.leftDuring === notice.eventId };
        }).filter(fact => fact.here || !fact.settled).map(({ here: _here, ...fact }) => fact);
        // The same label may be declared again after being absorbed, so here the order counts.
        const same = (a) => (b) => a.label === b.label && a.role === b.role;
        const unsupported = [];
        for (const other of [notice, ...this.events.values()]) {
            for (const item of other.unsupported) {
                const done = listed.some(closed => closed.seq >= other.seq && closed.readiness.unsupported.some(same(item)));
                if (!unsupported.some(same(item)) && (other === notice || !done))
                    unsupported.push(item);
            }
        }
        return { left, retired, unsupported };
    }
    blockers(notice, manualEvidenceRef) {
        const codes = {
            expired: 'recipient_expired', pending: 'no_response', delivered: 'no_response', received: 'received_only', busy: 'busy', response_lapsed: 'response_lapsed'
        };
        const required = this.required(notice);
        const found = required
            .map(session => ({ state: this.answerState(notice, session), sessionId: session.sessionId }))
            .filter(({ state }) => state !== 'ready')
            .map(({ state, sessionId }) => ({ code: codes[state], sessionId }));
        if (manualEvidenceRef === null) {
            found.push(...this.facts(notice).unsupported.map(item => ({ code: 'unsupported_session', label: item.label })));
            if (required.length === 0)
                found.push({ code: 'no_connected_recipient' });
        }
        return found;
    }
    lastResponse(sessionId) {
        let last = null;
        for (const notice of this.events.values()) {
            if (Object.hasOwn(notice.responses, sessionId) && (!last || notice.seq > last.seq))
                last = notice;
        }
        return last?.responses[sessionId].response ?? null;
    }
    view(notice) {
        const frozen = new Map(notice.recipients.map(recipient => [recipient.sessionId, recipient]));
        const ids = new Set([
            ...frozen.keys(), ...Object.keys(notice.deliveries), ...Object.keys(notice.responses),
            ...(notice.state === 'announced' ? this.required(notice).map(session => session.sessionId) : [])
        ]);
        const recipients = [...ids].map(sessionId => {
            const session = this.sessions.get(sessionId);
            const known = frozen.get(sessionId) ?? session;
            return {
                sessionId,
                state: session ? this.answerState(notice, session) : 'unreadable',
                late: !frozen.has(sessionId),
                expiredAtOpen: frozen.get(sessionId)?.expiredAtOpen ?? false,
                previousResponse: frozen.get(sessionId)?.previousResponse ?? null,
                deliveredAt: notice.deliveries[sessionId] ?? null,
                lastResponse: notice.responses[sessionId] ? { response: notice.responses[sessionId].response, at: notice.responses[sessionId].at } : null,
                worktreeId: known?.worktreeId ?? null,
                declared: known ? { project: known.project, agentLabel: known.agentLabel, role: known.role } : null
            };
        });
        // Before begin the facts are the current ones; afterwards, the ones begin recorded.
        const facts = notice.readiness ?? (notice.state === 'announced' ? this.facts(notice) : { left: [], retired: [], unsupported: notice.unsupported });
        return {
            eventId: notice.eventId,
            state: notice.state,
            operation: notice.operation,
            verified: {
                authorSessionId: notice.authorSessionId, rootId: notice.rootId, worktreeId: notice.worktreeId, branch: notice.branch, baseHead: notice.baseHead
            },
            declared: { project: notice.project, agentLabel: notice.authorLabel, role: notice.authorRole, reqId: notice.reqId, batchId: notice.batchId },
            openedAt: notice.openedAt,
            startedAt: notice.startedAt,
            closedAt: notice.closedAt,
            recipients,
            unsupported: facts.unsupported.map(item => ({ ...item, state: 'unsupported' })),
            left: facts.left,
            retired: facts.retired,
            ...(notice.state === 'announced' ? { blockers: this.blockers(notice, null), headCheck: 'only_at_begin' } : {}),
            readiness: notice.readiness,
            cancelReason: notice.cancelReason,
            branchAfter: notice.branchAfter,
            headAfter: notice.headAfter
        };
    }
    /** Views for a caller; an announced notice returned to a recipient counts as delivered, not as read. */
    deliver(notices, sessionId) {
        return notices.map(notice => {
            let current = notice;
            if (notice.state === 'announced' && notice.authorSessionId !== sessionId && !Object.hasOwn(notice.deliveries, sessionId)) {
                current = { ...notice, deliveries: { ...notice.deliveries, [sessionId]: this.iso } };
                this.saveNotice(current);
            }
            return this.view(current);
        });
    }
}
function createGitNotices(config) {
    const clock = config.now ?? Date.now;
    const rootsDir = path.join(config.dir, 'roots');
    function openHub() {
        requireFolder(config.dir, true);
        const file = path.join(config.dir, 'hub.json');
        if (!fs.existsSync(file)) {
            // A new salt would give known roots another identity and hide the sessions already there.
            // hub.json is looked up again: another process may have created both in the meantime.
            if (fs.existsSync(rootsDir) && !fs.existsSync(file))
                throw fail('state_corrupt', 'hub.json is missing while there are registered roots');
            const temp = writeTemp(file, { schema: HUB_SCHEMA, hubId: `hub_${randomId()}`, salt: crypto.randomBytes(32).toString('hex'), platform: process.platform });
            try {
                fs.linkSync(temp, file);
            }
            catch (err) {
                if (err.code !== 'EEXIST')
                    throw err;
            }
            finally {
                discard(temp);
            }
        }
        const hub = readJson(file);
        if (!isHub(hub))
            throw fail('state_corrupt', 'hub.json is unreadable; check it by hand, nothing is repaired automatically');
        // The same folder has another path in WSL or in a container, so its sessions would look like strangers.
        if (hub.platform !== process.platform)
            throw fail('platform_mismatch', 'this notice folder belongs to a Hub of another operating system');
        requireFolder(rootsDir, true);
        return hub;
    }
    const identify = (hub, prefix, value) => `${prefix}_${crypto.createHmac('sha256', Buffer.from(hub.salt, 'hex')).update(`${prefix}:${value}`).digest('hex').slice(0, 32)}`;
    function observe(hub, worktreePath) {
        const { commonDir, worktreeGitDir, branch, head } = (0, gitRoot_js_1.observeWorktree)(worktreePath);
        if (branch !== null && SECRET.test(branch)) {
            throw fail('unsupported_branch_name', 'the current branch name looks like a credential');
        }
        return { rootId: identify(hub, 'root', commonDir), worktreeId: identify(hub, 'wt', worktreeGitDir), branch, head };
    }
    async function inRoot(hub, rootId, action) {
        const folder = path.join(rootsDir, rootId);
        for (const part of [folder, path.join(folder, 'sessions'), path.join(folder, 'events')])
            requireFolder(part, true);
        const guard = () => {
            for (const part of [config.dir, rootsDir, folder, path.join(folder, 'sessions'), path.join(folder, 'events')])
                requireFolder(part, false);
        };
        try {
            const { value } = await (0, sessionLock_js_1.withSessionLock)(path.join(folder, 'state.lock'), guard, stillOwner => {
                try {
                    const state = new RootState(folder, rootId, hub, clock(), stillOwner);
                    state.settle();
                    return { result: action(state) };
                }
                catch (err) {
                    if (err instanceof LostLock)
                        return null;
                    throw err;
                }
            });
            return value.result;
        }
        catch (err) {
            // Plain errors of sessionLock name its other user, memory/sessions/.
            if (err instanceof GitNoticeError || err.syscall || err.name !== 'Error')
                throw err;
            throw /locked|lost repeatedly/.test(err.message)
                ? fail('store_busy', 'another operation holds this Git root; nothing was recorded, try again')
                : fail('store_unavailable', 'the lock of this Git root is not usable; check the notice folder');
        }
    }
    const rootOf = (sessionId) => fs.readdirSync(rootsDir)
        .find(name => ROOT_ID.test(name) && fs.existsSync(path.join(rootsDir, name, 'sessions', `${sessionId}.json`)));
    /** The credential proves which session calls; unknown session and wrong token look the same. */
    async function asSession(hub, args, action) {
        const refused = () => fail('invalid_credential', 'session_id and session_token do not match a session of this Hub');
        const rootId = rootOf(args.session_id);
        if (!rootId)
            throw refused();
        return inRoot(hub, rootId, state => {
            const session = state.sessions.get(args.session_id);
            if (!session)
                throw fail('state_corrupt', 'the record of this session is unreadable; join again after checking it by hand');
            if (!crypto.timingSafeEqual(Buffer.from(session.tokenHash), Buffer.from(hashToken(args.session_token))))
                throw refused();
            if (session.status !== 'joined')
                throw fail('session_ended', 'this session left or was written off; join again');
            return action(state, state.renew(session));
        });
    }
    function requireTree(state, worktreeId, seen) {
        if (seen.rootId !== state.rootId)
            throw fail('root_mismatch', 'worktree_path belongs to another Git root');
        if (seen.worktreeId !== worktreeId)
            throw fail('worktree_mismatch', 'worktree_path is another worktree of this root');
    }
    function findNotice(state, eventId) {
        const notice = state.events.get(eventId);
        if (!notice)
            state.requireIntact();
        if (!notice)
            throw fail('event_not_found', 'there is no such notice in the Git root of this session');
        return notice;
    }
    const handlers = {
        async git_notice_join(hub, args) {
            const seen = observe(hub, args.worktree_path);
            // Drawn outside the lock: a call that queues again keeps one identity.
            const sessionId = `ses_${randomId()}`;
            const token = `gnt_${crypto.randomBytes(32).toString('hex')}`;
            return inRoot(hub, seen.rootId, state => {
                state.requireIntact();
                const session = {
                    schema: SESSION_SCHEMA, hubId: hub.hubId, sessionId, tokenHash: hashToken(token), rootId: seen.rootId, worktreeId: seen.worktreeId,
                    project: args.project, agentLabel: args.agent_label, role: args.role, ttlSeconds: args.ttl_seconds ?? DEFAULT_TTL,
                    joinedAt: state.iso, renewedAt: state.iso, leaseSeq: 1, seenSeq: state.lastSeq,
                    status: 'joined', endedAt: null, leftDuring: null, retirement: null
                };
                state.saveSession(session);
                return {
                    sessionId, sessionToken: token, rootId: seen.rootId, worktreeId: seen.worktreeId, branch: seen.branch, head: seen.head,
                    presenceExpiresAt: new Date(state.now + session.ttlSeconds * 1000).toISOString(),
                    notices: state.deliver(state.openNotices(), sessionId)
                };
            });
        },
        async git_notice_list(hub, args) {
            return asSession(hub, args, (state, session) => {
                const notices = args.event_id ? [findNotice(state, args.event_id)]
                    : [...state.events.values()].sort((a, b) => b.seq - a.seq).slice(0, args.limit ?? 10);
                if (!args.event_id)
                    notices.unshift(...state.openNotices().filter(open => !notices.includes(open)));
                return {
                    rootId: state.rootId,
                    sessionId: session.sessionId,
                    presenceExpiresAt: new Date(state.now + session.ttlSeconds * 1000).toISOString(),
                    notices: state.deliver(notices, session.sessionId),
                    corrupt: state.corrupt
                };
            });
        },
        async git_notice_open(hub, args) {
            const seen = observe(hub, args.worktree_path);
            const unsupported = (args.unsupported_sessions ?? []).map((item) => ({ label: item.label, role: item.role }));
            return asSession(hub, args, (state, session) => {
                requireTree(state, session.worktreeId, seen);
                state.requireIntact();
                const eventId = `evt_${hash(`${session.sessionId}:${args.request_id}`).slice(0, 32)}`;
                const existing = state.events.get(eventId);
                if (existing) {
                    if (existing.operation !== args.operation || existing.reqId !== args.req_id || existing.batchId !== args.batch_id
                        || JSON.stringify(existing.unsupported) !== JSON.stringify(unsupported)) {
                        throw fail('request_conflict', 'this request_id already opened a notice with different content');
                    }
                    return { idempotent: true, notice: state.view(existing) };
                }
                const [open] = state.openNotices();
                if (open) {
                    throw fail('operation_conflict', `${open.eventId} (${open.operation}, ${open.state}) is open in this Git root; wait until it closes`);
                }
                const notice = {
                    schema: EVENT_SCHEMA, hubId: hub.hubId, eventId, seq: state.lastSeq + 1, rootId: state.rootId, worktreeId: seen.worktreeId, branch: seen.branch, baseHead: seen.head,
                    project: session.project, operation: args.operation, reqId: args.req_id, batchId: args.batch_id,
                    authorSessionId: session.sessionId, authorLabel: session.agentLabel, authorRole: session.role,
                    recipients: [...state.sessions.values()].filter(other => other.status === 'joined' && other.sessionId !== session.sessionId).map(other => ({
                        sessionId: other.sessionId, worktreeId: other.worktreeId, project: other.project, agentLabel: other.agentLabel, role: other.role,
                        expiredAtOpen: !state.isActive(other), previousResponse: state.lastResponse(other.sessionId)
                    })),
                    unsupported, deliveries: {}, responses: {}, state: 'announced', openedAt: state.iso, startedAt: null, closedAt: null,
                    readiness: null, branchAfter: null, headAfter: null, cancelReason: null
                };
                state.saveNotice(notice);
                return { idempotent: false, notice: state.view(notice) };
            });
        },
        async git_notice_respond(hub, args) {
            return asSession(hub, args, (state, session) => {
                const notice = findNotice(state, args.event_id);
                if (notice.authorSessionId === session.sessionId)
                    throw fail('author_cannot_respond', 'the author does not answer its own notice');
                if (notice.state === 'started')
                    throw fail('operation_started', 'the operation already began; answers no longer change it');
                if (notice.state !== 'announced')
                    throw fail('operation_closed', 'this notice is closed');
                if (notice.baseHead !== args.base_head)
                    throw fail('base_head_mismatch', 'base_head is not the one of this notice; read it again');
                const previous = Object.hasOwn(notice.responses, session.sessionId) ? notice.responses[session.sessionId] : null;
                if (previous?.response === args.response && previous?.leaseSeq === session.leaseSeq)
                    return { idempotent: true, notice: state.view(notice) };
                const answered = {
                    ...notice,
                    deliveries: { ...notice.deliveries, [session.sessionId]: notice.deliveries[session.sessionId] ?? state.iso },
                    responses: { ...notice.responses, [session.sessionId]: { response: args.response, at: state.iso, leaseSeq: session.leaseSeq } }
                };
                state.saveNotice(answered);
                return { idempotent: false, notice: state.view(answered) };
            });
        },
        async git_notice_advance(hub, args) {
            if (args.manual_evidence_ref !== undefined && args.step !== 'begin')
                throw fail('invalid_arguments', 'manual_evidence_ref is only accepted at begin');
            if (args.worktree_path === undefined && args.step !== 'cancel')
                throw fail('invalid_arguments', `worktree_path is required to ${args.step}`);
            let startedAt = null;
            const advance = () => asSession(hub, args, (state, session) => {
                const notice = findNotice(state, args.event_id);
                if (notice.authorSessionId !== session.sessionId)
                    throw fail('not_author', 'only the session that opened the notice can advance it');
                const done = args.step === 'conclude' ? notice.state === 'concluded' : args.step === 'cancel' && notice.cancelReason === 'author';
                if (done)
                    return { idempotent: true, notice: state.view(notice) };
                if (notice.state === 'concluded' || notice.state === 'cancelled')
                    throw fail('operation_closed', `this notice is closed (${notice.cancelReason ?? 'concluded'})`);
                if (args.step === 'conclude' && notice.state !== 'started')
                    throw fail('operation_not_started', 'begin was not recorded for this notice');
                if (args.worktree_path === undefined && notice.state === 'started')
                    throw fail('invalid_arguments', 'worktree_path is required to cancel after begin');
                // Read under the lock: this is the last look at the base before the start is recorded.
                const seen = args.worktree_path === undefined ? undefined : observe(hub, args.worktree_path);
                if (seen)
                    requireTree(state, notice.worktreeId, seen);
                if (args.step === 'cancel')
                    return { idempotent: false, notice: state.view(state.close(notice, 'author', seen)) };
                if (!seen)
                    throw fail('invalid_arguments', 'worktree_path is required');
                const sameBranch = seen.branch === notice.branch;
                const sameHead = seen.head === notice.baseHead;
                if (args.step === 'conclude') {
                    if (!sameBranch && notice.operation !== 'switch')
                        throw fail('branch_changed', 'the worktree is not on the branch of the notice; finish the operation or cancel');
                    if (sameHead && sameBranch && notice.operation !== 'push')
                        throw fail('head_unchanged', 'HEAD is still the base; finish the operation or cancel');
                    return { idempotent: false, notice: state.view(state.close(notice, null, seen)) };
                }
                if (notice.state === 'started') {
                    if (!sameBranch || !sameHead) {
                        throw fail('base_changed_after_begin', 'the operation already began and branch or HEAD moved since; this is not a new start. Conclude or cancel');
                    }
                    return { idempotent: true, started: true, newStart: false, readiness: notice.readiness, notice: state.view(notice) };
                }
                state.requireIntact();
                if (state.openNotices().length > 1)
                    throw fail('operation_conflict', 'there is more than one open notice in this Git root; cancel the others first');
                if (!sameBranch || !sameHead) {
                    const closed = state.close(notice, 'base_changed', seen);
                    return { started: false, blockers: [{ code: 'base_changed' }], notice: state.view(closed) };
                }
                const manualEvidenceRef = args.manual_evidence_ref ?? null;
                const blockers = state.blockers(notice, manualEvidenceRef);
                if (blockers.length)
                    return { started: false, blockers, notice: state.view(notice) };
                const confirmed = state.required(notice).map(other => other.sessionId);
                const facts = state.facts(notice);
                const readiness = {
                    // Any part that rests on a declaration, not on an answer of the session, makes the whole manual.
                    basis: confirmed.length && !facts.retired.length && !facts.unsupported.length && facts.left.every(fact => fact.settled) ? 'confirmed' : 'manual',
                    confirmed,
                    ...facts,
                    manualEvidenceRef
                };
                const started = { ...notice, state: 'started', startedAt: state.iso, readiness };
                startedAt = started.startedAt;
                state.saveNotice(started);
                startedAt = null;
                return { idempotent: false, started: true, newStart: true, readiness, notice: state.view(started) };
            });
            try {
                return await advance();
            }
            catch (err) {
                // This start may have covered an answer that arrived meanwhile. Nobody was told to go on: take it back.
                if (startedAt === null || !(err instanceof GitNoticeError) || err.code !== 'write_uncertain')
                    throw err;
                await inRoot(hub, rootOf(args.session_id), state => {
                    const notice = state.events.get(args.event_id);
                    if (notice?.state === 'started' && notice.startedAt === startedAt)
                        state.close(notice, 'lock_lost');
                });
                throw err;
            }
        },
        async git_notice_leave(hub, args) {
            const given = [args.target_session_id, args.event_id, args.evidence_ref].filter(value => value !== undefined).length;
            if (given !== 0 && given !== 3)
                throw fail('invalid_arguments', 'target_session_id, event_id and evidence_ref go together');
            return asSession(hub, args, (state, session) => {
                // An unreadable notice could be the one this session began, or the one the target is blocking.
                state.requireIntact();
                const open = state.openNotices();
                if (!given) {
                    if (open.some(notice => notice.authorSessionId === session.sessionId))
                        throw fail('operation_open', 'conclude or cancel your notice before leaving');
                    const leftDuring = open.find(notice => notice.state === 'announced')?.eventId ?? null;
                    state.saveSession({ ...session, status: 'left', endedAt: state.iso, leftDuring });
                    return { sessionId: session.sessionId, status: 'left' };
                }
                const notice = findNotice(state, args.event_id);
                if (!open.includes(notice))
                    throw fail('operation_closed', 'a session is written off for an open notice');
                const target = state.sessions.get(args.target_session_id);
                if (!target || target.status !== 'joined')
                    throw fail('target_not_found', 'there is no such pending session in this Git root');
                if (state.isActive(target))
                    throw fail('target_active', 'an active session answers for itself');
                if (notice.state === 'started' && target.sessionId !== notice.authorSessionId)
                    throw fail('operation_started', 'the operation already began; only its author can be written off');
                if (Object.hasOwn(notice.responses, target.sessionId) && notice.responses[target.sessionId].response === 'busy') {
                    throw fail('target_busy', 'its answer to this notice is busy; cancel and open another notice');
                }
                const retirement = { bySessionId: session.sessionId, evidenceRef: args.evidence_ref, eventId: notice.eventId, at: state.iso };
                state.saveSession({ ...target, status: 'retired', endedAt: state.iso, retirement });
                state.settle();
                return { sessionId: target.sessionId, status: 'retired', declaredBy: session.sessionId, evidenceRef: args.evidence_ref, notice: state.view(findNotice(state, notice.eventId)) };
            });
        }
    };
    return {
        tools: Object.entries(TOOLS).map(([name, { description, fields }]) => ({
            name,
            description,
            inputSchema: {
                type: 'object',
                properties: Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.schema])),
                required: Object.entries(fields).filter(([, field]) => field.required).map(([key]) => key),
                additionalProperties: false
            }
        })),
        async call(tool, args) {
            const input = readArguments(tool, args);
            try {
                const hub = openHub();
                const result = await handlers[tool](hub, input);
                return { hubId: hub.hubId, ...result, coverage: 'joined_sessions_only', authorizesGit: false, approvesTask: false };
            }
            catch (err) {
                if (err instanceof GitNoticeError)
                    throw err;
                if (err instanceof gitRoot_js_1.GitObservationError)
                    throw fail(err.code, err.message);
                // System errors carry absolute paths of this machine.
                throw fail('store_unavailable', `the notice folder could not be used (${/^[A-Z0-9_]{2,40}$/.test(err?.code) ? err.code : 'unexpected error'})`);
            }
        }
    };
}
