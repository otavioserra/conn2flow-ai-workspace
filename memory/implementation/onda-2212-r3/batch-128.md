---
id: "BATCH-128"
title: "Painel VS Code · isolamento, alvo e instruções"
status: "IN-PROGRESS"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Impedir execução involuntária de testes externos, validar o projeto selecionado e atualizar os guias do painel."
summary_medium: "Impedir execução involuntária de testes externos, validar o projeto selecionado e atualizar os guias do painel.\nTerceira onda de 22/12 com revisão individual e retorno consolidado."
request: "REQ-126"
branch: "main"
category: "B"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-128 · Painel VS Code · isolamento, alvo e instruções

[REQ-126](../../human-requests/onda-2212-r3/req-126.md) · [Guia](../../human-requests/onda-2212-r3/README.md). Aprovada por Otávio em 22/12/2026, em execução.

- [x] Registrar autorização, responsável, preflight e isolamento. Otávio aprovou a REQ-126 em 22/12/2026. Responsável: A (Opus 5.6 Medium); revisão: D (Opus 5.6 Medium). Preflight r1-t1 com código 0, sem erros nem avisos ([log](../../raw/active/onda-2212-r3/coordenacao/preflight-req-126-r1-t1.log)). Estado inicial: main em b33b93d2edf2c16366c0f880afcc45d2bed1dbc4, stage e stash vazios, 1425 entradas em git status -uall, 15 exclusões pendentes preservadas ([fotografia](../../raw/active/onda-2212-r3/coordenacao/manifest-sha256.txt)). Isolamento das suítes: ainda não comprovado; o responsável audita antes de qualquer execução.
- [ ] Provar antes/depois, reter roteiros e logs por tentativa.
- [ ] Registrar resultados, parecer independente e revalidação.
- [ ] Consolidar limitações e testes manuais para o fim.
