---
id: "RAW-MEMORY-04-2026-12-26"
title: "Memória de execução 04 integral até a abertura da Onda 14"
status: "archived"
date: "2026-12-26"
author: "executor"
target_repo: "conn2flow-ai-workspace"
request: "REQ-163"
source_path: "memory/04-memory-engineering-execution.md"
source_commit: "22fbc4f"
source_sha256: "07899eedcfeda661f92674557adbad4b3f7f61d08b364fe10f0a5f6c36c863a4"
summary_short: "Conteúdo integral da memória de execução antes da poda da REQ-163."
summary_medium: "Histórico não normativo de 31/08 a 25/12/2026.\nTexto preservado; só os destinos dos links foram ajustados para esta pasta."
---

# Engineering Memory - Execution

> **Propósito**: contexto operacional recente do workspace. Regras estáveis vivem em skills sob demanda.
>
> **Último lote concluído:** [BATCH-062 — Criação da skill c2f-payment-gateways](../../../implementation/archive/batch-062.md)
>
> **Lote atual:** [BATCH-063](../../../implementation/archive/batch-063.md) `in-progress`; aguarda validação interativa E2E e publicação autorizada da branch.

>
> **Política**: manter somente fatos recentes e acionáveis; é proibido podar abaixo de 50 KB / 200 linhas. Emitir alerta preventivo nesse patamar, podar obrigatoriamente apenas ao atingir 75 KB / 300 linhas e mirar ~25 KB, preservando 20 a 25 tarefas e aprendizados recentes. Detalhes históricos permanecem recuperáveis nos lotes, validações e Git.

## Atividades recentes

- **2026-12-14 — REQ-112 / BATCH-114 (preflight, revisão financeira, tamanho dos blocos e regras, `ready-for-review`, sem commit):** Arquiteto de Execução com 4 subagentes diretos (A e B Opus, C Sonnet, revisor Opus somente leitura). `mdd req preflight <req> --path <raiz> --root NOME=CAMINHO [--warn-only] [--json]` sai com 0, 1 ou 2; `--warn-only` nunca mascara o 2. Rode-o também nos BL promovidos, porque o caso do protocolo no Core estava no BL-062 e não na REQ-244. Heurística de criação vale por referência, não por linha. As regras 01–03 nascem em `.gemini/rules` (commit `bef6b38`); as `.claude/rules/01-03` do Core são cópias locais ignoradas pelo git. Verificador: `node scripts/tests/check-agent-rules.cjs [alvos]`. `manager:update-all` e `project:update-all` já rodam `css:rebuild`, e `project:deploy` envia o CSS pré-compilado. Gabarito de lote no boilerplate é `batch-template.md`, para não colidir com o BATCH-000 real. Scripts Python que imprimem `→` quebram no console cp1252: use `python -X utf8` ou `PYTHONIOENCODING=utf-8`, e o mesmo vale para `mdd ... --json` redirecionado. `mdd index <pasta>` só lista subpastas que já tenham `index.md`.

- **2026-12-13 — REQ-107 / BATCH-109 Rodada 2 (colisão aviso x desafio, `ready-for-review`, sem commit):** o `nonce` do desafio é a chave do `mobile_reply`. `emitSignal` agora recusa `task_notice` com esse `nonce` (`challengeNonces.ts`), antes do `mkdir` e de novo sob a trava do sinal. Suíte 99/99 em três rodadas. Para provar que uma regressão pega o defeito sem mexer na árvore compartilhada, desative a linha só no `dist/` com `sed`, rode o teste e recompile com `npm run build`. O hook engole erros internos (`stdout` vazio): prove pelo estado do disco.
- **2026-12-13 — REQ-107 / BATCH-109 (sinais reservados no Hub, `ready-for-review`, sem commit):** `emit_signal` público só aceita `task_notice` para `claude`. `ack_signal` público só aceita `receiver: claude`. O guarda fica em `mcp-hub/src/tools/publicSignals.ts` e roda antes de resolver a fila. `mobile_reply` fica com o hook e o ACK `codex` com a ponte, pelas funções internas. Suíte 94/94 em três rodadas. Início manual: sem o Hub como ferramenta na sessão, carregar `mcp-hub/dist/server.js` pelo terminal com a fila de `.mcp.json`. O `claim_task` devolve o token em `claim.token`, e não em `claim_token`. Guarde-o em arquivo, sem exibir, e apague-o depois do recibo.

- **2026-12-13 — REQ-106 / BATCH-108, adendo 108C (Hub proativo, `in-progress`, sem commit):** sinais nos dois sentidos com código fechado, desafio de uso único com hook `UserPromptSubmit`, canal do Claude (`mcp-hub/dist/channel.js`), ponte do Codex pelo App Server e monitor temporário; suíte do Hub 87/87. Prova real: `OK <código>` pelo Android virou turno na conversa de teste do Codex em 12,4 s, e um `task_notice` chegou sozinho ao terminal ocioso do Claude Code em 4 s. Hook e variável da fila ficam em `.claude/settings.local.json` (ignorado pelo git). Detalhes e limites em `memory/implementation/batch-108.md`.

- **2026-12-12 — REQ-105 / BATCH-107 (piloto Codex → Claude Code pelo Hub, `ready-for-review`, sem commit):** perfis `mdd-*` nos kits Claude e Copilot, instaladores e sincronização reversa com migração por renomeação; fila isolada do Hub por `C2F_HUB_QUEUE_DIR` com `approve_task`, `claim_task` e `query_tasks` (suíte 18/18); despacho real do Codex e recibo `completed`. O recebimento dentro do Claude Code ficou manual. Detalhes em `memory/implementation/batch-107.md`.

