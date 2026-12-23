"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseDistributionTargets = parseDistributionTargets;
exports.reviewDistribution = reviewDistribution;
const fs = require("fs");
const path = require("path");
const localizationManager_1 = require("./localizationManager");
/**
 * Repositórios que o próprio script declara em `$Targets`, ao lado da matriz.
 * `undefined` se sobrar no bloco qualquer entrada não reconhecida: uma lista
 * incompleta esconderia um repositório atingido.
 */
function parseDistributionTargets(script) {
    const code = script.replace(/<#[\s\S]*?#>/g, '').replace(/#.*$/gm, '');
    const block = /\$Targets\s*=\s*@\(([\s\S]*?)^\s*\)/im.exec(code);
    if (!block || code.match(/\$Targets\s*\+?=/gi)?.length !== 1)
        return undefined;
    const entry = /\(\s*Join-Path\s+\$RepositoriesRoot\s+'([^']+)'\s*\)/gi;
    const targets = [...block[1].matchAll(entry)].map(match => match[1]);
    return targets.length && !block[1].replace(entry, '').replace(/[\s,]/g, '') ? targets : undefined;
}
/**
 * Origem e repositórios atingidos por `sync-all-repos.ps1`, lidos do script que
 * será executado. `undefined` quando o script não pode ser lido ou tem alvos não reconhecidos.
 */
function reviewDistribution(script) {
    let targets;
    try {
        targets = parseDistributionTargets(fs.readFileSync(script, 'utf8'));
    }
    catch {
        return undefined;
    }
    if (!targets)
        return undefined;
    const matrix = path.dirname(path.dirname(script));
    return {
        summary: localizationManager_1.LocalizationManager.t('diagnostics.syncAllEffect'),
        fields: [
            { id: 'source', label: localizationManager_1.LocalizationManager.t('projects.syncFilesSource'), value: matrix },
            ...targets.map((name, index) => {
                const folder = path.join(path.dirname(matrix), name);
                return {
                    id: `destination${index || ''}`,
                    label: localizationManager_1.LocalizationManager.t('projects.syncFilesDestination'),
                    value: fs.existsSync(folder) ? folder : localizationManager_1.LocalizationManager.t('diagnostics.syncAllMissing', { folder })
                };
            })
        ]
    };
}
//# sourceMappingURL=skillDistribution.js.map