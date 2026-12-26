import { spawn } from 'node:child_process';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { resolveMddCommand } from './skillFeedback.js';

/**
 * Read-only MDD Kanban query (REQ-110 / BATCH-112, front G).
 *
 * The Hub never reads memory files itself: it asks a replaceable transport for the
 * `mdd-board/v1` projection (REQ-109 / BATCH-111) and only filters, pages, trims and
 * redacts it. Projects are resolved exclusively from the server-side authorization map;
 * the caller names a project key and an organization, never a directory, executable or
 * shell argument. Nothing here writes to disk, takes a lock or touches the task queue.
 *
 * The tool is registered only when an McpServer is constructed with `boardQuery`
 * (test servers). The stdio entry point does not enable it.
 */

export const BOARD_QUERY_SCHEMA = 'mdd-board-query/v1';
export const BOARD_SOURCE_SCHEMA = 'mdd-board/v1';
export const BOARD_COLUMNS = ['DISCOVERY', 'READY', 'APPROVED', 'IN_PROGRESS', 'REVIEW_HOMOLOGATION', 'DONE'] as const;
export const BOARD_COLUMN_FILTERS = [...BOARD_COLUMNS, 'PENDING'] as const;
export const BOARD_KINDS = ['backlog', 'request', 'batch'] as const;
export const BOARD_CARD_FIELDS = [
  'card_id', 'project_id', 'kind', 'id', 'title', 'summary', 'column', 'raw_status', 'status_key',
  'reason', 'alerts', 'source', 'links', 'attempts', 'homologation_evidence', 'timeline', 'external_refs'
] as const;
export const DEFAULT_CARD_FIELDS = ['card_id', 'project_id', 'kind', 'id', 'title', 'column', 'raw_status', 'alerts'] as const;

const KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const ARG_KEYS = new Set([
  'schema_version', 'organization', 'projects', 'columns', 'kinds', 'fields', 'limit', 'cursor', 'include_archive'
]);
const MAX_PROJECTS_PER_QUERY = 20;
const MAX_CURSOR_LENGTH = 512;
/** Read warnings repeat on every page: at most this many, and at most a quarter of the byte limit. */
const MAX_WARNINGS_PER_RESPONSE = 100;
const WARNINGS_BUDGET_SHARE = 0.25;

export type BoardQueryErrorCode =
  | 'invalid_arguments'
  | 'incompatible_query_version'
  | 'project_not_authorized'
  | 'invalid_cursor'
  | 'stale_cursor'
  | 'timeout'
  | 'transport_failed'
  | 'incompatible_board_version'
  | 'invalid_board_output'
  | 'response_too_large';

export class BoardQueryError extends Error {
  constructor(public readonly code: BoardQueryErrorCode, message: string) {
    super(`[${code}] ${message}`);
    this.name = 'BoardQueryError';
  }
}

export interface BoardProjectGrant {
  /** Absolute project root (the folder that contains memory/). Never exposed to callers. */
  root: string;
  /** Organization that owns the project; a query only sees projects of the organization it names. */
  organization: string;
}

export interface BoardTransportRequest {
  roots: string[];
  includeArchive: boolean;
  timeoutMs: number;
  signal: AbortSignal;
}

/** Produces the raw `mdd-board/v1` document for the given roots (replaceable: CLI, HTTP, fixture). */
export type BoardTransport = (request: BoardTransportRequest) => Promise<unknown>;

export interface BoardQueryConfig {
  projects: Record<string, BoardProjectGrant>;
  transport?: BoardTransport;
  timeoutMs?: number;
  defaultPageSize?: number;
  maxPageSize?: number;
  maxResponseBytes?: number;
}

export interface QueryBoardArgs {
  schema_version?: string;
  organization: string;
  projects: string[];
  columns?: string[];
  kinds?: string[];
  fields?: string[];
  limit?: number;
  cursor?: string;
  include_archive?: boolean;
}

interface ResolvedConfig {
  projects: Map<string, BoardProjectGrant>;
  transport: BoardTransport;
  timeoutMs: number;
  defaultPageSize: number;
  maxPageSize: number;
  maxResponseBytes: number;
}

