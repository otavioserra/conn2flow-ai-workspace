---
id: "BATCH-113"
title: "Catálogo portátil dos comandos DevTools"
status: "ready-for-review"
date: "2026-12-13"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Gerar inventário JSON rastreável dos comandos da extensão e separar o que pode ser reutilizado fora do VS Code."
summary_medium: "Gerar inventário JSON rastreável dos comandos da extensão e separar o que pode ser reutilizado fora do VS Code.\nInício supervisionado e homologação exclusiva de Otávio."
req: "REQ-111"
category: "B"
topology: "dupla"
autonomy: "supervisionado"
branch: "main"
---

# BATCH-113 — Frente D

[REQ-111 e critérios](../../human-requests/devtools/req-111.md). Iniciado manualmente por Otávio em 13/12/2026.

- [x] Registrar início e arquivos alterados.
- [x] Evidenciar cada critério, validações e limites.
- [x] Entregar relatório ao Master.
- [x] Parecer do Master.
- [ ] Homologação de Otávio.

## Rodada 1 — Executor (13/12/2026)

**Estado inicial**: branch `main`; árvore com alterações de outras frentes (`mcp-hub`, `tools/mdd-client`, skills, docs), nenhuma tocada. `tools/devtools-catalog/` não existia. `.gemini/c2f-infra-state.json` com `status: ok`.

**Arquivos criados**: todos em `tools/devtools-catalog/`. São eles `README.md`, `package.json`, `bin/generate.js`, `src/extract.js`, `src/build.js`, `src/hubContract.js`, `src/validate.js`, `rules/classification.v1.json`, `schema/home-actions.v1.schema.json`, `catalog/home-actions.v1.json`, `examples/home-actions.minimal.json`, `examples/hub/synthetic-events.json`, `docs/POLITICAS.md`, `test/generator.test.js` e `test/hubContract.test.js`. Também foram editados esta ficha e a Live Todo da REQ-111. A extensão, o Core, o Site, os índices, o CURRENT, a memória 04 e o checklist comum ficaram intocados.

### Critérios

| Critério | Evidência |
| --- | --- |
| Gerador determinístico e somente leitura | O `extract.js` usa só `fs.readFileSync` e expressões regulares, sem `require` da extensão. A saída não tem data nem caminho absoluto. O teste "catálogo gravado está em dia e é determinístico" e `npm run check` (`catálogo em dia`) confirmam. `git status vscode-extension` ficou vazio. |
| 101 comandos e origem preservada | São 101 ações e 101 IDs únicos. Cada ação traz `origin.declaredIndex`, `titleKey`, `registeredAt` (`src/extension.ts:<linha>`), `surfaces` e `enablementKeys`. Há 103 registros: os dois a mais, `custom.runTerminal` e `custom.openFile`, aparecem como internos não declarados. Duplicações, ausências, contagem divergente, comandos sem classificação e regras órfãs são testados com extensões fictícias. |
| Classificação e incertos indisponíveis | Efeitos: 41 `read`, 48 `local`, 5 `remote` e 7 `unknown`. Reuso: 16 `portable`, 70 `adaptable` e 15 `editor-only`. Ficam disponíveis 24 ações, só leituras com certeza alta, fora do editor e não sensíveis. Os motivos de indisponibilidade estão em `unavailableBecause`. O exemplo `conn2flow.release.manager` bate com o contrato mínimo. |
| Políticas e Hub | Os 18 `*Policy.ts` não usam `vscode` em tempo de execução, e quatro deles têm revisão manual em `docs/POLITICAS.md`. O `hubContract.js` separa o contrato do Hub (`tasks/`, `completions/`, recibo canônico e de papel) da observação da extensão. Com oito arquivos sintéticos, apareceram quatro divergências, e há paridade com `out/hubTaskWatcherPolicy.js`, carregado só depois de conferir que não importa `vscode`. Nenhuma fila real foi lida. |
| JSON v1, esquema, exemplos e testes | `home-actions/1`, JSON Schema 2020-12, validador sem dependências (aviso em `home-actions/2`), testes de mudança de versão (1.3.0 deixa tudo indisponível com `rules-version-mismatch`) e de entrada incompleta (sem `package.json`, JSON quebrado, sem `contributes.commands`, sem `src/`, sem tradução PT-BR, rótulo ausente). |
| Sem shell nem dados sensíveis | O guarda `findForbidden` varre o catálogo: a saída real tem `forbidden: []`. O rótulo PT-BR de `sdd.runGardening` foi saneado (`sanitizedLabels`) e a expressão `when` virou `enablementKeys`. `projects.openActive` e os editores de `environment.json` ficam com `sensitive`. |

