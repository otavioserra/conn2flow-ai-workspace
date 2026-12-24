---
id: "BATCH-151"
title: "Trava de Git no Gemini CLI (PowerShell), .agents/ nos instaladores e textos sobre .agents/"
status: "ready-for-review"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Trava lê PowerShell no Gemini CLI e instaladores entregam .agents/hooks.json. Revisão favorável e CI verde; faltam sessão real e homologação."
request: "REQ-149"
---

# BATCH-151 · Trava PowerShell no Gemini CLI, `.agents/` nos instaladores e textos contraditórios

[REQ-149](../../human-requests/onda-10-painel-hub-hooks-windows-ci/req-149.md) · [Guia da Onda 10](../../human-requests/onda-10-painel-hub-hooks-windows-ci/README.md).

## Live Todo List

- [x] Confirmar base da Onda 10 após commit de abertura (Fase 0).
- [x] Corrigir `.claude/hooks/pre-tool-guard.{ps1,sh}` (e réplicas nos kits PT-BR/EN) para comandos PowerShell no Gemini CLI e falso positivo de `@'…'@`.
- [x] Corrigir os textos sobre `.agents/` em `GEMINI.md`, `AGENTS.md` e `AGENTS.md` dos kits Codex PT-BR/EN.
- [x] Atualizar `scripts/install-spec-driven-gemini-kit.{ps1,sh}` e `scripts/sync-all-repos.ps1` para incluir `.agents/`.
- [x] Ampliar `scripts/tests/check-pre-tool-guard.test.cjs` e validar `check-agent-rules.cjs`.
- [x] Revisão independente favorável na rodada 2. A rodada 3, só de teste, foi conferida pela coordenação.
- [x] Commits `b3d3a1a` e `bda1fc3`. Suíte da trava verde em Windows e Ubuntu desde `bda1fc3`; Node CI inteira verde em `38fc3f3`: [Node CI 51682295777](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51682295777).
- [ ] Homologação humana (Otávio).

## Rodada 1 · Executor C (24/12/2026)

Base `cbe64a6`. Publicado depois, em `b3d3a1a`. Sem deploy.

### Decisões

1. **Sintaxe lida pela trava.** `run_shell_command` é lido como PowerShell só no Windows. O `.ps1` reconhece o Windows por `$env:OS` ou pela barra do sistema; o `.sh`, por `$OS` ou `$OSTYPE` (`msys`, `cygwin`). O segundo sinal existe porque o cliente pode filtrar o ambiente do hook. A escolha de modo não mudou para `Bash`, `PowerShell` e Antigravity.
2. **Here-string.** `@'...'@` é literal; em `@"..."@`, `$(...)` executa e a crase escapa. O corpo passa a compor a palavra: sem isso, `bash -c @'...'@`, que já era bloqueado no Gemini CLI, passaria a escapar.
3. **Efeito em outros clientes.** O leitor de PowerShell é um só. A ferramenta `PowerShell` (Claude Code) nos dois scripts e o Antigravity no `.ps1` do Windows também passam a bloquear `$(git add -A)` dentro de `@"..."@` e comando proibido passado por here-string a `bash -c` ou `iex`. Antes escapavam.
4. **JSON existente nunca é sobrescrito, nem com `-Force`/`--force`.** O instalador insere só o registro da trava em `.gemini/settings.json` e `.agents/hooks.json`, como texto; os demais bytes ficam iguais (BOM, CRLF, números, formatação).
   - Registro igual ao do kit: nada muda. Registro da trava com outro comando: mantém e avisa.
   - Comentário, JSON inválido, chave repetida ou tipo inesperado: mantém e avisa.
   - O `.sh` usa só `awk`, que o instalador já exigia.
5. **`sync-all-repos.ps1` inclui `.agents/hooks.json`, não a pasta inteira.** `.agents/mcp_config.json`, gravado por `setup-mcp-connectors`, tem caminhos da máquina e não deve entrar no commit. Aceito pela coordenação.
6. **Extensão de escopo autorizada:** nos `GEMINI.md` dos kits Gemini PT-BR e EN, só a frase que dizia que o instalador não entrega `.agents/hooks.json`. Depois, autorizada pela coordenação, a linha 27 do `README.md` dos mesmos kits, com o mesmo erro.

