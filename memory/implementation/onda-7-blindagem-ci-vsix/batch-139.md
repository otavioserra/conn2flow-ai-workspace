---
id: "BATCH-139"
title: "CI multiplataforma Node/TS para mcp-hub, vscode-extension e verificadores"
status: "planned"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Criar .github/workflows/node-ci.yml em Ubuntu e Windows com fail-fast: false cobrindo mcp-hub, vscode-extension e scripts/tests."
summary_medium: "Criar .github/workflows/node-ci.yml em Ubuntu e Windows com fail-fast: false cobrindo mcp-hub, vscode-extension e scripts/tests.\nReserva de lote da Onda 7."
request: "REQ-137"
---

# BATCH-139 · CI multiplataforma Node/TS

[REQ-137](../../human-requests/onda-7-blindagem-ci-vsix/req-137.md) · [Guia da Onda 7](../../human-requests/onda-7-blindagem-ci-vsix/README.md). Implementado, provado localmente e revisado; falta a CI remota.

- [x] Confirmar base `46a2ec3`.
- [x] Criar `.github/workflows/node-ci.yml` com `fail-fast: false`, `workflow_dispatch` e checar portabilidade CRLF em `mcp-hub/test/`.
- [x] Revisão independente de D: favorável com ressalvas.
- [ ] CI Node/TS verde em Ubuntu e Windows após push.
- [ ] Homologação humana. Só Otávio homologa.

## O que mudou

- `.github/workflows/node-ci.yml` (novo): três jobs (`mcp-hub`, `vscode-extension`, `scripts-tests`), cada um em Ubuntu e Windows com Node 22. A falha de uma suíte não esconde as outras.
- `mcp-hub/test/fixtures/board-v1/.gitattributes` (novo): `example.json -text`. O checkout entrega os bytes versionados; o teste e o hash não mudaram.

## Decisões

1. **Python na CI.** Os jobs do Hub e da extensão instalam o `mdd` do próprio repositório em `.venv-mdd`. Com isso rodam 2 testes da extensão e, com `C2F_BOARD_REAL_CLI=1`, 3 do Hub que antes eram pulados.
2. **Temporário da extensão em `runner.temp`.** O `TEMP` do runner Windows costuma ser um nome curto (`RUNNER~1`). A extensão recusa `~` na raiz do projeto (`terminalTextPolicy.ts:8`), e 3 testes de `memoryScope.test.cjs` criam o projeto no temporário sem expandir o nome (linha 27). A correção na origem é trocar `fs.realpathSync` por `fs.realpathSync.native` nessa linha: em clone, sob nome curto, o arquivo foi de 25/28 para 28/28. Não aplicada, por estar em `vscode-extension/`.
3. **Suíte do Hub chamada com o padrão entre aspas.** No `npm test` do Hub, o `sh` trata `**` como `*`: com um teste numa subpasta, rodou 1 arquivo de 21. Hoje não há teste em subpasta, então nada é pulado; `mcp-hub/package.json` ficou como estava.
4. **Core vizinho ausente**, como pede a REQ: 1 teste da extensão continua pulado.

## Evidências

Os comandos do próprio workflow rodaram em clones novos de cada job, com Node 22.24.0, Python 3.12, HOME próprio e os arquivos do 1.2.5 então presentes na árvore. Windows: `core.autocrlf=true`, clone em `D:` e `TEMP` em `C:` com nome curto. Linux: WSL. `actionlint` 1.7.7 sem achados.

| Suíte | Arquivos | Windows (aprovados/falhas/pulados) | Linux (aprovados/falhas/pulados) |
| --- | --- | --- | --- |
| `mcp-hub` | 20 de 20 | 218 / 0 / 0 | 216 / 0 / 2 |
| `vscode-extension` | 36 de 36 | 413 / 0 / 3 | 411 / 0 / 5 |
| `check-public-paths.test.cjs` | 1 | 17 / 0 / 0 | 17 / 0 / 0 |
| `check-agent-rules.cjs` | — | saída 0 | saída 0 |

Hub e extensão foram repetidos mais duas vezes em cada sistema, limitados a 4 CPUs, com os mesmos números.

**Pulados.** Nos dois sistemas: `releaseArguments.test.cjs:277-278` (fixos) e `releaseVersionSource.test.cjs:137` (Core ausente). Só no Linux, por serem exclusivos do Windows: 2 do Hub (`gitNotices.test.cjs:1052` e `:1072`) e 2 da extensão (`coreCli.test.cjs:447` e `releaseArguments.test.cjs:175`).

