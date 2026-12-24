# Validation Checklist

## Onda 9 · 24/12/2026 · encerrada tecnicamente

- [x] BATCH-145 a BATCH-148 · Pareceres favoráveis, com ressalvas nos lotes 145 e 147 e na parte 2 do 148. [Node CI 51639025615](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51639025615), [MDD Python 51639025629](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51639025629), [Node CI 51641024957](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51641024957), [Node CI 51644125464](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51644125464) e [MDD Python 51644125475](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51644125475) verdes. Roteiro manual: [REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md). Homologação de Otávio pendente.

## Onda 8 · 23/12/2026 · encerrada tecnicamente

- [x] [BATCH-141](../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-141.md) · Favorável na rodada 2. Cinco rodadas completas seguidas em cada sistema: 260/0/0 no Windows e 258/0/2 no Linux. [Node CI 51446290963](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51446290963) verde, 6 de 6 jobs. Homologação de Otávio pendente.
- [x] [BATCH-142](../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-142.md) · Rodada 1 reprovada, rodada 2 favorável. [Node CI 51443531996](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51443531996) verde: 27/0/1 no Windows e 21/0/0 no Ubuntu. Sem sessão real de Codex, Antigravity e Gemini CLI. Homologação de Otávio pendente.
- [x] [BATCH-143](../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-143.md) · Favorável na rodada 3. [Node CI 51443531996](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51443531996) verde: 32/0/0 nos dois sistemas. Nada retirado do Git. Decisão e homologação de Otávio pendentes.
- [x] [BATCH-144](../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-144.md) · Favorável na rodada 2. [Node CI 51443531996](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51443531996) verde, 6 de 6 jobs, e [MDD Python 51443532146](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51443532146) verde, 4 de 4. Conferência do catálogo e homologação de Otávio pendentes.

Resumo e roteiro manual: [REP-039](../reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md).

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

## BATCH-110 — REQ-108 (2026-12-13)

- [x] Acionamento assistido do Opus 5.5 pelo Claude Code, sinal nativo confirmado em 23,349 s e recibo success rec_1797163727566_32812c64404a conferido no Hub.
- [x] Relatório sobre ARCH-020 e parecer favorável no [BATCH-110](../implementation/batch-110.md). Entrega espontânea na extensão não demonstrada.
- [x] Homologação de Otávio em 13/12/2026.

## BATCH-109 — REQ-107 (2026-12-13)

- [x] Tarefa única (`task-1797162065632-b4bc889561bc`), início manual pelo terminal, aceite de Otávio em `approve_task`, uma reserva e recibo `rec_1797162627544_83046821cfbf` correlacionado. Nenhum evento espontâneo.
- [x] API pública recusa `mobile_reply` e ACK `codex` mesmo com `nonce` válido. Instantâneo da fila idêntico e chave livre. Hook, ponte, `task_notice`, ACK `claude`, duplicata, expiração e recuperação comprovados em fila descartável (`publicSignals.test.cjs` 7/7). A tarefa ficou intacta.
- [x] `npm run build` ok. `npm test` 94/94 em três rodadas, sem intermitência. Fila do piloto preservada e `mcp-hub/README.md` atualizado ([BATCH-109](../implementation/batch-109.md)).
- [x] Parecer do Master em 13/12/2026. RECOMMEND-REVISION por colisão entre aviso e desafio. Recibo success confirmado via MCP.
- [x] Rodada 2: regressão de colisão com aviso permitido (recusa `Reserved nonce` sem alteração no instantâneo), entrega posterior pelo hook uma única vez com ponte `acked`/`duplicate`, concorrência no processo (6 rodadas) e entre processos (4 emissores), controle positivo com chave independente e registro anterior preservado (`noticeChallengeCollision.test.cjs` 5/5; sem a correção, 4/5 falham).
- [x] Rodada 2: `npm run build` ok e `npm test` 99/99 em três rodadas, sem intermitência. Fila real com hashes idênticos; tarefa `completed` e recibo preservados via `query_tasks`.
- [x] Parecer final do Master em 13/12/2026 — RECOMMEND-APPROVAL. Recibo da rodada 1 reconferido por MCP. Ressalvas operacionais e pedido de notificação fora de escopo registrados no lote.
- [x] Otávio autorizou avançar em 13/12/2026 após o parecer favorável. O Master registrou “Vamos avançar” como homologação do BATCH-109 e autorização para acionar o Opus no lote seguinte.

## BATCH-108 — REQ-106 (2026-12-13)

