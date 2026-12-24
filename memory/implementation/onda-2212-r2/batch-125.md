---
id: "BATCH-125"
title: "Painel VS Code · execução direta do CLI"
status: "ready-for-review"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Converter as 15 chamadas do painel em processos com argumentos separados e impedir efeitos externos nos testes."
summary_medium: "Converter as 15 chamadas do painel em processos com argumentos separados e impedir efeitos externos nos testes.\nSegunda onda de 22/12, revisão individual e retorno único ao Master."
request: "REQ-123"
branch: "main"
category: "B"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-125 · Painel VS Code · execução direta do CLI

**Parecer do Master em 22/12.** Favorável ao recorte automatizado com ressalva de isolamento. O CLI copiado executou duas séries de 57 chamadas com script falso. Alterações simultâneas no Core sem vínculo causal demonstrado. Não repeti a suíte da extensão. A [REQ-126](../../human-requests/onda-2212-r3/req-126.md) cobre isolamento por padrão, alvos e guias. Não usar sincronização de arquivos como prova manual. Homologação humana pendente.

[REQ-123](../../human-requests/onda-2212-r2/req-123.md) · [Guia da onda](../../human-requests/onda-2212-r2/README.md). Aprovada por Otávio em 22/12/2026, em execução.

- [x] Registrar autorização, responsável, preflight, estado inicial e isolamento. Otávio aprovou a REQ-123 em 22/12/2026. Responsável: A (Opus 5.6 Medium); revisão: D (Opus 5.6 Medium). Preflight r1-t1 com código 0, sem erros nem avisos ([log](../../raw/active/onda-2212-r2/coordenacao/preflight-req-123-r1-t1.log)). Estado inicial: main em b33b93d2edf2c16366c0f880afcc45d2bed1dbc4, stage e stash vazios, 521 entradas em git status (1102 com -uall), 15 exclusões preservadas ([fotografia](../../raw/active/onda-2212-r2/coordenacao/manifest-sha256.txt)). Isolamento: escrita restrita a vscode-extension/ e este lote; há um observador concorrente gravando em memory/raw/.
- [x] Apresentar evidências antes/depois e resultados por critério.
- [x] Revisar o diff, preservar logs de falhas e repetir verificações após ajustes.
- [x] Registrar parecer, limitações e roteiro manual para o fim da sequência.

