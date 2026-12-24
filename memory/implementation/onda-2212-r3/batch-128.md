---
id: "BATCH-128"
title: "Painel VS Code · isolamento, alvo e instruções"
status: "ready-for-review"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Impedir execução involuntária de testes externos, validar o projeto selecionado e atualizar os guias do painel."
summary_medium: "Impedir execução involuntária de testes externos, validar o projeto selecionado e atualizar os guias do painel.\nTerceira onda de 22/12 com revisão individual e retorno consolidado."
request: "REQ-126"
branch: "main"
category: "B"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-128 · Painel VS Code · isolamento, alvo e instruções

[REQ-126](../../human-requests/onda-2212-r3/req-126.md) · [Guia](../../human-requests/onda-2212-r3/README.md). Aprovada por Otávio em 22/12/2026, em execução.

- [x] Registrar autorização, responsável, preflight e isolamento. Otávio aprovou a REQ-126 em 22/12/2026. Responsável: A (Opus 5.6 Medium); revisão: D (Opus 5.6 Medium). Preflight r1-t1 com código 0, sem erros nem avisos ([log](../../raw/active/onda-2212-r3/coordenacao/preflight-req-126-r1-t1.log)). Estado inicial: main em b33b93d2edf2c16366c0f880afcc45d2bed1dbc4, stage e stash vazios, 1425 entradas em git status -uall, 15 exclusões pendentes preservadas ([fotografia](../../raw/active/onda-2212-r3/coordenacao/manifest-sha256.txt)). Isolamento das suítes: ainda não comprovado; o responsável audita antes de qualquer execução.
- [x] Provar antes/depois, reter roteiros e logs por tentativa.
- [x] Registrar resultados, parecer independente e revalidação.
- [x] Consolidar limitações e testes manuais para o fim.

