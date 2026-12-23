---
id: "BATCH-144"
title: "Catálogo devtools-catalog para v1.2.5, endurecimento da Node CI e atualização dos READMEs e CHANGELOG"
status: "ready-for-review"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Catálogo 1.2.5, Node CI ampliada e README/CHANGELOG atualizados. Revisão favorável e CI verde; falta a homologação."
summary_medium: "REQ-142 (Onda 8) implementada e provada em clones limpos no Windows e no Linux.\nPreserva intactos vscode-extension/src/ e vscode-extension/package.json (conn2flow-tools-1.2.5.vsix)."
request: "REQ-142"
---

# BATCH-144 · Catálogo `devtools-catalog` (`v1.2.5`), Node CI e READMEs/CHANGELOG

[REQ-142](../../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/req-142.md) · [Guia da Onda 8](../../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/README.md).

Executado em 23/12/2026 pelo Executor E, a partir de `81618d5`. Sem commit: o commit é de outro agente.

## Live Todo List

- [x] Confirmar base da Onda 8 após commit de abertura (Fase 0).
- [x] Revisar `tools/devtools-catalog` para `v1.2.5`, corrigir as 2 falhas antigas da suíte e validar `npm test` + `npm run check` com 0 falhas.
- [x] Corrigir `vscode-extension/test/memoryScope.test.cjs` com `fs.realpathSync.native` (sem tocar em `src/` ou `package.json`).
- [x] Atualizar `.github/workflows/node-ci.yml` (`paths`, actions, `devtools-catalog` e `check-pre-tool-guard.test.cjs`).
- [x] Atualizar `README.md`, `README-PT-BR.md` e `CHANGELOG.md` para `v1.2.5` e `50` skills canônicas.
- [x] Corrigir os achados da rodada 1 da revisão independente (favorável com ressalvas).
- [x] Revisão independente: parecer favorável na rodada 2.
- [x] Node CI 6/6 verde em Ubuntu e Windows, em `0bb1b9b`: [Node CI 51443531996](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51443531996). Também verde em `ad7da8e`: [Node CI 51446290963](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51446290963).
- [ ] Conferência da classificação das ações por Otávio (ver abaixo).
- [ ] Homologação humana (Otávio).

## As falhas da suíte do catálogo

| Teste | Causa | Correção |
| --- | --- | --- |
| "políticas independentes de vscode" (antiga) | Desde `9775a54` (REQ-118), `agentPromptPolicy` também importa `memoryScopePolicy`. O teste ainda exigia só `path` | Lista atualizada. O teste agora segue os imports de cada política e reprova se algum módulo da cadeia usar `vscode` |
| "catálogo gravado está em dia" (antiga) | O catálogo guarda a linha de cada registro em `src/` e não foi regerado quando a extensão mudou em `9775a54`. Nenhuma CI avisava | Catálogo regerado, e a CI passa a conferi-lo |
| O mesmo teste, em clone Windows | Com `core.autocrlf=true`, o catálogo chega em CRLF e é comparado com texto em LF. A falha anterior escondia esta | A comparação ignora só a diferença entre LF e CRLF. Não precisou de `.gitattributes` |
| "compatibilidade com o leitor da Frente F" (não contada antes) | Só roda com o repositório vizinho `conn2flow-home`, cujo leitor trocou o campo `available` por `disponivel` | Teste ajustado ao campo atual. Sem o vizinho, é pulado com o motivo escrito |

As outras duas falhas vistas com a 1.2.5 vinham só do número da versão.

## Revisão das ações para a 1.2.5

**Feita por agente, por leitura do código. Aguarda a conferência de Otávio**, porque `reviewedFor` atesta essa revisão. Comparei `87cbd53` (1.2.4) com a 1.2.5 e reli os 101 comandos e o código que cada um chama. São os mesmos 101 comandos; nenhum entrou nem saiu.

Mudaram de classificação:

| Ação `conn2flow.*` | Antes | Depois | Motivo |
| --- | --- | --- | --- |
| `manager.updateAll` | efeito `local`; extensão não confirma | efeito `unknown`; formulário | O destino vem do `environment.json` e pode ser servidor SSH ou site por API. `local` já era otimista na 1.2.4 |
| `manager.cssRebuild` | `unknown`; não confirma | `unknown`; formulário | REQ-133 |
| `projects.syncCoreTarget`, `projects.syncFilesTarget` | `unknown`; não confirma | `unknown`; formulário | REQ-133 |
| `projects.updateAllTarget`, `projects.updateAllWithSelect` | `unknown`; só o argumento remoto | `unknown`; formulário | REQ-133. O argumento nunca foi confirmação do operador |
| `ai.syncAllRepos` | `local`; não confirma | `local`; formulário | REQ-133 |
| `mddHub.syncRemoteSkills` | `local`; só Workspace Trust; `confirmation: false` | `local`; formulário; `confirmation: true` | REQ-133. Confiança na pasta não é confirmação |
| `projects.listConflicts` | `unknown`; modal | `unknown`; escolha em lista | Correção: só a mesclagem abre modal. Sobrescrever e manter seguem direto, também na 1.2.4 |
| `release.manager`, `release.installer` | `local`; escolha em lista | `local`; não confirma | Correção da rodada 2: o formulário não tem caixa de confirmação, e o rascunho é salvo antes de ele abrir. O consumidor continua obrigado a confirmar |

