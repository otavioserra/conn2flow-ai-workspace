import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

/**
 * Resolução única da memória MDD (REQ-118). `memory/` é a única árvore
 * operacional; `sdd/` só é detectada para orientar a migração, nunca lida.
 * Módulo sem `vscode`, para permitir testes diretos.
 */
export const MEMORY_DIRECTORY = 'memory';
const LEGACY_DIRECTORY = 'sdd';

/** `unavailable`: a raiz do projeto não foi encontrada no workspace. */
export type MemoryState = 'ready' | 'legacy' | 'missing' | 'unavailable';

export function isDirectory(target: string): boolean {
  try {
    return fs.statSync(target).isDirectory();
  } catch {
    return false;
  }
}

/** Classifica a raiz já escolhida; o estado nunca influencia a escolha da raiz. */
export function inspectMemoryState(root: string | undefined): MemoryState {
  if (!root || !isDirectory(root)) return 'unavailable';
  if (isDirectory(path.join(root, MEMORY_DIRECTORY))) return 'ready';
  return isDirectory(path.join(root, LEGACY_DIRECTORY)) ? 'legacy' : 'missing';
}

export function isSamePath(a: string, b: string): boolean {
  return path.relative(a, b) === '';
}

function isInside(parent: string, child: string): boolean {
  const relative = path.relative(parent, child);
  return relative !== '' && relative.split(/[\\/]/)[0] !== '..' && !path.isAbsolute(relative);
}

/** Aceita o prefixo antigo em caminhos lógicos já gravados, sempre resolvendo em `memory/`. */
const SCOPED_PREFIX = /^(?:memory|sdd)[/\\]/i;

export function isScopedMemoryPath(relativePath: string): boolean {
  return SCOPED_PREFIX.test(relativePath);
}

export function stripMemoryPrefix(relativePath: string): string {
  return relativePath.replace(SCOPED_PREFIX, '');
}

/** Lista `.md` com caminhos relativos em `/`, inclusive nas pastas temáticas. */
export function listMarkdownFiles(directory: string, includeArchive = false): string[] {
  const found: string[] = [];
  const visit = (current: string, prefix: string) => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (includeArchive || entry.name.toLowerCase() !== 'archive') {
          visit(path.join(current, entry.name), `${prefix}${entry.name}/`);
        }
      } else if (entry.name.endsWith('.md')) {
        found.push(prefix + entry.name);
      }
    }
  };
  visit(directory, '');
  return found;
}

/** Próximo número livre considerando pastas temáticas e arquivadas. */
export function nextRequestNumber(requestsDirectory: string): number {
  return listMarkdownFiles(requestsDirectory, true).reduce((next, file) => {
    const match = path.posix.basename(file).match(/^req-(\d+)/i);
    return match ? Math.max(next, Number(match[1]) + 1) : next;
  }, 1);
}

export interface ActiveRequestReference {
  /** `REQ-n`, ou o nome do arquivo sem número; nunca contém texto livre. */
  label: string;
  /** Caminho relativo a `human-requests/`, para distinguir homônimas. */
  pointer: string;
}

export interface ActiveRequestResolution {
  /** Requisição única resolvida; ausente quando não há ponteiro utilizável. */
  fullPath?: string;
  /** Caminho relativo a `human-requests/`, que distingue REQs homônimas. */
  pointer?: string;
  /** Requisições quando o bloco do topo indica mais de uma. */
  multiple: ActiveRequestReference[];
}

const REQUEST_FILE = /^req-[\w.-]+\.md$/i;
const HEADING = /^(#{1,6})\s/;
const HISTORY = /\b(?:hist[óo]ric[oa]s?|history|anterior(?:es)?|previous)\b/i;
const LINK = /\[([^\]\n]*)\](?:\(([^)\n]+)\))?/g;

