---
id: "BATCH-135"
title: "Painel VS Code · Confirmação obrigatória para operações remotas"
status: "ready-for-review"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Exigir confirmação explícita no painel VS Code para project:update-all, project:sync-core e ações de impacto remoto SSH."
summary_medium: "Exigir confirmação explícita no painel VS Code para project:update-all, project:sync-core e ações de impacto remoto SSH.\nReserva de lote da Onda 5; executar após fechamento da Onda 4."
request: "REQ-133"
---

# BATCH-135 · Painel VS Code · Confirmação obrigatória para operações remotas

[REQ-133](../../human-requests/melhorias-p0/req-133.md) · [Guia da Onda 5](../../human-requests/melhorias-p0/README.md). Implementado pelo Executor A em 23/12/2026, com parecer favorável com ressalvas na rodada 2. Commit `bb41a01`. A CI Python não roda a suíte da extensão. Homologação humana pendente.

- [x] Confirmar base publicada pós-Onda 4 e rodar preflight.
- [x] Implementar confirmações de `project:update-all`, `project:sync-core` e alvos remotos SSH + compilar `out/`.
- [x] Provar em suíte isolada com `processGuard.cjs` e atualizar guias PT/EN.
- [x] Obter revisão independente de D.
- [ ] Homologação humana. Só Otávio homologa.

## Rodada 1 · Executor A · 23/12/2026

Base `0c704cb`, categoria B. Nenhum comando do Core, SSH, Docker ou deploy foi executado.

### Como funciona

- `coreCliRequest` (`src/providers/coreCli.ts`) anexa a conferência aos comandos que gravam em um ambiente. Os botões não a pedem nem conseguem trocá-la.
- `confirmReview` (`src/providers/commandRunner.ts`) mostra os dados, exige `acknowledged === true` e relê o `environment.json` do Core. Qualquer diferença recusa o início. Depois, a exclusividade é conferida de novo.
- `actionFormPanel.ts` valida a resposta no lado da extensão. Mostra o aviso de alvo remoto em texto, com borda, antes dos campos.

### Pontos de entrada

Paleta, árvore e menus chamam os mesmos comandos registrados. Não há atalho de teclado, e nenhum comando do painel chama outro da tabela.

| Entrada | Antes | Agora |
| --- | --- | --- |
| `projects.updateAllTarget`, `updateAllWithSelect` | 1 clique | Confirmação com origem, Core, destino, transporte e manutenção |
| `projects.syncCoreTarget` | 1 clique | Confirmação |
| `projects.syncFilesTarget` | Confirmação | Mesmo fluxo, com aviso de alvo remoto |
| `manager.cssRebuild` | 1 clique | Confirmação |
| `manager.updateAll` | 1 clique | Confirmação com os destinos possíveis, sem prometer qual será usado |
| `projects.deployTarget`, `deployWithSelect`, `deployOther` | Confirmação sem destino | Mostra o site e a pasta, e relê ao despachar |
| `ai.syncAllRepos` | 1 clique, sem exclusividade | Confirmação com os repositórios lidos do script, e exclusivo |
| `mddHub.syncRemoteSkills`, clique manual | 1 clique | Confirmação com matriz, pasta e domínio |
| Skills remotas com `autoSyncSkills: auto` | Automático | Igual: opção ligada pelo operador |
| `manager.syncResources` | 1 clique | Igual: só altera arquivos do Core neste computador |
| `ai.sync`, `ai.syncSkills`, `ai.validateSkills`, `sdd.runGardening`, `manager.cssAudit` | 1 clique | Igual: só leem |
| Ações customizadas, truncar log, release e choques | Confirmação | Igual |

### Decisões

1. Remoto é SSH com `local` diferente do booleano `true`, embora o Core aceite o texto `"true"`. O mesmo aviso vale para deploy e atualização por API em site sem `local: true`.
2. `--confirmar-remoto` segue como antes: só em `project:update-all` de VM com `local: true`. Em servidor remoto ele não vai. Lido no Core (`CssRebuildCommand.php`, `AssetsPublishCommand.php`): sem a opção, CSS e assets são recusados depois de arquivos e banco já gravados. O formulário avisa. Exceção: com `"true"` em texto, o próprio Core autoriza essas etapas.
3. `manager:update-all`: o painel segue a ordem do `CoreTransportResolver` (SSH, Docker, API; projeto alvo, depois `devEnvironment`) e não consulta o Docker. Destino SSH inválido é recusado.
4. `project:update-all` mostra `target` e `path_tests` quando são pastas diferentes: os arquivos vão para a primeira, e a manutenção usa a segunda.
5. Destino desconhecido é recusado. Um ID digitado sem `environment.json` não inicia mais deploy nem atualização.
6. Corrigidos em `actionFormPanel.ts`: `"false"` e `[]` contavam como caixa marcada, e `values: null` gerava exceção.

