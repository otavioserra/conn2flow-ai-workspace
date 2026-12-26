"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KanbanBoardManager = exports.KanbanReadError = exports.BOARD_TIMEOUT_MS = void 0;
exports.resolveBoardRoot = resolveBoardRoot;
exports.isInsideRoot = isInsideRoot;
exports.resolveBoardArtifact = resolveBoardArtifact;
exports.locateMdd = locateMdd;
exports.runBoardCommand = runBoardCommand;
const child_process_1 = require("child_process");
const fs = require("fs");
const path = require("path");
const vscode = require("vscode");
const executableLocator_1 = require("../executableLocator");
const kanbanBoardPolicy_1 = require("../kanbanBoardPolicy");
const mddHubPolicy_1 = require("../mddHubPolicy");
const memoryScopePolicy_1 = require("../memoryScopePolicy");
const projectConflictsPolicy_1 = require("../projectConflictsPolicy");
const localizationManager_1 = require("./localizationManager");
const sddScopeManager_1 = require("./sddScopeManager");
const workspaceLocator_1 = require("./workspaceLocator");
exports.BOARD_TIMEOUT_MS = 60000;
const MAX_OUTPUT_BYTES = 32 * 1024 * 1024;
class KanbanReadError extends Error {
    code;
    detail;
    constructor(code, detail) {
        super(detail ? `${code}: ${detail}` : code);
        this.code = code;
        this.detail = detail;
    }
}
exports.KanbanReadError = KanbanReadError;
/** Raiz real (sem atalhos e na grafia do disco) de um projeto com `memory/`. */
function resolveBoardRoot(root) {
    if (!root || !path.isAbsolute(root) || (0, memoryScopePolicy_1.inspectMemoryState)(root) !== 'ready')
        return undefined;
    try {
        return fs.realpathSync.native(root);
    }
    catch {
        return undefined;
    }
}
/** `child` estritamente dentro de `parent`. Com `path.win32`, caixa e separador não importam. */
function isInsideRoot(parent, child, api = path) {
    const relative = api.relative(parent, child);
    return relative !== '' && !api.isAbsolute(relative) && relative.split(/[\\/]/)[0] !== '..';
}
/**
 * Caminho absoluto do artefato, ou `undefined`. O texto precisa seguir o contrato e o
 * arquivo real, depois de resolver links e junctions, precisa ser um `.md` dentro de
 * `memory/`, com a própria `memory/` dentro da raiz.
 */