- [x] Confirmada fila isolada e chave nova sem tarefa anterior.
- [x] Despacho único pelo Codex e consulta de controle pelo Claude Code. Fable 5.2 devolveu corretamente o desafio na [sessão CLI isolada](../implementation/batch-108.md).
- [x] Entrega espontânea à sessão ociosa sem prompt, no terminal com canal de desenvolvimento: evento enviado em 4,0 s e confirmado em 9,6 s (108C-C6). Painel do VS Code não testado.
- [x] Sessão interativa com Remote Control ativo e ambas as opções de push ligadas. Consulta MCP assistida e solicitação de push após 95 segundos de repouso em 13/12/2026.
- [x] Otávio confirmou o aviso do BATCH-108 na barra de notificações do Android. O Master viu a entrada `Ok` às 06h51 na sessão do Claude Code ao consultar o terminal.
- [x] A sessão recebeu `Ok 108` às 06h52min18s e o Claude respondeu `CONFIRMADO 108` às 06h52min19s. Retorno ao Master conferido por consulta ao terminal.
- [x] Controle local sem interação humana entre a leitura MCP pelo Fable e o início de um processo efêmero do Codex. A resposta confirmou o ID sem conceder autorização.
- [x] 108B em reprodução controlada. Build e 33 testes passaram. Claude emitiu pelo MCP, receptor detectou em 143 ms e Codex separado confirmou em 4.294 ms. Duplicata recusada e tarefa intacta.
- [x] Retorno automático a partir de resposta móvel real (108C-C6): `OK <código>` pelo Android, hook, sinal, monitor e turno na conversa de teste do Codex, confirmado em 12,4 s. O aviso móvel dessa rodada foi suprimido por terminal ativo. O pareamento do ChatGPT foi adiado por decisão de Otávio.
- [x] Revisão do Master em 13/12. TypeScript e 87/87 testes passaram. Sinais confirmados e tarefa preservada. Emissão de task_notice pelo terminal do operacional, sem validação nativa no Codex ou nos painéis do VS Code.
- [x] 108C: suíte do Hub com 87 aprovações e 0 falhas; integrações reais da ponte e do monitor contra o Codex em fila temporária; tarefa do lote com hash inalterado.
- [x] Otávio homologou a REQ-106 / BATCH-108 em 13/12/2026 e acompanhará falhas no uso cotidiano. A entrega espontânea foi demonstrada no terminal. A emissão nativa pelo Master e a entrega no painel da extensão continuam sem comprovação.

## BATCH-107 — REQ-105 (2026-12-12)

- [x] Perfis `mdd-*` nos kits Claude e Copilot (pt-br e en), nos instaladores e na sincronização reversa. 28 instalações em pasta descartável (PowerShell 5.1 e Git Bash): 3 perfis, nenhum `sdd-*`, instalação antiga migrada por renomeação com personalização mantida, hash de `memory/` igual antes e depois.
- [x] Diagnóstico do Hub: versões dos clientes e nove ferramentas registradas, sem segredos. O Codex enxerga o Hub; o Claude Code não carregou o servidor na sessão.
- [x] Fila isolada por `C2F_HUB_QUEUE_DIR`; fila histórica (`tasks/`, `completions/`, REQ-048 e REQ-051) com hash e `git status` inalterados.
- [x] Despacho real somente de leitura pelo Codex via Hub; referência devolvida: `memory/SPEC.md`, seção "Base metodológica do Conn2Flow", linhas 9 e 11.
- [x] Aceite humano explícito no chat e delegação a um único implementador; modelo observado Opus 5.5; esforço `medium` solicitado e não observável.
- [x] Recibo correlacionado (projeto, REQ, lote, tentativa, tarefa) gravado no Hub e consultável por `query_tasks`. Suíte do Hub 18/18 com concorrência, repetição, falha, retomada, colisão entre projetos e ausência de autorização; teste de mutação derruba 5 testes.
- [x] Vias distinguidas. Recebimento manual e chamadas de `approve_task`, `claim_task` e `report_completion` pelo terminal. A notificação espontânea permanece sem comprovação e exige teste separado autorizado.
- [x] Codex consultou a tentativa 1 com logs e conferiu o recibo `rec_1797118714302_d240526fba7c` e a referência em SPEC.md. Parecer parcial do Master registrado no lote. Reexecução dos testes do Hub com 18/18.
- [x] Em 13/12/2026, o painel MCP do Claude Code mostrou nove ferramentas do Hub e a CLI confirmou `Connected` na matriz.
- [x] Em 13/12/2026, o Claude Code consultou o mesmo recibo via `query_tasks` nativo em conversa nova com a matriz como raiz. O Master reconferiu os seis identificadores e a SPEC no Codex.
- [x] Parecer final registrado com ressalva. Opus 5.5 observado e esforço `medium` solicitado. Esforço efetivo não comprovado.
- [x] Homologado por Otávio em 13/12/2026 com a ressalva documentada.

