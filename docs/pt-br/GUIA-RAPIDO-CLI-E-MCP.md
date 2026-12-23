---
verified_at: fb46fe7
verified_in: BATCH-094
sources:
  - ../../tools/mdd-client/src/mdd_client/cli.py
  - ../../scripts/skills/sync-skills.cjs
  - ../../scripts/install-spec-driven-codex-kit.ps1
  - ../../scripts/setup-mcp-connectors.ps1
  - ../../mcp-hub/src/server.ts
  - ../../mcp-hub/src/tools/dispatchTask.ts
  - ../../mcp-hub/src/tools/c2fCommand.ts
  - ../../mcp-hub/src/tools/gitNotices.ts
---


# Guia rápido: CLI Core, MDD e MCP

[English](../en/QUICKSTART-CLI-AND-MCP.md) · [Índice da documentação](README.md)

## Escolha o repositório e a ferramenta

| Ferramenta | Repositório | Finalidade | Disponibilidade |
| --- | --- | --- | --- |
| c2f | Core conn2flow | Recursos do produto, ambiente e pipelines de projeto | Implementado no repositório separado do Core |
| Sincronizador de skills | conn2flow-ai-workspace | Auditar/propagar skills canônicas | Implementado |
| MCP conn2flow-hub | conn2flow-ai-workspace/mcp-hub | Rodar comandos Core, enfileirar tarefas e registrar recibos | Implementado em TypeScript |
| MDD Client / MDD Hub Python | tools/mdd-client e tools/mdd-hub | Memória local, relatórios e monitoramento de documentação | Disponíveis a partir do código-fonte |

## CLI Core

Na raiz do Core, comece pela ajuda. Seus comandos não rodam pela pasta cli/ deste workspace.

```sh
./c2f help
./c2f resources:sync
./c2f manager:update-all
./c2f project:update-all <id>
```

No PowerShell, use `.\c2f.ps1 help`; diretamente em PHP, use `php cli/c2f.php help`. Os exemplos de pipeline exigem ambiente de teste configurado e as skills pertinentes do Core. Rode pipelines de recursos e atualização um por vez em foreground com logs visíveis; nunca os substitua por cópia de arquivos para espelhos de teste. Confirme o alvo antes de operar projetos.

## Skills canônicas e novos projetos

Na raiz da matriz, use:

```sh
node scripts/skills/sync-skills.cjs
node scripts/skills/sync-skills.cjs --apply c2f-ai-features
```

O padrão é auditoria sem escrita. Aplicar uma skill nomeada escreve nos kits configurados e preserva skills locais exclusivas e traduções declaradas. O instalador Codex existente aceita TargetRepoPath e Language:

```powershell
.\scripts\install-spec-driven-codex-kit.ps1 -TargetRepoPath "C:\projects\my-project" -Language pt-br
```

Os sete instaladores (Shell e PowerShell) usam `memory/` como única memória operacional; o SDD segue como fundamento conceitual do MDD. Eles aceitam duas opções novas: `--dry-run` (`-DryRun`) mostra o plano sem escrever nada, e `--migrate-sdd` (`-MigrateSdd`) autoriza incorporar uma pasta `sdd` legada em `memory/` e retirá-la da raiz após prova por SHA-256. `--force` vale só para arquivos do kit e nunca decide conflito de memória.

| Código | Significado |
| --- | --- |
| 0 | Sucesso (ou `--dry-run` com plano viável) |
| 1 | Erro de uso ou argumento |
| 2 | Destino inseguro (`memory` ou `sdd` é arquivo, link simbólico ou junção, caminho que escapa da raiz), trava `.mdd-migration/.lock` presente (confira que nenhum instalador roda e remova a trava órfã recursivamente: no Shell `.mdd-migration/.lock` é uma pasta com o arquivo `owner`, no PowerShell é um arquivo; o PID do Git Bash é o do MSYS e pode não aparecer no Gerenciador de Tarefas) ou caminho acima de 260 caracteres no Windows PowerShell 5.1 (use caminho curto ou `pwsh`) |
| 3 | Pasta `sdd` sem `--migrate-sdd`: plano impresso, nada escrito |
| 4 | Conflito (conteúdo, caixa do nome, identificador, `CURRENT.md`): nada escrito; resolva movendo ou renomeando um lado |
| 5 | Falha na migração: destino restaurado |

