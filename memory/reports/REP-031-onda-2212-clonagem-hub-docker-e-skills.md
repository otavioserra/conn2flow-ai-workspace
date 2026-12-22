---
id: "REP-031"
title: "Onda de 22/12/2026 · Clonagem, Hub no Docker e memória única nas skills"
status: "ready-for-review"
date: "2026-12-22"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "REQ-120, REQ-121 e REQ-122 concluídas, com parecer favorável da revisão independente e ressalvas registradas."
summary_medium: "Retorno único do Arquiteto de Execução ao Master sobre REQ-120, REQ-121 e REQ-122.\nSem commit, push, deploy ou escrita em satélites. Homologação de Otávio."
request: "REQ-120, REQ-121, REQ-122"
batch: "BATCH-122, BATCH-123, BATCH-124"
---

# REP-031 · Retorno da onda de 22/12/2026 ao Arquiteto Master

[Guia da onda](../human-requests/onda-2212/README.md) · [BATCH-122](../implementation/onda-2212/batch-122.md) · [BATCH-123](../implementation/onda-2212/batch-123.md) · [BATCH-124](../implementation/onda-2212/batch-124.md) · onda anterior: [REP-030](REP-030-onda-2112-memoria-unica.md)

conn2flow-ai-workspace, `main`, dupla supervisionada, categoria B. Otávio aprovou as três requisições em 22/12/2026. Os três preflights saíram com código 0. Os detalhes ficam nos lotes.

## 1. Resultado e decisões

A extensão clona de verdade e informa o resultado real do Git. O Hub no Docker grava as sessões no workspace montado. As três skills e o revisor Gemini usam só `memory/`.

| Requisição | Entrega | Parecer de D |
| --- | --- | --- |
| REQ-120 · Extensão | Concluída, 2 rodadas | Favorável com ressalvas |
| REQ-121 · Hub no Docker | Concluída, 3 rodadas | Favorável, com três achados baixos abertos |
| REQ-122 · Skills e revisor | Concluída, 5 rodadas; a 3 e a 4 só no avaliador, a 5 só repetiu os instaladores | Favorável |

O Master precisa decidir:

1. **Comandos do painel no PowerShell.** O defeito que abre a janela "Abrir com" continua em 15 chamadas da extensão. A autorização para corrigir foi pedida a Otávio e não houve resposta até agora. Vira a próxima REQ?
2. **CLI do Core no Windows.** O painel já recusa mensagens que trocariam o modo do release. Quem usa o CLI direto pode escolher `manual` e rodar em automático. Gravidade alta. Abrir requisição no Core?
3. **Instruções que ainda mandam usar `sdd/`.** `.cursorrules` é a mais grave. O texto novo já está proposto no BATCH-124. Aprova?
4. **Travas no `.gitignore`.** Aprova a regra `memory/sessions/*.lock*` na matriz e, depois, nos satélites?
5. **Achados baixos.** 120-6 e 121-9 a 121-11 (seção 5) vão para um lote futuro ou ficam aceitos como estão?

## 2. Por requisição

### REQ-120 · Clonagem e release na extensão

**Entregue.** O Git roda sem shell, com argumentos separados. A clonagem usa uma pasta temporária e só vale após código 0 e `.git` presente. O lote segue após uma falha e informa os motivos. O release chama o PHP sem shell. O painel recusa mensagem vazia, com quebra de linha, com caractere de controle ou iniciada por `-`. Versão 1.2.4 mantida.

| Evidência | Antes | Depois |
| --- | --- | --- |
| Clonagem pelo PowerShell 5.1 | código 0 sem chamar o Git | Git executado e resultado real informado |
| Testes de clonagem, rodada 1 | 0/15 | 15/15 |
| Testes de argumentos do release, rodada 1 | 24/39 | 39/39 |
| Os dois arquivos de teste, rodada 2 | 62 testes, 7 falhas no código da rodada 1 | 62/62 |
| Suíte da extensão | 199/199 | 261/261 |

