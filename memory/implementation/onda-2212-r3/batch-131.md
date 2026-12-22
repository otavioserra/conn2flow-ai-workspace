---
id: "BATCH-131"
title: "Kits bilíngues · memória única desde a instalação"
status: "IN-PROGRESS"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Corrigir os 14 avisos e as duas políticas do modelo MDD, ampliando a cobertura do verificador de regras."
summary_medium: "Corrigir os 14 avisos e as duas políticas do modelo MDD, ampliando a cobertura do verificador de regras.\nTerceira onda de 22/12 com revisão individual e retorno consolidado."
request: "REQ-129"
branch: "main"
category: "B"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-131 · Kits bilíngues · memória única desde a instalação

[REQ-129](../../human-requests/onda-2212-r3/req-129.md) · [Guia](../../human-requests/onda-2212-r3/README.md). Aprovada por Otávio em 22/12/2026, em execução.

- [x] Registrar autorização, responsável, preflight e isolamento. Otávio aprovou a REQ-129 em 22/12/2026. Responsável: C (Sonnet 5.6 Medium); revisão: D (Opus 5.6 Medium). Preflight r1-t1 com código 0, sem erros nem avisos ([log](../../raw/active/onda-2212-r3/coordenacao/preflight-req-129-r1-t1.log)). Estado inicial: main em b33b93d2edf2c16366c0f880afcc45d2bed1dbc4, stage e stash vazios, 1425 entradas em git status -uall, 15 exclusões pendentes preservadas ([fotografia](../../raw/active/onda-2212-r3/coordenacao/manifest-sha256.txt)). Isolamento das suítes: ainda não comprovado; o responsável audita antes de qualquer execução.
- [ ] Provar antes/depois, reter roteiros e logs por tentativa.
- [ ] Registrar resultados, parecer independente e revalidação.
- [ ] Consolidar limitações e testes manuais para o fim.
