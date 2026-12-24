import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import { LocalizationManager } from './localizationManager';
import { findExecutable } from '../executableLocator';
import { cloneRepository, CloneResult, CloneStatus, isGithubOwner } from '../gitClone';
import { TranslationKey } from '../localizationCatalog';
import { PREFERENCE_KEYS, PREFERENCE_SECTION, recognizeProjectId } from '../workspacePreferencesPolicy';
import { cssEnvironmentFolder, isVmProject, planCoreUpdate, planCssRebuild, planDeploy, planProjectDestination, planSyncFiles, ProjectEnvironmentData, sshAssets } from '../projectEnvironmentPolicy';
import { CommandReview } from './commandRunner';
import { normalizeVmConnection, VmConnection } from '../vmDiagnosticsPolicy';
import { extractProjectConfig, mergeProjectConfig, removeProjectConfig, scopedConfigFileName, serializeProjectConfig } from '../projectConfigEditorPolicy';

export interface DevProject {
  id: string;
  name: string;
  path: string;
  path_tests?: string;
  local?: boolean;
  url?: string;
  deploy_mode?: string;
  ssh_user?: string;
  ssh_host?: string;
  ssh_port?: number;
  ssh_target_path?: string;
}

/** Vale sem valor. O Core anterior à REQ-437 a ignora onde ainda não a exige. */
const REMOTE_CONFIRMATION = '--confirmar-remoto';

/** Comandos que gravam no ambiente de um projeto e só começam após a conferência do destino. */
const PROJECT_EFFECTS = {
  'project:sync-files': 'projects.syncFilesEffect',
  'project:sync-core': 'projects.syncCoreEffect',
  'project:update-all': 'projects.updateAllEffect',
  'project:deploy': 'projects.deployEffect',
  'css:rebuild': 'core.cssRebuildEffect'
} as const;

export type ReviewedProjectCommand = keyof typeof PROJECT_EFFECTS;

export function isReviewedProjectCommand(command: string): command is ReviewedProjectCommand {
  return Object.prototype.hasOwnProperty.call(PROJECT_EFFECTS, command);
}

/** Motivo exibido para cada repositório que não foi clonado. */
const CLONE_REASONS: Readonly<Record<CloneStatus | 'not-started', TranslationKey>> = {
  cloned: 'projects.cloneDone',
  cancelled: 'projects.cloneReasonCancelled',
  timeout: 'projects.cloneReasonTimeout',
  'destination-exists': 'projects.cloneReasonExists',
  'destination-invalid': 'projects.cloneReasonInvalid',
  'git-missing': 'projects.cloneGitMissing',
  failed: 'projects.cloneReasonFailed',
  'not-started': 'projects.cloneReasonNotStarted'
};

interface ScopedConfigSession {
  projectId: string;
  envPath: string;
  filePath: string;
  dir: string;
}

export class ProjectsManager {
  /** Buffers temporários do Editor Isolado de Dados do Projeto (REQ-080). */
  private static readonly scopedConfigSessions = new Map<string, ScopedConfigSession>();

  private static cloneActive = false;

  private static readonly targetProjectChangedEmitter = new vscode.EventEmitter<string>();
  public static readonly onTargetProjectChanged = this.targetProjectChangedEmitter.event;

  private static toGitPath(value: string): string {
    return value.replace(/^([A-Za-z]):[\\/]/, (_, drive: string) => `/${drive.toLowerCase()}/`).replace(/\\/g, '/');
  }

  private static getCoreRoot(): string | undefined {
    const envPath = this.getEnvironmentFilePath();
    return envPath ? path.resolve(path.dirname(envPath), '..', '..') : undefined;
  }

  private static getRepositoryParent(): string | undefined {
    const root = this.getCoreRoot() || vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    return root ? path.dirname(root) : undefined;
  }

  private static getGithubOwner(): string | undefined {
    const configured = vscode.workspace.getConfiguration('conn2flow').get<string>('githubOwner', '').trim();
    if (configured) return configured;
    const root = this.getCoreRoot();
    const configPath = root ? path.join(root, '.git', 'config') : undefined;
    if (!configPath || !fs.existsSync(configPath)) return undefined;
    const config = fs.readFileSync(configPath, 'utf8');
    return config.match(/github\.com[/:]([^/\s]+)\//i)?.[1];
  }
  public static getEnvironmentFilePath(): string | undefined {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
      return undefined;
    }

    for (const folder of workspaceFolders) {
      const candidates = [
        path.join(folder.uri.fsPath, 'dev-environment', 'data', 'environment.json'),
        path.join(folder.uri.fsPath, '..', 'conn2flow', 'dev-environment', 'data', 'environment.json'),
        path.join(folder.uri.fsPath, 'environment.json')
      ];

      for (const cand of candidates) {
        if (fs.existsSync(cand)) {
          return cand;
        }
      }
    }

    return undefined;
  }

  public static getEnvironmentTemplatePath(): string | undefined {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
      return undefined;
    }

    for (const folder of workspaceFolders) {
      const candidates = [
        path.join(folder.uri.fsPath, '..', 'conn2flow', 'dev-environment', 'templates', 'environment', 'environment.json'),
        path.join(folder.uri.fsPath, 'dev-environment', 'templates', 'environment', 'environment.json')
      ];

      for (const cand of candidates) {
        if (fs.existsSync(cand)) {
          return cand;
        }
      }
    }