**Como foi provado.** Nos testes simulados, só o `vscode` é um dublê; Git, PHP, PowerShell 5.1, Git Bash e servidor HTTP local são reais. Em janela real, 3 de 4 repositórios foram clonados (o quarto não existia, de propósito), 26 de 26 mensagens chegaram exatas e 8 de 8 releases simulados chegaram em `manual` a um `release.sh` falso. A janela real é prova de A; D não a repetiu. Na cadeia completa do release, D testou 276 combinações: 156 chegaram ao script, todas em `manual`.

**Ressalvas.**

- Cancelamento, texto da notificação e recusa de mensagem só foram exercitados com o dublê.
- PowerShell 7, Linux, macOS e repositório privado não foram testados.
- A mensagem é conferida ao executar o release, não ao salvar o rascunho (120-6).
- PHP disponível só como `.bat` ou `.cmd` não é aceito no release.
- No Windows, a mensagem chega íntegra ao CLI, mas o Core ainda troca aspas duplas, `%` e `!` por espaço.

### REQ-121 · Raiz das sessões do Hub no Docker

**Entregue.** A variável `C2F_HUB_WORKSPACE_ROOT` informa a raiz ao processo do Hub e já está no Compose. Valor inválido gera erro, sem gravar e sem trocar de projeto. Sem a variável, a raiz local continua a mesma. O agente não escolhe a raiz. O teste em Docker real mostrou perda de eventos em gravações simultâneas, corrigida com uma trava por sessão.

| Evidência | Antes | Depois |
| --- | --- | --- |
| Chamada MCP no contêiner, com a variável | erro, nada gravado | grava na matriz; o outro workspace fica intacto |
| Testes focados, rodada 1 | 14 de 21 aprovados na baseline | 21/21 |
| Testes focados, rodada 2 | 21 de 28 aprovados no código da rodada 1 | 28/28 |
| Testes focados, rodada 3 | 30 de 37 aprovados no código da rodada 2 | 37/37, no Windows e em Linux |
| Contêineres simultâneos (antes: 9p, sem trava; depois: rodada 3) | 12 a 20 de 30 eventos por rodada | 600/600 em 9p e ext4 |
| Windows e contêiner na mesma sessão (antes: sem trava; depois: rodada 3) | 32 a 39 de 48 eventos por rodada | 1.152/1.152 em 24 rodadas |
| Morte forçada (antes: rodada 1, 60 rodadas no Windows; depois: rodada 3, 180 rodadas em Windows, 9p e ext4) | 50 sessões bloqueadas | 128 travas órfãs, todas recuperadas; 0 eventos perdidos ou duplicados |

**Conferência de D, rodada 3.** Morte e suspensão em cada passo da recuperação: 370 casos em Windows, 9p e ext4, 0 perdidos ou duplicados. Windows e contêiner juntos: 939 eventos em 40 rodadas.

**Suíte do Hub: verde na rodada 3, com intermitência anterior à onda.** São 155 testes: 152 aprovados, 0 falhas e 3 pulados, em 3 de 3 execuções de B e 3 de 3 de D. Em séries longas ainda há falhas ocasionais: com o código da rodada 2, D mediu 4 em 25 execuções tanto na baseline quanto no atual (seção 5).

**Como foi provado.** Simulado: disposição `/app` e `/workspace` em pastas temporárias, com chamadas reais por stdio. Docker real: `dist` compilado em contêiner descartável, sem rede, com uma imagem local usada só como ambiente Node. O Compose foi apenas renderizado, e a variável coincide com a montagem da matriz. O build do `Dockerfile` próprio e a subida do Compose real não foram executados.

**Ressalvas.**

- D não verificou a intermitência nem o custo por evento com o código da rodada 3.
- Sob carga alta, D viu 394 de 400 chamadas gravadas e 6 com erro devolvido ao agente. A mensagem não foi capturada; o prazo de 15 s é hipótese. Com a máquina livre, 400/400 em 3 séries.
- Se o dono da trava ficar suspenso por mais de 3 s exatamente entre a última conferência e a gravação, ainda pode haver perda em 9p.
- Um processo morto depois de gravar e antes de responder deixa o evento sem confirmação. Repetir a chamada duplicaria.
- Hubs já abertos usam o código antigo e ignoram a trava até serem reiniciados.

