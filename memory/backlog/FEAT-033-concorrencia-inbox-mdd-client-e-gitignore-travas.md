---
id: "FEAT-033"
title: "Concorrência na inbox do mdd-client e .gitignore de travas e estado local"
status: "APPROVED"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Proteger a escrita concorrente do índice da inbox no mdd-client com verificação de bytes e ignorar travas/estado operacional local no Git."
summary_medium: "Proteger a escrita concorrente do índice da inbox no mdd-client com verificação de bytes e ignorar travas/estado operacional local no Git.\nPromovida à REQ-134 / BATCH-136 na Onda 5."
---

# FEAT-033 · Concorrência na inbox do `mdd-client` e `.gitignore` de travas e estado local

Origem: [REP-033](../reports/REP-033-onda-2212-r3-painel-recibos-retencao-e-kits.md) §2.4 e Decisão #4 de 22/12/2026 em [01-WORKFLOW.md](../process/01-WORKFLOW.md).

## Problema
1. No ensaio de estresse da Onda 3, o `mdd-client` perdeu 64 de 300 anotações escritas simultaneamente no índice da inbox porque gravava sem conferir se os bytes mudaram desde a leitura.
2. Travas temporárias de sessão (`memory/.mdd.lock`) e estados operacionais locais em `memory/raw/` (`watcher-state/`, `ai-watch/`) geram ruído contínuo no `git status` e risco de vazamento em repositório público.

## Diretriz
1. Alinhar o `mdd-client` ao mecanismo de verificação de bytes/re-leitura antes da gravação adotado no Hub Python (`REQ-127`), provando redução drástica de perdas em teste concorrente isolado.
2. Atualizar `.gitignore` com regras restritas e documentadas para travas temporárias e estado operacional local sem remover nenhum arquivo existente (`DEC-136`). Promovida para [REQ-134](../human-requests/melhorias-p0/req-134.md) / [BATCH-136](../implementation/melhorias-p0/batch-136.md).
