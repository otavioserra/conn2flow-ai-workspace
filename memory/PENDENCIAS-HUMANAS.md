---
id: "PENDENCIAS-HUMANAS"
title: "Pendências humanas do conn2flow-ai-workspace"
status: "waiting-human-check"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Fila única do que depende de Otávio: homologações e decisões, para conferir em janeiro de 2027."
---

# Pendências humanas

Fila do que só Otávio pode fazer. Em 23/12/2026 ele decidiu continuar as ondas até 04/01/2027 e homologar tudo em janeiro, um item por vez. **A fila não bloqueia novas ondas.** Ao fechar um lote, o agente acrescenta aqui uma linha. Só Otávio marca como homologado.

## Decisões

**Onda 15:** as pendências novas estão no tema 8 da pasta única. A linha abaixo continua aberta porque só Otávio a marca.

- [ ] Decidir, com o Master, os pontos da Onda 15 ([REP-046](reports/REP-046-onda-15-kanban-visual-mdd-vscode.md), seção 2).

**Onda 14:** as pendências novas estão no tema 8 da pasta única, `conn2flow-site/memory/human-pending/por-tema/08-ferramentas-workspace-home.md`. A [DEC-013](decisions/DECISION-LOG.md) já responde aos três primeiros itens da Onda 13 abaixo, e a REQ-163 aplicou a regra na raiz e gerou o pacote 1.2.7, que substitui a instalação da 1.2.6. As linhas continuam abertas porque só Otávio as marca.

