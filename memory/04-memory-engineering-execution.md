# Engineering Memory - Execution

Contexto operacional recente do workspace, com o registro mais novo no fim. Regras estáveis vivem em skills sob demanda.

> **Política**: manter somente fatos recentes e acionáveis; é proibido podar abaixo de 50 KB / 200 linhas. Emitir alerta preventivo nesse patamar, podar obrigatoriamente apenas ao atingir 75 KB / 300 linhas e mirar ~25 KB, preservando 20 a 25 tarefas e aprendizados recentes.
>
> **Histórico até 25/12/2026**: [integral](raw/archive/original/04-memory-engineering-execution-07899eedcfed.md) e [síntese do que saiu daqui](raw/archive/compacted/04-memory-engineering-execution-07899eedcfed.md), arquivados na poda da REQ-163.

## Decisões operacionais vigentes

- Itens de `memory/backlog/` não são executáveis até promoção humana para uma requisição e associação a um lote.
- Instrução para outro agente leva sempre o nome do repositório e o caminho absoluto da raiz.
- Otávio prefere no chat resultado, impedimentos e próxima decisão, em poucas linhas. Relatórios, alternativas e evidências ficam na memória do projeto.

## Particularidades do ambiente

- **MCP no Claude Code:** só vale o `.mcp.json` da pasta principal da janela, não o de diretório adicional.
- **Instaladores:** copiam perfis de `templates/<idioma>/templates/<kit>/`, não de `.claude/agents/` da raiz.
- **Hub sem `C2F_HUB_QUEUE_DIR`:** grava na fila histórica `tasks/`. É o caso de `.gemini/mcp_config.json`.
- **Canal próprio do Claude Code:** só carrega no terminal interativo, com `--dangerously-load-development-channels server:<nome>`; em `-p`, os eventos somem em silêncio.
- **Codex App Server:** um segundo `turn/start` com turno ativo funde as entradas. Conferir a conversa ociosa antes.
- **Protocolo de terceiro:** servidor falso não basta; fazer uma integração real em fila temporária.
- **`PushNotification`:** é suprimida com o humano ativo no terminal.
- **Dois heredocs no mesmo comando `bash`:** o segundo pode ser engolido. Um por chamada.
- **Vocabulário:** os documentos escrevem `dupla`; o tipo da extensão é `duplo`. Aceitar os dois ao ler e gravar o do documento.
- **`CURRENT.md`:** nas heurísticas, ler só as linhas de ponteiro; no Core ele lista dezenas de requisições.
- **`c2f ai:sync` valida, não copia.** No Core, `.claude/skills/*` é ignorado pelo Git.
- **SSH no Core:** usar `project-transport.sh` ou `SshRemoteTransport.php`, nunca `ssh`/`rsync` à mão. Etapa nova do pipeline declara o alvo.
- **Testes da extensão:** não carregam provider que importa `vscode`. Extrair a lógica para `src/*Policy.ts`.
- **Textos da extensão:** `package.nls*.json` só serve ao manifesto; os de execução ficam em `src/localizationCatalog.ts`.

## Pendências herdadas

Esta lista só guarda o que não está em [PENDENCIAS-HUMANAS.md](PENDENCIAS-HUMANAS.md).

- **BATCH-108:** homologado, mas o hook do desafio e o servidor `conn2flow-channel` do piloto seguem configurados na matriz. Falta decidir o destino dos dois.
- **BATCH-050 a BATCH-052:** `ready-for-review`. Faltam a homologação visual da persistência em `settings.json`, o `ssh_public_path` dos projetos `deploy_mode: "ssh"` e a decisão sobre 7 links órfãos para arquivos que nunca existiram.
- **[BATCH-063](implementation/archive/batch-063.md):** falta só a homologação visual humana no VS Code
- **Checklist vivo (27/11):** `lumix` ficou de fora por causa da REQ-148 de lá e, em 26/12, segue sem o output style.

## 12 a 14/12/2026 · REQ-105 a REQ-112 · registros condensados

