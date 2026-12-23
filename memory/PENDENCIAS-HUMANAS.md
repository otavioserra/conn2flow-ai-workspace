---
id: "PENDENCIAS-HUMANAS"
title: "Pendências humanas do conn2flow-ai-workspace"
status: "waiting-human-check"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Fila única do que depende de Otávio: homologações e decisões, para conferir em janeiro de 2027."
---

# Pendências humanas

Fila do que só Otávio pode fazer. Em 23/12/2026 ele decidiu continuar as ondas até 04/01/2027 e homologar tudo em janeiro, um item por vez. **A fila não bloqueia novas ondas.** Ao fechar um lote, o agente acrescenta aqui uma linha. Só Otávio marca como homologado.

## Decisões

- [ ] Instalar a extensão 1.2.5, que pede confirmação antes de gravar em um ambiente ([REP-037](reports/REP-037-onda-7-blindagem-ci-vsix.md), seção 5).
- [ ] Autorizar a atualização da [memória do Chefe](03-memory-engineering-chief.md), que ainda cita `sdd/`, 45 skills e a extensão 1.1.3.
- [ ] Decidir quais blocos de `completions/` e `memory/raw/` saem do Git. O inventário e as respostas prontas estão no [REP-038](reports/REP-038-inventario-completions-e-memory-raw.md), seção 1. Responde o [FEAT-039](backlog/FEAT-039-limpeza-desrastreamento-memory-raw-git.md) e a parte de inventário do [FEAT-042](backlog/FEAT-042-evidencias-pesadas-completions-repo-publico.md).
- [ ] Decidir se o histórico do Git será reescrito para eliminar o arquivo já retirado ([FEAT-042](backlog/FEAT-042-evidencias-pesadas-completions-repo-publico.md)). A decisão do REP-038 não inclui isso: o que for retirado também continua no histórico.
- [ ] Aprovar de novo o hook da trava de Git no Codex, em `/hooks` ([REP-039](reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md), seção 2).
- [ ] Conferir a classificação das ações do catálogo para a 1.2.5 ([BATCH-144](implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-144.md)).

## Homologações: 37 lotes em 23/12/2026, após a Onda 8

A lista vem do `status` de cada lote. A [DEC-006](decisions/DECISION-LOG.md) registra a homologação das REQ-130 a 132 pelo uso, mas os lotes 132 a 134 ainda não refletem isso; conferir antes de repetir o teste.

### Onda 8

- [ ] [BATCH-141](implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-141.md) / REQ-139 · Hub no Windows sem falha por arquivo em uso · roteiro no [REP-039](reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md)
- [ ] [BATCH-142](implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-142.md) / REQ-140 · Trava de `git add -A`, `git commit -a` e cópia manual · roteiro no [REP-039](reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md)
- [ ] [BATCH-143](implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-143.md) / REQ-141 · Inventário dos arquivos públicos e guarda no verificador · roteiro no [REP-039](reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md)
- [ ] [BATCH-144](implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-144.md) / REQ-142 · Catálogo de ações 1.2.5, Node CI e README · roteiro no [REP-039](reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md)

### Ondas 4 a 7

- [ ] [BATCH-132](implementation/infra-agentes/batch-132.md) · MDD Python · Índice de recibos e ajuda do CLI em Linux · roteiro no [REP-034](reports/REP-034-onda-4-ci-python-e-avisos-git.md)
- [ ] [BATCH-133](implementation/coordenacao-mcp/batch-133.md) / REQ-131 · Hub local e avisos de operação Git · roteiro no [REP-034](reports/REP-034-onda-4-ci-python-e-avisos-git.md)
- [ ] [BATCH-134](implementation/coordenacao-mcp/batch-134.md) / REQ-132 · Clientes e ensaio de coordenação Git · roteiro no [REP-034](reports/REP-034-onda-4-ci-python-e-avisos-git.md)
- [ ] [BATCH-135](implementation/melhorias-p0/batch-135.md) / REQ-133 · Painel VS Code · Confirmação obrigatória para operações remotas · roteiro no [REP-035](reports/REP-035-onda-5-melhorias-p0.md)
- [ ] [BATCH-136](implementation/melhorias-p0/batch-136.md) / REQ-134 · Concorrência na inbox do mdd-client e .gitignore de travas e estado local · roteiro no [REP-035](reports/REP-035-onda-5-melhorias-p0.md)
- [ ] [BATCH-137](implementation/onda-6-sanitizacao/batch-137.md) / REQ-135 · Sanitização dos caminhos com nome de usuário nos documentos vigentes · roteiro no [REP-036](reports/REP-036-onda-6-sanitizacao.md)
- [ ] [BATCH-138](implementation/onda-7-blindagem-ci-vsix/batch-138.md) / REQ-136 · Blindagem da inbox (índice zerado e compact) e junctions residuais (Client + Hub) · roteiro no [REP-037](reports/REP-037-onda-7-blindagem-ci-vsix.md)
- [ ] [BATCH-139](implementation/onda-7-blindagem-ci-vsix/batch-139.md) / REQ-137 · CI multiplataforma Node/TS para mcp-hub, vscode-extension e verificadores · roteiro no [REP-037](reports/REP-037-onda-7-blindagem-ci-vsix.md)
- [ ] [BATCH-140](implementation/onda-7-blindagem-ci-vsix/batch-140.md) / REQ-138 · Empacotamento do VSIX v1.2.5 da extensão VS Code · roteiro no [REP-037](reports/REP-037-onda-7-blindagem-ci-vsix.md)

