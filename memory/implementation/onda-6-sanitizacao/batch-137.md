---
id: "BATCH-137"
title: "Sanitização dos caminhos com nome de usuário nos documentos vigentes"
status: "ready-for-review"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Neutralizar caminhos com nome de usuário nos documentos vigentes e criar a barreira contra reincidência."
summary_medium: "Neutralizar caminhos com nome de usuário nos documentos vigentes e criar a barreira contra reincidência.\n218 arquivos sanitizados e um verificador local criado; restam skills, templates e 14 arquivos individuais justificados."
request: "REQ-135"
---

# BATCH-137 · Sanitização de caminhos com nome de usuário

[REQ-135](../../human-requests/onda-6-sanitizacao/req-135.md) · [Guia da Onda 6](../../human-requests/onda-6-sanitizacao/README.md) · [REP-036](../../reports/REP-036-onda-6-sanitizacao.md). Implementado, com parecer final favorável. Aguarda homologação de Otávio.

- [x] Base `fa5cf22`, contagem inicial e commit próprio das 15 exclusões `sdd-*` (`185b60f`, [DEC-006](../../decisions/DECISION-LOG.md)).
- [x] Item 1: substituição determinística, diff por palavra e `mdd index` (`393b542`).
- [x] Item 2: `mcp-hub`, skills e templates auditados e classificados, sem edição.
- [x] Item 3: verificador, testes e convenção no workflow (`9d225b3`).
- [x] Revisão independente favorável.
- [ ] Aceite de zero fora de `memory/raw/`, skills e templates: **não atendido**, restam 14 arquivos justificados abaixo.
- [ ] CI verde: **não atendido**. A CI não dispara para estes arquivos.
- [ ] Homologação humana. Só Otávio homologa.

## Fase 0

Commit `185b60f`: 15 exclusões `sdd-*`, com parecer favorável, já publicado. A preparação da Fase 1 começou em rascunho durante a Fase 0, sem gravar no repositório.

## Contagem inicial

| Medida, fora de `memory/raw/` | Arquivos | Linhas |
| --- | --- | --- |
| `git grep` | 321 | 1.476 |
| Total real | 323 | 1.479 |
| Depois | 105 | 156 |

A diferença inicial são dois logs em UTF-16 (`completions/BATCH-080-python-tests.log` e `BATCH-080-translation.log`), que o `git grep` não lê. Em `memory/raw/` há 284 arquivos com o padrão (a REQ citava 228), intocados.

## Item 1 · Substituição (`393b542`)

- 218 arquivos e 1.323 linhas trocados, 0 restantes no escopo. Commit com 219 arquivos, +1327 −1321.
- Diff por palavra só com as ocorrências, mais um `& ` necessário em `local-req-007.md:36`.
- CRLF, LF, BOM e UTF-16 preservados. 38 JSON válidos. Nenhum link novo quebrado.
- `mdd index` acrescentou a `memory/index.md` 6 pastas que faltavam e atualizou `memory/process/index.md`.
- Autorização no chat: o coordenador apresentou quatro pontos e Otávio respondeu "Pode começar assim", sem comentar cada um (exceção para 6 configurações; só o caminho na memória 03, linhas 61, 67 e 70; `AGENTS`, `CLAUDE`, `GEMINI`, `memory/index.md` e `ARCH-016` na troca, com 6 scripts como exceção; `mcp-hub` só como proposta).
- Cinco `.log` de `completions/` incluídos por causa do aceite. O coordenador os incluiu e avisou no chat antes da aplicação; Otávio ainda não respondeu sobre este ponto.

## Item 3 · Verificador (`9d225b3`)

`scripts/tests/check-public-paths.cjs`, seu teste e a seção 4 do [workflow](../../process/01-WORKFLOW.md).

| Verificação | Resultado |
| --- | --- |
| Testes, Windows (Node 24) e Linux/WSL (Node 22) | 17 de 17 |
| Mutações | Executor 53 de 53; revisor 44 de 47 |
| Repositório | Aprovado: 3.842 arquivos examinados, 0 fora das exceções |

**Ressalvas:** arquivos `skip-worktree` ou `assume-unchanged` escapam; 300 arquivos divergentes levam 14 s; três mutações sobrevivem; a CI não o executa contra o repositório, porque não conhece o nome.

