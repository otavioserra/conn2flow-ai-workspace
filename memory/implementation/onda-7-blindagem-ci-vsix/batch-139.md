---
id: "BATCH-139"
title: "CI multiplataforma Node/TS para mcp-hub, vscode-extension e verificadores"
status: "ready-for-review"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Criar .github/workflows/node-ci.yml em Ubuntu e Windows com fail-fast: false cobrindo mcp-hub, vscode-extension e scripts/tests."
summary_medium: "Criar .github/workflows/node-ci.yml em Ubuntu e Windows com fail-fast: false cobrindo mcp-hub, vscode-extension e scripts/tests.\nParecer favorável com ressalvas; no Windows, o Hub pode falhar com arquivo em uso, defeito antigo encaminhado ao Master."
request: "REQ-137"
---

# BATCH-139 · CI multiplataforma Node/TS

[REQ-137](../../human-requests/onda-7-blindagem-ci-vsix/req-137.md) · [Guia da Onda 7](../../human-requests/onda-7-blindagem-ci-vsix/README.md). Implementado, provado localmente e revisado. Commits `b86362a` e `c223fc6`. CI remota verde. Aguarda homologação de Otávio. Retorno: [REP-037](../../reports/REP-037-onda-7-blindagem-ci-vsix.md).

- [x] Confirmar base `46a2ec3`.
- [x] Criar `.github/workflows/node-ci.yml` com `fail-fast: false`, `workflow_dispatch` e checar portabilidade CRLF em `mcp-hub/test/`.
- [x] Revisão independente de D, rodada 1: favorável com ressalvas.
- [x] Corrigir as duas falhas da primeira CI (rodada 2).
- [x] Revisão independente da rodada 2 (Revisor E): favorável com ressalvas.
- [x] CI Node/TS verde em Ubuntu e Windows, em `c223fc6`: [run 51417382890](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51417382890).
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

- Na rodada 1, a CI remota ainda não tinha rodado (resultado na rodada 2). Não reproduzidos: a imagem real do runner, o `pwsh` (usei o Windows PowerShell), a conta de administrador e as versões de Git do runner.
- Na primeira rodada no Windows, dois testes de `gitNoticeRehearsal.test.cjs` falharam. Um registrou `spawn EPERM` ao iniciar o Node; o outro terminou sem mensagem. Não se repetiram nas 4 rodadas seguintes. A causa não foi provada; suspeita: antivírus sobre o Node recém-extraído.
- A CI usa o `mdd` de `tools/`, mas `tools/**` não está nos caminhos da REQ. Uma quebra ali só aparece no próximo disparo. O mesmo vale para `CURRENT.md` e regras da raiz, lidos pelos testes.
- As rodadas usaram `tools/` de `46a2ec3`, sem as mudanças da REQ-136. Depois, o Revisor D2 repetiu Hub e extensão com elas: extensão 413/0/3 no Windows e 411/0/5 no Linux; Hub 216/0/2 no Linux e 217 de 218 no Windows, com o `EPERM` conhecido em `challenges.test.cjs:258`.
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

## Rodada 2 · Primeira CI real · 23/12/2026

[Run 51404880238](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51404880238), commit `17b2b75`:

| Job | Ubuntu | Windows |
| --- | --- | --- |
| `mcp-hub` | 216 / 0 / 2 | **Travado** até o limite de 20 minutos |
| `vscode-extension` | 411 / 0 / 5 | 413 / 0 / 3 |
| `scripts-tests` | **16 de 17** | 17 de 17 |

A coordenação pediu a tentativa 2 só do job do Hub no Windows, para medir a intermitência: 218 de 218. O run seguiu reprovado pela falha do Ubuntu.

### Causas e correções

**`scripts-tests` no Ubuntu.** `check-public-paths.cjs` trocava por `<usuário>` a palavra "runner" do próprio texto, porque a conta da CI tem esse nome.

- **Correção:** a troca só atinge valores interpolados e a pilha do Node.
- **Testes:** o existente agora compara a mensagem exata, e um novo usa quatro nomes de conta.
- **Prova no Linux, com a conta `runner`:** versão antiga 16 de 17; nova, 18 de 18.

**`mcp-hub` no Windows.** O ensaio de avisos Git (`gitNoticeRehearsal`) esperava para sempre quando o Hub ou um consumidor morria.

- **Prova:** com a morte injetada, o ensaio antigo não terminava. Agora falha em 1 s e diz como o processo acabou.
- **O que não foi provado:** o gatilho no runner. O travamento não se repetiu em 42 execuções do ensaio e 12 da suíte, com `TEMP` curto e Git 2.56.1. Hipótese: o Windows recusou ou matou um `node.exe` ao nascer.
- **Diagnóstico, se voltar:** limite de 60 s por turno do ensaio e `--test-timeout=240000` por arquivo nas três suítes.

**Escopo.** `check-public-paths.cjs` e seu teste estão fora da lista de arquivos da REQ. A coordenação os incluiu no lote porque o aceite exige a suíte verde no Ubuntu. O defeito de `mcp-hub/src` continua fora e vai ao Master.

### Verificações em clones limpos

| Suíte | Windows (aprovados/falhas/pulados) | Linux (aprovados/falhas/pulados) |
| --- | --- | --- |
| `mcp-hub` | 218 / 0 / 0 | 216 / 0 / 2 |
| `vscode-extension` | 413 / 0 / 3 | 411 / 0 / 5 |
| `check-public-paths.test.cjs` | 18 / 0 / 0 | 18 / 0 / 0 |