interface CursorState {
  v: 1;
  q: string;
  s: string;
  o: number;
}

function bounded(value: number | undefined, fallback: number, min: number, max: number, name: string): number {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`boardQuery.${name} must be an integer between ${min} and ${max}`);
  }
  return value;
}

function sha256(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex');
}

/** JSON with sorted object keys, so the snapshot does not depend on key order. */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.keys(value as Record<string, unknown>).sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson((value as Record<string, unknown>)[key])}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

function stringList(value: unknown, name: string, allowed: readonly string[] | null, max: number): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length === 0 || value.length > max) {
    throw new BoardQueryError('invalid_arguments', `${name} must be a non-empty array with at most ${max} items`);
  }
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || (allowed && !allowed.includes(item)) || (!allowed && !KEY_PATTERN.test(item))) {
      throw new BoardQueryError('invalid_arguments', `${name} contains an invalid item`);
    }
    if (!out.includes(item)) out.push(item);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Privacy: the projection is already redacted by the client; this is a second
// layer so a regression upstream never leaks server paths through the Hub.
// ---------------------------------------------------------------------------

const GENERIC_PATH_PATTERNS = [
  /(?<![A-Za-z0-9])[A-Za-z]:[\\/][^\s"'`<>|)\]]*/g,
  /\\\\[^\s\\"'`]+\\[^\s"'`<>|)\]]*/g,
  /(?<![\w.:/])\/(?:home|Users|root|mnt|var|opt|tmp|etc|srv|workspace|wsl\.localhost)\/[^\s"'`<>|)\]]*/g
];

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildRedactor(roots: string[]): (value: unknown) => { value: unknown; count: number } {
  const rootPatterns = roots.flatMap((root) => {
    const variants = new Set([root, root.replace(/\\/g, '/'), root.replace(/\//g, '\\')]);
    return [...variants].map((variant) => new RegExp(escapeRegExp(variant), 'gi'));
  });
  const patterns = [...rootPatterns, ...GENERIC_PATH_PATTERNS];
  return (input: unknown) => {
    let count = 0;
    const walk = (node: unknown): unknown => {
      if (typeof node === 'string') {
        let text = node;
        for (const pattern of patterns) {
          text = text.replace(pattern, () => { count += 1; return '[path]'; });
        }
        return text;
      }
      if (Array.isArray(node)) return node.map(walk);
      if (node && typeof node === 'object') {
        const out: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(node)) out[key] = walk(value);
        return out;
      }
      return node;
    };
    const value = walk(input);
    return { value, count };
  };
}

// ---------------------------------------------------------------------------
// Default transport: the `mdd board` CLI with an explicit argv (never a shell).
// ---------------------------------------------------------------------------

export interface CliBoardTransportOptions {
  command?: string[];
  workspaceRoot?: string;
  maxOutputBytes?: number;
}

export function createCliBoardTransport(options: CliBoardTransportOptions = {}): BoardTransport {
  const maxOutputBytes = options.maxOutputBytes ?? 32 * 1024 * 1024;
  return ({ roots, includeArchive, signal }) => new Promise((resolve, reject) => {
    const [executable, ...prefix] = options.command || resolveMddCommand(options.workspaceRoot);
    const argv = [...prefix, 'board', '--json', ...roots.flatMap((root) => ['--path', root])];
    if (includeArchive) argv.push('--include-archive');
    const chunks: Buffer[] = [];
    let size = 0;
    let stderr = '';
    let settled = false;
    const finish = (fn: () => void) => { if (!settled) { settled = true; fn(); } };
    const proc = spawn(executable, argv, {
      shell: false,
      windowsHide: true,
      env: { ...process.env, NO_COLOR: '1', PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' }
    });
    const abort = () => { proc.kill(); finish(() => reject(new BoardQueryError('timeout', 'board transport aborted'))); };
    if (signal.aborted) abort();
    signal.addEventListener('abort', abort, { once: true });
    proc.stdout.on('data', (data: Buffer) => {
      size += data.length;
      if (size > maxOutputBytes) {
        proc.kill();
        finish(() => reject(new BoardQueryError('transport_failed', 'board output exceeds the transport limit')));
        return;
      }
      chunks.push(data);
    });
    proc.stderr.on('data', (data: Buffer) => { if (stderr.length < 4096) stderr += data.toString(); });
    proc.on('error', () => finish(() => reject(new BoardQueryError('transport_failed', 'mdd board could not be started'))));
    proc.on('close', (code) => {
      signal.removeEventListener('abort', abort);
      if (code !== 0) {
        // stderr may carry server paths: report only the exit code.
        finish(() => reject(new BoardQueryError('transport_failed', `mdd board exited with code ${code}`)));
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        finish(() => resolve(parsed));
      } catch {
        finish(() => reject(new BoardQueryError('invalid_board_output', 'mdd board returned non-JSON output')));
      }
    });
  });
}

// ---------------------------------------------------------------------------
// Query adapter
// ---------------------------------------------------------------------------

export function resolveBoardQueryConfig(config: BoardQueryConfig): ResolvedConfig {
  if (!config || typeof config !== 'object' || !config.projects || typeof config.projects !== 'object') {
    throw new Error('boardQuery.projects is required');
  }
  const projects = new Map<string, BoardProjectGrant>();
  for (const [key, grant] of Object.entries(config.projects)) {
    if (!KEY_PATTERN.test(key)) throw new Error(`boardQuery project key is invalid: ${key}`);
    if (!grant || typeof grant.organization !== 'string' || !KEY_PATTERN.test(grant.organization)) {
      throw new Error(`boardQuery project ${key} needs a valid organization`);
    }
    if (typeof grant.root !== 'string' || !path.isAbsolute(grant.root) || !fs.statSync(grant.root, { throwIfNoEntry: false })?.isDirectory()) {
      throw new Error(`boardQuery project ${key} needs an existing absolute root`);
    }
    projects.set(key, Object.freeze({ root: path.resolve(grant.root), organization: grant.organization }));
  }
  const maxPageSize = bounded(config.maxPageSize, 100, 1, 500, 'maxPageSize');
  return {
    projects,
    transport: config.transport || createCliBoardTransport(),
    timeoutMs: bounded(config.timeoutMs, 15000, 50, 120000, 'timeoutMs'),
    maxPageSize,
    defaultPageSize: bounded(config.defaultPageSize, Math.min(25, maxPageSize), 1, maxPageSize, 'defaultPageSize'),
    maxResponseBytes: bounded(config.maxResponseBytes, 256 * 1024, 2048, 8 * 1024 * 1024, 'maxResponseBytes')
  };
}

function encodeCursor(state: CursorState): string {
  return Buffer.from(JSON.stringify(state), 'utf8').toString('base64url');
}

function decodeCursor(cursor: string): CursorState {
  try {
    const state = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    if (state?.v === 1 && typeof state.q === 'string' && typeof state.s === 'string' && Number.isInteger(state.o) && state.o >= 0) {
      return state as CursorState;
    }
  } catch { /* fall through */ }
  throw new BoardQueryError('invalid_cursor', 'cursor is not valid for this query');
}

async function withTimeout(transport: BoardTransport, roots: string[], includeArchive: boolean, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController();
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new BoardQueryError('timeout', `board query exceeded ${timeoutMs} ms`));
    }, timeoutMs);
  });
  try {
    return await Promise.race([
      Promise.resolve().then(() => transport({ roots, includeArchive, timeoutMs, signal: controller.signal })),
      timeout
    ]);
  } catch (err) {
    if (err instanceof BoardQueryError) throw err;
    throw new BoardQueryError('transport_failed', 'board transport failed');
  } finally {
    clearTimeout(timer);
  }
}

function validateArgs(raw: unknown): Required<Pick<QueryBoardArgs, 'organization' | 'projects'>> & QueryBoardArgs {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new BoardQueryError('invalid_arguments', 'arguments must be an object');
  }
  const args = raw as Record<string, unknown>;
  const unknown = Object.keys(args).filter((key) => !ARG_KEYS.has(key));
  if (unknown.length) {
    throw new BoardQueryError('invalid_arguments', `unsupported argument(s): ${unknown.map((k) => k.slice(0, 32)).join(', ')}`);
  }
  if (args.schema_version !== undefined && args.schema_version !== BOARD_QUERY_SCHEMA) {
    throw new BoardQueryError('incompatible_query_version', `only ${BOARD_QUERY_SCHEMA} is supported`);
  }
  if (typeof args.organization !== 'string' || !KEY_PATTERN.test(args.organization)) {
    throw new BoardQueryError('invalid_arguments', 'organization must be a valid key');
  }
  const projects = stringList(args.projects, 'projects', null, MAX_PROJECTS_PER_QUERY);
  if (!projects) throw new BoardQueryError('invalid_arguments', 'projects is required');
  if (args.limit !== undefined && (!Number.isInteger(args.limit) || (args.limit as number) < 1)) {
    throw new BoardQueryError('invalid_arguments', 'limit must be a positive integer');
  }
  if (args.cursor !== undefined && (typeof args.cursor !== 'string' || !args.cursor || args.cursor.length > MAX_CURSOR_LENGTH)) {
    throw new BoardQueryError('invalid_cursor', 'cursor is not valid for this query');
  }
  if (args.include_archive !== undefined && typeof args.include_archive !== 'boolean') {
    throw new BoardQueryError('invalid_arguments', 'include_archive must be a boolean');
  }
  return {
    organization: args.organization,
    projects,
    columns: stringList(args.columns, 'columns', BOARD_COLUMN_FILTERS, BOARD_COLUMN_FILTERS.length),
    kinds: stringList(args.kinds, 'kinds', BOARD_KINDS, BOARD_KINDS.length),
    fields: stringList(args.fields, 'fields', BOARD_CARD_FIELDS, BOARD_CARD_FIELDS.length),
    limit: args.limit as number | undefined,
    cursor: args.cursor as string | undefined,
    include_archive: args.include_archive as boolean | undefined
  };
}

