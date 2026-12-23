# Índice do Backlog

## Itens Ativos (Teto de 10 Itens — Regra MDD)

| ID | Tipo | Status | Título | Próxima ação | Atualizado em |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [FEAT-032](FEAT-032-confirmacao-operacoes-remotas-painel-vscode.md) | Feature | `APPROVED` | Confirmação obrigatória para operações remotas no painel VS Code | Implementada na Onda 5 (`REQ-133` / `BATCH-135`); aguarda homologação de Otávio ([REP-035](../reports/REP-035-onda-5-melhorias-p0.md)) | 2026-12-23 |
| [FEAT-033](FEAT-033-concorrencia-inbox-mdd-client-e-gitignore-travas.md) | Feature | `APPROVED` | Concorrência na inbox do `mdd-client` e `.gitignore` de travas e estado local | Implementada na Onda 5 (`REQ-134` / `BATCH-136`); aguarda homologação de Otávio ([REP-035](../reports/REP-035-onda-5-melhorias-p0.md)) | 2026-12-23 |
| [FEAT-034](FEAT-034-junctions-residuais-mdd-client-feedback-db.md) | Feature | `APPROVED` | Defeitos residuais de junction no `mdd-client` (`feedback.py` e `db.py`) | Implementada na Onda 7 (`REQ-136` / `BATCH-138`); aguarda homologação de Otávio ([REP-037](../reports/REP-037-onda-7-blindagem-ci-vsix.md)) | 2026-12-23 |
| [FEAT-035](FEAT-035-retencao-avisos-git-notice-mcp-hub.md) | Feature | `ICEBOX` | Retenção de avisos encerrados no canal `git_notice` do `mcp-hub` | Desenhar retenção segura antes do uso contínuo do canal | 2026-12-23 |
| [FEAT-036](FEAT-036-suite-mcp-hub-ci-multiplataforma.md) | Feature | `APPROVED` | Suíte automatizada Node/TS (`mcp-hub`, `vscode-extension` e verificadores) na CI multiplataforma | Implementada na Onda 7 (`REQ-137` / `BATCH-139`); aguarda homologação de Otávio ([REP-037](../reports/REP-037-onda-7-blindagem-ci-vsix.md)) | 2026-12-23 |
| [FEAT-037](FEAT-037-protecao-indice-zerado-e-compact-client-hub.md) | Feature | `APPROVED` | Proteção contra índice zerado na inbox e janela do `mdd compact` (Client + Hub) | Implementada na Onda 7 (`REQ-136` / `BATCH-138`); aguarda homologação de Otávio ([REP-037](../reports/REP-037-onda-7-blindagem-ci-vsix.md)) | 2026-12-23 |
| [FEAT-038](FEAT-038-sanitizacao-skills-templates-ferramentas-e-doctor.md) | Feature | `ICEBOX` | Sanitização de caminhos em skills, templates, `mcp-hub`, scripts e `mdd doctor` | Tratar em lote próprio de skills/templates após alinhar divergências dos satélites | 2026-12-23 |
| [FEAT-039](FEAT-039-limpeza-desrastreamento-memory-raw-git.md) | Feature | `ICEBOX` | Auditoria e desrastreamento seletivo de `memory/raw/` já versionado no Git | Inventariar os 284 arquivos públicos e confirmar retirada nominalmente (`DEC-136`) | 2026-12-23 |
| [ARCH-024](ARCH-024-rede-mcp.md) | Arquitetura | `ICEBOX` | Identidade e autorização na rede MCP | Após a prova local, desenhar o piloto privado entre dois servidores | 2026-12-22 |
| [ARCH-021](ARCH-021-evolucao-skills-locais.md) | Arquitetura | `ICEBOX` | Aprendizado contínuo e skills locais dos projetos | Provar reutilização de skill local em nova sessão | 2026-12-14 |
| [ARCH-022](ARCH-022-portabilidade-agentes-mdd.md) | Arquitetura | `ICEBOX` | Continuidade entre agentes, clientes e fornecedores | Ensaiar troca de fornecedor e depois projeto externo | 2026-12-14 |
| [ARCH-023](ARCH-023-home-vscode-ponte.md) | Arquitetura | `ICEBOX` | Home e extensão VS Code com serviços e telas compartilháveis | Comparar ponte e componentes compartilhados em leitura | 2026-12-14 |
| [ARCH-001](ARCH-001-renomear-autenticacoes-template.md) | Arquitetura | `ICEBOX` | Renomear `autenticacoes.exemplo` para `autenticacoes.template` | Aguardar planejamento de release futura | 2026-08-18 |
| [FEAT-002](FEAT-002-self-healing-ci-cd-loop.md) | CI/CD | `ICEBOX` | Esteira de CI/CD com Loop de Auto-Cura (Self-Healing Tests) | Criar pipeline de compilação no GitHub Actions | 2026-08-18 |
| [ARCH-006](ARCH-006-satellite-skills-sync-and-checklist-gardening.md) | Governança | `ICEBOX` | Sincronização Global de Skills nos Satélites & Poda SDD | Sincronização continuada pós-MDD | 2026-09-14 |
| [FEAT-007](FEAT-007-integrate-core-ai-workspace-documentation.md) | Conhecimento | `ICEBOX` | Integração da Documentação Ampla do AI Workspace (`ai-workspace/docs`) | Manuais e referência documental | 2026-09-14 |
| [FEAT-008](FEAT-008-persistent-action-loading-and-progress-feedback.md) | Usabilidade / UX | `ICEBOX` | Feedback Visual Contínuo e Barra de Progresso em Ações Longas | Integrar aos novos pipelines | 2026-09-14 |
| [FEAT-011](FEAT-011-vm-infrastructure-pipelines-and-api-updater.md) | Infraestrutura / CLI | `ICEBOX` | Adaptação e Resiliência de Pipelines para Ambientes VM (HestiaCP) | Resiliência de deploy SSH | 2026-09-14 |
| [ARCH-010](ARCH-010-mdd-client-cli-daemon.md) | Ferramenta / CLI | `ICEBOX` | MDD Client CLI & Daemon (Python) — Gerenciamento Local de Memória, Injeção e Telemetria | Expandir daemon com servidor MCP | 2026-10-09 |
| [ARCH-011](ARCH-011-mdd-hub-and-documentation-watcher.md) | Hub / Auto-Evolução | `PROMOTED` | MDD Hub e monitor de documentação (REQ-069 / BATCH-071) | Coleta local via n8n. Integrar ao ARCH-HOME-019 | 2026-12-12 |
| [ARCH-013](ARCH-013-vector-database-and-nosql-memory-evolution.md) | Arquitetura / Futuro | `ICEBOX` | Evolução para Banco de Dados Vetorial & NoSQL para Codebases de Hiperescala | Pesquisa futura após consolidação do MDD | 2026-10-09 |
| [ARCH-014](ARCH-014-vscode-extension-mdd-client-hub-integration.md) | Extensão VS Code | `PROMOTED` | Integração da Extensão VS Code com MDD Client e Hub + Servidor MCP no Daemon Python | Preparar REQ-074 / BATCH-076 | 2026-10-09 |
| [ARCH-016](ARCH-016-mcp-hub-dual-dispatch-channels-headless.md) | Infraestrutura / MCP | `PROMOTED` | Despacho visível e headless pelo Hub MCP | Pilotos 107 e 108 homologados. Comunicação supervisionada na [REQ-107](../human-requests/req-107.md) / BATCH-109 | 2026-12-13 |