- **REQ-105 a REQ-107 (Hub e avisos, homologadas):** `emit_signal` público só aceita `task_notice` para `claude`, e `ack_signal`, só `receiver: claude`. O `nonce` do desafio é a chave do `mobile_reply`. O `claim_task` devolve o token em `claim.token`.
- **Provar regressão em árvore compartilhada:** desativar a linha só no `dist/`, rodar o teste e recompilar. O hook engole erros internos; conferir o estado do disco.
- **REQ-109 e REQ-110 (Kanban):** comparar com a CLI real exige `C2F_BOARD_REAL_CLI=1`; no Windows, também `PYTHONUTF8=1` e `PYTHONIOENCODING=utf-8`. Decisão humana só conta com autor, verbo, lote e data identificáveis.
- **REQ-111 (catálogo DevTools):** simulação de políticas não comprova entrega no VS Code. `bridge.notifyArchitect` não envia mensagem ao Master.
- **REQ-112:** `mdd req preflight` sai com 0, 1 ou 2, e `--warn-only` nunca mascara o 2. Rodar também nos itens de backlog promovidos.
- **14/12, transição do Arquiteto Master:** pareceres e limites no [REP-027](reports/REP-027-retomada-master-home.md).

## 14/12/2026 · REQ-113 / BATCH-115 · Arquiteto de Execução
O `check-agent-rules.cjs` sai 0 conforme, 1 divergente ou ausente e 2 erro de entrada; o 2 prevalece. A raiz de projeto lê as pastas de regras recursivamente. Para quem chama: passar a raiz do satélite, não só as pastas. O padrão também cobre as 6 raízes de kit.

5 de 7 instaladores criam `sdd/` mesmo com `memory/` presente. Só o spec-claude tem a guarda MDD. Proposta ao Master em [REP-028](reports/REP-028-batch115-verificador-distribuicao.md). Os cenários de teste reaproveitáveis estão em `raw/active/batch-115/b/scripts/`.

`sync-skills.cjs` sem `--apply` é auditoria segura: só escreve com `--report`, `--apply` ou `--update-translation-hash`. Já o `rollout-satellites.cjs --dry-run` cria worktree e faz `git add`, logo não serve para simulação somente leitura.

Subagente interrompido pelo limite de 5 horas preserva o trabalho e retoma por SendMessage. Antes de pedir que continue, conferir `node --check` do arquivo. Mudanças de heurística para evitar falso positivo podem criar falso negativo, como na ressalva R-a: sempre pedir caso negativo e positivo descritivo.
## 15/12/2026 · REQ-114 R2 / BATCH-116 · Arquiteto de Execução
Os 7 pares de instaladores agora usam só `memory/` e migram `sdd/` com `--migrate-sdd`. O mecanismo compartilhado fica em `scripts/lib/mdd-memory.{sh,ps1}`, e o harness em `scripts/tests/check-installers-memory.cjs`, que roda a matriz de 112 cenários e os complementares. Contrato e decisões: `raw/active/batch-116/contrato-comum.md`. Retorno ao Master: [REP-029](reports/REP-029-batch116-memoria-unica-instaladores.md).

Matriz verde não basta. O revisor independente achou perda de `memory/` numa falha precoce, escrita através de junção e agentes ainda presos a `sdd/`, tudo com 112/112 aprovado. Para migração, sempre pedir revisão de integridade e reversão, e casos que discriminem a ordem e o efeito, não só o código de saída. Correção de segurança gera regressão: peça o caso negativo junto (M-R1).

Armadilhas:
- **Git Bash:** `sed` sem `-b` troca CRLF por LF; `grep $'\r'` casa toda linha; `mklink /J` exige `MSYS_NO_PATHCONV=1`.
- **PowerShell 5.1:** `Get-Content -Raw` lê UTF-8 como ANSI; `@{}` e `-match` ignoram caixa; o limite de 260 caracteres aparece dentro de pastas de recuperação.
- **NTFS:** funde `archive/` e `Archive/`.

Risco aberto: o MCP Hub (`logSessionEvent.ts:46`) recria `sdd/sessions/` em projeto migrado.

Com código em mudança, não rodar a matriz completa: congelar antes e só então rodar. Pausas de Otávio são retomadas por SendMessage sem perda.
## 17/12/2026 · REQ-116 / BATCH-118 · Arquiteto de Execução
Doutrina FEAT-030 aplicada na skill `c2f-persona-execution-architect` (PT, EN e 8 satélites). Recibo no [BATCH-118](implementation/infra-agentes/batch-118.md).