### REQ-122 · Memória única nas skills e no revisor Gemini

**Entregue.** `c2f-persona-architect`, `c2f-persona-executor`, `c2f-mdd-indexing-and-handoffs` e o revisor Gemini operam só em `memory/`. Com apenas a pasta legada, param e orientam a migração. Espelhos e kits em português e inglês foram atualizados. O conceito SDD e o alias `ai:archive-sdd` foram preservados.

| Evidência | Antes | Depois |
| --- | --- | --- |
| Avaliação das skills (`mdd eval`) | 28/28, sem caso para esta regra | 29/29 |
| Avaliação nova (EVAL-029) sobre os textos antigos | falha, como esperado | passa nos textos novos |
| Mutações de D | 6 de 9 escapavam na rodada 1 | 9 de 9 detectadas |
| Frases legítimas de D | parte reprovada na rodada 2 | 24 de 24 aceitas |
| Testes focados, rodada 4 | não existiam | 58 aprovados |
| Suíte do cliente MDD, rodada 4 | não medida | 402 aprovados |
| Auditoria das cópias | 582 iguais, 342 traduzidas | 582 iguais, 342 traduzidas, 0 divergentes |

**Ressalvas.**

- A avaliação é textual. Ela não prova o comportamento de um modelo.
- Ainda escapam 7 de 16, 2 de 9 e 3 de 9 paráfrases ruins nos três roteiros de D: textos que descrevem a pasta com outras palavras, ou que citam "pasta legada", "legacy folder", "SDD directory" ou "da legada" sem um verbo da lista.
- Os satélites não receberam as três skills. A auditoria padrão, que os lê, falha até uma distribuição autorizada.

## 3. Defeitos que a revisão independente achou e que foram corrigidos

Os testes das frentes passavam quando D encontrou estes casos:

- **REQ-121, trava órfã, médio, introduzido na onda.** Um processo morto deixava a trava e bloqueava a sessão, inclusive no uso local. Agora a própria espera a recupera.
- **REQ-121, sessão trocada por link, médio, introduzido na onda.** A troca durante a espera fazia o Hub gravar em arquivo alheio. A checagem agora se repete com a trava obtida.
- **REQ-121, recuperação, corrigida na rodada 3.** Um recuperador morto podia deixar permissões órfãs e bloquear a sessão. As permissões agora são numeradas e só a mais nova age.
- **REQ-121, baixos.** Trava que era junção pendente criava arquivo fora da pasta. A liberação podia remover a trava de outro processo.
- **REQ-120, release manual virando automático.** Uma quebra de linha na mensagem fazia o Core perder o modo. O painel agora recusa esse texto antes de iniciar qualquer processo.
- **REQ-120, demais.** Nomes reservados do Windows eram aceitos na clonagem, e faltavam testes isolados para quatro proteções.
- **REQ-122, avaliador ajustado três vezes.** Era fraco na rodada 1 (escapavam 6 de 9 enfraquecimentos), rígido demais na 2 (reprovava texto legítimo) e permissivo demais na 3 (o caminho `sdd/` por extenso escapava sem verbo da lista). A versão final, da rodada 4, detecta as 9 mutações e aceita as 24 frases legítimas.

Também surgiram durante as correções: mensagem inteira entre aspas partida pelo terminal do VS Code, achada por A em janela real, perda de eventos em 9p, achada por B no Docker real, e chave da permissão divergente. Essa chave usava o inode, que difere entre Windows e contêiner, e os dois lados podiam recuperar a mesma trava em paralelo. B a trocou por data, tamanho e conteúdo; não houve perda medida antes disso.

## 4. Incidentes

