---
id: "BATCH-153"
title: "Fechar 3 fugas PowerShell da trava PreToolUse e entregar FEAT-047 (instaladores pwsh 7 e presença da trava)"
status: "ready-for-review"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Três fugas PowerShell fechadas, instaladores .ps1 funcionam a partir do pwsh 7 e verificador exige a trava. Revisão favorável e CI verde; falta a homologação."
request: "REQ-151"
---

# BATCH-153 · Trava PowerShell (3 fugas) e `FEAT-047`

[REQ-151](../../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/req-151.md) · [Guia da Onda 11](../../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/README.md).

## Live Todo List

- [x] Confirmar base da Onda 11 após commit de abertura (Fase 0).
- [x] Cobrir `$x=git add -A`, `git add ., b` e `git add @(".")` em `.claude/hooks/pre-tool-guard.{ps1,sh}` e réplicas nos kits PT-BR/EN.
- [x] Corrigir `scripts/lib/mdd-memory.ps1` / instaladores `.ps1` para execução nativa a partir do PowerShell 7 (`pwsh`).
- [x] Fazer `scripts/tests/check-installers-memory.cjs` exigir presença do registro da trava nos kits protegidos.
- [x] Validar testes (`check-pre-tool-guard.test.cjs` + `check-installers-memory.cjs` sob `pwsh 7` + mutação).
- [x] Revisão independente favorável, com ressalvas ajustadas na rodada 2.
- [x] Commit `701b150`, com Node CI verde: [Node CI 51797846667](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51797846667). A MDD Python não dispara para estes arquivos.
- [ ] Homologação humana (Otávio).

## Rodada 1 · Executor A (25/12/2026)

Base `4e4ecd6`. Publicado depois, em `701b150`. Sem deploy.

### Decisões

1. **Só em modo PowerShell.** As três formas são lidas apenas onde o comando já era tratado como PowerShell. Na ferramenta `Bash`, só muda o texto entregue a `powershell -Command`.
2. **Atribuição.** O comando depois do sinal é conferido, com ou sem espaços. Vale também para `+=`, `[string]$x=`, `$h.a=` e `$a=$b=`.
3. **Vírgula.** Só a vírgula fora de aspas separa argumentos. `git add 'a, .'` e mensagens de commit continuam passando. Linha que termina em vírgula continua na seguinte.
4. **`@(...)`.** São conferidos os textos e variáveis da lista. Lista com cálculo ou comando dentro, como `@($files -replace '\\', '/')` ou `@(git diff --name-only .)`, não é avaliada, para não recusar uso legítimo.
5. **`git add .,b`, sem espaço, também é bloqueado.** O PowerShell entrega isso ao Git como um nome só, que não existe; a recusa só antecipa o erro.
6. **`Get-MddHash`** usa o .NET e fecha o arquivo e o cálculo. `Get-FileHash` era o único comando dos instaladores que faltava com o `PSModulePath` herdado: os 22 comandos usados foram conferidos nessa condição.
7. **Presença da trava.** `GUARDS`, em `check-installers-memory.cjs`, declara arquivo, evento, ferramentas e scripts de cada kit. Kit fora da lista interrompe o verificador; kit declarado sem trava que passe a trazê-la também reprova.

| Kit | Trava |
| --- | --- |
| Claude (privado e spec-driven) | `.claude/settings.json` |
| Codex | `.codex/hooks.json` |
| Gemini | `.gemini/settings.json`, `.agents/hooks.json` e `.gemini/hooks.json` |
| Copilot (privado e spec-driven) | Não tem: só instala o aviso de início de sessão |
| Cursor | Não tem: não instala hooks |

### Evidências

Node 22.24.0. No Windows, tudo iniciado de um `pwsh` 7.7.1, como na CI.

| Verificação | Aprovados / falhas / pulados |
| --- | --- |
| Suíte da trava, Windows: PowerShell 5.1, Git Bash e `pwsh` (193 s) | 59 / 0 / 3 |
| Suíte da trava, Ubuntu (WSL), sem `pwsh`, com `gawk` e com `mawk` | 32 / 0 / 4 em cada |
| Suíte da trava, Ubuntu (WSL), com `pwsh` | 43 / 0 / 6 |
| Instaladores `ps1`, matriz dos 7 kits, biblioteca **antiga**, sem o contorno | 28 / 28 / 0 |
| Instaladores `ps1`, a mesma matriz, biblioteca nova, sem o contorno | 56 / 0 / 0 |
| Instaladores `ps1`, complementares | 94 / 0 / 0 |
| Instaladores `sh`, matriz, Windows | 56 / 0 / 0 |
| Instaladores `sh`, matriz e complementares, Ubuntu (WSL) | 56 / 0 / 0 e 94 / 0 / 0 |
| Os 7 instaladores executados pelo próprio `pwsh` 7 | 7 / 0 / 0 |
| `check-agent-rules.cjs`, Windows e Ubuntu | saída 0 |

- **Comparação aleatória:** 800 comandos nos três motores, 0 divergências. As recusas novas foram todas na ferramenta `PowerShell`.
- **Mutações da trava:** 12 no `.ps1` e 7 no `.sh`, todas detectadas. Três do `.ps1` sobreviveram na primeira passada e ganharam casos de teste.
- **Mutações do registro:** 11 de 11 detectadas, nos 4 kits protegidos e no Cursor. O verificador antigo aprovava os dois kits Claude sem `PreToolUse`.
- **Tempo:** oito entradas de 95 KB, com teste. Acima da abertura do interpretador, até 0,15 s no `.ps1` e 0,35 s no `.sh` do Git Bash. O teste reprova a partir de 1 s.

