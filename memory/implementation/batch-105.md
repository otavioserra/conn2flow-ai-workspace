---
id: "BATCH-105"
title: "Infraestrutura persistente de satélites e segunda rodada do Optimizer"
status: "HOMOLOGATED"
date: "2026-12-10"
author: "executor"
target_repo: "conn2flow-ai-workspace"
summary_short: "REQ-103: provisionamento verificável, governança temática, curadoria e otimização bilíngue."
summary_medium: "Categoria B; execução na main, dupla e supervisionado.\nChecks locais e rollout seletivo sem commit, push ou deploy."
---

# BATCH-105 — REQ-103

Raiz: C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace. Branch: main.
Topologia: dupla. Autonomia: supervisionado. Aprovação de execução: instrução humana de 2026-12-10.

## Live Todo

- [x] Ler CURRENT, REQ-103 e governança; conferir main e árvore inicial.
- [x] Skill #49 PT-BR/EN e provisionador persistente idempotente.
- [x] Governança temática recursiva, catálogo e raw/ versus validation/.
- [x] Curadoria LRN-001..003 e cinco lacunas da skill privada.
- [x] Segunda rodada Optimizer e paridade bilíngue.
- [x] EVAL-024/025, pytest, cobertura e gates locais.
- [x] Rollout local seletivo, retenção, índices e REP-022.
- [x] Adendo de fechamento: bloco `# ⚡ Gatilho Obrigatório` em `c2f-infra-health-check` (PT-BR + EN), resync, `ai:sync` 49/49 e doctor contra Core com REQ-341.
- [ ] Revisão do Macro-Arquiteto e homologação humana.

## Rodada 1 — contexto e preservação

Árvore inicial: CURRENT.md e inbox/index.md modificados; REQ-103 e FB-010..012 não rastreados. Preservar trabalho preexistente. BATCH-105 ausente na abertura. Nenhuma worktree criada. Categoria B: sem deploy.

## Evidências e pendências

Critérios integrais em [REQ-103](../human-requests/req-103.md). Homologação humana não atribuída.

## Rodada 1 — entrega e evidências

| Gate | Resultado verificável |
| --- | --- |
| Skill #49 e doctor | PT-BR/EN, cache de leitura única, estado versão 1, diagnóstico limitado, reparo idempotente de PATH/MCP/diretórios, locks e escrita atômica. `quick_validate.py`: PASS. Configuração MCP não é apresentada como handshake. |
| Governança | Política, cinco skills pertinentes, AGENTS/GEMINI e templates bilíngues atualizados. `mdd index` gera catálogo recursivo na raiz. Raw contém somente observações e sínteses compartilháveis; validation recebe Markdown leve. |
| Curadoria e domínio privado | LRN-001 local; LRN-002/003 parcialmente locais e candidatos universais FB-013/014, ambos QUARANTINE. Cinco lacunas aplicadas na skill privada e nos cinco kits do Site. Universal: filtro gestor.roteador.paginas e ai_modes. Ver [REP-022](../reports/REP-022-batch105-satellite-infra-and-optimizer.md). |
| Optimizer | Pipeline 286 → 216; mdd-workflow 182 → 134; Executor 168 → 147; gateways 248 → 196 linhas. Redução total de 191 linhas nas entradas, dez receitas preservadas em subskills PT-BR/EN. 49 skills, OVER: 0, NEAR: 0, zero mojibake no gate do catálogo. |
| Traduções | Dez pares SHA-256 revisados; auditoria PASS em 19 alvos, zero drift e divergência entre cópias EN. [Auditoria](../../completions/BATCH-105-skills-audit.json). |
| Evals | 25/25 EVAL-PASS. EVAL-024/025 possuem contraprova com corpus anterior; são verificações determinísticas textuais, complementadas por testes comportamentais do doctor. [Resultado](../../completions/BATCH-105-evals.json). |
| Pytest final | 218 PASS, zero falhas/erros/skips; 95,91% de cobertura geral e 100% no doctor. [JUnit](../../completions/BATCH-105-pytest.xml) e [cobertura](../../completions/BATCH-105-coverage.json). |
| Docs públicas | PASS em 23 arquivos, 288 links, catálogo atualizado para 49. [Resultado](../../completions/BATCH-105-public-docs.json). |
| Retenção | `mdd compact --approved-only`: REQ-096, BATCH-100 e REP-020 arquivados; checklist reduzido sem retirar lotes pendentes. Quatro originais conferidos por SHA-256. Raízes 10/10/10, healthy: true. [Recibo](../../completions/BATCH-105-retention.json). |
| Links e índices | 60 índices regenerados; 1.822 referências auditadas, zero órfãos considerando a procedência dos originais, 59 links de snapshots resolvidos pelo contexto de origem. Duas narrativas arquivadas reparadas sem editar snapshots. O gate físico do Core anterior à REQ-341 não entende essa procedência e permanece uma limitação explícita. [Auditoria](../../completions/BATCH-105-memory-links.json). |
| Rollout | `rollout-satellites.cjs --local` aplicou Core, pulou Site sujo pela própria skill privada e Home/Mkt sem origin. Sync oficial seletivo complementou Site e conferiu a revisão final nos dois: 115 arquivos por satélite, todos iguais à matriz; 245/251 arquivos fora da seleção preservados. Zero worktrees criadas. [Verificação](../../completions/BATCH-105-rollout-verification.json). |
| Higiene | raw/active só continha index.md; nenhum temporário alheio removido. Memória de execução: 37 linhas e menos de 50 KB, saudável, sem poda. [Rastro de conclusões](../raw/archive/compacted/batch-105-conclusions.md). `git diff --check`: PASS. |

