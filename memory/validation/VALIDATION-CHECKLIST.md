# Validation Checklist

## Onda 14 · 26/12/2026 · encerrada tecnicamente

Provas locais no Windows, no formato aprovados/falhas/pulados; o Ubuntu foi coberto pela CI. [Node CI 51945824933](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51945824933) e [MDD Python 51945824922](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51945824922) verdes em `0fbf546`.

- [x] [BATCH-165](../implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-165.md) · Favorável com ressalvas. Extensão 451/0/3; Hub 288/0/0; `pytest` 1385/0/1 (96,75%); skills com 600 iguais, 350 traduzidas e 0 divergentes. Pacote 1.2.7 não instalado. Homologação de Otávio pendente.
- [x] [BATCH-166](../implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-166.md) · Favorável. 250 skills iguais e 0 divergentes em cada um dos dois satélites, que não têm CI; trava simulada 16/16 pelo executor e 48/48 pelo revisor. Quatro pulados. Sem sessão real. Homologação de Otávio pendente.
- [x] [BATCH-167](../implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-167.md) · Favorável com ressalvas, corrigidas. **Parcial:** os três centrais pulados, sem rollout nem `ai:sync`. Homologação de Otávio pendente.

Resumo e roteiro manual: [REP-045](../reports/REP-045-onda-14-rollout-satelites-por-tema-e-fechamento.md).

## Onda 13 · 25/12/2026 · encerrada tecnicamente

Provas locais, em Windows/Ubuntu, no formato aprovados/falhas/pulados. CIs na seção 7 do [REP-044](../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md).

- [x] [BATCH-161](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-161.md) · Favorável com ressalvas. Trava 53/0/1 e 47/0/7; instalador 13/0/0 nos dois; rollout 8/0/0 nos dois; 13 de 13 mutações acusadas. **Parcial:** não cobre o cliente aberto em subpasta. Sem sessão real. Homologação de Otávio pendente.
- [x] [BATCH-162](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-162.md) · Favorável com ressalvas. Skills: 600 iguais, 350 traduzidas, 0 divergentes. `check-public-paths --root` com saída 0 nos dois satélites, que não têm CI. **Parcial:** redação antiga de `project:update-all` na raiz. Homologação de Otávio pendente.
- [x] [BATCH-163](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-163.md) · Favorável com ressalvas. Extensão 451/0/3 e 442/0/8; 7 de 7 mutações acusadas. Sem janela real nem `docker` real. Homologação de Otávio pendente.
- [x] [BATCH-164](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-164.md) · Favorável com ressalvas. Hub 285/0/3 e 283/0/5; `npm audit` com 0; `pytest` 1385/0/1 (96,75%) e 1383/0/3 (96,62%). Ubuntu e Docker do Hub sem repetição pelo revisor. Clientes MCP não abertos. Homologação de Otávio pendente.

Resumo e roteiro manual: [REP-044](../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md).

## Onda 12 · 25/12/2026 · encerrada tecnicamente

- [x] [BATCH-157](../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-157.md) · Reprovada com ressalvas na rodada 1, favorável na 2. [Node CI 51818734844](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51818734844) e [MDD Python 51818734743](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51818734743) verdes em `5e824b7`. Homologação de Otávio pendente.
- [x] [BATCH-158](../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-158.md) · Favorável. [Node CI 51820313346](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51820313346) e [MDD Python 51820313336](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51820313336) verdes em `5226a43`; 14 kits com 50 skills. Homologação de Otávio pendente.
- [x] [BATCH-159](../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-159.md) · Favorável. 250 skills iguais e 0 divergentes em cada um dos dois satélites, que não têm CI. Sete pulados. Homologação de Otávio pendente.
- [x] [BATCH-160](../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-160.md) · Favorável. [Node CI 51823173221](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51823173221) verde em `cc67f72`: instalador 15/0/0 no Windows e 8/0/0 no Ubuntu. **Parcial:** regras `.claude/rules` não trocadas. Sem sessão real; em subpasta, a trava não vale no Gemini CLI nem no Antigravity. Homologação de Otávio pendente.

Resumo e roteiro manual: [REP-043](../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md).

## Onda 11 · 25/12/2026 · encerrada tecnicamente