Cada migração grava a recuperação em `.mdd-migration/<AAAAMMDDTHHMMSSZ>/` (cópia de `sdd`, `memory-before/`, manifestos TSV, `state`). Uma execução interrompida é restaurada pela execução seguinte, e repetir a instalação após o sucesso não altera a memória. Esse instalador não implementa `mdd init` nem comprova que um satélite migrou.

## MDD Client

Na raiz do repositório, instale o Client em um ambiente virtual ativo com Python 3.11+.

```sh
python -m pip install -e tools/mdd-client
mdd init ./my-project --type software --kits
mdd status --path ./my-project
mdd feedback list --json
mdd eval
```

Consulte `mdd feedback submit --help` e `mdd feedback triage --help` para os argumentos obrigatórios. Rode os exemplos de feedback e eval na raiz da matriz. O [guia Python](GUIA-ECOSSISTEMA-PYTHON-MDD.md) descreve a sincronização, o roteamento do feedback, a quarentena e os cenários de regressão.

## Configuração do MCP Hub

O [servidor Hub](../../mcp-hub/src/server.ts) usa JSON-RPC por stdin/stdout. Instale/compile em mcp-hub/ com npm ci e npm run build, depois configure o cliente para iniciar Node com caminho absoluto para mcp-hub/dist/index.js. O repositório também fornece configuração Docker Compose; Docker é opcional para o conector Node local.

```json
{
  "mcpServers": {
    "conn2flow-hub": {
      "command": "node",
      "args": ["C:/projects/conn2flow-ai-workspace/mcp-hub/dist/index.js"]
    }
  }
}
```

Essa é a estrutura de conector usada pelo injector do repositório; confira o formato de configuração do cliente alvo antes de aplicar. O setup-mcp-connectors.ps1 atual também escreve uma entrada legada .agents/mcp_config.json. A matriz agora exige configuração em .gemini/; não trate a entrada legada como canônica. Esta alteração documental mantém o helper e registra a divergência.

O conector Python roda `mdd mcp` por stdio por padrão. Configure o caminho absoluto do executável no ambiente virtual se o cliente MCP não encontrar `mdd` no PATH. As tools `submit_skill_feedback` e `list_skill_feedback` também estão em `conn2flow-hub`. A triagem usa o CLI do Client.

## Ferramentas, modos e evidências

| Ferramenta | Entrada obrigatória | Resultado |
| --- | --- | --- |
| c2f_run_command | command; args e repoPath absoluto opcionais | exitCode, stdout, stderr, duração e success do CLI Core |
| dispatch_task | repo, req_id, prompt; mode opcional | Registro JSON de tarefa em tasks/ |
| report_completion | batch_id, status (success/failed), logs | Recibo de conclusão; task_id/req_id/role opcionais correlacionam o trabalho |
| log_session_event | batch_id, agent_id, role, summary | Evento de timeline de sessão compartilhada |

dispatch_task aceita **supervised**, **live_autonomous** e **headless_autonomous**; o padrão é supervised. Ele grava o registro da fila, sem iniciar daemon Python ou executar um lote autonomamente. O watcher VS Code observa alterações em tarefas e recibos. Inclua projeto alvo, raiz absoluta, requisição, lote, escopo e condições de parada nos prompts.

Os modos headless/monitored/reviewer de evolução do MDD Hub Python são outra interface. Um recibo de sucesso descreve verificações executadas; não substitui revisão independente nem homologação humana. Consulte o [playbook do workflow](PLAYBOOK-ORQUESTRACAO-MULTI-AGENTES.md).

## Aviso antes de uma operação Git

Quando vários agentes trabalham no mesmo repositório, um commit, merge ou troca de branch feito por um deles muda a base dos outros. O `conn2flow-hub` tem um canal opcional para avisar antes e saber quem respondeu. Ele cobre só as sessões que entraram no canal, nesta máquina. **O Hub nunca executa Git nem autoriza Git:** a permissão continua vindo do workflow, da requisição e do operador. O procedimento manual do [workflow](../../memory/process/01-WORKFLOW.md) segue valendo, e o canal o complementa.