[Gates consolidados](../../completions/BATCH-105-final-gates.json). Primeira suíte: 213 PASS / duas fixtures de contagem desatualizadas, corrigidas; rodada focada 73/73. Rodada intermediária 217/217; final 218/218 após teste de links em narrativas arquivadas. Sem deploy.

## Limites e dependência coordenada

Core main inspecionada: e5a736bd6d9958559e0c1eb8251462ca28946f2f. Site: 9951d24df053dc62ea461bb903a042022a6e2c1a. O Core não contém a REQ-341; por isso ambos os estados persistentes registram `needs_setup`, apenas `archive_memory_v2: false`. Não houve alteração do código PHP do Core nem alegação de suporte recursivo real. Reexecutar doctor com `--refresh` após a integração coordenada.

Os catálogos completos dos satélites ainda apresentam 41/70 divergências fora da seleção; elas foram preservadas e o relatório separa o PASS dos arquivos selecionados do FAIL da auditoria integral. Sem teste de UI, deploy, handshake MCP ou envio GitHub-only nesta rodada Categoria B. Os cinco cenários privados são procedimentos documentados, não execuções de produção.

## Adendo de fechamento — Gatilho Obrigatório e doctor contra o Core com REQ-341

- `c2f-infra-health-check` ganhou o bloco `# ⚡ Gatilho Obrigatório` (PT-BR) e `# ⚡ MANDATORY TRIGGER` (EN) no formato TRIGGER / APLICA-SE A / CONSEQUÊNCIA exigido pelo contrato do Core. A skill tem 54 linhas (limite 200), `OVER: 0`. Hash SHA-256 EN reemitido em `translated.json` (translator `executor-req103`); os 7 kits EN foram igualados.
- `sync-skills.cjs --apply c2f-infra-health-check` propagou para Core e Site; as cinco pastas de kit (.gemini/.claude/.codex/.cursor/.github) de matriz, Core e Site têm hash idêntico. O status FAIL geral do sync lista divergências preexistentes de outras skills nos satélites, preservadas e fora do escopo. `generate-skills-index.cjs` regenerado: `--check` PASS, 49 skills.
- `php cli/c2f.php ai:sync` no Core: 49/49 com contrato válido nos cinco kits (antes 48/49, falta do gatilho). No Site, 49/49 também.
- `mdd doctor --fix --refresh` (via `.venv-mdd`, pois `mdd` não está no PATH desta shell) contra o Core: `Infrastructure: ok; pending: none`, `status: ok` e `archive_memory_v2: true`. O mesmo no Site (Core como referência). Isto supera a nota de `needs_setup` em "Limites e dependência coordenada".
- Sem commit/push. Os estados `.gemini/c2f-infra-state.json` do Core e do Site foram regravados; a árvore deles não foi commitada. Homologação segue humana.

## Retorno supervisionado ao Macro-Arquiteto

Projeto: conn2flow-ai-workspace. Raiz: C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace. REQ-103 / BATCH-105, main, dupla, supervisionado. Revisar este lote, REP-022 e gates consolidados; conferir a dependência Core REQ-341 e as limitações do gate físico de links. Sem despacho automático, commit ou push. Somente humano homologa.