- [x] [BATCH-153](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-153.md) · Favorável na rodada 2. [Node CI 51797846667](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51797846667) verde em `701b150`: trava 59/0/3 no Windows e 43/0/6 no Ubuntu; instaladores 56/0/0 e 94/0/0 por rodada. **Parcial:** o tempo piorou em algumas entradas de 95 KB. Sem sessão real. Homologação de Otávio pendente.
- [x] [BATCH-154](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-154.md) · Favorável na rodada 2; ajustes posteriores conferidos só pela coordenação. [Node CI 51783099174](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51783099174) e [MDD Python 51783099309](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51783099309) verdes em `3139df7`. Kits privados EN com 46 de 50 skills. Homologação de Otávio pendente.
- [x] [BATCH-155](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-155.md) · Favorável na rodada 2. [MDD Python 51799481093](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51799481093), 4 de 4 jobs, e [Node CI 51799481029](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51799481029) verdes em `48b3abb`; cobertura de 96,58% a 96,72%. **Parcial:** recibos e ponto de retomada do MDD Hub sob travas próprias; alguns cortes não dão sinal. Homologação de Otávio pendente.
- [x] [BATCH-156](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-156.md) · Favorável na rodada 2. [Node CI 51809604726](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51809604726), 11 de 11 jobs, e [MDD Python 51809604820](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51809604820), 4 de 4, verdes em `f54fa3b`. Verificador de caminhos sem exceções e com saída 0. Clientes MCP não abertos. Homologação de Otávio pendente.

Resumo e roteiro manual: [REP-042](../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md).

## Onda 10 · 24/12/2026 · encerrada tecnicamente

- [x] BATCH-149 a BATCH-152 · Pareceres favoráveis na rodada 2, com ressalvas nos lotes 149 e 152. [Node CI 51683662405](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51683662405) verde em `b90cb76` e [MDD Python 51682787419](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51682787419) verde em `7f59e8a`; duas execuções anteriores vermelhas, corrigidas. Sem janela real da 1.2.6 nem sessão real de Gemini CLI e Antigravity. Números e roteiro manual: [REP-041](../reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md). Instalação da 1.2.6, conferência do catálogo e homologação de Otávio pendentes.

## Onda 9 · 24/12/2026 · encerrada tecnicamente

- [x] BATCH-145 a BATCH-148 · Pareceres favoráveis, com ressalvas nos lotes 145 e 147 e na parte 2 do 148. [Node CI 51639025615](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51639025615), [MDD Python 51639025629](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51639025629), [Node CI 51641024957](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51641024957), [Node CI 51644125464](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51644125464) e [MDD Python 51644125475](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51644125475) verdes. Roteiro manual: [REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md). Homologação de Otávio pendente.

## Onda 8 · 23/12/2026 · encerrada tecnicamente

- [x] BATCH-141 a BATCH-144 · Pareceres favoráveis; o lote 142 foi reprovado na rodada 1 e o 143 teve três rodadas. [Node CI 51446290963](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51446290963), [Node CI 51443531996](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51443531996) e [MDD Python 51443532146](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51443532146) verdes. Sem sessão real de Codex, Antigravity e Gemini CLI. Números e roteiro manual: [REP-039](../reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md). Conferência do catálogo e homologação de Otávio pendentes.

## Onda 7 · 23/12/2026 · encerrada tecnicamente

- [x] [BATCH-138](../implementation/onda-7-blindagem-ci-vsix/batch-138.md) · Parecer favorável na rodada 2. Windows com Python 3.12.4: Ruff aprovado, 1.113 aprovados, 0 falhas, 96,45%, `verify_mdd` PASS. Homologação de Otávio pendente.
- [x] [BATCH-139](../implementation/onda-7-blindagem-ci-vsix/batch-139.md) · Favorável com ressalvas. Prova local em clone limpo: extensão 413/0/3 no Windows e 411/0/5 no Linux; Hub 216/0/2 no Linux. No Windows, o Hub alterna entre 218/0/0 e falhas por arquivo em uso (`EPERM`), defeito antigo. Homologação de Otávio pendente.
- [x] [BATCH-140](../implementation/onda-7-blindagem-ci-vsix/batch-140.md) · Favorável com ressalvas. 414 aprovados, 0 falhas, 2 pulados; pacote 1.2.5 auditado. Sem janela real. Instalação e homologação de Otávio pendentes.
- [x] BATCH-138 · [CI Python 51404880270](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51404880270) verde em Ubuntu e Windows, Python 3.11 e 3.12.
- [x] BATCH-139 · [CI Node/TS 51417382890](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51417382890) verde em Ubuntu e Windows, 6 de 6 jobs, em `c223fc6`. A [primeira execução](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51404880238) reprovou em dois dos seis jobs; correção na rodada 2 do lote, com parecer favorável com ressalvas.