function linkTarget(label: string, raw: string | undefined): string | undefined {
  let target = (raw ?? label).trim();
  target = target.startsWith('<') ? target.slice(1).split('>')[0] : target.replace(/\s+"[^"]*"$/, '');
  target = target.replace(/[#?].*$/, '');
  try {
    if (raw) target = decodeURIComponent(target);
  } catch {
    // Um `%` literal no nome não é codificação de URL.
  }
  return REQUEST_FILE.test(target.split(/[\\/]/).pop() || '') ? target : undefined;
}

/** Links de requisição do primeiro bloco que os contém, sem histórico nem ponteiros anteriores. */
function activeRequestTargets(content: string): Array<{ target: string; bare: boolean }> {
  let targets: Array<{ target: string; bare: boolean }> = [];
  let historyLevel = 0; // Nível do título de histórico em leitura; 0 fora dele.
  for (const line of content.split(/\r?\n/)) {
    const level = line.match(HEADING)?.[1].length;
    if (level) {
      if (targets.length) break;
      if (!historyLevel || level <= historyLevel) historyLevel = HISTORY.test(line) ? level : 0;
    }
    if (historyLevel) continue;
    for (const match of line.matchAll(LINK)) {
      // "Anterior: [req-022]" na mesma lista não é trabalho ativo.
      if (HISTORY.test(line.slice(0, match.index))) break;
      const target = linkTarget(match[1], match[2]);
      if (target) targets.push({ target, bare: match[2] === undefined });
    }
  }
  return targets;
}

function resolveTarget(target: string, bare: boolean, memoryRoot: string): string | undefined {
  const requests = path.join(memoryRoot, 'human-requests');
  let full: string;
  if (/^file:/i.test(target)) {
    try {
      full = fileURLToPath(target.replace(/%/g, '%25').replace(/ /g, '%20'));
    } catch {
      return undefined;
    }
  } else {
    full = path.resolve(requests, target);
  }

  // Links gravados antes da migração apontam para sdd/ do próprio projeto.
  const legacyRoot = path.join(path.dirname(memoryRoot), LEGACY_DIRECTORY);
  if (isInside(legacyRoot, full)) full = path.join(memoryRoot, path.relative(legacyRoot, full));

  if (bare && !fs.existsSync(full)) {
    const homonyms = listMarkdownFiles(requests).filter(file => path.posix.basename(file) === target);
    return homonyms.length === 1 ? path.join(requests, homonyms[0]) : undefined;
  }
  return full;
}

export function requestLabel(pointer: string): string {
  const file = pointer.split(/[\\/]/).pop() || '';
  const number = file.match(/^req-(\d+)/i)?.[1];
  return number ? `REQ-${number}` : file;
}

/**
 * Resolve a requisição ativa pelo destino do link, nunca pelo nome. Ponteiro
 * quebrado ou de outro projeto não é trocado por outra requisição: o chamador
 * usa o próprio `CURRENT.md`.
 */
export function resolveActiveRequest(content: string, memoryRoot: string): ActiveRequestResolution {
  const requests = path.join(memoryRoot, 'human-requests');
  const unique = new Map<string, ActiveRequestReference & { full?: string }>();
  for (const { target, bare } of activeRequestTargets(content)) {
    const full = resolveTarget(target, bare, memoryRoot);
    const pointer = full ? path.relative(requests, full).replace(/\\/g, '/') : target;
    unique.set((full || target).toLowerCase(), { label: requestLabel(pointer), pointer, full });
  }

  const found = [...unique.values()];
  if (found.length > 1) {
    return { multiple: found.map(({ label, pointer }) => ({ label, pointer })) };
  }
  const full = found[0]?.full;
  if (!full || !isInside(memoryRoot, full) || !fs.existsSync(full)) return { multiple: [] };
  return { fullPath: full, pointer: found[0].pointer, multiple: [] };
}

/** Rótulos curtos para a barra e o terminal: `REQ-118 ×2` quando há homônimas. */
export function summarizeRequests(requests: readonly ActiveRequestReference[], limit = 5): string {
  const counts = new Map<string, number>();
  for (const { label } of requests) counts.set(label, (counts.get(label) || 0) + 1);
  const labels = [...counts].map(([label, count]) => (count > 1 ? `${label} ×${count}` : label));
  return limitList(labels, limit);
}

/** Para o prompt copiado: o caminho aparece onde o rótulo não basta para identificar. */
export function describeRequests(requests: readonly ActiveRequestReference[], limit = 5): string {
  return limitList(requests.map(({ label, pointer }) => {
    const external = pointer.startsWith('../') || path.isAbsolute(pointer);
    const homonym = requests.filter(other => other.label === label).length > 1;
    return external || homonym ? pointer : label;
  }), limit);
}

function limitList(items: string[], limit: number): string {
  const shown = items.slice(0, limit).join(', ');
  return items.length > limit ? `${shown} +${items.length - limit}` : shown;
}

/** Coloca um novo ponteiro em bloco próprio no topo, sem alterar o texto existente. */
export function prependRequestPointer(content: string, requestFile: string): string {
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const frontmatter = content.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n+/)?.[0] ?? '';
  const body = content.slice(frontmatter.length);
  const block = ['# Requisição Ativa', '', `* **Ponteiro Ativo**: [${requestFile}](${requestFile})`, ''];
  if (body.trim() && !HEADING.test(body.trimStart())) block.push('## Registro anterior', '');
  return `${frontmatter}${block.join(eol)}${eol}${body}`;
}
