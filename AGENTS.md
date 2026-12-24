# Agentes MDD — Configuração Multi-Agente OpenAI Codex & Antigravity

## Escolha da persona MDD

O Engenheiro Chefe é sempre o humano. A qualquer momento, siga a última escolha explícita do humano, inclusive no meio da conversa. A escolha independe do aplicativo, do modelo e da persona anterior. Carregue o SKILL.md correspondente no kit local ou em `.gemini/skills/` e preserve o lote, as pendências e as autorizações. Citar um papel não o ativa.

- “Assuma a persona Arquiteto Master” ativa `c2f-persona-architect` para escopo, decisões e critérios de aceite.
- “Assuma a persona Arquiteto de Execução” ativa `c2f-persona-execution-architect` para o plano técnico, a delegação e a integração.
- “Assuma a persona Implementador” ou “Assuma a persona Executor” ativa `c2f-persona-executor` para implementação, testes e evidências.
- Revisor, Curador e Otimizador ativam respectivamente `c2f-persona-reviewer`, `c2f-persona-curator` e `c2f-persona-optimizer`.

Aceite também “assuma o persona” e variações de caixa e acentuação. Se ainda não houver persona definida, use a tarefa e o contexto MDD para identificar o papel. Na dúvida entre planejar e executar, confirme a intenção antes de alterar arquivos.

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

## 📦 Configuração de Skills (50 Skills Oficiais)

Todas as **50 skills** do framework estão disponíveis em `.claude/skills/`, `.gemini/skills/`, `.cursor/skills/`, `.codex/skills/` e `.github/skills/` e seguem o padrão aberto de progressive disclosure (`SKILL.md`). O catálogo com tamanho, *budget* e `subskills/` de cada skill fica em [.gemini/skills/index.md](.gemini/skills/index.md), gerado por `node scripts/skills/generate-skills-index.cjs`.

### 1. Personas Canônicas MDD (6 Skills):
> Consulte [memory/process/STARTER-PROMPTS.md](memory/process/STARTER-PROMPTS.md) para modelos de abertura rápida de chat prontos para copiar e colar. Os nomes legados `c2f-architect-master`, `c2f-executor-agent` e `c2f-reviewer-agent` são aliases migrados pelo `sync-skills.cjs`.
- `c2f-persona-architect`: Arquiteto Master (governança macro, documentação viva, backlog e restrição de edição direta).
- `c2f-persona-execution-architect`: Arquiteto de Execução (planejamento técnico e coordenação).
- `c2f-persona-executor`: Micro-Executor Tático (Live Todo List `[ ]` ➔ `[x]`, compilação oficial e obediência a contratos).
- `c2f-persona-reviewer`: Revisor Técnico / Auditor de Qualidade (inspeção findings-first de `git diff`, CSRF, `variables.json`).
- `c2f-persona-curator`: Curador de aprendizados e skills (escopo global na matriz com o Tribunal de 4 Filtros; escopo local em projetos com `memory/learnings/` e skills locais).
- `c2f-persona-optimizer`: Otimizador de longo prazo do catálogo (*Skill Budget*, fusão de redundâncias e extração para `subskills/`).

### 2. Skills Core, Módulos e Infraestrutura (34 Skills):
- `c2f-ai-features`
- `c2f-agent-visual-inspection`
- `c2f-database-operations`
- `c2f-database-testing`
- `c2f-dev-scripts`
- `c2f-docker-environment`
- `c2f-documentation`
- `c2f-documentation-governance`
- `c2f-environment-configuration`
- `c2f-gd-image-safety`
- `c2f-gestor-functions`
- `c2f-global-variables`
- `c2f-hooks-system`
- `c2f-html-css-pages-and-components`
- `c2f-interface-v2-architecture`
- `c2f-javascript-ajax`
- `c2f-json-resources-sync`
- `c2f-modelo-templates`
- `c2f-module-crud-scaffolding`
- `c2f-module-visual-assets`
- `c2f-multilingual-system`
- `c2f-mysql-utf8-emoji-encoding`
- `c2f-payment-gateways`
- `c2f-plugin-architecture`
- `c2f-preview-modals-system`
- `c2f-project-pipeline-and-tasks`
- `c2f-projects-system`
- `c2f-resources-system`
- `c2f-shell-and-windows-traps`
- `c2f-system-tasks`
- `c2f-tailwind-css-architecture`
- `c2f-tailwind-module-migration`
- `c2f-variables-system`
- `c2f-widget-development`

### 3. Skills de Governança e Workflow MDD (10 Skills):
- `c2f-mdd-indexing-and-handoffs`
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
1. **Identificação Automática**: O agente assume imediatamente o contexto do repositório `conn2flow-ai-workspace` em `%USERPROFILE%\OneDrive\Documentos\GIT\conn2flow-ai-workspace`.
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
7. **Identificação de Repositório em Handoffs e Prompts**: Sempre explicitar o identificador do projeto e o caminho absoluto da raiz do repositório alvo (ex: `conn2flow-ai-workspace` em `%USERPROFILE%\OneDrive\Documentos\GIT\conn2flow-ai-workspace`) nas mensagens de acionamento para outros agentes.
8. **Boost Mode (`/boost`)**: Utilize `/boost` no prompt para tarefas que exigem raciocínio analítico profundo, planejamento multi-etapa, múltiplas perspectivas e validação cruzada rigorosa.
9. **Configuração por Projeto em `.gemini/config.json`**: O arquivo `.gemini/config.json` é o ponto canônico de configuração por projeto no Antigravity v2.16+. As configurações, skills, MCP servers e discovery ficam em `.gemini/`. O `.agents/hooks.json` é o caminho oficial dos hooks do Antigravity: não o remova em faxinas.


