export interface ProjectEnvironmentEntry {
  deploy_mode?: unknown;
  local?: unknown;
}

/** Onde um comando de projeto vai gravar. `local` só vale com `true` booleano no arquivo. */
export interface ProjectDestination {
  destination: string;
  ssh: boolean;
  local: boolean;
}

/** O que `project:sync-files` vai ler e onde vai gravar. */
export interface SyncFilesPlan extends ProjectDestination {
  source: string;
}

/** Um destino possível de `manager:update-all`, na ordem em que o Core tenta. */
export interface CoreUpdateStep {
  id: string;
  transport: 'ssh' | 'docker' | 'api';
  destination: string;
  local: boolean;
}

export interface ProjectEnvironmentData {
  devEnvironment?: unknown;
  devProjects?: Record<string, ProjectEnvironmentEntry>;
}

export function isVmProject(
  data: ProjectEnvironmentData | undefined,
  projectId: string | undefined
): boolean {
  if (!data || !projectId) return false;
  const deployMode = data.devProjects?.[projectId]?.deploy_mode;
  return typeof deployMode === 'string' && deployMode.trim().toLocaleLowerCase('en-US') === 'ssh';
}

/** Texto ou número de uma chave; qualquer outro tipo vale como ausente. */
function readKey(project: Record<string, unknown> | undefined, key: string): string {
  const value = project?.[key];
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

function ownProject(data: ProjectEnvironmentData | undefined, projectId: string): Record<string, unknown> | undefined {
  const projects = data?.devProjects;
  return projects && Object.prototype.hasOwnProperty.call(projects, projectId)
    ? projects[projectId] as Record<string, unknown> | undefined
    : undefined;
}

/** `usuario@servidor:/caminho (SSH porta)`, ou `undefined` se o Core recusaria os dados. */
function sshDestination(project: Record<string, unknown> | undefined): string | undefined {
  const [host, user, remotePath] = ['ssh_host', 'ssh_user', 'ssh_target_path'].map(key => readKey(project, key));
  const port = readKey(project, 'ssh_port') || '22';
  if (!host || !user || !/^\/./.test(remotePath) || !/^\d+$/.test(port)) return undefined;
  return `${user}@${host}:${remotePath.replace(/\/$/, '')} (SSH ${port})`;
}

/**
 * Destino dos comandos de projeto, pela regra dos scripts do Core
 * (`lib/project-transport.sh`). `transport` é a variável `C2F_PROJECT_TRANSPORT`,
 * que lá vale mais que o arquivo. `folders` são as chaves de pasta, na ordem em
 * que o comando as lê.
 * Devolve `undefined` quando o destino não pode ser conhecido.
 */
export function planProjectDestination(
  data: ProjectEnvironmentData | undefined,
  projectId: string,
  transport = '',
  folders: readonly string[] = ['target', 'path_tests']
): ProjectDestination | undefined {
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
export function planSyncFiles(
  data: ProjectEnvironmentData | undefined,
  projectId: string,
  transport = ''
): SyncFilesPlan | undefined {
  const plan = planProjectDestination(data, projectId, transport);
  if (!plan) return undefined;
  const source = readKey(ownProject(data, projectId), 'path').replace(/\/$/, '');
  return source ? { source, ...plan } : undefined;
}

/**
 * Pasta cujo `.env` define o banco de `css:rebuild`, pela ordem do Core, e o servidor do
 * projeto, se houver. Com `--confirmar-remoto` e sem esse `.env`, o Core roda no servidor.
 */
export function planCssRebuild(
  data: ProjectEnvironmentData | undefined,
  projectId: string,
  transport = ''
): (ProjectDestination & { server?: string }) | undefined {
  const folders = ['path_tests', 'target', 'path'];
  const plan = planProjectDestination(data, projectId, transport, folders);
  if (!plan?.ssh) return plan;
  const local = planProjectDestination(data, projectId, 'docker', folders);
  return local && { ...plan, destination: local.destination, server: plan.destination };
}

/**
 * Pasta deste computador cujo `.env`, se existir, define o banco do CSS em um comando que grava
 * por SSH. `project` é o projeto ou, para `__core__`, o `devEnvironment`.
 */
export function cssEnvironmentFolder(project: unknown): string {
  const entry = project && typeof project === 'object' ? project as Record<string, unknown> : undefined;
  return ['path_tests', 'target', 'path', 'source'].map(key => readKey(entry, key).trim()).find(Boolean) ?? 'gestor';
}

/**
 * `dist/` do servidor que recebe os assets, ou `undefined` sem `ssh_public_path`.
 * Com `installed`, como em `manager:update-all`, o Core ainda tenta o `public_html` vizinho
 * da instalação, mas só se ele já tiver um `dist/` publicado (`optional`).
 */
export function sshAssets(project: unknown, installed = false): { destination: string; optional: boolean } | undefined {
  const entry = project && typeof project === 'object' ? project as Record<string, unknown> : undefined;
  const read = (key: string) => readKey(entry, key).trim();
  const folder = (value: string) => value.replace(/\\/g, '/').replace(/\/+$/, '');
  const declared = folder(read('ssh_public_path'));
  if (!declared && !installed) return undefined;
  const target = folder(read('ssh_target_path'));
  const place = declared || `${target.slice(0, target.lastIndexOf('/'))}/public_html`;
  return { destination: `${read('ssh_user')}@${read('ssh_host')}:${place}/dist`, optional: !declared };
}

/** Pasta enviada e endereço do site que `project:deploy` atualiza por HTTP (`deploy-project-v2.sh`). */
export function planDeploy(data: ProjectEnvironmentData | undefined, projectId: string): SyncFilesPlan | undefined {
  const project = ownProject(data, projectId);
  const [source, destination] = [readKey(project, 'path'), readKey(project, 'url')];
  return source && destination ? { source, destination, ssh: false, local: project?.local === true } : undefined;
}

/**
 * Destinos do único alvo que o painel escreve em `manager:update-all --target=`, na ordem
 * de transporte do Core (`CoreTransportResolver`). O projeto alvo só serve com `local: true`
 * booleano; sem ele ou sem transporte, o alvo é o `devEnvironment` (`__core__`).
 * O Docker só vale se o contêiner estiver ativo, e o painel não o consulta: a API do
 * mesmo alvo também é devolvida.
 * Lista vazia: não há alvo, e resta só compilar. `undefined`: há um destino SSH inválido.
 *
 * O `devEnvironment` só é usado com `local: true` ou sem a chave `local`. Sem ela, é local
 * em Docker, que é desta máquina, e remoto por SSH ou API.
 */
export function planCoreUpdate(data: ProjectEnvironmentData | undefined, transport = ''): CoreUpdateStep[] | undefined {
  const CORE = '__core__';
  const asObject = (value: unknown) => (value && typeof value === 'object' ? value as Record<string, unknown> : undefined);
  const core = asObject(data?.devEnvironment);
  const projects = asObject(data?.devProjects) ?? {};

  for (const id of new Set([readKey(core, 'projectTarget').trim(), core ? CORE : ''])) {
    const project = id === CORE ? core : Object.prototype.hasOwnProperty.call(projects, id) ? asObject(projects[id]) : undefined;
    if (!project) continue;
    const read = (key: string) => readKey(project, key).trim();
    if (id !== CORE && !['path_tests', 'target', 'path'].some(read)) continue;

    const mode = read('deploy_mode').toLocaleLowerCase('en-US');
    const complete = ['ssh_host', 'ssh_user', 'ssh_target_path'].every(read);
    if ((transport || mode) === 'ssh' && !complete) continue;
    const local = project.local === true;
    // Sem a chave, o devEnvironment ainda serve; com outro valor, nenhum dos dois.
    if (!local && (id !== CORE || project.local !== undefined)) continue;

    const steps: CoreUpdateStep[] = [];
    if (mode === 'ssh' || (!mode && complete)) {
      const destination = sshDestination(project);
      return destination ? [{ id, transport: 'ssh', destination, local }] : undefined;
    }
    if (read('dockerPath') || mode === 'docker') {
      steps.push({ id, transport: 'docker', destination: `conn2flow-app:${read('dockerPath')}`, local: true });
    }
    const url = readKey(project, 'api_url') || readKey(project, 'url') || (id === CORE ? readKey(project, 'accessURL') : '');
    if (url && (readKey(asObject(project.api), 'access_token') || read('api_token'))) {
      steps.push({ id, transport: 'api', destination: url, local });
    }
    if (steps.length) return steps;
  }
  return [];
}
