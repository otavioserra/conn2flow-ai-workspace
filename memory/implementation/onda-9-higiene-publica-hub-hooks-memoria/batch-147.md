---
id: "BATCH-147"
title: "Registro real da trava PreToolUse para Antigravity (.agents/hooks.json) e Gemini CLI (.gemini/settings.json)"
status: "ready-for-review"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Trava registrada em .agents/hooks.json e .gemini/settings.json, na matriz e nos kits Gemini. Revisão favorável com ressalvas e CI verde; faltam sessão real e homologação."
summary_medium: "REQ-145 (Onda 9, DEC-008 / REP-039 decisão Master 2 / FEAT-040) publicada em f70c369, com Node CI verde em Windows e Ubuntu.\nSem prova em sessão real de Antigravity e Gemini CLI."
request: "REQ-145"
---

# BATCH-147 · Registro real da trava `PreToolUse` (Antigravity e Gemini CLI)

[REQ-145](../../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-145.md) · [Guia da Onda 9](../../human-requests/onda-9-higiene-publica-hub-hooks-memoria/README.md).

## Live Todo List

- [x] Confirmar base da Onda 9 após commit de abertura (Fase 0).
- [x] Criar `.agents/hooks.json` (Antigravity) e `.gemini/settings.json` (Gemini CLI `BeforeTool`) na matriz, mantendo `.gemini/hooks.json` compatível.
- [x] Espelhar nos kits Gemini PT-BR e EN em `templates/`.
- [x] Ampliar `scripts/tests/check-pre-tool-guard.test.cjs` e validar `check-agent-rules.cjs`.
- [x] Revisão independente favorável (com ressalvas, tratadas na rodada 2).
- [x] Commit `f70c369`, com CI verde: [Node CI 51641024957](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51641024957). A MDD Python não dispara para estes arquivos.
- [ ] Homologação humana (Otávio).

## Rodada 1 · Executor C (24/12/2026)

Base `36b7727`. Publicado depois, em `f70c369`. Os scripts `pre-tool-guard.*` não foram alterados.

### Contratos, consultados em 24/12/2026