Só o texto de evidência mudou, sem mudar a classificação: `projects.deployTarget`, `deployWithSelect` e `deployOther` (o formulário mostra origem e site); `projects.cloneRepository` (Git direto, sem terminal); `release.executeManager` e `release.executeInstaller`; `mdd.initProject` (recusa projeto só com `sdd/`); `sdd.createGardeningRequest`; e, na rodada 2, `ai.sync`, `ai.syncSkills`, `ai.validateSkills`, `sdd.runGardening`, `manager.syncResources` e `manager.cssAudit`. Em cinco ações mudou só o rótulo, que vem da extensão.

| Total | 1.2.4 | 1.2.5 |
| --- | --- | --- |
| Efeito `read` / `local` / `remote` / `unknown` | 41 / 48 / 5 / 7 | 41 / 47 / 5 / 8 |
| `data-read` / `editor-ui` / `future-adapter` | 19 / 16 / 66 | 19 / 16 / 66 |
| Disponíveis | 15 | 15, as mesmas |

Nenhuma ação que grava ficou `data-read`: as 19 são de leitura, e um teste novo trava isso. O mesmo teste exige formulário e `unknown` ou `remote` nos comandos do Core e de projetos da REQ-133. Em cópia, quatro mutações (efeito, confirmação, base de reuso e import de `vscode`) foram detectadas.

**Ponto para decisão:** `release.manager` e `release.installer` seguem `local`, como fixa o contrato mínimo da REQ-111. O formulário deles, porém, tem "salvar e executar", que publica depois do gate e do modal final. As duas ações exigem confirmação e estão indisponíveis. Trocar para `remote` muda o contrato: a decisão vai ao Master.

## Node CI

