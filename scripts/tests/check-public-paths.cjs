#!/usr/bin/env node
'use strict';
/*
 * REQ-135 · barreira contra caminhos com o nome de usuário local (Users/<usuário>) em arquivos rastreados.
 *
 * Uso: node scripts/tests/check-public-paths.cjs --user <nome> [--root dir] [--list] [--allow-absent]
 *   PowerShell: --user $env:USERNAME · Git Bash: --user "$USERNAME"
 *   --user          nome da pasta em Users (pode diferir de USERNAME). Alternativa: variável C2F_PUBLIC_PATHS_USER. Sem nenhum dos dois, saída 2:
 *                   o USERNAME do sistema nunca é adotado sozinho, porque na CI ele é o do runner.
 *   --root          raiz do repositório (padrão: a deste script).
 *   --list          lista todas as ocorrências por classe, inclusive as em exceção. Exceção não reprova;
 *                   ocorrência fora dela reprova também neste modo.
 *   --allow-absent  aceita um nome que não aparece em lugar nenhum. Sem ela o resultado é INCONCLUSIVO (saída 2),
 *                   porque nome errado e repositório limpo dariam a mesma resposta.
 *
 * Saída: 0 = sem ocorrência fora das exceções; 1 = há ocorrência; 2 = uso, leitura, Git ou inconclusivo.
 *
 * LIMITE NA CI: o runner não conhece o nome procurado e este script não o grava. Sem o nome (por segredo ou
 * variável) não há proteção na CI; ele recusa o nome do próprio runner. A barreira efetiva é o check local.
 * Examina o disco e, quando difere dele, o que está preparado no índice. Arquivo novo só entra depois do git add.
 * Cobre só o nome informado, na forma Users/<nome>; não cobre /home/<nome> nem Users-<nome>-.
 * A saída troca o nome por <usuário>, para poder ser colada em relatório. Somente leitura.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

// Entrada terminada em "/" cobre a pasta; as demais, só o arquivo exato. Remover quando a origem for migrada.
const SKILLS = 'skill canônica com pareamento SHA-256 e distribuição aos satélites; exige lote próprio';
const LOCAL = 'configuração local com caminho em uso pela ferramenta';
const SCRIPT = 'script avulso com caminho em uso; migração em lote próprio';
const TEXT = 'sem efeito funcional; correção em lote próprio: ';
const EXCEPTIONS = [
  ['memory/raw/', 'histórico', 'evidência bruta já pública; retirada depende de confirmação nominal (DEC-136)'],
  ...['.gemini', '.claude', '.codex', '.github', '.cursor'].map((c) => [`${c}/skills/`, 'skills', SKILLS]),
  ['templates/', 'templates', 'kits distribuídos aos satélites, com pareamento SHA-256; exigem lote próprio'],
  ['mcp-hub/src/tools/c2fCommand.ts', 'código funcional', 'caminho de busca do c2f usado em execução'],
  ['mcp-hub/dist/tools/c2fCommand.js', 'código funcional', 'compilado de c2fCommand.ts'],
  ...['.mcp.json', '.vscode/mcp.json', '.cursor/mcp.json', '.codex/config.toml', '.gemini/mcp_config.json',
    '.gemini/c2f-infra-state.json'].map((f) => [f, 'configuração local', LOCAL]),
  ...['scripts/normalize-symbol.js', 'scripts/generate-pure-symbol.js', 'scripts/extract-symbol.js',
    'scripts/archive/extract-icon.js'].map((f) => [f, 'scripts', SCRIPT]),
  ['scripts/git/create-agent-worktree.ps1', 'scripts', `${TEXT}exemplo na ajuda do comando`],
  ['scripts/memory/batch-069.cjs', 'scripts', `${TEXT}texto de handoff de um lote encerrado`],
].map(([target, group, reason]) => ({ target, group, reason }));

class CheckError extends Error {}
// Só o que é interpolado pode trazer um nome. O texto fixo não passa pela troca: na CI a conta pode se chamar
// "runner", palavra que a própria mensagem usa.
const checkError = (fixed, ...values) => new CheckError(String.raw({ raw: fixed }, ...values.map((value) => redact(String(value)))));

const SEPARATOR = '(?:[\\\\/]|%5c|%2f|\\\\u005c|\\\\u002f)+';
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Mensagens de erro podem trazer caminhos e o nome da conta (Git, pilha do Node), até antes de haver padrão.
let informedUser = '';
function redact(text) {
  let out = text;
  for (const name of [informedUser, os.userInfo().username]) {
    if (name) out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(name)}(?![\\p{L}\\p{N}])`, 'giu'), '<usuário>');
  }
  return out.replace(new RegExp(`(Users${SEPARATOR})[^\\\\/\\r\\n:"']+`, 'giu'), '$1<usuário>');
}

function parseArgs(argv, env) {
  const opts = { root: path.resolve(__dirname, '..', '..'), user: env.C2F_PUBLIC_PATHS_USER, list: false, allowAbsent: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--list') opts.list = true;
    else if (arg === '--allow-absent') opts.allowAbsent = true;
    else if (arg === '--user' || arg === '--root') {
      const value = argv[++i];
      if (value === undefined || value.startsWith('--')) throw checkError`${arg} exige um valor`;
      opts[arg.slice(2)] = value;
    } else throw checkError`argumento desconhecido${arg.startsWith('--') ? `: ${arg.split('=')[0]}` : ''}`;
  }
  opts.user = (opts.user || '').trim();
  informedUser = opts.user;
  if (!opts.user) throw new CheckError('nome de usuário não informado: use --user ou C2F_PUBLIC_PATHS_USER. NADA FOI VERIFICADO');
  if (/[\\/]/.test(opts.user)) throw new CheckError('--user recebe só o nome da pasta em Users, sem barras');
  if (env.CI && opts.user.toLowerCase() === os.userInfo().username.toLowerCase()) {
    throw new CheckError('o nome informado é o do runner da CI, que não prova nada sobre o repositório. NADA FOI VERIFICADO');
  }
  return opts;
}

// Aceita o caractere acentuado literal ou escapado em JSON (\u00e9). Depois do nome não pode vir letra, dígito
// nem separador seguido deles: "ana" não casa com "anabela", "ana.lima" ou "ana-2", mas casa com "ana." no fim da frase.
function buildPattern(user) {
  const name = Array.from(user.normalize('NFC'), (ch) => {
    const literal = escapeRegex(ch);
    if (ch.codePointAt(0) < 128) return literal;
    const escaped = ch.split('').map((unit) => `\\\\+u${unit.charCodeAt(0).toString(16).padStart(4, '0')}`).join('');
    return `(?:${literal}|${escaped})`;
  }).join('');
  // U+FFFD (byte inválido em UTF-8) conta como letra: quem decide esse caso é a leitura em Latin-1.
  return new RegExp(`(Users${SEPARATOR})${name}(?![._-]?[\\p{L}\\p{M}\\p{N}\\uFFFD])`, 'giu');
}

// GIT_DIR e afins herdados (de um hook, por exemplo) desviariam a leitura para outro repositório.
const GIT_ENV = Object.fromEntries(Object.entries(process.env)
  .filter(([key]) => !/^GIT_(DIR|WORK_TREE|COMMON_DIR|PREFIX)$/i.test(key)));

function git(root, args) {
  const res = spawnSync('git', ['-C', root, ...args], {
    env: { ...GIT_ENV, GIT_OPTIONAL_LOCKS: '0' }, maxBuffer: 1024 * 1024 * 1024, windowsHide: true,
  });
  if (res.error) throw checkError`git ${args[0]} não executou: ${res.error.message}`;
  if (res.status !== 0) throw checkError`git ${args[0]} falhou (${res.status}): ${String(res.stderr).trim()}`;
  return res.stdout;
}

function trackedFiles(root) {
  if (git(root, ['rev-parse', '--show-prefix']).toString().trim()) throw new CheckError('--root não é a raiz do repositório');
  const files = new Map();
  for (const entry of git(root, ['ls-files', '-s', '-z']).toString('utf8').split('\0')) {
    if (!entry) continue;
    const tab = entry.indexOf('\t');
    const [mode, oid] = entry.slice(0, tab).split(' ');
    files.set(entry.slice(tab + 1), { mode, oid });
  }
  if (!files.size) throw new CheckError('nenhum arquivo rastreado encontrado');
  return files;
}

// Bytes inválidos em UTF-8 são lidos também como Latin-1. Nas duas leituras a numeração de linhas é a mesma.
function readings(buffer) {
  const utf8 = buffer.toString('utf8');
  return utf8.includes('\uFFFD') ? [utf8, buffer.toString('latin1')] : [utf8];
}

// Ler UTF-16 de trecho desalinhado e de tamanho ímpar derruba o Node 24 no Windows, sem mensagem (0xC0000374).
// A cópia fora do pool começa sempre alinhada e tem número par de bytes.
function utf16(buffer, start) {
  const copy = Buffer.allocUnsafeSlow((buffer.length - start) & ~1);
  buffer.copy(copy, 0, start, start + copy.length);
  return copy.toString('utf16le');
}

// UTF-16 aparece em logs do PowerShell, às vezes com trechos em UTF-8 no mesmo arquivo. Sem os bytes nulos, os
// dois ficam legíveis em qualquer alinhamento. Nome fora do Latin-1 só aparece decodificando UTF-16 de fato.
function scan(buffer, pattern) {
  const lines = new Map();
  const search = (texts) => {
    for (const text of texts) {
      if (text.search(pattern) < 0 && !/[^\x00-\x7f]/.test(text)) continue;
      text.normalize('NFC').split('\n').forEach((line, i) => {
        if (line.search(pattern) >= 0) lines.set(i + 1, true);
      });
    }
  };
  search(readings(buffer));
  const hasNull = buffer.includes(0);
  if (hasNull) search(readings(Buffer.from(buffer.toString('latin1').replace(/\0/g, ''), 'latin1')));
  if (hasNull && !lines.size) search([utf16(buffer, 0), utf16(buffer, 1)]);
  const bom = buffer.length > 1 && [0xfffe, 0xfeff].includes(buffer.readUInt16BE(0));
  return { lines: [...lines.keys()].sort((x, y) => x - y), binary: hasNull && !bom };
}

const plural = (files, lines) => `${files} arquivo(s), ${lines} linha(s)`;

function main() {
  const opts = parseArgs(process.argv.slice(2), process.env);
  const pattern = buildPattern(opts.user);
  const mask = (text) => text.normalize('NFC').replace(pattern, '$1<usuário>');
  const files = trackedFiles(opts.root);
  const divergent = new Set(git(opts.root, ['diff-files', '--name-only', '-z']).toString('utf8').split('\0'));
  const groups = new Map([['FORA DAS EXCEÇÕES', []]]);
  for (const { group } of EXCEPTIONS) groups.set(group, []);
  const used = new Set();
  const notes = [];
  let missing = 0;

  for (const [file, { mode, oid }] of files) {
    if (mode === '160000') throw checkError`submódulo não examinado: ${file}`;
    const full = path.join(opts.root, file);
    let buffer;
    let origin = '';
    try {
      buffer = mode === '120000' && fs.lstatSync(full).isSymbolicLink() ? Buffer.from(fs.readlinkSync(full)) : fs.readFileSync(full);
    } catch (e) {
      if (e.code !== 'ENOENT' && e.code !== 'ENOTDIR') throw checkError`não foi possível ler ${file}: ${e.code || 'erro'}`;
      // Ausente do disco, mas ainda publicado pelo índice: examina o conteúdo do índice.
      buffer = git(opts.root, ['cat-file', 'blob', oid]);
      origin = ' (ausente do disco, lido do índice)';
      missing++;
    }
    let { lines, binary } = scan(buffer, pattern);
    if (!lines.length && !origin && divergent.has(file)) {
      ({ lines, binary } = scan(git(opts.root, ['cat-file', 'blob', oid]), pattern));
      origin = ' (versão preparada no índice; o disco está limpo)';
    }
    const inName = mask(file) !== file.normalize('NFC');
    if (!lines.length && !inName) continue;
    const exception = EXCEPTIONS.find(({ target }) => (target.endsWith('/') ? file.startsWith(target) : file === target));
    if (exception) used.add(exception);
    groups.get(exception ? exception.group : 'FORA DAS EXCEÇÕES').push({
      file: mask(file) + origin, lines, binary, inName,
    });
  }

  let absent = true;
  for (const [group, hits] of groups) {
    const total = hits.reduce((sum, hit) => sum + hit.lines.length, 0);
    if (hits.length) absent = false;
    console.log(`${group}: ${plural(hits.length, total)}`);
    if (!opts.list && group !== 'FORA DAS EXCEÇÕES') continue;
    if (opts.list) for (const e of EXCEPTIONS) if (e.group === group) console.log(`  motivo · ${e.target} · ${e.reason}`);
    for (const hit of hits) {
      const numbers = hit.lines;
      const shown = opts.list ? numbers : numbers.slice(0, 10);
      const where = hit.binary ? 'binário' : `linha(s) ${shown.join(', ')}${numbers.length > shown.length ? ` e mais ${numbers.length - shown.length}` : ''}`;
      console.log(`  ${hit.file}: ${[numbers.length && where, hit.inName && 'no nome do arquivo'].filter(Boolean).join('; ')}`);
    }
  }
  for (const e of EXCEPTIONS) if (!used.has(e)) notes.push(`exceção obsoleta, não casa com nada: ${e.target}`);
  if (missing) notes.push(`${missing} arquivo(s) rastreado(s) ausente(s) do disco, examinado(s) pelo índice`);
  for (const note of notes) console.log(`AVISO: ${note}`);
  console.log(`Examinados ${files.size} arquivos rastreados. Cobre somente o nome informado.`);

  const failures = groups.get('FORA DAS EXCEÇÕES').length;
  if (failures) {
    console.log(`REPROVADO: ${failures} arquivo(s) com Users/<usuário>. Use %USERPROFILE%, $env:USERPROFILE ou caminho relativo.`);
    return 1;
  }
  if (absent && !opts.allowAbsent) {
    throw new CheckError('INCONCLUSIVO: o nome não aparece nem nas exceções. Confira o nome; se estiver certo, repita com --allow-absent');
  }
  console.log('APROVADO: nenhuma ocorrência fora das exceções.');
  return 0;
}

try {
  process.exitCode = main();
} catch (e) {
  console.error(`ERRO: ${e instanceof CheckError ? e.message : redact(String(e.stack))}`);
  process.exitCode = 2;
}