| [ARCH-017](ARCH-017-mdd-database-engine-sqlite-fts5-and-sql-driver.md) | Arquitetura / DB | PROMOTED | Motor de Banco de Dados Relacional e Full-Text Search (SQLite3 + FTS5 Local e Multi-Driver SQL) para o MDD | Implementar em REQ-079 / BATCH-081 | 2026-11-05 |
| [ARCH-018](ARCH-018-autonomous-skills-evolution-personas-and-learnings.md) | Arquitetura / Skills / Auto-Evolução | `COMPLETED` | Motor de Retroalimentação e Auto-Evolução de Skills, 5 Personas (`c2f-persona-*`), `subskills/`, `memory/learnings/`, Painel VS Code e `mdd eval` | Concluído em `REQ-087`..`REQ-091` (`BATCH-089`..`BATCH-093`) | 2026-11-24 |
| [ARCH-019](ARCH-019-framework-agnostic-mdd-universal-installer.md) | Arquitetura / Plataforma / Futuro | `PROMOTED` | MDD Agnóstico de Framework & Instalador Universal de Projetos (CLI + Extensão + App Visual) | Fases 1 (`REQ-093`) e 2 (`REQ-096`: `mdd sync --remote` + Auto-Sync VS Code + CI Action) concluídas; Fase 3 futura: novos domínios/UI standalone | 2026-11-24 |
| [ARCH-020](ARCH-020-mdd-visual-kanban-crm-memory-board-and-batch-dispatch.md) | Arquitetura / MDD / Kanban / MCP | `PROMOTED` | CRM Visual das Memórias MDD: Contrato de Estados Kanban, Metadados e Despacho Interativo de Lotes via Painel Conn2Flow | [REQ-109](../human-requests/kanban/req-109.md) para consulta. REQ-110 planejada para MCP | 2026-12-13 |
| [FEAT-015](FEAT-015-sync-resources-receita-de-dados-de-modulo-nas-skills.md) | Conhecimento / Skills | `ICEBOX` | Receita de dados de módulo por `sync_resources` nas skills de recursos e pipeline | Reescrever §5 de `c2f-resources-system` e propagar aos kits | 2026-11-19 |
| [FEAT-016](FEAT-016-architect-master-copy-paste-handoff-box.md) | Governança / Skills / DX | `COMPLETED` | Caixa de texto copiar-e-colar obrigatória no encerramento de requisições do Arquiteto Master | Homologado em `REQ-081` / `BATCH-083` | 2026-11-21 |
| [FEAT-017](FEAT-017-executor-ai-workspace-friction-report.md) | Governança / Skills / Melhoria Contínua | `COMPLETED` | Relatório obrigatório de dificuldades e aprendizados para o AI Workspace no encerramento do Executor | Homologado em `REQ-081` / `BATCH-083` | 2026-11-21 |
| [FEAT-018](FEAT-018-skills-matrix-sync-and-crlf-hash-stability.md) | Governança / Skills / Ferramental | `COMPLETED` | Sync restrito à matriz (`--repos`) e estabilidade de hashes SHA-256 frente a finais de linha (CRLF/LF) | Homologado em `REQ-082` / `BATCH-084` (origem: `REP-004`) | 2026-11-23 |
| [FEAT-019](FEAT-019-mdd-cli-resolve-by-yaml-id-and-slug.md) | Ferramental / CLI / Skills | `COMPLETED` | Resolução por ID YAML e prefixo com slug no `mdd meta get/set` e alinhamento da skill de indexação | Homologado em `REQ-082` / `BATCH-084` (origem: `REP-004`) | 2026-11-23 |
| [FEAT-020](FEAT-020-testes-comportamentais-e-revisao-financeira-independente.md) | Governança / Skills / Qualidade | `ICEBOX` | Testes comportamentais e revisão financeira independente em lotes que tocam dinheiro | Promover para regra nas skills do executor e revisor | 2026-12-14 |
| [FEAT-021](FEAT-021-refatoracao-modulos-pagamento-arquivos-gigantes.md) | Arquitetura / Dívida técnica | `ICEBOX` | Refatorar arquivos gigantes dos módulos de pagamento (conn2flow-site) | Testes de caracterização antes da divisão | 2026-12-14 |
| [FEAT-022](FEAT-022-preflight-automatico-de-req-caminhos-e-rotas.md) | Ferramental / CLI | `ICEBOX` | Preflight automático de REQ: validar caminhos e rotas citados | Definir `mdd req preflight` | 2026-12-14 |
| [FEAT-023](FEAT-023-ferramentas-oficiais-reinventadas-a-cada-lote.md) | Ferramental / Skills | `ICEBOX` | Ferramentas oficiais: allowlist WASM, suíte LF e harness Playwright | Aguardar BL-084 do Core | 2026-12-14 |
| [FEAT-024](FEAT-024-mensagens-enganosas-das-ferramentas-de-build-e-update.md) | Ferramental / DX | `ICEBOX` | Mensagens enganosas de manager:update-all e build.py; modo --sync | Alinhar com BL-084 e BL-095 | 2026-12-14 |
| [FEAT-025](FEAT-025-ruido-crlf-gitattributes-eol-lf-e-guia-de-normalizacao.md) | Governança / Git | `ICEBOX` | Ruído de CRLF: .gitattributes eol=lf e guia de normalização | Decisão humana sobre renormalização | 2026-12-14 |
| [FEAT-026](FEAT-026-alinhar-regras-claude-rules-com-memory-e-project-deploy.md) | Governança / Regras | `ICEBOX` | Alinhar .claude/rules com memory/ e project:deploy | Reescrever regra 01 e propagar | 2026-12-14 |
| [FEAT-027](FEAT-027-guarda-estatica-de-cobertura-i18n-por-modulo.md) | Qualidade / i18n | `ICEBOX` | Guarda estática de cobertura i18n por módulo | Alinhar com BL-095 do Site | 2026-12-14 |
| [FEAT-028](FEAT-028-tamanho-dos-blocos-da-esteira-do-arquiteto-master.md) | Governança / Processo | `ICEBOX` | Blocos de 6 a 8 itens por repositório na esteira | Atualizar skill do Arquiteto Master | 2026-12-14 |
| [FEAT-029](FEAT-029-minificacao-do-js-de-modulos-de-projeto-no-pipeline.md) | Pipeline / CLI | `ICEBOX` | Minificar JS de módulos de projeto no deploy | Estender assets:minify e project:deploy | 2026-12-14 |
| [FEAT-030](FEAT-030-doutrina-arquiteto-de-execucao-subagentes-e-alto-nivel.md) | Governança / Skills / Processo | `COMPLETED` | Doutrina do Arquiteto de Execução: em cima olhando, até 4 subagentes, pensar à frente, dinamicidade e modelo por perfil | Homologado em [REQ-116](../human-requests/infra-agentes/req-116.md) / [BATCH-118](../implementation/infra-agentes/batch-118.md) | 2026-12-17 |
| [FEAT-031](FEAT-031-higiene-satelites-auditoria-e-padronizacao-gatilho.md) | Governança / Skills / Higiene | `ICEBOX` | Higiene pós-REQ-116: gatilho multilingual-skills, audit/rollout, templates mdd-coordinator e referências legadas nos satélites | Aguardar próxima varredura na matriz | 2026-12-17 |