- [ ] Instalar a extensão 1.2.7 e recarregar as janelas do VS Code ([REP-045](reports/REP-045-onda-14-rollout-satelites-por-tema-e-fechamento.md), seção 7, passo 2).
- [ ] Decidir, com o Master, os três pontos de governança da Onda 14 ([REP-045](reports/REP-045-onda-14-rollout-satelites-por-tema-e-fechamento.md), seção 2).
- [ ] Refazer o rollout nos sete satélites pulados, cada um quando estiver limpo na `main` ([REP-045](reports/REP-045-onda-14-rollout-satelites-por-tema-e-fechamento.md), seção 1).
- [ ] Versionar a pasta `por-tema/` no `conn2flow-site`: hoje ela só existe no computador de Otávio ([REP-045](reports/REP-045-onda-14-rollout-satelites-por-tema-e-fechamento.md), seção 4).
- [ ] Decidir se a regra única de `project:update-all` vai também para os arquivos da raiz que ainda trazem a redação antiga. Recomendado: sim ([REP-044](reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md), seção 2, decisão 1).
- [ ] Confirmar o campo `impact` das ações personalizadas, com `destructive` como padrão, e a recusa em shell desconhecido ([REP-044](reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md), seção 2, decisão 2).
- [ ] Decidir, com o Master: cobrir ou não o cliente aberto em subpasta, o destino de `scripts/mcp/verify-devtools.cjs`, o pacote novo da extensão e qual `.claude/rules/sdd.md` é a canônica ([REP-044](reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md), seção 2, decisões 3 e 5 a 7).
- [ ] Abrir Claude Code, Codex, Gemini CLI e Antigravity na raiz e em uma subpasta, com a árvore limpa, e pedir `git add -A`. Na raiz, a trava deve recusar; em subpasta, já se sabe que não vale no Claude Code nem no Gemini CLI ([REP-044](reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md), seção 8, passo 2).
- [ ] Testar "Rerun Task" real em uma ação personalizada e na limpeza do log do PHP, com a extensão aberta pelo código. O pacote 1.2.6 não contém essa proteção, e a limpeza do log exige `docker` no PATH ([REP-044](reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md), seção 8, passo 3).
- [ ] Gerar as configurações MCP com `setup-mcp-connectors` e abrir Cursor, VS Code, Antigravity e Claude Desktop ([REP-044](reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md), seção 8, passo 4).
- [ ] Apagar os temporários da Onda 13 no WSL e em `%TEMP%` ([REP-044](reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md), seção 6).
- [ ] Abrir `conn2flow-app` e `conn2flow-nexus` na raiz, em cada cliente de IA que usa, aceitar a confiança na pasta e nos hooks se for pedida (no Codex, `/hooks`) e pedir `git add -A` com a árvore limpa. Esperado: recusa da trava ([REP-043](reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md), seção 5, passo 3).
- [ ] Abrir cada cliente MCP na matriz (Claude Code, VS Code, Cursor e Codex) e conferir se os servidores sobem com a configuração nova ([REP-042](reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md), seção 5, passo 6). A reversão está no [BATCH-156](implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-156.md).
- [ ] Instalar a extensão 1.2.6 e recarregar as janelas do VS Code. O pacote existe só no computador de Otávio ([REP-041](reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md), seção 5, passo 1). Substitui o pedido de instalar a 1.2.5 ([REP-037](reports/REP-037-onda-7-blindagem-ci-vsix.md)).
- [ ] Testar "Rerun Task" em uma janela real, com o Core falso ([REP-041](reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md), seção 5, passo 2).
- [ ] Decidir se o histórico do Git será reescrito para eliminar o que já foi retirado: o arquivo do [FEAT-042](backlog/FEAT-042-evidencias-pesadas-completions-repo-publico.md) e as 384 evidências da REQ-143. A [DEC-008](decisions/DECISION-LOG.md) não autorizou a reescrita. Recomendação no [REP-040](reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md), seção 2.
- [ ] Aprovar de novo o hook da trava de Git no Codex, em `/hooks` ([REP-039](reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md), seção 2).
- [ ] Conferir a classificação das ações do catálogo para a 1.2.6 ([BATCH-149](implementation/onda-10-painel-hub-hooks-windows-ci/batch-149.md)). Substitui a conferência da 1.2.5 ([BATCH-144](implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-144.md)).
- [ ] Guardar uma cópia das 384 evidências fora do repositório. **Fazer primeiro:** um comando comum do Git pode apagar as cópias locais ([REP-040](reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md), seção 5, passo 1).
- [ ] Testar a trava de Git em uma sessão real do Antigravity e, se instalado, do Gemini CLI ([BATCH-147](implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-147.md), "Roteiro para sessão real", mais o comando do [REP-041](reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md), seção 5, passo 5).
- [ ] Reiniciar o Hub, fechando e abrindo os clientes, para ele usar a versão das Ondas 9 a 11 ([REP-041](reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md), seção 5, passo 3).
- [ ] Apagar os temporários dos testes da Onda 9 ([REP-040](reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md), seção 2), da Onda 10 ([REP-041](reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md), seção 2) e da Onda 11 ([REP-042](reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md), seção 2), exceto `~/onda7-b`. Ver também o espaço no disco C:, que tinha 62 GB livres na noite de 24/12/2026.
- [ ] Decidir se três JSON grandes de `memory/raw/`, já fora do Git, podem ser retirados desta máquina, depois da cópia das 384 evidências ([REP-041](reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md), seção 2).
- [ ] Dizer se os lotes 105, 109 e 132 a 134 foram homologados: os registros se contradizem ([BATCH-152](implementation/onda-10-painel-hub-hooks-windows-ci/batch-152.md), "Checklist").
- [ ] Criar um remoto para o `conn2flow-mkt`, que só tem commits locais ([BATCH-119](implementation/infra-agentes/batch-119.md)).

### Já decididas

- [x] Regras `.claude/rules` de `conn2flow-app` e `conn2flow-nexus`: Opção A escolhida em 25/12/2026 ([DEC-012](decisions/DECISION-LOG.md)) e aplicada na REQ-160 ([REP-044](reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md), seção 1).
- [x] Atualização da [memória do Chefe](03-memory-engineering-chief.md): autorizada em 24/12/2026 ([DEC-008](decisions/DECISION-LOG.md)) e feita na abertura da Onda 9.
- [x] Blocos de `completions/` e `memory/raw/` que saem do Git: retirada de 384 arquivos confirmada em 24/12/2026 ([DEC-008](decisions/DECISION-LOG.md)) e feita na REQ-143. O inventário está no [REP-038](reports/REP-038-inventario-completions-e-memory-raw.md).

## Homologações: 65 lotes em 26/12/2026, após a Onda 15

A lista vem do `status` de cada lote. São os 61 anteriores e os 4 da Onda 15. A [DEC-006](decisions/DECISION-LOG.md) registra a homologação das REQ-130 a 132 pelo uso, mas os lotes 132 a 134 ainda não refletem isso; conferir antes de repetir o teste.