Resumo e roteiro manual: [REP-037](../reports/REP-037-onda-7-blindagem-ci-vsix.md).

## Onda 6 · 23/12/2026 · encerrada tecnicamente

- [x] [BATCH-137](../implementation/onda-6-sanitizacao/batch-137.md) · Fase 0 e sanitização com parecer favorável: 218 arquivos, 0 restantes no escopo; preflight das REQs 133 a 135 com 0 erros. Restam 14 arquivos individuais justificados. Homologação de Otávio pendente.
- [x] BATCH-137 · Verificador favorável na rodada 2: 17/17 no Windows e no Linux/WSL; repositório aprovado, em prova local.
- [x] BATCH-137 · Windows com Python 3.12.4: Ruff aprovado, 1.048 aprovados, 0 falhas, 96,29%, `verify_mdd` PASS.
- [ ] BATCH-137 · CI: não disparada, porque os filtros do workflow não cobrem estes arquivos.

Resumo e roteiro manual: [REP-036](../reports/REP-036-onda-6-sanitizacao.md).

## Onda 5 · 23/12/2026 · encerrada tecnicamente

- [x] [BATCH-135](../implementation/melhorias-p0/batch-135.md) · Parecer favorável com ressalvas na rodada 2. Suíte da extensão com 414 aprovados, 0 falhas e 2 pulados, em prova local no Windows. Sem janela real. Homologação de Otávio pendente.
- [x] [BATCH-136](../implementation/melhorias-p0/batch-136.md) · Parecer favorável na rodada 2, sem impeditivos. Windows com Python 3.12: 1.048 aprovados, 0 falhas, 96,29%, em prova local. Homologação de Otávio pendente.
- [x] BATCH-136 · [CI 51345381904](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51345381904) verde em Ubuntu e Windows, Python 3.11 e 3.12, com Ruff e smoke. Não cobre o BATCH-135.

Resumo e roteiro manual: [REP-035](../reports/REP-035-onda-5-melhorias-p0.md).

## Onda 4 · 23/12/2026 · encerrada tecnicamente

- [x] [BATCH-132](../implementation/infra-agentes/batch-132.md) · Parecer favorável, inclusive na rodada 3. [CI 51312701100](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51312701100) verde em Ubuntu e Windows, Python 3.11 e 3.12, com Ruff e smoke. Homologação de Otávio pendente.
- [x] [BATCH-133](../implementation/coordenacao-mcp/batch-133.md) · Rodada 1 desfavorável; rodada 2 favorável com ressalvas. Windows 199 aprovados e Linux 197, 0 falhas, em prova local. Homologação de Otávio pendente.
- [x] [BATCH-134](../implementation/coordenacao-mcp/batch-134.md) · Parecer favorável, com E1 a E5 fechados. Ensaio 16/16; suíte do Hub com 215 aprovados no Windows e 213 no Linux, 0 falhas, em prova local. Nenhum cliente real usou o canal. Homologação de Otávio pendente.

Resumo e roteiro manual: [REP-034](../reports/REP-034-onda-4-ci-python-e-avisos-git.md).

## Onda de 22/12/2026

- [x] [BATCH-122](../implementation/onda-2212/batch-122.md) · Parecer favorável com ressalvas. Homologação de Otávio pendente.
- [x] [BATCH-123](../implementation/onda-2212/batch-123.md) · Parecer favorável. Homologação de Otávio pendente.
- [x] [BATCH-124](../implementation/onda-2212/batch-124.md) · Parecer favorável; 122-1 e 122-2 abertas. Homologação de Otávio pendente.

## Onda de 21/12/2026 · BATCH-117 abaixo e duas frentes adicionais

- [x] [BATCH-120](../implementation/infra-agentes/batch-120.md) · Parecer favorável com ressalvas. Teste focado 28/28. Sem janela real.
- [x] [BATCH-121](../implementation/infra-agentes/batch-121.md) · Parecer favorável com ressalvas. Revisão documental do sync. Homologação dos três lotes reservada a Otávio.