function isAlertList(value: unknown): boolean {
  return Array.isArray(value) && value.every((alert) => alert && typeof alert === 'object' && typeof alert.code === 'string');
}

function validateBoard(board: unknown, expectedProjects: number): Record<string, any> {
  if (!board || typeof board !== 'object' || Array.isArray(board)) {
    throw new BoardQueryError('invalid_board_output', 'board output is not an object');
  }
  const doc = board as Record<string, any>;
  if (doc.schema !== BOARD_SOURCE_SCHEMA) {
    throw new BoardQueryError('incompatible_board_version', `expected ${BOARD_SOURCE_SCHEMA}`);
  }
  if (doc.read_only !== true || !Array.isArray(doc.projects) || !Array.isArray(doc.cards)) {
    throw new BoardQueryError('invalid_board_output', 'board output does not match the v1 contract');
  }
  if (doc.projects.length !== expectedProjects || doc.projects.some((p: any) => !p || typeof p.id !== 'string')) {
    throw new BoardQueryError('invalid_board_output', 'board projects do not match the requested projects');
  }
  // Alerts are governance data: a board that lost them, or that invents a column, is refused
  // instead of being shown as a clean card.
  const columns: readonly unknown[] = [...BOARD_COLUMNS, null];
  if (doc.projects.some((p: any) => !isAlertList(p.alerts))
    || doc.cards.some((c: any) => !c || typeof c !== 'object' || !isAlertList(c.alerts) || !columns.includes(c.column))) {
    throw new BoardQueryError('invalid_board_output', 'board alerts or columns do not match the v1 contract');
  }
  // Optional v1 envelope (REQ-167): an older client does not send it; a broken one is refused.
  if (('read_status' in doc && !['complete', 'partial'].includes(doc.read_status))
    || ('warnings' in doc && !(Array.isArray(doc.warnings) && doc.warnings.every((w: any) => w && typeof w.code === 'string')))) {
    throw new BoardQueryError('invalid_board_output', 'board read envelope does not match the v1 contract');
  }
  return doc;
}

