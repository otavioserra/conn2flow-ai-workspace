---
id: "BATCH-166"
title: "Rollout oficial de skills e trava atualizada em satélites privados e conn2flow-app/conn2flow-nexus (FEAT-053 P3, bloco A)"
status: "ready-for-review"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Skills e trava publicadas em conn2flow-app (1e9a363) e conn2flow-nexus (68ad22e); quatro satélites pulados intactos. Revisão favorável; falta a homologação."
request: "REQ-164"
---

# BATCH-166 · Rollout bloco A (`FEAT-053` P3)

[REQ-164](../../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/req-164.md) · [Guia da Onda 14](../../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/README.md).

## Live Todo List

- [x] Confirmar Etapa 1 (`REQ-163`) integrada e verde na `main` da matriz: `0fbf546`, com Node CI e MDD Python aprovados.
- [x] Auditar elegibilidade dos 6 satélites do bloco A (pulando qualquer um sujo ou fora da `main`).
- [x] Aplicar `rollout-satellites.cjs --local --repos` e `install-pre-tool-guard.ps1 -UpdateGuard` nos elegíveis (sem tocar `.gemini/mcp_config.json`).
- [x] Realizar commit e push seletivos nos elegíveis com `origin`. O commit local em `conn2flow-mkt` não se aplica: ele foi pulado.
- [x] Revisão independente favorável.
- [ ] Homologação humana (Otávio).

## Elegibilidade (26/12/2026)

| Satélite | Situação | Resultado |
| --- | --- | --- |
| `conn2flow-app` | Na `main`, limpo e igual ao `origin` | Elegível |
| `conn2flow-nexus` | Na `main`, limpo e igual ao `origin` | Elegível |
| `lumix` | Fora da `main` e com alterações locais | Pulado intacto |
| `transformamp` | Fora da `main` e com alterações locais | Pulado intacto |
| `website-conn2flow` | Na `main`, com alterações locais e divergente do `origin` | Pulado intacto |
| `conn2flow-mkt` | Na `main`, com alterações locais | Pulado intacto |

Nos quatro pulados, `git status --short` ficou igual antes e depois do lote.

## Publicação

Os dois scripts recusam árvore suja, por isso cada satélite recebeu dois commits.

| Satélite | Trava (2 arquivos) | Skills (40 arquivos) | `origin/main` |
| --- | --- | --- | --- |
| `conn2flow-app` | `0e028eb` | `1e9a363` | `1e9a363`, árvore limpa |
| `conn2flow-nexus` | `2963980` | `68ad22e` | `68ad22e`, árvore limpa |

- **Trava:** mudou só o comando registrado em `.gemini/settings.json` e `.agents/hooks.json`. Os scripts e os registros do Claude Code e do Codex já estavam atuais.
- **Skills:** 8 das 50 estavam defasadas, nas cinco pastas de cliente: as seis da Onda 13, com a regra de `project:update-all`, e as duas de arquiteto, com as pendências por tema da `REQ-163`.
- Nenhum arquivo removido (`DEC-136`); `.gemini/mcp_config.json` não mudou.

## Validações, iguais nos dois satélites

| Verificação | Resultado |
| --- | --- |
| `sync-skills.cjs --existing-kits`, depois do push | PASS: 250 iguais, 0 divergentes |
| `check-public-paths.cjs --user --root`, antes do commit das skills | Saída 0, nenhuma ocorrência nos arquivos rastreados |
| Linhas registradas da trava com payload simulado: 4 clientes, na raiz e em subpasta | 16 de 16: `git add -A` bloqueado e `git add README.md` liberado; nada executado nem preparado |
| CI | Não há workflow no repositório |

## Limites e pendências

- A trava foi testada pela linha registrada, não dentro de cada cliente. Claude Code e Gemini CLI só a carregam quando abertos na raiz.
- Faltam skills e trava nos quatro satélites pulados, quando estiverem limpos na `main`. O `website-conn2flow` precisa antes ser reconciliado com o `origin`.

## Revisão independente (26/12/2026)

**Parecer: favorável.** O revisor repetiu a prova da trava com payload simulado e obteve 48 de 48 casos corretos.

- **Desvio, dois commits por satélite:** os scripts recusam árvore suja, então a trava e as skills não cabem no mesmo commit.
- **Desvio, coautoria:** os commits dos satélites trazem `Claude Opus 5.6`, o modelo que os executou, e não `Claude Fable 5.2`. O histórico publicado não foi reescrito.