## Fundação MDD (Memory Driven Development)

Na matriz, leia memory/00-baseline-architecture.md, memory/01-general-memory.md e memory/02-policy.md; use index.md antes de documentos densos. São quatro camadas: episódica, semântica/normativa, procedural e raw, com arquivamento dual compacted/original. Matriz e satélites usam memory/ e os cinco arquivos raiz 00–04. Boilerplates SDD mantêm sdd/ para compatibilidade; boilerplates MDD usam memory/. A nova skill c2f-ai-features integra os 8 pilares de IA do Conn2Flow Pro.

## Trava Tripla MDD — REQ-072 / ARCH-015

Leia `c2f-mdd-indexing-and-handoffs` antes de criar metadados, regenerar índices ou transferir o lote. Novos artefatos usam YAML frontmatter; `memory:index/set/get` no core e `mdd index/meta set/meta get` no Client mantêm o índice derivado. A fonte canônica contém **50 skills** (6 personas, 34 de core e 10 de governança).

Handoffs incluem projeto, raiz absoluta, REQ, BATCH, escopo, evidências, pendências, topologia e autonomia. `solo`: auto-revisão; `dupla`: retorno ao Macro-Arquiteto; `triade`: recibo e Revisor Independente com ficha em memory/human-reviews/. `supervisionado`: aguardar input humano em cada transição; `autonomo_monitorado`: Live Todo e acionamento autorizado; `autonomo_headless`: despacho/recibos persistentes. Somente humano assina homologação. Detalhes em memory/02-policy.md; dez fichas ativas, arquivos duais compacted/original.

## REQ-077 — Pipeline, worktrees e preservação (DEC-136)

- Projeto: `./c2f project:deploy <id>` é o padrão (95% dos casos). Core: `./c2f manager:update-all` (com `--skip-css` na Categoria A). `./c2f project:update-all <id>` é proibido na rotina pura de projeto; permitido quando o lote altera o Core e precisa sincronizá-lo/validá-lo no Lab de um projeto `local: true` (lote misto Core + projeto ou lote só de Core validado contra Lab de projeto, com `--skip-css` na Categoria A).
- Na versão do Core com a REQ-314, confira `--help`. Use `--target=<projectID>` para selecionar um destino de `environment.json` e `--transport=auto|ssh|docker|api` para escolher o canal. Ordem em `auto`: SSH configurado (HestiaCP / VM / WSL) → Docker legado/opcional (configurado e com `conn2flow-app` ativo) → API remota com URL e token (`/_api/system/update`) → build local (também disponível com `--build-only`). Sem alvo ou transporte explícito, a falta de canal encerra após o build local. Use `--build-only` para compilar assets, recursos e Tailwind sem resolver um alvo nem sincronizar o runtime.
- Antes de deploy, confira `git branch --show-current` e `git status --short` na origem; não publique trabalho alheio/inacabado. Confira o destino e sua autorização. Categoria B (skills/documentação/testes/memória): somente checks locais, sem deploy. Execução sequencial, foreground, logs e locks continuam obrigatórios.
- Worktrees por conveniência são proibidas. Só criar com concorrência multi-agente comprovada no mesmo repositório; em dúvida, consultar o humano antes. Registre raiz original, caminho temporário e concorrência na requisição e lote. Ao concluir/homologar, audite trabalho único, integração na main e junctions, então `git worktree remove <caminho>` e `git worktree prune`. Nunca use força para destruir trabalho não integrado; preserve e reporte impedimentos.
- DEC-136: manter por padrão; nada é removido (arquivo, `status='D'`, `DELETE`) sem confirmação explícita do operador humano. Retirada vira choque pendente; `--confirmar-retirada` só quando pedido pelo operador. Fonte incompleta não autoriza retirada.

- `c2f-multilingual-skills-governance`: governança das traduções de skills e hash pairing SHA-256.

## REQ-103 — Pastas temáticas e evidências

É permitido criar livremente pastas temáticas sob `memory/` e subpastas de domínio. Cada pasta criada tem `index.md` ou `README.md` com finalidade e entrada no Catálogo de Pastas Temáticas em `memory/index.md`; regenere com `mdd index`.
A Regra dos 10 Ativos vale recursivamente para todas as pastas canônicas e temáticas. Arquive somente excedentes homologados/elegíveis, sem esconder pendências: `archive/original/` preserva o original e `archive/compacted/` a síntese, com reparo determinístico de links. Use `ai:archive-memory` v2 (Core REQ-341); confirme suporte no `--help`. Core anterior não comprova retenção recursiva dual.
`memory/raw/active/` recebe scratchpads, logs, dumps e evidências pesadas; registre apenas observações e sínteses compartilháveis de decisões, nunca raciocínio privado ou segredos. No fechamento/homologação, preserve rastro de conclusões em `memory/raw/archive/compacted/` e original recuperável em `memory/raw/archive/original/` antes de limpar binários/temporários autorizados (DEC-136). Sem autorização de retirada, preserve e reporte.
`memory/validation/` contém exclusivamente checklists, resultados objetivos e pareceres leves Markdown, janela de dez lotes. Screenshots e dumps pertencem a `raw/active/`. Isto não autoriza podar a memória de execução saudável.


- `c2f-infra-health-check`: estado persistente de infraestrutura (REQ-103).