## Infraestrutura dos agentes · 14/12/2026

- [x] [BATCH-114](../implementation/infra-agentes/batch-114.md) · Parecer favorável ao recorte local, com ressalva de cobertura por raiz. Homologação humana pendente.
- [x] [BATCH-115](../implementation/infra-agentes/batch-115.md) · Verificador, kits e inventário conferidos. Distribuição pendente de lote próprio. Aguarda homologação.
- [x] [BATCH-116 R2](../implementation/infra-agentes/batch-116.md) · Parecer favorável aos instaladores nos ambientes testados. Aguarda homologação humana.
- [x] [BATCH-117](../implementation/infra-agentes/batch-117.md) · Parecer favorável ao recorte local, 13/13 focados. Docker em REQ-121.

## Onda manual de 13/12/2026

- [x] [BATCH-112](../implementation/kanban/batch-112.md) — corte isolado aceito. Exemplos idênticos na primeira leitura. O exemplo da CLI mudou na reconferência, diferença explicada na rodada 2. Executor relatou 15/15 e 114/114.
- [x] BATCH-112 — CLI real, paginação e hashes da rodada 2.
- [x] [BATCH-112](../implementation/kanban/batch-112.md) — parecer final favorável.
- [ ] BATCH-112 — homologação de Otávio.

- [x] BATCH-113 · revisão estática da rodada 1 em 13/12/2026. RECOMMEND-REVISION.
- [x] [BATCH-113](../implementation/devtools/batch-113.md) — RECOMMEND-APPROVAL na rodada 2.
- [ ] BATCH-113 — homologação de Otávio.

- [x] BATCH-111 · Kanban MDD. Evidências da primeira rodada revisadas em 13/12/2026. RECOMMEND-REVISION.
- [x] [BATCH-111](../implementation/kanban/batch-111.md) — parecer final favorável.
- [ ] BATCH-111 — homologação de Otávio.

Este documento concentra os checklists de aceitação e os registros de testes empíricos de validação dos lotes ativos (Regra dos 10: lotes pendentes de homologação permanecem aqui).

## BATCH-109 — REQ-107 (2026-12-13)

- [x] Tarefa única (`task-1797162065632-b4bc889561bc`), início manual pelo terminal, aceite de Otávio em `approve_task`, uma reserva e recibo `rec_1797162627544_83046821cfbf` correlacionado. Nenhum evento espontâneo.
- [x] API pública recusa `mobile_reply` e ACK `codex` mesmo com `nonce` válido. Instantâneo da fila idêntico e chave livre. Hook, ponte, `task_notice`, ACK `claude`, duplicata, expiração e recuperação comprovados em fila descartável (`publicSignals.test.cjs` 7/7). A tarefa ficou intacta.
- [x] `npm run build` ok. `npm test` 94/94 em três rodadas, sem intermitência. Fila do piloto preservada e `mcp-hub/README.md` atualizado ([BATCH-109](../implementation/batch-109.md)).
- [x] Parecer do Master em 13/12/2026. RECOMMEND-REVISION por colisão entre aviso e desafio. Recibo success confirmado via MCP.
- [x] Rodada 2: regressão de colisão com aviso permitido (recusa `Reserved nonce` sem alteração no instantâneo), entrega posterior pelo hook uma única vez com ponte `acked`/`duplicate`, concorrência no processo (6 rodadas) e entre processos (4 emissores), controle positivo com chave independente e registro anterior preservado (`noticeChallengeCollision.test.cjs` 5/5; sem a correção, 4/5 falham).
- [x] Rodada 2: `npm run build` ok e `npm test` 99/99 em três rodadas, sem intermitência. Fila real com hashes idênticos; tarefa `completed` e recibo preservados via `query_tasks`.
- [x] Parecer final do Master em 13/12/2026 — RECOMMEND-APPROVAL. Recibo da rodada 1 reconferido por MCP. Ressalvas operacionais e pedido de notificação fora de escopo registrados no lote.
- [x] Otávio autorizou avançar em 13/12/2026 após o parecer favorável. O Master registrou “Vamos avançar” como homologação do BATCH-109 e autorização para acionar o Opus no lote seguinte.

## BATCH-105 — REQ-103 (2026-12-10)

