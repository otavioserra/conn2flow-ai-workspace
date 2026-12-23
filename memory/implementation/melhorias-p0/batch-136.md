---
id: "BATCH-136"
title: "Concorrência na inbox do mdd-client e .gitignore de travas e estado local"
status: "planned"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Proteger a escrita concorrente do índice da inbox no mdd-client e adicionar travas/estado operacional local ao .gitignore."
summary_medium: "Proteger a escrita concorrente do índice da inbox no mdd-client e adicionar travas/estado operacional local ao .gitignore.\nReserva de lote da Onda 5; executar após fechamento da Onda 4."
request: "REQ-134"
---

# BATCH-136 · Concorrência na inbox do `mdd-client` e `.gitignore` de travas

[REQ-134](../../human-requests/melhorias-p0/req-134.md) · [Guia da Onda 5](../../human-requests/melhorias-p0/README.md). Reserva de lote sem execução.

- [ ] Confirmar base publicada pós-Onda 4 (`REQ-130` concluída) e rodar preflight.
- [ ] Implementar verificação de bytes/re-leitura no `mdd-client` + regras restritas no `.gitignore`.
- [ ] Provar ensaio concorrente, Ruff, Pytest (`>=95%`), smoke e obter revisão independente de D.
