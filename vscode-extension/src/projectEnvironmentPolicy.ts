export interface ProjectEnvironmentEntry {
  deploy_mode?: unknown;
  local?: unknown;
}

/** O que `project:sync-files` vai ler e onde vai gravar. */
export interface SyncFilesPlan {
  source: string;
  destination: string;
  ssh: boolean;
  local: boolean;
}

export interface ProjectEnvironmentData {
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

export function isLocalVmProject(
  data: ProjectEnvironmentData | undefined,
  projectId: string | undefined
): boolean {
  if (!isVmProject(data, projectId) || !projectId) return false;
  const local = data?.devProjects?.[projectId]?.local;
  return local === true || (typeof local === 'string' && local.trim().toLocaleLowerCase('en-US') === 'true');
}

/**
 * Origem e destino de `project:sync-files`, pela regra dos scripts do Core
 * (`synchronize-project.sh` e `lib/project-transport.sh`). `transport` é a
 * variável `C2F_PROJECT_TRANSPORT`, que lá vale mais que o arquivo.
 * Devolve `undefined` quando o destino não pode ser conhecido.
 */
export function planSyncFiles(
  data: ProjectEnvironmentData | undefined,
  projectId: string,
  transport = ''
): SyncFilesPlan | undefined {
  const project = data?.devProjects?.[projectId] as Record<string, unknown> | undefined;
  const read = (key: string) => {
    const value = project?.[key];
    return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  };
  const source = read('path').replace(/\/$/, '');
  if (!source) return undefined;
  const flag = project?.local;
  const local = flag === true || (typeof flag === 'string' && flag.trim().toLocaleLowerCase('en-US') === 'true');

  const mode = transport === 'ssh' ? 'ssh' : transport === 'docker' ? 'local' : read('deploy_mode');
  if (['', 'local', 'docker'].includes(mode)) {
    const destination = (read('target') || read('path_tests')).replace(/\/$/, '');
    return destination ? { source, destination, ssh: false, local } : undefined;
  }
  if (mode !== 'ssh') return undefined;

  const [host, user, remotePath, port] = [read('ssh_host'), read('ssh_user'), read('ssh_target_path'), read('ssh_port') || '22'];
  if (!host || !user || !/^\/./.test(remotePath) || !/^\d+$/.test(port)) return undefined;
  return { source, destination: `${user}@${host}:${remotePath.replace(/\/$/, '')} (SSH ${port})`, ssh: true, local };
}
