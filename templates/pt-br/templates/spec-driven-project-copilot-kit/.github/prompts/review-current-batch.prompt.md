---
name: review-current-batch
description: Revisa o batch atual de um repositório SDD com foco em sdd drift, batch drift, bugs e validação.
agent: agent
argument-hint: 'Opcionalmente cite arquivos, risco suspeito ou um .md em memory/human-requests/.'
---

Revise a mudança mais recente do batch atual.

Se o contexto adicional apontar para `memory/human-requests/`, use esse arquivo apenas como briefing não normativo sobre a expectativa humana da rodada.

Contexto adicional:

${input:context:Sem contexto adicional}