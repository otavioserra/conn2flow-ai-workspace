# devtools-catalog

Gera o catálogo portátil `home-actions/1` dos comandos da extensão Conn2Flow Dev Tools (`vscode-extension/`), para reuso fora do VS Code. REQ-111 / BATCH-113.

## Como funciona

1. **Leitura estática** ([`src/extract.js`](src/extract.js)): lê `package.json`, `package.nls.json`, `package.nls.pt-br.json` e varre `src/**/*.ts` em busca de `registerCommand('id')` e `registerCommand(CONSTANTE)`. O gerador nunca carrega nem executa código da extensão.
2. **Regras curadas** ([`rules/classification.v1.json`](rules/classification.v1.json)): cada comando recebe área, efeito, dependência do editor, reuso, base do equivalente fora do editor (`reuseBasis`), mecanismo, grau de certeza, a confirmação observada na extensão e a evidência. As regras valem para a versão em `reviewedFor`.
3. **Montagem** ([`src/build.js`](src/build.js)) com política conservadora:
   - `confirmation` é `true` quando a extensão confirma (modal, formulário de impacto, modal final ou Intake Gate), quando a regra exige, ou quando o efeito é `remote` ou `unknown` ou destrutivo.
   - `available` é `true` só quando a ação lê sem alterar nada, dispensa o editor, tem `reuseBasis: data-read`, tem certeza alta, não é sensível, está registrada uma única vez e as regras batem com a versão lida. Caso contrário, `unavailableBecause` lista os motivos. **A disponibilidade nunca concede autorização.**
   - O catálogo não leva linhas de shell, flags de CLI, URLs nem pares chave/segredo. Um guarda varre a saída. Um rótulo com linha de comando entre parênteses é saneado e registrado em `diagnostics.sanitizedLabels`. A expressão `when` vira só a lista `enablementKeys`.
   - A saída é determinística: não tem data, nem caminho absoluto, e mantém a ordem de declaração.

## Critério de reuso (rodada 2)

Dois campos respondem a perguntas diferentes:

- `reuse` diz se o **código da extensão** pode ser reaproveitado: `portable`, `adaptable` ou `editor-only`.
- `reuseBasis` diz qual seria o **equivalente no Home**:
  - `data-read`: o resultado útil é ler dados (um documento, uma listagem, a presença de pastas) por um caminho que não depende de estado do editor. Abrir no editor é só apresentação.
  - `editor-ui`: o resultado é o próprio efeito de interface do VS Code (visões, barra de status, árvore, estado do workspace). Não há equivalente. Toda ação `reuse: editor-only` sem base explícita cai aqui.
  - `future-adapter`: o equivalente exige um adaptador com parâmetro explícito, como escopo SDD/MDD vindo do `workspaceState`, remoto Git, navegador externo, área de transferência, CLI ou processo.

Só `data-read` pode ficar disponível. Os bloqueios correspondentes são `editor-ui-only` e `needs-adapter`. Na 1.3.0, ficam 19 `data-read`, 16 `editor-ui` e 67 `future-adapter`, com 15 disponíveis. `bridge.notifyArchitect` só abre o handoff, mostra a visão de controle de versão e um aviso local. Não envia nada ao Master e ficou `editor-ui`.

## Uso

```
npm run generate   # grava catalog/home-actions.v1.json; sai com 1 se houver problema bloqueante
npm run check      # confere se o catálogo gravado está em dia (CI)
npm test           # node:test, sem dependências
node bin/generate.js --extension <dir> --out <arquivo> [--expected-count N] [--check] [--strict]
```

Códigos de saída: `0` ok; `1` com problema bloqueante (`--strict`) ou catálogo desatualizado (`--check`); `2` com entrada ausente ou inválida.

## Diagnósticos

`diagnostics` traz contagem esperada × declarada × registrada, declarações e registros duplicados, comandos declarados sem registro, registrados sem declaração (os internos ficam marcados), registros não resolvidos, comandos sem classificação, regras órfãs, rótulos e traduções ausentes e rótulos saneados.

O catálogo guarda a linha de cada registro em `src/`. Por isso, qualquer mudança na extensão que desloque essas linhas exige `npm run generate`; a CI (`.github/workflows/node-ci.yml`) roda `npm test` e `npm run check`. A comparação ignora só a diferença entre LF e CRLF.

Ao trocar a versão da extensão, as regras deixam de bater com a versão lida. Todas as ações ficam indisponíveis e aparece o aviso `rules-version-mismatch` até que as regras sejam revisadas e `reviewedFor` seja atualizado. Esse campo atesta a revisão: compare as ações entre as duas versões e corrija a classificação antes de trocar o número. As revisões da 1.2.5, da 1.2.6, da 1.2.7 e da 1.3.0 foram feitas por agente e aguardam a conferência de Otávio.

## Arquivos

| Caminho | Conteúdo |
| --- | --- |
| `catalog/home-actions.v1.json` | Catálogo gerado para a extensão 1.3.0 |
| `schema/home-actions.v1.schema.json` | JSON Schema (2020-12); campos além do mínimo são opcionais |
| `src/validate.js` | Validador do contrato mínimo, que avisa quando a versão do esquema é incompatível |
| `src/hubContract.js` | Contrato real do MCP Hub nos dois layouts (diretório histórico e fila isolada `C2F_HUB_QUEUE_DIR`) comparado com a observação da extensão |
| `examples/` | Catálogo mínimo da REQ-111 e eventos sintéticos do Hub (`hub/synthetic-events.json` e `hub/synthetic-isolated-queue.json`) |
| `docs/POLITICAS.md` | Análise das políticas independentes de `vscode` e divergências encontradas |
