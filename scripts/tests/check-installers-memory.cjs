#!/usr/bin/env node
'use strict';
/*
 * BATCH-116 · C — regressão dos instaladores de memória única (CR-002 R2).
 * Contrato: memory/raw/active/batch-116/contrato-comum.md
 *
 * Exercita os 7 kits x 2 shells (bash e powershell.exe) x 2 idiomas x 4 estados (112 combinações)
 * e, separadamente, casos complementares. Só usa destinos descartáveis sob --work-dir (ou os.tmpdir()),
 * sem rede e sem alteração global. Node é exigido apenas por este teste; os instaladores não dependem dele.
 * Os .ps1 são para o Windows PowerShell. Fora do Windows, sem --shell, só os .sh rodam, e a saída avisa.
 *
 * Uso: node scripts/tests/check-installers-memory.cjs [--kit k] [--shell sh|ps1] [--lang pt-br|en]
 *        [--state nenhuma|so-memory|so-sdd|ambas] [--only matriz|complementares|todos]
 *        [--work-dir dir] [--keep] [--jobs n] [--out arquivo] [--root raiz-do-workspace]
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');

const KITS = [
  'private-project-claude-kit',
  'private-project-copilot-kit',
  'spec-driven-claude-kit',
  'spec-driven-codex-kit',
  'spec-driven-copilot-kit',
  'spec-driven-cursor-kit',
  'spec-driven-gemini-kit',
];
/*
 * Trava de Git (pre-tool-guard) que cada kit instala: um registro por cliente, com as ferramentas de comando que
 * ele precisa cobrir. Kit sem a trava declara o motivo. Todo kit de KITS precisa estar aqui.
 */
const CLAUDE_GUARD = [{ file: '.claude/settings.json', event: 'PreToolUse', tools: ['Bash', 'PowerShell'], script: '.claude/hooks/pre-tool-guard' }];
const GUARDS = {
  'private-project-claude-kit': CLAUDE_GUARD,
  'spec-driven-claude-kit': CLAUDE_GUARD,
  'spec-driven-codex-kit': [{ file: '.codex/hooks.json', event: 'PreToolUse', tools: ['Bash', 'PowerShell', 'run_command'], script: '.codex/hooks/pre-tool-guard' }],
  'spec-driven-gemini-kit': [
    { file: '.gemini/settings.json', event: 'BeforeTool', tools: ['run_shell_command'], script: '.gemini/hooks/pre-tool-guard' }, // Gemini CLI
    { file: '.agents/hooks.json', event: 'PreToolUse', tools: ['run_command'], script: '.gemini/hooks/pre-tool-guard' }, // Antigravity
    { file: '.gemini/hooks.json', event: 'PreToolUse', tools: ['run_command'], script: '.gemini/hooks/pre-tool-guard' }, // cópia da anterior
  ],
  'private-project-copilot-kit': 'só instala o aviso SessionStart em .github/hooks/; a trava não foi escrita para o Copilot',
  'spec-driven-copilot-kit': 'só instala o aviso SessionStart em .github/hooks/; a trava não foi escrita para o Copilot',
  'spec-driven-cursor-kit': 'não instala hooks; a trava não foi escrita para o Cursor',
};
for (const kit of KITS) if (!GUARDS[kit] || !GUARDS[kit].length) throw new Error(`${kit}: declare em GUARDS a trava de Git ou o motivo de não ter`);
const SHELLS = ['sh', 'ps1'];
const LANGS = ['pt-br', 'en'];
const STATES = ['nenhuma', 'so-memory', 'so-sdd', 'ambas'];
const HEADER = 'sha256\tsize\torigin\trel_path\tdest_rel_path';
const STAMP_STATES = ['planned', 'backed-up', 'merged', 'verified', 'retired', 'completed'];

// ---------------------------------------------------------------- argumentos
function parseArgs(argv) {
  const o = { keep: false, jobs: 3, only: 'todos' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--keep') o.keep = true;
    else if (a === '--kit') o.kit = next();
    else if (a === '--shell') o.shell = next();
    else if (a === '--lang') o.lang = next();
    else if (a === '--state') o.state = next();
    else if (a === '--only') o.only = next();
    else if (a === '--work-dir') o.workDir = next();
    else if (a === '--jobs') o.jobs = Math.max(1, parseInt(next(), 10) || 1);
    else if (a === '--out') o.out = next();
    else if (a === '--root') o.root = next();
    else if (a === '--comp-kits') o.compKits = next();
    else if (a === '--only-case') o.onlyCase = next();
    else if (a === '--help' || a === '-h') o.help = true;
    else { console.error('Argumento desconhecido: ' + a); process.exit(1); }
  }
  return o;
}
const opts = parseArgs(process.argv.slice(2));
if (opts.help) {
  console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0]);
  process.exit(0);
}
function checkFilter(name, value, allowed) {
  if (value && !allowed.includes(value)) {
    console.error(`Valor inválido para --${name}: ${value}. Use: ${allowed.join(', ')}`);
    process.exit(1);
  }
}
checkFilter('kit', opts.kit, KITS);
checkFilter('shell', opts.shell, SHELLS);
const NO_PS1 = !opts.shell && process.platform !== 'win32';
if (NO_PS1) opts.shell = 'sh';
checkFilter('lang', opts.lang, LANGS);
checkFilter('state', opts.state, STATES);
checkFilter('only', opts.only, ['matriz', 'complementares', 'todos']);

const ROOT = path.resolve(opts.root || path.join(__dirname, '..', '..'));
const FIX = path.join(__dirname, 'fixtures', 'installers-memory');
const WORK = path.resolve(opts.workDir || fs.mkdtempSync(path.join(os.tmpdir(), 'mdd-installers-')));
fs.mkdirSync(WORK, { recursive: true });