Termos usados aqui: **raiz** é o repositório com todas as suas worktrees (pastas de trabalho ligadas ao mesmo repositório); **HEAD** é o commit em que a pasta está; **base** é a branch e o HEAD no momento do aviso; **autor** é a sessão que vai executar a operação.

### Quatro coisas diferentes

| Situação | O que significa | O que não significa |
| --- | --- | --- |
| Entrega (`delivered`) | A sessão consultou o Hub e o aviso apareceu na resposta | Que alguém leu ou concordou |
| Ciência (`received`) | A sessão diz que sabe da operação | Que parou de gravar |
| Prontidão (`ready`) | A sessão promete não gravar até o aviso ser encerrado | Que o commit está autorizado |
| Permissão de Git | Vem do workflow, da requisição e do operador | Nunca vem do Hub: toda resposta traz `authorizesGit: false` |

### Ativação

O canal vem desligado. Ativar é decisão do operador, feita na configuração de cada cliente: defina `C2F_HUB_GIT_NOTICE_DIR` no processo do Hub e reinicie o cliente. Use o caminho absoluto de uma pasta exclusiva, em disco local, fora do OneDrive, de compartilhamentos de rede e de repositórios. Todos os clientes precisam apontar para a mesma pasta.

```json
{
  "mcpServers": {
    "conn2flow-hub": {
      "command": "node",
      "args": ["C:/projects/conn2flow-ai-workspace/mcp-hub/dist/index.js"],
      "env": { "C2F_HUB_GIT_NOTICE_DIR": "C:/c2f-git-notices" }
    }
  }
}
```

### Passo a passo

1. **Todos entram.** Cada sessão chama `git_notice_join` com a pasta de trabalho e guarda a credencial devolvida. A presença vale 15 minutos por padrão e se renova a cada chamada.
2. **O autor avisa.** Chama `git_notice_open` com a operação, a REQ e o lote. Só existe um aviso aberto por raiz: se outro autor chegou antes, a resposta é `operation_conflict`, e é preciso esperar. Sessões que não usam o Hub entram em `unsupported_sessions`.
3. **O autor pede a consulta.** O Hub não chama ninguém. Avise cada sessão pelo meio de sempre para que ela consulte.
4. **As outras sessões respondem.** Chamam `git_notice_list` e depois `git_notice_respond` com `busy`, `received` ou `ready`. Responda `ready` só sem trabalho pendente e com o seu HEAD igual ao do aviso, se a pasta for a mesma. Se voltar a trabalhar antes do início, responda `busy`.
5. **O autor pede o início.** Chama `git_notice_advance` com `begin`. Falta de resposta, `received`, `busy` ou presença expirada bloqueiam. Sessão sem suporte, ou ninguém conectado, exige `manual_evidence_ref`: a REQ, o lote ou o relatório em que você registrou a conferência feita por fora. Se a base mudou, o aviso é cancelado: volte ao passo 2 e colha todas as respostas de novo.
6. **O autor decide.** Prossiga só com `newStart: true`. `idempotent: true` é repetição, não nova liberação. Com `basis: confirmed`, todas as sessões registradas responderam. Com `basis: manual`, parte da prontidão é declaração: confira as sessões listadas por fora e siga só com registro dessa conferência; sem ele, cancele.
7. **O autor executa o Git.** Releia branch e HEAD imediatamente antes. Se mudaram, cancele e volte ao passo 2. Use caminhos explícitos no commit.
8. **O autor encerra.** Chame `conclude`, que registra o HEAD anterior e o novo, ou `cancel` se nada foi feito.
9. **Todos releem a base.** Cada sessão consulta o desfecho e lê o novo HEAD antes de continuar.

Campos que o cliente precisa guardar ou repetir:

| Campo | Onde é usado | Valor |
| --- | --- | --- |
| `session_id`, `session_token` | Em todas as chamadas depois do `join` | `sessionId` e `sessionToken` devolvidos por `git_notice_join`. O token aparece uma única vez: não o copie para mensagens nem para arquivos de memória |
| `request_id` | `git_notice_open` | 32 caracteres hexadecimais minúsculos, criados pelo autor. Use o mesmo ao repetir a chamada e um novo para cada novo aviso |
| `base_head` | `git_notice_respond` | O `baseHead` do aviso a que você responde |
| `event_id` | Responder, avançar e dar baixa | O `eventId` do aviso. Na baixa, o aviso precisa estar aberto |
| `target_session_id`, `evidence_ref` | Baixa, com `git_notice_leave` | A sessão expirada e a referência da conferência. Os dois vão junto com `event_id` |

