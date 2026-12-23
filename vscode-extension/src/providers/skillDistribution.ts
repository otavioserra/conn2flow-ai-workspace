import * as fs from 'fs';
import * as path from 'path';
import { CommandReview } from './commandRunner';
import { LocalizationManager } from './localizationManager';

/**
 * Repositórios que o próprio script declara em `$Targets`, ao lado da matriz.
 * `undefined` se sobrar no bloco qualquer entrada não reconhecida: uma lista
 * incompleta esconderia um repositório atingido.
 */
export function parseDistributionTargets(script: string): string[] | undefined {
  const code = script.replace(/<#[\s\S]*?#>/g, '').replace(/#.*$/gm, '');
  const block = /\$Targets\s*=\s*@\(([\s\S]*?)^\s*\)/im.exec(code);
  if (!block || code.match(/\$Targets\s*\+?=/gi)?.length !== 1) return undefined;
  const entry = /\(\s*Join-Path\s+\$RepositoriesRoot\s+'([^']+)'\s*\)/gi;
  const targets = [...block[1].matchAll(entry)].map(match => match[1]);
  return targets.length && !block[1].replace(entry, '').replace(/[\s,]/g, '') ? targets : undefined;
}

/**
 * Origem e repositórios atingidos por `sync-all-repos.ps1`, lidos do script que
 * será executado. `undefined` quando o script não pode ser lido ou tem alvos não reconhecidos.
 */
export function reviewDistribution(script: string): CommandReview | undefined {
  let targets: string[] | undefined;
  try {
    targets = parseDistributionTargets(fs.readFileSync(script, 'utf8'));
  } catch {
    return undefined;
  }
  if (!targets) return undefined;
  const matrix = path.dirname(path.dirname(script));
  return {
    summary: LocalizationManager.t('diagnostics.syncAllEffect'),
    fields: [
      { id: 'source', label: LocalizationManager.t('projects.syncFilesSource'), value: matrix },
      ...targets.map((name, index) => {
        const folder = path.join(path.dirname(matrix), name);
        return {
          id: `destination${index || ''}`,
          label: LocalizationManager.t('projects.syncFilesDestination'),
          value: fs.existsSync(folder) ? folder : LocalizationManager.t('diagnostics.syncAllMissing', { folder })
        };
      })
    ]
  };
}