Evidências e limites: [BATCH-107](../implementation/batch-107.md). Sem commit, push, deploy ou alteração de satélites.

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

## BATCH-104 — REQ-102 (2026-12-01)

- [x] Transporte da REQ-314 aplicado às skills PT-BR e EN e regras espelhadas. Docker explícito, ativo e opcional. Limites do fallback e da API conferidos no código do Core.
- [x] Proatividade para REQ e Backlog e Gate Final de caixinha enxuta aplicados ao Arquiteto em PT-BR e EN.
- [x] Nove pares SHA-256, sync PASS em 19 alvos, zero divergências e drift.
- [x] Índice PASS, 48 skills, `OVER: 0` e zero mojibake.
- [x] EVAL-022/023 red-green de 21/23 para 23/23 EVAL-PASS.
- [x] Pytest 200/200 com 95,60% de cobertura.
- [x] Docs públicas PASS com 286 links verificados e zero quebrados.
- [x] Regra dos 10 Ativos, zero links órfãos, 60 índices e `healthy: true`.
- [x] Rollout seletivo em quatro satélites, 130 cópias verificadas e zero worktrees criadas. Worktree preexistente do Core preservada.
- [x] BATCH-104, BATCH-INDEX e REP-021 atualizados para revisão supervisionada.
- [x] Revisão pelo Macro-Arquiteto e homologação humana aprovada em 2026-12-01.

Lote `HOMOLOGATED` em 2026-12-01. [BATCH-104](../implementation/batch-104.md) · [REP-021](../reports/REP-021-batch104-core-transport-and-architect.md).

## BATCH-103 — REQ-101 (2026-12-01)

- [x] FEAT-015 aplicada às sete skills PT-BR e EN. Receita das cinco tabelas, diretriz 1..N, exceção controlada e quatro armadilhas verificadas.
- [x] Adendo 1. Três skills canônicas e 21 cópias EN saneadas. Kits PT-BR sincronizados e varredura final com zero ocorrências em templates e docs.
- [x] Gate de encoding ativo. Falha reproduzida antes da mudança e oito casos automatizados passaram, com registro do caminho, linha e coluna e preservação do índice em caso de erro.
- [x] Nove pares SHA-256, sync PASS em 19 alvos, catálogo PASS com 48 skills e `OVER: 0`.
- [x] EVAL-021 red-green. Estado anterior 20/21, estado atual 21/21 EVAL-PASS. Docs públicas sem links quebrados.
- [x] Suíte Python com 231 PASS e 96,22% de cobertura.
- [x] Regra dos 10 Ativos, 60 índices regenerados, zero links órfãos e `healthy: true`.
- [x] Rollout local nos cinco satélites elegíveis, 180 cópias verificadas e zero worktrees adicionais.
- [x] Revisão do Macro-Arquiteto e homologação humana aprovada em 2026-12-01.

Lote `HOMOLOGATED` em 2026-12-01. [BATCH-103](../implementation/batch-103.md) · [REP-020](../reports/archive/original/REP-020-batch103-resource-system.md).

## BATCH-102 — REQ-100 (2026-12-01)

- [x] FB-009 triado como ACCEPT e índice da inbox atualizado.
- [x] Configuração MCP 1.14.0 validada por handshake e listagem de 33 ferramentas.
- [x] Subskill PT-BR/EN, SHA-256, 19 alvos sem divergência, 48 skills e OVER: 0.
- [x] EVAL-020 e EVAL-PASS 20/20. Documentação pública sem links quebrados.
- [x] DEC-136, FEAT-015 e probe da tríade conferidos.
- [x] Rollout local em cinco checkouts elegíveis, com exclusões registradas no lote e zero worktrees temporárias.
- [x] Pytest 223/223 com 96,22% de cobertura. MCP Hub 8/8 e probe de arquivo 1/1.
- [x] Arquivamento, 60 índices regenerados, zero links órfãos e `healthy: true`.
- [x] Revisão pelo Macro-Arquiteto e homologação humana aprovada em 2026-12-01.

Lote `HOMOLOGATED` em 2026-12-01. [BATCH-102](../implementation/batch-102.md) · [REP-019](../reports/archive/REP-019-batch102-chrome-devtools-and-dec136.md).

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
