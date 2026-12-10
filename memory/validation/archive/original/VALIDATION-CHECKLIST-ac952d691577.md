# Validation Checklist

Este documento concentra os checklists de aceitação e os registros de testes empíricos de validação dos lotes ativos (Regra dos 10: lotes pendentes de homologação permanecem aqui).

## BATCH-105 — REQ-103 (2026-12-10)

- [x] Skill #49 PT-BR/EN, contrato persistente e gatilhos leves nas personas.
- [x] Governança temática, catálogo derivado em memory/index.md, retenção recursiva normativa e raw/ versus validation/ nos guias e skills PT-BR/EN.
- [x] Doctor idempotente, preservação MCP/PATH e estado honesto; testes comportamentais de cache, reparo, degradação e preservação.
- [x] Triagem LRN-001..003; FB-013/014 em QUARANTINE, regras privadas preservadas e cinco lacunas nos cinco kits do Site.
- [x] Segunda rodada Optimizer: 49 skills, OVER: 0, NEAR: 0; dez extrações com receitas PT-BR/EN preservadas.
- [x] EVAL-024/025 com contraprova anterior: 25/25 EVAL-PASS. Docs públicas PASS, 288 links.
- [ ] Suíte completa final, cobertura >=95%, índices, retenção e auditoria final do rollout.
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

Lote `HOMOLOGATED` em 2026-12-01. [BATCH-103](../implementation/batch-103.md) · [REP-020](../reports/REP-020-batch103-resource-system.md).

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

## BATCH-101 — REQ-099 (2026-11-27)

- [x] Três skills atualizadas em PT-BR e EN com o checklist de ativação de idiomas.
- [x] SHA-256 e sync PASS, zero drift, índice PASS e `OVER: 0`.
- [x] EVAL-019 e EVAL-PASS 19/19. Pytest com 223 PASS e 96,22% de cobertura.
- [x] Regra dos 10 Ativos, zero links órfãos e `mdd status` com `healthy: true`.
- [x] Rollout confirmado em `origin/main` nos sete satélites com `origin`, com zero worktrees temporárias remanescentes.
- [x] Revisão pelo Macro-Arquiteto e homologação humana aprovada em 2026-11-27.

Lote `HOMOLOGATED` em 2026-11-27. [BATCH-101](../implementation/batch-101.md).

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