- **Preflight:** pastas longas do `transformamp` passam de 260 caracteres e dão código 2. Apontar a raiz com o prefixo `\\?\`, sem omiti-la.
- **Eval:** o que só ancora títulos não detecta inversão da regra. Testar com mutações semânticas, não só remoção de seção.
- **Índice:** `generate-skills-index.cjs` grava por padrão e não tem `--help`. Para conferir, usar `--check`.
- **Auditoria do sync:** passar o nome da skill (`node scripts/skills/sync-skills.cjs <skill>`) só enquanto houver nomes antigos e novos coexistindo nos satélites. Após o Adendo 1 a auditoria global fecha limpa.
- **Antes de `--apply --all`:** conferir `memory/sync-customizations.json` de cada satélite. Auditoria PASS não revela customização sobrescrita, porque a cópia fica igual à matriz.
- **`--all` x nomes explícitos:** `--all` cria kits ausentes; nomes explícitos atualizam só os existentes.
- **Skill nova:** precisa do título `# ⚡ Gatilho Obrigatório` por causa do `ai:sync`.
- Revisão independente em duas partes achou lacunas que o eval verde não via. Corrigir, repropagar e conferir por hash.
## 21/12/2026 · REQ-115, REQ-118 e REQ-119 · Arquiteto de Execução
- Hub, extensão VS Code e sync reverso usam só `memory/`. Lotes 117, 120 e 121 em `ready-for-review`, sem commit. Retorno em [REP-030](reports/REP-030-onda-2112-memoria-unica.md).
- **Hub:** reiniciar os clientes abertos; até lá, `log_session_event` ainda pode recriar `sdd/`. No Docker a raiz calculada é `/`.
- **Texto de arquivo no terminal:** ponteiro do `CURRENT.md` virou injeção de comando com a suíte verde. Usar lista restrita e provar em shell real.
- **Append concorrente no Node:** criar com a flag `ax`; com `wx`, outro processo pode escrever antes do criador e ter o texto sobrescrito.
- **Sync:** sincronizar o template com ele mesmo deve alterar zero arquivos; revela perda de BOM e fim de linha.
- **`check-installers-memory.cjs`:** o padrão roda 3 kits (188 complementares); `--comp-kits all` roda os 7 (436).
- **`mdd req preflight`:** na onda, conferiu só os links; caminhos de código citados sem crase exigem conferência manual.
## 22/12/2026 · REQ-120, REQ-121 e REQ-122 · Arquiteto de Execução
- Clonagem e release da extensão, raiz do Hub no Docker e memória única nas 3 skills e no revisor Gemini. Lotes 122 a 124 aguardam homologação, sem commit. Retorno em [REP-031](reports/REP-031-onda-2212-clonagem-hub-docker-e-skills.md).
- **`./c2f` no Windows:** nunca chamar por PowerShell ou cmd; o arquivo não tem extensão e abre a janela "Abrir com". Usar Git Bash.
- **Código 0 sem efeito não é sucesso:** conferir o resultado (destino criado, conteúdo), não só a saída do processo.
- **Git com transporte bloqueado:** validar o bloqueio antes de confiar no teste; sem isso ele pode alcançar um remoto real.
- **Avaliação textual:** provar com casos ruins e legítimos; suíte verde não vê paráfrase nem falso positivo. Limite: não prova comportamento de modelo.
- **Trava em arquivo:** planejar a morte do processo dono (trava órfã) e o sistema de arquivos 9p.
- **Comando longo:** `timeout` que corta o teste vira "falha" (saída 3840, SIGTERM). Rodar como tarefa aguardada; `check-installers-memory.cjs` apaga os logs sem `--keep`.
## 22/12/2026 · REQ-123, REQ-124 e REQ-125 · Arquiteto de Execução
- Painel VS Code sem terminal nas 15 chamadas do CLI, índice da inbox preservado pelo Client e regras de entrada só com `memory/`. Lotes 125 a 127 aguardam testes manuais e homologação, sem commit. Pareceres: 123 e 124 favoráveis, 125 com ressalvas. Retorno em [REP-032](reports/REP-032-onda-2212-r2-painel-indices-e-regras.md).
- **`bash` no Windows:** fora do Git Bash, o nome resolve para o `bash` do WSL; conferir o executável resolvido antes de testar.
- **Conjunto cego do revisor:** o implementador não o lê antes de fechar; depois de lido, o número deixa de medir (REQ-125: 15/36 cego, 36/36 já conhecido; conjunto novo, 25/27).
- **Inbox:** `memory/raw/inbox` tem índice próprio. O Client foi corrigido; `c2f memory:index` do Core ainda apaga a lista na matriz.
- **Fim de linha:** preservar LF nos arquivos editados e conferir depois de editar por script no Windows.
## 22/12/2026 · REQ-126 a REQ-129 · Arquiteto de Execução
- Painel VS Code, recibos do Hub, retenção segura no `compact` e kits. Lotes 128 a 131 aguardam testes manuais e homologação; o `compact` não arquivou nada real. Retorno em [REP-033](reports/REP-033-onda-2212-r3-painel-recibos-retencao-e-kits.md).
- **Testes:** variável de ambiente (`MDD_TEST_NO_PHP`) não isola; usar trava de processos que recusa por padrão, atacada também por `process.binding`, `Worker` e executável de nome falso.
- **`cmd` nos testes:** usar `cmd /d /c`; sem `/d`, roda o AutoRun do perfil do operador.
- **Verificador:** toda exceção nova é comparada linha a linha contra a versão anterior; as duas primeiras tentativas da REQ-129 criaram escapes.
- **Retenção:** decidir pela estrutura do documento e, na dúvida, manter. Ler o documento, não só `items`, antes de aplicar.
- **`mdd compact` na matriz:** não rodar, nem em simulação (cria `memory/.mdd.lock`); usar cópia.
- **Painel e Core:** `project:update-all` e `project:sync-core` por SSH não conferem `local`. O painel confirma desde a REQ-133; o Core, chamado por fora dele, não.
## 23/12/2026 · REQ-130 a REQ-132 · Arquiteto de Execução
- CI Python, canal de avisos Git no `mcp-hub` e ensaio. Publicados até `c36d615`, com CI verde; homologação pendente. Retorno em [REP-034](reports/REP-034-onda-4-ci-python-e-avisos-git.md).
- **CI vermelha esconde falhas:** o pytest falhou antes do smoke, quebrado desde a REQ-128, e o `fail-fast` cancelou os outros jobs. Rodar localmente todos os passos do workflow.
- **`fail-fast` esconde outras plataformas:** o Windows com Python 3.11 falhava desde `9775a54`, mas seu job era cancelado antes de terminar. Conferir cada job, não só o primeiro vermelho.
- **Versão mínima do Python precisa de prova própria:** `os.path.isjunction` só existe no 3.12, e a alternativa para 3.11 respondia sempre "não". Rodar a suíte também no 3.11.
- **Ajuda do Typer em teste:** no GitHub Actions as cores partem o nome das opções. Retirar ANSI antes de comparar e testar com e sem cor.
- **Recibos:** Client e Hub Python usam a mesma regra em `receipts.py`; mudar e testar os dois juntos.
- **Estado entre avisos:** testar a sequência seguinte, não só o aviso atual. A baixa de uma sessão expirada sumia no aviso posterior, que saía `confirmed`.
- **Avisos Git no Hub:** canal desligado e sem notificação automática. Coordenar manualmente até a prova com clientes reais.
- **Links públicos:** relatório e lote não devem apontar para `memory/raw/`, que não é publicado.
## 23/12/2026 · REQ-133 e REQ-134 · Arquiteto de Execução
- Confirmação no painel VS Code e notas concorrentes na inbox do `mdd-client`. Código publicado em `20ab20a`, com CI Python verde; homologação pendente. Retorno em [REP-035](reports/REP-035-onda-5-melhorias-p0.md).
- **Extensão instalada:** mudar `vscode-extension/out/` não altera o painel em uso. Só vale após novo pacote instalado ou em janela de desenvolvimento.
- **Alvo local no painel:** em SSH, só `"local": true` booleano conta como local, embora o Core aceite o texto `"true"`. `--confirmar-remoto` nunca vai para servidor remoto.
- **Regras de destino:** `projectEnvironmentPolicy.ts` repete regras do Core. Mudou lá, rever aqui e conferir no código PHP, não pelo nome do comando: `css:rebuild` usa o `.env` local mesmo em projeto SSH.
- **Arquivo que outro programa também grava:** conferir os bytes logo antes da troca e recomeçar se mudou. Montar o texto antes do ciclo, ou desfazer com cópia antiga, traz a perda de volta.
- **Arquivo zerado:** pode ser uma gravação alheia pela metade, e não arquivo vazio. Pendente no Client e no Hub Python; mudar os dois juntos.
- **Teste de concorrência:** forçar a intercalação nos testes e usar o estresse só como medida. Medir também a base e o Hub sozinho.
## 23/12/2026 · REQ-135 · Arquiteto de Execução
- Caminhos com nome de usuário retirados dos documentos vigentes (`393b542`) e verificador local criado (`9d225b3`); homologação pendente. Retorno em [REP-036](reports/REP-036-onda-6-sanitizacao.md).
- **Antes de commit com documentos:** `node scripts/tests/check-public-paths.cjs --user $env:USERNAME`, depois do `git add`. A CI não executa essa verificação.
- **`git grep -I` não lê UTF-16:** dois logs ficaram fora da contagem. Ler o BOM quando a contagem precisa ser completa.
- **Filtro de caminhos da CI:** commit só de documentos ou `scripts/tests/` não dispara o `MDD Python`; não prometer CI verde.
## 23/12/2026 · REQ-136 a REQ-138 · Arquiteto de Execução
- Inbox protegida contra índice zerado (`17b2b75`), CI Node/TS (`b86362a` e `c223fc6`) e pacote 1.2.5 da extensão (`59f9b88`); homologação pendente. Retorno em [REP-037](reports/REP-037-onda-7-blindagem-ci-vsix.md).
- **Índice zerado:** resolvido no Client e no Hub Python com a mesma regra. Índice lido pela metade, sem passar por vazio, continua aberto.
- **Hub no Windows:** `fs.renameSync` sem nova tentativa falha com `EPERM` se outro programa segura o arquivo. Uma rodada verde não prova estabilidade; repetir a suíte.
- **Subir a versão da extensão** desatualiza `tools/devtools-catalog` (`reviewedFor`) e os README da raiz. Não regenerar o catálogo sem revisão humana.
- **TEMP com nome curto no Windows (`~1`):** a extensão recusa a pasta. Em teste, usar `fs.realpathSync.native`.
- **`npm test` no Linux:** o `sh` trata `**` como `*`. Passar o padrão entre aspas para o Node expandir.
## 23/12/2026 · REQ-139 a REQ-142 · Arquiteto de Execução
- Hub sem `EPERM` (`ad7da8e`), trava de Git que bloqueia (`b3c9e8a`), inventário e guarda pública (`b996e5f`) e catálogo 1.2.5 na CI (`0bb1b9b`); homologação pendente. Retorno em [REP-039](reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md).
- **`EPERM` no Windows ao regravar arquivo recém-criado por hard link:** apagar o temporário antes de fechá-lo. Medido: 14 recusas em 800 na ordem antiga, 0 na nova. Só tentar de novo não bastou.
- **`PreToolUse` por cliente:** Claude Code e Codex bloqueiam com saída 2; Antigravity só com saída 0 e `decision: deny`, e lê `.agents/hooks.json`; Gemini CLI usa `BeforeTool` em `.gemini/settings.json`. Detalhes no [lote 142](implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-142.md).
- **Windows sem Git Bash:** o Claude Code roda o hook no PowerShell, e uma linha só de `sh` bloquearia todos os comandos. Testar a linha do `settings.json` nos dois shells.
- **Teste que refaz a rodada:** conferir também a rodada descartada; senão ele esconde o defeito que deveria acusar.
- **`mcp-hub/dist/` é versionado e a CI o recompila:** ela fica verde mesmo com o `dist/` do Git desatualizado.
## 24/12/2026 · REQ-143 a REQ-146 · Arquiteto de Execução
- 384 evidências fora do Git (`db99ac0`), `dist/` do Hub conferido na CI (`0747f97`), trava registrada para Antigravity e Gemini CLI (`f70c369`), `CURRENT.md` e backlog enxutos (`ecf8343`) e recusa de relatório inacabado (`6a6e5d9`); homologação pendente. Retorno em [REP-040](reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md).
- **Depois de `git rm --cached`, a cópia local corre risco:** ir a um commit anterior e voltar à `main` a apaga; em outro clone, o `git pull` a apaga. Guardar cópia fora do repositório antes. No commit, usar o índice preparado: `git commit -- <pasta>` recoloca os arquivos.
- **A CI confere pacotes e tamanho em `completions/` e `memory/raw/`, mas não o nome de usuário:** `check-public-paths.cjs --user $env:USERNAME` segue obrigatório antes do commit. Isto corrige a nota da REQ-135.
- **Mudar arquivo rastreado em `memory/raw/`, inclusive `index.md`, dispara a Node CI.** Deixar fora do commit de fechamento ou esperar o run.
- **Ao mudar `mcp-hub/src/`, recompilar e versionar `mcp-hub/dist/`:** a CI apaga, recompila e reprova diferença. O hook usa o código novo na hora; o Hub, só depois de reiniciar.
- **Gemini CLI no Windows usa PowerShell.** A trava o lia como `sh` até a REQ-149, que corrigiu.
- **`.agents/` está em uso** (`.agents/hooks.json`). Não apagar.
- **Fechamento de onda:** rodar `mdd req report-gate <REP> --path .` com o relatório já em `ready-for-review`; em `draft`, ele sai com 0 mesmo havendo marcadores. A CI verde exigida é a do último commit que a dispara, porque o commit só de `memory/` não dispara nenhuma.
- **Saída de CLI Python no Windows:** símbolo fora de cp1252 derruba o comando. Escapar o texto e testar com essa codificação.
## 24/12/2026 · REQ-147 a REQ-150 · Arquiteto de Execução
- Painel 1.2.6 (`38fc3f3`), Hub sem vulnerabilidades conhecidas (`54f4055`), trava em PowerShell (`b3d3a1a` e `bda1fc3`) e verificadores na CI (`7f59e8a`); homologação pendente. Retorno em [REP-041](reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md).
- **Testar com a versão de Node da CI (22), não só com a local (24):** no Node 22 do Windows, `fs.cpSync` grava um destino com acento em outra pasta, sem erro. Em teste, copiar arquivo a arquivo.
- **`run:` no Windows da CI usa o `pwsh` 7:** o `powershell.exe` 5.1 aberto dele herda o `PSModulePath` e pode perder `Get-FileHash`. Retirar a variável do ambiente e testar também a partir do `pwsh`.
- **Tarefa do VS Code é repetível:** "Rerun Task" repete programa e argumentos sem passar pela extensão. Comando com aceite vai pelo lançador de uso único (`singleUse.ts`), nunca com a confirmação nos argumentos da tarefa.
- **Mudou `src/`, `package.json`, README ou CHANGELOG da extensão:** gerar o VSIX de novo e rever `tools/devtools-catalog`.
- **Skill nova ou retirada:** a Node CI reprova guia público com outro total. Atualizar `docs/` no mesmo commit.
- **Não encerrar processo de teste pelo PID depois que ele terminou:** o Windows reaproveita o número, e a limpeza pode derrubar outro teste. Usar o objeto do processo (`b90cb76`; causa provável de uma falha na CI, não reproduzida).
## 25/12/2026 · REQ-151 a REQ-154 · Arquiteto de Execução
- Trava e instaladores (`701b150`), fonte única dos guias (`3139df7`), índice da inbox (`48b3abb`) e sanitização (`93abebb` e `f54fa3b`); homologação pendente. Retorno em [REP-042](reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md).
- **Mudou a versão da extensão ou o total de skills:** rodar `node scripts/docs/public-facts.cjs --write` e criar a entrada no `CHANGELOG.md`; sem isso, a Node CI reprova. Número que não é o atual leva o comentário `docs-fact` na mesma linha.
- **Skill editada na matriz sem `sync-skills.cjs` reprova a Node CI** desde a REQ-152. O sync só atualiza skill que o kit privado já traz: a primeira cópia é manual.
- **`pre-tool-guard.sh` no Git Bash:** até um comentário dentro do `awk` mudou o tempo em 0,2 s por chamada. Medir de novo a cada edição.
- **Arquivo em troca no Windows:** `resolve()` pode devolver a cópia apagada, fora do projeto. Conferir pela pasta do arquivo.
- **Regras da inbox são gêmeas** em `mdd-client` e `mdd-hub`, sem código comum: mudar as duas; um teste reprova a diferença.
- **`check-public-paths.cjs` não tem mais exceções** e lê também o índice do Git: com só parte das correções preparada, reprova. Preparar tudo, conferir e então fazer cada commit com `git commit -- <caminhos>`.
- **Não rodar `setup-mcp-connectors` nem `inject-mcp-connector.cjs`:** regravam o caminho pessoal nas configurações MCP do repositório. *Superado pela REQ-162: agora gravam caminhos portáteis.*
## 25/12/2026 · REQ-155 a REQ-158 · Arquiteto de Execução
- Skills da `FEAT-050` (`5e824b7`), kits EN com 50 skills (`5226a43`), instalador da trava (`cc67f72`) e rollout a `conn2flow-app` e `conn2flow-nexus`; homologação pendente. Retorno em [REP-043](reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md).
- **Rollout de skills:** `rollout-satellites.cjs --local --repos <satélite>`, revisar e só então fazer o commit. Não usar `--apply`: publica sem revisão, grava CRLF e, sem `--repos`, alcança satélites sujos.
- **Trava em satélite:** `install-pre-tool-guard.ps1 -TargetRepoPath <raiz> -DryRun` antes da instalação. Não usar `-Force` do kit Claude: apaga `permissions.deny`.
- **Barras invertidas:** somem em `bash.exe -c` iniciado por programa do Windows; `<<'EOF'` as preserva.
- **A matriz é pública:** de satélite privado, registrar só a situação genérica, sem branch, `HEAD` nem contagem.
## 25/12/2026 · REQ-159 a REQ-162 · Arquiteto de Execução
- Trava e rollout (`FEAT-052`), kits e memórias de `conn2flow-app` e `conn2flow-nexus` (`FEAT-053` P1–2), uso único no painel (`FEAT-048`), Hub sem SDK (`FEAT-049`) e conectores e índice (`FEAT-051`); homologação pendente. Retorno em [REP-044](reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md).
- **Trava só com o cliente aberto na raiz:** Claude Code e Gemini CLI não carregam o hook quando abertos em subpasta. O teste do script em subpasta não prova esse caso. `.agents/hooks.json` e `.gemini/hooks.json` são gêmeos: mudar os dois.
- **Substitui as proibições da Onda 12:** `--apply` agora exige `--repos` e recusa satélite sujo, e o `-Force` do kit Claude preserva `permissions.deny`. O do kit privado ainda apaga. Trava antiga: `install-pre-tool-guard.ps1 -UpdateGuard`.
- **Aceite de uso único em shell:** marcar com criação exclusiva (`mkdir`, `New-Item`). Com `mv`, dois disparos simultâneos passaram no Git Bash.
- **Dependência "sem uso":** procurar também em `scripts/`. `verify-devtools.cjs` usava o SDK de `mcp-hub/node_modules/`.
- **Código da extensão mudou sem versão nova:** o `.vsix` existente fica defasado. Testar com `code --extensionDevelopmentPath`.