1. **Janela "Abrir com" na tela de Otávio.** As provas do defeito executaram `./c2f` pelo PowerShell. Foram até 36 disparos por A e até 47 por D. Otávio fechou várias janelas e abriu uma no Bloco de Notas, que não executou nada. Ele disse que não atrapalhou, mas a falha foi nossa: o teste devia reconhecer a linha sem executá-la. O teste de A foi corrigido. O número de D vem do coordenador e não está nos lotes.
2. **Tentativa de acesso remoto.** Na primeira prova da clonagem, o Git Bash usou o Git real no lugar do dublê. Foram até 5 tentativas a `github.com/acme/*`, contra a regra da REQ. Nada foi clonado. As execuções seguintes bloquearam o transporte remoto.
3. **Limite de uso de 5 horas.** Interrompeu C e D perto das 08:30. Foram retomados após 09:50, sem perda de trabalho. Horários informados pelo coordenador.

## 5. Pendências fora do escopo

| Item | Gravidade | Situação |
| --- | --- | --- |
| `.cursorrules:3-4` manda usar `sdd/` como fonte | Alta | Texto novo proposto no BATCH-124 |
| `vscode-extension/src/providers/shellHelper.ts:10-44` e 15 chamadas do painel | Média | Com PowerShell, o comando não roda e abre a janela. Autorização sem resposta. |
| CLI do Core no Windows, `ManagerReleaseCommand.php` e `InstallerReleaseCommand.php` | **Alta** | Várias linhas cortam os argumentos: o operador escolhe `manual` e o release roda em automático. Aspas, `%` e `!` viram espaço. Barra dupla perde uma barra (120-5, confirmado por D). O instalador foi conferido só por leitura. |
| `.gemini/rules/01-sdd-governance.md:6` permite `sdd/` até migrar | Média | Texto novo proposto no BATCH-124 |
| `dispatch_task` e `report_completion` no contêiner | A classificar | Por leitura: sem `C2F_HUB_QUEUE_DIR`, gravam em `/tasks` e `/completions`, fora das montagens |
| `EPERM` na fila do Hub e `flow108c` | A classificar | Intermitentes e anteriores à onda. D, código da rodada 2: 4 falhas em 25 execuções em cada braço. B, código da rodada 3, 15 rodadas alternadas: 5 falhas de teste na baseline e 4 no atual. Sem indício de aumento; a amostra não prova igualdade. |
| 120-6: mensagem de release conferida só ao executar | Baixa | Decisão 5 |
| 121-9: permissão com número de 15 dígitos, criada de propósito, bloqueia a sessão | Baixa | Decisão 5 |
| 121-10: `EACCES` cru, com caminho absoluto, na conferência inicial de `memory/sessions` | Baixa | Decisão 5 |
| 121-11: 6 erros em 400 chamadas sob carga alta | Baixa | Decisão 5; capturar a mensagem |
| Travas de sessão fora do `.gitignore` | Baixa | Regra proposta: `memory/sessions/*.lock*` |
| Instaladores, matriz do kit Copilot | A classificar | 110/112 às 06:43, com outros agentes ativos e carga não medida; 112/112 às 08:33; os 8 casos Shell do kit, 8/8 às 10:31. Complementares 436/436. Causa das duas falhas não determinada, porque os logs foram apagados. Nenhum indício de relação com a onda; não houve comparação com a baseline. |
| `Dockerfile` e Compose reais do Hub | Validação pendente | O build usa rede e não estava autorizado |

## 6. Dificuldades, aprendizados e sugestões para skills

