"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isVmProject = isVmProject;
exports.isLocalVmProject = isLocalVmProject;
exports.coreTreatsAsLocal = coreTreatsAsLocal;
exports.planProjectDestination = planProjectDestination;
exports.planSyncFiles = planSyncFiles;
exports.planCssRebuild = planCssRebuild;
exports.planDeploy = planDeploy;
exports.planCoreUpdate = planCoreUpdate;
function isVmProject(data, projectId) {
    if (!data || !projectId)
        return false;
    const deployMode = data.devProjects?.[projectId]?.deploy_mode;
    return typeof deployMode === 'string' && deployMode.trim().toLocaleLowerCase('en-US') === 'ssh';
}
function isLocalVmProject(data, projectId) {
    if (!isVmProject(data, projectId) || !projectId)
        return false;
    return data?.devProjects?.[projectId]?.local === true;
}
/** Texto ou número de uma chave; qualquer outro tipo vale como ausente. */
function readKey(project, key) {
    const value = project?.[key];
    return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}
/** O Core aceita textos como `"true"` (`FILTER_VALIDATE_BOOLEAN`); o painel, só o booleano. */
function coreTreatsAsLocal(value) {
    return ['true', '1', 'on', 'yes'].includes(String(value).trim().toLocaleLowerCase('en-US'));
}
function ownProject(data, projectId) {
    const projects = data?.devProjects;
    return projects && Object.prototype.hasOwnProperty.call(projects, projectId)
        ? projects[projectId]
        : undefined;
}
/** `usuario@servidor:/caminho (SSH porta)`, ou `undefined` se o Core recusaria os dados. */
function sshDestination(project) {
    const [host, user, remotePath] = ['ssh_host', 'ssh_user', 'ssh_target_path'].map(key => readKey(project, key));
    const port = readKey(project, 'ssh_port') || '22';
    if (!host || !user || !/^\/./.test(remotePath) || !/^\d+$/.test(port))
        return undefined;
    return `${user}@${host}:${remotePath.replace(/\/$/, '')} (SSH ${port})`;
}
/**
 * Destino dos comandos de projeto, pela regra dos scripts do Core
 * (`lib/project-transport.sh`). `transport` é a variável `C2F_PROJECT_TRANSPORT`,
 * que lá vale mais que o arquivo. `folders` são as chaves de pasta, na ordem em
 * que o comando as lê.
 * Devolve `undefined` quando o destino não pode ser conhecido.
 */
function planProjectDestination(data, projectId, transport = '', folders = ['target', 'path_tests']) {
    const project = ownProject(data, projectId);
    const local = project?.local === true;
    const mode = transport === 'ssh' ? 'ssh' : transport === 'docker' ? 'local' : readKey(project, 'deploy_mode');
    if (['', 'local', 'docker'].includes(mode)) {
        const destination = (folders.map(key => readKey(project, key)).find(Boolean) ?? '').replace(/\/$/, '');
        return destination ? { destination, ssh: false, local } : undefined;
    }
    const destination = mode === 'ssh' ? sshDestination(project) : undefined;
    return destination ? { destination, ssh: true, local } : undefined;
}
/**
 * Origem e destino de `project:sync-files` (`synchronize-project.sh`).
 * Devolve `undefined` quando um dos dois não pode ser conhecido.
 */
function planSyncFiles(data, projectId, transport = '') {
    const plan = planProjectDestination(data, projectId, transport);
    if (!plan)
        return undefined;
    const source = readKey(ownProject(data, projectId), 'path').replace(/\/$/, '');
    return source ? { source, ...plan } : undefined;
}
/** Pasta cujo `.env` define o banco de `css:rebuild`, pela ordem do Core, e o servidor do projeto, se houver. */
function planCssRebuild(data, projectId, transport = '') {
    const folders = ['path_tests', 'target', 'path'];
    const plan = planProjectDestination(data, projectId, transport, folders);
    if (!plan?.ssh)
        return plan;
    // Sem `--confirmar-remoto`, que o painel não envia, o Core nunca executa no servidor.
    const local = planProjectDestination(data, projectId, 'docker', folders);
    return local && { ...plan, destination: local.destination, server: plan.destination };
}
/** Pasta enviada e endereço do site que `project:deploy` atualiza por HTTP (`deploy-project-v2.sh`). */
function planDeploy(data, projectId) {
    const project = ownProject(data, projectId);
    const [source, destination] = [readKey(project, 'path'), readKey(project, 'url')];
    return source && destination ? { source, destination, ssh: false, local: project?.local === true } : undefined;
}
/**
 * Destinos que `manager:update-all` pode atingir sem opções, na ordem do Core
 * (`CoreTransportResolver`): primeiro o projeto alvo, depois o `devEnvironment`.
 * SSH e API encerram a busca. O Docker só vale se o contêiner estiver ativo, e o
 * painel não consulta o Docker: os destinos seguintes também são devolvidos.
 * Lista vazia: o Core só compila. `undefined`: há um destino SSH inválido.
 *
 * O Core aceita `"true"` como local, e o `devEnvironment` sem a marca também. Eles
 * entram na lista, mas com `local: false`, para serem mostrados como remotos.
 */
function planCoreUpdate(data, transport = '') {
    const CORE = '__core__';
    const asObject = (value) => (value && typeof value === 'object' ? value : undefined);
    const core = asObject(data?.devEnvironment);
    const projects = asObject(data?.devProjects) ?? {};
    const steps = [];
    for (const id of new Set([readKey(core, 'projectTarget').trim(), core ? CORE : ''])) {
        const project = id === CORE ? core : Object.prototype.hasOwnProperty.call(projects, id) ? asObject(projects[id]) : undefined;
        if (!project)
            continue;
        const read = (key) => readKey(project, key).trim();
        if (id !== CORE && !['path_tests', 'target', 'path'].some(read))
            continue;
        const mode = read('deploy_mode').toLocaleLowerCase('en-US');
        const complete = ['ssh_host', 'ssh_user', 'ssh_target_path'].every(read);
        if ((transport || mode) === 'ssh' && !complete)
            continue;
        if (!coreTreatsAsLocal(project.local ?? id === CORE))
            continue;
        const local = project.local === true;
        if (mode === 'ssh' || (!mode && complete)) {
            const destination = sshDestination(project);
            return destination ? [...steps, { id, transport: 'ssh', destination, local }] : undefined;
        }
        if (read('dockerPath') || mode === 'docker') {
            steps.push({ id, transport: 'docker', destination: `conn2flow-app:${read('dockerPath')}`, local });
        }
        const url = readKey(project, 'api_url') || readKey(project, 'url') || (id === CORE ? readKey(project, 'accessURL') : '');
        if (url && (readKey(asObject(project.api), 'access_token') || read('api_token'))) {
            return [...steps, { id, transport: 'api', destination: url, local }];
        }
    }
    return steps;
}
//# sourceMappingURL=projectEnvironmentPolicy.js.map