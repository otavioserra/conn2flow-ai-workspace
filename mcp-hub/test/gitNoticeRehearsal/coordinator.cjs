// Consumer that coordinates one Git operation (REQ-132): announce, begin, operate, close.
// Usage: node coordinator.cjs <state file>. The state file keeps the credential and the notice, so that a
// restarted coordinator goes on with the same notice. It is private to the rehearsal.
const crypto = require('node:crypto');
const { connect, git, base, serveTurns, readState, writeState } = require('./support.cjs');

async function main() {
  const [stateFile] = process.argv.slice(2);
  const hub = await connect();
  let state = readState(stateFile);
  // Permission to run Git once. Kept only in memory: after a restart nobody knows if the operation was done.
  let clearance = null;

  const save = change => { state = { ...state, ...change }; writeState(stateFile, state); };
  const forget = () => save({ requestId: null, notice: null });
  const advance = (step, extra = {}) => hub.call('git_notice_advance', { ...state.who, event_id: state.notice.eventId, step, worktree_path: state.tree, ...extra });
  const facts = readiness => ({ left: readiness.left, retired: readiness.retired, unsupported: readiness.unsupported });
  const notNotified = notice => [
    ...notice.recipients.filter(item => item.deliveredAt === null).map(item => item.declared.agentLabel),
    ...notice.unsupported.map(item => item.label)
  ].sort();

  async function cancel() {
    const { notice } = await advance('cancel');
    clearance = null;
    forget();
    return { eventId: notice.eventId, cancelReason: notice.cancelReason, headBefore: notice.verified.baseHead, headAfter: notice.headAfter };
  }

  serveTurns(hub, {
    async join({ tree, project, label, role = 'architect' }) {
      const joined = await hub.call('git_notice_join', { worktree_path: tree, project, agent_label: label, role });
      save({ tree, who: { session_id: joined.sessionId, session_token: joined.sessionToken } });
      return { outcome: 'joined', sessionId: joined.sessionId, rootId: joined.rootId };
    },

    async announce({ reqId, batchId, unsupported = [] }) {
      // Written before the call: repeating it after a failure asks for the same notice.
      if (!state.requestId) save({ requestId: crypto.randomBytes(16).toString('hex') });
      try {
        const { idempotent, notice } = await hub.call('git_notice_open', {
          ...state.who, worktree_path: state.tree, request_id: state.requestId, operation: 'commit', req_id: reqId, batch_id: batchId, unsupported_sessions: unsupported
        });
        save({ notice: { eventId: notice.eventId, baseHead: notice.verified.baseHead, branch: notice.verified.branch } });
        return { outcome: 'announced', idempotent, eventId: notice.eventId, baseHead: notice.verified.baseHead, notNotified: notNotified(notice) };
      } catch (err) {
        if (err.code !== 'operation_conflict') throw err;
        forget();
        return { outcome: 'conflict', message: err.message };
      }
    },

    /** Another author came first: this one promises to wait. */
    async yieldTo({ eventId }) {
      const { notices: [notice] } = await hub.call('git_notice_list', { ...state.who, event_id: eventId });
      await hub.call('git_notice_respond', { ...state.who, event_id: eventId, response: 'ready', base_head: notice.verified.baseHead });
      return { outcome: 'yielded' };
    },

    /** manualRef: record of who confirmed outside the Hub. Without it, a manual basis is not enough. */
    async begin({ manualRef } = {}) {
      clearance = null;
      const answer = await advance('begin', manualRef ? { manual_evidence_ref: manualRef } : {});
      if (!answer.started) {
        const blockers = answer.blockers.map(item => item.code).sort();
        if (!blockers.includes('base_changed')) return { outcome: 'blocked', blockers, notNotified: notNotified(answer.notice) };
        forget(); // the Hub closed it: announce again, on the new base, and collect every answer again
        return { outcome: 'announce_again', blockers };
      }
      if (answer.newStart !== true) return { outcome: 'already_started' };
      const { basis } = answer.readiness;
      if (basis !== 'confirmed' && !manualRef) return { outcome: 'held', basis, ...facts(answer.readiness), ...await cancel() };
      clearance = state.notice;
      return { outcome: 'cleared', basis, ...facts(answer.readiness), notNotified: notNotified(answer.notice) };
    },

    /** The commit belongs to this program, with its own Git and an explicit path. */
    async operate({ file, message }) {
      if (!clearance) return { outcome: 'no_clearance' };
      const { baseHead, branch } = clearance;
      clearance = null;
      const now = base(state.tree);
      if (now.head !== baseHead || now.branch !== branch) return { outcome: 'announce_again', headNow: now.head, ...await cancel() };
      git(state.tree, 'add', '--', file);
      git(state.tree, 'commit', '-q', '-m', message, '--', file);
      return { outcome: 'operated', head: base(state.tree).head };
    },

    async close() {
      const { notice } = await advance('conclude');
      forget();
      return { outcome: notice.state, eventId: notice.eventId, headBefore: notice.verified.baseHead, headAfter: notice.headAfter };
    },

    cancel: async () => ({ outcome: 'cancelled', ...await cancel() }),

    /** Write-off of an expired session: an act of this coordinator, with a reference. */
    async writeOff({ sessionId, eventId, evidenceRef }) {
      const done = await hub.call('git_notice_leave', { ...state.who, target_session_id: sessionId, event_id: eventId ?? state.notice.eventId, evidence_ref: evidenceRef });
      return { outcome: done.status, declaredBy: done.declaredBy, cancelReason: done.notice.cancelReason };
    },

    async status({ eventId }) {
      const { notices: [notice] } = await hub.call('git_notice_list', { ...state.who, event_id: eventId });
      return { outcome: notice.state, recipients: notice.recipients.map(({ sessionId, state: answer, deliveredAt }) => ({ sessionId, state: answer, deliveredAt })), unsupported: notice.unsupported };
    },

    async leave() {
      return { outcome: (await hub.call('git_notice_leave', state.who)).status };
    }
  });
}

main();
