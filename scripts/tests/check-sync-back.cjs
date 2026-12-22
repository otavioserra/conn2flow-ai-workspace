#!/usr/bin/env node
'use strict';
/*
 * BATCH-121 · REQ-119 · regressão do sync reverso (scripts/sync-back-template.sh e .ps1).
 *
 * Nunca roda o sync na árvore real: cada execução usa uma cópia isolada do script e do template do kit
 * (o script resolve o destino a partir da própria pasta) e um satélite descartável, criado pelo
 * instalador real do kit. 4 kits x casos x 2 idiomas x 2 shells (bash e powershell.exe), com segunda
 * passada e paridade de caminhos e conteúdo (SHA-256) entre os shells.
 *
 * Uso: node scripts/tests/check-sync-back.cjs [--lang pt-br|en] [--case nome] [--work-dir dir]
 *        [--scripts-dir dir-com-outra-versao-do-sync] [--jobs n] [--keep]
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? args[i + 1] : fallback;
};
const ROOT = path.resolve(__dirname, '..', '..');
const SCRIPTS = path.resolve(option('scripts-dir', path.join(ROOT, 'scripts')));
// Caminhos curtos de propósito: o PowerShell 5.1 não enxerga além de 260 caracteres. O espaço é proposital.
const WORK = path.resolve(option('work-dir', fs.mkdtempSync(path.join(os.tmpdir(), 'sb-'))), 'a b');
const KEEP = args.includes('--keep');
const JOBS = Number(option('jobs', 4));
const LANGS = option('lang') ? [option('lang')] : ['pt-br', 'en'];
const SHELLS = ['sh', 'ps1'];
const BASH = ['C:/Program Files/Git/bin/bash.exe'].find((p) => fs.existsSync(p)) || 'bash';
const POWERSHELL = process.platform === 'win32' ? 'powershell.exe' : 'pwsh';

const slash = (p) => p.replace(/\\/g, '/');
const read = (p) => fs.readFileSync(p, 'utf8');
const exists = (p) => fs.existsSync(p);
function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}
const append = (file, text) => write(file, (exists(file) ? read(file) : '') + text);
const remove = (p) => fs.rmSync(p, { recursive: true, force: true }); // só dentro de WORK

function hashTree(root) {
  const out = new Map();
  (function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const key = slash(path.relative(root, full));
      if (entry.isSymbolicLink()) out.set(key, 'link');
      else if (entry.isDirectory()) walk(full);
      else out.set(key, crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex'));
    }
  })(root);
  return out;
}
function diffTrees(a, b) {
  const keys = new Set([...a.keys(), ...b.keys()]);
  return [...keys].filter((k) => a.get(k) !== b.get(k)).sort();
}

function run(cmd, argv) {
  return new Promise((resolve) => {
    const child = spawn(cmd, argv, { windowsHide: true });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('error', (e) => resolve({ code: -1, output: e.message }));
    child.on('close', (code) => resolve({ code, output }));
  });
}
function runSync(ws, lang, shell, satellite, kit, prefix) {
  const script = path.join(ws, 'scripts', 'sync-back-template.' + shell);
  if (shell === 'sh') {
    const argv = [slash(script), slash(satellite), '--language', lang];
    if (kit) argv.push('--kit', kit);
    if (prefix) argv.push('--agent-prefix', prefix);
    return run(BASH, argv);
  }
  const argv = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-TargetRepoPath', satellite, '-Language', lang];
  if (kit) argv.push('-KitName', kit);
  if (prefix) argv.push('-AgentPrefix', prefix);
  return run(POWERSHELL, argv);
}

const KITS = {
  'private-project-claude-kit': { installer: 'install-private-project-claude-kit.sh', platform: '.claude', ext: '.md' },
  'private-project-copilot-kit': { installer: 'install-private-project-copilot-kit.sh', platform: '.github', ext: '.agent.md' },
  'spec-driven-project-claude-kit': { installer: 'install-spec-driven-claude-kit.sh', platform: '.claude', ext: '.md' },
  'spec-driven-project-copilot-kit': { installer: 'install-spec-driven-copilot-kit.sh', platform: '.github', ext: '.agent.md' },
};
const SPEC = ['spec-driven-project-claude-kit', 'spec-driven-project-copilot-kit'];
const HOOK = {
  'private-project-claude-kit': '.claude/hooks/pre-tool-guard.ps1',
  'private-project-copilot-kit': '.github/hooks/scripts/private-project-session-start.sh',
  'spec-driven-project-claude-kit': '.claude/hooks/pre-tool-guard.ps1',
  'spec-driven-project-copilot-kit': '.github/hooks/scripts/sdd-session-start.sh',
};
const LOCAL = 'LOCAL-ONLY';
const MARK = '\n# kit-edit ação çãõ é\n';
const EDITED = 'kit-edit ação çãõ é';

const ROLES = ['coordinator', 'implementer', 'reviewer'];

// Perfis atuais com prefixo e legados sem prefixo no mesmo satélite (D, M1).
const mixedPrefix = (prefix) => ({
  kits: SPEC,
  prefix,
  prepare({ kit, sat }) {
    const { platform, ext } = KITS[kit];
    for (const role of ROLES) {
      const current = path.join(sat, platform, 'agents', `mdd-${role}${ext}`);
      write(path.join(sat, platform, 'agents', `acme-mdd-${role}${ext}`), read(current) + '\nCURRENT-EDIT\n');
      remove(current);
      write(path.join(sat, platform, 'agents', `sdd-${role}${ext}`), 'LEGADO');
    }
  },
  check({ kit, template, expect }) {
    const { platform, ext } = KITS[kit];
    for (const role of ROLES) {
      const content = read(path.join(template, platform, 'agents', `mdd-${role}${ext}`));
      expect(content.includes('CURRENT-EDIT') && !content.includes('LEGADO'), `mdd-${role} com prefixo vence o sdd sem prefixo`);
    }
  },
});

// Cada caso prepara o satélite (e opcionalmente o template isolado) e confere o resultado.
const CASES = {
  // O template como satélite de si mesmo: nada pode mudar, nem um byte (UTF-8, BOM, CRLF).
  identidade: {
    kits: Object.keys(KITS),
    prepare({ sat, template }) {
      remove(sat);
      fs.cpSync(template, sat, { recursive: true });
      remove(path.join(sat, 'ALIEN.txt'));
    },
    check({ before, after, expect }) {
      expect(diffTrees(before, after).length === 0, `identidade: ${diffTrees(before, after).length} arquivo(s) mudaram, ex.: ${diffTrees(before, after).slice(0, 3)}`);
    },
  },
  atual: {
    kits: Object.keys(KITS),
    prepare({ kit, sat }) {
      const p = KITS[kit].platform;
      append(path.join(sat, HOOK[kit]), MARK);
      append(path.join(sat, p, 'skills', 'mdd-workflow', 'SKILL.md'), MARK);
      write(path.join(sat, p, 'skills', 'acme-local-skill', 'SKILL.md'), LOCAL);
      write(path.join(sat, p, 'hooks', 'acme-local-hook.json'), LOCAL);
      write(path.join(sat, p, 'skills', 'mdd-workflow', 'cliente.json'), LOCAL);
      write(path.join(sat, p, 'agents', 'acme-local' + KITS[kit].ext), LOCAL);
      write(path.join(sat, 'docs', 'acme-local.md'), LOCAL);
      write(path.join(sat, 'memory', 'acme-local.md'), LOCAL);
      write(path.join(sat, 'src', 'acme-local.php'), LOCAL);
      // Junção/link dentro de uma área sincronizada, apontando para fora do satélite.
      const outside = path.join(sat, '..', 'outside');
      write(path.join(outside, 'SKILL.md'), LOCAL);
      const linked = path.join(sat, p, 'skills', 'c2f-dev-scripts');
      remove(linked);
      fs.symlinkSync(outside, linked, process.platform === 'win32' ? 'junction' : 'dir');
      if (kit === 'private-project-copilot-kit') {
        write(path.join(sat, 'scripts', 'hooks', 'private-project-session-start.sh'), '# legacy-kept' + MARK);
        write(path.join(sat, 'scripts', 'hooks', 'acme-local.sh'), LOCAL);
      }
      if (kit === 'spec-driven-project-copilot-kit') {
        write(path.join(sat, 'sdd', 'scripts', 'hooks', 'sdd-session-start.sh'), 'STALE-SDD');
      }
    },
    check({ kit, template, before, after, expect, output }) {
      const p = KITS[kit].platform;
      expect(read(path.join(template, HOOK[kit])).includes(EDITED), 'edição do hook do kit volta, sem corromper acentos');
      expect(read(path.join(template, p, 'skills', 'mdd-workflow', 'SKILL.md')).includes(EDITED), 'edição de skill do kit volta, sem corromper acentos');
      const added = [...after.keys()].filter((k) => !before.has(k));
      expect(added.length === 0, 'nenhum arquivo novo no template: ' + added.slice(0, 3));
      expect(!read(path.join(template, p, 'skills', 'c2f-dev-scripts', 'SKILL.md')).includes(LOCAL), 'junção não é seguida');
      expect(/link or junction/.test(output), 'junção diagnosticada');
      for (const name of ['acme-local-skill', 'cliente.json']) expect(output.includes(name), name + ' listado na saída');
      expect(!diffTrees(before, after).some((k) => k.includes('/sdd/')), 'sdd/ do template não é escrita nem criada');
      if (kit === 'private-project-copilot-kit') {
        expect(read(path.join(template, 'scripts', 'hooks', 'private-project-session-start.sh')).includes('legacy-kept'), 'scripts/hooks do kit privado mantido no mapeamento');
      }
    },
  },
  coexistencia: {
    kits: SPEC,
    prepare({ kit, sat }) {
      const { platform, ext } = KITS[kit];
      write(path.join(sat, platform, 'skills', 'sdd-workflow', 'SKILL.md'), 'LEGACY');
      for (const role of ['coordinator', 'implementer', 'reviewer']) {
        append(path.join(sat, platform, 'agents', `mdd-${role}${ext}`), '\nCURRENT-EDIT\n');
        write(path.join(sat, platform, 'agents', `sdd-${role}${ext}`), 'LEGACY');
      }
    },
    check({ kit, template, expect }) {
      const { platform, ext } = KITS[kit];
      expect(!exists(path.join(template, platform, 'skills', 'sdd-workflow')), 'sdd-workflow não é fonte');
      for (const role of ['coordinator', 'implementer', 'reviewer']) {
        const content = read(path.join(template, platform, 'agents', `mdd-${role}${ext}`));
        expect(content.includes('CURRENT-EDIT') && !content.includes('LEGACY'), `perfil atual mdd-${role} vence o legado`);
        expect(!exists(path.join(template, platform, 'agents', `sdd-${role}${ext}`)), `sdd-${role} não é criado`);
      }
    },
  },
  'prefixo-misto': mixedPrefix(''),
  'prefixo-misto-explicito': mixedPrefix('acme'),
  'prefixado-vence-sem-prefixo': {
    kits: SPEC,
    prefix: 'acme',
    prepare({ kit, sat }) {
      const { platform, ext } = KITS[kit];
      for (const role of ROLES) {
        const current = path.join(sat, platform, 'agents', `mdd-${role}${ext}`);
        write(path.join(sat, platform, 'agents', `acme-mdd-${role}${ext}`), read(current) + '\nPREFIXED-EDIT\n');
        append(current, '\nUNPREFIXED-EDIT\n');
      }
    },
    check({ kit, template, expect }) {
      const { platform, ext } = KITS[kit];
      const content = read(path.join(template, platform, 'agents', `mdd-reviewer${ext}`));
      expect(content.includes('PREFIXED-EDIT') && !content.includes('UNPREFIXED-EDIT'), 'com prefixo explícito o perfil prefixado vence');
    },
  },
  // Template sem perfis visíveis (D, M2: caminho longo demais no PowerShell): aborta sem escrever.
  'template-sem-perfis': {
    kits: SPEC,
    fails: /Agent profiles .* not found/i,
    prepare({ kit, sat, template }) {
      append(path.join(sat, HOOK[kit]), MARK);
      remove(path.join(template, KITS[kit].platform, 'agents'));
    },
  },
  // Arquivo fora de UTF-8 (D, B1): com alias a trocar é pulado; sem alias vai byte a byte.
  'nao-utf8': {
    kits: SPEC,
    prepare({ kit, sat }) {
      const skills = path.join(sat, KITS[kit].platform, 'skills');
      write(path.join(skills, 'mdd-workflow', 'SKILL.md'), Buffer.from('sdd-coordinator a\xE7\xE3o\r\n', 'latin1'));
      write(path.join(skills, 'project-validation', 'SKILL.md'), Buffer.from('sem alias a\xE7\xE3o\r\n', 'latin1'));
    },
    check({ kit, sat, template, before, after, expect, output }) {
      const p = KITS[kit].platform;
      const rel = (skill) => [...after.keys()].find((k) => k.endsWith(`${p}/skills/${skill}/SKILL.md`));
      expect(before.get(rel('mdd-workflow')) === after.get(rel('mdd-workflow')), 'não UTF-8 com alias não é gravado');
      expect(/not UTF-8/.test(output), 'aviso de não UTF-8');
      const file = path.join(p, 'skills', 'project-validation', 'SKILL.md');
      expect(fs.readFileSync(path.join(template, file)).equals(fs.readFileSync(path.join(sat, file))), 'não UTF-8 sem alias vai byte a byte');
    },
  },
  'alias-legado': {
    kits: SPEC,
    prepare({ kit, sat }) {
      const { platform, ext } = KITS[kit];
      for (const role of ['coordinator', 'implementer', 'reviewer']) {
        const current = path.join(sat, platform, 'agents', `mdd-${role}${ext}`);
        write(path.join(sat, platform, 'agents', `acme-sdd-${role}${ext}`), read(current) + '\nALIAS-EDIT acme-sdd-reviewer\n');
        remove(current);
      }
    },
    check({ kit, template, expect }) {
      const { platform, ext } = KITS[kit];
      const content = read(path.join(template, platform, 'agents', `mdd-reviewer${ext}`));
      expect(content.includes('ALIAS-EDIT mdd-reviewer'), 'alias sdd-* com prefixo continua mapeado para mdd-*');
    },
  },
  'legado-isolado': {
    kits: SPEC,
    fails: /Legacy marker/i,
    prepare({ kit, sat }) {
      const skills = path.join(sat, KITS[kit].platform, 'skills');
      write(path.join(skills, 'sdd-workflow', 'SKILL.md'), 'LEGACY');
      remove(path.join(skills, 'mdd-workflow'));
    },
  },
  'legado-isolado-kit-explicito': {
    kits: SPEC,
    fails: /Legacy marker/i,
    explicit: true,
    prepare(context) {
      CASES['legado-isolado'].prepare(context);
    },
  },
  'sem-kit': {
    kits: ['spec-driven-project-claude-kit'],
    fails: /Could not detect a supported kit/i,
    prepare({ sat }) {
      remove(sat);
      fs.mkdirSync(sat);
    },
  },
  'conflito-hook-legado': {
    kits: ['spec-driven-project-copilot-kit'],
    prepare({ sat }) {
      const json = path.join(sat, '.github', 'hooks', 'sdd-session-start.json');
      write(json, read(json).split('./.github/hooks/scripts/').join('./SDD/Scripts/hooks/'));
      write(path.join(sat, 'sdd', 'scripts', 'hooks', 'sdd-session-start.sh'), 'STALE-SDD');
    },
    check({ template, expect, output }) {
      expect(!read(path.join(template, '.github', 'hooks', 'sdd-session-start.json')).toLowerCase().includes('sdd/scripts'), 'JSON legado não regride o template');
      expect(/points to legacy sdd\//i.test(output), 'diagnóstico do hook legado');
      expect(/legacy location/i.test(output), 'diagnóstico da pasta sdd/scripts/hooks');
    },
  },
  'sdd-nao-recriada': {
    kits: ['spec-driven-project-copilot-kit'],
    prepare({ sat, template }) {
      remove(path.join(template, 'sdd'));
      write(path.join(sat, 'sdd', 'scripts', 'hooks', 'sdd-session-start.sh'), 'STALE-SDD');
    },
    check({ template, expect }) {
      expect(!exists(path.join(template, 'sdd')), 'sdd/ não é recriada no template');
    },
  },
  'conflito-kits': {
    kits: ['spec-driven-project-claude-kit'],
    fails: /Multiple supported kits/i,
    prepare({ sat }) {
      write(path.join(sat, '.github', 'skills', 'mdd-workflow', 'SKILL.md'), 'x');
    },
  },
};

async function pool(tasks) {
  let next = 0;
  await Promise.all(Array.from({ length: JOBS }, async () => {
    while (next < tasks.length) await tasks[next++]();
  }));
}

(async () => {
  fs.mkdirSync(WORK, { recursive: true });
  console.log(`scripts=${SCRIPTS}\nwork=${WORK}`);

  // Satélites base: instalador real do kit em destino descartável.
  const bases = {};
  await pool(LANGS.flatMap((lang) => Object.entries(KITS).map(([kit, info]) => async () => {
    const dir = path.join(WORK, 'b', lang, Object.keys(KITS).indexOf(kit).toString());
    remove(dir);
    fs.mkdirSync(dir, { recursive: true });
    const result = await run(BASH, [slash(path.join(ROOT, 'scripts', info.installer)), slash(dir), '--language', lang]);
    if (result.code !== 0) throw new Error(`instalador ${kit} ${lang}: ${result.output}`);
    bases[lang + kit] = dir;
  })));

  let checks = 0;
  let runs = 0;
  const failures = [];
  const results = {};
  const only = option('case');
  const tasks = [];
  for (const [name, spec] of Object.entries(CASES)) {
    if (only && only !== name) continue;
    for (const kit of spec.kits) for (const lang of LANGS) for (const shell of SHELLS) {
      const slot = String(tasks.length);
      tasks.push(async () => {
        const label = `${name} ${kit} ${lang} ${shell}`;
        const expect = (ok, message) => {
          checks++;
          if (!ok) failures.push(`${label}: ${message}`);
        };
        const dir = path.join(WORK, slot);
        remove(dir);
        const ws = path.join(dir, 'ws');
        const sat = path.join(dir, 'sat');
        const kitRel = path.join('templates', lang, 'templates', kit);
        const template = path.join(ws, kitRel);
        fs.cpSync(path.join(ROOT, kitRel), template, { recursive: true });
        fs.mkdirSync(path.join(ws, 'scripts'), { recursive: true });
        fs.copyFileSync(path.join(SCRIPTS, 'sync-back-template.' + shell), path.join(ws, 'scripts', 'sync-back-template.' + shell));
        fs.cpSync(bases[lang + kit], sat, { recursive: true });
        write(path.join(template, 'ALIEN.txt'), 'alien');
        write(path.join(ws, 'templates', lang, 'templates', 'ALIEN-KIT', 'x.txt'), 'alien');
        try {
          spec.prepare({ kit, sat, template });
          const satBefore = hashTree(sat);
          const before = hashTree(path.join(ws, 'templates'));
          const first = await runSync(ws, lang, shell, sat, spec.explicit ? kit : '', spec.prefix);
          runs++;
          const after = hashTree(path.join(ws, 'templates'));
          expect(diffTrees(satBefore, hashTree(sat)).length === 0, 'satélite (origem) intacto');
          expect(!diffTrees(before, after).some((k) => k.includes('ALIEN')), 'arquivos alheios do destino intactos');
          if (spec.fails) {
            expect(first.code !== 0, 'deve recusar (saída diferente de zero)');
            expect(spec.fails.test(first.output), 'diagnóstico esperado na saída');
            expect(diffTrees(before, after).length === 0, 'nada escrito na recusa');
          } else {
            expect(first.code === 0, `saída ${first.code}: ${first.output.slice(-400)}`);
            spec.check({ kit, lang, sat, template, before, after, expect, output: first.output });
            const second = await runSync(ws, lang, shell, sat, '', spec.prefix);
            runs++;
            expect(second.code === 0 && diffTrees(after, hashTree(path.join(ws, 'templates'))).length === 0, 'segunda passada idempotente');
          }
          const longest = Math.max(...[...after.keys()].map((k) => path.join(ws, 'templates', k).length));
          expect(longest < 260, `caminho de teste longo demais para o PowerShell (${longest}); use --work-dir mais curto`);
          (results[`${name} ${kit} ${lang}`] ||= {})[shell] = { tree: after, code: first.code };
        } catch (error) {
          expect(false, 'exceção: ' + error.message);
        }
      });
    }
  }
  await pool(tasks);

  for (const [label, byShell] of Object.entries(results)) {
    if (!byShell.sh || !byShell.ps1) continue;
    checks++;
    const delta = diffTrees(byShell.sh.tree, byShell.ps1.tree);
    if (delta.length || (byShell.sh.code === 0) !== (byShell.ps1.code === 0)) {
      failures.push(`paridade ${label}: ${delta.length} caminho(s) diferentes, ex.: ${delta.slice(0, 4).join(', ')}`);
    }
  }

  failures.sort().forEach((f) => console.log('FALHA ' + f));
  console.log(`execuções do sync=${runs} verificações=${checks} falhas=${failures.length}`);
  // Sem --work-dir a pasta-mãe é um mkdtemp deste teste e sai junto.
  if (!KEEP) remove(option('work-dir') ? WORK : path.dirname(WORK));
  process.exitCode = failures.length ? 1 : 0;
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