| 95 KB, `.ps1`, Windows, tempo total | Antes | Depois |
| --- | --- | --- |
| `git add` com itens citados e vírgulas | 2,1 s | 0,5 s |
| `@("./a","./a",...)` | 7,6 s | 0,5 s |

### Limites

- **Continuam passando:** `git add (".")`, `@(@("."))`, `x@(".")`, `[string] $x = git add -A` com espaço depois do tipo, `$a, $b = git add -A`, `@{a=git add -A}`, `Start-Process`, `return git add -A` e os demais já listados no [BATCH-151](../onda-10-painel-hub-hooks-windows-ci/batch-151.md).
- **Tempo, no `.ps1`:** milhares de `@(...)` separados na mesma linha levam 5,6 s (antes, 22,8 s). Milhares de comandos, um por linha, levam 4,5 s, como antes.
- O verificador confere o registro e os arquivos da trava; quem a executa é `check-pre-tool-guard.test.cjs`.
- Projeto que já tem um `.claude/settings.json` próprio continua com ele, sem a trava: o instalador só o substitui com `-Force`.
- Sem prova em sessão real de Codex, Gemini CLI e Antigravity.

## Revisão independente · rodada 1 (25/12/2026)

**Parecer favorável, com ressalvas**, informado pela coordenação. Sem achado bloqueante nem importante.

- 5.976 comandos `git add` válidos, executados no PowerShell 5.1 e comparados com a trava: 0 fugas e 0 falsos positivos.
- 12 de 12 registros da trava retirados foram reprovados pelo verificador.

## Rodada 2 · Executor A (25/12/2026)

- **Tempo do `.sh` no Git Bash:** um comentário do bloco `awk` custava cerca de 0,2 s por chamada. Reescrito, a mediana voltou de 453 para 234 ms (230 ms antes deste lote). O motivo não foi encontrado: outros textos no mesmo lugar não têm o custo. Ao mudar comentários desse arquivo, meça de novo.
- **Comentário dentro de `@(...)`** em várias linhas agora é ignorado, e o texto que ele cita não conta. Treze formas foram comparadas com o que o PowerShell 5.1 entrega, sem diferença.
- **Verificador de instaladores:** no Windows, avisa quando não foi iniciado do `pwsh` 7, porque então não prova o `PSModulePath` herdado. Só avisa.

| Verificação | Aprovados / falhas / pulados |
| --- | --- |
| Suíte da trava, Windows, a partir do `pwsh` 7.7.1 | 59 / 0 / 3 |
| Suíte da trava, Ubuntu (WSL), sem `pwsh`, com `gawk` e com `mawk` | 32 / 0 / 4 em cada |
| Suíte da trava, Ubuntu (WSL), com `pwsh` | 43 / 0 / 6 |
| Instaladores `ps1`, matriz dos 7 kits, a partir do `pwsh` 7.7.1 | 56 / 0 / 0 |
| Instaladores `sh`, matriz e complementares, Ubuntu (WSL) | 56 / 0 / 0 e 94 / 0 / 0 |

Mais 250 comandos aleatórios, com comentários, nos três motores: 0 divergências. As 8 réplicas de cada script são idênticas à matriz.

### Limites acrescentados

- **Continuam passando:** `$PWD.Path` e `[string]"."` dentro de `@(...)`, crase de continuação dentro da lista e `git add $($PWD), b`.
- **Continuam passando, como antes do lote:** comentário em bloco dentro da lista (`git add @(<# x #> ".")`) e `#` colado ao texto com `)` no comentário.
- **Tempo com 95 KB, medido pelo revisor.** Acima de 15 s, o cliente encerra a trava e o comando segue sem conferência.

| Entrada | Antes do lote | Agora |
| --- | --- | --- |
| `.ps1`: `@($a) @($a) ...` | 28,8 s | 32,2 s |
| `.ps1`: `$(a) $(a) ...` | 23,7 s | 23,7 s |
| `.ps1`: `$a=$a=...` | 17,1 s | 18,6 s |
| `.ps1`: `@($a,$a,...)` | 14,0 s | 14,5 s |
| `.ps1`: `"a","a",...` | 7,4 s | 9,0 s |
| `.sh` no Git Bash: `$a=$a=...` | 0,6 s | 8,2 s |

## Revisão independente · rodada 2 (25/12/2026)

**Parecer favorável**, informado pela coordenação: 0 fugas e 0 falsos positivos em 3.966 comandos válidos com comentário `#` conferidos no PowerShell 5.1, e 0 divergência entre `.ps1` e `.sh` em 8.000.

## CI publicada · 25/12/2026

[Node CI 51797846667](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51797846667) verde em `701b150`, 11 de 11 jobs, na primeira execução.

| Verificação na CI (aprovados / falhas / pulados) | Windows | Ubuntu |
| --- | --- | --- |
| Suíte da trava | 59 / 0 / 3 | 43 / 0 / 6 |
| Instaladores, matriz | 56 / 0 / 0, em `ps1` e em `sh` | 56 / 0 / 0, em `sh` |
| Instaladores, complementares | 94 / 0 / 0, em `ps1` e em `sh` | 94 / 0 / 0, em `sh` |

Retorno: [REP-042](../../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md).