| Action | Antes | Agora | Última release | Runtime no `action.yml` de `v7` |
| --- | --- | --- | --- | --- |
| [actions/checkout](https://github.com/actions/checkout/releases) | v4 | v7 | v7.0.1, 20/07/2026 | `node24` |
| [actions/setup-node](https://github.com/actions/setup-node/releases) | v4 | v7 | v7.2.0, 02/12/2026 | `node24` |
| [actions/setup-python](https://github.com/actions/setup-python/releases) | v5 | v7 | v7.1.0, 22/10/2026 | `node24` |

Fonte: API do GitHub (`gh api`), em 23/12/2026. Em cada uma, `v7` aponta para a última release. O checkout v7 bloqueia o código de fork em `pull_request_target` e `workflow_run`, e o setup-python v7 retirou `pip-install`; o workflow não usa nenhum dos dois.

- **Caminhos novos** em `push` e `pull_request`: `tools/**`, `.claude/hooks/**`, `.claude/settings.json`, `.gemini/hooks.json` e `.codex/hooks.json`. O `settings.json` não estava na REQ: entrou por decisão da coordenação, porque registra a trava da REQ-140 e `check-agent-rules.cjs` o examina.
- **`scripts-tests`** ganhou três passos com `!cancelled()`: o teste da trava `PreToolUse` e, no catálogo, `npm test` e `npm run check`. O catálogo não tem dependências, então dispensa `npm ci`.
- **`timeout-minutes` do job: 10 → 20** (ajustado na REQ-140, cuja suíte tem limite próprio de 8 minutos). Com 10, o job poderia cair antes de o limite por arquivo dizer qual travou.
- **O contorno de `TEMP`/`TMP` saiu** do job da extensão: a suíte inteira passa com nome curto.
- `mdd-python.yml` não foi alterado e segue com `checkout@v4`, `setup-python@v5` e `setup-node@v4`.

## Evidências

Clones limpos com estas mudanças, Node 22.24.0, limite de 4 núcleos na suíte da extensão. Windows com `core.autocrlf=true`; Linux no WSL.

| Prova (aprovados/falhas/pulados) | Windows | Linux |
| --- | --- | --- |
| Catálogo, `npm test` | 28 / 0 / 1 | 28 / 0 / 1 |
| Catálogo, `npm run check` | saída 0 | saída 0 |
| `memoryScope.test.cjs`, `TEMP` em nome curto 8.3 | 28 / 0 / 0; antes da correção, 25 / 3 / 0 | — |
| `memoryScope.test.cjs`, pasta temporária com `INJ` no nome | 28 / 0 / 0; antes, 26 / 2 / 0 | 28 / 0 / 0 |
| `check-pre-tool-guard.test.cjs` (REQ-140), na versão da árvore em 23/12 | 19 / 0 / 1 | 13 / 0 / 0 |
| Suíte da extensão; no Windows, `TEMP` curto e sem o contorno | 413 / 0 / 3 (rodada 1); 411 / 0 / 5 sem `.venv-mdd` (rodada 2) | 411 / 0 / 5 (rodada 1) |

- Na árvore principal, com o `conn2flow-home` ao lado, o catálogo dá 29 / 0 / 0 (Node 24).
- `actionlint` 1.7.12 sem achados (sem `shellcheck`), na rodada 1. Na rodada 2 só entrou um caminho nos filtros; conferi que o YAML abre e que os dois filtros são iguais. `check-public-paths.cjs` e `check-agent-rules.cjs`: saída 0.
- READMEs: 50 pastas com `SKILL.md` em `.gemini/skills/`. `gh release list` não mostra nenhuma release, então o passo de instalação ensina a gerar o pacote. Os três comandos foram executados no clone Windows e criaram o `conn2flow-tools-1.2.5.vsix` com a versão intacta.
- `vscode-extension/src/`, `package.json` e os `.vsix` da árvore principal não foram tocados.

## Revisão independente

**Rodada 1 (23/12/2026): favorável com ressalvas, sem bloqueio.** Conferi cada achado antes de corrigir; todos procedem.

| Achado | O que mudou na rodada 2 |
| --- | --- |
| M1. Evidência errada de `ai.validateSkills` e `sdd.runGardening` | No Core, `ai:sync` só lê e valida, e `ai:prune-memories` só mede e avisa. Textos corrigidos nas regras e em `POLITICAS.md`; as ações seguem `local` e indisponíveis. Reli também os outros comandos do Core citados: `manager.syncResources` publica assets em `dist/` local e `manager.cssAudit` lê dentro do servidor em projeto SSH, e as evidências agora dizem isso |
| M2. `release.manager` e `release.installer` com `quick-pick` | Agora `none`, com a explicação em `notes`. `confirmation: true` e `local` mantidos |
| M3. `.claude/settings.json` fora dos `paths` | Incluído nos dois filtros |
| B1. `memoryScope` falha se a pasta temporária contém `INJ` | Os dois testes tiram `base` do comando antes de comparar. Com `INJ` no caminho passam, e duas mutações que levam texto do `CURRENT.md` ao comando são detectadas: uma pelo teste 23, a outra pelos testes 22, 23 e 24 |
| B2. Abertura do CHANGELOG generalizava | Restrita à lista de comandos; diz que outros, como a sincronização de recursos, seguem sem formulário |
| B3. Confirmações sem trava em teste | Teste novo com a lista fechada das 29 ações e a forma de confirmação de cada uma. Cinco mutações detectadas. `POLITICAS.md` diz que ele confere a regra curada, não o código da extensão |
| B4. 23 / 5 antes da correção do `memoryScope` | Remedido quatro vezes: 25 / 3, como o revisor. Não reproduzi o 23 / 5 nem sei a causa; o número foi corrigido |

**Rodada 2 (23/12/2026): parecer favorável, sem bloqueio** (Revisor D2).

- Os sete achados foram corrigidos.
- Catálogo 28 / 0 / 1 em Windows e WSL; mutações detectadas.
- Não verificado: `actionlint`, `check-public-paths`, `check-agent-rules` e os links dos READMEs, porque o modo automático negou o bloco de comandos do revisor na rodada 1 (os dois verificadores rodam no portão do commit), e a CI publicada.
- CI publicada e homologação ficam abertas.

## Limitações

- O workflow depende de `scripts/tests/check-pre-tool-guard.test.cjs`, da REQ-140, publicado antes dele em `b3c9e8a`.
- Os efeitos dos comandos do Core foram lidos no Core local em 23/12/2026. O catálogo não percebe se ele mudar.
- A revisão das ações é leitura estática: nenhum comando foi executado em uma janela do VS Code.
- Qualquer mudança em `vscode-extension/src/` que desloque os registros reprova a CI até alguém rodar `npm run generate` no catálogo.
- O guia de publicação do Marketplace, fora deste escopo, ainda cita a 1.2.0.
- Pendência fora do escopo: `docs/pt-br/` e `docs/en/` ainda citam 48 skills.

## CI publicada · 23/12/2026

Commit `0bb1b9b`, tentativa 1: [Node CI 51443531996](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51443531996) com 6 de 6 jobs verdes, já com as actions v7, e [MDD Python 51443532146](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51443532146) com 4 de 4. Catálogo com 28 / 0 / 1 e extensão com 413 / 0 / 3 no Windows e 411 / 0 / 5 no Ubuntu. Retorno: [REP-039](../../reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md).
