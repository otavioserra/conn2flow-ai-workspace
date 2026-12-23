---
id: "FEAT-037"
title: "Proteção contra índice zerado na inbox e janela do mdd compact (Client + Hub)"
status: "APPROVED"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Impedir que um arquivo de índice temporariamente vazio apague notas humanas da inbox e fechar a janela de perda no mdd compact."
summary_medium: "Impedir que um arquivo de índice temporariamente vazio apague notas humanas da inbox e fechar a janela de perda no mdd compact.\nOrigem: REP-035 §2.1 e §2.5. Exige alteração coordenada em mdd-client e mdd-hub."
---

# FEAT-037 · Proteção contra índice zerado e janela do `mdd compact`

Origem: [REP-035](../reports/REP-035-onda-5-melhorias-p0.md) §2.1 e §2.5.

1. **Índice zerado por outro programa:** se outro processo trunca `memory/raw/inbox/index.md` antes de regravar e o `mdd-client` ou o `mdd-hub` lê nesse instante, o texto humano do índice pode se perder. Corrigir **Client e Hub Python juntos** com detecção/retentativa segura e sem sobrescrever com lista vazia destrutiva.
2. **`mdd compact` na inbox:** ao reparar links no índice da inbox, o comando ainda mantém uma janela maior para perda de nota concorrente; alinhar à mesma proteção de re-leitura/verificação de bytes da `REQ-134`.
