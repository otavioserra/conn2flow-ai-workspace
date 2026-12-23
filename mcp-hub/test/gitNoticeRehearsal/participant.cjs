// Consumer that consults and answers (REQ-132). It stands for a session with work of its own in the root.
// Usage: node participant.cjs <own file>. Turns: join, check, work, leave, probe.
const fs = require('node:fs');
const path = require('node:path');
const { connect, git, base, serveTurns } = require('./support.cjs');

async function main() {
  const [ownFile] = process.argv.slice(2);
  const hub = await connect();
  let me = null;
  const watched = new Set(); // notices seen open, whose end still has to be read

  const unfinished = () => git(me.tree, 'status', '--porcelain', '--', ownFile) !== '';
  const list = () => hub.call('git_notice_list', me.who);
  const respond = (notice, response) => hub.call('git_notice_respond', { ...me.who, event_id: notice.eventId, response, base_head: notice.verified.baseHead });
  const seen = notice => ({
    eventId: notice.eventId,
    state: notice.state,
    // What the Hub checked and what the author only says stay apart.
    verified: notice.verified,
    declared: notice.declared,
    operation: notice.operation
  });

  /** The answer comes from the state of the tree, never from the fact that someone asked. */
  function decide(notice) {
    if (unfinished()) return { response: 'busy', reason: 'unfinished_work' };
    if (notice.verified.worktreeId === me.worktreeId && base(me.tree).head !== notice.verified.baseHead) return { response: 'received', reason: 'stale_base' };
    return { response: 'ready', reason: 'nothing_pending' };
  }

  serveTurns(hub, {
    async join({ tree, project, label, role = 'executor' }) {
      if (!hub.supported) return { outcome: 'unsupported' };
      const joined = await hub.call('git_notice_join', { worktree_path: tree, project, agent_label: label, role });
      me = { tree, worktreeId: joined.worktreeId, who: { session_id: joined.sessionId, session_token: joined.sessionToken } };
      return { outcome: 'joined', sessionId: joined.sessionId, rootId: joined.rootId, open: joined.notices.map(seen) };
    },

    /** answer: false is a session that reads and never answers. */
    async check({ answer = true } = {}) {
      const { notices } = await list();
      const report = [];
      for (const notice of notices) {
        const line = seen(notice);
        if (notice.state === 'announced') {
          watched.add(notice.eventId);
          if (answer) {
            Object.assign(line, decide(notice));
            await respond(notice, line.response);
          }
        } else if (notice.state === 'started') {
          watched.add(notice.eventId);
          line.handsOff = true;
        } else if (watched.delete(notice.eventId)) {
          // The end of the operation makes this session read its base again before going on.
          Object.assign(line, { cancelReason: notice.cancelReason, headBefore: notice.verified.baseHead, headAfter: notice.headAfter, headNow: base(me.tree).head });
        } else continue;
        report.push(line);
      }
      return { outcome: 'checked', notices: report };
    },

    /** Write its own file: never during an operation, and taking back a previous ready before it. */
    async work({ content }) {
      const { notices } = await list();
      if (notices.some(notice => notice.state === 'started')) return { outcome: 'waiting' };
      for (const notice of notices.filter(item => item.state === 'announced')) await respond(notice, 'busy');
      fs.writeFileSync(path.join(me.tree, ownFile), content);
      return { outcome: 'working' };
    },

    async leave() {
      return { outcome: (await hub.call('git_notice_leave', me.who)).status };
    },

    /** What this Hub offers besides being consulted. */
    async probe() {
      const subscribed = await hub.request('resources/subscribe', { uri: 'c2f://git-notices' });
      return { outcome: 'probed', capabilities: hub.capabilities, subscribeError: subscribed.error?.code ?? null, pushed: hub.pushed.length };
    }
  });
}

main();