### Comandos e resultados

```
cd tools/devtools-catalog
npm run generate   -> versão 1.2.4: 101 ações, 24 disponíveis, 103 registros (exit 0, sem avisos)
npm run check      -> catálogo em dia (exit 0)
npm test           -> tests 16, pass 16, fail 0
```

### Limites e pendências

- As regras de classificação são curadas por mim a partir da leitura do código. O efeito real de comandos que dependem do alvo (`update-all`, `sync-core`, `sync-files`, `css:rebuild`, resolução de choques) fica `unknown`. A revisão humana de `rules/classification.v1.json` é recomendada.
- `src/hubContract.js` cobre o modo de diretório do workspace. A fila isolada `C2F_HUB_QUEUE_DIR` está na árvore de trabalho do `mcp-hub`, ainda não commitada e de outra frente, e não foi modelada.
- As divergências da extensão foram só registradas, sem correção, porque a extensão está fora do escopo: notificação duplicada, conclusão sem papel ignorada, falha do executor ignorada, arquivo fora do contrato notificado, fila isolada e arquivados invisíveis, rótulos com destino divergente e `ai.validateSkills` que executa a sincronização. Cabe ao Master decidir se abre requisição.
- Os testes criam extensões fictícias em `os.tmpdir()` e as removem ao final (`test.after`).
- Categoria B: não houve deploy, commit, push nem worktree.

## Parecer do Master — 13/12/2026 — RECOMMEND-REVISION

O catálogo 1.2.4 contém 101 ações, sendo 41 de leitura, 48 locais, 5 remotas e 7 de efeito desconhecido. São 24 candidatas a leitura, sem autorização implícita. O executor registrou 16/16 testes. Revisão estática do Master, sem repetir a suíte.

