"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PRODUCT_VERSION_SOURCES = exports.REQUIRED_RELEASE_DOCUMENTS = void 0;
exports.productVersionCandidates = productVersionCandidates;
exports.resolveProductVersion = resolveProductVersion;
exports.selectWorkflowRun = selectWorkflowRun;
exports.inspectReleaseDocumentPaths = inspectReleaseDocumentPaths;
exports.inspectReleaseDocumentContents = inspectReleaseDocumentContents;
exports.evaluateReleaseGate = evaluateReleaseGate;
exports.createReleaseDraftSuggestion = createReleaseDraftSuggestion;
exports.bumpSemver = bumpSemver;
exports.replaceReleaseVersionMentions = replaceReleaseVersionMentions;
exports.classifyViewerPermission = classifyViewerPermission;
exports.githubRepositoryUrl = githubRepositoryUrl;
exports.releaseMessageIssue = releaseMessageIssue;
exports.releaseProcessArgs = releaseProcessArgs;
exports.quoteShellArg = quoteShellArg;
exports.REQUIRED_RELEASE_DOCUMENTS = ['README.md', 'README-PT-BR.md', 'CHANGELOG.md'];
/**
 * Fontes de versão por produto, em ordem de precedência.
 *
 * O instalador v2 concentra a versão canônica em `InstallerGuard::VERSION`; o `index.php`
 * apenas referencia a constante (`$_GESTOR_INSTALADOR['versao'] = InstallerGuard::VERSION;`),
 * por isso ele permanece somente como fallback retrocompatível para instaladores v1, onde a
 * versão ainda era um literal na atribuição.
 */
