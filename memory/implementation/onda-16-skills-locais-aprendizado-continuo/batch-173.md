---
id: "BATCH-173"
title: "Proteger skills locais em sync-skills.cjs/rollout-satellites.cjs, descobrir nos clientes e corrigir --help de generate-skills-index.cjs"
status: "ready-for-review"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Sync de skills locais com cópia e retirada nominal publicado em 8580f22; revisão favorável e CIs verdes. Falta homologar."
request: "REQ-171"
---

# BATCH-173 · Proteção de skills locais no sync/rollout (`ARCH-021`)

[REQ-171](../../human-requests/onda-16-skills-locais-aprendizado-continuo/req-171.md) · [Guia da Onda 16](../../human-requests/onda-16-skills-locais-aprendizado-continuo/README.md).

## Live Todo List

- [x] Confirmar base da Onda 16 após commit de abertura (Fase 0).
- [x] Proteger skills locais em `scripts/skills/sync-skills.cjs` e `scripts/skills/rollout-satellites.cjs` (preservar em 2+ syncs, bloquear colisão `c2f-*`). O segundo não precisou mudar: herda as proteções do sync.
- [x] Implementar espelhamento multi-cliente restrito ao próprio projeto.
- [x] Corrigir `scripts/skills/generate-skills-index.cjs --help` sem gravação em disco.
- [x] Cobrir com testes em `scripts/tests/` (Windows e Ubuntu, Node CI verde): [Node CI 52007160876](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52007160876) (11 de 11 jobs) e [MDD Python 52007160905](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52007160905) (4 de 4), em `b223b0f`.
- [x] Revisão independente favorável.
- [ ] Homologação humana (Otávio).

## Recibo do Executor B (26/12/2026)

Base `6d23f7d`, branch `main`. Categoria B, sem deploy e sem tocar em satélite. Commit `8580f22`, 3 arquivos.

| Item | Entrega |
| --- | --- |
| 1. Preservação e colisão | O sync recusa skill local com nome `c2f-*`, canônico ou alias, na pasta ou no campo `name`, sem diferenciar maiúsculas e antes de gravar. `rollout-satellites.cjs` não mudou: audita com o sync antes de aplicar, o que foi provado com satélite simulado e confirmado pelo Revisor |
| 2. Espelhamento | `sync-skills.cjs --local-skills --target <projeto> [--apply] [--report <arquivo>]` copia de `.gemini/skills` para os clientes que já têm a pasta `skills/`. Recusa a matriz e os templates |
| 3. `--help` do indexador | `generate-skills-index.cjs --help` e `-h` saem com 0 sem tocar no índice: conteúdo e data de modificação conferidos |
| 4. Testes | `check-local-skills.test.cjs`, com 9 testes. O passo na Node CI e o limite do job, de 40 para 45 minutos, entraram pelo [BATCH-175](batch-175.md) |

**Cópias nos clientes:**

- Cópia `scope: local` sem fonte é órfã: o sync acusa, sai com 1 e não apaga nada.
- A retirada é só nominal, com `--confirmar-retirada skill-a,skill-b`, e guarda cópia em `memory/learnings/skill-mirror-backups/<skill>/<cliente>/<sha16>/`.
- Conteúdo diferente da fonte é guardado antes de ser sobrescrito, com o aviso `[SKILL-LOCAL-SOBRESCRITA]`. O JSON separa `criados` e `sobrescritos`.
- Marca `scope: local` divergente entre fonte e cópia sai com 1.

A detecção de órfãs nasceu na integração, antes da revisão: o `rollback` que desativa a skill deixava os espelhos visíveis nos outros clientes.

### Rodada 2: correções da revisão independente

- `--confirmar-retirada` valia para tudo e podia apagar a única cópia de uma skill criada direto no cliente. Agora é por nome e com cópia guardada.
- A edição feita na cópia de um cliente era sobrescrita em silêncio. Agora há cópia e aviso.
- Menores: fonte sem marca com cópia marcada passou a ser recusada, e as proteções sem teste ganharam cobertura.

### Validação (Windows; reexecutada pelo Revisor)

| Verificação | Resultado |
| --- | --- |
| `check-local-skills.test` | 9/9; também rodou no Linux local (WSL, Node 22) |
| `check-rollout-tools.test` | 9/9 |
| Auditoria do sync na matriz | PASS, 0 divergentes |
| Mutações | 5 de 5 (executor) e 4 de 4 (Revisor) detectadas |

### Limites e pendências

- As cópias de segurança ficam em pasta versionável e se acumulam, sem limpeza automática. Decisão pedida no [REP-047](../../reports/REP-047-onda-16-skills-locais-aprendizado-continuo.md), seção 2.
- O `mdd index` regenera um `index.md` que exista dentro dessas cópias.
- Os cinco clientes não foram exercitados num projeto satélite real.

## Publicação e CIs (26/12/2026)

Publicado em `8580f22`. CIs verdes no fim da Etapa 1: [Node CI 52007160876](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52007160876) (11 de 11 jobs) e [MDD Python 52007160905](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52007160905) (4 de 4), em `b223b0f`. Retorno no [REP-047](../../reports/REP-047-onda-16-skills-locais-aprendizado-continuo.md). Homologação humana aberta.
