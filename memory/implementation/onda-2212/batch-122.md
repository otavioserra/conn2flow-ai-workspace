---
id: "BATCH-122"
title: "Clonagem de projetos e argumentos de release"
status: "ready-for-review"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Garantir execução real do Git, resultado fiel ao processo e preservação de texto nos comandos da extensão."
summary_medium: "Garantir execução real do Git, resultado fiel ao processo e preservação de texto nos comandos da extensão.\nOnda conjunta de 22/12/2026 com revisão própria e relatório consolidado."
request: "REQ-120"
branch: "main"
category: "B"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-122 · Clonagem de projetos e argumentos de release

**Parecer do Master em 22/12.** Favorável ao recorte funcional com ressalva de processo. Revisão documental do REP-031, sem repetir as provas interativas. As janelas e as tentativas de acesso externo violaram o isolamento esperado. A segunda onda exige interceptação antes de qualquer efeito, também na revisão. As 15 chamadas foram confirmadas em extension.ts e seguem na [REQ-123](../../human-requests/onda-2212-r2/req-123.md). Validação ao salvar rascunho fica em fila. [Encaminhamento prioritário ao Core](../../human-requests/onda-2212-r2/core-release.md). Homologação pendente.

[REQ-120](../../human-requests/onda-2212/req-120.md) · [Guia](../../human-requests/onda-2212/README.md). Aprovação: Otávio aprovou expressamente REQ-120, REQ-121 e REQ-122 no chat em 22/12/2026, com execução integral em onda única (implementação, testes, compilações locais, revisões e correções internas), sem commit, push, deploy, publicação, distribuição, instalação global ou escrita em satélites; homologação exclusivamente humana.

