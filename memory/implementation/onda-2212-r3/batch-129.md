---
id: "BATCH-129"
title: "Hub de documentação · preservar notas na inbox"
status: "IN-PROGRESS"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Atualizar somente a lista gerada de recibos sem perder anotações manuais nem alterar arquivos JSON anteriores."
summary_medium: "Atualizar somente a lista gerada de recibos sem perder anotações manuais nem alterar arquivos JSON anteriores.\nTerceira onda de 22/12 com revisão individual e retorno consolidado."
request: "REQ-127"
branch: "main"
category: "B"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-129 · Hub de documentação · preservar notas na inbox

[REQ-127](../../human-requests/onda-2212-r3/req-127.md) · [Guia](../../human-requests/onda-2212-r3/README.md). Aprovada por Otávio em 22/12/2026, em execução.

- [x] Registrar autorização, responsável, preflight e isolamento. Otávio aprovou a REQ-127 em 22/12/2026. Responsável: B (Opus 5.6 Medium); revisão: D (Opus 5.6 Medium). Preflight r1-t1 com código 0, sem erros nem avisos ([log](../../raw/active/onda-2212-r3/coordenacao/preflight-req-127-r1-t1.log)). Estado inicial: main em b33b93d2edf2c16366c0f880afcc45d2bed1dbc4, stage e stash vazios, 1425 entradas em git status -uall, 15 exclusões pendentes preservadas ([fotografia](../../raw/active/onda-2212-r3/coordenacao/manifest-sha256.txt)). Isolamento das suítes: ainda não comprovado; o responsável audita antes de qualquer execução.
- [ ] Provar antes/depois, reter roteiros e logs por tentativa.
- [ ] Registrar resultados, parecer independente e revalidação.
- [ ] Consolidar limitações e testes manuais para o fim.