exports.PRODUCT_VERSION_SOURCES = {
    manager: [
        {
            file: 'gestor/config.php',
            pattern: /\$_GESTOR\[['"]versao['"]\]\s*=\s*['"](\d+\.\d+\.\d+)['"]/
        }
    ],
    installer: [
        {
            file: 'gestor-instalador/src/InstallerGuard.php',
            pattern: /const\s+VERSION\s*=\s*['"](\d+\.\d+\.\d+)['"]/
        },
        {
            file: 'gestor-instalador/index.php',
            pattern: /(?:const\s+VERSION|\$_GESTOR_INSTALADOR\[['"]versao['"]\])\s*=\s*['"]?(\d+\.\d+\.\d+)['"]?/
        }
    ]
};
function productVersionCandidates(sources) {
    return sources.map(source => source.file);
}
/**
 * Percorre as fontes na ordem declarada e devolve a primeira versão encontrada.
 * `readSource` devolve `undefined` quando o arquivo não existe, o que faz a resolução
 * degradar para a próxima fonte em vez de falhar o preflight.
 */
function resolveProductVersion(sources, readSource) {
    const candidates = productVersionCandidates(sources);
    for (const source of sources) {
        const content = readSource(source.file);
        if (typeof content !== 'string')
            continue;
        const version = content.match(source.pattern)?.[1];
        if (version)
            return { version, file: source.file, candidates };
    }
    return { candidates };
}
function normalizeWorkflowRunValue(value) {
    return String(value || '').toLocaleLowerCase('en-US');
}
function selectWorkflowRun(runs, tag, triggeredAfter) {
    const threshold = triggeredAfter.getTime();
    const eligible = runs
        .filter(run => {
        const createdAt = Date.parse(run.createdAt);
        const status = normalizeWorkflowRunValue(run.status);
        const conclusion = normalizeWorkflowRunValue(run.conclusion);
        return Number.isInteger(run.databaseId) &&
            run.headBranch === tag &&
            Number.isFinite(createdAt) &&
            createdAt >= threshold &&
            !(status === 'completed' && conclusion === 'failure');
    })
        .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
    const latest = eligible[0];
    if (!latest)
        return undefined;
    if (normalizeWorkflowRunValue(latest.status) === 'completed' &&
        normalizeWorkflowRunValue(latest.conclusion) === 'success') {
        return latest;
    }
    return eligible.find(run => {
        const status = normalizeWorkflowRunValue(run.status);
        return status === 'in_progress' || status === 'queued';
    });
}
function normalizeReleasePath(value) {
    return value.replace(/\\/g, '/').replace(/^\.\//, '').toLocaleLowerCase('en-US');
}
function inspectReleaseDocumentPaths(paths) {
    const normalized = new Map(paths.map(file => [normalizeReleasePath(file), file]));
    const required = exports.REQUIRED_RELEASE_DOCUMENTS.filter(file => normalized.has(normalizeReleasePath(file)));
    const missing = exports.REQUIRED_RELEASE_DOCUMENTS.filter(file => !normalized.has(normalizeReleasePath(file)));
    const workflows = paths.filter(file => /^\.github\/workflows\/[^/]+\.ya?ml$/i.test(normalizeReleasePath(file)));
    if (workflows.length === 0)
        missing.push('.github/workflows/*.yml');
    return { required: [...required], workflows, missing, ready: missing.length === 0 };
}
function inspectReleaseDocumentContents(documents, managerVersion, installerVersion) {
    const normalized = new Map(Object.entries(documents).map(([file, content]) => [normalizeReleasePath(file), content]));
    const readme = normalized.get('readme.md') || '';
    const readmePt = normalized.get('readme-pt-br.md') || '';
    const changelog = normalized.get('changelog.md') || '';
    const issues = [];
    const managerCandidates = managerVersion
        ? [managerVersion, bumpSemver(managerVersion, 'patch'), bumpSemver(managerVersion, 'minor'), bumpSemver(managerVersion, 'major')]
        : [];
    const installerCandidates = installerVersion
        ? [installerVersion, bumpSemver(installerVersion, 'patch'), bumpSemver(installerVersion, 'minor'), bumpSemver(installerVersion, 'major')]
        : [];
    if (managerCandidates.length > 0) {
        const hasReadme = managerCandidates.some(v => readme.includes(`v${v}`));
        const hasReadmePt = managerCandidates.some(v => readmePt.includes(`v${v}`));
        if (!hasReadme || !hasReadmePt) {
            issues.push('README:manager-version');
        }
    }
    if (installerCandidates.length > 0) {
        const hasReadme = installerCandidates.some(v => readme.includes(`instalador-v${v}`));
        const hasReadmePt = installerCandidates.some(v => readmePt.includes(`instalador-v${v}`));
        if (!hasReadme || !hasReadmePt) {
            issues.push('README:installer-version');
        }
    }
    if (managerCandidates.length > 0) {
        const hasChangelog = managerCandidates.some(v => changelog.includes(`[${v}]`));
        if (!hasChangelog) {
            issues.push('CHANGELOG:manager-version');
        }
    }
    for (const [file, content] of normalized) {
        if (/^\.github\/workflows\/[^/]+\.ya?ml$/i.test(file) &&
            (!/^name:\s*\S+/m.test(content) || !/^on:\s*$/m.test(content))) {
            issues.push(`${file}:header`);
        }
    }
    return issues;
}
function evaluateReleaseGate(input) {
    const blockers = [];
    if (!input.workspaceTrusted)
        blockers.push('workspace-untrusted');
    if (input.permission === 'denied')
        blockers.push('permission-denied');
    if (input.permission === 'unknown')
        blockers.push('permission-unknown');
    if (input.dirtyFiles.length > 0)
        blockers.push('dirty-tree');
    if (!input.branch)
        blockers.push('detached-head');
    if (!input.githubRemote)
        blockers.push('non-github-remote');
    if (input.tagCollision)
        blockers.push('tag-collision');
    if (!input.documentationReady)
        blockers.push('documentation-outdated');
    if (!input.draftReady)
        blockers.push('draft-missing');
    if (input.requiredFilesReady === false)
        blockers.push('required-file-missing');
    if (input.workflowIdle === false)
        blockers.push('workflow-busy');
    return { canPrepare: true, canExecute: blockers.length === 0, blockers };
}
function createReleaseDraftSuggestion(product, currentVersion, increment, recentCommits = [], activeBatch = '') {
    const nextVersion = bumpSemver(currentVersion, increment);
    const tag = `${product === 'manager' ? 'gestor-v' : 'instalador-v'}${nextVersion}`;
    const notes = recentCommits.length > 0
        ? recentCommits.map(commit => `- ${commit}`).join('\n')
        : `- ${activeBatch || tag}`;
    const batchLine = activeBatch ? `\n\nMDD: ${activeBatch}` : '';
    return {
        product,
        increment,
        currentVersion,
        nextVersion,
        tag,
        tagMessage: tag,
        commitMessage: `chore(release): publish ${product} ${nextVersion}`,
        releaseNotes: `## ${tag}\n\n${notes}${batchLine}`,
        mode: 'automatic'
    };
}
function bumpSemver(version, increment) {
    const match = version.match(/^(\d+)\.(\d+)\.(\d+)$/);
    if (!match)
        throw new Error(`Invalid semantic version: ${version}`);
    const major = Number(match[1]);
    const minor = Number(match[2]);
    const patch = Number(match[3]);
    if (increment === 'major')
        return `${major + 1}.0.0`;
    if (increment === 'minor')
        return `${major}.${minor + 1}.0`;
    return `${major}.${minor}.${patch + 1}`;
}
function replaceReleaseVersionMentions(value, previousVersions, nextVersion, previousTags, nextTag) {
    let updated = value;
    const replacements = [
        ...previousTags.map(previous => [previous, nextTag]),
        ...previousVersions.map(previous => [previous, nextVersion])
    ];
    for (const [previous, next] of replacements) {
        if (!previous || previous === next)
            continue;
        updated = updated.split(previous).join(next);
    }
    return updated;
}
function classifyViewerPermission(permission) {
    if (!permission)
        return 'unknown';
    return ['WRITE', 'MAINTAIN', 'ADMIN'].includes(permission.toUpperCase()) ? 'allowed' : 'denied';
}
function githubRepositoryUrl(remote) {
    const match = remote.trim().match(/github\.com[/:]([^/]+)\/([^/]+?)(?:\.git)?$/i);
    return match ? `https://github.com/${match[1]}/${match[2]}` : undefined;
}
const RELEASE_CLI = 'cli/c2f.php';
/**
 * Motivo para recusar uma mensagem que deslocaria os argumentos do release.
 *
 * O CLI do Core lê como opção o texto iniciado por hífen e, no Windows, corta o
 * comando na quebra de linha. Nos dois casos o modo escolhido se perde e o
 * script assume `automatic`. A tabulação é o único controle aceito.
 */
function releaseMessageIssue(value) {
    if (/[\u0000-\u0008\u000A-\u001F\u007F-\u009F\u2028\u2029]/.test(value))
        return 'control';
    if (!value.trim())
        return 'blank';
    if (value.length > 1 && value.startsWith('-'))
        return 'option';
    return undefined;
}
/**
 * Argumentos do PHP para o CLI do Core, executado sem shell.
 *
 * O VS Code substitui `${...}` nos argumentos de toda tarefa, e o terminal dele
 * parte nos espaços o texto que começa e termina com aspas. Texto com `${` ou
 * aspas segue em Base64 e o próprio PHP o restaura.
 */
function releaseProcessArgs(command, values) {
    if (!values.some(value => /\$\{|"/.test(value)))
        return [RELEASE_CLI, command, ...values];
    const restore = `$argv=array_merge(['${RELEASE_CLI}'],array_map('base64_decode',array_slice($argv,1)));$argc=count($argv);require './${RELEASE_CLI}';`;
    return ['-r', restore, ...[command, ...values].map(value => Buffer.from(value, 'utf8').toString('base64'))];
}
/** Texto para colar em um shell. A execução do release usa `releaseProcessArgs`. */
function quoteShellArg(value, shell) {
    if (shell === 'bash')
        return `'${value.replace(/'/g, `'"'"'`)}'`;
    if (shell === 'powershell') {
        // O PowerShell trata os apóstrofos tipográficos U+2018 a U+201B como delimitadores.
        // O 5.1 repassa aspas sem escape ao programa nativo e só envolve o argumento em aspas
        // se houver espaço depois de um número par delas. `""` mantém o par quando há espaço.
        // O pwsh 7.3+ já escapa sozinho e receberia o escape como texto.
        const spaced = /\s/.test(value);
        const native = value.replace(/(\\*)"/g, spaced ? '$1$1""' : '$1$1\\"').replace(/(\\+)$/, spaced ? '$1$1' : '$1');
        return `'${native.replace(/['\u2018-\u201B]/g, '$&$&')}'`;
    }
    return `"${value.replace(/"/g, '""')}"`;
}
//# sourceMappingURL=releasePolicy.js.map