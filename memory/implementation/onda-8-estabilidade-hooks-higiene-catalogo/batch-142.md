---
id: "BATCH-142"
title: "Bloqueio real na trava PreToolUse (git add -A, git commit -a e cópia manual) nos hooks e kits"
status: "ready-for-review"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Trava PreToolUse bloqueia de fato, na matriz e nos kits PT/EN. Revisão favorável e CI verde; falta a homologação."
summary_medium: "REQ-140 (Onda 8, FEAT-040) implementada nos hooks e configurações da matriz e dos kits, com suíte própria.\nRodada 1 reprovada, rodada 2 favorável e Node CI verde em 0bb1b9b.\nSem prova em sessão real de Codex, Antigravity e Gemini CLI; falta a homologação."
request: "REQ-140"
---

# BATCH-142 · Bloqueio real na trava `PreToolUse` (`FEAT-040`)

[REQ-140](../../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/req-140.md) · [Guia da Onda 8](../../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/README.md).

## Live Todo List

- [x] Confirmar base da Onda 8 após commit de abertura (Fase 0).
- [x] Corrigir `.claude/hooks/pre-tool-guard.ps1` e `.claude/hooks/pre-tool-guard.sh` (`exit 2`, UTF-8 íntegro, envelope `hookSpecificOutput`, `git -C ... add -A`, `git commit -a/-am` e cópia manual).
- [x] Alinhar configs e scripts de hooks na matriz (`.claude/`, `.gemini/`, `.codex/`) e nos kits `templates/{pt-br,en}/`.
- [x] Criar e validar `scripts/tests/check-pre-tool-guard.test.cjs` + `node scripts/tests/check-agent-rules.cjs`.
- [x] Revisão independente favorável.
- [x] Node CI 6/6 verde em `0bb1b9b`, com a suíte da trava: [Node CI 51443531996](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51443531996).
- [ ] Homologação humana (Otávio).

## Rodada 1 · Executor B (23/12/2026)

Base `81618d5`. Sem commit: o Git é de outro agente. Alterados 29 arquivos (2 scripts e 3 JSON da matriz, 16 scripts e 8 JSON dos kits) e criada a suíte `scripts/tests/check-pre-tool-guard.test.cjs`.

### Contrato por cliente