## 26/12/2026 · REQ-163 · Executor A (Onda 14, Etapa 1)
- Regra única de `project:update-all` na raiz, pendências humanas por tema nas duas skills de arquiteto, poda desta memória e pacote 1.2.7 da extensão; revisão, CI e homologação pendentes. Recibo no [BATCH-165](implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-165.md).
- **Pendência humana nova** vai para o arquivo do tema em `conn2flow-site/memory/human-pending/por-tema/`, com a origem `REQ/BATCH`. Nada sai dos roteiros originais.
- **Versão nova da extensão:** `node scripts/bump-version.cjs` em `vscode-extension/`, entrada nos dois `CHANGELOG.md`, `public-facts.cjs --write` e revisão de `tools/devtools-catalog` (`reviewedFor`, notas e `npm run generate`). Só então empacotar.
- **Node 22 no Git Bash:** pôr a pasta do pacote `node` do npx no PATH não basta, porque o arquivo sem extensão não é executável, e o `node` 24 continua valendo. Usar uma pasta só com o `node.exe` e conferir com `node -v`. Para o `npx`, chamar `npx-cli.js` com esse `node`.
- **O `.vsix` não é reproduzível:** empacotar de novo muda o SHA-256. Registrar o do último pacote e comparar o conteúdo, não o hash.
- **Poda desta memória:** conta também o alerta de 200 linhas; os registros agora vêm sem linha em branco junto ao título.

