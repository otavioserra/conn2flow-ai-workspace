# Índice do Backlog

> [!IMPORTANT]
> **Intake Gate**: nenhum item daqui é executável sem promoção humana formal para `memory/human-requests/`.

Cada item aparece em uma única seção. Concluídos e homologados ficam no [arquivo](#itens-concluídos-e-arquivados-archive).

## (a) Fila tática ativa da matriz (até 10 itens)

FEAT-048, 049, 051 e 052 foram entregues na [Onda 13](../human-requests/onda-13-fechamento-infra-rollout-painel-hub/README.md) e passaram para a seção (b). Há sete vagas nesta fila; o Master escolhe os próximos. Candidatos no [REP-044](../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md), seção 5.

| ID | Tipo | Status | Título | Próxima ação | Atualizado em |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [FEAT-050](FEAT-050-sincronizar-skills-fim-paypal-global-e-trava-deploy.md) | Governança / Skills | `APPROVED` | Validar e sincronizar skills atualizadas (fim do PayPal global e trava remota de deploy) | Skills corrigidas na matriz e levadas a `conn2flow-app` e `conn2flow-nexus` na Onda 12 (`REQ-155` e `REQ-157`); aguarda homologação de Otávio ([REP-043](../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md)). **Parte aberta:** sete satélites pulados e `ai:sync` no `conn2flow`, no FEAT-053 | 2026-12-25 |
| [FEAT-053](FEAT-053-alinhar-kits-regras-e-rollout-dos-satelites-pulados.md) | Governança / Kits / Satélites | `APPROVED` | Alinhar documentos dos kits, regras dos satélites e rollout dos sete satélites pulados | Partes 1 e 2 entregues na Onda 13 (`REQ-160` / [BATCH-162](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-162.md)); aguarda homologação de Otávio ([REP-044](../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md)). Regra da raiz alinhada e skills e trava atualizadas em `conn2flow-app` e `conn2flow-nexus` na Onda 14 ([REP-045](../reports/REP-045-onda-14-rollout-satelites-por-tema-e-fechamento.md)). **Parte aberta:** Parte 3, com os sete satélites, cada um quando estiver limpo na `main` | 2026-12-26 |
| [FEAT-035](FEAT-035-retencao-avisos-git-notice-mcp-hub.md) | Feature | `ICEBOX` | Retenção de avisos encerrados no canal `git_notice` do `mcp-hub` | Desenhar retenção segura antes do uso contínuo do canal | 2026-12-23 |

## (b) Entregues, aguardando homologação

A homologação é de Otávio, na fila [PENDENCIAS-HUMANAS.md](../PENDENCIAS-HUMANAS.md). Nenhum item desta seção pode ser arquivado.

| ID | Tipo | Status | Título | Próxima ação | Atualizado em |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [FEAT-052](FEAT-052-robustecer-trava-e-ferramental-de-rollout.md) | Governança / Ferramental | `APPROVED` | Robustecer a trava de Git e as ferramentas de rollout | Entregue na Onda 13 (`REQ-159` / [BATCH-161](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-161.md)); aguarda homologação de Otávio ([REP-044](../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md)). **Limite:** não cobre o cliente aberto em subpasta. **Parte aberta:** prova em sessão real | 2026-12-25 |
| [FEAT-048](FEAT-048-uso-unico-nas-acoes-por-shell-do-painel.md) | Extensão VS Code | `APPROVED` | Uso único também nas ações do painel que passam por shell | Entregue na Onda 13 (`REQ-161` / [BATCH-163](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-163.md)); aguarda homologação de Otávio ([REP-044](../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md)). Campo `impact` confirmado na [DEC-013](../decisions/DECISION-LOG.md) e pacote 1.2.7 gerado na Onda 14 ([REP-045](../reports/REP-045-onda-14-rollout-satelites-por-tema-e-fechamento.md)). **Parte aberta:** instalar o pacote e testar em janela real | 2026-12-26 |
| [FEAT-049](FEAT-049-retirar-sdk-mcp-sem-uso-do-hub.md) | Hub / Segurança | `APPROVED` | Retirar do Hub a dependência `@modelcontextprotocol/sdk`, sem uso | Entregue na Onda 13 (`REQ-162` / [BATCH-164](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-164.md)); aguarda homologação de Otávio ([REP-044](../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md)). **Parte aberta:** destino de `scripts/mcp/verify-devtools.cjs` | 2026-12-25 |
| [FEAT-051](FEAT-051-sanitizar-setup-mcp-connectors-e-link-raw-inbox.md) | Ferramental / Higiene | `APPROVED` | Sanitizar scripts `setup-mcp-connectors` e omitir link de `raw/inbox` no `mdd index` | Entregue na Onda 13 (`REQ-162` / [BATCH-164](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-164.md)); aguarda conferência dos clientes MCP e homologação de Otávio ([REP-044](../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md)) | 2026-12-25 |
| [FEAT-038](FEAT-038-sanitizacao-skills-templates-ferramentas-e-doctor.md) | Feature | `APPROVED` | Sanitização de caminhos em skills, templates, `mcp-hub`, scripts e `mdd doctor` | Entregue na Onda 11 (`REQ-154` / [BATCH-156](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-156.md)); aguarda conferência dos clientes MCP e homologação de Otávio ([REP-042](../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md)). Scripts `setup-mcp-connectors` corrigidos e nome de usuário retirado de `conn2flow-app` e `conn2flow-nexus` na Onda 13. **Parte aberta:** arquivos antigos dos outros satélites (FEAT-053) | 2026-12-25 |
| [FEAT-044](FEAT-044-fonte-unica-kits-satelites-e-documentacao.md) | Governança / Skills / Documentação | `APPROVED` | Fonte única para kits, satélites, contagens e versões | Matriz entregue na Onda 11 (`REQ-152` / [BATCH-154](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-154.md)); aguarda homologação de Otávio ([REP-042](../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md)). Kits privados EN completos na Onda 12 (`REQ-156`, [REP-043](../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md)). **Parte aberta:** sete satélites pulados (FEAT-053) | 2026-12-25 |
| [FEAT-045](FEAT-045-protecao-indice-inbox-truncado-pela-metade.md) | Ferramental / Concorrência | `APPROVED` | Blindagem contra leitura truncada (pela metade) do índice da inbox | Entregue na Onda 11 (`REQ-153` / [BATCH-155](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-155.md)); aguarda homologação de Otávio ([REP-042](../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md)) | 2026-12-25 |
| [FEAT-047](FEAT-047-instaladores-ps1-pelo-pwsh7-e-presenca-da-trava.md) | Ferramental / Instaladores | `APPROVED` | Instaladores `.ps1` abertos pelo PowerShell 7 e conferência da presença da trava | Entregue na Onda 11 (`REQ-151` / [BATCH-153](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-153.md)); aguarda homologação de Otávio ([REP-042](../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md)) | 2026-12-25 |
| [FEAT-046](FEAT-046-painel-vscode-envia-confirmacao-remota.md) | Feature | `APPROVED` | Painel do VS Code envia `--confirmar-remoto` após o aceite da pessoa | Implementada na Onda 10 (`REQ-147` / [BATCH-149](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-149.md)), no pacote 1.2.6; aguarda instalação e homologação de Otávio ([REP-041](../reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md)) | 2026-12-24 |
| [FEAT-039](FEAT-039-limpeza-desrastreamento-memory-raw-git.md) | Feature | `APPROVED` | Auditoria e desrastreamento seletivo de `memory/raw/` já versionado no Git | Retirada feita na Onda 9 (`REQ-143` / [BATCH-145](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-145.md)); aguarda homologação de Otávio ([REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md)) | 2026-12-24 |
| [FEAT-040](FEAT-040-trava-git-add-hook-exit-code.md) | Governança / Hooks | `APPROVED` | Trava de git add -A dos agentes não bloqueia de fato | Matriz e kits prontos nas Ondas 8 e 9 (`REQ-140`; `REQ-145` / [BATCH-147](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-147.md)); aguarda homologação de Otávio, com prova em sessão real ([REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md)). Lacuna do Gemini CLI no Windows corrigida na Onda 10 (`REQ-149` / [BATCH-151](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-151.md)). Mais três formas em PowerShell bloqueadas na Onda 11 (`REQ-151`). Levada a `conn2flow-app` e `conn2flow-nexus` na Onda 12 (`REQ-158`, [REP-043](../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md)). **Parte aberta:** sete satélites pulados (FEAT-053), cliente aberto em subpasta (limite do FEAT-052) e as formas que ainda passam, listadas no [lote 153](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-153.md) | 2026-12-25 |
| [FEAT-041](FEAT-041-fechamento-de-onda-com-ci-verde.md) | Governança / CI | `APPROVED` | Fechar onda somente com CI verde e relatório sem PENDENTE | Implementada na Onda 9 (`REQ-146` / [BATCH-148](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-148.md)); aguarda homologação de Otávio ([REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md)) | 2026-12-24 |
| [FEAT-042](FEAT-042-evidencias-pesadas-completions-repo-publico.md) | Governança / Git | `APPROVED` | Evidências pesadas e dados de projetos privados em completions/ | Retirada e guarda na CI feitas na Onda 9 (`REQ-143` / [BATCH-145](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-145.md); `REQ-144` / [BATCH-146](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-146.md)); aguarda homologação de Otávio ([REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md)). **Parte aberta:** decidir se o histórico do Git será reescrito | 2026-12-24 |
| [FEAT-043](FEAT-043-enxugar-current-backlog-e-arquivamento.md) | Governança / Memória | `APPROVED` | Enxugar CURRENT.md, índice do backlog e itens concluídos | Implementada na Onda 9 (`REQ-146` / [BATCH-148](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-148.md)); aguarda homologação de Otávio ([REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md)) | 2026-12-24 |
| [FEAT-032](FEAT-032-confirmacao-operacoes-remotas-painel-vscode.md) | Feature | `APPROVED` | Confirmação obrigatória para operações remotas no painel VS Code | Implementada na Onda 5 (`REQ-133` / `BATCH-135`); aguarda homologação de Otávio ([REP-035](../reports/REP-035-onda-5-melhorias-p0.md)) | 2026-12-23 |
| [FEAT-033](FEAT-033-concorrencia-inbox-mdd-client-e-gitignore-travas.md) | Feature | `APPROVED` | Concorrência na inbox do `mdd-client` e `.gitignore` de travas e estado local | Implementada na Onda 5 (`REQ-134` / `BATCH-136`); aguarda homologação de Otávio ([REP-035](../reports/REP-035-onda-5-melhorias-p0.md)) | 2026-12-23 |
| [FEAT-034](FEAT-034-junctions-residuais-mdd-client-feedback-db.md) | Feature | `APPROVED` | Defeitos residuais de junction no `mdd-client` (`feedback.py` e `db.py`) | Implementada na Onda 7 (`REQ-136` / `BATCH-138`); aguarda homologação de Otávio ([REP-037](../reports/REP-037-onda-7-blindagem-ci-vsix.md)) | 2026-12-23 |
| [FEAT-036](FEAT-036-suite-mcp-hub-ci-multiplataforma.md) | Feature | `APPROVED` | Suíte automatizada Node/TS (`mcp-hub`, `vscode-extension` e verificadores) na CI multiplataforma | Implementada na Onda 7 (`REQ-137` / `BATCH-139`); aguarda homologação de Otávio ([REP-037](../reports/REP-037-onda-7-blindagem-ci-vsix.md)) | 2026-12-23 |
| [FEAT-037](FEAT-037-protecao-indice-zerado-e-compact-client-hub.md) | Feature | `APPROVED` | Proteção contra índice zerado na inbox e janela do `mdd compact` (Client + Hub) | Implementada na Onda 7 (`REQ-136` / `BATCH-138`); aguarda homologação de Otávio ([REP-037](../reports/REP-037-onda-7-blindagem-ci-vsix.md)) | 2026-12-23 |
| [FEAT-020](FEAT-020-testes-comportamentais-e-revisao-financeira-independente.md) | Governança / Skills / Qualidade | `APPROVED` | Testes comportamentais e revisão financeira independente em lotes que tocam dinheiro | Implementada na `REQ-112` / `BATCH-114`; aguarda homologação de Otávio | 2026-12-23 |
| [FEAT-022](FEAT-022-preflight-automatico-de-req-caminhos-e-rotas.md) | Ferramental / CLI | `APPROVED` | Preflight automático de REQ: validar caminhos e rotas citados | Implementada (`mdd req preflight`) na `REQ-112` / `BATCH-114`; aguarda homologação de Otávio | 2026-12-23 |
| [FEAT-026](FEAT-026-alinhar-regras-claude-rules-com-memory-e-project-deploy.md) | Governança / Regras | `APPROVED` | Alinhar .claude/rules com memory/ e project:deploy | Implementada na matriz (`REQ-112`/`REQ-113`/`REQ-125`); regras trocadas em `conn2flow-app` e `conn2flow-nexus` na Onda 13 (`REQ-160`); aguarda homologação de Otávio ([REP-044](../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md)). **Parte aberta:** os demais satélites, no FEAT-053 | 2026-12-25 |
| [FEAT-028](FEAT-028-tamanho-dos-blocos-da-esteira-do-arquiteto-master.md) | Governança / Processo | `APPROVED` | Blocos de 6 a 8 itens por repositório na esteira | Implementada na `REQ-112` / `BATCH-114`; aguarda homologação de Otávio | 2026-12-23 |
| [ARCH-014](ARCH-014-vscode-extension-mdd-client-hub-integration.md) | Extensão VS Code | `PROMOTED` | Integração da Extensão VS Code com MDD Client e Hub + Servidor MCP no Daemon Python | Entregue na `REQ-074` / `BATCH-076`; aguarda homologação visual de Otávio | 2026-10-09 |
| [ARCH-017](ARCH-017-mdd-database-engine-sqlite-fts5-and-sql-driver.md) | Arquitetura / DB | `PROMOTED` | Motor de Banco de Dados Relacional e Full-Text Search (SQLite3 + FTS5 Local e Multi-Driver SQL) para o MDD | Implementado na `REQ-079` / `BATCH-081`; aguarda homologação de Otávio | 2026-11-05 |
| [ARCH-020](ARCH-020-mdd-visual-kanban-crm-memory-board-and-batch-dispatch.md) | Arquitetura / MDD / Kanban / MCP | `PROMOTED` | CRM Visual das Memórias MDD: Contrato de Estados Kanban, Metadados e Despacho Interativo de Lotes via Painel Conn2Flow | Consulta entregue na [REQ-109](../human-requests/kanban/req-109.md) / `BATCH-111` e no Hub MCP na `REQ-110` / `BATCH-112`; aguardam homologação de Otávio | 2026-12-13 |

## (c) Itens de outros repositórios

A execução depende do Master de cada repositório.

### conn2flow

| ID | Tipo | Status | Título | Próxima ação | Atualizado em |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [ARCH-001](ARCH-001-renomear-autenticacoes-template.md) | Arquitetura | `ICEBOX` | Renomear `autenticacoes.exemplo` para `autenticacoes.template` | Aguardar planejamento de release futura | 2026-08-18 |
| [FEAT-002](FEAT-002-self-healing-ci-cd-loop.md) | CI/CD | `ICEBOX` | Esteira de CI/CD com Loop de Auto-Cura (Self-Healing Tests) | Criar pipeline de compilação no GitHub Actions | 2026-08-18 |
| [FEAT-007](FEAT-007-integrate-core-ai-workspace-documentation.md) | Conhecimento | `ICEBOX` | Integração da Documentação Ampla do AI Workspace (`ai-workspace/docs`) | Manuais e referência documental | 2026-09-14 |
| [FEAT-011](FEAT-011-vm-infrastructure-pipelines-and-api-updater.md) | Infraestrutura / CLI | `ICEBOX` | Adaptação e Resiliência de Pipelines para Ambientes VM (HestiaCP) | Resiliência de deploy SSH | 2026-09-14 |
| [FEAT-024](FEAT-024-mensagens-enganosas-das-ferramentas-de-build-e-update.md) | Ferramental / DX | `ICEBOX` | Mensagens enganosas de manager:update-all e build.py; modo --sync | Alinhar com BL-084 e BL-095 | 2026-12-14 |
| [FEAT-025](FEAT-025-ruido-crlf-gitattributes-eol-lf-e-guia-de-normalizacao.md) | Governança / Git | `ICEBOX` | Ruído de CRLF: .gitattributes eol=lf e guia de normalização | Decisão humana sobre renormalização | 2026-12-14 |
| [FEAT-029](FEAT-029-minificacao-do-js-de-modulos-de-projeto-no-pipeline.md) | Pipeline / CLI | `ICEBOX` | Minificar JS de módulos de projeto no deploy | Estender assets:minify e project:deploy | 2026-12-14 |

### conn2flow-site

| ID | Tipo | Status | Título | Próxima ação | Atualizado em |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [FEAT-021](FEAT-021-refatoracao-modulos-pagamento-arquivos-gigantes.md) | Arquitetura / Dívida técnica | `ICEBOX` | Refatorar arquivos gigantes dos módulos de pagamento (conn2flow-site) | Testes de caracterização antes da divisão | 2026-12-14 |
| [FEAT-027](FEAT-027-guarda-estatica-de-cobertura-i18n-por-modulo.md) | Qualidade / i18n | `ICEBOX` | Guarda estática de cobertura i18n por módulo | Alinhar com BL-095 do Site | 2026-12-14 |

### conn2flow-home

Nenhum item neste índice; o Home tem backlog próprio. ARCH-011 e ARCH-023, na seção (d), dependem dele.

## (d) Horizonte Arquitetural 2027

| ID | Tipo | Status | Título | Próxima ação | Atualizado em |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [ARCH-006](ARCH-006-satellite-skills-sync-and-checklist-gardening.md) | Governança | `ICEBOX` | Sincronização Global de Skills nos Satélites & Poda SDD | Sincronização continuada pós-MDD | 2026-09-14 |
| [ARCH-010](ARCH-010-mdd-client-cli-daemon.md) | Ferramenta / CLI | `ICEBOX` | MDD Client CLI & Daemon (Python) — Gerenciamento Local de Memória, Injeção e Telemetria | Expandir daemon com servidor MCP | 2026-10-09 |
| [ARCH-011](ARCH-011-mdd-hub-and-documentation-watcher.md) | Hub / Auto-Evolução | `PROMOTED` | MDD Hub e monitor de documentação (REQ-069 / BATCH-071) | Coleta local via n8n. Integrar ao ARCH-HOME-019 | 2026-12-12 |
| [ARCH-013](ARCH-013-vector-database-and-nosql-memory-evolution.md) | Arquitetura / Futuro | `ICEBOX` | Evolução para Banco de Dados Vetorial & NoSQL para Codebases de Hiperescala | Pesquisa futura após consolidação do MDD | 2026-10-09 |
| [ARCH-016](ARCH-016-mcp-hub-dual-dispatch-channels-headless.md) | Infraestrutura / MCP | `PROMOTED` | Despacho visível e headless pelo Hub MCP | Pilotos 107 e 108 homologados. Comunicação supervisionada na [REQ-107](../human-requests/req-107.md) / BATCH-109 | 2026-12-13 |
| [ARCH-019](ARCH-019-framework-agnostic-mdd-universal-installer.md) | Arquitetura / Plataforma / Futuro | `PROMOTED` | MDD Agnóstico de Framework & Instalador Universal de Projetos (CLI + Extensão + App Visual) | Fases 1 (`REQ-093`) e 2 (`REQ-096`: `mdd sync --remote` + Auto-Sync VS Code + CI Action) concluídas; Fase 3 futura: novos domínios/UI standalone | 2026-11-24 |
| [ARCH-021](ARCH-021-evolucao-skills-locais.md) | Arquitetura | `ICEBOX` | Aprendizado contínuo e skills locais dos projetos | Provar reutilização de skill local em nova sessão | 2026-12-14 |
| [ARCH-022](ARCH-022-portabilidade-agentes-mdd.md) | Arquitetura | `ICEBOX` | Continuidade entre agentes, clientes e fornecedores | Ensaiar troca de fornecedor e depois projeto externo | 2026-12-14 |
| [ARCH-023](ARCH-023-home-vscode-ponte.md) | Arquitetura | `ICEBOX` | Home e extensão VS Code com serviços e telas compartilháveis | Comparar ponte e componentes compartilhados em leitura | 2026-12-14 |
| [ARCH-024](ARCH-024-rede-mcp.md) | Arquitetura | `ICEBOX` | Identidade e autorização na rede MCP | Após a prova local, desenhar o piloto privado entre dois servidores | 2026-12-22 |

### Itens da matriz fora da fila (a)

Não são arquitetura. Voltam à fila (a) por escolha do Master.

| ID | Tipo | Status | Título | Próxima ação | Atualizado em |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [FEAT-008](FEAT-008-persistent-action-loading-and-progress-feedback.md) | Usabilidade / UX | `ICEBOX` | Feedback Visual Contínuo e Barra de Progresso em Ações Longas | Integrar aos novos pipelines | 2026-09-14 |
| [FEAT-023](FEAT-023-ferramentas-oficiais-reinventadas-a-cada-lote.md) | Ferramental / Skills | `ICEBOX` | Ferramentas oficiais: allowlist WASM, suíte LF e harness Playwright | Aguardar BL-084 do Core | 2026-12-14 |
| [FEAT-031](FEAT-031-higiene-satelites-auditoria-e-padronizacao-gatilho.md) | Governança / Skills / Higiene | `ICEBOX` | Higiene pós-REQ-116: gatilho multilingual-skills, audit/rollout, templates mdd-coordinator e referências legadas nos satélites | Aguardar próxima varredura na matriz | 2026-12-17 |

---

## Itens Concluídos e Arquivados (`archive/`)

Conteúdo integral em [archive/](archive/index.md).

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
| [ARCH-018](archive/original/ARCH-018-autonomous-skills-evolution-personas-and-learnings.md) | Arquitetura / Skills / Auto-Evolução | `COMPLETED` | Motor de Retroalimentação e Auto-Evolução de Skills, 5 Personas (`c2f-persona-*`), `subskills/`, `memory/learnings/`, Painel VS Code e `mdd eval` | Concluído em `REQ-087`..`REQ-091` (`BATCH-089`..`BATCH-093`) | 2026-12-24 |
| [FEAT-003](archive/FEAT-003-conn2flow-core-cli.md) | Ferramenta | `COMPLETED` | Conn2Flow Core CLI (`c2f`) em `/cli` | BATCH-015 (conn2flow/cli/) | 2026-09-03 |
| [FEAT-004](archive/FEAT-004-sync-core-readmes-installer-version.md) | Release | `COMPLETED` | Sincronização de Versão nos READMEs do Core | Macro-Arquiteto (v2.1.0/v2.1.1) | 2026-09-03 |
| [FEAT-005](archive/FEAT-005-dev-tools-rich-hover-tooltips.md) | Interface / UX | `COMPLETED` | Tooltips Ricos e Explicativos na Árvore Dev Tools | BATCH-048 | 2026-09-03 |
| [FEAT-006](archive/FEAT-006-docs-section-curation-and-devtools-manual-v2.md) | Documentação | `COMPLETED` | Curadoria de Docs e Manual Dev Tools v2 | BATCH-048 | 2026-09-03 |
| [FEAT-009](archive/FEAT-009-synchronize-prompt-topology-and-current-md.md) | Agentes / DX | `COMPLETED` | Sincronização Dinâmica de Topologia no Prompt e CURRENT.md | BATCH-051 | 2026-09-03 |
| [FEAT-010](archive/FEAT-010-persistent-devtools-configuration-and-scope.md) | Persistência / UX | `COMPLETED` | Persistência Externa de Configurações em settings.json | BATCH-051 | 2026-09-03 |
| [FEAT-012](archive/FEAT-012-multiproject-ssh-public-path-and-css-pipeline.md) | CLI / Multiprojeto | `COMPLETED` | Suporte a `ssh_public_path` e Execução SSH Automática | BATCH-052 | 2026-09-03 |
| [FEAT-013](archive/FEAT-013-sdd-file-archiving-rule-of-10-and-link-integrity.md) | Governança SDD | `COMPLETED` | Regra dos 10 Ativos e Manutenção de Links | BATCH-050 | 2026-09-03 |
| [FEAT-014](archive/original/FEAT-014-programa-documentacao-core-e-site.md) | Documentação | `COMPLETED` | Programa de Documentação: correção no Core + `/docs/` no Conn2Flow Site | Fase 1 / BATCH-060 | 2026-09-25 |
| [FEAT-015](archive/original/FEAT-015-sync-resources-receita-de-dados-de-modulo-nas-skills.md) | Conhecimento / Skills | `COMPLETED` | Receita de dados de módulo por `sync_resources` nas skills de recursos e pipeline | Homologado em `REQ-101` / `BATCH-103` | 2026-12-24 |
| [FEAT-016](archive/original/FEAT-016-architect-master-copy-paste-handoff-box.md) | Governança / Skills / DX | `COMPLETED` | Caixa de texto copiar-e-colar obrigatória no encerramento de requisições do Arquiteto Master | Homologado em `REQ-081` / `BATCH-083` | 2026-12-24 |
| [FEAT-017](archive/original/FEAT-017-executor-ai-workspace-friction-report.md) | Governança / Skills / Melhoria Contínua | `COMPLETED` | Relatório obrigatório de dificuldades e aprendizados para o AI Workspace no encerramento do Executor | Homologado em `REQ-081` / `BATCH-083` | 2026-12-24 |
| [FEAT-018](archive/original/FEAT-018-skills-matrix-sync-and-crlf-hash-stability.md) | Governança / Skills / Ferramental | `COMPLETED` | Sync restrito à matriz (`--repos`) e estabilidade de hashes SHA-256 frente a finais de linha (CRLF/LF) | Homologado em `REQ-082` / `BATCH-084` (origem: `REP-004`) | 2026-12-24 |
| [FEAT-019](archive/original/FEAT-019-mdd-cli-resolve-by-yaml-id-and-slug.md) | Ferramental / CLI / Skills | `COMPLETED` | Resolução por ID YAML e prefixo com slug no `mdd meta get/set` e alinhamento da skill de indexação | Homologado em `REQ-082` / `BATCH-084` (origem: `REP-004`) | 2026-12-24 |
| [FEAT-030](archive/original/FEAT-030-doutrina-arquiteto-de-execucao-subagentes-e-alto-nivel.md) | Governança / Skills / Processo | `COMPLETED` | Doutrina do Arquiteto de Execução: em cima olhando, até 4 subagentes, pensar à frente, dinamicidade e modelo por perfil | Homologado em [REQ-116](../human-requests/infra-agentes/req-116.md) / [BATCH-118](../implementation/infra-agentes/batch-118.md) | 2026-12-24 |