| Aprendizado | Skill sugerida |
| --- | --- |
| Nunca chamar `./c2f` pelo PowerShell ou `cmd`. O Windows abre uma janela em vez de executar. | `c2f-shell-and-windows-traps` |
| Dublê de Git exige bloqueio de transporte (`GIT_ALLOW_PROTOCOL=file`), validado antes da prova. O Git Bash põe o próprio Git na frente do PATH. | `c2f-shell-and-windows-traps` |
| Em `/mnt/c` (9p), gravações simultâneas se perdem sem erro. Testar na montagem real. | `c2f-docker-environment` |
| Código 0 ou resposta OK sem efeito não é sucesso. Conferir o resultado no destino. | `project-validation` |
| Teste não abre janela na máquina do operador. Prova em janela real usa perfil temporário e é anunciada antes. | `project-validation` |
| Mutação mede a força do teste. Suíte verde não mede. | `project-validation` e `c2f-persona-reviewer` |
| Avaliação textual precisa de casos ruins e de casos legítimos. | `c2f-persona-curator` |
| Trava em arquivo exige plano para a morte do processo, provado com morte forçada. | `c2f-persona-executor` |
| O canal de retorno recusou relatórios de subagente com processo em segundo plano. Encerrar ou aguardar os processos antes de responder. Relato do coordenador, não registrado nos lotes. | `c2f-persona-execution-architect` |
| Quatro frentes com três rodadas consomem a janela de uso. Reservar folga para o fechamento. | `c2f-persona-execution-architect` |

As sugestões não foram aplicadas às skills nem registradas como FB no canal de feedback. Constam só aqui.

## 7. Próximos lotes recomendados

1. **Extensão:** trocar as 15 chamadas do painel por execução direta do PHP. É o defeito que mais aparece para o operador.
2. **Governança:** corrigir `.cursorrules` e a regra do Gemini, com as menções antigas de `.claude/settings.json` e `CLAUDE.md`.
3. **Core:** preservar argumentos e modo do release no Windows, com teste do instalador.
4. **Hub:** corrigir as raízes de `dispatch_task` e `report_completion`, repetir o `rename` da fila em caso de `EPERM`, investigar `flow108c`, incluir as travas no `.gitignore`, tratar 121-9 a 121-11 se a decisão 5 for corrigir, e validar a imagem própria.
5. **Instaladores:** investigar as falhas do kit Copilot com `--keep`, que preserva os logs, se reaparecerem.
6. **Distribuição:** levar as três skills aos satélites, com autorização.

## 8. Fechamento

**Integridade.** HEAD em `b33b93d` e stage vazio na conferência de 22/12, às 10:32. A conferência final de D não achou violações de integridade. Nas medições de B, sessões, filas, tarefas e recibos não mudaram; `completions/skills-audit.json` mudou pela auditoria de skills. As 39 pastas de teste que A viu em `%TEMP%` eram de D, que as removeu.

**Ações de Otávio**

- Reiniciar o VS Code e os clientes com o Hub aberto.
- Responder sobre as 15 chamadas do painel.
- Homologar ou devolver cada requisição.

**Commit futuro.** Nada foi commitado. Arquivos de código novos, fáceis de esquecer:

- em `vscode-extension/`: `src/gitClone.ts`, `src/executableLocator.ts`, os quatro arquivos correspondentes em `out/` (`.js` e `.js.map`), `test/cloneRepositories.test.cjs` e `test/releaseArguments.test.cjs`;
- em `mcp-hub/`: `src/tools/sessionLock.ts`, `dist/tools/sessionLock.js` e `dist/tools/sessionLock.d.ts`;
- em `tools/mdd-client/`: `evals/skills/eval-029-memoria-unica.json` e `tests/test_memory_single_req122.py`.

Também estão fora do git este relatório e as pastas `onda-2212` de requisições e lotes.

**Atenção aos hunks.** Estes arquivos já tinham alterações de outros lotes antes da onda. O commit precisa separar os trechos ou seguir a ordem dos lotes. Na extensão: `projectsManager.ts`, `releaseManager.ts`, seus `out/` e `CHANGELOG.md`. No Hub: `server.ts`, `logSessionEvent.ts`, seus `dist/`, `README.md` e `sessionTimeline.test.cjs`. Nas skills: `c2f-persona-architect`, `c2f-persona-executor`, o índice, `translated.json` e `skills-audit.json`.

**Coordenação.** A (REQ-120), B (REQ-121) e D (revisão) em Opus 5.6; C (REQ-122) em Sonnet 5.6. Subagentes nativos, sem recursão, com um responsável por arquivo e reutilizados nas correções. O esforço médio foi solicitado e não é verificável por dentro do subagente.