| Cliente | Confirmado na documentação oficial em 23/12/2026 | Sem prova |
| --- | --- | --- |
| [Claude Code](https://code.claude.com/docs/en/hooks) | Comando em `tool_input.command`. `exit 2` bloqueia; `exit 1` não. Com `exit 2` o JSON **não** é ignorado: se ele também bloqueia, o motivo vem do JSON, senão do `stderr`. O hook roda na pasta atual da sessão, que muda com `cd`; a raiz vem em `CLAUDE_PROJECT_DIR`. No Windows o padrão é Git Bash, ou PowerShell se ele faltar. | Bloqueio em sessão real. |
| [Codex](https://learn.chatgpt.com/codex/hooks.md) | `.codex/hooks.json`; shell casa como `Bash`, comando em `tool_input.command`. Bloqueia com `hookSpecificOutput` ou `exit 2` + `stderr`. `commandWindows` substitui `command` no Windows. Recomenda resolver o caminho pela raiz do Git. Hook alterado fica desligado até nova confiança em `/hooks`. | Sessão real. O shell (`cmd /C`, `$SHELL -lc`) foi lido no [código do Codex](https://github.com/openai/codex/blob/main/codex-rs/hooks/src/engine/command_runner.rs), não na documentação. |
| [Antigravity](https://antigravity.google/docs/hooks) | Comando em `toolCall.args.CommandLine`. Só bloqueia com **`exit 0`** e `{"decision":"deny"}`; código diferente de zero é falha e **libera** o comando. Uma única linha de comando, em `cmd.exe` no Windows e `sh` nos demais. O arquivo lido é `.agents/hooks.json`. | Leitura de `.gemini/hooks.json` (a documentação não a prevê), pasta de trabalho do hook e sessão real. |
| [Gemini CLI](https://geminicli.com/docs/hooks/reference.md) | Evento `BeforeTool` em `.gemini/settings.json`; `exit 2` + `stderr` bloqueia. | Os kits não registram esse evento. O script aceitaria o payload. |

### Decisões

1. **Antigravity sai com 0, não com 2 (exceção declarada, à espera do Arquiteto Master).** A REQ pede `exit 2` para todo padrão proibido e também o contrato oficial de cada cliente; nesse cliente os dois se contradizem e `exit 2` deixaria o comando passar. Vale para payload com `toolCall` ou argumento `antigravity`. Os demais usam `exit 2`, JSON e `stderr`.
2. **Falha não trava o agente.** Payload vazio, inválido ou sem comando, e erro interno: `exit 0`, como antes. No `.sh`, se faltarem `jq`, `python3`, `php` e `node`, ou o `awk`, sai 0 com aviso no `stderr`.
3. **Análise por palavras**, não por texto: aspas, escapes, separadores, comentários, redirecionamentos e heredoc. Texto proibido em mensagem, `echo`, `grep` ou corpo de heredoc passa. São analisados por dentro `$(...)`, crases, subshell, blocos, `bash -c`, `eval`, `iex`, `powershell -Command`, `cmd /c` e prefixos como `sudo`, `env`, `timeout` e `xargs`.
4. **`git commit -ma` bloqueia**, por exigência da REQ, embora para o Git signifique mensagem `a`. `-mabc` passa.
5. **Também bloqueados por equivalência**: `git stage`, `--no-ignore-removal`, `git add *`, `..`, `:/`, `:(top)` e `$PWD`.
6. **Espelho local** é `dev-environment/.../sites`, `data/sites` relativo ou `sites/<host>` com host `localhost`, `*.local`, `*.localhost` ou `*.test`. Qualquer argumento da cópia conta, inclusive a origem (decisão mantida e levada ao Master). `sites-available` e `src/sites` passam.
7. **Portabilidade**: Claude escolhe `powershell` ou `bash` na própria linha e usa `CLAUDE_PROJECT_DIR`; Codex usa `command` e `commandWindows` a partir da raiz do Git; Antigravity usa `powershell ... || bash ...`, válido em `cmd` e `sh`.
8. O `.ps1` fica só em ASCII, porque o PowerShell 5.1 lê arquivo sem BOM como ANSI. Os kits EN mantêm a mensagem em português, como antes, pela paridade byte a byte.

### Evidências

| Ambiente | Motores | Resultado |
| --- | --- | --- |
| Windows 11, Node 24 | Windows PowerShell 5.1 e Git Bash | 20 aprovados, 1 pulado (só POSIX), já na árvore |
| Windows 11 | anterior + PowerShell 7.7.1 em amostra | 26 aprovados, 2 pulados, na cópia de trabalho |
| Ubuntu 22.04 (WSL), Node 22 | PowerShell 7.7.1 e bash 5.1 com gawk | 21 aprovados, 61 s |
| Ubuntu 22.04 (WSL) | bash 5.1 com mawk e com busybox awk; bash 3.2.57 compilado | 14 aprovados em cada, cerca de 4 s |

- 2.400 comandos aleatórios comparados entre `.ps1` e `.sh` ao longo do desenvolvimento: nenhuma divergência; só 66 deles bloqueavam.
- 7 mutações no `.sh` (como `exit 1`, texto corrompido e Antigravity com 2): todas reprovadas pela suíte.
- `node scripts/tests/check-agent-rules.cjs`: aprovado, saída 0.
- `node scripts/tests/check-sync-back.cjs`: 208 execuções, 1.000 verificações, 0 falhas (antes da correção de CRLF abaixo, que só mudou o conteúdo dos scripts).

### Limites

- É proteção contra descuido, não barreira de segurança. Não cobre alias do Git, variáveis (`$x`), scripts chamados por arquivo, `env -S`, `ssh`, `find -exec`, `Start-Process`, heredoc entregue a um shell, `git commit .`, `git add ":!x"`, `git add "$(git rev-parse --show-toplevel 2>/dev/null)"`, `git add $(  pwd  )`, `git add $PWD.Path`, `cd <espelho> && cp a .` nem `rsync`, `scp`, `mv` e `docker cp`.
- Claude no Windows sem Git Bash: a linha da rodada 1 era só de `sh`, falhava no PowerShell e, nesse ambiente, **bloquearia todos os comandos**. Corrigido na rodada 2.
- Erro de sintaxe do bash também sai com 2: um `.sh` corrompido bloquearia tudo. O caso real, checkout em CRLF usado pelo WSL, foi reproduzido, corrigido no script e coberto por teste.
- O awk do macOS não foi testado; bash 3.2 foi, em Linux.

### Pendências fora do escopo

- Antigravity: registrar a trava em `.agents/hooks.json`, na matriz e no kit. `GEMINI.md` afirma um bloqueio que a documentação não sustenta em `.gemini/hooks.json`.
- Codex: aprovar de novo o hook em `/hooks`.
- `.gitattributes` com `*.sh text eol=lf`, como segunda proteção.
- O `Stop` de `.gemini/hooks.json` escreve texto onde o Antigravity espera JSON; não foi alterado.

## Revisão independente · rodada 1 (23/12/2026)

**Reprovado.** Achado que bloqueia: A1, a linha do Claude em Windows sem Git Bash. Ajustes pedidos: limite de tempo e de tamanho (A2), custo da suíte (A3), outras formas da pasta inteira (A4) e lacunas de teste e de aviso (A6). A5 manteve a regra de cópia a partir do espelho, com decisão do Master. O revisor confirmou na documentação o `exit 0` do Antigravity.

## Rodada 2 · Executor B (23/12/2026)

- **A1.** Pela [documentação](https://code.claude.com/docs/en/hooks.md) ("Failed hooks on Windows without Git Bash"), um `PreToolUse` em forma de shell que sai com código diferente de 0 e 2 bloqueia a ação nesse ambiente. A linha agora vale em `sh`, Git Bash e PowerShell: para o `sh`, a parte final é comentário; para o PowerShell, o comentário é a parte inicial.
  - Não há forma documentada mais simples: `args` com `powershell.exe` não existe no Linux e no macOS, e `"shell": "powershell"` exige PowerShell nesses sistemas.
  - Diferença em relação ao texto do revisor: a parte do PowerShell usa `$env:CLAUDE_PROJECT_DIR`, forma documentada que não depende de o cliente reescrever `${CLAUDE_PROJECT_DIR}`.
  - `"onFailure": "continue"` garante que falha do hook não trave o agente. O campo existe desde a v2.1.295. As versões 1.0.128 e 2.0.77, lidas no pacote npm, validam o hook com esquema que descarta campos desconhecidos; as intermediárias não foram conferidas.
- **A2.** `"timeout": 15` em Claude e Codex. O custo por palavra e entre aspas no `.ps1`, e o quadrático de heredoc e aspas simples no `.sh`, foram removidos. Acima de cerca de 100 mil caracteres o comando é liberado com aviso no `stderr`; no `.sh`, no Windows, o corte pode ocorrer um pouco antes (visto com 95 mil), só no motor secundário.
- **A3.** O pwsh roda uma amostra, os permitidos vão em grupos no PowerShell e cada variante de configuração é executada uma vez. No CI, `--test-timeout=480000` e job de 20 minutos.
- **A4.** Bloqueiam também `$PWD/`, `$pwd`, `pwd` em crase, `(Get-Location)` e `$(git rev-parse --show-toplevel)`.
- **A6.** `git add a.txt # git add -A` entrou nos permitidos; o `.sh` avisa quando falta `awk`.

### Tamanho x tempo

Comando inteiro analisado, em segundos, incluindo a abertura do processo. `antes` é a rodada 1.

| Conteúdo | PS 5.1 50 KB antes | PS 5.1 50 KB | PS 5.1 100 KB antes | PS 5.1 100 KB | Git Bash 100 KB | pwsh Linux 100 KB | bash Linux 100 KB |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Palavras | 2,3 | 0,5 | 4,2 | 0,3 | 0,4 | 0,6 | 0,1 |
| Argumentos de `git add` | 1,6 | 0,6 | 2,7 | 0,8 | 0,3 | 0,8 | 0,1 |
| Argumentos de `cp` | 1,7 | 0,5 | 2,8 | 0,7 | 0,3 | 0,8 | 0,1 |
| Palavras entre aspas | 6,7 | 0,4 | 13,1 | 0,4 | 0,4 | 0,8 | 0,1 |
| Heredoc | 0,4 | 0,3 | 0,5 | 0,4 | 0,2 | 0,7 | 0,1 |
| Uma linha de comando por linha | 2,7 | 1,7 | 4,7 | 3,1 | 0,2 | 3,6 | 0,1 |
| Mensagem com crases a cada 10 caracteres | 7,3 | 3,9 | 16,3 | 7,0 | 0,2 | 5,1 | 0,2 |
| Só `$(...)` | 6,6 | 5,2 | 13,3 | 10,9 | 0,4 | 7,8 | 0,1 |

### Evidências

| Ambiente | Resultado |
| --- | --- |
| Windows 11, árvore real | 20 aprovados, 1 pulado (só POSIX), 57 s; 72 s limitado a 2 núcleos (eram 96 s na medição do revisor) |
| Windows 11 com pwsh 7.7.1 em amostra, cópia | 26 aprovados, 2 pulados, 52 s |
| Ubuntu (WSL), bash 5.1 e pwsh 7.7.1 em amostra | 21 aprovados, 14 s |
| Ubuntu (WSL), mawk, busybox awk e bash 3.2.57 | 14 aprovados em cada, cerca de 3 s |

- **Linha do Claude**, em pasta com espaço e acento e a partir de outra pasta: bloqueia e permite como deve em Git Bash, `powershell -Command`, `pwsh -Command` (Windows) e `sh` (Ubuntu). No Windows o `PATH` tinha Git Bash; a falta dele foi simulada chamando o PowerShell diretamente.
- **Mutações afetadas**: 10 aplicadas (3 na linha do Claude, 4 no `.ps1`, 3 no `.sh`), 10 reprovadas, inclusive a do `#` no `.ps1`.
- **Comparação aleatória** `.ps1` x `.sh`: 1.100 comandos, 397 bloqueados, nenhuma divergência.
- `node scripts/tests/check-agent-rules.cjs`: saída 0. Paridade matriz e kits: aprovada na suíte.
- **Sessão real**, informada pela coordenação: `git -C <repo temporário> add -A` pela ferramenta Bash do Claude Code foi recusado pelo script novo. Prova o script e o `exit 2`; **não** prova a linha nova do `settings.json`.
- Nesta rodada, a CI ainda não tinha rodado (resultado no fim do lote).

## Revisão independente · rodada 2 (23/12/2026)

**Parecer favorável, sem bloqueio** (Revisor D4).

- A linha lida do JSON real foi aprovada em PowerShell 5.1, Git Bash e `sh`/`dash`/`bash` no WSL.
- 208 comandos sem falso positivo novo; suíte de 72 s com 2 núcleos.
- Não verificado: máquina real sem Git Bash, linha nova carregada por uma sessão, sessões reais de Codex, Antigravity e Gemini CLI, macOS e CI.
- A homologação segue aberta; status `ready-for-review`.

## CI publicada · 23/12/2026

[Node CI 51443531996](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51443531996), commit `0bb1b9b`, tentativa 1: 6 de 6 jobs verdes. Suíte da trava com 27 / 0 / 1 no Windows e 21 / 0 / 0 no Ubuntu; `check-agent-rules.cjs` aprovado nos dois. Retorno: [REP-039](../../reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md).