1. O contrato sintético não cobre a fila isolada. docs/POLITICAS.md diz que o Hub deixa de escrever em tasks. Em mcp-hub/src/tools/taskQueue.ts a fila isolada grava tasks/<taskKey>.json e receipts/<taskKey>/<receiptId>.json. O padrão **/tasks/*.json pode alcançar tarefas dentro da raiz observada. A política reage a dispatched. Já **/completions/*.json não cobre receipts. Não há prova de invisibilidade total nem de entrega real no editor.
2. conn2flow.bridge.notifyArchitect aparece disponível sem editor. AgentBridgeManager.notifyArchitect abre o handoff, chama workbench.view.scm e exibe mensagem local. Não envia mensagem ao Master. A leitura adaptável do documento não equivale ao comando original.

Retomar pelo adendo da requisição na mesma árvore. Preservar a primeira rodada. Nova revisão antes da homologação de Otávio.

## Rodada 2 — Executor (13/12/2026)

**Estado inicial**: conversa nova, branch `main`, `.gemini/c2f-infra-state.json` com `status: ok`. Na árvore havia alterações de outras frentes (`mcp-hub`, skills, docs, memória 04), e nenhuma foi tocada. `mcp-hub/src/tools/taskQueue.ts` (não rastreado, de outra frente) e `conn2flow-home/desktop/dev-console/src/js/contratos.js` (Frente F) foram usados só para leitura.

**Arquivos**: o único novo é `examples/hub/synthetic-isolated-queue.json`. Foram alterados `src/hubContract.js`, `src/build.js`, `src/validate.js`, `rules/classification.v1.json` (`rulesVersion` 1.1.0), `schema/home-actions.v1.schema.json`, `catalog/home-actions.v1.json` (regenerado; gerador 1.1.0), `test/hubContract.test.js`, `test/generator.test.js`, `README.md` e `docs/POLITICAS.md`, todos em `tools/devtools-catalog/`, além desta ficha e da Live Todo da REQ-111. O histórico da rodada 1 foi preservado.

### Itens do adendo

| Item | Evidência |
| --- | --- |
| 1. Diretório histórico × fila isolada | `hubContract.js` tem `layout: 'workspace' \| 'isolated'`. Para a fila isolada, `validateQueueTask` e `validateQueueReceipt` cobrem `c2f-hub-task/1` e `c2f-hub-receipt/1`: `taskKey = projeto__REQ__BATCH__a<tentativa>`, aprovação, reivindicação, `completedAt`, `previousTaskId` por tentativa, `receiptId rec_<ms>_<hex>`, além de trava e temporário. `watcherObservation` separa raiz observada, glob, política e evento exibido (`displayed`). São 13 fotografias sintéticas (dois projetos, duas tentativas, recibos de executor e revisor, falha, trava, `.tmp` e arquivo alheio). A afirmação errada da rodada 1 ("o Hub deixa de escrever em tasks") foi corrigida em `docs/POLITICAS.md`: o Hub não toca `<workspace>/tasks`, mas grava `<fila>/tasks/<taskKey>.json`. Nenhuma fila real foi lida. A extensão e o Hub ficaram intocados. |
| 2. Reclassificação | `bridge.notifyArchitect` ficou com `profile: ui`, `editorRequired: true`, `reuse: editor-only`, `reuseBasis: editor-ui` e indisponível. O comando abre o handoff, executa `workbench.view.scm` e mostra um aviso local, sem mensagem ao Master. O novo campo `reuseBasis` segue o critério do README: `data-read` (leitura de dados reproduzível), `editor-ui` (efeito de interface) e `future-adapter` (exige adaptador). Só `data-read` fica disponível. Na revisão das 23 demais candidatas, sete aberturas e navegações por escopo SDD/MDD (o `workspaceState` do editor) e `release.openActions` (remoto Git e navegador) passaram a `future-adapter`, e `sdd.browseBacklog` também (área de transferência). Os totais agora são 15 disponíveis (antes 24), com 19 `data-read`, 16 `editor-ui` e 66 `future-adapter`. Os efeitos não mudaram: 41 `read`, 48 `local`, 5 `remote` e 7 `unknown`. |
| 3. Regressões | Há 11 testes do Hub. Eles cobrem os dois layouts dentro e fora da raiz observada, `approved` e `claimed` com coerência de aprovação e reivindicação, recibos (padrão, pasta, nome, tentativa), avisos indevidos (trava, `.tmp`, `tasks/notas.json`, observador desligado, rótulo ambíguo) e a paridade com `out/hubTaskWatcherPolicy.js`, incluindo `approved` e `claimed`. Do gerador, são 16 testes, quatro deles novos: `notifyArchitect`, critério e totais, o validador que rejeita disponível sem `data-read` e a compatibilidade com o leitor da Frente F. |
| 4. Registro e retorno | Esta seção e o relatório manual ao Master. Não houve commit, push, deploy nem acionamento de agentes. |

### Achados do Hub na fila isolada (somente registro)

- **Dentro da raiz observada**: o despacho é exibido com rótulo só do `reqId`, então REQ-910 em `demo` e em `outro` dá aviso idêntico (`rotulo-ambiguo`). `approved` e `claimed` casam com o glob, mas a política os descarta. Os recibos em `receipts/<taskKey>/` não casam com `**/completions/*.json`, e o sucesso e a falha do executor ficam invisíveis. `tasks/notas.json` com `dispatched` gera aviso indevido.
- **Fora da raiz observada**: nada é exibido (`fora-da-raiz-observada`).
- **Exibido** significa mensagem de barra de status por 4 s. Não prova entrega ao agente.

### Comandos e resultados

```
cd tools/devtools-catalog
npm run generate          -> versão 1.2.4: 101 ações, 15 disponíveis, 103 registros (exit 0)
node bin/generate.js --strict -> exit 0, sem avisos; forbidden 0, blocking 0
npm run check             -> catálogo em dia
npm test                  -> tests 27, pass 27, fail 0, skipped 0 (Node v24.21.0)
sha256 antes/depois de regenerar -> e89924187a1464f5 = e89924187a1464f5 (determinístico)
git status --short vscode-extension -> vazio
```

### Limites e pendências

- O glob é reproduzido estaticamente. Não foi verificado em execução no editor: pasta da fila iniciada por ponto, `files.watcherExclude` e a fusão de eventos de criação e troca de nome. Não há prova de entrega real no editor.
- O teste de compatibilidade com a Frente F importa `contratos.js` do `conn2flow-home` só para leitura e é pulado se o arquivo faltar. Ele confirma 101 ações, nenhum aviso, `autorizada: false` em todas e o exemplo `release.manager` idêntico ao mínimo.
- As correções na extensão (rótulo com correlação, política para `approved`/`claimed`, observação de `receipts/`) e no Hub ficam para decisão do Master, que pode abrir requisição própria.
- A revisão humana de `rules/classification.v1.json` 1.1.0 continua recomendada.

## Parecer do Master — rodada 2 · 13/12/2026

RECOMMEND-APPROVAL · ready-for-review. Revisão documental e estática, sem reexecução da suíte. Homologação pendente de Otávio.

Catálogo conferido com 101 ações, 19 data-read, 16 editor-ui e 66 future-adapter. Apenas 15 elegíveis para leitura. bridge.notifyArchitect depende do editor. Os dois formatos de fila estão separados. Executor registrou 27/27. Simulação de políticas não comprova entrega no VS Code. Manter a observação de recibos e a identificação de tentativas no backlog da extensão.
