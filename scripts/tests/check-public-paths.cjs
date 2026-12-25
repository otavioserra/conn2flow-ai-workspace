#!/usr/bin/env node
'use strict';
/*
 * REQ-135 · barreira contra caminhos com o nome de usuário local (Users/<usuário>) em arquivos rastreados.
 * REQ-141 · recusa também pacotes, binários e arquivos acima de 256 KB em completions/ e memory/raw/.
 * REQ-143 · sem exceções legadas (REP-038, DEC-008) e com modo para a CI, que audita as evidências sem o nome.
 * REQ-154 · lista de exceções vazia; nome ausente é aceito quando é o da pasta pessoal desta máquina.
 *
 * Uso local: node scripts/tests/check-public-paths.cjs --user <nome> [--root dir] [--list] [--allow-absent]
 *   PowerShell: --user $env:USERNAME · Git Bash: --user "$USERNAME"
 * Uso na CI: node scripts/tests/check-public-paths.cjs --archives-and-size-only [--root dir]
 *   --user          nome da pasta em Users (pode diferir de USERNAME). Alternativa: variável C2F_PUBLIC_PATHS_USER. Sem nenhum dos dois, saída 2:
 *                   o USERNAME do sistema nunca é adotado sozinho, porque na CI ele é o do runner.
 *   --root          raiz do repositório (padrão: a deste script).
 *   --list          lista todas as ocorrências por classe, inclusive as em exceção. Exceção não reprova;
 *                   ocorrência fora dela reprova também neste modo.
 *   --allow-absent  aceita um nome que não aparece em lugar nenhum. Sem ela o resultado é INCONCLUSIVO (saída 2),
 *                   porque nome errado e repositório limpo dariam a mesma resposta. Não é preciso quando o nome é o da
 *                   pasta pessoal desta máquina, fora da CI: aí ele está conferido. O nome da conta não basta, porque a
 *                   pasta pode ter outro, e é o da pasta que aparece nos caminhos.
 *   --archives-and-size-only
 *                   examina só pacotes, binários e tamanho em todos os arquivos rastreados de completions/ e memory/raw/.
 *                   NÃO verifica nome de usuário e diz isso na saída. Com --user, --list ou --allow-absent sai com 2, para
 *                   ninguém supor que o nome foi conferido; a variável C2F_PUBLIC_PATHS_USER é ignorada neste modo.
 *
 * Saída: 0 = sem ocorrência fora das exceções nem evidência recusada; 1 = há uma das duas; 2 = uso, leitura, Git ou inconclusivo.
 * No modo da CI: 0 = nenhuma evidência recusada; 1 = há recusada; 2 = uso, leitura, Git ou nenhuma evidência rastreada para examinar.
 *
 * LIMITE NA CI: o runner não conhece o nome procurado e este script não o grava. Sem o nome (por segredo ou
 * variável) a CI só protege contra pacotes e tamanho; ele recusa o nome do próprio runner. Para o nome, a barreira efetiva é o check local.
 * Examina o disco e, quando difere dele, o que está preparado no índice. Arquivo novo só entra depois do git add.
 * Cobre só o nome informado, na forma Users/<nome>; não cobre /home/<nome> nem Users-<nome>-.
 * Evidências: o tamanho é o do conteúdo no índice; no disco, quando difere do índice, CRLF conta como LF. Não rastreado
 * não reprova, só gera aviso; preparado com git add, reprova.
 * A saída troca o nome por <usuário>, para poder ser colada em relatório. Somente leitura.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

// Exceções à busca pelo nome: [caminho, grupo, motivo]. Caminho terminado em "/" cobre a pasta; os demais, só o arquivo exato.
// Vazia desde a REQ-154. Entrada nova exige motivo no lote.
const EXCEPTIONS = [].map(([target, group, reason]) => ({ target, group, reason }));

// REQ-141 · evidência pública. Sem exceções desde a REQ-143.
const EVIDENCE = /^(?:completions|memory\/raw)\//i;
const PACKAGE = /\.(?:zip|7z|rar|tar|gz|tgz|vsix|sqlite|db)$/i;
const MAX_BYTES = 256 * 1024;

class CheckError extends Error {}
// Só o que é interpolado pode trazer um nome. O texto fixo não passa pela troca: na CI a conta pode se chamar
// "runner", palavra que a própria mensagem usa.
const checkError = (fixed, ...values) => new CheckError(String.raw({ raw: fixed }, ...values.map((value) => redact(String(value)))));

const SEPARATOR = '(?:[\\\\/]|%5c|%2f|\\\\u005c|\\\\u002f)+';
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Mensagens de erro podem trazer caminhos e o nome da conta (Git, pilha do Node), até antes de haver padrão.
let informedUsers = [];
function redactNames(text) {
  let out = text.normalize('NFC');
  for (const name of [...informedUsers, os.userInfo().username].map((value) => value.trim().normalize('NFC'))) {
    if (name) out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(name)}(?![\\p{L}\\p{N}])`, 'giu'), '<usuário>');
  }
  return out;
}
function redact(text) {
  return redactNames(text).replace(new RegExp(`(Users${SEPARATOR})[^\\\\/\\r\\n:"']+`, 'giu'), '$1<usuário>');
}

function parseArgs(argv, env) {
  const opts = { root: path.resolve(__dirname, '..', '..'), user: env.C2F_PUBLIC_PATHS_USER, list: false, allowAbsent: false, evidenceOnly: false };
  let userGiven = false;
  // Todos os nomes informados, antes de qualquer mensagem: o argumento com erro pode vir antes de --user.
  informedUsers = [opts.user || '', ...argv.filter((value, i) => argv[i - 1] === '--user' || value.startsWith('--user='))]
    .flatMap((value) => value.replace(/^--user=/, '').split(/[\\/]/));
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--list') opts.list = true;
    else if (arg === '--allow-absent') opts.allowAbsent = true;
    else if (arg === '--archives-and-size-only') opts.evidenceOnly = true;
    else if (arg === '--user' || arg === '--root') {
      const value = argv[++i];
      if (value === undefined || value.startsWith('--')) throw new CheckError(`${arg} exige um valor`);
      opts[arg.slice(2)] = value;
      if (arg === '--user') userGiven = true;
    } else throw checkError`argumento desconhecido${arg.startsWith('--') ? `: ${arg.split('=')[0]}` : ''}`;
  }
  if (opts.evidenceOnly) {
    if (userGiven || opts.list || opts.allowAbsent) {
      throw new CheckError('--archives-and-size-only não verifica nome de usuário e não aceita --user, --list nem --allow-absent. Rode os dois modos em separado. NADA FOI VERIFICADO');
    }
    return opts;
  }
  opts.user = (opts.user || '').trim();
  if (!opts.user) throw new CheckError('nome de usuário não informado: use --user ou C2F_PUBLIC_PATHS_USER. NADA FOI VERIFICADO');
  if (/[\\/]/.test(opts.user)) throw new CheckError('--user recebe só o nome da pasta em Users, sem barras');
  if (env.CI && opts.user.toLowerCase() === os.userInfo().username.toLowerCase()) {
    throw new CheckError('o nome informado é o do runner da CI, que não prova nada sobre o repositório. NADA FOI VERIFICADO');
  }
  return opts;
}

// Fora da CI, o nome da pasta pessoal desta máquina não é erro de digitação: a ausência dele vale como resultado.
// O da conta não serve: se a pasta tiver outro nome, aprovar por ele esconderia o nome que de fato vaza.
const sameName = (a, b) => a.normalize('NFC').toLowerCase() === b.normalize('NFC').toLowerCase();
const homeFolder = () => path.basename(os.homedir());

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

function git(root, args, input) {
  const res = spawnSync('git', ['-C', root, ...args], {
    input, env: { ...GIT_ENV, GIT_OPTIONAL_LOCKS: '0' }, maxBuffer: 1024 * 1024 * 1024, windowsHide: true,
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

// Tamanho, em bytes, de cada blob de evidência do índice.
function evidenceSizes(root, files) {
  const oids = [...files].filter(([file]) => EVIDENCE.test(file)).map(([, { oid }]) => oid);
  if (!oids.length) return new Map();
  const lines = git(root, ['cat-file', '--batch-check=%(objectname) %(objectsize)'], `${oids.join('\n')}\n`).toString().trim().split('\n');
  return new Map(lines.map((line, i) => {
    const [oid, size] = line.split(' ');
    if (oid !== oids[i] || !/^\d+$/.test(size)) throw new CheckError('objeto do índice ausente: não foi possível medir as evidências');
    return [oid, Number(size)];
  }));
}

// Conteúdo rastreado como está no disco; null quando o arquivo não existe lá.
function readDisk(root, file, mode) {
  const full = path.join(root, file);
  try {
    return mode === '120000' && fs.lstatSync(full).isSymbolicLink() ? Buffer.from(fs.readlinkSync(full)) : fs.readFileSync(full);
  } catch (e) {
    if (e.code !== 'ENOENT' && e.code !== 'ENOTDIR') throw checkError`não foi possível ler ${file}: ${e.code || 'erro'}`;
    return null;
  }
}

function evidenceProblem(file, size) {
  if (PACKAGE.test(file)) return 'pacote ou binário';
  return size > MAX_BYTES ? `${size} bytes, acima de ${MAX_BYTES}` : '';
}

function auditEvidence(root, files, divergent, display) {
  const refused = [];
  const evidence = [...files].filter(([file]) => EVIDENCE.test(file));
  const submodule = evidence.find(([, { mode }]) => mode === '160000');
  if (submodule) throw checkError`submódulo não examinado: ${submodule[0]}`;
  const sizes = evidenceSizes(root, files);
  for (const [file, { mode, oid }] of evidence) {
    const inIndex = evidenceProblem(file, sizes.get(oid));
    const buffer = !inIndex && divergent.has(file) ? readDisk(root, file, mode) : null;
    // O checkout do Windows troca LF por CRLF, e isso não é alteração: conta o tamanho que o Git guardaria.
    const onDisk = buffer ? evidenceProblem(file, buffer.toString('latin1').replace(/\r\n/g, '\n').length) : '';
    if (inIndex || onDisk) refused.push(`${display(file)}: ${inIndex || `${onDisk} (versão do disco)`}`);
  }
  return { refused, examined: evidence.length };
}

function untrackedEvidence(root) {
  return git(root, ['ls-files', '--others', '--exclude-standard', '-z', '--', 'completions', 'memory/raw']).toString('utf8').split('\0')
    .filter((file) => {
      const stat = file && fs.lstatSync(path.join(root, file), { throwIfNoEntry: false });
      return stat && evidenceProblem(file, stat.size);
    }).length;
}

const plural = (files, lines) => `${files} arquivo(s), ${lines} linha(s)`;

const divergentFiles = (root) => new Set(git(root, ['diff-files', '--name-only', '-z']).toString('utf8').split('\0'));
const looseNote = (loose) => `${loose} arquivo(s) não rastreado(s) em completions/ ou memory/raw/ são pacote, binário ou passam de 256 KB: não prepare com git add`;
const refusedNote = (refused) => `REPROVADO: ${refused.length} evidência(s) recusada(s). Guarde pacote, binário ou arquivo acima de 256 KB fora do Git e versione a síntese.`;

function printRefused(refused) {
  console.log(`EVIDÊNCIAS: ${refused.length} recusada(s)`);
  for (const line of refused) console.log(`  ${line}`);
}

function evidenceOnly(root) {
  console.log('MODO SÓ PACOTES E TAMANHO: o nome de usuário NÃO foi verificado. Para ele, rode o check local com --user.');
  const { refused, examined } = auditEvidence(root, trackedFiles(root), divergentFiles(root), redactNames);
  printRefused(refused);
  const loose = untrackedEvidence(root);
  if (loose) console.log(`AVISO: ${looseNote(loose)}`);
  console.log(`Examinados ${examined} arquivos rastreados em completions/ e memory/raw/.`);
  if (!examined) throw new CheckError('INCONCLUSIVO: nenhum arquivo rastreado em completions/ ou memory/raw/. Confira a raiz');
  console.log(refused.length ? refusedNote(refused) : 'APROVADO só para pacotes e tamanho: nenhuma evidência recusada. Nome de usuário NÃO verificado.');
  return refused.length ? 1 : 0;
}

function main() {
  const opts = parseArgs(process.argv.slice(2), process.env);
  if (opts.evidenceOnly) return evidenceOnly(opts.root);
  const pattern = buildPattern(opts.user);
  const mask = (text) => text.normalize('NFC').replace(pattern, '$1<usuário>');
  // Na exibição, o nome some também fora de Users/. A troca não alcança o texto fixo que acompanha o caminho.
  const display = (file) => redactNames(mask(file));
  const files = trackedFiles(opts.root);
  const divergent = divergentFiles(opts.root);
  const { refused } = auditEvidence(opts.root, files, divergent, display);
  const groups = new Map([['FORA DAS EXCEÇÕES', []]]);
  for (const { group } of EXCEPTIONS) groups.set(group, []);
  const used = new Set();
  const notes = [];
  let missing = 0;

  for (const [file, { mode, oid }] of files) {
    if (mode === '160000') throw checkError`submódulo não examinado: ${file}`;
    let buffer = readDisk(opts.root, file, mode);
    let origin = '';
    if (!buffer) {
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
      file: display(file) + origin, lines, binary, inName,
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
  printRefused(refused);
  for (const e of EXCEPTIONS) if (!used.has(e)) notes.push(`exceção obsoleta, não casa com nada: ${e.target}`);
  if (missing) notes.push(`${missing} arquivo(s) rastreado(s) ausente(s) do disco, examinado(s) pelo índice`);
  const loose = untrackedEvidence(opts.root);
  if (loose) notes.push(looseNote(loose));
  for (const note of notes) console.log(`AVISO: ${note}`);
  console.log(`Examinados ${files.size} arquivos rastreados. Cobre somente o nome informado.`);

  const failures = groups.get('FORA DAS EXCEÇÕES').length;
  if (failures) {
    console.log(`REPROVADO: ${failures} arquivo(s) com Users/<usuário>. Use %USERPROFILE%, $env:USERPROFILE ou caminho relativo.`);
  }
  if (refused.length) console.log(refusedNote(refused));
  if (failures || refused.length) return 1;
  if (absent) {
    const local = !process.env.CI && sameName(opts.user, homeFolder());
    if (!local && !opts.allowAbsent) {
      if (!process.env.CI && sameName(opts.user, os.userInfo().username)) {
        throw new CheckError(`INCONCLUSIVO: o nome informado é o da conta, mas a pasta pessoal desta máquina tem outro. Repita com --user "${homeFolder()}"`);
      }
      throw new CheckError('INCONCLUSIVO: o nome não aparece em nenhum arquivo rastreado e não é o da pasta pessoal desta máquina. Confira o nome; se estiver certo, repita com --allow-absent');
    }
    console.log(`NENHUMA OCORRÊNCIA do nome nos arquivos rastreados. Aceito porque ${local ? 'o nome é o da pasta pessoal desta máquina' : '--allow-absent foi informado'}.`);
  }
  console.log('APROVADO: nenhuma ocorrência fora das exceções e nenhuma evidência recusada.');
  return 0;
}

try {
  process.exitCode = main();
} catch (e) {
  console.error(`ERRO: ${e instanceof CheckError ? e.message : redact(String(e.stack))}`);
  process.exitCode = 2;
}