- [x] Skill #49 PT-BR/EN, contrato persistente e gatilhos leves nas personas.
- [x] Governança temática, catálogo derivado em memory/index.md, retenção recursiva normativa e raw/ versus validation/ nos guias e skills PT-BR/EN.
- [x] Doctor idempotente, preservação MCP/PATH e estado honesto; testes comportamentais de cache, reparo, degradação e preservação.
- [x] Triagem LRN-001..003; FB-013/014 em QUARANTINE, regras privadas preservadas e cinco lacunas nos cinco kits do Site.
- [x] Segunda rodada Optimizer: 49 skills, OVER: 0, NEAR: 0; dez extrações com receitas PT-BR/EN preservadas.
- [x] EVAL-024/025 com contraprova anterior: 25/25 EVAL-PASS. Docs públicas PASS, 288 links.
- [x] Suíte final 218/218, cobertura 95,91% (doctor 100%), 60 índices, retenção healthy: true e 230 arquivos selecionados conferidos no rollout. Links: zero órfãos pela procedência dos snapshots; limitação do gate físico legado registrada no lote.
- [ ] Core REQ-341 integrado e arquivador recursivo dual exercitado; ambos os satélites seguem needs_setup exclusivamente por archive_memory_v2.
- [ ] Revisão do Macro-Arquiteto e homologação humana.

Evidências e limites: [BATCH-105](../implementation/batch-105.md) e [REP-022](../reports/REP-022-batch105-satellite-infra-and-optimizer.md). Sem commit, push, deploy ou worktree criada.

## BATCH-081 / REQ-079 — entrega integrada em 2026-11-05

- [x] Implementação e verificações locais registradas em [lote](../implementation/batch-081.md).
- [x] Evidências e limites explicitados; sem git commit/push.
- [ ] Revisão e homologação humana.

## BATCH-080 — REQ-078 (2026-11-05)

### Rodada 1 — tradução e drift

- [x] 42 skills restantes traduzidas, três anteriores preservadas e nova skill multilíngue criada; 46 versões EN, 312 arquivos publicados.
- [x] Registro source_sha256/translated_at/translator, warning não bloqueante no Node/Python e reconhecimento explícito após revisão.
- [x] Nova skill nos cinco kits; contadores ajustados para 46; 44 alvos PASS, zero divergências, 85 skills locais preservadas.
- [x] Metadados e código preservados; traduções novas validadas antes da publicação; correções editoriais da amostra independente aplicadas.
- [x] Python 138/138 (131 anteriores + sete casos de drift) e extensão 133/133; sintaxe CJS e diff check PASS.
- [x] Forward-test independente em fixture: baseline PASS → mutação → warning sem sobrescrita → reconhecimento explícito → PASS.
- [x] [REV-080](../human-reviews/rev-080.md): RECOMMEND-APPROVAL, com amostragem editorial explícita e correções aplicadas.
- [ ] Homologação humana. Revisão editorial humana integral não atribuída.

Evidências e limites: [BATCH-080](../implementation/batch-080.md), [JUnit](../../completions/BATCH-080-pytest.xml), [skills](../../completions/BATCH-080-skills-audit.json), [traduções](../../completions/BATCH-080-translation-audit.json).

## BATCH-079 — REQ-077 (2026-11-05)

### Rodada 1 — governança

- [x] Pipeline padrão project:deploy, exceção mista update-all e regra restritiva de worktrees.
- [x] DEC-136 e lições REP-002 incorporadas; 45 skills/44 alvos PASS, zero divergências.
- [x] Python 131/131 e extensão 133/133; evidências em [batch-079.md](../implementation/batch-079.md).
- [x] Revisão independente acionada.

### Rodada 2 — limpeza

- [x] 17 alvos inventariados sem atravessar junctions.
- [x] Rodada 3: humano determinou preservar trabalho único; duas árvores comprovadamente integradas removidas sem força, 15 preservadas, ignorados arquivados/verificados, junctions desvinculadas e prune Core executado. [Evidência](../../completions/BATCH-079-cleanup-result.json).
- [ ] Homologação humana.

## BATCH-078 — REQ-076 (2026-10-15)