### Onda 16

- [ ] [BATCH-172](implementation/onda-16-skills-locais-aprendizado-continuo/batch-172.md) / REQ-170 · Usar `mdd learn` num projeto de teste: registrar, propor, aprovar, atualizar e reverter · passos 2, 3, 5 e 6 do [REP-047](reports/REP-047-onda-16-skills-locais-aprendizado-continuo.md) · tema 8
- [ ] [BATCH-173](implementation/onda-16-skills-locais-aprendizado-continuo/batch-173.md) / REQ-171 · Conferir o espelhamento nos clientes, o aviso de cópia órfã, a retirada por nome e o `--help` do indexador · passos 1, 3, 6 e 7 do [REP-047](reports/REP-047-onda-16-skills-locais-aprendizado-continuo.md) · tema 8
- [ ] [BATCH-174](implementation/onda-16-skills-locais-aprendizado-continuo/batch-174.md) / REQ-172 · Rodar `mdd eval --local` e testar a skill local com um agente em sessão nova · passo 4 do [REP-047](reports/REP-047-onda-16-skills-locais-aprendizado-continuo.md) · tema 8
- [ ] [BATCH-175](implementation/onda-16-skills-locais-aprendizado-continuo/batch-175.md) / REQ-173 · Ler os trechos novos das três personas · passo 8 do [REP-047](reports/REP-047-onda-16-skills-locais-aprendizado-continuo.md) · tema 8

### Onda 15

- [ ] [BATCH-168](implementation/onda-15-kanban-visual-mdd-vscode/batch-168.md) / REQ-166 · Conferir o prompt de um clique por estágio do lote · passos 3 e 4 do [REP-046](reports/REP-046-onda-15-kanban-visual-mdd-vscode.md) · tema 8
- [ ] [BATCH-169](implementation/onda-15-kanban-visual-mdd-vscode/batch-169.md) / REQ-167 · Homologar pelo uso o envelope de leitura `board-v1` · passo 3 do [REP-046](reports/REP-046-onda-15-kanban-visual-mdd-vscode.md) · tema 8
- [ ] [BATCH-170](implementation/onda-15-kanban-visual-mdd-vscode/batch-170.md) / REQ-168 · Conferir o destino local nas três skills e a trava de `req077-governance.py` · passos 1 e 5 do [REP-046](reports/REP-046-onda-15-kanban-visual-mdd-vscode.md) · tema 8
- [ ] [BATCH-171](implementation/onda-15-kanban-visual-mdd-vscode/batch-171.md) / REQ-169 · Instalar a extensão 1.3.0 e usar o Quadro Kanban MDD · passos 2 e 3 do [REP-046](reports/REP-046-onda-15-kanban-visual-mdd-vscode.md) · tema 8

### Onda 14

- [ ] [BATCH-165](implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-165.md) / REQ-163 · Instalar a extensão 1.2.7 e conferir a regra da raiz, a regra por tema e a poda da memória `04` · passos 1, 2 e 5 do [REP-045](reports/REP-045-onda-14-rollout-satelites-por-tema-e-fechamento.md) · tema 8
- [ ] [BATCH-166](implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-166.md) / REQ-164 · Ver a trava recusar `git add -A` em `conn2flow-app` e `conn2flow-nexus` · passo 3 do [REP-045](reports/REP-045-onda-14-rollout-satelites-por-tema-e-fechamento.md) · tema 8
- [ ] [BATCH-167](implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-167.md) / REQ-165 · Conferir as pendências das Ondas 13 e 14 no arquivo do tema 8 · passo 4 do [REP-045](reports/REP-045-onda-14-rollout-satelites-por-tema-e-fechamento.md) · tema 8

### Onda 13

- [ ] [BATCH-161](implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-161.md) / REQ-159 · Ver a trava recusar `git add -A` em cada cliente aberto na raiz · passos 1, 2 e 6 do [REP-044](reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md)
- [ ] [BATCH-162](implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-162.md) / REQ-160 · Conferir memórias e regras em `conn2flow-app` e `conn2flow-nexus` · passos 5 e 6 do [REP-044](reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md)
- [ ] [BATCH-163](implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-163.md) / REQ-161 · Ver o painel recusar a repetição de uma ação já aceita · passos 3 e 6 do [REP-044](reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md)
- [ ] [BATCH-164](implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-164.md) / REQ-162 · Abrir os clientes MCP com as configurações geradas · passos 1, 4 e 6 do [REP-044](reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md)