    return undefined;
  }

  public static getEnvironmentData(): any | undefined {
    const envPath = this.getEnvironmentFilePath();
    if (!envPath || !fs.existsSync(envPath)) {
      return undefined;
    }

    try {
      const raw = fs.readFileSync(envPath, 'utf8');
      return JSON.parse(raw);
    } catch {
      return undefined;
    }
  }

  /**
   * `environment.json` continua sendo a fonte da verdade do pipeline; a
   * configuração `conn2flow.projects.activeId` só entra quando o arquivo não é
   * alcançável a partir do workspace aberto (REQ-049 / BATCH-051), evitando que
   * a seleção do operador se perca no reload da janela.
   */
  public static getTargetProject(): string | undefined {
    const data = this.getEnvironmentData();
    const target = data?.devEnvironment?.projectTarget;
    if (typeof target === 'string' && data?.devProjects?.[target]) {
      return target;
    }

    const persisted = recognizeProjectId(
      vscode.workspace.getConfiguration(PREFERENCE_SECTION).get<string>(PREFERENCE_KEYS.activeProjectId)
    );
    if (persisted && (!data?.devProjects || data.devProjects[persisted])) {
      return persisted;
    }

    return undefined;
  }

  public static getProject(projectId: string | undefined): DevProject | undefined {
    return projectId ? this.getProjectsList().find(project => project.id === projectId) : undefined;
  }

  public static isTargetVm(): boolean {
    const data = this.getEnvironmentData();
    return isVmProject(data, this.getTargetProject());
  }

  /** O arquivo que o Core em `root` vai ler, e não o que o painel leu. */
  private static readCoreEnvironment(root: string): ProjectEnvironmentData | undefined {
    try {
      return JSON.parse(fs.readFileSync(path.join(root, 'dev-environment', 'data', 'environment.json'), 'utf8'));
    } catch {
      return undefined;
    }
  }

  /** Transporte de um destino SSH e, sem `local: true`, o aviso de alvo remoto. */
  private static describeSsh(local: boolean): string {
    return LocalizationManager.t(local ? 'projects.syncFilesLocalServer' : 'projects.syncFilesRemoteServer');
  }

  private static remoteAlert(project: string, destination: string): string {
    return LocalizationManager.t('command.remoteAlert', { project, destination });
  }

  /** Endereço do site no `environment.json`, para o operador reconhecer o destino. */
  private static siteField(project: { url?: unknown } | undefined): CommandReview['fields'] {
    return typeof project?.url === 'string' && project.url.trim()
      ? [{ id: 'url', label: LocalizationManager.t('projects.siteAddress'), value: project.url }] : [];
  }

  /**
   * O transporte que a conferência considerou. O Core o lê do ambiente, onde ele vale mais que
   * o `environment.json`: por isso vai fixado na execução, inclusive quando ausente.
   */
  private static transport(): { transport: string; environment: { C2F_PROJECT_TRANSPORT: string | null } } {
    const transport = process.env.C2F_PROJECT_TRANSPORT ?? '';
    return { transport, environment: { C2F_PROJECT_TRANSPORT: transport || null } };
  }

  /** `PUBLIC_PATH` do `gestor/.env` do Core: é onde os assets saem quando o alvo não é SSH. */
  private static corePublicPath(root: string): string | undefined {
    let text: string;
    try {
      text = fs.readFileSync(path.join(root, 'gestor', '.env'), 'utf8');
    } catch {
      return undefined;
    }
    const value = /^[ \t]*PUBLIC_PATH[ \t]*=(.*)$/m.exec(text)?.[1].trim().replace(/^"+|"+$/g, '').replace(/^'+|'+$/g, '').trim();
    return value ? `${value.replace(/\\/g, '/').replace(/\/+$/, '')}/dist` : undefined;
  }

  /** Destino da última etapa das atualizações, que não é a mesma pasta dos arquivos. */
  private static assetsPlace(root: string, ssh: boolean, project: unknown, installed = false): { value: string; destination?: string } {
    const server = ssh ? sshAssets(project, installed) : undefined;
    const destination = ssh ? server?.destination : this.corePublicPath(root);
    if (!destination) {
      return { value: LocalizationManager.t('projects.assetsNone', ssh ? { key: 'ssh_public_path', file: 'environment.json' } : { key: 'PUBLIC_PATH', file: 'gestor/.env' }) };
    }
    return { value: server?.optional ? LocalizationManager.t('core.updateAssetsIfPublished', { destination }) : destination, destination };
  }

  /** Origem, destino, transporte e efeito reais de um comando que grava no ambiente do projeto. */
  public static reviewProjectCommand(command: ReviewedProjectCommand, root: string, projectId: string): CommandReview | undefined {
    const data = this.readCoreEnvironment(root);
    const { transport, environment } = this.transport();
    if (command === 'css:rebuild') return this.reviewCssRebuild(data, root, projectId);
    const deploy = command === 'project:deploy' ? planDeploy(data, projectId) : undefined;
    const plan = command === 'project:deploy' ? deploy : planProjectDestination(data, projectId, transport);
    // Só `project:sync-core` não lê a pasta do projeto; os outros não funcionam sem ela.
    const source = (deploy ?? planSyncFiles(data, projectId, transport))?.source;
    if (!plan || (!source && command !== 'project:sync-core')) return undefined;

    const place = (value: string) => this.placeInCore(root, value);
    const destinations = [plan.ssh || deploy ? plan.destination : place(plan.destination)];
    const project = data?.devProjects?.[projectId] as { path_tests?: unknown; url?: unknown } | undefined;
    if (command === 'project:update-all' && !plan.ssh && typeof project?.path_tests === 'string') {
      // Os arquivos vão para `target`; manutenção e CSS usam `path_tests`, que pode ser outra pasta.
      const tests = place(project.path_tests.replace(/\/$/, ''));
      if (project.path_tests.trim() && !destinations.includes(tests)) destinations.push(tests);
    }

    const update = command === 'project:update-all';
    const assets = update ? this.assetsPlace(root, plan.ssh, project) : undefined;
    // Por SSH, o `.env` de uma pasta local vence o do servidor na etapa de CSS.
    const cssNote = update && plan.ssh
      ? ` ${LocalizationManager.t('core.cssLocalEnv', { folder: place(cssEnvironmentFolder(project)) })}` : '';
    const written = [...destinations, ...(assets?.destination ? [assets.destination] : [])];

    const sourceLabel = LocalizationManager.t('projects.syncFilesSource');
    const coreSource = path.join(root, 'gestor');
    const sources = {
      'project:sync-files': [{ id: 'source', label: sourceLabel, value: place(source ?? '') }],
      'project:sync-core': [{ id: 'source', label: sourceLabel, value: coreSource }],
      'project:update-all': [
        { id: 'source', label: sourceLabel, value: place(source ?? '') },
        { id: 'coreSource', label: LocalizationManager.t('projects.coreSource'), value: coreSource },
        { id: 'maintenance', label: LocalizationManager.t('projects.maintenance'), value: LocalizationManager.t('projects.maintenanceOn') }
      ],
      'project:deploy': [{ id: 'source', label: sourceLabel, value: place(source ?? '') }]
    };
    return {
      summary: LocalizationManager.t(PROJECT_EFFECTS[command]) + (plan.local ? cssNote : ''),
      ...(plan.local ? {} : { alert: this.remoteAlert(projectId, written.join(' · ')) + cssNote }),
      environment,
      // Em VM local, as etapas de CSS e de assets de `project:update-all` também rodam no servidor.
      ...(!plan.local || (update && plan.ssh)
        ? { confirmedArgs: [REMOTE_CONFIRMATION] } : {}),
      fields: [
        { id: 'destination', label: LocalizationManager.t('projects.syncFilesDestination'), value: destinations.join(' · ') },
        { id: 'destinationKind', label: LocalizationManager.t('projects.syncFilesKind'), value: plan.ssh ? this.describeSsh(plan.local) : LocalizationManager.t(deploy ? 'core.updateApi' : 'projects.syncFilesFolder') },
        ...(assets ? [{ id: 'assets', label: LocalizationManager.t('projects.assets'), value: assets.value }] : []),
        ...(deploy ? [] : this.siteField(project)),
        ...sources[command]
      ]
    };
  }

  /** `css:rebuild` grava no banco do `.env` local ou, sem ele e com a confirmação, dentro do servidor SSH. */
  private static reviewCssRebuild(data: ProjectEnvironmentData | undefined, root: string, projectId: string): CommandReview | undefined {
    const { transport, environment } = this.transport();
    const plan = planCssRebuild(data, projectId, transport);
    if (!plan) return undefined;
    const destination = this.placeInCore(root, plan.destination);
    const say = (key: TranslationKey) => LocalizationManager.t(key, { project: projectId, destination, server: plan.server ?? '' });
    return {
      summary: say(PROJECT_EFFECTS['css:rebuild']) + (plan.server && plan.local ? ` ${say('core.cssRebuildRefused')}` : ''),
      ...(plan.local ? {} : {
        alert: say('core.cssRebuildRemote') + (plan.server ? ` ${say('core.cssRebuildRemoteServer')}` : ''),
        confirmedArgs: [REMOTE_CONFIRMATION]
      }),
      environment,
      fields: [
        { id: 'destination', label: LocalizationManager.t('core.cssRebuildFolder'), value: destination },
        ...(plan.server ? [{ id: 'server', label: LocalizationManager.t('core.cssRebuildServer'), value: plan.server }] : []),
        ...this.siteField(data?.devProjects?.[projectId] as { url?: unknown } | undefined)
      ]
    };
  }

  /** Os scripts rodam na raiz do Core: é dela que parte um caminho relativo. */
  private static placeInCore(root: string, value: string): string {
    return /^([A-Za-z]:)?[\\/]/.test(value) ? value : path.join(root, value);
  }

  /**
   * O alvo de `manager:update-all` vai sempre escrito em `--target=`. Sem alvo utilizável,
   * `--build-only` impede o Core de escolher um por conta própria.
   */
  public static reviewCoreUpdate(root: string): CommandReview | undefined {
    const data = this.readCoreEnvironment(root);
    const { transport, environment } = this.transport();
    const steps = planCoreUpdate(data, transport);
    if (!steps) return undefined;
    // CSS e assets são etapas próprias, com destinos próprios. Pela API, quem as faz é o servidor.
    const [first] = steps;
    const project = first?.id === '__core__' ? data?.devEnvironment : data?.devProjects?.[first?.id ?? ''];
    const ssh = first?.transport === 'ssh';
    const assets = first && first.transport !== 'api' ? this.assetsPlace(root, ssh, project, true) : undefined;
    const cssNote = ssh ? ` ${LocalizationManager.t('core.cssLocalEnv', { folder: this.placeInCore(root, cssEnvironmentFolder(project)) })}` : '';
    const remote = steps.filter(step => !step.local);
    const transports = { docker: () => LocalizationManager.t('core.updateDocker'), api: () => LocalizationManager.t('core.updateApi') };
    return {
      summary: LocalizationManager.t('core.updateEffect') + (remote.length ? '' : cssNote),
      ...(remote.length ? {
        alert: this.remoteAlert(steps[0].id, [...remote.map(step => step.destination), ...(ssh && assets ? [assets.value] : [])].join(' · ')) + cssNote
      } : {}),
      environment,
      confirmedArgs: steps.length ? [`--target=${steps[0].id}`, ...(remote.length ? [REMOTE_CONFIRMATION] : [])] : ['--build-only'],
      fields: [
        { id: 'source', label: LocalizationManager.t('projects.syncFilesSource'), value: path.join(root, 'gestor') },
        ...(steps.length ? steps.flatMap((step, index) => [
          { id: `destination${index || ''}`, label: LocalizationManager.t(index ? 'core.updateFallback' : 'core.updatePossible'), value: `${step.destination} [${step.id === '__core__' ? 'devEnvironment' : step.id}]` },
          { id: `destinationKind${index || ''}`, label: LocalizationManager.t('projects.syncFilesKind'), value: step.transport === 'ssh' ? this.describeSsh(step.local) : transports[step.transport]() }
        ]) : [{ id: 'destination', label: LocalizationManager.t('core.updatePossible'), value: LocalizationManager.t('core.updateBuildOnly') }]),
        ...(assets ? [{ id: 'assets', label: LocalizationManager.t('projects.assets'), value: assets.value }] : [])
      ]
    };
  }

  public static getTargetVmConnection(): VmConnection | undefined {
    const project = this.getProject(this.getTargetProject());
    return normalizeVmConnection(project ? {
      user: project.ssh_user,
      host: project.ssh_host,
      port: project.ssh_port ?? 22,
      targetPath: project.ssh_target_path
    } : undefined);
  }

  public static getProjectsList(): DevProject[] {
    const data = this.getEnvironmentData();
    const list: DevProject[] = [];

    if (data && data.devProjects) {
      for (const [id, proj] of Object.entries<any>(data.devProjects)) {
        list.push({
          id,
          name: proj.name || id,
          path: proj.path || '',
          path_tests: proj.path_tests,
          local: proj.local,
          url: proj.url,
          deploy_mode: proj.deploy_mode,
          ssh_user: proj.ssh_user,
          ssh_host: proj.ssh_host,
          ssh_port: proj.ssh_port,
          ssh_target_path: proj.ssh_target_path
        });
      }
    }

    return list;
  }

  public static async setTargetProject(projectId: string, onUpdated?: () => void): Promise<void> {
    const envPath = this.getEnvironmentFilePath();
    if (!envPath || !fs.existsSync(envPath)) {
      vscode.window.showErrorMessage(LocalizationManager.t('projects.environmentMissing'));
      return;
    }

    try {
      const data = this.getEnvironmentData();
      if (!data) return;

      if (!data.devEnvironment) {
        data.devEnvironment = {};
      }

      data.devEnvironment.projectTarget = projectId;
      fs.writeFileSync(envPath, JSON.stringify(data, null, 2), 'utf8');
      await this.persistActiveProjectId(projectId);
      this.targetProjectChangedEmitter.fire(projectId);

      vscode.window.setStatusBarMessage(LocalizationManager.t('projects.targetChanged', { target: projectId }), 3000);
      if (onUpdated) {
        onUpdated();
      }
    } catch (err: any) {
      vscode.window.showErrorMessage(LocalizationManager.t('common.error', { message: err.message }));
    }
  }

  /** Espelha o projeto alvo em `settings.json` para sobreviver ao reload. */
  private static async persistActiveProjectId(projectId: string): Promise<void> {
    const config = vscode.workspace.getConfiguration(PREFERENCE_SECTION);
    const target = vscode.workspace.workspaceFolders?.length
      ? vscode.ConfigurationTarget.Workspace
      : vscode.ConfigurationTarget.Global;

    try {
      await config.update(PREFERENCE_KEYS.activeProjectId, projectId, target);
    } catch {
      // environment.json permanece como fonte da verdade
    }
  }

  public static async addNewProject(onUpdated?: () => void): Promise<void> {
    const envPath = this.getEnvironmentFilePath();
    if (!envPath || !fs.existsSync(envPath)) {
      vscode.window.showErrorMessage(LocalizationManager.t('projects.environmentMissing'));
      return;
    }

    const coreRoot = this.getCoreRoot();
    const parent = this.getRepositoryParent();
    if (!coreRoot || !parent) {
      vscode.window.showErrorMessage(LocalizationManager.t('common.error', { message: 'Raiz dos repositórios não encontrada.' }));
      return;
    }
    const existingIds = new Set(Object.keys(this.getEnvironmentData()?.devProjects || {}));

    // REQ-080 / BATCH-082: todas as caixas usam ignoreFocusOut para sobreviver
    // ao Alt+Tab (copiar/colar de outra janela) e chegam pré-preenchidas e editáveis.
    const id = (await vscode.window.showInputBox({
      prompt: LocalizationManager.t('projects.idPrompt'),
      placeHolder: 'ex: meu-novo-projeto',
      ignoreFocusOut: true,
      validateInput: value => {
        const trimmed = value.trim();
        if (!trimmed) return LocalizationManager.t('projects.fieldRequired');
        if (!/^[a-zA-Z0-9._-]+$/.test(trimmed)) return LocalizationManager.t('projects.idInvalid');
        if (existingIds.has(trimmed)) return LocalizationManager.t('projects.idExists', { id: trimmed });
        return undefined;
      }
    }))?.trim();
    if (!id) return;

    const name = (await vscode.window.showInputBox({
      prompt: LocalizationManager.t('projects.namePrompt'),
      placeHolder: 'ex: Meu Novo Projeto',
      value: id,
      ignoreFocusOut: true,
      validateInput: value => value.trim() ? undefined : LocalizationManager.t('projects.fieldRequired')
    }))?.trim();
    if (!name) return;

    const isLocalChoice = await vscode.window.showQuickPick([LocalizationManager.t('common.yesLocal'), LocalizationManager.t('common.noRemote')], {
      placeHolder: LocalizationManager.t('projects.localPrompt'),
      ignoreFocusOut: true
    });
    if (!isLocalChoice) return;
    const isLocal = isLocalChoice === LocalizationManager.t('common.yesLocal');

    const defaultUrl = `http://localhost/${id}/`;
    const url = (await vscode.window.showInputBox({
      prompt: LocalizationManager.t('projects.urlPrompt'),
      placeHolder: 'ex: http://localhost/meu-novo-projeto/ ou https://meusite.com/',
      value: defaultUrl,
      ignoreFocusOut: true,
      validateInput: value => value.trim() ? undefined : LocalizationManager.t('projects.fieldRequired')
    }))?.trim();
    if (!url) return;

    const projectPath = (await vscode.window.showInputBox({
      prompt: LocalizationManager.t('projects.pathPrompt'),
      value: this.toGitPath(path.join(parent, id, 'gestor')),
      ignoreFocusOut: true,
      validateInput: value => value.trim() ? undefined : LocalizationManager.t('projects.fieldRequired')
    }))?.trim();
    if (!projectPath) return;

    let pathTests = '';
    if (isLocal) {
      const answer = await vscode.window.showInputBox({
        prompt: LocalizationManager.t('projects.pathTestsPrompt'),
        value: this.toGitPath(path.join(coreRoot, 'dev-environment', 'data', 'sites', 'localhost', id)) + '/',
        ignoreFocusOut: true
      });
      if (answer === undefined) return;
      pathTests = answer.trim();
    }

    try {
      const data = this.getEnvironmentData();
      if (!data) return;

      if (!data.devProjects) {
        data.devProjects = {};
      }

      data.devProjects[id] = {
        name,
        path: projectPath,
        path_tests: pathTests,
        local: isLocal,
        gitDeploy: false,
        gitDeployBaseRef: 'HEAD',
        url,
        api: {}
      };

      fs.writeFileSync(envPath, JSON.stringify(data, null, 2), 'utf8');
      vscode.window.setStatusBarMessage(LocalizationManager.t('projects.saved', { name, id }), 3000);

      if (onUpdated) {
        onUpdated();
      }
    } catch (err: any) {
      vscode.window.showErrorMessage(LocalizationManager.t('common.error', { message: err.message }));
    }
  }

  public static async syncWithTemplate(onUpdated?: () => void): Promise<void> {
    const templatePath = this.getEnvironmentTemplatePath();
    const envPath = this.getEnvironmentFilePath();

    if (!templatePath || !fs.existsSync(templatePath)) {
      vscode.window.showErrorMessage(LocalizationManager.t('projects.templateMissing'));
      return;
    }

    if (!envPath) {
      vscode.window.showErrorMessage(LocalizationManager.t('projects.environmentMissing'));
      return;
    }

    try {
      const templateRaw = fs.readFileSync(templatePath, 'utf8');
      const template = JSON.parse(templateRaw);

      let targetData: any = {};
      if (fs.existsSync(envPath)) {
        targetData = JSON.parse(fs.readFileSync(envPath, 'utf8'));
      }

      // Função de deep merge preservando dados existentes
      const mergeMissing = (tmpl: any, target: any) => {
        for (const key of Object.keys(tmpl)) {
          if (key === 'devProjects') continue; // Projetos reais não são sobrescritos

          if (target[key] === undefined) {
            target[key] = tmpl[key];
          } else if (typeof tmpl[key] === 'object' && tmpl[key] !== null && !Array.isArray(tmpl[key])) {
            mergeMissing(tmpl[key], target[key]);
          }
        }
      };

      mergeMissing(template, targetData);
      fs.writeFileSync(envPath, JSON.stringify(targetData, null, 2), 'utf8');

      vscode.window.setStatusBarMessage(LocalizationManager.t('projects.syncSucceeded'), 3000);
      if (onUpdated) {
        onUpdated();
      }
    } catch (err: any) {
      vscode.window.showErrorMessage(LocalizationManager.t('common.error', { message: err.message }));
    }
  }

  private static sessionKey(filePath: string): string {
    const normalized = path.normalize(filePath);
    return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
  }

  /**
   * REQ-080 / BATCH-082: abre um JSON temporário contendo somente
   * `devProjects[projectId]`, sem expor outros projetos nem chaves globais.
   */
  public static async openScopedProjectConfig(projectId: string | undefined): Promise<void> {
    if (!projectId) {
      vscode.window.showWarningMessage(LocalizationManager.t('projects.noTargetWarning'));
      return;
    }
    const envPath = this.getEnvironmentFilePath();
    if (!envPath || !fs.existsSync(envPath)) {
      vscode.window.showErrorMessage(LocalizationManager.t('projects.environmentMissing'));
      return;
    }

    let project: Record<string, unknown> | undefined;
    try {
      project = extractProjectConfig(JSON.parse(fs.readFileSync(envPath, 'utf8')), projectId);
    } catch (err: any) {
      vscode.window.showErrorMessage(LocalizationManager.t('projects.configEnvironmentInvalid', { message: err.message }));
      return;
    }
    if (!project) {
      vscode.window.showErrorMessage(LocalizationManager.t('projects.conflictProjectMissing', { project: projectId }));
      return;
    }

    try {
      let session = [...this.scopedConfigSessions.values()].find(item => item.projectId === projectId && fs.existsSync(item.filePath));
      const openDoc = session && vscode.workspace.textDocuments.find(doc => this.sessionKey(doc.uri.fsPath) === this.sessionKey(session!.filePath));
      if (!session) {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c2f-project-config-'));
        const filePath = path.join(dir, scopedConfigFileName(projectId));
        session = { projectId, envPath, filePath, dir };
        this.scopedConfigSessions.set(this.sessionKey(filePath), session);
        fs.writeFileSync(filePath, serializeProjectConfig(project), 'utf8');
      } else if (!openDoc?.isDirty) {
        session.envPath = envPath;
        fs.writeFileSync(session.filePath, serializeProjectConfig(project), 'utf8');
      }

      const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(session.filePath));
      await vscode.window.showTextDocument(doc, { preview: false });
      vscode.window.setStatusBarMessage(LocalizationManager.t('projects.configOpened', { project: projectId }), 4000);
    } catch (err: any) {
      vscode.window.showErrorMessage(LocalizationManager.t('common.error', { message: err.message }));
    }
  }

  /** Registra a sincronização ao salvar (Ctrl+S) e a limpeza ao fechar a aba. */
  public static registerScopedProjectConfigEditor(onUpdated?: () => void): vscode.Disposable {
    const onSave = vscode.workspace.onDidSaveTextDocument(doc => {
      const session = this.scopedConfigSessions.get(this.sessionKey(doc.uri.fsPath));
      if (session) {
        this.applyScopedProjectConfig(session, doc.getText(), onUpdated);
      }
    });
    const onClose = vscode.workspace.onDidCloseTextDocument(doc => {
      const key = this.sessionKey(doc.uri.fsPath);
      const session = this.scopedConfigSessions.get(key);
      if (session) {
        this.scopedConfigSessions.delete(key);
        this.removeScopedSessionFiles(session);
      }
    });
    return vscode.Disposable.from(onSave, onClose, { dispose: () => this.disposeScopedProjectConfigSessions() });
  }

  private static applyScopedProjectConfig(session: ScopedConfigSession, editedText: string, onUpdated?: () => void): boolean {
    let environmentText: string;
    try {
      environmentText = fs.readFileSync(session.envPath, 'utf8');
    } catch {
      vscode.window.showErrorMessage(LocalizationManager.t('projects.environmentMissing'));
      return false;
    }

    const result = mergeProjectConfig(environmentText, session.projectId, editedText);
    if (!result.ok) {
      const key = result.reason === 'invalidJson' ? 'projects.configInvalidJson'
        : result.reason === 'notObject' ? 'projects.configNotObject'
          : result.reason === 'environmentInvalid' ? 'projects.configEnvironmentInvalid'
            : 'projects.conflictProjectMissing';
      vscode.window.showErrorMessage(LocalizationManager.t(key, { project: session.projectId, message: result.message || '' }));
      return false;
    }

    try {
      fs.writeFileSync(session.envPath, result.text, 'utf8');
    } catch (err: any) {
      vscode.window.showErrorMessage(LocalizationManager.t('common.error', { message: err.message }));
      return false;
    }
    vscode.window.setStatusBarMessage(LocalizationManager.t('projects.configSaved', { project: session.projectId }), 4000);
    if (onUpdated) {
      onUpdated();
    }
    return true;
  }

  private static removeScopedSessionFiles(session: ScopedConfigSession): void {
    try {
      fs.rmSync(session.dir, { recursive: true, force: true });
    } catch {
      // Limpeza best-effort: o diretório fica em os.tmpdir() e contém apenas o próprio buffer.
    }
  }

  public static disposeScopedProjectConfigSessions(): void {
    for (const session of this.scopedConfigSessions.values()) {
      this.removeScopedSessionFiles(session);
    }
    this.scopedConfigSessions.clear();
  }

  /**
   * REQ-080 / BATCH-082 (pedido iterativo do operador): remove somente
   * `devProjects[projectId]` do `environment.json`, após confirmação modal.
   * Arquivos e repositórios do projeto no disco não são tocados.
   */
  public static async deleteProject(projectId: string | undefined, onUpdated?: () => void): Promise<boolean> {
    if (!projectId) {
      return false;
    }
    const envPath = this.getEnvironmentFilePath();
    if (!envPath || !fs.existsSync(envPath)) {
      vscode.window.showErrorMessage(LocalizationManager.t('projects.environmentMissing'));
      return false;
    }

    const confirmLabel = LocalizationManager.t('projects.deleteConfirmButton');
    const answer = await vscode.window.showWarningMessage(
      LocalizationManager.t('projects.deleteConfirm', { project: projectId }),
      { modal: true, detail: LocalizationManager.t('projects.deleteConfirmDetail', { project: projectId }) },
      confirmLabel
    );
    if (answer !== confirmLabel) {
      return false;
    }

    try {
      const result = removeProjectConfig(fs.readFileSync(envPath, 'utf8'), projectId);
      if (!result.ok) {
        const key = result.reason === 'environmentInvalid' ? 'projects.configEnvironmentInvalid' : 'projects.conflictProjectMissing';
        vscode.window.showErrorMessage(LocalizationManager.t(key, { project: projectId, message: result.message || '' }));
        return false;
      }
      fs.writeFileSync(envPath, result.text, 'utf8');
      if (result.wasTarget) {
        this.targetProjectChangedEmitter.fire('');
      }
      vscode.window.setStatusBarMessage(LocalizationManager.t('projects.deleted', { project: projectId }), 5000);
      if (onUpdated) {
        onUpdated();
      }
      return true;
    } catch (err: any) {
      vscode.window.showErrorMessage(LocalizationManager.t('common.error', { message: err.message }));
      return false;
    }
  }

  public static async openActiveEnvironment(): Promise<void> {
    const envPath = this.getEnvironmentFilePath();
    if (envPath && fs.existsSync(envPath)) {
      const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(envPath));
      await vscode.window.showTextDocument(doc);
    } else {
      vscode.window.showErrorMessage(LocalizationManager.t('projects.environmentMissing'));
    }
  }

  public static async openTemplateEnvironment(): Promise<void> {
    const tmplPath = this.getEnvironmentTemplatePath();
    if (tmplPath && fs.existsSync(tmplPath)) {
      const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(tmplPath));
      await vscode.window.showTextDocument(doc);
    } else {
      vscode.window.showErrorMessage(LocalizationManager.t('projects.templateMissing'));
    }
  }

  public static checkAdjacentRepositories(): { name: string; exists: boolean; path: string }[] {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) return [];

    const rootParent = this.getRepositoryParent() || path.join(workspaceFolders[0].uri.fsPath, '..');
    const repos = ['conn2flow', 'lumix', 'transformamp', 'conn2flow-site'];

    return repos.map(repo => {
      const full = path.join(rootParent, repo);
      return {
        name: repo,
        exists: fs.existsSync(full),
        path: full
      };
    });
  }

  /** `_runInTerminal` permanece na assinatura por compatibilidade; a clonagem não usa mais o terminal. */
  public static async cloneMissingRepository(_runInTerminal: (cmd: string) => void, onUpdated?: () => void): Promise<void> {
    if (!vscode.workspace.isTrusted) {
      vscode.window.showWarningMessage(LocalizationManager.t('command.trustRequired'));
      return;
    }
    if (this.cloneActive) {
      vscode.window.showWarningMessage(LocalizationManager.t('projects.cloneBusy'));
      return;
    }

    const repos = this.checkAdjacentRepositories();
    const missing = repos.filter(r => !r.exists);

    if (missing.length === 0) {
      vscode.window.setStatusBarMessage(LocalizationManager.t('projects.allPresent'), 3000);
      return;
    }

    let owner = this.getGithubOwner();
    if (!owner) {
      owner = await vscode.window.showInputBox({ prompt: LocalizationManager.t('projects.githubOwnerPrompt') });
    }
    if (!owner) return;
    if (!isGithubOwner(owner)) {
      vscode.window.showErrorMessage(LocalizationManager.t('projects.cloneOwnerInvalid', { owner }));
      return;
    }

    const items = missing.map(m => ({
      label: `📥 Clonar ${m.name}`,
      description: `https://github.com/${owner}/${m.name}.git`,
      repo: m.name
    }));

    if (missing.length > 1) {
      items.unshift({
        label: '🚀 Clonar TODOS os Repositórios Faltantes',
        description: missing.map(m => m.name).join(', '),
        repo: '__all__'
      });
    }

    const sel = await vscode.window.showQuickPick(items, {
      placeHolder: LocalizationManager.t('projects.clonePrompt')
    });
    if (!sel) return;

    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) return;
    const parentPath = this.getRepositoryParent() || path.join(workspaceFolders[0].uri.fsPath, '..');
    const names = sel.repo === '__all__' ? missing.map(m => m.name) : [sel.repo];
    await this.cloneRepositories(owner, names, parentPath);
    onUpdated?.();
  }

  /** Clona em sequência, sem shell, e informa o resultado confirmado de cada repositório. */
  private static async cloneRepositories(owner: string, names: readonly string[], parentPath: string): Promise<void> {
    const git = findExecutable('git');
    if (!git) {
      vscode.window.showErrorMessage(LocalizationManager.t('projects.cloneGitMissing'));
      return;
    }

    // Dois seletores podem estar abertos ao mesmo tempo; a checagem vale também na hora de iniciar.
    if (this.cloneActive) {
      vscode.window.showWarningMessage(LocalizationManager.t('projects.cloneBusy'));
      return;
    }

    const results = new Map<string, CloneResult>();
    let cancelled = false;
    this.cloneActive = true;
    try {
      await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: LocalizationManager.t('projects.cloneTitle'),
        cancellable: true
      }, async (progress, token) => {
        const controller = new AbortController();
        const subscription = token.onCancellationRequested(() => controller.abort());
        if (token.isCancellationRequested) controller.abort();
        try {
          for (const [index, name] of names.entries()) {
            if (controller.signal.aborted) break;
            const step = `${index + 1}/${names.length} · ${name}`;
            progress.report({ message: step });
            let shown = '';
            const result = await cloneRepository({
              git,
              url: `https://github.com/${owner}/${name}.git`,
              parent: parentPath,
              name,
              signal: controller.signal,
              onProgress: line => {
                // O Git repete a mesma etapa a cada 1%; a notificação só muda a cada 10%.
                const key = line.replace(/(\d)%.*$/, '%');
                if (key === shown) return;
                shown = key;
                progress.report({ message: `${step} · ${line}` });
              }
            });
            results.set(name, result);
            if (result.status === 'git-missing') break;
          }
        } finally {
          subscription.dispose();
        }
        cancelled = controller.signal.aborted;
      });
    } finally {
      this.cloneActive = false;
    }
    this.reportCloneResults(names, results, cancelled, parentPath);
  }

  private static reportCloneResults(
    names: readonly string[],
    results: ReadonlyMap<string, CloneResult>,
    cancelled: boolean,
    parentPath: string
  ): void {
    const cloned = names.filter(name => results.get(name)?.status === 'cloned');
    if (cloned.length === names.length) {
      vscode.window.setStatusBarMessage(
        LocalizationManager.t('projects.cloneDone', { names: cloned.join(', '), path: parentPath }),
        10000
      );
      return;
    }

    const problems = names.filter(name => !cloned.includes(name)).map(name => {
      const result = results.get(name);
      const reason = LocalizationManager.t(CLONE_REASONS[result?.status || 'not-started'], { detail: result?.detail || '-' });
      const leftover = result?.leftover
        ? ` ${LocalizationManager.t('projects.cloneLeftover', { path: result.leftover })}`
        : '';
      return `${name}: ${reason}${leftover}`;
    }).join(' · ');
    const message = LocalizationManager.t(cancelled ? 'projects.cloneCancelled' : 'projects.cloneIncomplete', {
      done: cloned.length,
      total: names.length,
      names: cloned.join(', ') || '-',
      problems
    });
    if (cancelled || cloned.length > 0) vscode.window.showWarningMessage(message);
    else vscode.window.showErrorMessage(message);
  }

  public static async scaffoldNewSatelliteProject(onUpdated?: () => void): Promise<void> {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
      vscode.window.showErrorMessage(LocalizationManager.t('common.noWorkspace'));
      return;
    }

    const id = await vscode.window.showInputBox({
      prompt: LocalizationManager.t('projects.idPrompt'),
      placeHolder: 'ex: meu-satelite'
    });
    if (!id) return;

    const name = await vscode.window.showInputBox({
      prompt: LocalizationManager.t('projects.namePrompt'),
      placeHolder: 'ex: Meu Projeto Satélite'
    });
    if (!name) return;

    const url = await vscode.window.showInputBox({
      prompt: LocalizationManager.t('projects.urlPrompt'),
      placeHolder: `ex: http://localhost/${id}/`
    });

    const isLocalChoice = await vscode.window.showQuickPick([LocalizationManager.t('common.yesLocal'), LocalizationManager.t('common.noRemote')], {
      placeHolder: LocalizationManager.t('projects.localPrompt')
    });
    const isLocal = isLocalChoice ? isLocalChoice === LocalizationManager.t('common.yesLocal') : true;

    try {
      const parentDir = path.join(workspaceFolders[0].uri.fsPath, '..');
      const projectDir = path.join(parentDir, id);

      // Criar pastas físicas do scaffold
      const subdirs = [
        path.join(projectDir, 'gestor', 'modulos'),
        path.join(projectDir, 'gestor', 'assets'),
        path.join(projectDir, 'gestor', 'resources'),
        path.join(projectDir, 'docs')
      ];

      for (const d of subdirs) {
        if (!fs.existsSync(d)) {
          fs.mkdirSync(d, { recursive: true });
        }
      }

      // Criar README.md básico
      const readmePath = path.join(projectDir, 'README.md');
      if (!fs.existsSync(readmePath)) {
        const readmeContent = `# ${name}\n\nProjeto satélite Conn2Flow provisionado via Conn2Flow Dev Tools.\n\n- **Identificador**: \`${id}\`\n- **URL**: ${url || `http://localhost/${id}/`}\n- **Criado em**: ${new Date().toISOString()}\n`;
        fs.writeFileSync(readmePath, readmeContent, 'utf8');
      }

      // Cadastrar no environment.json ativo
      const envPath = this.getEnvironmentFilePath();
      if (envPath && fs.existsSync(envPath)) {
        const data = JSON.parse(fs.readFileSync(envPath, 'utf8'));
        if (!data.devProjects) data.devProjects = {};

        const coreRoot = this.getCoreRoot();
        if (!coreRoot) throw new Error('Raiz do Core não encontrada.');
        data.devProjects[id] = {
          name,
          path: this.toGitPath(path.join(projectDir, 'gestor')),
          path_tests: isLocal ? this.toGitPath(path.join(coreRoot, 'dev-environment', 'data', 'sites', 'localhost', id)) + '/' : '',
          local: isLocal,
          gitDeploy: false,
          gitDeployBaseRef: 'HEAD',
          url: url || `http://localhost/${id}/`,
          api: {
            access_token: '',
            refresh_token: '',
            token_type: 'Bearer',
            expires_in: 3600,
            scope: 'read write'
          }
        };

        fs.writeFileSync(envPath, JSON.stringify(data, null, 2), 'utf8');
      }

      vscode.window.setStatusBarMessage(LocalizationManager.t('projects.scaffolded', { name, id }), 3000);
      if (onUpdated) {
        onUpdated();
      }
    } catch (err: any) {
      vscode.window.showErrorMessage(LocalizationManager.t('common.error', { message: err.message }));
    }
  }
}
