---
id: "VAL-107"
title: "Validação arquivada do BATCH-107"
status: "archived"
date: "2026-12-24"
author: "executor"
target_repo: "conn2flow-ai-workspace"
batch: "BATCH-107"
summary_short: "Preserva a seção homologada do BATCH-107, arquivada na REQ-150."
summary_medium: "Texto integral dos itens conferidos da REQ-105, com os links ajustados à pasta."
---

# Validation Checklist — BATCH-107

## BATCH-107 — REQ-105 (2026-12-12)

- [x] Perfis `mdd-*` nos kits Claude e Copilot (pt-br e en), nos instaladores e na sincronização reversa. 28 instalações em pasta descartável (PowerShell 5.1 e Git Bash): 3 perfis, nenhum `sdd-*`, instalação antiga migrada por renomeação com personalização mantida, hash de `memory/` igual antes e depois.
- [x] Diagnóstico do Hub: versões dos clientes e nove ferramentas registradas, sem segredos. O Codex enxerga o Hub; o Claude Code não carregou o servidor na sessão.
- [x] Fila isolada por `C2F_HUB_QUEUE_DIR`; fila histórica (`tasks/`, `completions/`, REQ-048 e REQ-051) com hash e `git status` inalterados.
- [x] Despacho real somente de leitura pelo Codex via Hub; referência devolvida: `memory/SPEC.md`, seção "Base metodológica do Conn2Flow", linhas 9 e 11.
- [x] Aceite humano explícito no chat e delegação a um único implementador; modelo observado Opus 5.5; esforço `medium` solicitado e não observável.
- [x] Recibo correlacionado (projeto, REQ, lote, tentativa, tarefa) gravado no Hub e consultável por `query_tasks`. Suíte do Hub 18/18 com concorrência, repetição, falha, retomada, colisão entre projetos e ausência de autorização; teste de mutação derruba 5 testes.
- [x] Vias distinguidas. Recebimento manual e chamadas de `approve_task`, `claim_task` e `report_completion` pelo terminal. A notificação espontânea permanece sem comprovação e exige teste separado autorizado.
- [x] Codex consultou a tentativa 1 com logs e conferiu o recibo `rec_1797118714302_d240526fba7c` e a referência em SPEC.md. Parecer parcial do Master registrado no lote. Reexecução dos testes do Hub com 18/18.
- [x] Em 13/12/2026, o painel MCP do Claude Code mostrou nove ferramentas do Hub e a CLI confirmou `Connected` na matriz.
- [x] Em 13/12/2026, o Claude Code consultou o mesmo recibo via `query_tasks` nativo em conversa nova com a matriz como raiz. O Master reconferiu os seis identificadores e a SPEC no Codex.
- [x] Parecer final registrado com ressalva. Opus 5.5 observado e esforço `medium` solicitado. Esforço efetivo não comprovado.
- [x] Homologado por Otávio em 13/12/2026 com a ressalva documentada.

Evidências e limites: [BATCH-107](../../implementation/batch-107.md). Sem commit, push, deploy ou alteração de satélites.
