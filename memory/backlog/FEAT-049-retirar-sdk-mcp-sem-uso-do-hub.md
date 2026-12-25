---
id: "FEAT-049"
title: "Retirar do Hub a dependência @modelcontextprotocol/sdk, sem uso"
status: "APPROVED"
date: "2026-12-24"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "O mcp-hub declara o SDK do MCP, mas não o importa; retirá-lo reduz as dependências e os alertas de segurança."
---

# FEAT-049 · Retirar do Hub o `@modelcontextprotocol/sdk`

Origem: Onda 10, [BATCH-150](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-150.md) (REQ-148). Rascunho para o Arquiteto Master; não autoriza execução.

## Situação

- `mcp-hub/src/` só usa módulos do Node. O SDK aparece apenas em `package.json` e `package-lock.json`.
- Os pacotes atualizados na REQ-148 para zerar o `npm audit` vêm quase todos dele.

## Escopo sugerido

1. Confirmar que nada usa o SDK: `src/`, testes, `dist/`, `Dockerfile` e clientes.
2. Retirá-lo de `package.json` e `package-lock.json`.
3. Rodar a suíte nos dois sistemas e construir a imagem Docker, o que a REQ-148 não fez.

## Aceite

- [ ] Hub e hook funcionam sem o SDK, em Windows, Ubuntu e Docker.
- [ ] `npm audit` com 0 vulnerabilidades e `dist/` sem diferença.
