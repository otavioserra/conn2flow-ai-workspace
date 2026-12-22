---
id: "REP-026"
title: "Home Windows · WebViews e reprodutibilidade offline"
status: "IN-DISCUSSION"
date: "2026-12-13"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Candidatos à curadoria de Windows e aprendizado local sobre WebView2."
summary_medium: "Candidatos à curadoria de Windows e aprendizado local sobre WebView2.\nInício supervisionado e homologação exclusiva de Otávio."
batch: "BATCH-031"
---

# Retorno para curadoria · 13/12/2026

Fontes [Home BATCH-031](../../../conn2flow-home/memory/implementation/desktop/batch-031.md) e [Home BATCH-023](../../../conn2flow-home/memory/implementation/desktop/batch-023.md). Observações para validação do curador, sem alteração automática de skills.

- PowerShell 5.1. Verificar como stderr redirecionado de executáveis nativos interage com ErrorActionPreference=Stop. Distinguir progresso de falha pelo código de saída. Qualquer ajuste temporário deve ficar restrito à chamada e ser restaurado.
- Python. O modo isolado -I ignora variáveis PYTHON*. Para demonstrar variação de PYTHONHASHSEED, comprovar a mudança de hash interno por controle negativo. Registrar bytes de saída e convenção CRLF ou LF ao comparar digests.
- Aprendizado local do Home. Com conteúdo externo em janela compartilhada no Tauri 2.13.1, conceder capacidades à WebView local. Validar recusa no painel a cada criação. CDP no processo temporário não comprova aceleradores nativos. Evidências em memory/raw/active/batch-031 do Home.