- [x] Inventário de 17 worktrees secundárias, commits exclusivos, diffs, stage, não rastreados e junctions; uma remoção sem força, 16 preservadas com motivos.
- [x] 91 branches locais integradas removidas por branch -d; quatro recusadas preservadas; worktree prune nas duas raízes.
- [x] Core: dez requisições, dez lotes, dez seções de validação e dez decisões; originais integrais e sínteses rastreáveis.
- [x] Site: dez lotes, pendências 73.201 → 17.576 bytes, sete blocos recentes e 42 roteiros ativos vinculados, sem atribuir homologação.
- [x] Matriz: dez requisições e dez lotes incluindo BATCH-078; arquivos arquivados com originais e sínteses.
- [x] 36 arquivos numerados arquivados conferidos por SHA-256; zero novos links relativos internos quebrados contra HEAD.
- [x] 306 CSS e manifesto do Site restaurados do HEAD autorizado, com preimages em ZIP; seis arquivos de dados alheios preservados.
- [x] Pull --ff-only nos cinco repositórios com remote; home sem remote/tracking registrado, sem inventar configuração.
- [x] Skills PASS: 45 canônicas, 44 alvos, zero divergências, 60 locais preservadas.
- [x] Python 131/131 PASS (um aviso Starlette/AnyIO); extensão 133/133 PASS.
- [x] Índices regenerados com mdd index; diff --check nas três raízes; sem deploy.
- [x] Parecer independente [REV-078](../human-reviews/rev-078.md): RECOMMEND-APPROVAL, sem finding bloqueante.
- [ ] Homologação humana identificada.

Evidências, comandos, métricas e exceções: [BATCH-078](../implementation/batch-078.md), [validação](../../completions/BATCH-078-validation.json), [JUnit](../../completions/BATCH-078-pytest.xml), [skills](../../completions/BATCH-078-skills-audit.json).

> Nota de 24/12/2026 (REQ-143): `completions/BATCH-078-validation.json` saiu do versionamento público por confirmação de Otávio (DEC-008). O link acima não abre no GitHub: o arquivo permanece só na cópia local. SHA-256 do conteúdo guardado no Git (fim de linha LF): `b6ad709a1dd0afe259d21d582f73d3c9c75b0918fcadb703532fd9a2fd814991`. O que provava: contagens finais de três repositórios, 36 originais arquivados conferidos por SHA-256 e zero links novos quebrados.

## BATCH-077 — REQ-075 (2026-10-14)

- [x] Quatro skills MDD renomeadas, com caminhos/gatilhos/referências atualizados; catálogo canônico mantém 45.
- [x] Cinco superfícies nos seis repositórios sem pastas legadas; migrador preserva auxiliares e recusa links/coexistência.
- [x] Guias raiz, CODEX, agentes Claude e templates bilíngues atualizados; tradução inglesa de gardening preservada.
- [x] Proporcionalidade A/B/C e --skip-css nas três skills e STARTER-PROMPTS; comandos confrontados com código Core.
- [x] Propagação em 44 alvos e auditoria de 1.350 cópias; zero divergências, 21 traduções e 60 skills locais preservadas.
- [x] Python 131/131 PASS, sem skips, cobertura 97,17%; extensão 133/133 PASS, compilação limpa.
- [x] VSIX1.1.4 com prompts atualizados, pacote/hash conferidos.
- [x] Fila humana em03-memory-engineering-chief.md atualizada com instruções específicas, sem assinatura simulada.
- [x] Parecer independente [REV-077](../human-reviews/rev-077.md): RECOMMEND-APPROVAL; P1/P2 corrigidos e verificados.
- [x] Commits específicos e cinco pushes confirmados; home commit local sem remote. Whitespace herdado dos imports home comprovado sem alegar check tradicional limpo: [prova](../../completions/BATCH-077-home-whitespace.json).
- [ ] Homologação humana diferida; seguir fila do Engenheiro Chefe.

Evidências: [lote](../implementation/batch-077.md), [JUnit](../../completions/BATCH-077-pytest.xml), [resumo](../../completions/BATCH-077-test-summary.json), [auditoria](../../completions/BATCH-077-skills-audit.json), [contratos](../../completions/BATCH-077-governance-audit.json). Benchmark da flag: Core [BATCH-278](../../../conn2flow/memory/implementation/BATCH-278.md) mediu36s contra40s/cachequente; evidência anterior conferida, não repetida neste lote de CategoriaB. Sem deploy, banco ou buildTailwind. Limites Windows/CI e avisos de depreciação registrados no lote.

## BATCH-076 — REQ-074 (reposição do registro operacional)

