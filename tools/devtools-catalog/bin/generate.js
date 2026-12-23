#!/usr/bin/env node
'use strict';
// Uso: node bin/generate.js [--extension <dir>] [--rules <arquivo>] [--out <arquivo>] [--expected-count N] [--check] [--strict]
// Saída: 0 = ok; 1 = problemas bloqueantes com --strict ou catálogo divergente com --check; 2 = entrada inválida.

const fs = require('node:fs');
const path = require('node:path');
const { buildCatalog } = require('../src/build');

const ROOT = path.resolve(__dirname, '..');
const DEFAULTS = {
  extension: path.resolve(ROOT, '..', '..', 'vscode-extension'),
  rules: path.join(ROOT, 'rules', 'classification.v1.json'),
  out: path.join(ROOT, 'catalog', 'home-actions.v1.json')
};

/** O Git pode entregar o catálogo em CRLF no Windows; o conteúdo comparado é o mesmo. */
function normalizeEol(text) {
  return text.replace(/\r\n/g, '\n');
}

function parseArgs(argv) {
  const args = { ...DEFAULTS, check: false, strict: false, expectedCount: undefined };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    const next = () => { if (i + 1 >= argv.length) throw new Error(`valor ausente para ${key}`); return argv[++i]; };
    if (key === '--extension') args.extension = path.resolve(next());
    else if (key === '--rules') args.rules = path.resolve(next());
    else if (key === '--out') args.out = path.resolve(next());
    else if (key === '--expected-count') args.expectedCount = Number.parseInt(next(), 10);
    else if (key === '--check') args.check = true;
    else if (key === '--strict') args.strict = true;
    else throw new Error(`opção desconhecida: ${key}`);
  }
  return args;
}

function main(argv) {
  let args;
  let result;
  try {
    args = parseArgs(argv);
    const rules = JSON.parse(fs.readFileSync(args.rules, 'utf8'));
    result = buildCatalog({ extensionDir: args.extension, rules, expectedCount: args.expectedCount });
  } catch (error) {
    process.stderr.write(`[devtools-catalog] erro de entrada${error.code ? ` (${error.code})` : ''}: ${error.message}\n`);
    return 2;
  }

  const text = `${JSON.stringify(result.catalog, null, 2)}\n`;
  const { summary, diagnostics } = result.catalog;
  process.stdout.write(`[devtools-catalog] versão ${result.catalog.version}: ${summary.total} ações, ${summary.available} disponíveis, ${diagnostics.registeredCount} registros\n`);
  for (const problem of result.blocking) process.stdout.write(`[devtools-catalog] aviso: ${problem}\n`);

  if (args.check) {
    const current = fs.existsSync(args.out) ? normalizeEol(fs.readFileSync(args.out, 'utf8')) : '';
    if (current !== text) {
      process.stdout.write('[devtools-catalog] catálogo desatualizado\n');
      return 1;
    }
    process.stdout.write('[devtools-catalog] catálogo em dia\n');
  } else {
    fs.mkdirSync(path.dirname(args.out), { recursive: true });
    fs.writeFileSync(args.out, text, 'utf8');
    process.stdout.write(`[devtools-catalog] gravado ${path.relative(process.cwd(), args.out)}\n`);
  }
  return args.strict && result.blocking.length ? 1 : 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { main, parseArgs, normalizeEol };