- **2026-11-27 — Checklist vivo no Claude Code (aprovado no chat, sem REQ):** output style `conn2flow-checklist` na raiz e nos 4 kits Claude (pt-br/en), `outputStyle` + hook `UserPromptSubmit` (`echo` de 1 linha) nos 6 `settings.json`, `.claude/output-styles` no `sync-back-template.sh/.ps1` (o instalador já copia a árvore `.claude` inteira), checklist no topo do `CLAUDE.md` e `.claude/rules/sdd.md` alinhado a `memory/**` com nomes MDD. `lumix` fora (REQ-148 ativa). **Propagado no mesmo dia** (fora de skill não há propagador oficial: `sync-skills.cjs`/`rollout-satellites.cjs` só tratam skills, `sync-all-repos.ps1` migra estrutura; cópia cirúrgica como na REQ-058, por script determinístico com merge de JSON): `transformamp` ac928ef, `website-conn2flow` 19e0a66, `conn2flow-app` 03aa0fe, `conn2flow-nexus` 471dcfa; `conn2flow-site` 1aa2cacd e `conn2flow-home` 06d4f2b na `main` por índice separado (árvores em `feat/req-164` e `infra/...`), sem push. `conn2flow-mkt` sem `.claude/` ficou fora. Atenção: `transformamp`, `conn2flow-app` e `conn2flow-nexus` ainda usam `MEMORIA-ENGENHARIA-*.md` (nome vigente lá, não legado); `rules/sdd.md` de app e nexus já era curto e ficou intocado. Pendente: `lumix` após a REQ-148.

- **2026-11-04 — ARCH-016 (backlog `ICEBOX`, sem código):** a fila do MCP Hub não tem consumidor. `dispatch_task` grava `tasks/<REQ>.json` (8 registros de REQ-041 a REQ-051 estão parados em `dispatched` desde então), o `executionToken` nunca é verificado e o `HubTaskWatcher` da extensão só mostra 4 s de barra de status. A ideia registrada propõe dois consumidores sobre a mesma fila: canal MCP (Claude Code Channels) para o chat visível/didático e runner `claude -p` headless com transcript em `sessions/`; o spike de Channels no painel do VS Code é o gate. Foi redigida como REQ-078 e rebaixada para backlog no mesmo dia por decisão humana; REQ-078 e BATCH-080 continuam livres.

- **2026-10-01 — REQ-064 / BATCH-066:** sete skills ganharam as lições de um dia com dois agentes em três repositórios (pipeline de 8 etapas, saída 0 não prova conteúdo, um deploy por vez, árvore compartilhada, validação que prova, texto público). Propagador genérico em `scripts/skills/sync-skills.cjs`: sem argumentos audita, `--apply <skills>` propaga. **Três skills dos templates em inglês são traduções** (`translated.json`): não sobrescrever; o bloco novo entra à mão em inglês. `glob` do Python não casa pasta iniciada por ponto (`.claude`): listar os kits pelo nome.

- **2026-09-30 — REQ-061 / BATCH-063:** integração de choques das entregas na extensão VS Code; `npm test` 122/122 e testes focados 20/20. O fluxo E2E e a publicação da branch permanecem pendentes no modo supervisionado; detalhe/resolução não foram executados porque baixam artefatos e alteram o tenant. O arquivador oficial aplicou a janela 10/10, reparou 14 links anteriormente órfãos e o gate final confirmou zero links quebrados.

- **2026-09-25 — REQ-058 / BATCH-060 (FEAT-014):** skill `c2f-documentation` criada e copiada de forma cirúrgica (só a pasta) para 19 pontos da Matriz e os 5 kits dos 4 satélites; `ai:sync` do Core passou a 37 skills. `sync-all-repos.ps1` foi evitado de propósito: os instaladores também migram estrutura SDD dos satélites. `lumix` recebeu os arquivos sem commit. Na Matriz, `.cursor/skills` da raiz é gitignored.

- **2026-09-02 — REQ-048 a REQ-050 / BATCH-050 a BATCH-052:** entregues em sequencia no mesmo turno. (1) Novo comando `c2f ai:archive-sdd` no Core aplica a Regra dos 10 Ativos e reescreve links; faxina nos 5 repositorios arquivou 295 arquivos, reescreveu 321 links e derrubou os orfaos de 218 para 7. (2) Extensao passou a persistir escopo, projeto alvo, topologia e autonomia em `settings.json`, com o prompt do executor refletindo a topologia ativa. (3) Core ganhou `SshRemoteTransport`, `assets:publish --project` com rsync para a VM e `css:rebuild` remoto. Validacao: extensao 98/98, PHPUnit 1113/1113, Vitest 408/408, `ai:sync` 36/36. Nenhum commit, push, deploy, release ou comando remoto.

- **2026-09-02 — REQ-047 / BATCH-049:** gardening modernizado para bloqueio abaixo de 50 KB / 200 linhas, alerta nesse patamar, poda obrigatoria em 75 KB / 300 linhas e alvo de ~25 KB com 20 a 25 itens recentes. Propagacao oficial dos kits locais concluida; paridade SHA-256 confirmada entre cinco repositorios. Extensao: 84/84 testes; Core `ai:sync`: 36/36 skills. Nenhuma memoria foi podada, commit, push ou deploy executado.
- **2026-08-31 — BATCH-044:** implementado HubTaskWatcher na extensão, timeline de sessão compartilhada em `sdd/sessions/`, feedback visual de loading e botão 'Salvar e Executar Release'. Homologado com 53/53 testes.
- **2026-08-31 — REQ-043 / BATCH-045:** reorganização ergonômica da árvore no VS Code com emojis visuais coloridos, centralização de Controles Principais e ações de IA em SDD. Homologado com 54/54 testes em `review-045.md`.
- **2026-09-01 — REQ-044 / BATCH-046:** identificação obrigatória de repositório alvo nos prompts da extensão. Novo módulo puro `agentPromptPolicy.ts`, `AgentBridgeManager` com `{repo, root, sddRoot, currentPath, reqPath}` e link `[{request}]({currentPath})`. 66/66 testes verdes; `ready-for-review`.
- **2026-09-01 — REQ-045 / BATCH-047:** preflight de release do instalador corrigido com fontes de versão ordenadas (`PRODUCT_VERSION_SOURCES` / `resolveProductVersion` em `releasePolicy.ts`); scripts de versão do Core migrados para `InstallerGuard::VERSION`; Regra Anti-Deadlock de Sonda HTTP e contrato `CommandInterface` formalizados nas skills. 76/76 testes verdes; `ready-for-review`.
- **2026-09-01 — REQ-046 / BATCH-048:** tooltips ricos foram centralizados em `treeTooltipPolicy.ts` e `localizationCatalog.ts`; providers que importam `vscode` permanecem cobertos por teste de fonte, enquanto a lista pura de chaves é testada sobre `out/`. `Conn2FlowTreeItem` usa `MarkdownString` não confiável. `docs.marketplace` e `agents.selectMode` saíram de `docsConfig`; Manual Dev Tools v2 atualizado em PT-BR e EN. O gerador NLS preserva tooltips e templates `agents.*`. 79/79 testes verdes e VSIX com 69 arquivos; `ready-for-review`.

