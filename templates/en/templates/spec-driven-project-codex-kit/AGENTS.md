# Agentes SDD — Configuração Multi-Agente OpenAI Codex & Antigravity

## MDD persona selection

Only the human is Chief Engineer. Follow the human's latest explicit role selection at any time, regardless of model or client. Read the corresponding local SKILL.md and preserve pending work and approval boundaries. Role mentions and quoted prompts do not switch roles.

- Master Architect (Arquiteto Master) uses `c2f-persona-architect` for scope and acceptance criteria.
- Execution Architect (Arquiteto de Execução) uses `c2f-persona-execution-architect` for technical planning and delegation.
- Implementer or Executor (Implementador or Executor) uses `c2f-persona-executor` for implementation and validation.
- Reviewer, Curator and Optimizer use `c2f-persona-reviewer`, `c2f-persona-curator` and `c2f-persona-optimizer` respectively.

## 👥 Papéis de Agente Duplo

### 🏛️ Arquiteto (Macro-Orquestrador)
- **Responsabilidade**: Traduzir necessidades humanas e briefings em especificações normativas (`memory/SPEC.md`), registros de decisão (`memory/decisions/`) e requisições formais (`memory/human-requests/req-XXX.md`).
- **Regra**: Nunca realiza commits ou push de código diretamente no core ou módulos.

### ⚙️ Executor (Micro-Operador)
- **Responsabilidade**: Implementar código, compilar recursos, rodar testes e registrar evidências no lote em `memory/implementation/batch-YYY.md` e `memory/validation/VALIDATION-CHECKLIST.md`.
- **Regra**: Lê o briefing em `memory/human-requests/CURRENT.md` antes de iniciar qualquer alteração e atualiza a Live Todo List (`[ ]` ➔ `[x]`).

### 👨‍💻 Humano-no-Loop (Você)
- **Responsabilidade**: Direcionar o Arquiteto e revisar diffs de código antes da consolidação final.

---

## 📦 Configuração de Skills (49 Skills Oficiais)

Todas as **49 skills** do framework estão disponíveis em `.claude/skills/` e `.gemini/skills/` (com espelhamento nos demais clientes) e seguem o padrão aberto de progressive disclosure (`SKILL.md`):

### 1. Skills de Papéis da Tríade SDD (3 Skills):
> Consulte [memory/process/STARTER-PROMPTS.md](memory/process/STARTER-PROMPTS.md) para modelos de abertura rápida de chat prontos para copiar e colar.
- `c2f-persona-architect`: Arquiteto Master (governança macro, documentação viva, backlog e restrição de edição direta).
- `c2f-persona-executor`: Micro-Executor Tático (Live Todo List `[ ]` ➔ `[x]`, compilação oficial e obediência a contratos).
- `c2f-persona-reviewer`: Revisor Técnico / Auditor de Qualidade (inspeção findings-first de `git diff`, CSRF, `variables.json`).

### 2. Skills Core do Framework (34 Skills):
- `c2f-agent-visual-inspection`
- `c2f-database-operations`
- `c2f-dev-scripts`
- `c2f-docker-environment`
- `c2f-documentation-governance`
- `c2f-environment-configuration`
- `c2f-file-system-operations`
- `c2f-gestor-functions`
- `c2f-global-variables`
- `c2f-hooks-system`
- `c2f-html-css-pages-and-components`
- `c2f-interface-v2-architecture`
- `c2f-javascript-ajax`
- `c2f-layout-engine-architecture`
- `c2f-modelo-templates`
- `c2f-module-crud-scaffolding`
- `c2f-multilingual-system`
- `c2f-plugin-architecture`
- `c2f-preview-modals-system`
- `c2f-project-pipeline-and-tasks`
- `c2f-projects-system`
- `c2f-resources-system`
- `c2f-shell-and-windows-traps`
- `c2f-system-tasks`
- `c2f-tailwind-css-architecture`
- `c2f-variables-system`
- `c2f-widgets-system`
- `c2f-quill-editor`
- `c2f-assets-management`

### 3. Skills de Governança e Workflow SDD (10 Skills):
- `mdd-workflow`
- `start-mdd-slice`
- `continue-mdd-batch`
- `raise-spec-change`
- `review-current-batch`
- `project-validation`
- `mdd-memory-gardening`

---

## ⚡ Protocolo de Inicialização Zero-Prompt (Auto-Boot)

Quando o usuário abrir um chat e enviar comandos curtos (ex: `"começa aí"`, `"chefe"`, `"inicia"`, `"bora"`, `"executa"`, `"status"`):
1. **Identificação Automática**: O agente assume imediatamente o contexto do repositório `conn2flow-ai-workspace` em `c:\Users\otavi\OneDrive\Documentos\GIT\conn2flow-ai-workspace`.
2. **Leitura Mandatória de `CURRENT.md`**: O agente abre `memory/human-requests/CURRENT.md` para inspecionar o ponteiro da requisição ativa (`req-XXX.md`), o lote correspondente e o modo de autonomia (`supervisionado`, `autonomo_monitorado` ou `autonomo_headless`).
3. Aplique a escolha da persona MDD definida no início deste documento.
4. **Integração MCP Automática**: Utiliza o MCP Hub (`conn2flow-hub`) para operações de CLI (`c2f_run_command`), despacho (`dispatch_task`) e recibos de conclusão (`report_completion`).

---

## 🛡️ Regras Invioláveis de Governança