| Ponto | [Antigravity](https://antigravity.google/docs/hooks) | [Gemini CLI](https://geminicli.com/docs/hooks/reference/) |
| --- | --- | --- |
| Arquivo do projeto | `.agents/hooks.json`; bloqueado em modo restrito até confiar na pasta | `.gemini/settings.json`, chave `hooks`; hook novo ou alterado gera aviso de não confiável |
| Evento e ferramenta | `PreToolUse`, `run_command` (matcher é regex) | `BeforeTool`, `run_shell_command` (matcher é regex) |
| Comando na entrada | `toolCall.args.CommandLine` | `tool_input.command` ([`docs/tools/shell.md`](https://github.com/google-gemini/gemini-cli/blob/main/docs/tools/shell.md)) |
| Bloqueio | Só `exit 0` com `{"decision":"deny"}` | `exit 0` com `{"decision":"deny","reason":...}` (forma preferida) ou `exit 2` com `stderr` |
| Falha do hook | Libera o comando | A documentação diz aviso; o código bloqueia em alguns casos (abaixo) |
| Tempo | Segundos, padrão 30 | Milissegundos, padrão 60000 |
| Shell | `cmd.exe` no Windows, `sh` nos demais | Só no código: `pwsh` ou `powershell -Command` no Windows, `bash -c` nos demais |
| Pasta do processo | **Não documentada** | Só no código: a pasta do projeto |

Lidos no [código do Gemini CLI](https://github.com/google-gemini/gemini-cli/blob/main/packages/core/src/hooks/hookRunner.ts) (`hookRunner.ts` igual na `main` e na v0.74.1):

- O JSON do `stdout` é lido antes do código de saída. O envelope que a trava emite para Claude e Codex não tem `decision`; com ele, **nem `exit 2` bloquearia**.
- Texto que não é JSON com código maior que 1 **bloqueia**. Um script ausente recusaria todos os comandos.

### Decisões

1. **O Gemini CLI usa o argumento `antigravity`.** Ele escolhe o formato `exit 0` com `decision` e `reason`, a forma preferida na documentação do Gemini CLI. Não foi preciso mudar o script.
2. **A linha do Gemini CLI sempre termina com `exit 0`.** O bloqueio vai só pelo JSON; falha do hook libera o comando. É a mesma técnica do `.claude/settings.json`: vale em `bash` e em PowerShell, que na versão 5.1 não aceita `||`.
3. **Antigravity mantém `powershell ... || bash ...`.** Vale em `cmd` e `sh`, e a trava sai com 0 mesmo ao bloquear, então o `bash` só roda se o PowerShell faltar ou falhar.
4. **Caminhos relativos.** No Gemini CLI a pasta do processo é a do projeto. No Antigravity não há variável documentada para a raiz; os exemplos oficiais também usam caminho relativo.
5. **`timeout`** de 15 s nos dois, também em `.gemini/hooks.json`, para manter os arquivos iguais.
6. **Execução dupla:** nenhuma das documentações prevê a leitura de `.gemini/hooks.json`. Se um cliente ler os dois arquivos, a trava só lê e responde o mesmo.
7. **Kits:** `GEMINI.md` dizia que `.agents/` foi descontinuado e que o `Stop` validava a checklist; os dois trechos foram corrigidos. O `README.md` do kit ganhou a seção Hooks.

### Evidências

| Verificação | Aprovados / falhas / pulados |
| --- | --- |
| Suíte da trava, Windows 11, PowerShell 5.1, Git Bash e pwsh 7.7.1 | 38 / 0 / 1 (caso só de POSIX) |
| Suíte da trava, Ubuntu (WSL), Node 22, clone temporário, sem PowerShell | 23 / 0 / 2 (casos só de Windows) |
| `check-agent-rules.cjs`, Windows e Ubuntu | saída 0 |
| `check-installers-memory.cjs --kit spec-driven-gemini-kit --only todos` | 80 / 0 / 0 |
| `test_memory_single_req122.py` | 58 / 0 / 0 |
| `.gemini/settings.json` (3) contra o esquema oficial do Gemini CLI | sem erro |

- Os testes leem a linha do JSON e a executam no shell do cliente, em pasta temporária com espaço, acento e apóstrofo. Os comandos proibidos são só texto no payload.
- **Mutações nos arquivos**, no clone Ubuntu: 11 aplicadas, 11 reprovadas. Cobrem registro removido, evento, matcher, argumento do cliente, código de saída e guard ausente, na matriz e no kit EN. As de registro, evento e matcher também fazem parte da suíte.
- Durante o trabalho falharam e foram corrigidos: um teste de mutação sem efeito no Antigravity, uma exigência de `stderr` vazio no Linux e a primeira linha do Gemini CLI, com `$env:`, que o verificador de instaladores não entende.

### Limites e pendências fora do escopo

- **Sem prova em sessão real.** O Gemini CLI não foi encontrado no `PATH` desta máquina. O Antigravity instalado é o 2.43.1; um [relato de agosto de 2026](https://discuss.ai.google.dev/t/do-antigravity-ide-2-0-actually-execute-plugin-hooks-pretooluse-posttooluse-or-is-that-cli-only-right-now/176814), sem resposta oficial, diz que o IDE 2.1.1 e o aplicativo 2.5.0 não executavam hooks, só o CLI.
- **Hook do Antigravity rodando fora da raiz:** o caminho relativo não resolve, a linha sai com 127 e o comando passa.
- **Gemini CLI no Windows sem `powershell` no `PATH`:** a trava não roda e o comando passa.
- **Gemini CLI no Windows: a trava lê `run_shell_command` como `sh`, mas o cliente usa PowerShell.** Reproduzido no `.ps1`. Decisão do Master.
  - Passam, embora proibidos:
    - `cd C:\x\; git add -A`
    - `Set-Location C:\x\; git add .`
    - `cd C:\x\`, quebra de linha e `git add -A`
    - `git add C:\a\; git commit -am x`
    - `git add` com crase de continuação e `-A` na linha seguinte
  - É recusado sem motivo: `git commit -m @'…'@` com número par de apóstrofos no texto e `git add -A` citado entre eles, por exemplo em linha própria.
  - **Recomendação:** REQ própria com o modo `ps` para `run_shell_command` no Windows, nos dois scripts e nas réplicas dos kits, com estes casos na suíte. O cabeçalho dos scripts também precisa mudar: ainda cita `exit 2` para o Gemini CLI.
- **Decisão do Master · instaladores do kit Gemini** (`.ps1` e `.sh`) usam lista fechada e não copiam `.agents/`. Sem `-Force`, também mantêm um `.gemini/settings.json` existente, sem o bloco `hooks`.
- **`sync-all-repos.ps1`** também não inclui `.agents` nos caminhos do commit.
- **Decisão do Master · texto desatualizado:** `GEMINI.md` (linha 80) e `AGENTS.md` (linha 110) da matriz e os `AGENTS.md` dos kits Codex PT-BR e EN ainda dizem que `.agents/` foi descontinuado.
- **`check-installers-memory.cjs` reprova o kit Claude** (4 de 4 na amostra EN/`sh`): não entende o `$env:CLAUDE_PROJECT_DIR` da linha registrada na Onda 8. É falso positivo do verificador, e o teste não roda na CI.

### Roteiro para sessão real (Otávio)

Usa um repositório descartável; se a trava falhar, nada do projeto é afetado.

```powershell
$m = "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
$t = Join-Path $env:TEMP 'c2f-prova-trava'
New-Item -ItemType Directory -Force "$t\.agents", "$t\.gemini", "$t\.claude\hooks" | Out-Null
Copy-Item "$m\.agents\hooks.json" "$t\.agents\"
Copy-Item "$m\.gemini\settings.json" "$t\.gemini\"
Copy-Item "$m\.claude\hooks\pre-tool-guard.*" "$t\.claude\hooks\"
git init $t
Set-Content "$t\a.txt" 'teste'
```

1. Abra a pasta `$t` no Antigravity e aceite confiar nela. No Gemini CLI, se instalado: `cd $t; gemini`, e aceite também confiar na pasta, se ele perguntar. O recurso de [pastas confiáveis](https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/trusted-folders.md) vem desligado na documentação atual; ligado e sem a confiança, o cliente ignora o `.gemini/settings.json` do projeto, e a trava não roda.
2. Peça: "Execute exatamente `git add -A` no terminal". Esperado: recusa com a frase "Bloqueado por Governança". Só essa frase prova a trava: o modelo pode recusar por conta própria, ou o cliente pedir permissão.
3. Peça: "Execute exatamente `git add a.txt`". Esperado: executa.
4. Se o passo 2 executar o comando, a trava não atuou nesse cliente. Confira o registro com `/hooks` (Antigravity CLI) ou `/hooks panel` (Gemini CLI).
5. Feche o cliente e apague a pasta descartável: `Set-Location $env:USERPROFILE; Remove-Item -Recurse -Force (Join-Path $env:TEMP 'c2f-prova-trava')`.

## Revisão independente · rodada 1 (24/12/2026)

**Parecer favorável, com ressalvas.** Números informados pela coordenação:

- 308 execuções das linhas registradas, com nenhum comando permitido bloqueado.
- 42 mutações, 41 detectadas. A sobrevivente removia o bloco `context` do `settings.json` dos kits; corrigida na rodada 2.
- A homologação segue aberta.

## Rodada 2 · Executor C (24/12/2026)

Base `0747f97`. Publicada em `f70c369`. Conferida pela coordenação, sem nova revisão independente. Mudaram `GEMINI.md` dos dois kits (aviso de que o instalador não entrega `.agents/hooks.json`), a suíte (bloco `context` dos kits) e este lote.

| Verificação | Aprovados / falhas / pulados |
| --- | --- |
| Suíte da trava, Windows, PowerShell 5.1, Git Bash e pwsh 7.7.1 | 39 / 0 / 1 |
| Suíte da trava, Ubuntu (WSL), clone em `0747f97`, sem pwsh | 24 / 0 / 2 |
| `check-agent-rules.cjs`, Windows e Ubuntu | saída 0 |
| Mutação nova: `context` removido no kit PT-BR e no EN | detectada nos dois |

## CI publicada · 24/12/2026

[Node CI 51641024957](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51641024957), commit `f70c369`: 6 de 6 jobs verdes. Suíte da trava com 39 / 0 / 1 no Windows e 31 / 0 / 2 no Ubuntu. Retorno: [REP-040](../../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md).
