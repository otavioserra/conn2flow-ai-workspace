---
id: "BATCH-175"
title: "Formalizar ciclo de skills locais (ARCH-021) nas personas canônicas e cobrir req077-governance.py na Node CI"
status: "ready-for-review"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Ciclo ARCH-021 em três personas PT/EN e gatilho da Node CI publicados em b223b0f; revisão favorável e CIs verdes. Falta homologar."
request: "REQ-173"
---

# BATCH-175 · Governança `ARCH-021` nas personas e gatilho CI

[REQ-173](../../human-requests/onda-16-skills-locais-aprendizado-continuo/req-173.md) · [Guia da Onda 16](../../human-requests/onda-16-skills-locais-aprendizado-continuo/README.md).

## Live Todo List

- [x] Confirmar base da Onda 16 após commit de abertura (Fase 0).
- [x] Atualizar `c2f-persona-curator`, `c2f-persona-executor` e `c2f-persona-architect` (PT-BR/EN, `OVER: 0`, SHA-256, `sync-skills.cjs` na matriz, `mdd eval` PASS).
- [x] Adicionar `scripts/skills/req077-governance.py` aos filtros `paths` em `.github/workflows/node-ci.yml`.
- [x] Revisão independente favorável e CIs verdes: [Node CI 52007160876](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52007160876) (11 de 11 jobs) e [MDD Python 52007160905](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52007160905) (4 de 4), em `b223b0f`.
- [ ] Homologação humana (Otávio).

## Recibo do Executor C (26/12/2026)

Base `6d23f7d`, branch `main`. Categoria B, sem deploy e sem tocar em satélite. Commit `b223b0f`, 57 arquivos: 54 `SKILL.md`, `translated.json`, o índice de skills e `node-ci.yml`.

| Item | Entrega |
| --- | --- |
| 1. Personas | **Executor:** registrar erro comprovado com `mdd learn record`, sanitizado. **Curador:** propor, ativar, espelhar, reverter e rodar `promote-check` antes de encaminhar à matriz. **Arquiteto:** fronteira de aprovação por autonomia e proibição de publicar material privado automaticamente |
| 2. Paridade e sync | PT-BR e EN, com SHA-256 em dia. Sync só na matriz, com `--repos conn2flow-ai-workspace`, nos clientes e nos 7 kits de templates |
| 3. Node CI | `req077-governance.py` nos `paths` de push e pull request; passo novo para `check-local-skills` e limite do job de 40 para 45 minutos |

### Rodada 2: correções da revisão independente

- O Curador não tinha o comando para completar a ativação e a reversão nos clientes. Agora tem, com a retirada nominal.
- O texto do Curador avisa que a edição se faz sempre na fonte e que o `promote-check` pode deixar passar algo.

**Para ciência do Arquiteto Master:** o Arquiteto detalha a aprovação por modo de autonomia. O Revisor considerou o texto interpretação fiel do ARCH-021, não regra nova.

### Validação (reexecutada pelo Revisor)

| Verificação | Resultado |
| --- | --- |
| Auditoria do sync na matriz | PASS, 0 divergentes |
| Orçamento de skills | 0 acima do limite, 1 perto dele: `c2f-persona-executor`, 163 de 200 linhas (antes, 162) |
| `mdd eval` | EVAL-PASS, 29/29 |
| `validate-public-docs`, `check-agent-rules` e `check-public-paths --user` | saída 0 nos três |
| Oito satélites | conferidos antes e depois, intactos |

### Limites e pendências

- Os satélites divergem nas três personas até o próximo rollout.
- Os próximos acréscimos em `c2f-persona-executor` devem condensar o texto ou ir para subskills.

## Publicação e CIs (26/12/2026)

Publicado em `b223b0f`: [Node CI 52007160876](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52007160876) (11 de 11 jobs) e [MDD Python 52007160905](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52007160905) (4 de 4), em `b223b0f`. Retorno no [REP-047](../../reports/REP-047-onda-16-skills-locais-aprendizado-continuo.md). Homologação humana aberta.