/** Failures (content missing from the board) first; the order of the client is kept within each group. */
function failuresFirst(warnings: any[]): any[] {
  return [...warnings.filter((w) => w.severity === 'failure'), ...warnings.filter((w) => w.severity !== 'failure')];
}

/** How many leading warnings fit in the share of the response reserved for them. */
function warningsThatFit(warnings: any[], maxBytes: number): number {
  let bytes = 0;
  let count = 0;
  for (const warning of warnings.slice(0, MAX_WARNINGS_PER_RESPONSE)) {
    bytes += Buffer.byteLength(JSON.stringify(warning), 'utf8') + 1;
    if (bytes > maxBytes) break;
    count += 1;
  }
  return count;
}

export interface BoardQuery {
  query(args: unknown): Promise<Record<string, unknown>>;
}

export function createBoardQuery(config: BoardQueryConfig): BoardQuery {
  const resolved = resolveBoardQueryConfig(config);

  return {
    async query(rawArgs: unknown): Promise<Record<string, unknown>> {
      const args = validateArgs(rawArgs);

      // Authorization: deny by default; unknown key and foreign organization look the same.
      const grants = args.projects.map((key) => {
        const grant = resolved.projects.get(key);
        if (!grant || grant.organization !== args.organization) {
          throw new BoardQueryError('project_not_authorized', 'one or more projects are not authorized for this organization');
        }
        return { key, grant };
      });

      const fields = args.fields ? [...new Set(['card_id', ...args.fields])] : [...DEFAULT_CARD_FIELDS];
      const limit = Math.min(args.limit ?? resolved.defaultPageSize, resolved.maxPageSize);
      const includeArchive = args.include_archive === true;
      const queryHash = sha256(JSON.stringify({
        o: args.organization, p: args.projects, c: args.columns ?? null, k: args.kinds ?? null, f: fields, a: includeArchive
      })).slice(0, 32);
      const cursor = args.cursor ? decodeCursor(args.cursor) : null;
      if (cursor && cursor.q !== queryHash) {
        throw new BoardQueryError('invalid_cursor', 'cursor belongs to a different query');
      }

      const roots = grants.map(({ grant }) => grant.root);
      const board = validateBoard(await withTimeout(resolved.transport, roots, includeArchive, resolved.timeoutMs), grants.length);

      // Board project ids follow the --path order; map them back to authorized keys.
      const keyByBoardId = new Map<string, string>();
      board.projects.forEach((project: any, index: number) => keyByBoardId.set(project.id, grants[index].key));
      if (keyByBoardId.size !== grants.length) {
        throw new BoardQueryError('invalid_board_output', 'board project ids are not unique');
      }
      for (const card of board.cards) {
        if (!card || typeof card !== 'object' || typeof card.card_id !== 'string' || !keyByBoardId.has(card.project_id)) {
          throw new BoardQueryError('invalid_board_output', 'board returned a card outside the requested projects');
        }
      }

      const cards = (board.cards as Record<string, any>[]).filter((card) => {
        const column = card.column ?? 'PENDING';
        return (!args.columns || args.columns.includes(column)) && (!args.kinds || args.kinds.includes(card.kind));
      });
      // The snapshot covers the whole content of every selected card (links, alerts, timeline,
      // evidence…), not only id/column/main-document hash: alerts and links are derived from
      // other documents and can change with HEAD, column and source.sha256 untouched.
      // generated_at, excluded and orphans stay out, so two reads that differ only in those
      // keep the cursor valid.
      const snapshot = sha256(canonicalJson([
        board.projects.map((p: any) => [p.id, p.revision ?? null, p.documents ?? null, p.alerts]),
        board.warnings ?? null,
        cards
      ])).slice(0, 32);
      if (cursor && cursor.s !== snapshot) {
        throw new BoardQueryError('stale_cursor', 'the board changed since this cursor was issued; restart without cursor');
      }
      const offset = cursor ? cursor.o : 0;
      if (offset > cards.length) throw new BoardQueryError('invalid_cursor', 'cursor is past the end of the result');

      const totals: Record<string, number> = Object.fromEntries(BOARD_COLUMN_FILTERS.map((c) => [c, 0]));
      for (const card of cards) totals[card.column ?? 'PENDING'] += 1;

      const redact = buildRedactor(roots);
      const project = (card: Record<string, any>) => Object.fromEntries(fields.filter((f) => f in card).map((f) => [f, card[f]]));

      const warnings = failuresFirst(board.warnings ?? []);

      const build = (count: number, shownWarnings: number) => {
        const page = cards.slice(offset, offset + count).map(project);
        const next = offset + page.length < cards.length
          ? encodeCursor({ v: 1, q: queryHash, s: snapshot, o: offset + page.length })
          : null;
        const body = {
          schema: BOARD_QUERY_SCHEMA,
          source_schema: BOARD_SOURCE_SCHEMA,
          read_only: true,
          organization: args.organization,
          generated_at: board.generated_at ?? null,
          snapshot,
          columns: [...BOARD_COLUMNS],
          fields,
          projects: board.projects.map((p: any, index: number) => ({
            key: grants[index].key,
            board_project_id: p.id,
            revision: p.revision ?? null,
            documents: p.documents ?? null,
            alerts: p.alerts,
            root: p.root ?? null
          })),
          // null = the client did not say whether the read was complete; never assume it was.
          read_status: board.read_status ?? null,
          warnings: warnings.slice(0, shownWarnings),
          warnings_total: warnings.length,
          warnings_truncated: shownWarnings < warnings.length,
          totals,
          total_cards: cards.length,
          page: { offset, limit, returned: page.length, next_cursor: next },
          cards: page
        };
        const { value, count: redactions } = redact(body);
        const result = { ...(value as Record<string, unknown>), privacy_redactions: redactions };
        return { result, bytes: Buffer.byteLength(JSON.stringify(result), 'utf8') };
      };

      let count = Math.min(limit, cards.length - offset);
      let shownWarnings = warningsThatFit(warnings, resolved.maxResponseBytes * WARNINGS_BUDGET_SHARE);
      let built = build(count, shownWarnings);
      while (built.bytes > resolved.maxResponseBytes && (count > 1 || shownWarnings > 0)) {
        if (count > 1) count = Math.floor(count / 2);
        else shownWarnings = Math.floor(shownWarnings / 2);
        built = build(count, shownWarnings);
      }
      if (built.bytes > resolved.maxResponseBytes) {
        // No warning is left at this point: either the card or the fixed part of the response is too big.
        throw new BoardQueryError('response_too_large', build(0, 0).bytes > resolved.maxResponseBytes
          ? 'the projects and their alerts exceed the response limit; query fewer projects'
          : 'a single card exceeds the response limit; request fewer fields');
      }
      return built.result;
    }
  };
}