## Decisões operacionais vigentes

- O Intake Gate continua obrigatório: itens de `sdd/backlog/` não são executáveis até promoção humana para uma requisição e associação a um batch.
- **Diretriz de Comunicação Multi-Repositório**: Ao gerar instruções prontas para o Humano-no-Loop colar no prompt dos executores ou revisores, SEMPRE incluir explicitamente o identificador do projeto e o caminho absoluto da raiz do repositório alvo (ex: `conn2flow-ai-workspace` em `~/OneDrive/Documentos/GIT/conn2flow-ai-workspace`) para evitar ambiguidades com múltiplos repositórios abertos simultaneamente.

## Particularidades do ambiente

- **O Claude Code só lê o `.mcp.json` da pasta principal da janela.** Registrar servidor MCP no `.mcp.json` de um diretório adicional não faz nada; confira a pasta principal antes de registrar e antes de pedir reload ao humano.
- **Os instaladores copiam perfis de `templates/<idioma>/templates/<kit>/`, não de `.claude/agents/` da matriz.** Renomear só na raiz não muda o que é instalado; busque também em `templates/`.
- **O esforço de raciocínio de um subagente não é observável.** O modelo aparece no ambiente do subagente; o esforço só pode ser registrado como solicitado.
- **Sem `C2F_HUB_QUEUE_DIR`, o Hub grava na fila histórica `tasks/`.** O registro do Gemini (`.gemini/mcp_config.json`) ainda está assim.
- **Canal próprio do Claude Code só carrega no terminal interativo** iniciado com `--dangerously-load-development-channels server:<nome>` (medido na 2.1.346, conta Max). Em `-p` a opção é ignorada e, sem ela, os eventos somem em silêncio; a prova de entrega tem de ser uma ferramenta de confirmação do próprio canal.
- **Codex App Server (`codex app-server`, 0.177.4): um segundo `turn/start` com turno ativo não cria turno novo.** Devolve o mesmo identificador e funde as entradas. Confira a conversa ociosa antes de iniciar. O servidor também ecoa a entrada como item `userMessage` dentro do turno; servidor falso de teste que não emite esse eco esconde o defeito.
- **Teste só com servidor falso não basta para protocolo de terceiro.** Na 108C a ponte passou 69/69 e falhou no primeiro turno real. Rode uma integração real em fila temporária antes de aceitar a etapa.
- **`PushNotification` é suprimida quando o humano está ativo no terminal** ("Not sent because you're active in this terminal"). Para testar aviso móvel, a sessão precisa estar em repouso.
- **`bash` com dois heredocs no mesmo comando engole o segundo bloco** quando o primeiro interpretador não existe (`python - <<'EOF' ... || node`). Um heredoc por chamada.

- **O vocabulario dos artefatos SDD e o dos tipos internos divergem, e isso quebra parser em silencio.** `CURRENT.md` e os `req-XXX.md` escrevem `` `dupla` ``; o tipo TypeScript da extensao e `'duplo' | 'triade'`. Ate a REQ-049 o `ModesManager` so aceitava a forma interna, entao TODA leitura de topologia caia no padrao `triade` e a selecao do painel era ignorada mesmo dentro da mesma sessao. Ao normalizar valor vindo de documento humano, aceite aliases e escreva de volta no vocabulario do documento.
- **`CURRENT.md` nao e um ponteiro em todos os repositorios.** No Core ele carrega uma lista de 79 intakes ativos/planejados. Qualquer heuristica que trate "referenciado no CURRENT.md" como "protegido" torna a pasta inteira inarquivavel; a leitura util e so das linhas de ponteiro (`Ponteiro Ativo`, `Lote Relacionado`, `Lote Anterior`).
- **Arquivar SDD a mao deixa rastro de link quebrado.** Havia 218 links relativos orfaos somados nos 5 repositorios, quase todos de arquivos movidos para `archive/` sem ajustar o caminho. Use `c2f ai:archive-sdd --repair-links`; ele reancora por irmao em `archive/`, por pasta ancestral e removendo `../` sobrando, e reporta o que nao conseguiu resolver em vez de adivinhar.
- **A etapa 8/8 do `project:update-all` rodava sem o id do projeto.** Ela lia o `PUBLIC_PATH` do `.env` do CORE e publicaria o `dist/` de um projeto no DocumentRoot de outro site. Corrigido na REQ-050; ao adicionar etapa ao pipeline, confira se o alvo e declarado explicitamente — repassar o `$input` do comando pai faz a opcao cair no default.
- **Existe biblioteca de transporte SSH endurecida em `ai-workspace/en/scripts/lib/project-transport.sh`.** A contraparte PHP e `cli/src/Support/SshRemoteTransport.php`. Ambas recusam caminho remoto relativo ou `/`, citam o comando remoto argumento a argumento e usam BatchMode. Nao escreva `ssh`/`rsync` a mao em comando novo.