## 26/12/2026 · REQ-163 a REQ-165 · Fechamento da Onda 14
- Matriz em `0fbf546`, com CIs verdes; skills e trava em `conn2flow-app` (`1e9a363`) e `conn2flow-nexus` (`68ad22e`). Sete satélites pulados, homologação pendente. Retorno em [REP-045](reports/REP-045-onda-14-rollout-satelites-por-tema-e-fechamento.md).
- **Rollout em satélite pede dois commits:** `rollout-satellites.cjs` e `install-pre-tool-guard.ps1` recusam árvore suja. Publicar a trava, depois as skills.
- **`req077-governance.py` é migração única:** não executar de novo, porque corromperia a regra atual.
- **`por-tema/` não está no Git do `conn2flow-site`:** `git status` não mostra edição nos arquivos dela. Comparar com uma cópia.

## 26/12/2026 · REQ-166 a REQ-169 · Fechamento da Onda 15
- Matriz em `5244bb4`, com CIs verdes: Quadro Kanban MDD somente leitura e extensão 1.3.0. Homologação pendente. Retorno em [REP-046](reports/REP-046-onda-15-kanban-visual-mdd-vscode.md).
- **`*Policy.ts` novo:** regenerar `tools/devtools-catalog` na mesma etapa, senão a Node CI reprova.
- **Node 22 via `npx`:** o shim quebra `check-pre-tool-guard` e `check-mcp-connectors`; usar o `node.exe` 22 direto.
- **`*.vsix` não é versionado** (`.gitignore`); o pacote fica só no disco.
- **`check-public-paths.cjs` só lê arquivos rastreados:** rodar depois do stage.
- **`generate-skills-index.cjs` grava mesmo com `--help`.**