### Provas

| Verificação | Resultado |
| --- | --- |
| Suíte completa com a trava, antes | 394: 392 aprovados, 0 falhas, 2 pulados |
| Suíte completa com a trava, depois | 414: 412 aprovados, 0 falhas, 2 pulados; nenhum processo recusado |
| Mutações em cópia | 27 de 27 aplicadas foram detectadas. Uma 28ª não foi aplicada, porque o trecho mudou |
| `out/` contra compilação limpa de `src/` | 52 arquivos `.js` iguais |

Os 2 pulados são os mesmos de antes e exigem PHP e shells reais. A suíte cobre cancelar, fechar a aba, caixa não marcada, valores falsos, envio nulo, envio duplo, dois cliques, outro comando em execução, host trocado, `local` que vira `false`, projeto removido e HTML no destino.

### Ressalvas

- Sem prova em janela real do VS Code, nem em Linux e macOS.
- As regras de destino foram lidas do Core vizinho. Uma mudança lá exige rever `projectEnvironmentPolicy.ts`.
- Entre a releitura e a leitura feita pelo próprio Core há um intervalo que o painel não controla.
- Em SSH, `css:rebuild` pode usar o `.env` da pasta local do projeto, se existir. O formulário avisa, mas não confere o arquivo.
- O formulário de `ai.syncAllRepos` depende do formato da lista em `scripts/sync-all-repos.ps1`. Se não a reconhecer, recusa.
- `ai.syncAllRepos` continua em shell. O comando do Core segue por PHP direto.

## Rodada 2 · Executor A · 23/12/2026

Parecer da rodada 1: favorável com ressalvas, sem impeditivos. A leitura de `--confirmar-remoto` (decisão 2) foi confirmada pela coordenação.

| Achado | Correção |
| --- | --- |
| M1: `css:rebuild` com destino e recusa errados | Confirmado em `CssRebuildCommand.php:101-145`. O formulário mostra a pasta do `.env` que define o banco e o servidor como não usado. Sem `local: true`, avisa que o Core vai recusar. O alerta não fala mais em gravar no servidor |
| M2: lista de repositórios incompleta | `parseDistributionTargets` lê só o bloco `$Targets`, ignora comentários e recusa se sobrar qualquer entrada não reconhecida, ou se houver outro `$Targets =` ou `$Targets +=` no script |
| B1: texto do ID digitado | PT e EN dizem que o projeto precisa estar no `environment.json` do Core. O texto saiu do código e foi para o catálogo |
| B2: CSS recusado em pasta local sem a marca | `project:update-all` avisa também nesse caso. Em pasta local só o CSS é recusado; em SSH, CSS e assets |
| B3: ordem de `request.review ?? review` | A escolha deixou de existir: a conferência só chega dentro do pedido |

O Core aceita `"local": "true"` em texto e não recusa essas etapas. Nesse caso, o aviso de alvo remoto continua em SSH, sem o aviso de recusa.

`ai.syncAllRepos` passou a rodar com a pasta da matriz como diretório. O script calcula os caminhos pela própria localização.

| Verificação | Resultado |
| --- | --- |
| Suíte completa com a trava | 416: 414 aprovados, 0 falhas, 2 pulados; nenhum processo recusado |
| Mutações em cópia, refeitas | 33 de 33 detectadas |
| `out/` contra compilação limpa de `src/` | 52 arquivos `.js` iguais |

As ressalvas da rodada 1 continuam. A da lista de `sync-all-repos.ps1` agora é recusa em qualquer entrada não reconhecida dentro do bloco, com os limites da N1 abaixo.

### Parecer da rodada 2 · Revisor Independente

**Favorável com ressalvas, sem impeditivos.** Homologação humana pendente.

| Verificação do Revisor, em cópia | Resultado |
| --- | --- |
| Suíte | 416: 411 aprovados, 0 falhas, 5 pulados (3 por falta da `.venv-mdd` e do Core ao lado da cópia) |
| Casos próprios | 204 de 204 |
| Mutações | 38 de 39 detectadas |
| `out/` contra compilação limpa | 52 `.js` e 52 `.js.map` iguais |

Ressalvas, tratadas só em texto, sem mudar código nem testes:

- **N1:** outras formas de escrever `sync-all-repos.ps1` passam sem recusa e podem deixar a lista do formulário errada: `$script:Targets`, `${Targets}`, `$Targets[0] =`, `Set-Variable`, concatenação após o fechamento da lista, `$RepositoriesRoot` redefinido e `<#` dentro de comentário de linha. O script versionado hoje não usa nenhuma delas.
- **N2:** os guias PT e EN agora explicam que, com `"true"` em texto, o Core executa CSS e assets, embora o painel mostre alvo remoto.
- **N3:** falta teste do diretório de trabalho de `ai.syncAllRepos`. Sem efeito prático, porque o script não depende dele.