---

## Itens Concluídos e Arquivados (`archive/`)

| ID | Tipo | Status | Título | Registro de Entrega | Arquivado em |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [ARCH-002](archive/ARCH-002-centralized-mcp-skills-server.md) | Arquitetura | `COMPLETED` | Servidor MCP Central & Hub Dual-Mode Inter-Agentes | BATCH-015 (mcp-hub/) | 2026-09-03 |
| [ARCH-003](archive/ARCH-003-multi-agent-git-worktrees-and-autonomy-modes.md) | Governança Git | `COMPLETED` | Modos de Autonomia & Worktrees | BATCH-015 (scripts/git/) | 2026-09-03 |
| [ARCH-004](archive/original/ARCH-004-resilient-multi-model-provider-pool-and-failover.md) | Arquitetura | `SUPERSEDED` | Failover Multi-Modelo Resiliente & Pool de Provedores de IA | Absorvido pelo MDD e mdd-hub | 2026-10-09 |
| [ARCH-005](archive/original/ARCH-005-shared-batch-execution-stream-and-blackboard.md) | Arquitetura | `SUPERSEDED` | Sessão Compartilhada de Lote (Blackboard & Stream) | Absorvido pela Trava Tripla e human-reviews | 2026-10-09 |
| [ARCH-007](archive/original/ARCH-007-atualizacao-automatica-kits-ia-nas-instalacoes.md) | Arquitetura | `SUPERSEDED` | Atualização automática dos kits de IA nas instalações | Substituído por sync-skills.cjs e mdd sync | 2026-10-09 |
| [ARCH-008](archive/original/ARCH-008-chrome-devtools-mcp-agent-runtime-inspection.md) | Arquitetura / MCP | `COMPLETED` | Chrome DevTools MCP Server para Inspeção em Tempo Real do Runtime PHP/JS | REQ-063 / BATCH-065 | 2026-10-01 |
| [ARCH-009](archive/original/ARCH-009-mdd-architecture-transition.md) | Arquitetura / MDD | `COMPLETED` | Transição Arquitetural SDD ➔ MDD e Nomenclatura Global em Inglês | REQ-067 / BATCH-069 | 2026-10-09 |
| [ARCH-012](archive/original/ARCH-012-hierarchical-dual-tier-memory-archiving.md) | Arquitetura / Contexto | `COMPLETED` | Sistema Hierárquico de index.md e Compactação Dual de Memória | REQ-067 / BATCH-069 | 2026-10-09 |
| [ARCH-015](archive/original/ARCH-015-headless-triad-mechanics-and-human-reviews.md) | Arquitetura / Governança | `COMPLETED` | Mecânica de Tríade Autônoma Headless, Trava Tripla e Human Reviews | REQ-072 / BATCH-074 | 2026-10-09 |
| [FEAT-003](archive/FEAT-003-conn2flow-core-cli.md) | Ferramenta | `COMPLETED` | Conn2Flow Core CLI (`c2f`) em `/cli` | BATCH-015 (conn2flow/cli/) | 2026-09-03 |
| [FEAT-004](archive/FEAT-004-sync-core-readmes-installer-version.md) | Release | `COMPLETED` | Sincronização de Versão nos READMEs do Core | Macro-Arquiteto (v2.1.0/v2.1.1) | 2026-09-03 |
| [FEAT-005](archive/FEAT-005-dev-tools-rich-hover-tooltips.md) | Interface / UX | `COMPLETED` | Tooltips Ricos e Explicativos na Árvore Dev Tools | BATCH-048 | 2026-09-03 |
| [FEAT-006](archive/FEAT-006-docs-section-curation-and-devtools-manual-v2.md) | Documentação | `COMPLETED` | Curadoria de Docs e Manual Dev Tools v2 | BATCH-048 | 2026-09-03 |
| [FEAT-009](archive/FEAT-009-synchronize-prompt-topology-and-current-md.md) | Agentes / DX | `COMPLETED` | Sincronização Dinâmica de Topologia no Prompt e CURRENT.md | BATCH-051 | 2026-09-03 |
| [FEAT-010](archive/FEAT-010-persistent-devtools-configuration-and-scope.md) | Persistência / UX | `COMPLETED` | Persistência Externa de Configurações em settings.json | BATCH-051 | 2026-09-03 |
| [FEAT-012](archive/FEAT-012-multiproject-ssh-public-path-and-css-pipeline.md) | CLI / Multiprojeto | `COMPLETED` | Suporte a `ssh_public_path` e Execução SSH Automática | BATCH-052 | 2026-09-03 |
| [FEAT-013](archive/FEAT-013-sdd-file-archiving-rule-of-10-and-link-integrity.md) | Governança SDD | `COMPLETED` | Regra dos 10 Ativos e Manutenção de Links | BATCH-050 | 2026-09-03 |
| [FEAT-014](archive/original/FEAT-014-programa-documentacao-core-e-site.md) | Documentação | `COMPLETED` | Programa de Documentação: correção no Core + `/docs/` no Conn2Flow Site | Fase 1 / BATCH-060 | 2026-09-25 |


> [!IMPORTANT]
> **Intake Gate**: Itens em `ICEBOX` continuam não executáveis até promoção humana formal para `sdd/human-requests/`.