- **A versão canônica do `gestor-instalador` vive em `gestor-instalador/src/InstallerGuard.php` (`const VERSION`).** O `index.php` apenas referencia `InstallerGuard::VERSION` e carrega a versão num comentário; qualquer leitor ou bump que procure literal no `index.php` falha silenciosamente. O literal só existe em instaladores v1, mantido como fallback.
- **`php cli/c2f.php ai:sync` valida contratos, não copia arquivos.** A propagação de skills entre os kits (`.claude`, `.cursor`, `.gemini`, `.github`, `.codex`, templates) é cópia de arquivo; o `ai:sync` só audita depois. No Core, `.claude/skills/*` é gitignored e não aparece no diff mesmo quando atualizado.
- **Testes da extensão não conseguem exigir (`require`) providers que importam `vscode`.** O padrão consolidado é extrair a lógica para um módulo puro em `vscode-extension/src/*Policy.ts` (testado sobre `out/`) e cobrir o provider por asserção de regex no fonte `.ts`, como em `hubTaskWatcher.test.cjs`.
- **`package.nls.json` / `package.nls.pt-br.json` são catálogos de manifesto**, não de runtime: só chaves referenciadas como `%chave%` no `package.json` têm efeito no VS Code. Strings de runtime vivem em `src/localizationCatalog.ts`. A partir da REQ-044, os dois templates de prompt de agente estão espelhados nos três arquivos, com teste de sincronismo byte a byte.

## Pendência imediata

- BATCH-108 / 108C aguarda revisão do Master e homologação humana. Enquanto o piloto durar, toda sessão do Claude Code aberta na matriz roda o hook do desafio e oferece o servidor `conn2flow-channel`; decidir o destino dos dois ao fechar o lote.

- BATCH-050 a BATCH-052 `ready-for-review`. Faltam do lado humano: homologação visual da persistência em `settings.json` (janela aberta, recarregar, conferir), preenchimento de `ssh_public_path` nos projetos `deploy_mode: "ssh"` e decisão sobre os 7 links órfãos que apontam para arquivos que nunca existiram.
- A Regra dos 10 Ativos já está aplicada nas raízes de `human-requests/` e `implementation/` dos 5 repositórios. `VALIDATION-CHECKLIST.md` e `BATCH-INDEX.md` seguem com histórico consolidado por tabela.






## 13/12/2026 — Kanban MDD · [BATCH-111](../../../implementation/kanban/batch-111.md)

O executor registrou 45 testes do quadro e 263 do cliente, 95% de cobertura. O alerta external_link_not_followed está correto. Em board.py o filtro _ARTIFACT_ID descarta ARCH-HOME-022 e FEAT-HOME-023. A busca de evidências por texto aceita palavras positivas em contextos negativos e pode atribuir a todos os IDs da linha uma decisão sobre um único lote. review_homologated utiliza só o status da ficha. Corrigir antes de expor o resultado como confiável. Estas constatações são de leitura estática.

Rodada 2 solicitada no mesmo lote. Os resultados de testes foram relatados pelo executor.

## 13/12/2026 — Frente D · [BATCH-113](../../../implementation/devtools/batch-113.md)

O catálogo 1.2.4 contém 101 ações, sendo 41 de leitura, 48 locais, 5 remotas e 7 de efeito desconhecido. São 24 candidatas a leitura, sem autorização implícita. O executor registrou 16/16 testes. Revisão estática do Master, sem repetir a suíte.

