---
id: "REP-025"
title: "Paridade da CLI com o Hub"
status: "ready-for-review"
date: "2026-12-13"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "67 cards iguais em seis cenários. Os três testes opcionais passaram na execução explícita. Repetir após C. Sugerir à skill c2f-shell-and-windows-traps documentar PYTHONUTF8=1 e PYTHONIOENCODING=utf-8 no Windows para redirecionamento JSON."
summary_medium: "67 cards iguais em seis cenários. Os três testes opcionais passaram na execução explícita. Repetir após C. Sugerir à skill c2f-shell-and-windows-traps documentar PYTHONUTF8=1 e PYTHONIOENCODING=utf-8 no Windows para redirecionamento JSON.\nInício supervisionado e homologação exclusiva de Otávio."
request: "REQ-110"
batch: "BATCH-112"
---

# Paridade da CLI com o Hub

Consolidação pelo Master dos resultados reportados pelo Executor. 67 cards iguais em seis cenários. Os três testes opcionais passaram na execução explícita. Repetir após C. Sugerir à skill c2f-shell-and-windows-traps documentar PYTHONUTF8=1 e PYTHONIOENCODING=utf-8 no Windows para redirecionamento JSON.

[Relatório operacional, evidências, limites e parecer](../implementation/kanban/batch-112.md) · [Adendo](../human-requests/kanban/req-110.md).

## Retorno final — 13/12/2026

Após parecer favorável de C, conferi os SHA-256 completos de board.py, cli.py, schema.json e example.json. Todos coincidem com a tabela final da rodada 3. Executor reportou 95 cards idênticos em seis cenários, cursor invalidado por vínculo, 17/17, 116 na suíte padrão e 3/3 opcionais em separado sobre o dist existente. Aceite da consulta isolada. A ativação permanente permanece fora do lote.