// ---------------------------------------------------------------- utilidades de arquivo
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
function walk(dir, base = dir, out = []) {
  let ents;
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of ents) {
    const full = path.join(dir, e.name);
    const rel = path.relative(base, full).split(path.sep).join('/');
    let st;
    try { st = fs.lstatSync(full); } catch { continue; }
    if (st.isSymbolicLink()) out.push({ rel, kind: 'link', full });
    else if (st.isDirectory()) { out.push({ rel, kind: 'dir', full }); walk(full, base, out); }
    else out.push({ rel, kind: 'file', full });
  }
  return out;
}
/** Mapa rel -> hash (arquivos), 'dir' (pastas) ou 'link'. */
function snapshot(dir) {
  const m = new Map();
  for (const e of walk(dir)) {
    if (e.kind === 'file') m.set(e.rel, sha(fs.readFileSync(e.full)));
    else m.set(e.rel, e.kind);
  }
  return m;
}
function files(dir) {
  const m = new Map();
  for (const e of walk(dir)) if (e.kind === 'file') m.set(e.rel, sha(fs.readFileSync(e.full)));
  return m;
}
function diffSnap(a, b) {
  const d = [];
  for (const [k, v] of a) { if (!b.has(k)) d.push('removido: ' + k); else if (b.get(k) !== v) d.push('alterado: ' + k); }
  for (const k of b.keys()) if (!a.has(k)) d.push('novo: ' + k);
  return d;
}
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}
const write = (root, rel, text) => {
  const f = path.join(root, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
};
const exists = (p) => { try { fs.lstatSync(p); return true; } catch { return false; } };
const rmrf = (p) => { try { fs.rmSync(p, { recursive: true, force: true, maxRetries: 3 }); } catch { /* ignora */ } };

// ---------------------------------------------------------------- semeadura
const ENTRYPOINTS = ['CLAUDE.md', 'AGENTS.md', 'GEMINI.md', '.github/copilot-instructions.md'];
function seed(root, state) {
  rmrf(root);
  fs.mkdirSync(root, { recursive: true });
  if (state === 'so-memory' || state === 'ambas') copyDir(path.join(FIX, 'memory-base'), path.join(root, 'memory'));
  if (state === 'so-sdd' || state === 'ambas') {
    copyDir(path.join(FIX, 'sdd-base'), path.join(root, 'sdd'));
    // binário determinístico, inclusive bytes fora de UTF-8
    fs.mkdirSync(path.join(root, 'sdd', 'assets'), { recursive: true });
    fs.writeFileSync(path.join(root, 'sdd', 'assets', 'blob.bin'), Buffer.from([0, 255, 254, 1, 2, 128, 129, 0, 10, 13, 10, 200, 201, 0, 0]));
    copyDir(path.join(FIX, 'entrypoints'), root);
  }
}

// ---------------------------------------------------------------- execução dos instaladores
const GIT_BASH = ['C:/Program Files/Git/bin/bash.exe', 'C:/Program Files (x86)/Git/bin/bash.exe'].find(exists) || 'bash';
const PS_FLAG = { '--force': '-Force', '--dry-run': '-DryRun', '--migrate-sdd': '-MigrateSdd' };

/** Algum caminho do PSModulePath é o de módulos do pwsh 7 (tem o Microsoft.PowerShell.Utility da edição Core). */
function hasPwshModules() {
  const value = Object.entries(process.env).filter(([k]) => k.toLowerCase() === 'psmodulepath').map(([, v]) => v).join(';');
  return value.split(';').some((dir) => {
    try { return /CompatiblePSEditions\s*=\s*@\(\s*["']Core["']\s*\)/.test(fs.readFileSync(path.join(dir, 'Microsoft.PowerShell.Utility', 'Microsoft.PowerShell.Utility.psd1'), 'utf8')); } catch { return false; }
  });
}

function runInstaller(kit, shell, target, args, extraEnv) {
  const env = Object.assign({}, process.env, extraEnv || {});
  return new Promise((resolve) => {
    let cmd, argv;
    if (shell === 'sh') {
      cmd = GIT_BASH;
      argv = [path.join(ROOT, 'scripts', `install-${kit}.sh`), target, ...args];
    } else {
      cmd = 'powershell.exe';
      // O ambiente vai como está: na CI, aberta pelo pwsh 7, o PSModulePath herdado prova que o instalador não depende dele.
      const psArgs = [];
      for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (PS_FLAG[a]) psArgs.push(PS_FLAG[a]);
        else if (a === '--language') { psArgs.push('-Language', args[++i]); }
        else if (a === '--agent-prefix') { psArgs.push('-AgentPrefix', args[++i]); }
        else psArgs.push(a);
      }
      argv = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File',
        path.join(ROOT, 'scripts', `install-${kit}.ps1`), '-TargetRepoPath', target, ...psArgs];
    }
    const child = spawn(cmd, argv, { env, windowsHide: true });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    const timer = setTimeout(() => { out += '\n[TIMEOUT 180s]'; child.kill(); }, 180000);
    child.on('error', (e) => { clearTimeout(timer); resolve({ code: -1, out: out + String(e) }); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ code: code === null ? -1 : code, out }); });
  });
}