export const BOARD_QUERY_TOOL = {
  name: 'query_mdd_board',
  description: 'Read-only MDD Kanban query (mdd-board-query/v1 over mdd-board/v1). Lists cards of server-authorized projects of one organization, with field selection and cursor pagination. Never moves cards, dispatches tasks or reads arbitrary paths.',
  inputSchema: {
    type: 'object',
    properties: {
      schema_version: { type: 'string', enum: [BOARD_QUERY_SCHEMA] },
      organization: { type: 'string', description: 'Organization key; only its projects are visible' },
      projects: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: MAX_PROJECTS_PER_QUERY, description: 'Project keys from the server authorization map' },
      columns: { type: 'array', items: { type: 'string', enum: [...BOARD_COLUMN_FILTERS] } },
      kinds: { type: 'array', items: { type: 'string', enum: [...BOARD_KINDS] } },
      fields: { type: 'array', items: { type: 'string', enum: [...BOARD_CARD_FIELDS] }, description: 'Card fields to return; card_id is always included' },
      limit: { type: 'integer', minimum: 1, description: 'Page size, capped by the server' },
      cursor: { type: 'string', description: 'Opaque next_cursor from the previous page of the same query' },
      include_archive: { type: 'boolean' }
    },
    required: ['organization', 'projects'],
    additionalProperties: false
  }
};