## 26/12/2026 · REQ-170 a REQ-173 · Onda 16, skills locais
- Etapa 1 em `b223b0f`: `mdd learn`, sync de skills locais e personas. Etapa 2 em `14b989f`: `mdd eval --local` e prova E2E do ARCH-021. CIs verdes nas duas. Homologação pendente. Retorno em [REP-047](reports/REP-047-onda-16-skills-locais-aprendizado-continuo.md).
- **Skill local:** editar só a fonte `.gemini/skills/<projeto>-<slug>/`; o sync sobrescreve a cópia do cliente. Depois de `approve` ou `rollback`, rodar `sync-skills.cjs --local-skills --target <projeto> --apply`.
- **`rollback` que desativa a skill não a tira dos outros clientes:** o sync acusa a órfã e sai com 1. Retirar com `--confirmar-retirada <skill>`.
- **`mdd learn approve` não verifica quem aprova:** `--approved-by` é declaração. O portão é a autonomia do projeto.
- **`promote-check` limpo não prova ausência de dado privado:** ler o rascunho antes de enviar.
- **`mdd eval --local` compara palavras:** `reincidencia_evitada` conta casos positivos em que a skill é acionada em todos os clientes, não erros evitados. O E2E não usa modelo de IA.
- **Verificador novo:** testar também entrada vazia (`-`, `N/A`) e a falha que ele deve acusar; o contraexemplo vazio passava, e o isolamento só era testado no caso limpo.
- **JSON de CLI no Windows:** emitir ASCII, para não depender da codificação do console.
- **Operação em dois arquivos (histórico e fonte):** registrar a intenção antes da troca e testar a falha em cada gravação; a repetição precisa terminar o que começou.
- **`generate-skills-index.cjs --help` não grava mais** (superado o aviso da Onda 15).
- **Teste Node novo em `scripts/tests/`:** precisa de passo próprio em `node-ci.yml` e de folga no `timeout-minutes` do job.