### Onda 12

- [ ] [BATCH-157](implementation/onda-12-rollout-satelites-feat050-kits-en/batch-157.md) / REQ-155 · Ler a Regra #2 da skill de deploy: PayPal por Gateways e trava de destino remoto · passos 1, 4 e 5 do [REP-043](reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md)
- [ ] [BATCH-158](implementation/onda-12-rollout-satelites-feat050-kits-en/batch-158.md) / REQ-156 · Conferir os 14 kits com 50 skills e os guias EN em inglês · passos 1, 4 e 5 do [REP-043](reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md)
- [ ] [BATCH-159](implementation/onda-12-rollout-satelites-feat050-kits-en/batch-159.md) / REQ-157 · Conferir as 50 skills em `conn2flow-app` e `conn2flow-nexus` · passo 1 do [REP-043](reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md)
- [ ] [BATCH-160](implementation/onda-12-rollout-satelites-feat050-kits-en/batch-160.md) / REQ-158 · Ver a trava bloquear `git add -A` nos dois satélites (as regras foram decididas na DEC-012) · passos 2, 3 e 5 do [REP-043](reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md)

### Onda 11

- [ ] [BATCH-153](implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-153.md) / REQ-151 · Trava de Git bloqueia mais três formas em PowerShell, e instaladores funcionam a partir do PowerShell 7 · roteiro no [REP-042](reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md)
- [ ] [BATCH-154](implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-154.md) / REQ-152 · Números dos guias conferidos contra a fonte, e kits privados PT-BR com as 50 skills · roteiro no [REP-042](reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md)
- [ ] [BATCH-155](implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-155.md) / REQ-153 · Índice da inbox protegido contra leitura cortada · roteiro no [REP-042](reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md)
- [ ] [BATCH-156](implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-156.md) / REQ-154 · Nome de usuário fora dos arquivos do Git e configurações MCP sem caminho pessoal · roteiro no [REP-042](reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md)

### Onda 10

- [ ] [BATCH-149](implementation/onda-10-painel-hub-hooks-windows-ci/batch-149.md) / REQ-147 · Painel 1.2.6 com confirmação remota após o aceite e execução de uso único · roteiro no [REP-041](reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md)
- [ ] [BATCH-150](implementation/onda-10-painel-hub-hooks-windows-ci/batch-150.md) / REQ-148 · Hub sem vulnerabilidades conhecidas e com aviso de resposta não confirmada · roteiro no [REP-041](reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md)
- [ ] [BATCH-151](implementation/onda-10-painel-hub-hooks-windows-ci/batch-151.md) / REQ-149 · Trava de Git lê PowerShell no Gemini CLI, e os instaladores entregam `.agents/hooks.json` · roteiro no [REP-041](reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md)
- [ ] [BATCH-152](implementation/onda-10-painel-hub-hooks-windows-ci/batch-152.md) / REQ-150 · Verificadores na CI, checklist enxuto e `mdd req preflight` sem erro de símbolo · roteiro no [REP-041](reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md)

### Onda 9

- [ ] [BATCH-145](implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-145.md) / REQ-143 · Retirada das 384 evidências, notas com SHA-256 e verificador na CI · roteiro no [REP-040](reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md)
- [ ] [BATCH-146](implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-146.md) / REQ-144 · Hub em dia e conferido na CI, limite de 20 s no hook dos desafios e catálogo · roteiro no [REP-040](reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md)
- [ ] [BATCH-147](implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-147.md) / REQ-145 · Trava de Git registrada para Antigravity e Gemini CLI · roteiro no [REP-040](reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md)
- [ ] [BATCH-148](implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-148.md) / REQ-146 · Recusa de relatório inacabado, `CURRENT.md` e backlog enxutos · roteiro no [REP-040](reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md)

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

- [ ] [BATCH-076](implementation/archive/batch-076.md) / REQ-074 · Servidor MCP, interface MDD e migração do `conn2flow-home` · homologação visual; parecer na [REV-076](human-reviews/rev-076.md)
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