- [x] Registrar autorização, preflight, território, responsável e estado inicial.
- [x] Provar o comportamento anterior em ambiente isolado e cumprir os critérios da REQ. Com a exceção registrada das até 5 tentativas de acesso a github.com/acme/* na primeira prova, sem clonagem.
- [x] Registrar comandos, resultados, limites e revisão independente.
- [x] Revalidar após correções e integrar o parecer no relatório ao Master.

## Onda 0 · registro inicial · 22/12/2026

- Responsável: A · Opus 5.6 Medium (solicitado). Território: `vscode-extension/`, os dois guias do painel DevTools (pt-br e en) e este lote. Registro feito pelo executor C (Sonnet 5.6), sem delegação.
- Metadados: `mdd meta set` com REQ-120 em APPROVED e BATCH-122 em IN-PROGRESS, código 0.
- Preflight: `mdd req preflight memory/human-requests/onda-2212/req-120.md --path .`, código 0; found 8, erros 0, avisos 0, falhas de leitura 0.
- Conferência manual de caminhos: `projectsManager.ts`, `releasePolicy.ts` (consumidores: `actionFormPanel.ts`, `releaseManager.ts`; testes: `releasePolicy.test.cjs`, `releaseVersionSource.test.cjs`) e os dois guias existem.
- Estado inicial: `main`, HEAD `b33b93d`, stage vazio, 1047 entradas no `git status -uall` (311 M, 15 D, 721 não rastreadas), anteriores a esta onda. `projectsManager.ts` já vinha modificado; `vscode-extension/` tinha 60 modificados e 7 não rastreados; os dois guias estavam limpos.
- Fotografia anterior às escritas, fora do repositório: `C:\Users\otavi\AppData\Local\Temp\claude\s\512282548417\scratchpad\baseline` (referência do "antes"; o HEAD não serve).
- Concorrência: nenhum arquivo das três frentes com mtime nos 90 minutos anteriores a 05:03 de 22/12 e nenhuma atribuição duplicada em CURRENT ou BATCH-INDEX. Isso não exclui agente ocioso.

## Rodada 1 · A · 22/12/2026

Modelo informado pelo ambiente: Opus 5.6 (`claude-opus-5-6`). Esforço médio solicitado, não verificável por dentro.

### Comportamento anterior, provado na baseline

- **Clonagem.** O comando gerado pela extensão compilada rodou em shells reais. No PowerShell 5.1: código 0, nenhuma chamada ao Git, sem mensagem. No Git Bash: o Git é chamado, mas o comando termina com 1, porque `$ErrorActionPreference` e `$LASTEXITCODE` são expandidos pelo shell externo. Nos dois casos `onUpdated` roda logo após o envio, sem resultado.
- **Mensagens de release, perfil PowerShell.** 8 de 16 chegavam erradas: apóstrofos tipográficos (dois casos, um deles com erro de sintaxe), aspas (quatro casos), barra final com espaço e `${...}`. No Git Bash, 1 de 16: `${...}`, que o próprio VS Code substitui em qualquer tarefa.
- **Shell errado.** `ShellHelper` procura `sh` antes de `powershell`, então "powershell" e "pwsh" são tratados como Bash. Sem terminal nem perfil configurado, o padrão também é Bash. O release enviava `./c2f` ao PowerShell, que não o executa e abre o diálogo "Abrir com".

### Entrega

- **Clonagem** (`src/gitClone.ts`, `src/executableLocator.ts`, `projectsManager.ts`). O Git roda sem shell, com caminho absoluto, argumentos separados e `cwd`. Grava em pasta temporária ao lado do destino e renomeia só após código 0 e `.git` presente. O lote segue após uma falha e informa clonados, não clonados e motivos. Há cancelamento, limite de 5 minutos sem saída, `GIT_TERMINAL_PROMPT=0` e bloqueio de clonagens simultâneas. Destino existente nunca é alterado. Workspace não confiável continua recusado.
- **Release** (`releasePolicy.ts`, `releaseManager.ts`, `commandRunner.ts`). Usa `ProcessExecution` com PHP, sem shell, e segue no terminal de tarefas. Texto com `${` vai em Base64 e o PHP o restaura. Mensagem iniciada por `-` é recusada, porque o CLI do Core a lê como opção e desloca os argumentos.
- `quoteShellArg` foi mantida e corrigida para o PowerShell 5.1, mas o release não a usa mais.
- **Guias** PT e EN: linha 48, clonagem e release.
- Assinaturas públicas, comandos, preferências, `package.json` e versão 1.2.4 sem mudança. O parâmetro `runInTerminal` da clonagem ficou só por compatibilidade. Nenhum teste existente foi alterado.

### Provas

| Comando em `vscode-extension/` | Antes | Depois |
| --- | --- | --- |
| `npm test` (compila e roda a suíte) | 199/199 | 253/253 |
| `node --test test/cloneRepositories.test.cjs` | 0/15 | 15/15, quatro vezes |
| `node --test test/releaseArguments.test.cjs` | 24/39 | 39/39 |
| `node --test test/memoryScope.test.cjs` (seleção de escopo) | 28/28 | 28/28 |

O "antes" roda os testes novos sobre a cópia integral da baseline. Dois testes de clonagem falham ali só porque o módulo ainda não existia.

**Testes simulados.** O `vscode` é um dublê. São reais o Git, os repositórios locais, o servidor HTTP local (sem resposta, 401 e 404), o PHP, o PowerShell 5.1 e o Git Bash. `GIT_ALLOW_PROTOCOL` bloqueia acesso remoto. Git e `gh` do preflight de release têm respostas fixas.

**Janela real.** VS Code 1.151.1, perfil e extensões temporários, rede do Git bloqueada, 05:19:56 a 05:20:16.

- Extensão ativada, 103 comandos. `conn2flow.projects.cloneMissing` esperou a escolha e clonou 3 de 4 repositórios. O quarto não existia, de propósito.
- 26 de 26 mensagens exatas pela tarefa real, 13 com cada perfil (PowerShell e Git Bash). Código 7 do consumidor foi informado como falha.
- O texto da notificação não foi lido, e o cancelamento não foi acionado na janela. Ambos têm só teste simulado.

`out/*.js` igual a uma compilação limpa. HEAD `b33b93d`, stage vazio.

### Incidentes causados pelos meus testes

1. **Diálogo "Abrir com" na tela de Otávio.** A prova contra a baseline executou `./c2f` pelo PowerShell em três rodadas: entre 05:15:54 e 05:16:12, entre 05:16:30 e 05:16:46, e por volta de 05:17:30. São até 36 disparos. O teste agora reconhece essa linha, não a executa e a conta como falha. A prova foi repetida às 05:18:54 e o host rodou às 05:19:56, sem nenhum `OpenWith.exe` novo.
2. **Tentativa de rede.** Na primeira prova da clonagem, por volta de 05:07:40, o Git Bash usou o Git real no lugar do dublê: até 5 tentativas a `github.com/acme/*`. Nada foi clonado. A regra era não clonar remotamente. As execuções seguintes bloquearam o acesso remoto.

### Fora do escopo, para decisão

- **Médio · `src/providers/shellHelper.ts:10-44`.** O mesmo erro de detecção atinge todos os comandos `c2f` do painel que passam por `formatC2fCommand`: atualização do Core, recursos, CSS, deploy, sincronizações e atualização de projeto, `ai:sync` e `ai:prune-memories`. Com terminal PowerShell, ou sem terminal e sem perfil configurado, o comando não roda e abre o diálogo. Não medi se a tarefa termina como sucesso. Correção sugerida: `ProcessExecution` com PHP, como no release. Não alterado.
- **Médio · CLI do Core no Windows** (`cli/src/Commands/ManagerReleaseCommand.php` e `InstallerReleaseCommand.php`). Os argumentos chegam íntegros ao PHP, mas `escapeshellarg` troca `"`, `%` e `!` por espaço ao chamar o `release.sh`. Mensagem com várias linhas é cortada na primeira, e o modo se perde: `manual` vira `automatic`. Medido no `manager:release` com `release.sh` falso. O instalador usa o mesmo código, por leitura.

### Limites

- pwsh 7, Linux e macOS não testados. Em `quoteShellArg`, o escape de aspas serve ao PowerShell 5.1 e não ao pwsh 7.3+; `cmd` não foi testado.
- PHP disponível só como `.bat` ou `.cmd` não é aceito no release: o painel avisa que não encontrou o PHP.
- Repositório privado depende do gerenciador de credenciais, não exercitado.
- Os rótulos "Clonar" do seletor continuam fixos em português.

### Aprendizados e sugestões para skills

- `c2f-shell-and-windows-traps`: `./arquivo` sem extensão pelo PowerShell ou cmd abre "Abrir com"; teste nunca deve executá-lo.
- `c2f-shell-and-windows-traps`: o Git Bash antepõe o próprio Git ao PATH, então dublê por PATH não basta. Usar `GIT_ALLOW_PROTOCOL=file`.
- `c2f-shell-and-windows-traps`: `powershell -Command "...$var..."` dentro de outro shell expande a variável antes. Preferir execução direta.
- `project-validation`: conferir a causa de cada falha do "antes". Duas provas falhavam por outro motivo e foram refeitas.
- Extensões VS Code: `${...}` é substituído em argumentos de `ShellExecution` e `ProcessExecution`.

## Rodada 2 · A · 22/12/2026

Correções dos achados de D (parecer da rodada 1: favorável com ressalvas).

1. **120-1, modo do release.** O painel recusa, nas duas mensagens e nos dois produtos, texto vazio, com quebra de linha, com caractere de controle ou iniciado por `-`. A recusa vem antes de qualquer processo, com aviso em PT e EN que cita o campo. A tabulação é aceita.
   - Medido na cadeia sem a recusa: LF transformava `manual` em `automatic`, CR era apagado da mensagem e NUL abortava. Os demais controles e separadores não mudavam o modo e foram recusados por prevenção.
   - **Caso novo, fora da lista de D.** Mensagem inteira entre aspas, como `"Versão nova aqui"`, era partida nos espaços pelo terminal do VS Code, o que desloca os argumentos. Medido em janela real. Texto com aspas agora também segue em Base64.
   - Mensagem `0`, ou longa demais para o `cmd` (9.000 caracteres), falha com código diferente de zero antes do `release.sh`. O modo não se perde.
2. **Guias e CHANGELOG.** Agora dizem que a mensagem chega íntegra ao CLI e que, no Windows, o Core troca aspas duplas, `%` e `!` por espaço.
3. **120-3.** Nomes reservados do Windows, com ou sem extensão, e nomes terminados em ponto ou espaço são recusados em qualquer sistema.
4. **120-4.** Testes isolados para código de saída, `.git`, PATH relativo e a guarda na repetição do rename.

| Comando em `vscode-extension/` | Código da rodada 1 | Rodada 2 |
| --- | --- | --- |
| `node --test` nos dois arquivos novos | 62 testes, 7 falhas | 62/62 |
| `npm test` na árvore | 253/253 | 261 testes: 261 aprovados, 0 falhas, 0 pulados |

- **Mutação.** 14 alterações, uma por vez e em cópia: 14 detectadas. Incluem as quatro do 120-4, os nomes reservados e cada recusa de mensagem.
- **Cadeia completa** (extensão, PHP, cópia do CLI real do Core, `release.sh` falso). Das 105 combinações, 54 chegaram ao script, todas em `manual`. As outras foram recusadas pelo painel ou pelo Core. O teste entrou na suíte e é pulado se o Core não estiver ao lado.
- **Janela real**, 05:49, perfil temporário e sem rede do Git: 8 de 8 releases simulados chegaram ao `release.sh` falso em `manual`, nos dois produtos. A recusa em si só foi exercitada com o `vscode` simulado.
- `out/*.js` igual a uma compilação limpa, `shellHelper.ts` idêntico à baseline, HEAD `b33b93d`, stage vazio, nenhum `OpenWith.exe` aberto.
- **Suíte em cópia.** D não chegou a 253/253 porque a cópia não tinha `tasks/archive/REQ-041.json`. O arquivo existe na árvore.

Os dois incidentes (até 36 disparos do diálogo e até 5 tentativas a `github.com/acme/*`) estão na rodada 1. Nenhum se repetiu.

Restam 39 pastas `clone *` e `release args *` em `%TEMP%`, criadas entre 05:29 e 05:36, fora das minhas execuções. Não as removi.

### 120-2 · `shellHelper.ts`, não alterado, aguarda autorização

As 15 chamadas a `formatC2fCommand` em `src/extension.ts`:

| Linha | Comando |
| --- | --- |
| 575 | `ai:prune-memories` |
| 638 | `manager:update-all` |
| 641 | `resources:sync` |
| 646 | `css:rebuild` |
| 651 | `css:audit` |
| 689, 704, 837 | `project:deploy` |
| 694 | `project:sync-core` |
| 699 | `project:sync-files` |
| 711, 717 | `project:update-all` |
| 752, 755, 763 | `ai:sync` |

Proposta para a próxima REQ: trocar essas chamadas por execução direta do PHP (`CommandRequest.process`, já disponível), com `cli/c2f.php` e argumentos separados. Manter `isSafeSubcommand` e as confirmações atuais. Testar com terminal PowerShell, Git Bash e sem terminal, sem executar `./c2f` fora do Bash. Corrigir só a ordem da detecção não basta: o terminal ativo pode ser diferente do shell que roda a tarefa.

### Aprendizado

- O terminal do VS Code não protege argumento que começa e termina com aspas. Testar `ProcessExecution` com `spawn` não revela isso; é preciso janela real.

## Parecer final de D · 22/12/2026

Transcrito por B a partir do repasse do coordenador. **Favorável com ressalvas**, na rodada 2. Integrado ao [REP-031](../../reports/REP-031-onda-2212-clonagem-hub-docker-e-skills.md).

- Cadeia completa do release: 276 combinações, 156 chegaram ao script, todas em `manual`.
- A janela real é prova de A. D não a repetiu.
- As 39 pastas de `%TEMP%` citadas na rodada 2 eram de D, que as removeu.

| Aberto | Gravidade | Descrição |
| --- | --- | --- |
| 120-2 | Médio, anterior à onda | `shellHelper.ts` e as 15 chamadas do painel no PowerShell |
| 120-5 | Baixo, anterior à onda, no Core | Barra dupla na mensagem perde uma barra |
| 120-6 | Baixo | A mensagem só é conferida ao executar, não ao salvar o rascunho |

Homologação pendente de Otávio.