**CRLF.** Sem o `.gitattributes`, o clone Windows recebeu a fixture em CRLF e o teste do hash falhou. Com ele, passou. O teste continua reprovando a fixture com um byte a mais ou regravada em CRLF.

**Ambiente incompleto (dúvida da revisão).** A falha era `processGuard.test.cjs:48`, causada só pelo TEMP: com o repositório dentro do temporário, a trava aceita a pasta que o teste espera ver recusada. Com o clone fora do TEMP, passa. Dos 3 pulados extras, dois vinham da `.venv-mdd` ausente (`mddHub121.test.cjs:29` e `:162`) e um do Core ausente.

## Riscos e limites

- A CI remota ainda não rodou. Não reproduzidos: a imagem real do runner, o `pwsh` (usei o Windows PowerShell), a conta de administrador e as versões de Git do runner.
- Na primeira rodada no Windows, dois testes de `gitNoticeRehearsal.test.cjs` falharam. Um registrou `spawn EPERM` ao iniciar o Node; o outro terminou sem mensagem. Não se repetiram nas 4 rodadas seguintes. A causa não foi provada; suspeita: antivírus sobre o Node recém-extraído.
- A CI usa o `mdd` de `tools/`, mas `tools/**` não está nos caminhos da REQ. Uma quebra ali só aparece no próximo disparo. O mesmo vale para `CURRENT.md` e regras da raiz, lidos pelos testes.
- As rodadas usaram `tools/` de `46a2ec3`, sem as mudanças da REQ-136.
- Clone Windows antigo mantém a fixture em CRLF até um novo checkout do arquivo.

Logs em `memory/raw/active/onda-7/batch-139/` (não versionados).

## Revisão independente · Revisor D · 23/12/2026

**Parecer: favorável com ressalvas.** O workflow e o `.gitattributes` cumprem a requisição. A ressalva principal é um defeito antigo do Hub, fora deste lote, que pode reprovar a CI no Windows.

Em clone limpo, o revisor obteve:

| Suíte | Windows (aprovados/falhas/pulados) | Linux (aprovados/falhas/pulados) |
| --- | --- | --- |
| `mcp-hub` | 11 de 12 rodadas completas com falha (ver abaixo) | 216 / 0 / 2 |
| `vscode-extension` | 413 / 0 / 3 | 411 / 0 / 5 |
| `check-public-paths.test.cjs` | 17 / 0 / 0 | 17 / 0 / 0 |
| `check-agent-rules.cjs` | saída 0 | saída 0 |

### Achado alto, antigo e fora do lote: o Hub desiste se o arquivo estiver em uso

O Hub regrava seus registros com `fs.renameSync`, sem tentar de novo. No Windows, se outro programa estiver com o arquivo aberto, a gravação falha com `EPERM`.

- **Onde, em `mcp-hub/src/`:** `tools/taskQueue.ts:173`, `tools/challenges.ts:162`, `tools/signals.ts:183`, `codexBridge.ts:218`, `hubMonitor.ts:209` e `:232`. Já `tools/gitNotices.ts:545` tenta de novo.
- **Efeito real:** aprovar uma tarefa ou responder a um desafio pode falhar no Windows.
- **Medida:** o executor teve 218/0/0 nas quatro últimas rodadas; o revisor, falha em 11 de 12. Com a nova tentativa aplicada só na cópia do revisor, 3 de 3 rodadas passaram. Os bloqueios duraram de 1,0 a 1,7 s.
- **Causa externa:** provavelmente antivírus ou indexador. Não foi identificada.
- **Não explicado:** uma das falhas, em `signalListener.test.cjs` ("limite total"), não mostrou `EPERM` e não foi investigada.

**Encaminhamento:** requisição própria, a decidir pelo Master. Se a CI Windows falhar por esse `EPERM`, repetir só o job e registrar todas as tentativas. Outra falha precisa ser investigada.

### Pendências menores

- `vscode-extension/test/memoryScope.test.cjs:27`: trocar por `fs.realpathSync.native` (decisão 2). O workflow contorna o problema.
- `tools/**` não dispara a CI Node (ver riscos).
- As actions `v4` e `v5` usadas miram o Node 20, obsoleto.
- Pastas temporárias sem trabalho único, que uma pessoa precisa apagar: `D:\c2f-onda7-b`, `D:\revD-137` e, no WSL, `~/onda7-b` e `~/revD-137`.