> Nota de 24/12/2026 (REQ-143): 2 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/onda-2212-r2/coordenacao/preflight-req-123-r1-t1.log`, SHA-256 `77874001130d3777fea49a69fd1c87aadfed78114cc549e44b8e19914f750c1c`. O que provava: preflight da REQ-123 com código 0, sem erros nem avisos.
> - `memory/raw/active/onda-2212-r2/coordenacao/manifest-sha256.txt`, SHA-256 `7da5ce020e3eda7ac92e488553e492aeed5f6d8ecf8cbcb53affc77bf9b270f4`. O que provava: fotografia inicial da árvore, com o SHA-256 de 3.530 arquivos.

## Rodada 1 · A · 22/12/2026

Implementado, aguardando revisão de D. Logs em [batch-125](../../raw/active/onda-2212-r2/batch-125/).

> Nota de 24/12/2026 (REQ-143): na pasta `memory/raw/active/onda-2212-r2/batch-125/`, 26 de 35 arquivos saíram do versionamento público por confirmação de Otávio (DEC-008); os demais continuam no GitHub.

### Entrega

- **Execução direta.** As 15 chamadas usam `runC2f` (`src/extension.ts`), que monta o pedido em `src/providers/coreCli.ts`: PHP absoluto, `cli/c2f.php` absoluto, um argumento por item e `cwd` na raiz do Core. O terminal ativo não participa. A execução segue por `CommandRequest.process`, o mesmo caminho do release.
- **Comportamento por ponto.** Rótulo, risco, alvo, exclusividade, confirmação e progresso são iguais aos anteriores nos 15 pontos, comparados entre a versão antiga e a nova ([tabela completa](../../raw/active/onda-2212-r2/batch-125/r1-t2-tabela-antes-depois.log)).
- **`project:update-all`.** `--confirmar-remoto` continua restrito a VM local e agora vai como argumento próprio.
- **Recusas antes da confirmação e do processo,** em português e inglês: identificador inválido, PHP ausente, CLI ausente e mais de um Core possível.
- **Escolha do Core.** A pasta `conn2flow` aberta na janela vence as vizinhas. Aberta sem CLI, não é trocada por outra. O primeiro workspace deixou de servir como pasta de execução desses comandos.
- **`formatC2fCommand` removida.** Ficou sem uso e era a origem do `./c2f`. O teste de identificadores perigosos passou para a função nova.

### Achado que mudou o desenho

O CLI do Core chama `bash`, `ssh` e `rsync` pelo nome. Com o PATH do registro desta máquina, o `bash` encontrado é o de `WindowsApps` (WSL), não o do Git. Trocar só o transporte tiraria do CLI o ambiente que o perfil Git Bash fornecia, e os scripts de projeto receberiam caminhos `C:/...` no WSL. Por leitura, isso falharia; não executei o WSL.

A tarefa agora põe `Git\bin`, `Git\mingw64\bin` e `Git\usr\bin` na frente do PATH, só para aquele comando. Prova com PHP real e `c2f.php` falso em pasta temporária: o Bash do Git executou o script, com argumento e código 5 preservados (`r1-t3-bash-real-cli-falso.log`).

**O release da REQ-120 tinha a mesma lacuna.** Recebeu a mesma variável em `releaseManager.ts`. É uma alteração pequena fora dos 15 pontos, com teste próprio, para D conferir.

### Antes e depois por ponto

Antes, nos três terminais simulados (Windows PowerShell, Git Bash e nenhum): `./c2f <argumentos>` entregue a um shell. Depois, uma única forma: `[php.exe, <Core>\cli\c2f.php, <argumentos>]`.

| Comando do painel | Argumentos | Risco | Exclusivo / progresso |
| --- | --- | --- | --- |
| `sdd.runGardening` | `ai:prune-memories` | mutating | não / não |
| `manager.updateAll` | `manager:update-all` | mutating | sim / sim |
| `manager.syncResources` | `resources:sync` | mutating | sim / sim |
| `manager.cssRebuild` | `css:rebuild`, `--project=ID` | mutating | sim / sim |
| `manager.cssAudit` | `css:audit`, `--project=ID` | read-only | não / não |
| `projects.deployTarget`, `deployWithSelect`, `deployOther` | `project:deploy`, `ID` | remote, com confirmação | sim / sim |
| `projects.syncCoreTarget` | `project:sync-core`, `ID` | mutating | sim / sim |
| `projects.syncFilesTarget` | `project:sync-files`, `ID` | mutating | sim / não |
| `projects.updateAllTarget`, `updateAllWithSelect` | `project:update-all`, `ID`, `--confirmar-remoto` só em VM local | mutating | sim / sim |
| `ai.sync`, `ai.syncSkills`, `ai.validateSkills` | `ai:sync` | mutating | não / não |

### Diferenças visíveis

- O painel de confirmação do deploy mostra `php cli/c2f.php project:deploy ID`, não mais `./c2f project:deploy ID`.
- Identificador digitado com espaço interno ou iniciado por `-` é recusado. Antes, `site --opcao` virava opção do CLI.
- PHP disponível só como `.bat` ou `.cmd` é recusado, como no release.

### Terminal, interrupção e entrada

A saída continua no painel de terminal próprio da tarefa, visível e com foco, com as mesmas opções. Ctrl+C e **Terminar Tarefa** devem continuar disponíveis; isso não foi exercitado em janela real. O encerramento sem código de saída é tratado como falha (teste simulado). Por leitura do Core, nenhum dos 10 comandos lê entrada do operador: os subprocessos recebem a entrada já fechada.

### Provas

| Verificação | Antes | Depois |
| --- | --- | --- |
| `node --test test/coreCli.test.cjs` | 5 de 92 | 92 de 92 |
| Suíte em cópia, sem Core ao lado (`r1-t4`) | baseline de D: 259 aprovados, 0 falhas, 2 pulados | 354 testes: 351 aprovados, 1 falha da cópia, 2 pulados |
| `mddHub121.test.cjs` na árvore (`r1-t5`), onde está a falha da cópia | | 12 de 12 |
| Mutações em cópia | | 18 de 19 detectadas |

- **Interceptação.** O teste novo captura a tarefa em `executeTask`, antes de existir processo. PHP, Git e Bash são arquivos vazios, `child_process` recusa chamadas e nenhum terminal é criado. São 15 pontos em 5 cenários de terminal, mais recusas, cancelamento, exclusividade, saída 7 e escolha do Core.
- **Os 5 que passam no código antigo** cobrem o que já funcionava: saída não zero, encerramento pelo operador, seletor cancelado, ambiente sem Git e Core repetido por junção.
- **A falha da cópia** é a detecção de domínio do `mdd bootstrap --list-domains`: `generic` no lugar de `conn2flow`. O mesmo teste passa na árvore. Não investiguei qual arquivo falta na cópia.
- **Pulados, lacuna desta onda:** a cadeia completa do release e a leitura do `InstallerGuard.php` real, ambos por falta do Core ao lado.
- **Mutação não detectada:** retirar uma verificação redundante em `workspaceLocator.ts`, sem efeito no comportamento. A verificação foi removida do código.
- **Suíte existente, inspecionada antes de rodar.** Clonagem e release usam Git, PHP, PowerShell e Git Bash reais em pastas temporárias. `GIT_ALLOW_PROTOCOL=file`, `GIT_TERMINAL_PROMPT=0` e `GCM_INTERACTIVE=never` exportadas e conferidas. Os testes que usam `http` apontam só para `127.0.0.1`.
- **Janelas.** As suítes completas rodaram com `windowsHide` forçado, registro de cada processo e bloqueio do CLI real do Core. Nenhum `OpenWith.exe` antes nem depois.

### Cadeia do release executada antes da restrição

Rodei a suíte na árvore duas vezes (`r1-t1-suite`, `r1-t2-suite`) com o teste de cadeia completa, antes de receber a ordem de não executá-lo. Em cada uma, o PHP executou 57 vezes uma **cópia** do CLI do Core, com `manager:release` ou `installer:release`, em `%TEMP%\release args *\conn2flow`. Dessas, 54 chegaram ao `release.sh` falso, que só grava os argumentos recebidos. As pastas foram removidas pelo próprio teste.

Não encontrei efeito fora do temporário. O registro de processos não tem `push`, `fetch`, `pull` nem `ls-remote`, e no Core nenhum arquivo de `cli/`, dos scripts ou de `refs` mudou. `FETCH_HEAD` do Core mudou no período. O registro da suíte não tem `fetch`, e o VS Code de Otávio está com `git.autofetch` ligado, mas não confirmei a origem. A varredura completa do Core, concluída depois, também listou `vendor/bin/.phpunit.result.cache` e objetos novos em `.git/objects`. Não rodei PHPUnit nem Git no Core, e a origem também não foi confirmada. Depois da ordem, a cadeia não rodou mais.

### Tentativas que falharam, com log preservado

- `r1-t1-coreCli-novo.log`: a consulta do Hub na ativação era contada como processo do comando. Defeito do teste, corrigido.
- `r1-t1-suite.log`: 351/352. `loadingProgress.test.cjs` procurava o texto antigo no código-fonte. Os trechos procurados foram atualizados, com a mesma exigência de progresso.
- `r1-t3-suite-copia-sem-core.log`: 348 aprovados, 2 falhas, 4 pulados. A cópia não tinha `.vscode/mcp.json`, `CURRENT.md` nem `.venv-mdd`.
- `r1-t1-tabela-antes-depois.log` e `r1-t1`/`r1-t2-bash-real-cli-falso.log`: erros dos meus scripts de evidência.

### Limites

- Sem prova em janela real do VS Code, por regra da onda. Linux, macOS e pwsh 7 não testados.
- O PATH da tarefa parte do ambiente da extensão. Um PATH definido só em `terminal.integrated.env.windows` não é considerado.
- O projeto alvo podia vir do `environment.json` de outro Core. Corrigido na rodada 2.
- Release e choques continuam em `getCoreRoot`, que aceita o vizinho do primeiro workspace. Não alterado.

### Fora do território, para o coordenador

- Os guias `docs/pt-br/GUIA-PAINEL-DEV-TOOLS-VSCODE.md` e `docs/en/VSCODE-DEV-TOOLS-PANEL-GUIDE.md` não citam a execução direta nem as novas recusas.

### Aprendizados e sugestões para skills

- `c2f-shell-and-windows-traps`: ao trocar shell por execução direta, conferir o que o shell fornecia. No Windows, `bash` fora do Git Bash pode ser o do WSL. Testar com o PATH do registro, não com o do terminal do agente.
- `c2f-shell-and-windows-traps`: `Git\usr\bin\bash.exe` não põe `/usr/bin` no PATH; `Git\bin\bash.exe` põe.
- `project-validation`: teste que procura texto no código-fonte quebra em refatoração sem mudança de comportamento. Preferir interceptação.

## Rodada 2 · A · 22/12/2026

Correções do parecer de D (favorável com ressalvas). Logs `r2-*` em [batch-125](../../raw/active/onda-2212-r2/batch-125/).

1. **123-2, projeto lido de outro Core.** O alvo e a marca de VM local vêm do `environment.json` que o painel encontra. Com `[a/site, b/conn2flow]` abertos, ele podia ser o de `a`, enquanto o comando rodava em `b`, com `--confirmar-remoto` calculado no Core errado. Agora o comando com projeto é recusado, em PT e EN, antes da confirmação e do processo, se o arquivo não pertencer ao Core escolhido. A comparação usa o caminho real.
   - **Sem nenhum `environment.json` encontrado, o comando segue.** Nesse caso não há marca local, e `--confirmar-remoto` nunca é enviado. O CLI valida o ID pelo próprio arquivo.
   - Comandos sem projeto, como `manager:update-all`, não mudam.
2. **Fins de linha.** `executableLocator.ts`, `commandRunner.ts` e `workspaceLocator.ts` voltaram a LF. A contagem de bytes de cada arquivo existente que alterei em `src/` e `test/` mostra a mesma convenção de antes.
3. **123-1, 123-3 e 123-4.** Roteiro manual refeito abaixo; o da rodada 1 foi retirado.

| Verificação | Resultado |
| --- | --- |
| `coreCli.test.cjs` na rodada 2 | 95 de 95 |
| O mesmo teste no código da rodada 1 | 93 de 95; falham os dois casos de `environment.json` alheio |
| O mesmo teste no código anterior à onda | 6 de 95 |
| Suíte em cópia, com `gestor/` e sem Core ao lado (`r2-t2`) | 357 testes: 355 aprovados, 0 falhas, 2 pulados |
| Mutações em cópia | 22 de 22 detectadas, cinco delas novas |
| `out/*.js` contra compilação limpa | iguais |

- **Workspaces de Otávio** (`r2-t1-workspaces-reais.log`). O pedido foi montado, sem executar, com cada `.code-workspace` existente. Todos os que têm Core ao lado seguem aceitos, sempre em `GIT\conn2flow`. As worktrees `req373` e `req374` usam o mesmo `environment.json` do Core principal, e a `req374` foi conferida como aceita. Três workspaces sem Core ao lado são recusados.
- **Pulados, lacuna da onda:** cadeia completa do release e leitura do `InstallerGuard.php` real.
- **Falha preservada:** `r2-t1-suite-copia.log`, 354 aprovados e 1 falha, porque a cópia não tinha a pasta `completions/`. Na rodada 1, a falha de `mddHub121` também era da cópia, sem `gestor/`, como D apurou.

### Para constar

- **Incidente:** as duas execuções da cadeia completa do release, em pasta temporária e com `release.sh` falso, estão descritas na rodada 1, com a ressalva do `FETCH_HEAD`. Não se repetiram.
- **Fora dos 15 pontos:** `releaseManager.ts` também passou a pôr o Git Bash na frente do PATH.
- **`ssh` agora é o do Git** nos comandos do Core e no release, como já acontecia no perfil Git Bash. Quem usava PowerShell passava pelo OpenSSH do Windows. Chaves carregadas só no agente do Windows podem não ser vistas pelo `ssh` do Git; não testei.

### Roteiro manual para Otávio

**Preparação.** No PowerShell, não no Git Bash:

```powershell
code --extensionDevelopmentPath="$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace\vscode-extension" "$env:USERPROFILE\OneDrive\Documentos\Conn2Flow\workspaces\conn2flow.code-workspace"
```

Fazer tudo na janela que esse comando abrir. A versão continua 1.2.4, então ela não distingue esta árvore da extensão instalada. O passo 1 confirma qual está em uso.

**Antes de cada passo, conferir o projeto alvo no painel.** Hoje é `transformamp`, com `local: false`.

1. **Deploy, só até a confirmação.** Na paleta, abrir `Deploy Escolhendo Projeto...` e escolher `project-test`. O formulário deve mostrar o alvo `project-test` e o comando `php cli/c2f.php project:deploy project-test`. Se mostrar `./c2f`, a janela está com a extensão antiga: parar aqui. **NÃO marcar a caixa de confirmação.** Cancelar. Esperado: nada é executado.
2. **PowerShell.** Com um terminal PowerShell ativo, rodar `Validar 36 Skills (ai:sync)`. Esperado: saída no painel da tarefa e nenhuma janela "Abrir com".
3. **Sem terminal.** Fechar todos os terminais e repetir o passo 2. Esperado: o mesmo resultado.
4. **Interrupção.** Rodar `CSS Audit` e usar Ctrl+C durante a execução. Esperado: aviso de falha, sem mensagem de sucesso. A auditoria só lê, mas em projeto `ssh`, como `project-test`, ela roda dentro da VM.
5. **Identificador inválido.** Em `Deploy Escolhendo Projeto...`, escolher digitar o ID e informar `a b`. Esperado: recusa que cita o identificador, sem abrir o formulário.

**Bash do Git.** Não há passo próprio, porque os comandos que o usam alteram arquivos ou ambientes. Conferir no próximo `project:deploy` que Otávio já fosse fazer: o script deve iniciar sem erro de caminho.

## Parecer final de D · 22/12/2026

Transcrito por A a partir do repasse do coordenador, com os números conferidos nos logs `r2-t1-r123-*` da [revisão](../../raw/active/onda-2212-r2/revisao/).

> Nota de 24/12/2026 (REQ-143): na pasta `memory/raw/active/onda-2212-r2/revisao/`, 41 de 81 arquivos saíram do versionamento público por confirmação de Otávio (DEC-008); os demais continuam no GitHub.

**Favorável na rodada 2, sem achados novos.** Na rodada 1, foi favorável com ressalvas (123-1 a 123-4), todas corrigidas.

- Ataque: 555 de 555 verificações.
- Suíte em cópia: 355 aprovados, 0 falhas, 2 pulados.
- Mutações do trecho novo: 6 de 6 detectadas.
- `out/` idêntico à compilação limpa.

Homologação pendente de Otávio.