## Exceções que permanecem

| Grupo | Arquivos | Justificativa |
| --- | --- | --- |
| Skills | 21 | Canônico e cópias com pareamento SHA-256; a REQ proíbe editar |
| Templates | 70 | Distribuição aos satélites; a REQ proíbe editar |
| Individuais | 14 | Não previstos no aceite da REQ; tabela abaixo |

| Arquivo | Justificativa |
| --- | --- |
| `mcp-hub/src/tools/c2fCommand.ts` | Caminho com efeito funcional: candidato de reserva para achar o core |
| `mcp-hub/dist/tools/c2fCommand.js` | Compilado do arquivo acima |
| `.mcp.json` | Configuração em uso pelo cliente Claude |
| `.vscode/mcp.json` | Configuração em uso no VS Code |
| `.cursor/mcp.json` | Configuração em uso no Cursor |
| `.codex/config.toml` | Configuração em uso no Codex |
| `.gemini/mcp_config.json` | Configuração em uso no Gemini |
| `.gemini/c2f-infra-state.json` | Estado gerado pelo `mdd doctor`, que regrava o caminho |
| `scripts/archive/extract-icon.js` | Utilitário pontual arquivado; o caminho é entrada e saída reais |
| `scripts/extract-symbol.js` | Utilitário pontual; o caminho é a entrada real |
| `scripts/generate-pure-symbol.js` | O mesmo |
| `scripts/normalize-symbol.js` | O mesmo |
| `scripts/git/create-agent-worktree.ps1` | Exemplo na ajuda do comando |
| `scripts/memory/batch-069.cjs` | Texto de handoff de um lote encerrado |

## Verificações de fechamento

| Verificação | Resultado |
| --- | --- |
| Ruff, Windows com Python 3.12.4 | Aprovado |
| pytest, idem | 1.048 aprovados, 0 falhas, 96,29% |
| `verify_mdd` | PASS |
| `mdd req preflight` das REQs 133, 134 e 135 | 0 erros |
| CI | Não disparada: os filtros do `mdd-python.yml` não cobrem estes arquivos e não há acionamento manual |

Nada coberto pela CI mudou desde `20ab20a`, a última execução verde.

## Preservação

- Cópia anterior à troca em `%USERPROFILE%/conn2flow-backups/onda6-req135-185b60f/`, com `manifest-sha256.tsv`.
- As fichas de `req-096`, `batch-100`, `REP-003` e `REP-020` em `archive/compacted/` guardam o SHA-256 de antes da troca. Os três primeiros originais estão em `fa5cf22`. A versão byte a byte do `REP-020` só existe na cópia de segurança, porque o Git normalizou uma quebra de linha.
- Recibos históricos dos lotes 069, 078 e 105 também guardam hashes antigos, não recalculados.
- `memory/raw/` intocado. Retirá-lo do rastreamento depende de confirmação nominal de Otávio.

## Revisão

| Alvo | Parecer do Revisor D |
| --- | --- |
| Fase 0 | Favorável |
| Seleção do item 1 | Favorável com ressalvas, tratadas |
| Diff aplicado | Favorável |
| Verificador, rodada 1 | Favorável com ressalvas: 1 alto, 3 médios, 5 baixos |
| Verificador, rodada 2 | Favorável |

- Achado alto da rodada 1: o verificador aprovava um commit que ainda levava o nome quando o disco estava corrigido e o stage não.
- Depois surgiu a queda do Node (`0xC0000374`) em log UTF-16, por leitura desalinhada. Corrigida: 0 quedas em 50 execuções do executor e 25 do revisor.

## Limitações e encaminhamentos

- Links já quebrados antes da onda: memória 03, linha 61; `req-077:101`; `req-075:64`; `req-060:15`.
- `AGENTS.md:108` e `GEMINI.md:101` pedem caminho absoluto e agora dão o exemplo com `%USERPROFILE%`.
- Comandos registrados em documentos históricos podem não executar se copiados.
- `scripts-e-caminhos-msys.md` (linhas 60 e 72, em todas as cópias) traz o nome separado de `Users`, forma que o padrão não pega.
- O sincronizador de skills já acusa 120 divergências nos satélites.
- Incluir o teste do verificador na CI: decisão do Master.