1. **Proibição Absoluta de `git add -A` e `git add .`**: Commits devem SEMPRE listar arquivos específicos (`git add <caminhos-especificos>`).
2. **Proibição de Sincronização por Cópia Manual**: NUNCA copie arquivos manualmente (`cp`, `copy`, `Copy-Item`) para pastas de teste/espelho (`dev-environment/data/sites/`). Use sempre `./c2f manager:update-all` (sistema) ou `./c2f project:deploy <id>` (projeto).
3. **Execução Sequencial Exclusiva**: Comandos de compilação em lote (`manager:update-all`, `project:update-all`, `css:rebuild`, `resources:sync`) devem executar um por vez em foreground com logs desbufferizados.
4. **Fonte da Verdade em Runtime**: O runtime serve HTML e CSS exclusivamente do banco de dados SQL. `resources/` é a semente de autoria.
5. **Version Bump Mandatório**: Ao alterar scripts JS ou estilos estáticos, incremente a versão no metadado `<id>.json` do recurso.
6. **Goal Mode (`/goal`)**: Utilize `/goal` no prompt para execução ininterrupta de fatias complexas no modo Autônomo Monitorado até cumprimento de todos os critérios de aceite do `VALIDATION-CHECKLIST.md`.
7. **Identificação de Repositório em Handoffs e Prompts**: Sempre explicitar o identificador do projeto e o caminho absoluto da raiz do repositório alvo (ex: `conn2flow-ai-workspace` em `c:\Users\otavi\OneDrive\Documentos\GIT\conn2flow-ai-workspace`) nas mensagens de acionamento para outros agentes.
8. **Boost Mode (`/boost`)**: Utilize `/boost` no prompt para tarefas que exigem raciocínio analítico profundo, planejamento multi-etapa, múltiplas perspectivas e validação cruzada rigorosa.
9. **Configuração por Projeto em `.gemini/config.json`**: O arquivo `.gemini/config.json` é o ponto canônico de configuração por projeto no Antigravity v2.16+. As configurações, skills, MCP servers e discovery ficam em `.gemini/`. O `.agents/hooks.json` é o caminho oficial dos hooks do Antigravity: não o remova em faxinas.

## REQ-077 — Pipeline, worktrees e preservação (DEC-136)

- Project changes use `./c2f project:deploy <id>`. For an isolated Core update use `./c2f manager:update-all` with `--skip-css` in Category A. Use `./c2f project:update-all <id>` only to validate Core changes in a project lab (`local: true`).
- On a Core version with REQ-314, check `--help`. Use `--target=<projectID>` to select a destination from `environment.json` and `--transport=auto|ssh|docker|api` to select the channel. Order in `auto`: configured SSH (HestiaCP / VM / WSL) → Docker (legacy/optional, configured and `conn2flow-app` running) → remote API with URL and token (`/_api/system/update`) → local build (also available with `--build-only`). When both target and transport are implicit, an unavailable channel ends the pipeline after the local build. Use `--build-only` to compile assets, resources and Tailwind without resolving a target or synchronizing the runtime.
- Antes de deploy, confira `git branch --show-current` e `git status --short` na origem; não publique trabalho alheio/inacabado. Confira o destino e sua autorização. Categoria B (skills/documentação/testes/memória): somente checks locais, sem deploy. Execução sequencial, foreground, logs e locks continuam obrigatórios.
- Worktrees por conveniência são proibidas. Só criar com concorrência multi-agente comprovada no mesmo repositório; em dúvida, consultar o humano antes. Registre raiz original, caminho temporário e concorrência na requisição e lote. Ao concluir/homologar, audite trabalho único, integração na main e junctions, então `git worktree remove <caminho>` e `git worktree prune`. Nunca use força para destruir trabalho não integrado; preserve e reporte impedimentos.
- DEC-136: manter por padrão; nada é removido (arquivo, `status='D'`, `DELETE`) sem confirmação explícita do operador humano. Retirada vira choque pendente; `--confirmar-retirada` só quando pedido pelo operador. Fonte incompleta não autoriza retirada.

- `c2f-multilingual-skills-governance`: governança das traduções de skills e hash pairing SHA-256.

## REQ-103 — Thematic folders and evidence

Agents may freely create thematic folders under `memory/` and domain subfolders. Each new folder needs an `index.md` or `README.md` explaining its purpose and an entry in the Thematic Folder Catalog in `memory/index.md`; regenerate with `mdd index`.
The Rule of 10 Active Files applies recursively to every canonical and thematic folder. Archive only eligible approved excess, preserving pending work: `archive/original/` stores the full original and `archive/compacted/` its summary, with deterministic link repair. Use `ai:archive-memory` v2 (Core REQ-341); confirm support in `--help`. Earlier Core versions cannot prove recursive dual retention.
`memory/raw/active/` holds scratchpads, logs, dumps and heavy evidence; record only observations and shareable decision summaries, never private reasoning or secrets. At batch closure/acceptance, preserve conclusions in `memory/raw/archive/compacted/` and a recoverable original in `memory/raw/archive/original/` before cleaning authorized binaries/temporary files (DEC-136). Without removal authorization, preserve and report.
`memory/validation/` contains only lightweight Markdown checklists, objective results and opinions, within ten batches. Screenshots and dumps belong in `raw/active/`. This does not authorize pruning healthy execution memory.


- `c2f-infra-health-check`: persistent infrastructure state (REQ-103).

- A legacy project that still keeps the `sdd` folder (pending MDD migration): run the installer with `--migrate-sdd` (`-MigrateSdd`); until then, no agent operates on the legacy memory. Never keep both memories active, and never rename or overwrite the existing one without a human request (DEC-136); do not create `sdd` in a new project.
