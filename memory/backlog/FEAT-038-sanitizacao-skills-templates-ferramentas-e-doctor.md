---
id: "FEAT-038"
title: "Sanitização de caminhos em skills, templates, mcp-hub, scripts e mdd doctor"
status: "APPROVED"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Eliminar as 105 exceções restantes da REQ-135 (91 skills/templates e 14 arquivos individuais), incluindo correção do gerador mdd doctor."
summary_medium: "Eliminar as 105 exceções restantes da REQ-135 (91 skills/templates e 14 arquivos individuais), incluindo correção do gerador mdd doctor.\nOrigem: REP-036 §2.3, §2.4 e §5."
---

# FEAT-038 · Sanitização de skills, templates, ferramentas e `mdd doctor`

Origem: [REP-036](../reports/REP-036-onda-6-sanitizacao.md) §2.3, §2.4 e §5.

Restam 105 arquivos rastreados fora de `memory/raw/` com caminho contendo nome de usuário (91 em skills/templates e 14 exceções individuais).

Escopo previsto para lote próprio (após resolver as 120 divergências pré-existentes dos 8 satélites):
1. Corrigir as 5 skills canônicas em `.gemini/skills/`, atualizar traduções EN e hashes em `scripts/skills/translated.json`, rodar `sync-skills.cjs` e `mdd eval`.
2. Corrigir `AGENTS.md`/`GEMINI.md` nos templates PT/EN.
3. No `mcp-hub/` (`mcp-hub/src/` e `mcp-hub/dist/`), trocar caminho fixo por variável de ambiente / caminho relativo ao módulo com testes.
4. Corrigir `mdd doctor` para não regravar o nome de usuário em `.gemini/c2f-infra-state.json`, ajustar utilitários/scripts remanescentes e zerar as exceções em `scripts/tests/check-public-paths.cjs`.