**Risco novo.** O job da extensão chama direto o comando do `npm test`, para acrescentar o limite de tempo. Se o script `test` do `package.json` mudar, o workflow precisa acompanhar.

### Proposta ao Master para `taskQueue.ts` (não aplicada)

Com 6 processos concorrentes no Windows, 11 de 600 rodadas tiveram erro em `taskQueue.ts:173` ou `:197`. Com o diff abaixo, em clone, 0 de 900.

- **Efeito do defeito:** uma reivindicação legítima de tarefa pode falhar e deixar um `.tmp`. Nunca houve dois vencedores.
- **Limites:** o diff cobre só `taskQueue.ts`, não os outros pontos do achado alto, e não passou pela suíte completa.

```diff
diff --git a/mcp-hub/src/tools/taskQueue.ts b/mcp-hub/src/tools/taskQueue.ts
index e12745e..87f8584 100644
--- a/mcp-hub/src/tools/taskQueue.ts
+++ b/mcp-hub/src/tools/taskQueue.ts
@@ -166,11 +166,29 @@ function createExclusive(file: string, content: string): boolean {
   }
 }
 
+/** Windows answers EPERM/EACCES/EBUSY for a file that another process has open or is deleting; it lasts milliseconds. */
+function isWindowsBusy(err: any): boolean {
+  return process.platform === 'win32' && !!err && ['EPERM', 'EACCES', 'EBUSY'].includes(err.code);
+}
+
+const pause = new Int32Array(new SharedArrayBuffer(4));
+
 /** Replaces an existing record atomically (temp file + rename). */
 function replaceRecord(file: string, record: QueueTaskRecord): void {
   const temp = `${file}.${process.pid}.${randomSuffix()}.tmp`;
   fs.writeFileSync(temp, JSON.stringify(record, null, 2), { encoding: 'utf-8', flag: 'wx' });
-  fs.renameSync(temp, file);
+  for (let attempt = 1; ; attempt += 1) {
+    try {
+      fs.renameSync(temp, file);
+      return;
+    } catch (err: any) {
+      if (!isWindowsBusy(err) || attempt >= LOCK_RETRIES) {
+        fs.unlinkSync(temp);
+        throw err;
+      }
+      Atomics.wait(pause, 0, 0, LOCK_WAIT_MS);
+    }
+  }
 }
 
 function readRecord(file: string): QueueTaskRecord {
@@ -194,7 +212,7 @@ async function withTaskLock<T>(queueDir: string, taskKey: string, fn: () => T):
     try {
       handle = fs.openSync(lockFile, 'wx');
     } catch (err: any) {
-      if (err && err.code === 'EEXIST') {
+      if (err && (err.code === 'EEXIST' || isWindowsBusy(err))) {
         await sleep(LOCK_WAIT_MS);
         continue;
       }
```

### CI depois da correção

[Run 51417382890](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51417382890), commit `c223fc6`, tentativa 1: 6 de 6 jobs verdes.

| Suíte | Windows (aprovados/falhas/pulados) | Ubuntu (aprovados/falhas/pulados) |
| --- | --- | --- |
| `mcp-hub` | 218 / 0 / 0 | 216 / 0 / 2 |
| `vscode-extension` | 413 / 0 / 3 | 411 / 0 / 5 |
| `check-public-paths.test.cjs` | 18 / 0 / 0 | 18 / 0 / 0 |

Três testes da extensão não rodam na CI em nenhum sistema: a cadeia com o CLI do Core, os shells reais e o que lê `InstallerGuard.php` do Core.

## Revisão independente da rodada 2 · Revisor E · 23/12/2026

**Parecer: favorável com ressalvas; correção liberada.** Os achados seguem abertos, sem mudança de código.

| Achado | Efeito | Observação |
| --- | --- | --- |
| **M1, médio:** no Linux, resta uma espera sem limite no ensaio se o Hub congelar (`gitNoticeRehearsal.test.cjs:69`, `:78` e `:81`, com o stderr herdado em `support.cjs:20`) | Na CI, o limite de 4 minutos por arquivo encerra e o job fica vermelho, mas a causa se perde e pode sobrar um processo | Correção testada só em cópia, no WSL: consumidor com `detached` fora do Windows e encerramento do grupo de processos |
| **B1, baixo:** se o Hub morre durante o `join`, a mensagem de erro engana (linhas 87 a 95) | Diagnóstico mais difícil | Aberto |
| **B2, baixo e antigo:** `check-public-paths.cjs` ainda mostra o nome em dois casos: `--nome --user nome` (linhas 76 e 79) e arquivo reprovado cujo caminho traz o nome fora de `Users/` (linhas 199 e 216) | Só na saída local; não aprova nada indevido | Aberto |
| **B3, baixo:** `--test-timeout` não cobre um processo neto que herde a saída no Linux | `timeout-minutes` continua como último recurso | Limite conhecido |

**O `EPERM` antigo do Hub continua.** No computador local, 4 de 5 rodadas do revisor falharam; com nova tentativa no rename, em cópia, 2 de 2 passaram. A CI verde não prova que o defeito sumiu: ele pode reaparecer.

**Mais pastas temporárias para limpeza manual:** `D:\revE-137` e, no WSL, `~/revE-137`, `/tmp/revE-tt` e `/tmp/revE-o`.
