---
id: "REP-023"
title: "REQ-107: sinais reservados no Hub e início manual pelo terminal"
status: "ready-for-review"
date: "2026-12-13"
author: "executor"
target_repo: "conn2flow-ai-workspace"
request: "REQ-107"
batch: "BATCH-109"
summary_short: "Relatório FEAT-017 do BATCH-109: guarda público de sinais, suíte 94/94 e atritos do início manual."
summary_medium: "A API pública do Hub deixou de emitir mobile_reply e de confirmar como codex.\nAtritos: Hub ausente na sessão da extensão e token de reserva em claim.token."
---

# REP-023 — REQ-107 / BATCH-109

## 1. Contexto da rodada

`conn2flow-ai-workspace`, branch `main`, REQ-107 / BATCH-109, topologia dupla e autonomia supervisionada. O lote é da categoria B, com mudanças no Hub local, em testes e na documentação, sem deploy. O executor foi o Claude Code com o Opus 5.5, iniciado manualmente por Otávio. Tarefa MCP `task-1797162065632-b4bc889561bc` e recibo `rec_1797162627544_83046821cfbf`.

## 2. Dificuldades e atritos

- As ferramentas do `conn2flow-hub` não estavam carregadas na sessão do Claude Code aberta pela extensão, embora `.mcp.json` declare o servidor. A retomada foi pelo terminal, carregando `mcp-hub/dist/server.js` com a fila de `.mcp.json`.
- `claim_task` devolve o token em `claim.token`. O nome `claim_token` só existe como argumento de `report_completion`. O script de terminal procurava `claim_token` e ocultou o valor sem gravá-lo. A recuperação foi feita lendo o registro local da tarefa direto para um arquivo temporário, sem exibir o token.

## 3. Lacunas nas skills

Sem lacunas nas skills `c2f-*` nesta rodada. A instrução de terminal fazia falta na documentação do Hub, e não numa skill. Ela foi acrescentada ao `mcp-hub/README.md` em "Início manual e terminal".

## 4. Solução validada

- O guarda `mcp-hub/src/tools/publicSignals.ts` é puro e roda antes de resolver a fila. O esquema público ficou fechado em `task_notice` para `claude` e em ACK com `receiver: claude`.
- Medição: `npm test` deu 94/94 em três rodadas (6,85 a 6,90 s). `publicSignals.test.cjs` provou a recusa com `nonce` válido, sem mutação, por instantâneo SHA-256 da fila. O hook emitiu depois com o mesmo `nonce`. A ponte chegou a `acked` e depois a `duplicate`. Também passaram a expiração e a recuperação.

## 5. Sugestões

- Hub: avaliar se `codexBridge.ts` avulso deve exigir desafio `answered` para o `nonce`, como `hubMonitor.ts` já faz, como defesa em profundidade.
- Hub: avaliar se `claim_task` deve devolver também um campo de topo `claim_token`, para casar com o argumento de `report_completion`. Isso pede uma decisão do Master, porque muda o contrato.

Nenhum FB foi emitido: os atritos são do Hub, não de skills `c2f-*`.

## Rodada 2 — colisão aviso x desafio móvel (13/12/2026)

1. **Entregue**: `task_notice` não ocupa mais a chave `task + nonce` do desafio móvel. A checagem fica em `challengeNonces.ts`, roda antes do `mkdir` e de novo sob a trava, e `open_challenge` evita `nonce` já ocupado. Teste `noticeChallengeCollision.test.cjs` 5/5. Suíte 99/99 em três rodadas.
2. **Dificuldades**: o hook engole erros internos e devolve `stdout` vazio, então a colisão só aparece no estado do disco. A prova de que a regressão pega o defeito foi feita desativando a checagem só no `dist/` e recompilando em seguida, sem tocar na árvore compartilhada.
3. **Causa verificada**: `signals.ts` aceitava a chave com qualquer código, e `challenges.ts` (`answerChallenge`) dependia dela livre.
4. **Pendências**: novo parecer do Master e homologação de Otávio. Um registro anterior que colide continua preservado (DEC-136) e só se resolve com novo desafio.
5. **FBs**: nenhum. O atrito é específico do Hub e não de uma skill `c2f-*`.