1. O contrato sintético não cobre a fila isolada. docs/POLITICAS.md diz que o Hub deixa de escrever em tasks. Em mcp-hub/src/tools/taskQueue.ts a fila isolada grava tasks/<taskKey>.json e receipts/<taskKey>/<receiptId>.json. O padrão **/tasks/*.json pode alcançar tarefas dentro da raiz observada. A política reage a dispatched. Já **/completions/*.json não cobre receipts. Não há prova de invisibilidade total nem de entrega real no editor.
2. conn2flow.bridge.notifyArchitect aparece disponível sem editor. AgentBridgeManager.notifyArchitect abre o handoff, chama workbench.view.scm e exibe mensagem local. Não envia mensagem ao Master. A leitura adaptável do documento não equivale ao comando original.

Correções solicitadas no próprio lote.

## 13/12/2026 — [BATCH-112](../../../implementation/kanban/batch-112.md) · corte isolado

Exemplos idênticos, transporte real ainda pendente. Comparar em servidor de teste e registrar a origem efetiva da CLI. Validar cursor contra dados derivados. Manter órfãos e excluídos fora do resultado de cartões. Servidor padrão inalterado.

Na reconferência de 13/12 durante a rodada 2 de C, o exemplo do cliente passou a c75decc5aeebedbca2388d903f1f5853bd86ecb05ff5936f074cb6fac75a7ffc. O exemplo congelado de G tem hash 6da514246a47d14f595864bba4b99c9dac7935d7320e180f01318a085afcbe08. A igualdade anterior é histórica. Reconciliar as diferenças antes do fechamento.

## 13/12/2026 · REQ-111 / BATCH-113 · consolidação do Master

Catálogo conferido com 101 ações, 19 data-read, 16 editor-ui e 66 future-adapter. Apenas 15 elegíveis para leitura. bridge.notifyArchitect depende do editor. Os dois formatos de fila estão separados. Executor registrou 27/27. Simulação de políticas não comprova entrega no VS Code. Manter a observação de recibos e a identificação de tentativas no backlog da extensão.

## 13/12/2026 · Kanban C e G

A comparação com CLI real exige C2F_BOARD_REAL_CLI=1. No Windows explicitar PYTHONUTF8=1 e PYTHONIOENCODING=utf-8 para JSON redirecionado. Rastrear os quatro hashes mesmo em instalação editável. Em CURRENT, registrar autor humano, verbo de decisão, lote e data somente após manifestação efetiva.

## 13/12/2026 · REQ-109 / BATCH-111 · revisão do Master

O quadro exige autoria humana e alvo inequívoco. A mudança de projeção não revoga decisões passadas. Conciliar os registros somente com fonte identificável.

## 13/12/2026 · REQ-110 / BATCH-112 · revisão do Master

Após parecer favorável de C, conferi os SHA-256 completos de board.py, cli.py, schema.json e example.json. Todos coincidem com a tabela final da rodada 3. Executor reportou 95 cards idênticos em seis cenários, cursor invalidado por vínculo, 17/17, 116 na suíte padrão e 3/3 opcionais em separado sobre o dist existente. Aceite da consulta isolada. A ativação permanente permanece fora do lote.

## 13/12/2026 · Preferência de acompanhamento de Otávio

Manter os relatórios finais, decisões, alternativas e evidências na memória do projeto correspondente. No chat, priorizar resultado, impedimentos e próxima decisão em poucas linhas. No Home, aguardar os retornos da REQ-033 e da REQ-025 antes de avançar.

## 14/12/2026 · Transição do Arquiteto Master

Painel R2 favorável para piloto e planejador offline aceito. Próxima etapa F3 em leitura. [Pareceres, limites e acionamento](../../../reports/REP-027-retomada-master-home.md)

## 14/12/2026 · REQ-113 / BATCH-115 · Arquiteto de Execução

O `check-agent-rules.cjs` sai 0 conforme, 1 divergente ou ausente e 2 erro de entrada; o 2 prevalece. A raiz de projeto lê as pastas de regras recursivamente. Para quem chama: passar a raiz do satélite, não só as pastas. O padrão também cobre as 6 raízes de kit.

5 de 7 instaladores criam `sdd/` mesmo com `memory/` presente. Só o spec-claude tem a guarda MDD. Proposta ao Master em [REP-028](../../../reports/REP-028-batch115-verificador-distribuicao.md). Os cenários de teste reaproveitáveis estão em `raw/active/batch-115/b/scripts/`.

`sync-skills.cjs` sem `--apply` é auditoria segura: só escreve com `--report`, `--apply` ou `--update-translation-hash`. Já o `rollout-satellites.cjs --dry-run` cria worktree e faz `git add`, logo não serve para simulação somente leitura.

Subagente interrompido pelo limite de 5 horas preserva o trabalho e retoma por SendMessage. Antes de pedir que continue, conferir `node --check` do arquivo. Mudanças de heurística para evitar falso positivo podem criar falso negativo, como na ressalva R-a: sempre pedir caso negativo e positivo descritivo.

## 15/12/2026 · REQ-114 R2 / BATCH-116 · Arquiteto de Execução

Os 7 pares de instaladores agora usam só `memory/` e migram `sdd/` com `--migrate-sdd`. O mecanismo compartilhado fica em `scripts/lib/mdd-memory.{sh,ps1}`, e o harness em `scripts/tests/check-installers-memory.cjs`, que roda a matriz de 112 cenários e os complementares. Contrato e decisões: `raw/active/batch-116/contrato-comum.md`. Retorno ao Master: [REP-029](../../../reports/REP-029-batch116-memoria-unica-instaladores.md).

Matriz verde não basta. O revisor independente achou perda de `memory/` numa falha precoce, escrita através de junção e agentes ainda presos a `sdd/`, tudo com 112/112 aprovado. Para migração, sempre pedir revisão de integridade e reversão, e casos que discriminem a ordem e o efeito, não só o código de saída. Correção de segurança gera regressão: peça o caso negativo junto (M-R1).

Armadilhas:
- **Git Bash:** `sed` sem `-b` troca CRLF por LF; `grep $'\r'` casa toda linha; `mklink /J` exige `MSYS_NO_PATHCONV=1`.
- **PowerShell 5.1:** `Get-Content -Raw` lê UTF-8 como ANSI; `@{}` e `-match` ignoram caixa; o limite de 260 caracteres aparece dentro de pastas de recuperação.
- **NTFS:** funde `archive/` e `Archive/`.

Risco aberto: o MCP Hub (`logSessionEvent.ts:46`) recria `sdd/sessions/` em projeto migrado.

Com código em mudança, não rodar a matriz completa: congelar antes e só então rodar. Pausas de Otávio são retomadas por SendMessage sem perda.

## 17/12/2026 · REQ-116 / BATCH-118 · Arquiteto de Execução

Doutrina FEAT-030 aplicada na skill `c2f-persona-execution-architect` (PT, EN e 8 satélites). Recibo no [BATCH-118](../../../implementation/infra-agentes/batch-118.md).

- **Preflight:** pastas longas do `transformamp` passam de 260 caracteres e dão código 2. Apontar a raiz com o prefixo `\\?\`, sem omiti-la.
- **Eval:** o que só ancora títulos não detecta inversão da regra. Testar com mutações semânticas, não só remoção de seção.
- **Índice:** `generate-skills-index.cjs` grava por padrão e não tem `--help`. Para conferir, usar `--check`.
- **Auditoria do sync:** passar o nome da skill (`node scripts/skills/sync-skills.cjs <skill>`) só enquanto houver nomes antigos e novos coexistindo nos satélites. Após o Adendo 1 a auditoria global fecha limpa.
- **Antes de `--apply --all`:** conferir `memory/sync-customizations.json` de cada satélite. Auditoria PASS não revela customização sobrescrita, porque a cópia fica igual à matriz.
- **`--all` x nomes explícitos:** `--all` cria kits ausentes; nomes explícitos atualizam só os existentes.
- **Skill nova:** precisa do título `# ⚡ Gatilho Obrigatório` por causa do `ai:sync`.
- Revisão independente em duas partes achou lacunas que o eval verde não via. Corrigir, repropagar e conferir por hash.

## 21/12/2026 · REQ-115, REQ-118 e REQ-119 · Arquiteto de Execução

- Hub, extensão VS Code e sync reverso usam só `memory/`. Lotes 117, 120 e 121 em `ready-for-review`, sem commit. Retorno em [REP-030](../../../reports/REP-030-onda-2112-memoria-unica.md).
- **Hub:** reiniciar os clientes abertos; até lá, `log_session_event` ainda pode recriar `sdd/`. No Docker a raiz calculada é `/`.
- **Texto de arquivo no terminal:** ponteiro do `CURRENT.md` virou injeção de comando com a suíte verde. Usar lista restrita e provar em shell real.
- **Append concorrente no Node:** criar com a flag `ax`; com `wx`, outro processo pode escrever antes do criador e ter o texto sobrescrito.
- **Sync:** sincronizar o template com ele mesmo deve alterar zero arquivos; revela perda de BOM e fim de linha.
- **`check-installers-memory.cjs`:** o padrão roda 3 kits (188 complementares); `--comp-kits all` roda os 7 (436).
- **`mdd req preflight`:** na onda, conferiu só os links; caminhos de código citados sem crase exigem conferência manual.

## 22/12/2026 · REQ-120, REQ-121 e REQ-122 · Arquiteto de Execução

- Clonagem e release da extensão, raiz do Hub no Docker e memória única nas 3 skills e no revisor Gemini. Lotes 122 a 124 aguardam homologação, sem commit. Retorno em [REP-031](../../../reports/REP-031-onda-2212-clonagem-hub-docker-e-skills.md).
- **`./c2f` no Windows:** nunca chamar por PowerShell ou cmd; o arquivo não tem extensão e abre a janela "Abrir com". Usar Git Bash.
- **Código 0 sem efeito não é sucesso:** conferir o resultado (destino criado, conteúdo), não só a saída do processo.
- **Git com transporte bloqueado:** validar o bloqueio antes de confiar no teste; sem isso ele pode alcançar um remoto real.
- **Avaliação textual:** provar com casos ruins e legítimos; suíte verde não vê paráfrase nem falso positivo. Limite: não prova comportamento de modelo.
- **Trava em arquivo:** planejar a morte do processo dono (trava órfã) e o sistema de arquivos 9p.
- **Comando longo:** `timeout` que corta o teste vira "falha" (saída 3840, SIGTERM). Rodar como tarefa aguardada; `check-installers-memory.cjs` apaga os logs sem `--keep`.

## 22/12/2026 · REQ-123, REQ-124 e REQ-125 · Arquiteto de Execução

- Painel VS Code sem terminal nas 15 chamadas do CLI, índice da inbox preservado pelo Client e regras de entrada só com `memory/`. Lotes 125 a 127 aguardam testes manuais e homologação, sem commit. Pareceres: 123 e 124 favoráveis, 125 com ressalvas. Retorno em [REP-032](../../../reports/REP-032-onda-2212-r2-painel-indices-e-regras.md).
- **`bash` no Windows:** fora do Git Bash, o nome resolve para o `bash` do WSL; conferir o executável resolvido antes de testar.
- **Conjunto cego do revisor:** o implementador não o lê antes de fechar; depois de lido, o número deixa de medir (REQ-125: 15/36 cego, 36/36 já conhecido; conjunto novo, 25/27).
- **Inbox:** `memory/raw/inbox` tem índice próprio. O Client foi corrigido; `c2f memory:index` do Core ainda apaga a lista na matriz.
- **Fim de linha:** preservar LF nos arquivos editados e conferir depois de editar por script no Windows.

## 22/12/2026 · REQ-126 a REQ-129 · Arquiteto de Execução

- Painel VS Code, recibos do Hub, retenção segura no `compact` e kits. Lotes 128 a 131 aguardam testes manuais e homologação; o `compact` não arquivou nada real. Retorno em [REP-033](../../../reports/REP-033-onda-2212-r3-painel-recibos-retencao-e-kits.md).
- **Testes:** variável de ambiente (`MDD_TEST_NO_PHP`) não isola; usar trava de processos que recusa por padrão, atacada também por `process.binding`, `Worker` e executável de nome falso.
- **`cmd` nos testes:** usar `cmd /d /c`; sem `/d`, roda o AutoRun do perfil do operador.
- **Verificador:** toda exceção nova é comparada linha a linha contra a versão anterior; as duas primeiras tentativas da REQ-129 criaram escapes.
- **Retenção:** decidir pela estrutura do documento e, na dúvida, manter. Ler o documento, não só `items`, antes de aplicar.
- **`mdd compact` na matriz:** não rodar, nem em simulação (cria `memory/.mdd.lock`); usar cópia.
- **Painel e Core:** `project:update-all` e `project:sync-core` por SSH não conferem `local`. O painel confirma desde a REQ-133; o Core, chamado por fora dele, não.

## 23/12/2026 · REQ-130 a REQ-132 · Arquiteto de Execução

- CI Python, canal de avisos Git no `mcp-hub` e ensaio. Publicados até `c36d615`, com CI verde; homologação pendente. Retorno em [REP-034](../../../reports/REP-034-onda-4-ci-python-e-avisos-git.md).
- **CI vermelha esconde falhas:** o pytest falhou antes do smoke, quebrado desde a REQ-128, e o `fail-fast` cancelou os outros jobs. Rodar localmente todos os passos do workflow.
- **`fail-fast` esconde outras plataformas:** o Windows com Python 3.11 falhava desde `9775a54`, mas seu job era cancelado antes de terminar. Conferir cada job, não só o primeiro vermelho.
- **Versão mínima do Python precisa de prova própria:** `os.path.isjunction` só existe no 3.12, e a alternativa para 3.11 respondia sempre "não". Rodar a suíte também no 3.11.
- **Ajuda do Typer em teste:** no GitHub Actions as cores partem o nome das opções. Retirar ANSI antes de comparar e testar com e sem cor.
- **Recibos:** Client e Hub Python usam a mesma regra em `receipts.py`; mudar e testar os dois juntos.
- **Estado entre avisos:** testar a sequência seguinte, não só o aviso atual. A baixa de uma sessão expirada sumia no aviso posterior, que saía `confirmed`.
- **Avisos Git no Hub:** canal desligado e sem notificação automática. Coordenar manualmente até a prova com clientes reais.
- **Links públicos:** relatório e lote não devem apontar para `memory/raw/`, que não é publicado.

## 23/12/2026 · REQ-133 e REQ-134 · Arquiteto de Execução

- Confirmação no painel VS Code e notas concorrentes na inbox do `mdd-client`. Código publicado em `20ab20a`, com CI Python verde; homologação pendente. Retorno em [REP-035](../../../reports/REP-035-onda-5-melhorias-p0.md).
- **Extensão instalada:** mudar `vscode-extension/out/` não altera o painel em uso. Só vale após novo pacote instalado ou em janela de desenvolvimento.
- **Alvo local no painel:** em SSH, só `"local": true` booleano conta como local, embora o Core aceite o texto `"true"`. `--confirmar-remoto` nunca vai para servidor remoto.
- **Regras de destino:** `projectEnvironmentPolicy.ts` repete regras do Core. Mudou lá, rever aqui e conferir no código PHP, não pelo nome do comando: `css:rebuild` usa o `.env` local mesmo em projeto SSH.
- **Arquivo que outro programa também grava:** conferir os bytes logo antes da troca e recomeçar se mudou. Montar o texto antes do ciclo, ou desfazer com cópia antiga, traz a perda de volta.
- **Arquivo zerado:** pode ser uma gravação alheia pela metade, e não arquivo vazio. Pendente no Client e no Hub Python; mudar os dois juntos.
- **Teste de concorrência:** forçar a intercalação nos testes e usar o estresse só como medida. Medir também a base e o Hub sozinho.

## 23/12/2026 · REQ-135 · Arquiteto de Execução

- Caminhos com nome de usuário retirados dos documentos vigentes (`393b542`) e verificador local criado (`9d225b3`); homologação pendente. Retorno em [REP-036](../../../reports/REP-036-onda-6-sanitizacao.md).
- **Antes de commit com documentos:** `node scripts/tests/check-public-paths.cjs --user $env:USERNAME`, depois do `git add`. A CI não executa essa verificação.
- **`git grep -I` não lê UTF-16:** dois logs ficaram fora da contagem. Ler o BOM quando a contagem precisa ser completa.
- **Filtro de caminhos da CI:** commit só de documentos ou `scripts/tests/` não dispara o `MDD Python`; não prometer CI verde.

## 23/12/2026 · REQ-136 a REQ-138 · Arquiteto de Execução

- Inbox protegida contra índice zerado (`17b2b75`), CI Node/TS (`b86362a` e `c223fc6`) e pacote 1.2.5 da extensão (`59f9b88`); homologação pendente. Retorno em [REP-037](../../../reports/REP-037-onda-7-blindagem-ci-vsix.md).
- **Índice zerado:** resolvido no Client e no Hub Python com a mesma regra. Índice lido pela metade, sem passar por vazio, continua aberto.
- **Hub no Windows:** `fs.renameSync` sem nova tentativa falha com `EPERM` se outro programa segura o arquivo. Uma rodada verde não prova estabilidade; repetir a suíte.
- **Subir a versão da extensão** desatualiza `tools/devtools-catalog` (`reviewedFor`) e os README da raiz. Não regenerar o catálogo sem revisão humana.
- **TEMP com nome curto no Windows (`~1`):** a extensão recusa a pasta. Em teste, usar `fs.realpathSync.native`.
- **`npm test` no Linux:** o `sh` trata `**` como `*`. Passar o padrão entre aspas para o Node expandir.

## 23/12/2026 · REQ-139 a REQ-142 · Arquiteto de Execução

- Hub sem `EPERM` (`ad7da8e`), trava de Git que bloqueia (`b3c9e8a`), inventário e guarda pública (`b996e5f`) e catálogo 1.2.5 na CI (`0bb1b9b`); homologação pendente. Retorno em [REP-039](../../../reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md).
- **`EPERM` no Windows ao regravar arquivo recém-criado por hard link:** apagar o temporário antes de fechá-lo. Medido: 14 recusas em 800 na ordem antiga, 0 na nova. Só tentar de novo não bastou.
- **`PreToolUse` por cliente:** Claude Code e Codex bloqueiam com saída 2; Antigravity só com saída 0 e `decision: deny`, e lê `.agents/hooks.json`; Gemini CLI usa `BeforeTool` em `.gemini/settings.json`. Detalhes no [lote 142](../../../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-142.md).
- **Windows sem Git Bash:** o Claude Code roda o hook no PowerShell, e uma linha só de `sh` bloquearia todos os comandos. Testar a linha do `settings.json` nos dois shells.
- **Teste que refaz a rodada:** conferir também a rodada descartada; senão ele esconde o defeito que deveria acusar.
- **`mcp-hub/dist/` é versionado e a CI o recompila:** ela fica verde mesmo com o `dist/` do Git desatualizado.

## 24/12/2026 · REQ-143 a REQ-146 · Arquiteto de Execução

- 384 evidências fora do Git (`db99ac0`), `dist/` do Hub conferido na CI (`0747f97`), trava registrada para Antigravity e Gemini CLI (`f70c369`), `CURRENT.md` e backlog enxutos (`ecf8343`) e recusa de relatório inacabado (`6a6e5d9`); homologação pendente. Retorno em [REP-040](../../../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md).
- **Depois de `git rm --cached`, a cópia local corre risco:** ir a um commit anterior e voltar à `main` a apaga; em outro clone, o `git pull` a apaga. Guardar cópia fora do repositório antes. No commit, usar o índice preparado: `git commit -- <pasta>` recoloca os arquivos.
- **A CI confere pacotes e tamanho em `completions/` e `memory/raw/`, mas não o nome de usuário:** `check-public-paths.cjs --user $env:USERNAME` segue obrigatório antes do commit. Isto corrige a nota da REQ-135.
- **Mudar arquivo rastreado em `memory/raw/`, inclusive `index.md`, dispara a Node CI.** Deixar fora do commit de fechamento ou esperar o run.
- **Ao mudar `mcp-hub/src/`, recompilar e versionar `mcp-hub/dist/`:** a CI apaga, recompila e reprova diferença. O hook usa o código novo na hora; o Hub, só depois de reiniciar.
- **Gemini CLI no Windows usa PowerShell.** A trava o lia como `sh` até a REQ-149, que corrigiu.
- **`.agents/` está em uso** (`.agents/hooks.json`). Não apagar.
- **Fechamento de onda:** rodar `mdd req report-gate <REP> --path .` com o relatório já em `ready-for-review`; em `draft`, ele sai com 0 mesmo havendo marcadores. A CI verde exigida é a do último commit que a dispara, porque o commit só de `memory/` não dispara nenhuma.
- **Saída de CLI Python no Windows:** símbolo fora de cp1252 derruba o comando. Escapar o texto e testar com essa codificação.

## 24/12/2026 · REQ-147 a REQ-150 · Arquiteto de Execução

- Painel 1.2.6 (`38fc3f3`), Hub sem vulnerabilidades conhecidas (`54f4055`), trava em PowerShell (`b3d3a1a` e `bda1fc3`) e verificadores na CI (`7f59e8a`); homologação pendente. Retorno em [REP-041](../../../reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md).
- **Testar com a versão de Node da CI (22), não só com a local (24):** no Node 22 do Windows, `fs.cpSync` grava um destino com acento em outra pasta, sem erro. Em teste, copiar arquivo a arquivo.
- **`run:` no Windows da CI usa o `pwsh` 7:** o `powershell.exe` 5.1 aberto dele herda o `PSModulePath` e pode perder `Get-FileHash`. Retirar a variável do ambiente e testar também a partir do `pwsh`.
- **Tarefa do VS Code é repetível:** "Rerun Task" repete programa e argumentos sem passar pela extensão. Comando com aceite vai pelo lançador de uso único (`singleUse.ts`), nunca com a confirmação nos argumentos da tarefa.
- **Mudou `src/`, `package.json`, README ou CHANGELOG da extensão:** gerar o VSIX de novo e rever `tools/devtools-catalog`.
- **Skill nova ou retirada:** a Node CI reprova guia público com outro total. Atualizar `docs/` no mesmo commit.
- **Não encerrar processo de teste pelo PID depois que ele terminou:** o Windows reaproveita o número, e a limpeza pode derrubar outro teste. Usar o objeto do processo (`b90cb76`; causa provável de uma falha na CI, não reproduzida).

## 25/12/2026 · REQ-151 a REQ-154 · Arquiteto de Execução

- Trava e instaladores (`701b150`), fonte única dos guias (`3139df7`), índice da inbox (`48b3abb`) e sanitização (`93abebb` e `f54fa3b`); homologação pendente. Retorno em [REP-042](../../../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md).
- **Mudou a versão da extensão ou o total de skills:** rodar `node scripts/docs/public-facts.cjs --write` e criar a entrada no `CHANGELOG.md`; sem isso, a Node CI reprova. Número que não é o atual leva o comentário `docs-fact` na mesma linha.
- **Skill editada na matriz sem `sync-skills.cjs` reprova a Node CI** desde a REQ-152. O sync só atualiza skill que o kit privado já traz: a primeira cópia é manual.
- **`pre-tool-guard.sh` no Git Bash:** até um comentário dentro do `awk` mudou o tempo em 0,2 s por chamada. Medir de novo a cada edição.
- **Arquivo em troca no Windows:** `resolve()` pode devolver a cópia apagada, fora do projeto. Conferir pela pasta do arquivo.
- **Regras da inbox são gêmeas** em `mdd-client` e `mdd-hub`, sem código comum: mudar as duas; um teste reprova a diferença.
- **`check-public-paths.cjs` não tem mais exceções** e lê também o índice do Git: com só parte das correções preparada, reprova. Preparar tudo, conferir e então fazer cada commit com `git commit -- <caminhos>`.
- **Não rodar `setup-mcp-connectors` nem `inject-mcp-connector.cjs`:** regravam o caminho pessoal nas configurações MCP do repositório. *Superado pela REQ-162: agora gravam caminhos portáteis.*

## 25/12/2026 · REQ-155 a REQ-158 · Arquiteto de Execução

- Skills da `FEAT-050` (`5e824b7`), kits EN com 50 skills (`5226a43`), instalador da trava (`cc67f72`) e rollout a `conn2flow-app` e `conn2flow-nexus`; homologação pendente. Retorno em [REP-043](../../../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md).
- **Rollout de skills:** `rollout-satellites.cjs --local --repos <satélite>`, revisar e só então fazer o commit. Não usar `--apply`: publica sem revisão, grava CRLF e, sem `--repos`, alcança satélites sujos.
- **Trava em satélite:** `install-pre-tool-guard.ps1 -TargetRepoPath <raiz> -DryRun` antes da instalação. Não usar `-Force` do kit Claude: apaga `permissions.deny`.
- **Barras invertidas:** somem em `bash.exe -c` iniciado por programa do Windows; `<<'EOF'` as preserva.
- **A matriz é pública:** de satélite privado, registrar só a situação genérica, sem branch, `HEAD` nem contagem.

## 25/12/2026 · REQ-159 a REQ-162 · Arquiteto de Execução

- Trava e rollout (`FEAT-052`), kits e memórias de `conn2flow-app` e `conn2flow-nexus` (`FEAT-053` P1–2), uso único no painel (`FEAT-048`), Hub sem SDK (`FEAT-049`) e conectores e índice (`FEAT-051`); homologação pendente. Retorno em [REP-044](../../../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md).
- **Trava só com o cliente aberto na raiz:** Claude Code e Gemini CLI não carregam o hook quando abertos em subpasta. O teste do script em subpasta não prova esse caso. `.agents/hooks.json` e `.gemini/hooks.json` são gêmeos: mudar os dois.
- **Substitui as proibições da Onda 12:** `--apply` agora exige `--repos` e recusa satélite sujo, e o `-Force` do kit Claude preserva `permissions.deny`. O do kit privado ainda apaga. Trava antiga: `install-pre-tool-guard.ps1 -UpdateGuard`.
- **Aceite de uso único em shell:** marcar com criação exclusiva (`mkdir`, `New-Item`). Com `mv`, dois disparos simultâneos passaram no Git Bash.
- **Dependência "sem uso":** procurar também em `scripts/`. `verify-devtools.cjs` usava o SDK de `mcp-hub/node_modules/`.
- **Código da extensão mudou sem versão nova:** o `.vsix` existente fica defasado. Testar com `code --extensionDevelopmentPath`.
