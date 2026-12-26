---
id: "BATCH-167"
title: "Rollout oficial nos repositórios centrais elegíveis e registro de pendências em por-tema/ (FEAT-053 P3, bloco B)"
status: "ready-for-review"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Os três centrais foram pulados por trabalho em andamento; 19 pendências das Ondas 13 e 14 registradas em por-tema/08. Revisão favorável com ressalvas; falta a homologação."
request: "REQ-165"
---

# BATCH-167 · Rollout bloco B e espelho `por-tema/` (`FEAT-053` P3)

[REQ-165](../../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/req-165.md) · [Guia da Onda 14](../../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/README.md).

## Live Todo List

- [x] Confirmar Etapa 1 (`REQ-163`) integrada e verde na `main` da matriz: `0fbf546`, [Node CI 51945824933](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51945824933) e [MDD Python 51945824922](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51945824922).
- [x] Auditar elegibilidade de `conn2flow`, `conn2flow-site` e `conn2flow-home` (pulando intacto qualquer um fora da `main` ou com alterações locais).
- [ ] Aplicar rollout oficial (`ai:sync` no `conn2flow` se elegível) com commit e push seletivos nos centrais elegíveis. **Não executado: nenhum elegível.**
- [x] Registrar pendências humanas das Ondas 13 e 14 em `conn2flow-site/memory/human-pending/por-tema/08-ferramentas-workspace-home.md` com origem `REQ/BATCH`.
- [x] Revisão independente favorável com ressalvas; a ressalva I1 foi corrigida no fechamento.
- [ ] Homologação humana (Otávio).

## Recibo do Executor C (26/12/2026)

Categoria B, sem deploy, sem commit e sem push.

### Elegibilidade

| Repositório | Situação | Resultado |
| --- | --- | --- |
| `conn2flow` | fora da `main` e com alterações locais | pulado |
| `conn2flow-site` | fora da `main` e com alterações locais | pulado no rollout; só o arquivo de pendências foi editado |
| `conn2flow-home` | na `main`, com alterações locais | pulado |

Skills e trava não foram propagadas, e `ai:sync` não foi executado. Branch, `HEAD` e saída de `git status --short` ficaram iguais antes e depois nos três. Essa saída não mostra a edição do arquivo de pendências, porque a pasta `por-tema/` ainda não está no Git.

### Pendências por tema

`08-ferramentas-workspace-home.md` passou de 33 para 70 linhas: 5 itens da Onda 13 (`REQ-159` a `REQ-162`) e 14 da Onda 14 (`REQ-163` a `REQ-165`), todos com origem `REQ/BATCH`. Nada anterior à onda foi retirado nem marcado. As decisões da Onda 13 já resolvidas na [DEC-013](../../decisions/DECISION-LOG.md) não entraram.

### Em aberto

- Refazer o rollout nos três quando estiverem limpos na `main`; no `conn2flow`, validar `php cli/c2f.php ai:sync`.
- Versionar a pasta `por-tema/`. Hoje ela existe só no computador de Otávio; o commit cabe à frente que trabalha no `conn2flow-site`.
- O índice da pasta ainda informa 7 itens no tema 8. O arquivo já tinha 8 antes deste lote e agora tem 27. A correção está na fila do próprio tema 8.

## Revisão independente (26/12/2026)

**Parecer: favorável com ressalvas.** A ressalva I1 apontou lacunas no registro por tema. Correção feita no fechamento, só em `08-ferramentas-workspace-home.md`:

- item novo para homologar o que foi publicado em `conn2flow-app` e `conn2flow-nexus`;
- os quatro satélites pulados no bloco A citados pelo nome;
- nota com os três itens antigos já superados, que só Otávio marca;
- dois itens novos: versionar a pasta `por-tema/` e atualizar a contagem do tema 8.