### Casos do BATCH-147, no Gemini CLI do Windows

Resultado igual no `.ps1` e no `.sh`.

| Comando | Antes | Depois |
| --- | --- | --- |
| `cd C:\x\; git add -A` | passava | bloqueado |
| `Set-Location C:\x\; git add .` | passava | bloqueado |
| `cd C:\x\`, quebra de linha, `git add -A` | passava | bloqueado |
| `git add C:\a\; git commit -am x` | passava | bloqueado |
| `git add`, crase de continuação, `-A` | passava | bloqueado |
| `git commit -m @'...'@` citando `git add -A` entre apóstrofos pares | bloqueado | passa |

### Evidências

| Verificação | Aprovados / falhas / pulados |
| --- | --- |
| Suíte da trava, Windows, PowerShell 5.1, Git Bash e pwsh 7.7.1 (182 s) | 51 / 0 / 1 |
| Suíte da trava, Ubuntu (WSL), sem pwsh; repetida com `mawk` e `busybox awk` | 29 / 0 / 3 |
| Suíte da trava, Ubuntu (WSL), com pwsh 7.7.1 | 39 / 0 / 3 |
| `check-agent-rules.cjs`, Windows e Ubuntu | saída 0 |
| `check-installers-memory.cjs --kit spec-driven-gemini-kit --only todos`, Windows | 80 / 0 / 0 |
| O mesmo com `--shell sh`, Ubuntu | 40 / 0 / 0 |
| `test_memory_single_req122.py`, Windows | 58 / 0 / 0 |
| Comparação de 400 comandos aleatórios, `.ps1` x `.sh`, Windows | 0 divergências (77 bloqueados) |

- **Mutações em cópia temporária:** 17 no `.sh` e 14 nos `.ps1`, todas detectadas. Na primeira passada, uma do `.sh` (aceitar conteúdo depois do JSON) sobreviveu; o caso de teste foi corrigido.
- **`sync-all-repos.ps1`** foi executado só com repositório e remoto descartáveis. Nenhum satélite foi tocado.

### Limites e pendências

- **Sem prova em sessão real** de Gemini CLI ou Antigravity. O roteiro do [BATCH-147](../onda-9-higiene-publica-hub-hooks-memoria/batch-147.md) continua valendo.
- **Antigravity no Windows:** `.ps1` e `.sh` já divergiam antes deste lote (o `.sh` lê o comando como `sh`). Mantido, por estar fora do escopo.
- **Para a REQ-150:**
  - `check-installers-memory.cjs` chama `powershell.exe`; no Ubuntu, sem `--shell sh`, os 40 casos `ps1` falham, mesmo com pwsh instalado.
  - Os filtros de caminho da Node CI não incluem os instaladores, `scripts/lib/` nem `sync-all-repos.ps1`: uma mudança só neles não dispara a CI.
- **Registro antigo da trava:** se a linha do kit mudar no futuro, `-Force` avisa, mas não a troca nos projetos que já a têm. Aceito pela coordenação (DEC-136).

## Revisão independente · rodada 1 (24/12/2026)

**Parecer favorável, com ressalvas**, informado pela coordenação:

- **R1:** no `.ps1`, o corpo da here-string tinha custo quadrático. Linhas de 1 caractere ou vazias, com 95 KB, passavam do timeout de 15 s, e o comando seguiria sem verificação.
- **R2:** três mutações sobreviviam na suíte: comparar só 2 caracteres no fechamento, incluir a quebra inicial na palavra e tirar o `Test-Path` do `sync-all-repos.ps1`.

## Rodada 2 · Executor C (24/12/2026)

- **R1:** `@'...'@` é copiado de uma vez; `@"..."@` usa `StringBuilder` e só para em `$(`, crase e fechamento. O `.sh` não tinha o problema (até 0,4 s), mas passou a copiar por trechos também. As 16 réplicas foram atualizadas.
- **R2:** casos novos para as três lacunas e um teste de tempo, que compara o corpo em linhas vazias com um do mesmo tamanho em uma linha só.

| Corpo de 95 KB, `.ps1`, Windows | Rodada 1 | Rodada 2 |
| --- | --- | --- |
| Linhas curtas | 2,3 s | 0,4 s |
| Linhas de 1 caractere | 12,6 s | 0,4 s |
| Linhas vazias | 19,4 s | 0,4 s |

| Verificação | Resultado |
| --- | --- |
| 400 comandos aleatórios, rodada 1 x rodada 2, `.ps1` e `.sh` | 0 divergências (48 bloqueados) |
| Mutações: 3 sobreviventes e a versão quadrática | todas detectadas, nos scripts a que se aplicam |
| Suíte da trava, Windows, com pwsh (aprovados / falhas / pulados) | 54 / 0 / 2 |
| Suíte da trava, Ubuntu (WSL), sem pwsh, com `gawk` e `mawk` | 30 / 0 / 4 |
| Suíte da trava, Ubuntu (WSL), com pwsh | 40 / 0 / 5 |
| `check-agent-rules.cjs`, Windows e Ubuntu | saída 0 |

### Limites não corrigidos (anteriores a este lote, salvo indicação)

- **Fugas em modo PowerShell:** `$x=git add -A` sem espaços, `return` ou `.` antes do `git`, `git add ., b`, `@(".")`, `("-A")`, aspas curvas, `Start-Process`, `'...' | iex`, `git` ou argumento em variável e crase no meio de `git`.
- **Tempo:** milhares de parênteses ou `$(` aninhados. Milhares de `$(...)` em sequência também: 19 mil levam 18 s em `"..."`.
- **Custo novo deste lote:** os mesmos 19 mil `$(...)` em `@"..."@` levam 13 s no `.ps1`. Na ferramenta `PowerShell` eram 0,4 s, porque o corpo era pulado.
- **Recusa sem motivo:** `Copy-Item` que tira arquivo do espelho.
- **Tamanho no Git Bash:** o `jq` do Windows grava CRLF, e cada quebra conta em dobro no limite de 100 mil caracteres. Acima dele, o comando segue, com aviso.

## Rodada 3 · Executor C (24/12/2026) · falha na Node CI

Publicado em `b3d3a1a`. A [Node CI 51678497323](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51678497323) falhou só em `scripts-tests (windows-latest)`: 51 / 3 / 2.

- **Causa:** defeito do teste, não dos instaladores. No Node 22.24.0 do Windows, `fs.cpSync` grava um destino com acento em outra pasta (`área` vira `Ã¡rea`), sem erro. A área de teste ficava sem `mdd-boilerplate/memory`. O Node 24.21.0, usado nas rodadas 1 e 2, não tem o problema.
- **Reprodução:** as mesmas três falhas, no Windows com Node 22.24.0.
- **Correção:** cópia arquivo a arquivo em `check-pre-tool-guard.test.cjs`, mantendo a pasta com espaço e acento. Era o único `cpSync` da suíte. O teste da simulação passou a mostrar o `stderr` quando falha.

| Suíte da trava | Aprovados / falhas / pulados |
| --- | --- |
| Windows, Node 22.24.0, iniciada de um pwsh 7.7.1, como na CI | 54 / 0 / 2 |
| Windows, Node 24.21.0, iniciada de um pwsh 7.7.1 | 54 / 0 / 2 |
| Ubuntu (WSL), Node 22.24.0, sem pwsh | 30 / 0 / 4 |
| Ubuntu (WSL), Node 22.24.0, com pwsh | 40 / 0 / 5 |

## CI publicada · 24/12/2026

[Node CI 51682295777](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51682295777) verde em `38fc3f3`, que contém `b3d3a1a` e `bda1fc3`: 6 de 6 jobs. Suíte da trava com 54 / 0 / 2 no Windows e 40 / 0 / 5 no Ubuntu. Em `bda1fc3`, a trava já passava, mas a [execução 51679984956](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51679984956) ficou vermelha por um teste do Hub, tratado no [lote 150](batch-150.md). Retorno: [REP-041](../../reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md).