Depois de encerrar, o autor continua na raiz: também precisa responder ao próximo aviso. Sair com `git_notice_leave` durante um aviso aberto, sem ter respondido `ready`, torna a base `manual`.

### Modelos para copiar

Aviso prévio:

```text
AVISO GIT: vou executar <operação> em <projeto>, branch <branch>.
Autor: <papel e sessão>. REQ/lote: <REQ-NNN / BATCH-NNN>.
Base: <HEAD atual>. Arquivos: <caminhos>.
Aviso no Hub: <eventId ou "sem Hub">.
Pare de gravar e responda: PRONTO, OCUPADO (o que falta) ou CIENTE.
Aguardo sua resposta. Isto não é autorização para você usar Git.
```

Conclusão ou cancelamento:

```text
AVISO GIT ENCERRADO: <concluído ou cancelado> em <projeto>, branch <branch>.
HEAD anterior: <hash>. HEAD atual: <hash>.
Autor: <papel e sessão>. REQ/lote: <REQ-NNN / BATCH-NNN>.
Releia branch, HEAD e diferenças antes de voltar a gravar.
```

### Alternativa manual

Use quando o canal está desligado, quando há sessão fora dele ou quando o Hub recusa a operação por falha própria.

1. Liste as sessões abertas no repositório: agentes, terminais, IDEs e tarefas agendadas.
2. Envie o aviso prévio a cada uma e espere uma resposta explícita. Silêncio não é prontidão.
3. Com sessão ocupada, sem resposta ou com base diferente, suspenda a operação.
4. Releia branch e HEAD imediatamente antes, execute e envie a conclusão com os dois HEADs.
5. Registre no lote quem respondeu. Se o canal também foi usado, essa é a referência de `manual_evidence_ref`.

### Limites que mudam a sua decisão

- **Não há notificação automática.** Quem não consulta não fica sabendo, e o aviso continua sem entrega. Isso vale para qualquer cliente.
- **Cliente desconectado:** a presença expira e passa a bloquear. Se a sessão não volta, outra pode dar baixa com `git_notice_leave` e uma referência (`REQ`, `BATCH`, `REP` ou `REV`). A baixa é ato de quem pediu, não resposta da ausente, e a base fica `manual`. Se a sessão expirada respondeu `busy`, a baixa é recusada naquele aviso (`target_busy`): confira o trabalho dela, cancele o aviso, abra outro e só então dê a baixa.
- **Quem nunca entrou é invisível.** Outro clone, outra máquina, terminal, IDE e cliente sem a variável exigem aviso manual. Um Hub em WSL ou contêiner não compartilha a pasta com o do Windows. Não há cobertura de rede.
- **Quem sai depois de um cancelamento**, sem ter respondido `busy`, não conta no aviso seguinte. Confira por fora se a sessão deixou trabalho pendente.
- **Worktree do autor removida depois do `begin`:** não há saída imediata, porque `conclude` e `cancel` precisam da pasta. O autor deve parar de chamar o Hub, pois cada chamada renova a presença. Quando ela expirar (15 minutos por padrão, 60 no máximo), outra sessão confere o repositório e dá baixa no autor, o que libera a raiz.
- **`state_corrupt`:** há registro ilegível ou apagado naquela raiz. A única recuperação hoje é restaurar o arquivo original; o Hub não oferece outra saída. Não apague arquivos da pasta. Até restaurar, use a alternativa manual.
- **Um aviso iniciado pode voltar a `announced`** se um processo congelar por mais de 3 segundos ao gravar. Por isso, a permissão para seguir é o `newStart: true` recebido, uma única vez, e não o estado lido depois. Em `write_uncertain`, não execute Git com base naquela chamada.

O contrato completo está no [README do Hub](../../mcp-hub/README.md#presença-e-avisos-antes-de-uma-operação-git-req-131--batch-133-protótipo-desligado). Até 23/12/2026, o canal foi ensaiado com programas de teste, não com clientes reais: veja o [lote do ensaio](../../memory/implementation/coordenacao-mcp/batch-134.md).