- [x] MCP stdio/SSE/daemon, UI Bridge MDD e migração home implementados.
- [x] Python125/125PASS, cobertura97,01%; extensão131/131PASS.
- [x] Revisão independente REV-076 RECOMMEND-APPROVAL, com finding P2 corrigido.
- [x] Home SPEC e67arquivos preservados byte a byte na working tree; commit f5a7ea4.
- [ ] Homologação visual de Otávio Serra, adiada explicitamente para o fim.

Evidências preservadas em [batch-076.md](../implementation/archive/batch-076.md), [REV-076](../human-reviews/rev-076.md), [resumo](../../completions/BATCH-076-test-summary.json). VSIX1.1.3 permanece como evidência histórica; avaliação consolidada pode usar o1.1.4 da REQ-075.

> Nota de 24/12/2026 (REQ-143): `completions/BATCH-076-test-summary.json` saiu do versionamento público por confirmação de Otávio (DEC-008). O link acima não abre no GitHub: o arquivo permanece só na cópia local. SHA-256 do conteúdo guardado no Git (fim de linha LF): `b454db986e5b618cbfec00363148b1672b4a3a754efcf1ec27579d5e358a4c32`. O que provava: 125 testes Python e 131 da extensão aprovados, sem falhas, com 97,01% de cobertura; compilação e conteúdo do VSIX 1.1.3 conferidos.

## Validações Arquivadas

- [validation-110.md](archive/validation-110.md) (BATCH-110, homologado por Otávio em 13/12/2026; arquivado na REQ-150)
- [validation-108.md](archive/validation-108.md) (BATCH-108, homologado por Otávio em 13/12/2026; arquivado na REQ-150)
- [validation-107.md](archive/validation-107.md) (BATCH-107, homologado por Otávio em 13/12/2026; arquivado na REQ-150)
- [validation-104.md](archive/validation-104.md) (BATCH-104, homologação humana aprovada em 2026-12-01; arquivado na REQ-150)
- [validation-103.md](archive/validation-103.md) (BATCH-103, homologação humana aprovada em 2026-12-01; arquivado na REQ-150)
- [validation-102.md](archive/validation-102.md) (BATCH-102, homologação humana aprovada em 2026-12-01; arquivado na REQ-150)

- [validation-098.md](archive/validation-098.md) (BATCH-098, arquivado na REQ-101)

- [validation-097.md](archive/validation-097.md) (BATCH-097, homologado em 2026-11-24)

- [validation-096.md](archive/validation-096.md) (BATCH-096, homologado em 2026-11-24)

- [validation-099.md](archive/validation-099.md) (BATCH-099; poda da REQ-098)
- [validation-095.md](archive/validation-095.md) (BATCH-095; poda da REQ-097)
- [validation-094.md](archive/validation-094.md) (BATCH-094)

- [validation-093.md](archive/validation-093.md) (BATCH-093)

- [validation-090-092.md](archive/validation-090-092.md) (BATCH-090 a BATCH-092; poda da REQ-094)
- [validation-001-003.md](archive/validation-001-003.md) (BATCH-001 a BATCH-003)
- [validation-006-007-014.md](archive/validation-006-007-014.md) (BATCH-006, BATCH-007 e BATCH-014)
- [validation-015.md](archive/validation-015.md) (BATCH-015)
- [validation-004-050.md](archive/validation-004-050.md) (BATCH-004 a BATCH-050)
- [validation-051-057.md](archive/validation-051-057.md) (BATCH-051 a BATCH-057)
- [validation-069-088.md](archive/validation-069-088.md) (BATCH-069 a BATCH-075 e BATCH-082 a BATCH-088; poda da REQ-090)
- [validation-089.md](archive/validation-089.md) (BATCH-089; poda da REQ-091)
- [Histórico compactado 5f08f316abcf](<archive/compacted/VALIDATION-CHECKLIST-5f08f316abcf.md>)
- [Histórico compactado c2ec2bf167a3](<archive/compacted/VALIDATION-CHECKLIST-c2ec2bf167a3.md>)
- [Original integral antes da poda da REQ-090](<archive/original/VALIDATION-CHECKLIST-b3b8b81070b3.md>)
- [Original integral antes da poda da REQ-091](<archive/original/VALIDATION-CHECKLIST-4ebc09f79d5b.md>)

[Archived history](<archive/compacted/VALIDATION-CHECKLIST-ac952d691577.md>)