### Anteriores

- [ ] [BATCH-077](implementation/batch-077.md) · Skills MDD e proporcionalidade de build
- [ ] [BATCH-078](implementation/batch-078.md) · Limpeza segura do ecossistema
- [ ] [BATCH-079](implementation/batch-079.md) · Pipeline project:deploy, restrição de worktrees e lições REP-002
- [ ] [BATCH-080](implementation/batch-080.md) · Traduções EN das skills e detecção de drift por SHA-256
- [ ] [BATCH-081](implementation/batch-081.md) / REQ-079 · Implementação do Motor de Banco de Dados MDD (SQLite3 + FTS5 Local e Multi-Driver SQL) no mdd-client
- [ ] [BATCH-111](implementation/kanban/batch-111.md) · Motor de leitura dos estados do Kanban MDD
- [ ] [BATCH-112](implementation/kanban/batch-112.md) · Consulta do quadro pelo Hub MCP
- [ ] [BATCH-113](implementation/devtools/batch-113.md) · Catálogo portátil dos comandos DevTools
- [ ] [BATCH-114](implementation/infra-agentes/batch-114.md) / REQ-112 · Infraestrutura dos agentes · validação de requisições e qualidade dos lotes
- [ ] [BATCH-115](implementation/infra-agentes/batch-115.md) / REQ-113 · Cobertura do verificador e preparação da distribuição aos satélites · roteiro no [REP-028](reports/REP-028-batch115-verificador-distribuicao.md)
- [ ] [BATCH-116](implementation/infra-agentes/batch-116.md) / REQ-114 · Memória única nos instaladores dos sete kits · roteiro no [REP-029](reports/REP-029-batch116-memoria-unica-instaladores.md)
- [ ] [BATCH-117](implementation/infra-agentes/batch-117.md) / REQ-115 · MCP Hub · Registro de sessões em memory/ · roteiro no [REP-030](reports/REP-030-onda-2112-memoria-unica.md)
- [ ] [BATCH-120](implementation/infra-agentes/batch-120.md) / REQ-118 · Extensão VS Code e a memória ativa · roteiro no [REP-030](reports/REP-030-onda-2112-memoria-unica.md)
- [ ] [BATCH-121](implementation/infra-agentes/batch-121.md) / REQ-119 · Sincronização reversa de hooks e marcadores MDD · roteiro no [REP-030](reports/REP-030-onda-2112-memoria-unica.md)
- [ ] [BATCH-122](implementation/onda-2212/batch-122.md) / REQ-120 · Clonagem de projetos e argumentos de release · roteiro no [REP-031](reports/REP-031-onda-2212-clonagem-hub-docker-e-skills.md)
- [ ] [BATCH-123](implementation/onda-2212/batch-123.md) / REQ-121 · Raiz das sessões do MCP Hub no Docker · roteiro no [REP-031](reports/REP-031-onda-2212-clonagem-hub-docker-e-skills.md)
- [ ] [BATCH-124](implementation/onda-2212/batch-124.md) / REQ-122 · Memória única nas skills e no revisor Gemini · roteiro no [REP-031](reports/REP-031-onda-2212-clonagem-hub-docker-e-skills.md)
- [ ] [BATCH-125](implementation/onda-2212-r2/batch-125.md) / REQ-123 · Painel VS Code · execução direta do CLI · roteiro no [REP-032](reports/REP-032-onda-2212-r2-painel-indices-e-regras.md)
- [ ] [BATCH-126](implementation/onda-2212-r2/batch-126.md) / REQ-124 · Índice dos recibos e diagnóstico da janela MDD · roteiro no [REP-032](reports/REP-032-onda-2212-r2-painel-indices-e-regras.md)
- [ ] [BATCH-127](implementation/onda-2212-r2/batch-127.md) / REQ-125 · Regras de entrada do Cursor, Gemini e Claude · roteiro no [REP-032](reports/REP-032-onda-2212-r2-painel-indices-e-regras.md)
- [ ] [BATCH-128](implementation/onda-2212-r3/batch-128.md) / REQ-126 · Painel VS Code · isolamento, alvo e instruções · roteiro no [REP-033](reports/REP-033-onda-2212-r3-painel-recibos-retencao-e-kits.md)
- [ ] [BATCH-129](implementation/onda-2212-r3/batch-129.md) / REQ-127 · Hub de documentação · preservar notas na inbox · roteiro no [REP-033](reports/REP-033-onda-2212-r3-painel-recibos-retencao-e-kits.md)
- [ ] [BATCH-130](implementation/onda-2212-r3/batch-130.md) / REQ-128 · MDD Client · proteção da retenção · roteiro no [REP-033](reports/REP-033-onda-2212-r3-painel-recibos-retencao-e-kits.md)
- [ ] [BATCH-131](implementation/onda-2212-r3/batch-131.md) / REQ-129 · Kits bilíngues · memória única desde a instalação · roteiro no [REP-033](reports/REP-033-onda-2212-r3-painel-recibos-retencao-e-kits.md)
