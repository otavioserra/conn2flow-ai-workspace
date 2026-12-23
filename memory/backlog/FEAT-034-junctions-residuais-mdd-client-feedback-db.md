---
id: "FEAT-034"
title: "Defeitos residuais de junction no mdd-client (feedback.py e db.py)"
status: "APPROVED"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Corrigir dois defeitos antigos com junctions do Windows encontrados na revisão da Onda 4 em feedback.py e db.py."
summary_medium: "Corrigir dois defeitos antigos com junctions do Windows encontrados na revisão da Onda 4 em feedback.py e db.py.\nOrigem: REP-034 §2 (pedidos ao Master)."
---

# FEAT-034 · Defeitos residuais de junction no `mdd-client`

Origem: [REP-034](../reports/REP-034-onda-4-ci-python-e-avisos-git.md) §2 (achados do revisor na Onda 4).

1. **Feedback (`tools/mdd-client/src/mdd_client/feedback.py`, linhas 104 e 111):** com junction na caixa de feedback, `mdd feedback submit` grava o registro e termina com erro; repetir duplica. Nada é gravado fora do projeto.
2. **Banco (`tools/mdd-client/src/mdd_client/db.py`, linha 172):** arquivos vistos por junction interna são reindexados sem necessidade.

Encaminhamento: agrupar na próxima requisição de manutenção do `mdd-client` após a Onda 5.