> Nota de 24/12/2026 (REQ-143): 2 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/onda-2212-r3/coordenacao/preflight-req-126-r1-t1.log`, SHA-256 `d31e24d51a65578e27202ecbf98f269429013235af89604da5ec7763b5d0c20d`. O que provava: preflight da REQ-126 com código 0, sem erros nem avisos.
> - `memory/raw/active/onda-2212-r3/coordenacao/manifest-sha256.txt`, SHA-256 `9c0f3e3f0ebf55e6ed53fed5e0a07a6cf07702cb4dabb57b4f836c9cd636b458`. O que provava: fotografia inicial da árvore, com o SHA-256 de 3.845 arquivos.

## Rodada 1 · A · 22/12/2026

Implementado, aguardando revisão de D. Logs e roteiros em [batch-128](../../raw/active/onda-2212-r3/batch-128/).

### Auditoria da suíte, antes de executar

| Teste | Processo que iniciava | Situação agora |
| --- | --- | --- |
| `releaseArguments` | PHP real; cópia do CLI do Core ao lado, até um `release.sh` falso; PowerShell e Bash reais | Nenhum processo. Confere arquivo, pasta e argumentos da tarefa interceptada |
| `cloneRepositories` | Git real em pasta temporária; Node no papel de Git; `taskkill` do próprio filho | Mantido, com regra restrita. Só repositório em disco ou servidor em `127.0.0.1` |
| `mddHubPolicy` | Hub TypeScript em Node. Por leitura, ao iniciar ele só registra as ferramentas e lê a entrada | Mantido, com a trava carregada dentro do Hub |
| `mddHub121` | Python da `.venv-mdd` (um texto) e `mdd bootstrap --list-domains`, que só lê | Mantido, com esses argumentos e nenhum outro |
| `releaseVersionSource` | Nenhum. Lê o `InstallerGuard.php` do Core ao lado, se existir | Mantido |
| Demais | Nenhum. Os que carregam a extensão simulam `child_process` | Com a trava |

O Git usa o `sh` interno dele ao clonar de um caminho local. É parte do Git, sem janela nem interação.

### Entrega

1. **Trava central** (`test/support/processGuard.cjs`). Recusa todo processo fora de três regras: Git no temporário, Hub e Python da matriz. PHP, shells, `gh`, `ssh`, Docker e o CLI do Core não têm regra. Está na primeira linha de cada teste e também no `npm test`. Uma recusa reprova o arquivo, mesmo se o código engolir o erro. Também bloqueia transporte remoto do Git e ignora a configuração Git do operador.
2. **Release e choques.** Dois Cores possíveis são recusados, em PT e EN, antes de consultar Git, GitHub ou CLI. O Core escolhido no início vale até o fim. Choques também recusam lista de projetos de outro Core e PHP ausente, e passam a usar o PHP pelo caminho absoluto.
3. **Rascunho de release preso ao Core em que foi preparado.** A confirmação final mostra a pasta. Rascunhos salvos por versão anterior precisam ser preparados de novo.
4. **`project:sync-files` com confirmação.** Mostra origem, destino, se o servidor está marcado como local e o efeito. Cancelar, fechar ou não marcar a caixa não despacha nada. Destino ausente, inválido ou alterado durante a confirmação é recusado. O destino segue a regra dos scripts do Core, conferida por leitura.
5. **Exclusividade.** Um comando exclusivo podia começar enquanto a confirmação de outro estava aberta, e os dois rodariam juntos. Agora há nova conferência depois da confirmação, também no deploy.
6. **Rótulo.** O número só existia em `package.nls.pt-br.json`; o inglês já dizia "Validate Skills". Agora é "Validar Skills (ai:sync)", com o mesmo ID. Por leitura do Core, `ai:sync` só confere os kits e não altera arquivos.
7. **Guias PT/EN e CHANGELOG** atualizados. Os guias declaravam a versão 1.2.0, e o manifesto está em 1.2.4; o número saiu dos guias.

### O que `project:sync-files` faz de fato

Usa comparação por conteúdo e sobrescreve arquivos do destino, mesmo os mais novos. Inclui `contents/`, remove migrações do projeto que saíram da origem, envia `gestor-distribuido` se existir e grava versões de assets na origem. Com `deploy_mode: ssh`, escreve no servidor, local ou não.

`project:update-all` chama o mesmo script e **continua sem confirmação**, assim como `project:sync-core`. Está fora do texto da REQ. Nenhum outro comando do painel chega a `project:sync-files`.

### Provas

| Verificação | Código anterior | Código novo |
| --- | --- | --- |
| Dublê de PHP chamado por 2 testes do release, com Core sintético ao lado (`r1-t1-defeito-suite-anterior`) | 58 chamadas, apesar de `MDD_TEST_NO_PHP=1` | |
| Suíte completa, com Core sintético ao lado (`r1-t3-suite-com-core-vizinho`) | | 391: 389 aprovados, 0 falhas, 2 pulados; 0 chamadas a dublês; sentinela intacta |
| Suíte completa, sem Core e sem `.venv-mdd` (`r1-t1-suite-sem-core-sem-venv`) | | 391: 386 aprovados, 0 falhas, 5 pulados; 0 chamadas |
| Teste intruso que chama PHP e Bash e engole o erro (`r1-t1-intruso-com-trava`) | | 2 recusas, arquivo reprovado, 0 chamadas |
| Testes novos de `coreCli` (`r1-t1-testes-novos-codigo-anterior`, `r1-t1-coreCli`) | falham os de confirmação, ambiguidade, rascunho e rótulo | 106 de 106 |
| Mutações em cópia (`r1-t2-mutacoes`) | | 29 de 29 detectadas |
| `out/` contra compilação na cópia | | igual |

As 15 chamadas da REQ-123 seguem cobertas nos 5 cenários de terminal. Só `project:sync-files` mudou, com a confirmação.

### Tentativas que falharam, com log preservado

- `r1-t1-mutacoes.log`: 26 de 29. Duas lacunas eram dos testes, que ganharam asserções. A terceira mutação não mudava o comportamento e foi refeita.
- `r1-t2-suite-com-core-vizinho.log`: 1 falha. Rodei a suíte na mesma cópia em que as mutações ainda rodavam. Erro meu; a repetição isolada passou.

### `cmd` e AutoRun do operador

O coordenador avisou que o `cmd /c` desta máquina executa um script do perfil do operador. Conferi testes, roteiros, logs e os comandos que executei: **não ocorreu na rodada 1**.

- Nenhum teste, roteiro ou comando meu chamou `cmd`. `cmd.exe` e `shell: true` só aparecem em casos que a trava recusa antes de criar o processo, com alvos inexistentes. O aviso `DEP0190` nos logs vem dessa tentativa recusada.
- O TypeScript foi chamado pelo `node`, sem `npm` nem `.cmd`.
- Mesmo sem a trava, o Node 24.21.0 e o npm instalado usam `cmd /d /s /c`, que ignora o AutoRun ([log](../../raw/active/onda-2212-r3/batch-128/r1-t1-cmd-autorun.log)). As únicas execuções de `cmd` foram essa sonda, feita duas vezes (só a segunda tem log), com `/d` e só `echo`.
- No roteiro manual, `code` é um `.cmd` e pode acionar o AutoRun, como em qualquer uso normal do operador.

### Limites

- **`npm test` não foi executado na árvore real**, por regra da onda. O mesmo comando de teste passou na cópia com um Core sintético ao lado.
- Pulados sempre, e visíveis: cadeia completa até o `release.sh` e `quoteShellArg` em shells reais. No lugar há a conferência do texto exato entregue ao PHP e um modelo das regras de leitura do Bash e do PowerShell 5.1. O modelo não substitui o shell.
- A trava age no Node. Não enxerga o que um processo permitido, como Git ou Python, inicia por conta própria.
- Sem prova em janela real do VS Code. Linux e macOS não testados.
- Comandos em terminal, como Docker, logs da VM e ações customizadas, ainda usam a pasta do primeiro Core encontrado.
- O destino mostrado considera `C2F_PROJECT_TRANSPORT` do ambiente do VS Code, não a de `terminal.integrated.env`.

### Aprendizados e sugestões para skills

- `project-validation`: variável como `MDD_TEST_NO_PHP` só protege se o teste a consultar. Exigir trava que recuse por padrão e prova com dublês no PATH e Core sentinela.
- `project-validation`: não rodar mutações e suíte na mesma cópia ao mesmo tempo.
- `c2f-project-pipeline-and-tasks`: registrar que `project:sync-files` pode escrever em servidor não local e sobrescreve arquivos mais novos.
- Painel: avaliar em nova REQ a confirmação de `project:update-all` e `project:sync-core`. O item "Validar e Sincronizar Skills" da árvore também executa `ai:sync`, que não sincroniza.

### Roteiro manual para Otávio

Revisto na rodada 2. Nenhum passo faz deploy, release ou sincronização. Abra os comandos só pela paleta (`Ctrl+Shift+P`), com o nome exato: na árvore do painel, itens vizinhos como "Atualizar Projeto Alvo" começam sem confirmação.

Os nomes abaixo são os do VS Code em português; em inglês estão entre parênteses. Feche antes as janelas do VS Code que usam esse workspace. No PowerShell:

```powershell
code --new-window --extensionDevelopmentPath="$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace\vscode-extension" "$env:USERPROFILE\OneDrive\Documentos\Conn2Flow\workspaces\conn2flow.code-workspace"
```

1. **Versão em uso.** O título da janela deve conter `[Host de Desenvolvimento de Extensão]` (`[Extension Development Host]`). Na paleta, digite `Validar Skills` (`Validate Skills`). Esperado: `Validar Skills (ai:sync)`, sem número; em inglês o rótulo não mudou, e vale só o título da janela. **Se aparecer "36" ou faltar o texto no título, pare aqui**: é a extensão antiga, que sincroniza sem perguntar.
2. **Validação.** Execute esse comando. Ele só lê. Esperado: resultado da conferência dos kits no painel de terminal, sem janela "Abrir com". Pode terminar em falha se faltar alguma skill; isso é resultado da conferência.
3. **Sincronizar, só até o formulário.** Execute `Sync Arquivos -> Ambiente de Testes` (`Sync Files to Test Environment`). Esperado: formulário com origem, destino, tipo de destino e efeito do projeto alvo atual. **NÃO marque a caixa nem clique em Executar.** Clique em Cancelar. Esperado: nenhuma tarefa começa no terminal. Uma mensagem de destino ausente ou inválido, ou de mais de um Core, também é recusa correta: anote o texto e siga.
4. **Fechar a aba.** Repita o passo 3 e, em vez de Cancelar, feche a aba do formulário. Esperado: nenhuma tarefa começa.
5. **Dois Cores.** Feche a janela. O bloco abaixo cria pastas de teste vazias na pasta temporária e abre outra janela com elas:

```powershell
$t = Join-Path $env:TEMP 'c2f-dois-cores'
foreach ($n in 'a','b') { New-Item -ItemType Directory -Force "$t\$n\conn2flow\cli", "$t\$n\projeto" | Out-Null; New-Item -ItemType File -Force "$t\$n\conn2flow\cli\c2f.php" | Out-Null }
code --new-window --extensionDevelopmentPath="$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace\vscode-extension" "$t\a\projeto" "$t\b\projeto"
```

   Confie nas pastas, se o VS Code perguntar. Execute `Verificar Permissão de Release` (`Verify Release Permission`). Esperado: mensagem de mais de um Core, com os dois caminhos terminados em `a\conn2flow` e `b\conn2flow`, e nada mais. Feche a janela; as pastas temporárias podem ficar.

## Rodada 2 · A · 22/12/2026

**Parecer de D sobre a rodada 1: favorável com ressalvas, sem bloqueio.** Evidências em [revisao](../../raw/active/onda-2212-r3/revisao/). D não reproduziu os testes que dependem do Hub compilado e da `.venv-mdd`: na cópia dele, a suíte teve 6 pulos. Esses testes só têm a execução do autor.

| Achado | Correção |
| --- | --- |
| 126-1: trava contornável de propósito | Recusa `process.binding` e qualquer `Worker`. O Git permitido é só o do PATH no início, por caminho absoluto; outro programa chamado `git` é recusado |
| 126-2: teste novo rodado direto, sem a primeira linha, fica desprotegido | Declarado como limite. O teste `todo arquivo de teste carrega a trava` reprova a suíte nesse caso, mas não impede o arquivo avulso de rodar |
| 126-3: duas mutações sobreviventes | Dois testes novos: o rascunho salvo guarda o Core, ao abrir e ao enviar o formulário, e só vale nele; o link do GitHub Actions é o do Core aberto |
| 126-4: `confirmationSatisfied` pularia o formulário | Com `review`, o formulário aparece sempre. Nenhum comando atual combinava os dois. Teste novo |

### Limites da trava

Ela evita acidente. **Não é sandbox contra código hostil.**

- Com `permit('git')`, usado só em `cloneRepositories`, um `clone.js` na pasta temporária ainda roda pelo Node no papel de Git. O teste precisa disso para simular falhas do Git.
- Git e Python permitidos podem iniciar outros processos fora da trava.
- Arquivo de teste sem a primeira linha, rodado com `node --test arquivo`, não tem proteção. `npm test` cobre esse caso pelo `--require`.

### Provas da rodada 2

| Verificação | Resultado |
| --- | --- |
| Roteiro de contornos de D, na versão nova (`r2-t1-contornos-de-D`) | Com a trava, só `clone.js` ainda inicia processo, nos dois modos. Antes, também `process.binding`, `Worker` e `git.exe` falso |
| Suíte com Core sintético ao lado (`r2-t2-suite-com-core-vizinho`) | 394: 392 aprovados, 0 falhas, 2 pulados; 0 chamadas a dublês; sentinela intacta |
| Suíte sem Core e sem `.venv-mdd` (`r2-t2-suite-sem-core-sem-venv`) | 394: 389 aprovados, 0 falhas, 5 pulados; 0 chamadas |
| Mutações, as 29 anteriores e 7 novas (`r2-t1-mutacoes`) | 35 de 36 na primeira tentativa; a que faltou foi corrigida, e as 8 da trava repetidas deram 8 de 8 (`r2-t2-mutacoes-trava`) |
| `out/` contra compilação limpa de `src/` na cópia | igual |

A mutação não detectada foi efeito desta rodada: o caso de `shell: true` usava um `git.exe` inexistente, que a regra nova já recusava por outro motivo. O teste passou a usar o Git permitido. As suítes `t1` também passaram; as `t2` são as da versão final.

### Recomendação ao Master, sem implementar: comandos que alteram algo sem confirmação

Por leitura do painel e do Core, sem executar. "Sem confirmação" quer dizer que o clique, ou a escolha em uma lista, já inicia o comando. Linhas de `vscode-extension/src/`.

| Comando | Onde | O que altera |
| --- | --- | --- |
| `project:update-all` do alvo | `extension.ts:732` | Core, banco, recursos, arquivos, CSS e assets no destino do projeto. Inclui `project:sync-files`. Com SSH, as etapas de arquivos e de banco não conferem `local`, então podem atingir servidor não local; só CSS e assets exigem `--confirmar-remoto`. Antes das etapas, liga a tela de manutenção no destino, também por SSH: o site mostra a tela de atualização até o fim do comando |
| `project:update-all` com escolha | `extension.ts:738` | O mesmo; escolher o projeto na lista já inicia |
| `project:sync-core` | `extension.ts:715` | Arquivos do Core no destino do projeto, também por SSH e sem conferir `local` |
| `ai.syncAllRepos` | `extension.ts:781` | Roda `scripts/sync-all-repos.ps1 -Force`: sobrescreve os kits de skills em `conn2flow`, `lumix`, `transformamp` e `conn2flow-site`. O painel não passa `-CommitAndPush` |
| `manager:update-all` | `extension.ts:659` | Recursos compilados no Core e arquivos, banco e CSS do ambiente alvo. O Core recusa alvo não local sem `--confirmar-remoto` |
| `css:rebuild` | `extension.ts:667` | CSS gravado no banco do projeto. O Core recusa alvo não local sem `--confirmar-remoto` |
| `resources:sync` | `extension.ts:662` | Arquivos `*Data.json` e metadados no repositório do Core |
| Sincronizar skills da matriz remota | `mddRemoteSyncManager.ts:57` | Kits de skills da pasta aberta, a partir da matriz remota. Com `autoSyncSkills: auto`, também roda sozinho (linha 70); o padrão é `notify`, que só consulta |
| Instalar Claude Code | `agentBridgeManager.ts:129` | `npm install -g`, instalação global no computador, após escolha na lista |

D confirmou por leitura do Core, no commit `a847cd636`, que `project:update-all` e `project:sync-core` não conferem `local`. A manutenção é ligada em `cli/src/Commands/ProjectUpdateAllCommand.php:112`, antes das etapas (linha 114), e gravada no destino por SSH em `cli/src/Support/GuardsDeployTarget.php:34-45`; reli essas linhas. Se não for desligada no fim, vence em até 30 minutos.

O risco é atual: hoje, 5 dos 28 projetos do `environment.json` usam SSH sem `local: true`.

Prioridade sugerida: `project:update-all` e `project:sync-core`, com a mesma conferência de destino de `project:sync-files`; depois `ai.syncAllRepos`, com a lista dos repositórios atingidos.

Fora da tabela: `ai:sync` e `ai:prune-memories`, que só leem; deploy, release, choques, truncar log e ações customizadas, que já pedem confirmação; e itens que só editam configuração ou criam arquivos a partir de campos preenchidos, como cadastro e scaffold de projeto.

### Aprendizado

- `project-validation`: uma trava de testes precisa ser atacada também pelos caminhos indiretos (`process.binding`, `Worker`, executável com nome falso), e o limite restante deve ser declarado.

### Parecer e revalidação de D · rodada 2

**Favorável, sem achados abertos.** Logs `r2-*-r126-*` em [revisao](../../raw/active/onda-2212-r3/revisao/).

- Suíte na cópia de D: 394 testes, 391 aprovados, 0 falhas, 3 pulados. Dois são os pulos permanentes; o terceiro é `mdd bootstrap --list-domains`, que só tem a execução do autor.
- Mutações de D: 17 de 17 detectadas. Casos próprios de D: 102, com 0 falhas.
- `out/` idêntico à compilação de `src/`.

Homologação pendente, exclusivamente humana.
