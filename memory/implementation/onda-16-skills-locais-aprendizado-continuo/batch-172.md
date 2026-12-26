---
id: "BATCH-172"
title: "Implementar CLI mdd learn (record, propose-skill, approve/rollback, promote-check) para skills locais (ARCH-021)"
status: "ready-for-review"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "CLI mdd learn e ciclo supervisionado de skills locais publicados em e7c8061; revisão favorável e CIs verdes. Falta homologar."
request: "REQ-170"
---

# BATCH-172 · CLI `mdd learn` e skills locais (`ARCH-021`)

[REQ-170](../../human-requests/onda-16-skills-locais-aprendizado-continuo/req-170.md) · [Guia da Onda 16](../../human-requests/onda-16-skills-locais-aprendizado-continuo/README.md).

## Live Todo List

- [x] Confirmar base da Onda 16 após commit de abertura (Fase 0).
- [x] Criar `tools/mdd-client/src/mdd_client/local_skills.py` com `record`, `list`, `propose-skill`, `approve`, `rollback` e `promote-check`.
- [x] Integrar grupo `mdd learn` (com `--json`) em `tools/mdd-client/src/mdd_client/cli.py` e compatibilidade com `feedback.py`.
- [x] Cobrir todo o ciclo em `tools/mdd-client/tests/` (`pytest >= 95%`, `ruff` 0).
- [x] Revisão independente favorável e MDD Python CI 4/4 verde: [Node CI 52007160876](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52007160876) (11 de 11 jobs) e [MDD Python 52007160905](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52007160905) (4 de 4), em `b223b0f`.
- [ ] Homologação humana (Otávio).

## Recibo do Executor A (26/12/2026)

Base `6d23f7d`, branch `main`. Categoria B, sem deploy e sem tocar em satélite. Commit `e7c8061`, 4 arquivos.

| Item | Entrega |
| --- | --- |
| 1. Aprendizados | `record` e `list`. O registro fica em `memory/learnings/LRN-XXX-<slug>.md`, com `kind`, problema, reprodução, custo, solução, evidência e REQ/BATCH. Segredo ou caminho pessoal detectado faz a gravação ser recusada |
| 2. Proposta, aprovação e reversão | `propose-skill`, `approve` e `rollback`. A proposta nasce `proposed` em `skill-proposals/<skill>/SKP-XXX.md`; a skill ativa fica em `.gemini/skills/<projeto>-<slug>/SKILL.md`, com `scope: local`; histórico e snapshots ficam em `skill-snapshots/<skill>/` |
| 3. Promoção segura | `promote-check` gera só um rascunho em `feedback-drafts/`; nunca envia. `feedback.py` ganhou `draft()` e `_prepare`, sem mudar `submit` |
| 4. CLI e testes | Grupo `mdd learn`, com `--path` e `--json` em todos os comandos, e `test_local_skills.py` |

**Regras:**

- Registro `kind=fact` não vira skill.
- Mesmo nome, mesmo tema ou aprendizado já vinculado gera atualização. Tema só parecido é recusado até alguém escolher `--skill` ou `--new`.
- São reservados os nomes `c2f-*`, os 7 nomes canônicos sem esse prefixo e 4 aliases.
- `propose-skill` e `approve` recusam a raiz da matriz.
- `approve` exige `--approved-by`, que é só uma declaração: o comando não lê a autonomia nem impede que o autor aprove a própria proposta.
- Erro ou bloqueio sai com 1; uso inválido, com 2. O próximo passo do sync é impresso no texto e no JSON.

### Rodada 2: correções da revisão independente

- `rollback` interrompido marcava o histórico antes de trocar o arquivo. Agora a troca vem primeiro.
- `approve` rodado na matriz quebrava o sync. Agora é recusado.
- O comando não dizia como completar a ativação ou a reversão. Agora imprime o próximo passo.
- Menores: nomes canônicos sem prefixo, detecção do `promote-check`, sanitização do `record`, `rollback` barrado por cópia sem marca, campos próprios apagados na atualização e deduplicação por trecho de texto.

Dois itens menores da reconferência foram corrigidos na Etapa 2: ver o [BATCH-174](batch-174.md).

### Validação (Windows, Python 3.12; reexecutada pelo Revisor)

| Verificação | Resultado |
| --- | --- |
| `pytest` da suíte Python (`mdd-client`, `mdd-hub` e `tools`) | 1507 aprovados, 1 pulado, cobertura de 97,17% (`local_skills.py`: 99%) |
| `ruff check tools` e `verify_mdd.py` | 0 erros e PASS |
| `mdd eval` das skills canônicas | EVAL-PASS, 29/29 |
| Mutações | 13 de 13 (executor) e 5 de 5 (Revisor) detectadas |

### Limites e pendências

- O `promote-check` verifica padrões: a leitura humana do rascunho é obrigatória.
- Não há comando para recusar proposta; é preciso trocar `proposal_status` à mão.
- Skill canônica nova sem prefixo `c2f-` fará falhar o teste da lista reservada, até entrar na constante.
- Nenhum agente real usou o ciclo.

## Publicação e CIs (26/12/2026)

Publicado em `e7c8061`. CIs verdes no fim da Etapa 1: [Node CI 52007160876](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52007160876) (11 de 11 jobs) e [MDD Python 52007160905](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52007160905) (4 de 4), em `b223b0f`. Retorno no [REP-047](../../reports/REP-047-onda-16-skills-locais-aprendizado-continuo.md). Homologação humana aberta.
