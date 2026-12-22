'use strict';
// Leitura estática da extensão: package.json, package.nls*.json e registros em src/.
// Nunca carrega nem executa código da extensão.

const fs = require('node:fs');
const path = require('node:path');

const NLS_FILES = { en: 'package.nls.json', 'pt-br': 'package.nls.pt-br.json' };

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
}

function toPosix(value) {
  return value.split(path.sep).join('/');
}

function listTsFiles(dir) {
  const out = [];
  const walk = current => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) out.push(full);
    }
  };
  walk(dir);
  return out;
}

function lineOf(text, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) if (text.charCodeAt(i) === 10) line += 1;
  return line;
}

/** Lê package.json e traduções. Lança Error com code para entrada ausente ou inválida. */
function readManifest(extensionDir) {
  const pkgFile = path.join(extensionDir, 'package.json');
  if (!fs.existsSync(pkgFile)) {
    const error = new Error(`package.json ausente em ${extensionDir}`);
    error.code = 'missing-package';
    throw error;
  }
  let pkg;
  try {
    pkg = readJson(pkgFile);
  } catch (cause) {
    const error = new Error(`package.json inválido: ${cause.message}`);
    error.code = 'invalid-package';
    throw error;
  }
  const commands = pkg && pkg.contributes && pkg.contributes.commands;
  if (typeof pkg.version !== 'string' || !Array.isArray(commands)) {
    const error = new Error('package.json sem version ou contributes.commands');
    error.code = 'incomplete-package';
    throw error;
  }

  const nls = {};
  const missingNlsFiles = [];
  for (const [locale, file] of Object.entries(NLS_FILES)) {
    const full = path.join(extensionDir, file);
    if (fs.existsSync(full)) nls[locale] = readJson(full);
    else { nls[locale] = null; missingNlsFiles.push(file); }
  }

  const menus = {};
  const contributedMenus = (pkg.contributes && pkg.contributes.menus) || {};
  for (const surface of Object.keys(contributedMenus).sort()) {
    for (const entry of contributedMenus[surface] || []) {
      if (!entry || typeof entry.command !== 'string') continue;
      (menus[entry.command] = menus[entry.command] || new Set()).add(surface);
    }
  }

  const declared = commands.map((entry, index) => ({
    index,
    id: entry && typeof entry.command === 'string' ? entry.command : null,
    titleKey: entry && typeof entry.title === 'string' ? entry.title.replace(/^%|%$/g, '') : null,
    titleIsKey: !!(entry && typeof entry.title === 'string' && /^%.+%$/.test(entry.title)),
    category: entry && typeof entry.category === 'string' ? entry.category : null,
    enablement: entry && typeof entry.enablement === 'string' ? entry.enablement : null,
    surfaces: entry && menus[entry.command] ? [...menus[entry.command]].sort() : []
  }));

  return { name: pkg.name || null, version: pkg.version, declared, nls, missingNlsFiles };
}

/** Varre src/ por registerCommand('id') e registerCommand(CONSTANTE). */
function readRegistrations(extensionDir) {
  const srcDir = path.join(extensionDir, 'src');
  if (!fs.existsSync(srcDir)) return { available: false, registrations: [], unresolved: [], policies: [] };

  const files = listTsFiles(srcDir);
  const texts = files.map(file => ({ rel: toPosix(path.relative(extensionDir, file)), text: fs.readFileSync(file, 'utf8') }));

  const constants = {};
  const constRe = /export\s+const\s+([A-Z][A-Z0-9_]*)\s*=\s*(['"])([^'"]+)\2/g;
  for (const { text } of texts) {
    let m;
    while ((m = constRe.exec(text))) constants[m[1]] = m[3];
  }

  const registrations = [];
  const unresolved = [];
  const regRe = /registerCommand\(\s*(?:(['"])([^'"]+)\1|([A-Za-z_$][\w$]*))/g;
  for (const { rel, text } of texts) {
    let m;
    while ((m = regRe.exec(text))) {
      const at = `${rel}:${lineOf(text, m.index)}`;
      const id = m[2] || constants[m[3]];
      if (id) registrations.push({ id, at, via: m[3] || null });
      else unresolved.push({ symbol: m[3], at });
    }
  }

  const policies = texts
    .filter(({ rel }) => /^src\/[A-Za-z]+Policy\.ts$/.test(rel))
    .map(({ rel, text }) => {
      const imports = [...text.matchAll(/^import\s+(type\s+)?[^;]*?from\s+['"]([^'"]+)['"]/gm)]
        .map(m => ({ module: m[2], typeOnly: !!m[1] }));
      const exportsList = [...text.matchAll(/^export\s+(?:async\s+)?(function|const|class)\s+([A-Za-z_$][\w$]*)/gm)]
        .map(m => m[2]).sort();
      return {
        module: path.basename(rel, '.ts'),
        file: rel,
        vscodeFree: !imports.some(i => i.module === 'vscode' && !i.typeOnly),
        runtimeImports: [...new Set(imports.filter(i => !i.typeOnly).map(i => i.module))].sort(),
        exports: exportsList
      };
    })
    .sort((a, b) => a.module.localeCompare(b.module));

  return { available: true, registrations, unresolved, policies };
}

module.exports = { readManifest, readRegistrations, NLS_FILES };