// ---------------------------------------------------------------- verificações
const TOKEN = /(^|[\s"'(`=]|(?<!\.)\.\/)sdd\//m; // P4: início de linha, espaço, aspas, ( ` = ou ./ (nunca ../sdd/ nem project/sdd/)

function migrationDirs(root) {
  const base = path.join(root, '.mdd-migration');
  if (!exists(base)) return [];
  return fs.readdirSync(base).filter((n) => fs.statSync(path.join(base, n)).isDirectory()).sort();
}
function readState(root, stamp) {
  const f = path.join(root, '.mdd-migration', stamp, 'state');
  return exists(f) ? fs.readFileSync(f, 'utf8').trim() : null;
}
function entrypointFiles(root) {
  const out = [];
  const add = (rel) => { if (exists(path.join(root, rel))) out.push(rel); };
  ENTRYPOINTS.forEach(add);
  // lista da etapa 5 ampliada (contrato §8 P2 e §9 I2): CODEX.md e .cursorrules entram como arquivos soltos
  for (const rel of ['CODEX.md', '.cursorrules', '.claude/settings.json', '.gemini/settings.json', '.gemini/styleguide.md', '.codex/hooks.json', '.gemini/hooks.json']) add(rel);
  for (const [dir] of [['.claude/rules'], ['.claude/agents'], ['.cursor/rules'], ['.cursor/agents'], ['.gemini/rules'], ['.gemini/agents'], ['.github/instructions'], ['.github/hooks'], ['.github/prompts'], ['.github/agents'], ['.codex']]) {
    for (const e of walk(path.join(root, dir), root)) {
      if (e.kind !== 'file') continue;
      if (dir === '.codex' && !/\.md$/i.test(e.rel)) continue;
      if (dir === '.codex' && /(^|\/)skills\//.test(e.rel)) continue;
      out.push(path.relative(root, e.full).split(path.sep).join('/'));
    }
  }
  return [...new Set(out)];
}
// Raiz do projeto na sintaxe de cada shell. Outro nome, sem o cifrão ou a sintaxe do outro shell não é a raiz:
// o caminho segue inteiro para a conferência e reprova.
const PROJECT_ROOT = {
  sh: /^\$(?:\{CLAUDE_PROJECT_DIR\}|CLAUDE_PROJECT_DIR)\//,
  ps1: /^\$(?:\{env:CLAUDE_PROJECT_DIR\}|env:CLAUDE_PROJECT_DIR)\//i,
};
/** Shell do trecho antes do caminho, na mesma linha do JSON: após `#>` (fim do comentário que esconde o bash) ou em chave do Windows, é PowerShell. */
const shellOf = (line) => (/#>|"(?:commandWindows|powershell)"\s*:/.test(line) ? 'ps1' : 'sh');
/** Hooks instalados: cada caminho de script deve existir; nenhum token sdd/; ao menos um resolve memory. */
function checkHooks(root) {
  const fails = [];
  const cfgs = [];
  for (const rel of ['.claude/settings.json', '.gemini/settings.json', '.codex/hooks.json', '.gemini/hooks.json', '.agents/hooks.json']) if (exists(path.join(root, rel))) cfgs.push(rel);
  for (const e of walk(path.join(root, '.github', 'hooks'), root)) if (e.kind === 'file' && /\.json$/i.test(e.rel)) cfgs.push(path.relative(root, e.full).split(path.sep).join('/'));
  let scripts = 0, mentionMemory = 0;
  const seen = new Set();
  for (const rel of cfgs) {
    const txt = fs.readFileSync(path.join(root, rel), 'utf8');
    if (TOKEN.test(txt)) fails.push(`hook ${rel} ainda referencia sdd/`);
    if (/memory\//.test(txt)) mentionMemory++; // P5: comando embutido conta
    const re = /(?:\$\{?env:)?[\w${}.\\\/-]+\.(?:sh|ps1|py|cjs|mjs|js)\b/g;
    let m;
    while ((m = re.exec(txt))) {
      let p = m[0].replace(/\\\\/g, '/').replace(/\\/g, '/');
      if (p.startsWith('~') || /^[A-Za-z]:\//.test(p) || p.startsWith('/')) continue;
      p = p.replace(PROJECT_ROOT[shellOf(txt.slice(txt.lastIndexOf('\n', m.index) + 1, m.index))], '').replace(/^\.\//, '');
      if (seen.has(rel + '|' + p)) continue;
      seen.add(rel + '|' + p);
      const full = path.join(root, p);
      scripts++;
      if (!exists(full)) { fails.push(`hook ${rel} aponta para arquivo inexistente: ${p}`); continue; }
      const body = fs.readFileSync(full, 'utf8');
      if (TOKEN.test(body)) fails.push(`script de hook ${p} ainda referencia sdd/`);
      if (/memory/.test(body)) mentionMemory++;
    }
  }
  if ((scripts > 0 || cfgs.length > 0) && mentionMemory === 0) fails.push('nenhum script de hook resolve memory/');
  return { fails, scripts, cfgs: cfgs.length };
}
/** Trava de Git declarada em GUARDS: registrada no evento, para cada ferramenta, com os dois scripts instalados. */
function checkGuard(root, kit) {
  const guard = GUARDS[kit];
  if (typeof guard === 'string') { // sem trava: se ela passar a existir, a declaração precisa mudar
    return walk(root).filter((e) => e.kind === 'file' && /(^|\/)pre-tool-guard\.(sh|ps1)$/.test(e.rel)).map((e) => `${e.rel} instalado, mas GUARDS declara o kit sem trava`);
  }
  const fails = [];
  for (const { file, event, tools, script } of guard) {
    let json;
    try { json = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8').replace(/^\uFEFF/, '')); } catch (e) { fails.push(`trava ausente: ${file} não foi lido (${e.message})`); continue; }
    // { hooks: { evento: [...] } } ou, no Antigravity, { nome: { evento: [...] } }.
    const groups = Object.values(json).filter((h) => h && h.enabled !== false && Array.isArray(h[event])).flatMap((h) => h[event]);
    for (const tool of tools) {
      const hooks = groups.filter((g) => !g.matcher || g.matcher === '*' || new RegExp(`^(?:${g.matcher})$`).test(tool)).flatMap((g) => g.hooks || []);
      const lines = hooks.filter((h) => h.type === 'command').map((h) => [h.command, h.commandWindows].join('\n'));
      if (!lines.some((l) => l.includes(`${script}.ps1`) && l.includes(`${script}.sh`))) fails.push(`trava ausente: ${file} não registra ${script}.{ps1,sh} em ${event} para ${tool}`);
    }
    for (const ext of ['ps1', 'sh']) if (!exists(path.join(root, `${script}.${ext}`))) fails.push(`trava ausente: ${script}.${ext} não foi instalado`);
  }
  return [...new Set(fails)];
}
function linksOk(root, relFile, depth = 0, seen = new Set()) {
  const fails = [];
  const full = path.join(root, relFile);
  if (!exists(full) || seen.has(relFile)) return fails;
  seen.add(relFile);
  const txt = fs.readFileSync(full, 'utf8');
  const re = /\]\(([^)#\s]+)(?:#[^)]*)?\)/g;
  let m;
  while ((m = re.exec(txt))) {
    const link = m[1];
    if (/^[a-z]+:/i.test(link) || link.startsWith('/')) continue;
    const target = path.normalize(path.join(path.dirname(full), decodeURIComponent(link)));
    if (!exists(target)) { fails.push(`link quebrado em ${relFile}: ${link}`); continue; }
    if (depth < 1 && /\.md$/i.test(target) && fs.statSync(target).isFile()) {
      fails.push(...linksOk(root, path.relative(root, target).split(path.sep).join('/'), depth + 1, seen));
    }
  }
  return fails;
}
/** Memória pré-existente + inventário sdd devem estar em memory/ pelo mesmo hash. */
function inventoryFails(root, preSdd, preMem) {
  const fails = [];
  const mem = files(path.join(root, 'memory'));
  for (const [rel, h] of preSdd) if (mem.get(rel) !== h) fails.push(`memory/${rel} ausente ou com hash diferente (origem sdd)`);
  for (const [rel, h] of preMem) if (mem.get(rel) !== h) fails.push(`memory/${rel} ausente ou com hash diferente (origem memory)`);
  return fails;
}
function verifyMigrated(root, pre, o = {}) {
  const fails = [];
  if (exists(path.join(root, 'sdd'))) fails.push('sdd/ ainda existe na raiz');
  if (!exists(path.join(root, 'memory'))) { fails.push('memory/ ausente'); return fails; }
  fails.push(...inventoryFails(root, pre.sdd, pre.mem));
  const dirs = migrationDirs(root);
  if (!dirs.length) fails.push('.mdd-migration/ ausente');
  else {
    const stamp = dirs[dirs.length - 1];
    const st = readState(root, stamp);
    if (st !== 'completed') fails.push(`state = ${st} (esperado completed)`);
    const mf = path.join(root, '.mdd-migration', stamp, 'manifest-before.tsv');
    if (!exists(mf)) fails.push('manifest-before.tsv ausente');
    else {
      const raw = fs.readFileSync(mf);
      if (raw[0] === 0xEF && raw[1] === 0xBB) fails.push('manifest com BOM');
      if (raw.includes(13)) fails.push('manifest com CR (esperado LF)');
      if (raw.toString('utf8').split('\n')[0] !== HEADER) fails.push('cabeçalho do manifesto diferente do contrato');
    }
    if (!exists(path.join(root, '.mdd-migration', stamp, 'manifest-after.tsv'))) fails.push('manifest-after.tsv ausente');
    const copy = files(path.join(root, '.mdd-migration', stamp, 'sdd'));
    for (const [rel, h] of pre.sdd) if (copy.get(rel) !== h) fails.push(`recuperação sem cópia íntegra de sdd/${rel}`);
    if (!o.skipEntrypointsTsv && !exists(path.join(root, '.mdd-migration', stamp, 'entrypoints.tsv'))) fails.push('entrypoints.tsv ausente');
  }
  for (const rel of entrypointFiles(root)) {
    if (TOKEN.test(fs.readFileSync(path.join(root, rel), 'utf8'))) fails.push(`ponto de entrada ainda contém sdd/: ${rel}`);
  }
  // prosa e nomes que não são caminho devem permanecer
  const claude = path.join(root, 'CLAUDE.md');
  if (pre.seededEntrypoints && exists(claude)) {
    const t = fs.readFileSync(claude, 'utf8');
    if (!/start-sdd-slice/.test(t) || !/SDD em prosa/.test(t)) fails.push('CLAUDE.md perdeu start-sdd-slice/SDD em prosa');
    if (!/memory\/README\.md/.test(t)) fails.push('CLAUDE.md não passou a apontar para memory/README.md');
  }
  const hooks = checkHooks(root);
  fails.push(...hooks.fails);
  fails.push(...linksOk(root, 'memory/human-requests/CURRENT.md'));
  for (const rel of ['memory/human-requests/CURRENT.md']) if (!exists(path.join(root, rel))) fails.push(rel + ' ausente');
  return fails;
}
function verifyFresh(root) {
  const fails = [];
  if (exists(path.join(root, 'sdd'))) fails.push('sdd/ criado na raiz');
  for (const rel of ['memory/human-requests/CURRENT.md', 'memory/human-requests/req-000.md', 'memory/README.md']) {
    if (!exists(path.join(root, rel))) fails.push(rel + ' ausente');
  }
  const outside = [...snapshot(root).keys()].filter((k) => !k.startsWith('memory') && !k.startsWith('.mdd-migration'));
  if (!outside.length) fails.push('nenhum arquivo do kit instalado fora de memory/');
  fails.push(...checkHooks(root).fails);
  for (const rel of entrypointFiles(root)) {
    if (TOKEN.test(fs.readFileSync(path.join(root, rel), 'utf8'))) fails.push(`arquivo instalado contém o token sdd/: ${rel}`);
  }
  return fails;
}

// ---------------------------------------------------------------- matriz
async function matrixCase(kit, shell, lang, state) {
  const root = path.join(WORK, 'matriz', `${kit}-${shell}-${lang}-${state}`);
  const logs = [];
  const fails = [];
  const run = async (label, args, env) => {
    const r = await runInstaller(kit, shell, root, ['--language', lang, ...args], env);
    logs.push(`--- ${label}: ${args.join(' ') || '(sem flags)'} => exit ${r.code}\n${r.out}`);
    return r;
  };
  seed(root, state);
  const hasSdd = state === 'so-sdd' || state === 'ambas';
  const pre = {
    sdd: files(path.join(root, 'sdd')),
    mem: files(path.join(root, 'memory')),
    seededEntrypoints: hasSdd,
  };
  const before = snapshot(root);

  let r = await run('dry-run', ['--dry-run']);
  if (r.code !== 0) fails.push(`--dry-run saiu ${r.code} (esperado 0)`);
  fails.push(...diffSnap(before, snapshot(root)).map((d) => 'dry-run mutou: ' + d));

  let args;
  if (hasSdd) {
    r = await run('sem --migrate-sdd', []);
    if (r.code !== 3) fails.push(`sem --migrate-sdd saiu ${r.code} (esperado 3)`);
    fails.push(...diffSnap(before, snapshot(root)).map((d) => 'saída 3 mutou: ' + d));
    args = ['--migrate-sdd'];
    r = await run('migração', args);
    if (r.code !== 0) fails.push(`migração saiu ${r.code} (esperado 0)`);
    else fails.push(...verifyMigrated(root, pre));
  } else {
    args = [];
    r = await run('instalação', args);
    if (r.code !== 0) fails.push(`instalação saiu ${r.code} (esperado 0)`);
    else {
      if (state === 'nenhuma') fails.push(...verifyFresh(root));
      else {
        if (exists(path.join(root, 'sdd'))) fails.push('sdd/ criado ao lado de memory/');
        const mem = files(path.join(root, 'memory'));
        for (const [rel, h] of pre.mem) if (mem.get(rel) !== h) fails.push(`memória alterada: ${rel}`);
        for (const k of mem.keys()) if (!pre.mem.has(k)) fails.push(`arquivo novo dentro de memory/ preservada: ${k}`);
        fails.push(...checkHooks(root).fails);
      }
    }
  }
  if (r.code === 0) fails.push(...checkGuard(root, kit));
  // idempotência: só vale se a primeira instalação funcionou
  if (!fails.length) {
    const afterFirst = files(path.join(root, 'memory'));
    const r2 = await run('repetição (idempotência)', args);
    if (r2.code !== 0) fails.push(`repetição saiu ${r2.code} (esperado 0)`);
    fails.push(...diffSnap(afterFirst, files(path.join(root, 'memory'))).map((d) => 'repetição mudou a memória: ' + d));
    if (exists(path.join(root, 'sdd'))) fails.push('repetição recriou sdd/');
  }
  return finish(root, logs, fails, { kit, shell, lang, state });
}

/** Falhas de um caso e o fim do log dele: na CI, a pasta de trabalho some com o job. */
function sayFailures(say, r) {
  if (!r.fails.length) return;
  for (const f of r.fails.slice(0, 8)) say(`    - ${f}`);
  if (r.fails.length > 8) say(`    - (+${r.fails.length - 8} falhas; ver ${r.log})`);
  const text = fs.readFileSync(r.log, 'utf8').split('\n== FALHAS ==')[0].trimEnd().split('\n');
  for (const line of text.slice(-12)) say(`    | ${line.trimEnd()}`);
}

function finish(root, logs, fails, meta) {
  const name = meta.id ? `${meta.id}-${meta.shell}-${meta.kit}` : path.basename(root);
  const logFile = path.join(WORK, 'logs', name + '.log');
  fs.mkdirSync(path.dirname(logFile), { recursive: true });
  fs.writeFileSync(logFile, logs.join('\n') + '\n\n== FALHAS ==\n' + fails.join('\n') + '\n');
  if (!opts.keep && !fails.length) rmrf(root);
  return Object.assign({ status: fails.length ? 'FALHOU' : 'APROVADO', fails, log: logFile }, meta);
}

// ---------------------------------------------------------------- complementares
// Complementares rodam em 3 kits por padrão (--kit escolhe um; --comp-kits all roda os 7). Justificativa: os
// instaladores de cada shell compartilham a mesma biblioteca (mdd-memory.sh / mdd-memory.ps1), então a lógica de
// memória é a mesma nos 7; os 3 kits cobrem as duas famílias (private-project e spec-driven) e três pastas de
// topo distintas (.claude, .cursor, .github) para a prova de junção em pasta do kit. A matriz de 112 cobre todos os 7.
const COMP_KITS = opts.kit ? [opts.kit] : opts.compKits === 'all' ? KITS : ['spec-driven-claude-kit', 'spec-driven-cursor-kit', 'private-project-copilot-kit'];
function notRun(why) { return { skip: why }; }

function canSymlink(base) {
  const probe = path.join(base, '.probe-' + process.pid);
  try {
    fs.mkdirSync(probe, { recursive: true });
    fs.writeFileSync(path.join(probe, 'alvo.txt'), 'x');
    fs.symlinkSync(path.join(probe, 'alvo.txt'), path.join(probe, 'link.txt'), 'file');
    return { kind: 'file' };
  } catch (e1) {
    try {
      fs.mkdirSync(path.join(probe, 'dir'), { recursive: true });
      fs.symlinkSync(path.join(probe, 'dir'), path.join(probe, 'jlink'), 'junction');
      return { kind: 'junction' };
    } catch (e2) {
      return { error: `${e1.code || e1.message}; junção: ${e2.code || e2.message}` };
    }
  } finally { rmrf(probe); }
}

function complementCases() {
  const C = [];
  const sddPlus = (root) => seed(root, 'so-sdd');
  const noWrite = async (ctx, expected, args, label, mutate) => {
    const root = ctx.root;
    const before = snapshot(root);
    const r = await ctx.run(label, args);
    if (r.code !== expected) ctx.fail(`saiu ${r.code} (esperado ${expected})`);
    for (const d of diffSnap(before, snapshot(root))) ctx.fail('escreveu no destino: ' + d);
    return r;
  };
  const conflict = (id, desc, setup, pattern) => C.push({ id, desc, async fn(ctx) {
    seed(ctx.root, 'ambas');
    setup(ctx.root);
    const r1 = await noWrite(ctx, 4, ['--migrate-sdd'], 'migrar');
    await noWrite(ctx, 4, ['--dry-run'], 'dry-run');
    await noWrite(ctx, 4, ['--migrate-sdd', '--force'], 'migrar com --force (não decide conflito)');
    if (pattern && !pattern.test(r1.out)) ctx.fail('mensagem não cita o conflito esperado: ' + pattern);
    if (!/mova|renomei|move|rename/i.test(r1.out)) ctx.fail('mensagem não diz como resolver (mova/renomeie)');
  } });

  conflict('colisao-conteudo', 'mesmo caminho, conteúdo diferente',
    (r) => write(r, 'sdd/decisions/DECISION-LOG.md', 'versão A\n') || write(r, 'memory/decisions/DECISION-LOG.md', 'versão B\n'), /DECISION-LOG/);
  conflict('colisao-caixa', 'caminhos que diferem só por caixa',
    (r) => write(r, 'sdd/Notas.md', 'a\n') || write(r, 'memory/notas.md', 'b\n'), /notas/i);
  conflict('mesmo-id-frontmatter', 'mesmo id YAML em arquivos distintos',
    (r) => write(r, 'sdd/decisions/DEC-901.md', '---\nid: "DEC-901"\n---\n# A\n') || write(r, 'memory/decisions/DEC-901-outro.md', '---\nid: "DEC-901"\n---\n# B\n'), /DEC-901/);
  conflict('current-incompativel', 'CURRENT diferente nas duas árvores',
    (r) => write(r, 'sdd/human-requests/CURRENT.md', '# CURRENT\n- [REQ-900](req-900.md)\n') || write(r, 'memory/human-requests/CURRENT.md', '# CURRENT\n- [REQ-901](req-901.md)\n'), /CURRENT/);

  C.push({ id: 'duplicata-identica', desc: 'mesmo arquivo nas duas árvores: uma cópia, duas origens', async fn(ctx) {
    seed(ctx.root, 'ambas');
    const r = await ctx.run('migrar', ['--migrate-sdd']);
    if (r.code !== 0) return ctx.fail(`saiu ${r.code} (esperado 0)`);
    const pre = { sdd: files(path.join(FIX, 'sdd-base')), mem: files(path.join(FIX, 'memory-base')) };
    const stamp = migrationDirs(ctx.root).pop();
    const mf = path.join(ctx.root, '.mdd-migration', stamp || '', 'manifest-before.tsv');
    if (!exists(mf)) return ctx.fail('manifest-before.tsv ausente');
    const lines = fs.readFileSync(mf, 'utf8').split('\n').filter(Boolean);
    const dup = lines.filter((l) => l.split('\t')[3] === 'README.md');
    if (dup.length !== 1) ctx.fail(`README.md duplicado deveria ter 1 linha no manifesto, tem ${dup.length}`);
    else if (dup[0].split('\t')[2] !== 'sdd+memory') ctx.fail('origem do README.md deveria ser sdd+memory: ' + dup[0]);
    if (!exists(path.join(ctx.root, 'memory', 'README.md'))) ctx.fail('memory/README.md ausente');
    ctx.fails.push(...inventoryFails(ctx.root, pre.sdd, pre.mem));
  } });

  C.push({ id: 'ocultos-e-binario', desc: 'arquivos ocultos e binário preservados por hash', async fn(ctx) {
    seed(ctx.root, 'so-sdd');
    write(ctx.root, 'sdd/.secreto/.env.exemplo', 'CHAVE=nao-e-segredo\n');
    write(ctx.root, 'sdd/.gitkeep', '');
    const pre = { sdd: files(path.join(ctx.root, 'sdd')), mem: new Map() };
    const r = await ctx.run('migrar', ['--migrate-sdd']);
    if (r.code !== 0) return ctx.fail(`saiu ${r.code} (esperado 0)`);
    for (const rel of ['.oculto/nota.md', '.secreto/.env.exemplo', '.gitkeep', 'assets/blob.bin']) {
      if (!pre.sdd.has(rel)) ctx.fail('semente sem ' + rel);
    }
    ctx.fails.push(...inventoryFails(ctx.root, pre.sdd, pre.mem));
  } });

  C.push({ id: 'link-simbolico', desc: 'link simbólico/junção em sdd/ (exit 2, sem escrita)', async fn(ctx) {
    const cap = canSymlink(WORK);
    if (cap.error) return ctx.skip('o sistema não permitiu criar link simbólico nem junção (' + cap.error + ')');
    seed(ctx.root, 'so-sdd');
    const alvo = path.join(ctx.root, '_alvo-externo');
    fs.mkdirSync(alvo, { recursive: true });
    fs.writeFileSync(path.join(alvo, 'x.md'), 'externo\n');
    if (cap.kind === 'file') fs.symlinkSync(path.join(alvo, 'x.md'), path.join(ctx.root, 'sdd', 'link.md'), 'file');
    else fs.symlinkSync(alvo, path.join(ctx.root, 'sdd', 'atalho'), 'junction');
    await noWrite(ctx, 2, ['--migrate-sdd'], `migrar com ${cap.kind === 'file' ? 'link simbólico' : 'junção'}`);
    await noWrite(ctx, 2, ['--dry-run'], 'dry-run');
  } });

  C.push({ id: 'memory-como-arquivo', desc: 'memory é arquivo (exit 2, sem escrita)', async fn(ctx) {
    seed(ctx.root, 'so-sdd');
    write(ctx.root, 'memory', 'sou um arquivo\n');
    await noWrite(ctx, 2, ['--migrate-sdd'], 'migrar');
    await noWrite(ctx, 2, [], 'sem flags');
  } });
  C.push({ id: 'sdd-como-arquivo', desc: 'sdd é arquivo (exit 2, sem escrita)', async fn(ctx) {
    seed(ctx.root, 'so-memory');
    write(ctx.root, 'sdd', 'sou um arquivo\n');
    await noWrite(ctx, 2, ['--migrate-sdd'], 'migrar');
  } });
  C.push({ id: 'migration-como-arquivo', desc: '.mdd-migration ocupado por arquivo (exit 2, sem escrita)', async fn(ctx) {
    seed(ctx.root, 'so-sdd');
    write(ctx.root, '.mdd-migration', 'ocupado\n');
    await noWrite(ctx, 2, ['--migrate-sdd'], 'migrar');
  } });

  C.push({ id: 'memoria-vazia', desc: 'memory/ vazia preservada com aviso', async fn(ctx) {
    fs.mkdirSync(path.join(ctx.root, 'memory'), { recursive: true });
    const r = await ctx.run('instalar', []);
    if (r.code !== 0) return ctx.fail(`saiu ${r.code} (esperado 0)`);
    if (walk(path.join(ctx.root, 'memory')).length) ctx.fail('memory/ vazia recebeu arquivos');
    if (exists(path.join(ctx.root, 'sdd'))) ctx.fail('sdd/ criado');
    if (!/README|CURRENT|incomplet|incomplete|partial|parcial/i.test(r.out)) ctx.fail('sem aviso sobre estrutura incompleta');
  } });
  C.push({ id: 'memoria-parcial', desc: 'memory/ só com README preservada com aviso de CURRENT', async fn(ctx) {
    write(ctx.root, 'memory/README.md', '# parcial\n');
    const before = files(path.join(ctx.root, 'memory'));
    const r = await ctx.run('instalar', []);
    if (r.code !== 0) return ctx.fail(`saiu ${r.code} (esperado 0)`);
    ctx.fails.push(...diffSnap(before, files(path.join(ctx.root, 'memory'))).map((d) => 'memória parcial mudou: ' + d));
    if (exists(path.join(ctx.root, 'sdd'))) ctx.fail('sdd/ criado');
    if (!/CURRENT/i.test(r.out)) ctx.fail('sem aviso citando CURRENT');
  } });

  C.push({ id: 'caminho-com-espacos', desc: 'destino com espaços migra com sucesso', root: 'destino com espacos/projeto x', async fn(ctx) {
    seed(ctx.root, 'ambas');
    const pre = { sdd: files(path.join(ctx.root, 'sdd')), mem: files(path.join(ctx.root, 'memory')), seededEntrypoints: true };
    const r = await ctx.run('migrar', ['--migrate-sdd']);
    if (r.code !== 0) return ctx.fail(`saiu ${r.code} (esperado 0)`);
    ctx.fails.push(...verifyMigrated(ctx.root, pre));
  } });

  C.push({ id: 'force-nao-muda-memoria', desc: '--force não muda memória, não decide conflito e não autoriza retirada', async fn(ctx) {
    seed(ctx.root, 'so-memory');
    const mem = files(path.join(ctx.root, 'memory'));
    let r = await ctx.run('só memory --force', ['--force']);
    if (r.code !== 0) ctx.fail(`só memory --force saiu ${r.code} (esperado 0)`);
    ctx.fails.push(...diffSnap(mem, files(path.join(ctx.root, 'memory'))).map((d) => '--force mudou memória: ' + d));
    if (exists(path.join(ctx.root, 'sdd'))) ctx.fail('--force criou sdd/');
    seed(ctx.root, 'so-sdd');
    await noWrite(ctx, 3, ['--force'], 'sdd sem --migrate-sdd com --force');
  } });

  C.push({ id: 'skill-e-regra-locais', desc: 'skill local e regra personalizada preservadas (migração e só memory)', async fn(ctx) {
    for (const state of ['so-sdd', 'so-memory']) {
      seed(ctx.root, state);
      copyDir(path.join(FIX, 'custom'), ctx.root);
      const custom = files(path.join(ctx.root, '.claude'));
      const r = await ctx.run(state, state === 'so-sdd' ? ['--migrate-sdd'] : []);
      if (r.code !== 0) { ctx.fail(`${state} saiu ${r.code} (esperado 0)`); continue; }
      const after = files(path.join(ctx.root, '.claude'));
      for (const rel of ['rules/99-regra-personalizada.md', 'skills/minha-skill-local/SKILL.md']) {
        if (after.get(rel) !== custom.get(rel)) ctx.fail(`${state}: ${rel} alterado ou removido`);
      }
    }
  } });

  for (const st of STAMP_STATES) {
    C.push({ id: 'falha-em-' + st, desc: `MDD_MIGRATION_FAIL_AT=${st} e recuperação na repetição`, async fn(ctx) {
      seed(ctx.root, 'ambas');
      const pre = { sdd: files(path.join(ctx.root, 'sdd')), mem: files(path.join(ctx.root, 'memory')), seededEntrypoints: true };
      ctx.preTree = snapshot(ctx.root);
      const r1 = await ctx.run('falha induzida', ['--migrate-sdd'], { MDD_MIGRATION_FAIL_AT: st });
      if (st === 'completed') {
        // aborta após completed: a migração já terminou; a saída não precisa ser 5, mas deve ser não zero
        if (r1.code === 0) ctx.fail('falha induzida em completed saiu 0');
      } else if (r1.code !== 5) ctx.fail(`falha induzida saiu ${r1.code} (esperado 5)`);
      const dirs = migrationDirs(ctx.root);
      if (!dirs.length) ctx.fail('sem .mdd-migration/ após a falha (sem recuperação)');
      else {
        const s = readState(ctx.root, dirs[dirs.length - 1]);
        if (s !== st) ctx.fail(`state após a falha = ${s} (esperado ${st}, "sem limpar")`);
      }
      if (st !== 'completed') {
        // restauração isolada: sem --migrate-sdd o instalador restaura o pendente e sai com 3; a árvore volta ao que era
        const before = ctx.preTree;
        const rr = await ctx.run('restauração sem --migrate-sdd', []);
        if (rr.code !== 3) ctx.fail(`restauração sem --migrate-sdd saiu ${rr.code} (esperado 3)`);
        const now = snapshot(ctx.root);
        for (const k of [...now.keys()]) if (k === '.mdd-migration' || k.startsWith('.mdd-migration/')) now.delete(k);
        for (const d of diffSnap(before, now)) ctx.fail('árvore restaurada difere da original: ' + d);
        const stale = migrationDirs(ctx.root).filter((d) => !['completed', 'restored'].includes(readState(ctx.root, d)));
        if (stale.length) ctx.fail('carimbo ainda pendente após restaurar: ' + stale.join(', '));
      }
      const r2 = await ctx.run('repetição sem falha', ['--migrate-sdd']);
      if (r2.code !== 0) return ctx.fail(`repetição saiu ${r2.code} (esperado 0)`);
      ctx.fails.push(...verifyMigrated(ctx.root, pre));
      const incomplete = migrationDirs(ctx.root).filter((d) => !['completed', 'restored'].includes(readState(ctx.root, d)));
      if (incomplete.length) ctx.fail('sobrou migração não concluída: ' + incomplete.join(', '));
    } });
  }

  // ---- rodada 4 (parecer D): I1, I3, caixa não ASCII, BOM, ID maiúsculo, Archive, dois carimbos incompletos
  C.push({ id: 'i1-carimbo-sem-state', desc: 'carimbo sem state e memory/ preexistente: restauração não move nada e a migração conclui', async fn(ctx) {
    seed(ctx.root, 'ambas');
    const pre = { sdd: files(path.join(ctx.root, 'sdd')), mem: files(path.join(ctx.root, 'memory')), seededEntrypoints: true };
    fs.mkdirSync(path.join(ctx.root, '.mdd-migration', '20260101T000000Z'), { recursive: true });
    const r = await ctx.run('migrar com carimbo sem state', ['--migrate-sdd']);
    if (r.code !== 0) return ctx.fail(`saiu ${r.code} (esperado 0)`);
    const old = readState(ctx.root, '20260101T000000Z');
    if (old !== 'restored') ctx.fail(`carimbo antigo = ${old} (esperado restored)`);
    ctx.fails.push(...verifyMigrated(ctx.root, pre));
  } });
  C.push({ id: 'i1-carimbo-state-vazio', desc: 'carimbo com state vazio é tratado como planned', async fn(ctx) {
    seed(ctx.root, 'ambas');
    const pre = { sdd: files(path.join(ctx.root, 'sdd')), mem: files(path.join(ctx.root, 'memory')), seededEntrypoints: true };
    write(ctx.root, '.mdd-migration/20260101T000000Z/state', '');
    const r = await ctx.run('migrar com state vazio', ['--migrate-sdd']);
    if (r.code !== 0) return ctx.fail(`saiu ${r.code} (esperado 0)`);
    const old = readState(ctx.root, '20260101T000000Z');
    if (old !== 'restored') ctx.fail(`carimbo antigo = ${old} (esperado restored)`);
    ctx.fails.push(...verifyMigrated(ctx.root, pre));
  } });

  C.push({ id: 'i3-pasta-do-kit-como-juncao', desc: 'pasta do kit (.claude/.cursor/.github/...) é junção para fora: exit 2 e arquivo externo intacto', async fn(ctx) {
    const cap = canSymlink(WORK);
    if (cap.error) return ctx.skip('sem permissão para criar link/junção (' + cap.error + ')');
    const top = ctx.kit.includes('claude') ? '.claude' : ctx.kit.includes('cursor') ? '.cursor' : ctx.kit.includes('gemini') ? '.gemini' : ctx.kit.includes('codex') ? '.codex' : '.github';
    seed(ctx.root, 'so-sdd');
    const ext = path.join(path.dirname(ctx.root), 'externo');
    fs.mkdirSync(ext, { recursive: true });
    fs.writeFileSync(path.join(ext, 'sentinela.txt'), 'nao tocar\n');
    rmrf(path.join(ctx.root, top)); // a fixture de entrypoints já cria .github/: remove a pasta do destino descartável antes da junção
    fs.symlinkSync(ext, path.join(ctx.root, top), 'junction');
    const extBefore = snapshot(ext);
    const before = snapshot(ctx.root);
    for (const args of [['--migrate-sdd'], []]) {
      const r = await ctx.run(`${top} como junção ${args.join(' ')}`, args);
      if (r.code !== 2) ctx.fail(`saiu ${r.code} (esperado 2) com args [${args.join(' ')}]`);
    }
    for (const d of diffSnap(extBefore, snapshot(ext))) ctx.fail('arquivo externo alterado: ' + d);
    for (const d of diffSnap(before, snapshot(ctx.root))) ctx.fail('escreveu no destino: ' + d);
  } });

  C.push({ id: 'caixa-nao-ascii', desc: 'Ação.md em sdd e AÇÃO.md em memory: exit 4', async fn(ctx) {
    seed(ctx.root, 'ambas');
    write(ctx.root, 'sdd/notas/Ação.md', 'a\n');
    write(ctx.root, 'memory/notas/AÇÃO.md', 'b\n');
    await noWrite(ctx, 4, ['--migrate-sdd'], 'migrar');
    await noWrite(ctx, 4, ['--dry-run'], 'dry-run');
  } });
  C.push({ id: 'id-com-bom-e-crlf', desc: 'frontmatter com BOM e CRLF conta para conflito de id (exit 4)', async fn(ctx) {
    seed(ctx.root, 'ambas');
    fs.mkdirSync(path.join(ctx.root, 'sdd/decisions'), { recursive: true });
    fs.writeFileSync(path.join(ctx.root, 'sdd/decisions/DEC-902.md'), '﻿---\r\nid: DEC-902\r\n---\r\n# A\r\n');
    write(ctx.root, 'memory/decisions/DEC-902-outro.md', '---\nid: DEC-902\n---\n# B\n');
    await noWrite(ctx, 4, ['--migrate-sdd'], 'migrar');
  } });
  C.push({ id: 'id-maiusculo-nao-conflita', desc: 'chave ID: maiúscula não é frontmatter id: (sem conflito)', async fn(ctx) {
    seed(ctx.root, 'ambas');
    write(ctx.root, 'sdd/decisions/DEC-903.md', '---\nID: DEC-903\n---\n# A\n');
    write(ctx.root, 'memory/decisions/DEC-903-outro.md', '---\nID: DEC-903\n---\n# B\n');
    const pre = { sdd: files(path.join(ctx.root, 'sdd')), mem: files(path.join(ctx.root, 'memory')), seededEntrypoints: true };
    const r = await ctx.run('migrar', ['--migrate-sdd']);
    if (r.code !== 0) return ctx.fail(`saiu ${r.code} (esperado 0)`);
    ctx.fails.push(...verifyMigrated(ctx.root, pre));
  } });
  C.push({ id: 'archive-excluido-do-id', desc: 'mesmo id com Archive/ só em sdd: excluído da checagem de id (exit 0)', async fn(ctx) {
    seed(ctx.root, 'ambas');
    // Archive/ só de um lado (não depende da fusão Archive/ x archive/, que agora é conflito de caixa de pasta)
    write(ctx.root, 'sdd/Archive/x.md', '---\nid: DEC-904\n---\n# A\n');
    write(ctx.root, 'memory/notas/y.md', '---\nid: DEC-904\n---\n# B\n');
    const pre = { sdd: files(path.join(ctx.root, 'sdd')), mem: files(path.join(ctx.root, 'memory')), seededEntrypoints: true };
    const r = await ctx.run('migrar', ['--migrate-sdd']);
    if (r.code !== 0) return ctx.fail(`saiu ${r.code} (esperado 0, sem conflito de id)`);
    ctx.fails.push(...verifyMigrated(ctx.root, pre));
  } });
  C.push({ id: 'caixa-de-pasta', desc: 'sdd/Docs/a.md contra memory/docs/b.md: pastas que diferem só na caixa são conflito (exit 4, sem escrita)', async fn(ctx) {
    seed(ctx.root, 'ambas');
    write(ctx.root, 'sdd/Docs/a.md', 'a\n');
    write(ctx.root, 'memory/docs/b.md', 'b\n');
    await noWrite(ctx, 4, ['--migrate-sdd'], 'migrar');
    await noWrite(ctx, 4, ['--dry-run'], 'dry-run');
  } });

  /*
   * dois-carimbos-incompletos (M-R2). Cenário em que a ORDEM importa:
   *  - carimbo ANTIGO (A): falha induzida em `merged`. memory/ já é a união M1 (inclui .oculto vindo de sdd/);
   *    A/memory-before guarda a memória original M0 (sem .oculto).
   *  - carimbo NOVO (B): fabricado como se uma segunda tentativa tivesse começado em cima da união: state=backed-up,
   *    B/memory-before = M1 (a memory/ já mesclada pelo antigo).
   *  Restaurando do mais NOVO para o mais ANTIGO: B devolve M1, depois A devolve M0 -> raiz final = original (certa).
   *  Restaurando do mais ANTIGO para o mais NOVO: A devolve M0, depois B devolve M1 -> raiz final = união (errada,
   *  com memory/.oculto). Logo o cenário discrimina. A raiz é conferida SEM --migrate-sdd (exit 3), contra a árvore original.
   */
  C.push({ id: 'dois-carimbos-incompletos', desc: 'dois carimbos pendentes (antigo merged, novo backed-up sobre a união): só a ordem novo->antigo deixa a raiz original', async fn(ctx) {
    seed(ctx.root, 'ambas');
    const pre = { sdd: files(path.join(ctx.root, 'sdd')), mem: files(path.join(ctx.root, 'memory')), seededEntrypoints: true };
    const original = snapshot(ctx.root);
    const r1 = await ctx.run('falha em merged (carimbo antigo)', ['--migrate-sdd'], { MDD_MIGRATION_FAIL_AT: 'merged' });
    if (r1.code !== 5) ctx.fail(`falha induzida saiu ${r1.code} (esperado 5)`);
    const dirs = migrationDirs(ctx.root);
    if (dirs.length !== 1) return ctx.fail('esperava 1 carimbo após a falha, há ' + dirs.length);
    const a = dirs[0];
    if (!exists(path.join(ctx.root, 'memory', '.oculto'))) return ctx.fail('pré-condição: memory/ deveria ser a união (com .oculto) em merged; cenário não discrimina');
    const m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/.exec(a);
    const b = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6] + 1)).toISOString().replace(/[-:]|\.\d+/g, ''); // 1 s depois do antigo, antes do carimbo da migração final
    const bDir = path.join(ctx.root, '.mdd-migration', b);
    copyDir(path.join(ctx.root, '.mdd-migration', a), bDir);
    rmrf(path.join(bDir, 'memory-before'));
    copyDir(path.join(ctx.root, 'memory'), path.join(bDir, 'memory-before'));
    fs.writeFileSync(path.join(bDir, 'state'), 'backed-up\n');
    // prova de que o cenário discrimina: o último memory-before aplicado decide a raiz. Mais novo->antigo termina em A (M0, sem .oculto);
    // antigo->novo terminaria em B (M1, com .oculto).
    if (exists(path.join(ctx.root, '.mdd-migration', a, 'memory-before', '.oculto'))) ctx.fail('pré-condição: A/memory-before deveria ser a memória original (sem .oculto)');
    if (!exists(path.join(bDir, 'memory-before', '.oculto'))) ctx.fail('pré-condição: B/memory-before deveria ser a união (com .oculto)');
    const rr = await ctx.run('restauração sem --migrate-sdd (dois pendentes)', []);
    if (rr.code !== 3) ctx.fail(`restauração saiu ${rr.code} (esperado 3)`);
    const now = snapshot(ctx.root);
    for (const k of [...now.keys()]) if (k === '.mdd-migration' || k.startsWith('.mdd-migration/')) now.delete(k);
    for (const d of diffSnap(original, now)) ctx.fail('raiz restaurada difere da original (ordem errada?): ' + d);
    for (const d of [a, b]) { const s = readState(ctx.root, d); if (s !== 'restored') ctx.fail(`carimbo ${d} = ${s} (esperado restored)`); }
    const r2 = await ctx.run('migração final', ['--migrate-sdd']);
    if (r2.code !== 0) return ctx.fail(`migração final saiu ${r2.code} (esperado 0)`);
    ctx.fails.push(...verifyMigrated(ctx.root, pre));
  } });

  C.push({ id: 'trava-orfa', desc: '.mdd-migration/.lock manual: exit 2 sem escrita (inclusive dry-run), citando a trava; removida, restaura e conclui', async fn(ctx) {
    seed(ctx.root, 'ambas');
    const pre = { sdd: files(path.join(ctx.root, 'sdd')), mem: files(path.join(ctx.root, 'memory')), seededEntrypoints: true };
    const r1 = await ctx.run('falha em backed-up (deixa carimbo pendente)', ['--migrate-sdd'], { MDD_MIGRATION_FAIL_AT: 'backed-up' });
    if (r1.code !== 5) ctx.fail(`falha induzida saiu ${r1.code} (esperado 5)`);
    const lock = path.join(ctx.root, '.mdd-migration', '.lock');
    if (exists(lock)) ctx.fail('a trava não foi liberada após a falha induzida');
    rmrf(lock);
    fs.writeFileSync(lock, `pid=999999\nutc=${new Date().toISOString()}\n`);
    for (const [label, args] of [['migrar', ['--migrate-sdd']], ['dry-run', ['--dry-run']], ['sem flags', []]]) {
      const before = snapshot(ctx.root);
      const r = await ctx.run('com trava: ' + label, args);
      if (r.code !== 2) ctx.fail(`${label} saiu ${r.code} (esperado 2)`);
      if (!/\.lock/.test(r.out)) ctx.fail(`${label}: mensagem não cita a trava .lock`);
      for (const d of diffSnap(before, snapshot(ctx.root))) ctx.fail(`${label} escreveu com a trava presente: ${d}`);
    }
    rmrf(lock);
    const r2 = await ctx.run('trava removida: restaura e conclui', ['--migrate-sdd']);
    if (r2.code !== 0) return ctx.fail(`execução sem trava saiu ${r2.code} (esperado 0)`);
    ctx.fails.push(...verifyMigrated(ctx.root, pre));
    if (exists(lock)) ctx.fail('trava não liberada ao fim da execução');
  } });

  C.push({ id: 'm-r1-juncao-claude-no-kit-codex', once: true, desc: 'só memory/ e .claude como junção, kit Codex: exit 0 sem escrever em .claude', async fn(ctx) {
    const cap = canSymlink(WORK);
    if (cap.error) return ctx.skip('sem permissão para criar link/junção (' + cap.error + ')');
    seed(ctx.root, 'so-memory');
    const ext = path.join(path.dirname(ctx.root), 'externo');
    fs.mkdirSync(ext, { recursive: true });
    fs.writeFileSync(path.join(ext, 'sentinela.txt'), 'nao tocar\n');
    fs.symlinkSync(ext, path.join(ctx.root, '.claude'), 'junction');
    const extBefore = snapshot(ext);
    ctx.kit = 'spec-driven-codex-kit';
    const r = await ctx.run('kit Codex com .claude como junção', []);
    if (r.code !== 0) ctx.fail(`saiu ${r.code} (esperado 0)`);
    for (const d of diffSnap(extBefore, snapshot(ext))) ctx.fail('escreveu através de .claude: ' + d);
    if (!exists(path.join(ctx.root, '.codex'))) ctx.fail('kit Codex não instalou .codex');
  } });

  return C;
}

async function complementCase(c, shell, kit) {
  const root = path.join(WORK, 'complementares', `${c.id}-${shell}-${kit}`, c.root || 'alvo');
  fs.mkdirSync(root, { recursive: true });
  const logs = [];
  const ctx = {
    root, kit, fails: [], skipped: null,
    fail(m) { this.fails.push(m); },
    skip(m) { this.skipped = m; },
    async run(label, args, env) {
      const r = await runInstaller(ctx.kit, shell, root, ['--language', 'pt-br', ...args], env);
      logs.push(`--- ${label}: ${args.join(' ') || '(sem flags)'} => exit ${r.code}\n${r.out}`);
      return r;
    },
  };
  try { await c.fn(ctx); } catch (e) { ctx.fail('exceção do harness: ' + (e.stack || e)); }
  const res = finish(root, logs, ctx.fails, { id: c.id, desc: c.desc, shell, kit });
  if (ctx.skipped) { res.status = 'PULADO'; res.reason = ctx.skipped; }
  return res;
}

// ---------------------------------------------------------------- orquestração
async function pool(tasks, jobs, onDone) {
  const results = new Array(tasks.length);
  let next = 0;
  async function worker() {
    for (;;) {
      const i = next++;
      if (i >= tasks.length) return;
      results[i] = await tasks[i]();
      onDone(results[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(jobs, tasks.length) }, worker));
  return results;
}

async function main() {
  const lines = [];
  const say = (s) => { console.log(s); lines.push(s); };
  say(`# check-installers-memory · ${new Date().toISOString()}`);
  say(`raiz=${ROOT}`);
  say(`work-dir=${WORK}`);
  say(`bash=${GIT_BASH}`);
  // O pwsh 7 põe os próprios módulos no PSModulePath, e o processo filho os herda.
  if (process.platform === 'win32' && opts.shell !== 'sh' && !hasPwshModules()) {
    say('AVISO: esta rodada não foi iniciada do PowerShell 7 (pwsh). Ela não prova que os instaladores .ps1 funcionam com o PSModulePath herdado dele.');
  }
  if (NO_PS1) say('Instaladores .ps1 NÃO conferidos: exigem o Windows PowerShell. Rode também no Windows.');
  let all = [];

  if (opts.only !== 'complementares') {
    const tasks = [];
    for (const kit of KITS) for (const lang of LANGS) for (const shell of SHELLS) for (const state of STATES) {
      if (opts.kit && opts.kit !== kit) continue;
      if (opts.shell && opts.shell !== shell) continue;
      if (opts.lang && opts.lang !== lang) continue;
      if (opts.state && opts.state !== state) continue;
      tasks.push(() => matrixCase(kit, shell, lang, state));
    }
    say(`\n## Matriz (${tasks.length} combinações)\n`);
    say('kit\tidioma\tshell\testado\tresultado');
    const res = await pool(tasks, opts.jobs, (r) => console.error(`  [${r.status}] ${r.kit} ${r.lang} ${r.shell} ${r.state}`));
    for (const r of res) {
      say(`${r.kit}\t${r.lang}\t${r.shell}\t${r.state}\t${r.status}`);
      sayFailures(say, r);
    }
    all = all.concat(res.map((r) => ({ group: 'matriz', status: r.status })));
  }

  if (opts.only !== 'matriz') {
    const tasks = [];
    for (const shell of SHELLS) {
      if (opts.shell && opts.shell !== shell) continue;
      for (const kit of COMP_KITS) for (const c of complementCases()) {
        if (c.once && kit !== COMP_KITS[0]) continue;
        if (opts.onlyCase && !c.id.includes(opts.onlyCase)) continue;
        tasks.push(() => complementCase(c, shell, kit));
      }
    }
    say(`\n## Complementares (kits ${COMP_KITS.join(', ')}; pt-br; ${tasks.length} casos)\n`);
    say('caso\tkit\tshell\tresultado');
    const res = await pool(tasks, opts.jobs, (r) => console.error(`  [${r.status}] ${r.id} ${r.kit} ${r.shell}`));
    for (const r of res) {
      say(`${r.id}\t${r.kit}\t${r.shell}\t${r.status}${r.reason ? ' (' + r.reason + ')' : ''}\t${r.desc}`);
      sayFailures(say, r);
    }
    all = all.concat(res.map((r) => ({ group: 'complementares', status: r.status })));
  }

  const count = (g, s) => all.filter((r) => r.group === g && r.status === s).length;
  say('\n## Resumo');
  for (const g of ['matriz', 'complementares']) {
    const n = all.filter((r) => r.group === g).length;
    if (n) say(`${g}: ${n} casos · APROVADO ${count(g, 'APROVADO')} · FALHOU ${count(g, 'FALHOU')} · PULADO ${count(g, 'PULADO')}`);
  }
  const failed = all.filter((r) => r.status === 'FALHOU').length;
  say(failed ? `RESULTADO: FALHOU (${failed})` : 'RESULTADO: APROVADO');
  say(`logs por caso: ${path.join(WORK, 'logs')}`);
  if (opts.out) fs.writeFileSync(path.resolve(opts.out), lines.join('\n') + '\n');
  if (!opts.keep && !opts.workDir) rmrf(WORK);
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