function resolveBoardArtifact(root, relativePath) {
    const realRoot = resolveBoardRoot(root);
    if (!realRoot || !(0, kanbanBoardPolicy_1.isSafeArtifactPath)(relativePath))
        return undefined;
    const memory = path.join(realRoot, memoryScopePolicy_1.MEMORY_DIRECTORY);
    const file = path.join(memory, ...relativePath.split(/[\\/]/));
    if (!isInsideRoot(memory, file))
        return undefined;
    try {
        const realMemory = fs.realpathSync.native(memory);
        const real = fs.realpathSync.native(file);
        return isInsideRoot(realRoot, realMemory) && isInsideRoot(realMemory, real) && /\.md$/i.test(real) && fs.statSync(real).isFile() ? real : undefined;
    }
    catch {
        return undefined;
    }
}
/** Executável absoluto do `mdd`: um nome solto seria procurado antes na pasta de trabalho no Windows. */
function locateMdd(matrix, configured) {
    const command = (0, projectConflictsPolicy_1.resolveMddExecutable)(matrix, configured);
    if (path.isAbsolute(command))
        return fs.existsSync(command) ? command : undefined;
    return /[\\/]/.test(command) ? undefined : (0, executableLocator_1.findExecutable)(command.replace(/\.exe$/i, ''));
}
/** Última linha útil da saída de erro, sem as molduras e cores do terminal. */
function lastLine(output) {
    const lines = output.replace(/\u001b\[[0-9;]*m/g, '').replace(/[\u2500-\u257f]/g, ' ').split(/\r?\n/).map(line => line.trim());
    return (lines.filter(Boolean).pop() || '').slice(0, 300);
}
/**
 * Executa o `mdd` com argumentos explícitos, sem shell, e devolve o JSON decodificado.
 * No Windows o `mdd.exe` é um lançador: encerrá-lo no timeout encerra também o Python filho.
 */
function runBoardCommand(command, args, cwd, timeoutMs = exports.BOARD_TIMEOUT_MS) {
    return new Promise((resolve, reject) => (0, child_process_1.execFile)(command, args, {
        cwd, windowsHide: true, shell: false, encoding: 'utf8', maxBuffer: MAX_OUTPUT_BYTES,
        timeout: timeoutMs, killSignal: 'SIGKILL', env: { ...(0, mddHubPolicy_1.buildMddEnv)(), NO_COLOR: '1' }
    }, (error, stdout, stderr) => {
        if (error) {
            // `killed` sem código é o timeout; o limite de saída também encerra, mas traz código próprio.
            if (error.killed && !error.code)
                return reject(new KanbanReadError('timeout'));
            if (error.code === 'ENOENT')
                return reject(new KanbanReadError('mdd-missing'));
            if (/No such command/i.test(stderr))
                return reject(new KanbanReadError('mdd-outdated'));
            return reject(new KanbanReadError('command-failed', lastLine(stderr) || lastLine(error.message)));
        }
        try {
            resolve(JSON.parse(stdout.replace(/^\uFEFF/, '')));
        }
        catch {
            reject(new KanbanReadError('invalid-json'));
        }
    }));
}
/**
 * Leitura do quadro para a extensão. Só consulta: nenhuma operação daqui grava em
 * `memory/`, e abrir arquivo ou copiar o prompt cabe a quem chama. As ações recebem o
 * `card_id` da última leitura, nunca um caminho vindo da tela.
 */
class KanbanBoardManager {
    static snapshot;
    static sequence = 0;
    /** Raiz do escopo MDD ativo; `undefined` quando a memória não está pronta. */
    static getActiveRoot() {
        const scope = sddScopeManager_1.SddScopeManager.getCurrentScope();
        return scope.state === 'ready' ? resolveBoardRoot(scope.root) : undefined;
    }
    /**
     * Raízes dos projetos conhecidos, com a ativa primeiro. As que não têm `memory/` pronta também vêm:
     * `load` as devolve em `skippedRoots`, para o quadro dizer o que ficou de fora. O Core é listado
     * mesmo sem ser um projeto do operador, então só conta quando está pronto ou é o escopo ativo.
     */
    static getKnownRoots() {
        const active = sddScopeManager_1.SddScopeManager.getCurrentScope();
        const scopes = sddScopeManager_1.SddScopeManager.getAvailableScopes().filter(scope => scope.state === 'ready' || scope.id !== 'core');
        return this.uniqueRoots([active, ...scopes].map(scope => resolveBoardRoot(scope.root) ?? scope.root));
    }
    /** Última leitura bem-sucedida. Uma falha posterior não a apaga. */
    static getSnapshot() {
        return this.snapshot;
    }
    /** Nunca rejeita: toda falha volta como estado de erro com mensagem pronta para a tela. */
    static async load(requested, timeoutMs = exports.BOARD_TIMEOUT_MS) {
        const sequence = ++this.sequence;
        try {
            const snapshot = await this.read(requested, timeoutMs);
            // Duas leituras simultâneas: a pedida por último prevalece, mesmo que a outra termine depois.
            if (sequence === this.sequence)
                this.snapshot = snapshot;
            return { state: 'ready', snapshot };
        }
        catch (error) {
            const known = error instanceof KanbanReadError ? error
                : new KanbanReadError('command-failed', lastLine(error instanceof Error ? error.message : String(error)));
            return {
                state: 'error',
                code: known.code,
                message: (0, kanbanBoardPolicy_1.describeBoardError)(known.code, localizationManager_1.LocalizationManager.currentLocale),
                ...(known.detail ? { detail: known.detail } : {})
            };
        }
    }
    /** Arquivo do card na última leitura, já validado; `undefined` se não puder ser aberto. */
    static resolveArtifact(cardId) {
        const found = this.find(cardId);
        return found && resolveBoardArtifact(found.root, found.card.sourcePath);
    }
    /** Prompt do card na última leitura, com topologia, autonomia e branch lidas da requisição. */
    static buildPrompt(cardId) {
        const found = this.find(cardId);
        if (!found)
            return undefined;
        const { card, root, snapshot } = found;
        const request = resolveBoardArtifact(root, card.requestPath);
        let metadata = {};
        try {
            if (request)
                metadata = (0, kanbanBoardPolicy_1.parsePromptMetadata)(fs.readFileSync(request, 'utf8'));
        }
        catch {
            // Requisição ilegível: o prompt sai com os campos "conforme a requisição".
        }
        const branch = snapshot.board.projects.find(project => project.id === card.projectId)?.branch;
        return (0, kanbanBoardPolicy_1.buildCardPrompt)(card, { repository: path.basename(root), root, branch, ...metadata }, localizationManager_1.LocalizationManager.currentLocale);
    }
    static find(cardId) {
        const snapshot = this.snapshot;
        const card = snapshot?.board.cards.find(item => item.cardId === cardId);
        const root = card && snapshot?.roots.get(card.projectId);
        return snapshot && card && root ? { card, root, snapshot } : undefined;
    }
    static uniqueRoots(roots) {
        const unique = new Map();
        // O `mdd board` também descarta a raiz repetida sem diferenciar caixa.
        for (const root of roots)
            if (root && !unique.has(root.toLowerCase()))
                unique.set(root.toLowerCase(), root);
        return [...unique.values()];
    }
    static async read(requested, timeoutMs) {
        if (!vscode.workspace.isTrusted)
            throw new KanbanReadError('untrusted-workspace');
        const roots = this.uniqueRoots(requested ? requested.map(resolveBoardRoot) : [this.getActiveRoot()]);
        if (!roots.length)
            throw new KanbanReadError('invalid-root');
        const skippedRoots = (requested || []).filter(root => !resolveBoardRoot(root));
        const command = locateMdd(workspaceLocator_1.WorkspaceLocator.getAiWorkspaceRoot(), vscode.workspace.getConfiguration('conn2flow').get('mddExecutable'));
        if (!command)
            throw new KanbanReadError('mdd-missing');
        const raw = await runBoardCommand(command, ['board', '--json', ...roots.flatMap(root => ['--path', root])], roots[0], timeoutMs);
        const parsed = (0, kanbanBoardPolicy_1.parseBoard)(raw);
        if (!parsed.ok)
            throw new KanbanReadError('incompatible-contract', parsed.reason);
        return { board: parsed.board, roots: this.mapRoots(parsed.board, roots), skippedRoots };
    }
    /** `projects[]` segue a ordem dos `--path`; o nome da pasta confere cada par. */
    static mapRoots(board, roots) {
        const mapped = new Map();
        if (board.projects.length !== roots.length)
            return mapped;
        board.projects.forEach((project, index) => {
            if (project.name.toLowerCase() === path.basename(roots[index]).toLowerCase())
                mapped.set(project.id, roots[index]);
        });
        return mapped;
    }
}
exports.KanbanBoardManager = KanbanBoardManager;
//# sourceMappingURL=kanbanBoardManager.js.map