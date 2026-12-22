---
id: "BATCH-107"
title: "Piloto MDD supervisionado Codex → Claude Code pelo Hub MCP"
status: "HOMOLOGATED"
req: "REQ-105"
date: "2026-12-12"
author: "executor"
target_repo: "conn2flow-ai-workspace"
topology: "dupla"
autonomy: "supervisionado"
category: "B"
summary_short: "Piloto supervisionado do Hub MCP: perfis MDD nos instaladores, fila isolada, despacho de leitura e recibo correlacionado."
---

# BATCH-107 — Piloto MDD supervisionado (REQ-105)

Categoria B: somente testes locais. Sem deploy, push, alteração de satélites, acesso à fila real `tasks/` ou homologação automática.

Projeto `conn2flow-ai-workspace`, raiz `C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, branch `main`.

## Papéis e modelos efetivos

| Papel | Cliente / modelo | Observação |
| --- | --- | --- |
| Arquiteto Master | Codex | Mantém a especificação e avalia o recibo |
| Arquiteto de Execução | Claude Code (VS Code), sessão principal | Levantamento e primeira versão do plano feitos em Opus 5.5; o humano trocou a sessão para Fable 5.2 antes do aceite, e a coordenação segue em Fable 5.2 |
| Implementador | perfil `mdd-implementer`, Opus 5.5, esforço `medium` | `model: inherit` no perfil; modelo e esforço pedidos explicitamente a cada repasse |
| Engenheiro Chefe | Otávio (humano) | Aprova transições e homologa |

Meio de entrada do planejador: **manual** (bloco colado pelo humano na sessão do Claude Code). Aceite do plano: manual, no chat, em 2026-12-12.

## Estado inicial verificado (2026-12-12)

- Árvore com alterações locais pré-existentes (personas, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, READMEs, `memory/SPEC.md`, backlog, scripts de skills). Devem ser preservadas; nenhum arquivo fora do escopo abaixo é tocado.
- Perfis da matriz já renomeados: `.claude/agents/mdd-coordinator.md`, `mdd-implementer.md`, `mdd-reviewer.md`.
- Nomes antigos `sdd-*` ainda presentes em `scripts/install-spec-driven-claude-kit.{ps1,sh}`, `scripts/install-spec-driven-copilot-kit.{ps1,sh}` e `scripts/sync-back-template.{ps1,sh}`.
- `conn2flow-hub` registrado apenas em `.gemini/mcp_config.json`. Ausente em `~/.codex/config.toml`, no `.mcp.json` do workspace e em `~/.claude.json`.
- `mcp-hub/src/tools/dispatchTask.ts` grava sempre em `<raiz>/tasks/<req_id>.json` (fila histórica com `REQ-048.json` e `REQ-051.json`): sem diretório configurável, sobrescreve em repetição ou colisão de REQ entre projetos, não registra projeto/lote/tentativa, não confere autorização e não há ferramenta de recebimento.

## Etapas

| # | Etapa | Arquivos | Teste de aceite | Estado |
| --- | --- | --- | --- | --- |
| E1 | Instaladores e sincronização reversa usam `mdd-*` e reconhecem `sdd-*` legado sem duplicar | os 6 scripts acima | Instalação em pasta descartável: (a) do zero, (b) sobre instalação antiga com `sdd-*`; 3 perfis, sem duplicata, memória intacta | concluída (E1 + E1b) |
| E2 | Diagnóstico do Hub nos dois clientes | somente leitura | Versões de Codex e Claude Code, `tools/list` isolado, ausências registradas, nenhum segredo copiado | concluída |
| E3 | Fila isolada e registro correlacionado no Hub | `mcp-hub/src/tools/dispatchTask.ts`, `reportCompletion.ts`, `mcp-hub/test/` | Diretório de fila configurável; tarefa com projeto, REQ, lote, tentativa e ID único; sem sobrescrita; avanço só com aprovação; testes de concorrência, repetição, falha, retomada, colisão entre projetos e ausência de autorização | concluída |
| E4 | Despacho piloto somente de leitura pela fila isolada | pasta temporária fora de `tasks/` | Tarefa "identificar a base metodológica de `memory/SPEC.md`"; recibo com a referência, consultável pelo Codex | concluída, recibo conferido pelo Master |
| E5 | Recebimento no VS Code, aceite humano e delegação a um único implementador | registro neste lote | Modelo e esforço efetivos; distinção entre acionamento automático, aceite manual e teste no terminal | atendida com ressalva. Entrada manual, consulta MCP nativa sob demanda comprovada em 13/12. Esforço efetivo não observável |
| E6 | Documentação e retorno ao Master | este lote e `memory/validation/VALIDATION-CHECKLIST.md` | Resultados, limitações e evidências separadas por via | concluída |

O humano autorizou o registro nos dois clientes após E1. A aprovação do servidor pelo próprio Claude Code segue pendente.

## E1 — Perfis nos instaladores e na sincronização reversa (2026-12-12)

Via: **delegação nativa** (Agent tool, perfil `mdd-implementer`), um único repasse. Modelo pedido: Opus 5.5, esforço `medium`; o relatório do implementador declara Opus 5.5. O esforço efetivo não é exposto pela ferramenta: fica registrado como solicitado, não como medido.

Achado: os instaladores não copiam de `.claude/agents/` da matriz, e sim de `templates/<idioma>/templates/spec-driven-project-claude-kit/.claude/agents/`, onde os perfis ainda são `sdd-*` (pt-br e en). O kit Copilot também (`sdd-*.agent.md`). A instalação real, portanto, ainda entrega `sdd-*`. Renomear os kits é escopo do Arquiteto Master e não foi feito.

Arquivos alterados (sem commit): `scripts/install-spec-driven-claude-kit.ps1`, `scripts/install-spec-driven-claude-kit.sh`, `scripts/sync-back-template.ps1`, `scripts/sync-back-template.sh`. Os instaladores do Copilot não foram alterados.

Comportamento novo:

- Os scripts detectam a família de nomes do kit (`mdd` ou `sdd`) e passam a instalar `mdd-*` sozinhos quando o kit for renomeado.
- Instalação antiga: `sdd-X.md` (ou `<prefixo>-sdd-X.md`) é renomeado para o nome novo, mudando só a linha `name:`; personalização local preservada. Se os dois nomes já existem, os dois ficam e sai aviso para revisão humana. Nada é apagado.
- O instalador não cria `sdd/` quando o destino já tem memória MDD em `memory/`.
- Reexecução não duplica o prefixo; gravação em UTF-8 sem BOM (a versão anterior gravava BOM e mojibake com prefixo).
- A sincronização reversa reconhece `mdd-*`, `sdd-*` e as formas prefixadas no satélite e devolve com o nome usado pelo template.

Testes, todos em `scratchpad/batch-107-e1/` com matriz simulada (kit pt-br com agentes renomeados para `mdd-*`):

| Caso | PowerShell 5.1 | Git Bash | Resultado |
| --- | --- | --- | --- |
| Destino limpo | executado | executado | 3 perfis `mdd-*`, nenhum `sdd-*` |
| Destino legado com personalização e `memory/` | executado | executado | 3 perfis `mdd-*`, personalização mantida, hash de `memory/` igual antes e depois, `sdd/` não criado |
| Os dois acima com prefixo `nexus` | executado | executado | 3 perfis `nexus-mdd-*`; reexecução sem `nexus-nexus` |
| Conflito (`sdd-` e `mdd-` presentes) | não executado | executado | os dois mantidos, aviso emitido |
| Regressão com os templates reais (`sdd`) | executado | não executado | comportamento anterior preservado |
| Sincronização reversa (3 formas de satélite) | executado | executado | template termina só com `mdd-*` |

Saídas PowerShell e Bash idênticas nos quatro casos de instalação. Conferência do Arquiteto de Execução: diff restrito aos quatro scripts, `bash -n` sem erro, nenhuma remoção de arquivo de destino no diff (os `rm -f` são de backups `.bak` do `sed`).

Não verificado por execução: variante `en`; kit Copilot na sincronização reversa; `.sh` com CRLF do checkout Windows rodando direto no Git Bash (provável falha pré-existente, sem `.gitattributes`). A sincronização reversa não tem modo sem gravação e nunca rodou contra a matriz real.

Decisões pendentes para o Master ou o humano:

1. Renomear os agentes dos kits Claude e Copilot em `templates/` (pt-br e en) para `mdd-*`, corrigindo as referências quebradas a `sdd-workflow`, e ajustar o instalador Copilot no mesmo lote.
2. Confirmar que a migração por renomeação não conta como remoção sob a DEC-136.
3. Confirmar o guarda que evita criar `sdd/` ao lado de `memory/` MDD.
4. Avaliar que a sincronização reversa também reescreve menções textuais `sdd-X` vindas do satélite (substituição por substring, como já era).

## Aceites humanos de 2026-12-12 (chat, após a E1)

- Aprovadas as quatro decisões da E1: renomear os agentes dos kits para `mdd-*` (com ajuste do instalador Copilot), migração por renomeação fora do alcance da DEC-136, guarda contra `sdd/` ao lado de `memory/` MDD e substituição textual da sincronização reversa como está.
- Autorizado o repasse da E3 ao implementador e o registro do `conn2flow-hub` no `.mcp.json` do workspace e em `~/.codex/config.toml`.
- Contexto do humano: o projeto começou como SDD e hoje é MDD (Memory Driven Development). O termo SDD permanece de propósito nos escopos de infraestrutura, para os agentes entenderem uma das formas de estruturar o workspace. Consequência no lote: a renomeação alcança só os três perfis de agente e as referências a eles; nomes de kit `spec-driven-*`, pasta `sdd/` de boilerplates legados e textos descritivos ficam.
- Decisão do Arquiteto de Execução: o registro do Hub nos clientes acontece depois da E3, já com a fila isolada, para que nenhum cliente alcance a fila histórica `tasks/`.
- Repasse da E1b (kits) e da E3: delegação nativa, continuação do mesmo implementador (um único executor).

## E1b — Renomeação dos perfis nos kits (2026-12-12)

Via: delegação nativa, continuação do mesmo implementador (Opus 5.5 declarado; esforço `medium` solicitado).

- Kits `spec-driven-project-claude-kit` e `spec-driven-project-copilot-kit`, pt-br e en: agentes renomeados para `mdd-*` no disco (sem stage); mudaram a linha `name:`, a skill `sdd-workflow` → `mdd-workflow`, os handoffs e os links. Prompts en do Copilot, README do kit Copilot, `.claude/rules/sdd.md` e `copilot-instructions.md` ajustados nas mesmas referências.
- `scripts/install-spec-driven-copilot-kit.{ps1,sh}`: mesma lógica de duas famílias e de migração por renomeação do kit Claude; o marcador especializado reconhece também `nexus-mdd-coordinator.agent.md`.
- `scripts/install-spec-driven-claude-kit.{ps1,sh}`: após migrar um legado, reescrevem as referências `sdd-<papel>` com limite de palavra; guarda de memória ampliado.
- Defeito corrigido: na reexecução do instalador Copilot, as funções de memória de engenharia, arquivo e backlog gravavam em `sdd/` ao lado de `memory/`. Agora são puladas quando `memory/` MDD existe.

Testes (scripts e templates reais, destinos em `scratchpad/batch-107-e1/e1b/`): 28 instalações (PowerShell 5.1 e Git Bash × Claude e Copilot × pt-br limpo, legado, com prefixo `acme`, reexecução × en limpo e legado), todas com saída 0, 3 agentes `mdd-*` e nenhum `sdd-*`; personalização local mantida; hash de `memory/` igual antes e depois; 0 referências legadas a agente; reexecução sem `acme-acme`. Sincronização reversa só contra matriz simulada: template termina só com `mdd-*`. Conferência do Arquiteto de Execução: listagem dos quatro diretórios de agentes dos kits mostra apenas `mdd-*`.

Não exercitado: kits en na sincronização reversa; Copilot com `-Force`.

Pendências da E1b para o Master ou o humano:

1. Comandos `/start-sdd-slice` e `/continue-sdd-batch` e os prompts homônimos dos kits apontam para skills que hoje se chamam `start-mdd-slice` e `continue-mdd-batch`. Fora do escopo aprovado; não alterados.
2. Agentes en do kit Claude têm BOM; a variante PowerShell remove ao reescrever, a Bash mantém.
3. Instalar com prefixo `nexus` gera o próprio marcador especializado e a reinstalação aborta (já era assim com `nexus-sdd`).
4. O kit Copilot ainda cria `sdd/scripts/hooks` em satélite MDD (scripts, não memória).

## E3 — Fila isolada e registro correlacionado no Hub (2026-12-12)

Via: delegação nativa, mesmo implementador.

- Variável `C2F_HUB_QUEUE_DIR` (caminho absoluto, lida a cada chamada). Sem ela, `dispatch_task` e `report_completion` se comportam como antes. Com ela, nada é lido nem gravado em `<raiz>/tasks` ou `<raiz>/completions`.
- Arquivos: `mcp-hub/src/tools/taskQueue.ts` (novo), `dispatchTask.ts`, `reportCompletion.ts`, `server.ts`, `dist/` recompilado, `test/taskQueue.test.cjs` (novo, 10 testes), `test/skillFeedback.test.cjs` (lista de ferramentas), `mcp-hub/README.md`.
- Ferramentas novas, só com a fila isolada: `approve_task`, `claim_task`, `query_tasks` (somente leitura; token mascarado).
- Disco: `tasks/<projeto>__<REQ>__<lote>__a<tentativa>.json`, `receipts/<chave>/<recibo>.json`, `locks/<chave>.lock`. Criação exclusiva; atualização por temporário e `rename`; trava por tarefa.
- Registro `c2f-hub-task/1` e recibo `c2f-hub-receipt/1` carregam projeto, REQ, lote, tentativa e ID da tarefa.
- Estados: `dispatched → approved → claimed → completed | failed`. Sem aprovação registrada não há reivindicação; reivindicação devolve token exigido no recibo do executor; despacho repetido com mesmo conteúdo é idempotente e com conteúdo diferente é recusado; tentativa N > 1 exige falha da anterior e nova aprovação.

Testes: suíte do Hub 8/8 antes e **18/18** depois (reexecutada pelo Arquiteto de Execução: 18 pass, 0 fail). Cobrem isolamento, comportamento histórico sem a variável, correlação, ausência de autorização, repetição, falha, retomada, colisão entre projetos e concorrência entre 6 processos (uma única reivindicação vence; um único registro criado). Teste de mutação: sem as verificações de aprovação e de estado, 5 testes falham. Hash das filas reais (`tasks/`, `completions/`, `mcp-hub/tasks/`, `mcp-hub/completions/`) igual antes e depois; `git status` de `tasks/` e `completions/` limpo.

Limites da E3:

1. O Hub registra `approved_by`, mas não verifica que o aprovador é humano; a garantia vem do fluxo supervisionado no cliente.
2. `c2f_run_command` e `log_session_event` não passam pela fila.
3. Trava órfã de processo que caiu bloqueia a tarefa até inspeção manual (DEC-136).
4. Com a variável definida, `batch_id` no despacho e `task_id` e `claim_token` no recibo do executor passam a ser obrigatórios.

## Registro do Hub nos clientes (2026-12-12, Arquiteto de Execução, autorizado pelo humano)

- Fila isolada do piloto: `memory/raw/active/batch-107-hub-queue/`.
- `.mcp.json` do workspace: servidor `conn2flow-hub` com `C2F_HUB_QUEUE_DIR` apontando para a fila isolada.
- `~/.codex/config.toml`: seção `[mcp_servers.conn2flow-hub]` com a mesma variável. Cópia anterior guardada no scratchpad da sessão.
- Teste alternativo no terminal: `query_tasks` pelo processo do Hub com a variável devolveu a fila isolada vazia; `tasks/` segue só com `REQ-048.json`, `REQ-051.json` e `archive/`.
- Na etapa de configuração, os clientes ainda não haviam comprovado a conexão. A E4 abaixo confirmou o acesso do Codex.
- Atenção: o registro do Gemini em `.gemini/mcp_config.json` não tem a variável e continua apontando para a fila histórica. Fora do piloto; não alterado.

## E4 e E5 — Despacho real, aceite, execução e recibo (2026-12-12)

Tarefa `task-1797118554811-6b8a4023d498`, chave `conn2flow-ai-workspace__REQ-105__BATCH-107__a1`, modo `supervised`, fila isolada `memory/raw/active/batch-107-hub-queue/`.

| Passo | Quem e por qual via | Classificação | Evidência |
| --- | --- | --- | --- |
| Despacho (`dispatch_task`) | Arquiteto Master no Codex, pelo servidor MCP `conn2flow-hub` | despacho pelo Hub | registro criado às 23:35:54Z, estado `dispatched`, sem aprovação nem reserva |
| Recebimento | Humano avisou no chat e depois colou o bloco de retomada; o Arquiteto de Execução leu a fila e chamou `query_tasks` | manual + teste alternativo no terminal | o servidor não aparece como ferramenta na sessão do Claude Code |
| Aceite | Otávio, no chat do Claude Code ("Sim, mete bronca") | aceite manual | `approve_task` com `approved_by: otavio` às 23:37:57Z, chamado pelo Arquiteto de Execução no terminal |
| Reserva (`claim_task`) | Arquiteto de Execução, no terminal | teste alternativo no terminal | estado `claimed` às 23:37:57Z; token guardado fora do repositório e mascarado nas consultas |
| Execução | Um único implementador, perfil `mdd-implementer` | delegação nativa | modelo observado pelo implementador: Opus 5.5 (`claude-opus-5-5`); esforço `medium` solicitado, não observável; 3 chamadas de ferramenta, nenhuma edição |
| Recibo (`report_completion`) | Arquiteto de Execução, no terminal, com o token da reserva | teste alternativo no terminal | recibo `rec_1797118714302_d240526fba7c`, papel `executor`, `success`; tarefa `completed` às 23:38:34Z |

Histórico da tarefa no Hub: `dispatched → approved → claimed → receipt → completed`. Não houve segundo despacho nem segunda delegação.

Resultado da leitura (citações conferidas pelo Arquiteto de Execução contra o arquivo em disco, que tem alterações locais não commitadas):

- `memory/SPEC.md`, seção "## Base metodológica do Conn2Flow" (título na linha 7).
- Linha 9: "**Memory-Driven Development (MDD)** governa os agentes, as decisões, as requisições, os lotes e a validação." e "Na comunicação pública, Spec-Driven Development (SDD) descreve as convenções de organização dos arquivos de especificação."
- Linha 11: os identificadores `sdd/` e `sdd-*` documentam compatibilidade com instalações anteriores.

Por que o Claude Code não carregou o Hub: a janela do VS Code tinha `conn2flow` como pasta principal, e o Claude Code lê o `.mcp.json` da pasta principal; o registro foi feito no `.mcp.json` do `conn2flow-ai-workspace`. Depois do reload a pasta principal passou a ser `conn2flow-ai-workspace`, mas as ferramentas do servidor seguiram ausentes na sessão em curso. Causa exata não isolada; falta testar uma sessão nova aberta nessa raiz e a aprovação do servidor no cliente.

## Situação dos critérios de aceite da REQ-105

| Critério | Situação |
| --- | --- |
| Diretriz e nomes dos perfis | já estava marcado na requisição |
| Referências em instaladores, sincronização reversa e kits; teste descartável | atendido (E1 e E1b) |
| Disponibilidade real do Hub nos dois clientes | Comprovada. O Codex despachou e consultou pelo MCP. O Claude Code consultou o recibo pelo MCP em sessão nova com a matriz como pasta principal. |
| Fila isolada e despacho somente de leitura | atendido |
| Recebimento no VS Code, aceite humano, delegação única, modelo e esforço | Entrada manual, aceite registrado e delegação única a Opus 5.5. Esforço `medium` solicitado e não observável. A terceira tentativa demonstrou consulta nativa sob demanda. |
| Correlação no recibo e testes de concorrência, repetição, falha, retomada, colisão e autorização | atendido na suíte (18/18) e no percurso real; recibo consultado pelo Codex com logs e conferido contra a SPEC |
| Documentação e retorno ao Master | este lote e o `VALIDATION-CHECKLIST.md` |

## E2 — Diagnóstico do Hub nos dois clientes (2026-12-12, somente leitura)

| Item | Resultado |
| --- | --- |
| Claude Code | extensão VS Code `anthropic.claude-code` 2.1.346; CLI `claude` ausente no `PATH` |
| Codex | extensão VS Code `openai.chatgpt` 26.1209.32027; CLI `codex` ausente no `PATH` |
| Node | v24.21.0 |
| Hub | `conn2flow-mcp-hub` 1.0.0, protocolo `2024-11-05`, via stdio em `mcp-hub/dist/index.js` |
| Ferramentas em `tools/list` | `c2f_run_command`, `dispatch_task`, `report_completion`, `log_session_event`, `submit_skill_feedback`, `list_skill_feedback` |
| Hub visível no Claude Code | **não**: `.mcp.json` do workspace só tem `chrome-devtools`; nenhuma ferramenta `conn2flow-hub` na sessão |
| Hub visível no Codex | **não**: `~/.codex/config.toml` não tem seção `[mcp_servers.*]` (só `[windows]` e `[projects.*]`) |
| Hub visível no Gemini | registrado em `.gemini/mcp_config.json` (fora do piloto) |

O `tools/list` acima foi chamado direto no processo do Hub pelo terminal: é diagnóstico do servidor, não prova de que algum cliente o enxerga. Nenhum segredo foi lido ou copiado; `tasks/` e `completions/` não foram tocados. Não existe ferramenta de recebimento ou consulta de tarefa: o Hub só despacha e registra conclusão.

## Evidências por via

### Execução manual

- Entrada do bloco do planejador pelo humano (chat do Claude Code).

### Delegação nativa (Agent tool do Claude Code)

- E1: repasse único ao `mdd-implementer`, Opus 5.5 declarado, esforço `medium` solicitado; relatório consolidado na seção E1.

### Despacho pelo Hub MCP

Em 12/12/2026 o Codex expôs nove ferramentas do Hub e chamou `query_tasks` diretamente pelo cliente. A fila isolada `memory/raw/active/batch-107-hub-queue` coincidiu com a indicada no `.mcp.json` da matriz. A consulta inicial para o projeto, REQ, lote e tentativa retornou zero tarefas.

O Codex chamou `dispatch_task` uma vez em modo `supervised`. A consulta posterior confirmou uma tarefa `task-1797118554811-6b8a4023d498` para `conn2flow-ai-workspace` / `REQ-105` / `BATCH-107`, tentativa 1, estado `dispatched` e zero recibos. Esse era o estado inicial. A seção E4 e E5 registra as transições seguintes.

A tentativa 1 está encerrada. Não repetir despacho, aprovação, reserva, delegação ou conclusão.

## Pendências

- [x] Arquiteto Master consultou o recibo e emitiu o parecer abaixo.
- [x] Comprovar o Hub dentro do Claude Code: feito em 13/12/2026 por consulta nativa `query_tasks` em sessão nova com a matriz como pasta principal (seção "terceira tentativa").
- Decisões registradas no parecer abaixo sobre comandos `/start-sdd-slice` e `/continue-sdd-batch` nos kits; BOM nos agentes en do kit Claude; prefixo `nexus` colide com o marcador especializado; `sdd/scripts/hooks` no kit Copilot; registro do Gemini ainda aponta para a fila histórica; o Hub não verifica que o aprovador é humano.
- Nada foi commitado. Arquivos do lote: os seis scripts de instalação e sincronização reversa, os agentes e referências dos kits em `templates/` (renomeações no disco), `mcp-hub/` (fonte, `dist/`, testes, README), `.mcp.json`, `memory/implementation/batch-107.md`, `memory/validation/VALIDATION-CHECKLIST.md` e a fila em `memory/raw/active/batch-107-hub-queue/`. Fora do repositório: `~/.codex/config.toml`.
- Homologação: somente o humano.

## Parecer do Arquiteto Master — 2026-12-12

**Revisão parcial.** Manter `ready-for-review`. O piloto supervisionado comprovou o ciclo com intervenção manual. A integração nativa do Claude Code permanece aberta. Homologação reservada ao Engenheiro Chefe.

- E1/E1b aceitas no alcance dos testes relatados. O Executor registrou 28 instalações. Sincronização reversa em inglês e Copilot com Force seguem sem evidência. Os três perfis EN do Claude têm BOM confirmado.
- E3/E4 atendidas. Reexecutei `node --test "test/*.test.cjs"` em `mcp-hub/` contra o build existente, com 18 aprovações e zero falhas. A consulta nativa do Codex com `include_logs=true` encontrou uma tarefa `completed` e um recibo `success` de executor, `rec_1797118714302_d240526fba7c`. Conferi projeto `conn2flow-ai-workspace`, REQ-105, BATCH-107, tentativa 1, tarefa `task-1797118554811-6b8a4023d498` e a resposta contra `memory/SPEC.md`, linhas 7, 9 e 11. O histórico é consistente com o relato de aceite, reserva e conclusão.
- E2/E5 parciais. O Claude Code 2.1.346 da extensão, executado na raiz da matriz com `mcp get conn2flow-hub`, identificou a configuração do projeto e retornou `Pending approval`. Isso confirma uma pendência de aprovação do servidor, distinta do aceite da tarefa. A consulta pelo terminal não comprova disponibilidade no painel. A delegação única e Opus 5.5 estão documentados pelo executor. O esforço efetivo não foi observado. Registrar `medium` somente como solicitado.
- E6 atendida quanto ao registro e retorno. Complementar com a evidência nativa, sem duplicar a execução.

### Decisões de escopo

1. Adotar `/start-mdd-slice` e `/continue-mdd-batch` como comandos canônicos em manutenção separada. Preservar aliases legados durante a migração e testar ambos os idiomas.
2. Padronizar agentes EN em UTF-8 sem BOM e validar leitura do frontmatter nos dois instaladores antes da distribuição geral.
3. Corrigir a detecção de projeto especializado para exigir evidência independente do prefixo `nexus`. Até testar reinstalação genérica e proteção do Nexus real, suspender distribuição com esse prefixo. Não contornar a proteção com Force.
4. Manter os hooks legados do Copilot por compatibilidade. Migrar caminhos e referências em conjunto após testar instalação limpa e atualização sem duplicar memória.
5. Deixar o Gemini fora desta fila e proibir despacho de piloto por ele até configurar e confirmar isolamento. Não versionar caminhos pessoais ou a fila local no fechamento.
6. Manter a aprovação humana supervisionada. `approved_by` registra uma declaração. Antes de autonomia ou fila compartilhada, exigir autorização verificável vinculada à tarefa e tentativa e testar recusa de aprovação sem identidade autenticada.

### Próxima prova do cliente

Após revisão e aprovação do servidor pelo humano, abrir sessão nova no VS Code na matriz. Chamar apenas a ferramenta MCP nativa `query_tasks` para a tentativa 1 com logs. Registrar ferramenta, versão, fila, ID e resultado sem tokens. Se indisponível, registrar o estado do servidor e o erro sanitizado. Não substituir por terminal ou leitura do JSON. Uma consulta iniciada por prompt prova acesso nativo. Notificação espontânea exige teste separado com outro identificador e autorização própria.

## Prova nativa do cliente — tentativa de 2026-12-12 (Arquiteto de Execução, Claude Code)

**Resultado: ferramenta indisponível. Consulta não realizada.**

- Cliente: extensão `anthropic.claude-code` 2.1.346 no VS Code, sessão principal em Fable 5.2, pasta principal `conn2flow-ai-workspace`, branch `main`.
- Sessão: a **mesma** conversa do piloto, retomada por bloco colado pelo humano. Não é a sessão nova pedida no parecer.
- Verificação: duas buscas no catálogo de ferramentas da sessão, uma por palavras (`conn2flow-hub query_tasks`) e uma pelo nome exato `mcp__conn2flow-hub__query_tasks`. As duas devolveram "No matching deferred tools found". Nenhuma ferramenta do servidor `conn2flow-hub` está exposta; o servidor `chrome-devtools`, do mesmo `.mcp.json`, está.
- Erro sanitizado: não há erro de chamada, porque não existe ferramenta para chamar.
- Tarefa `task-1797118554811-6b8a4023d498`, tentativa 1, `include_logs=true`: **não consultada** por esta via.
- Conforme a instrução: nenhum terminal, subprocesso, leitura da fila ou simulação foi usado como substituto; nenhum despacho, aprovação, reserva, delegação ou conclusão foi repetido; nenhuma configuração foi alterada.

Diagnóstico: compatível com o `Pending approval` apurado pelo Master. O servidor está configurado no projeto, mas ainda não foi aprovado no cliente, então a sessão não o carrega. A sessão em curso não mostrou nenhum pedido de aprovação ao Arquiteto de Execução, e ele não tem como aprovar o servidor: é ação do humano na interface. Não verificado nesta tentativa: se a aprovação já foi dada depois do início desta sessão e só falta abrir sessão nova.

## Conexão confirmada no Claude Code — 13/12/2026

Otávio mostrou o painel MCP com `conn2flow-hub` conectado e nove ferramentas de projeto. O Master confirmou `Connected` com `mcp get conn2flow-hub` na raiz da matriz, usando o binário da extensão. A aprovação do servidor deixou de estar pendente.

Falta consultar a tentativa 1 pela ferramenta nativa `query_tasks` em uma conversa nova na extensão do VS Code e conferir o recibo já existente. Não repetir o despacho. A conexão do servidor e a consulta sob demanda não demonstram notificação automática. O lote continua em `ready-for-review`, sem homologação.

## Prova nativa do cliente — segunda tentativa, 13/12/2026 (Arquiteto de Execução, Claude Code)

**Resultado: ferramenta indisponível nesta sessão. Consulta não realizada. Recibo e correlação não confirmados por esta via.**

- Cliente: extensão Claude Code no VS Code, conversa nova, sessão principal em Fable 5.2 (`claude-fable-5-2`). Entrada manual, por bloco colado pelo humano.
- Pasta principal da sessão: `c:\Users\otavi\OneDrive\Documentos\GIT\conn2flow`. O `conn2flow-ai-workspace` entrou apenas como diretório adicional.
- Verificação: três buscas no catálogo de ferramentas da sessão (`conn2flow-hub query_tasks`, nome exato `mcp__conn2flow-hub__query_tasks` e `+hub tasks dispatch approve claim`). As três devolveram "No matching deferred tools found". Nenhuma das nove ferramentas do Hub está exposta.
- Causa isolada por leitura de configuração: o `.mcp.json` de `conn2flow` declara só `chrome-devtools`; o `conn2flow-hub` está declarado apenas no `.mcp.json` de `conn2flow-ai-workspace`. O Claude Code carrega os servidores de projeto da pasta principal, e diretórios adicionais não contribuem com o seu `.mcp.json`. O `chrome-devtools` visível nesta sessão é o de `conn2flow` (`--filesystemRoot` do Core), não o da matriz.
- Isso é compatível com o `Connected` apurado pelo Master: aquela verificação rodou com a matriz como raiz.
- Erro sanitizado: não há erro de chamada, porque não existe ferramenta para chamar.
- Tarefa `task-1797118554811-6b8a4023d498`, tentativa 1, `include_logs=true`: **não consultada**.
- Conforme a instrução: nenhum terminal, subprocesso ou leitura da fila foi usado como substituto; nenhum despacho, aprovação, reserva, delegação ou conclusão foi repetido; nenhuma configuração foi alterada. Únicos arquivos lidos além do lote e do `CURRENT.md`: os dois `.mcp.json`.

Condição para a próxima tentativa: abrir a conversa em uma janela do VS Code cuja pasta principal (primeira do workspace) seja `conn2flow-ai-workspace`, e conferir no painel MCP dessa janela que `conn2flow-hub` aparece conectado antes de colar o bloco. Alternativa, que é decisão do Master e do humano por alterar o escopo do registro: declarar o `conn2flow-hub` em escopo de usuário ou no `.mcp.json` de `conn2flow`.

### Decisão do Master em 13/12/2026

O diagnóstico da CLI na raiz do Core retornou servidor ausente. Na matriz retornou `Connected` em escopo de projeto. Para E5, o Master manteve o escopo da matriz, abriu a janela exclusiva `conn2flow-ai-workspace` e confirmou com `code --status` que a janela original `conn2flow (Workspace)` continuava aberta. A terceira tentativa reutilizou a tarefa concluída sem gravar no Hub.

Para eventual uso no Core, preferir o [escopo local do Claude Code](https://code.claude.com/docs/en/mcp#local-scope) vinculado à raiz de `conn2flow` em `~/.claude.json`, mediante autorização do humano. Nenhuma alteração de configuração foi feita.

## Prova nativa do cliente — terceira tentativa, 13/12/2026 (Arquiteto de Execução, Claude Code)

**Resultado: consulta nativa realizada. Recibo confirmado e identificadores correlacionados.**

- Cliente: extensão Claude Code no VS Code, conversa nova, sessão principal em Fable 5.2 (`claude-fable-5-2`). Pasta principal da sessão: `c:\Users\otavi\OneDrive\Documentos\GIT\conn2flow-ai-workspace`, branch `main`. Versão da extensão não observada de dentro da sessão.
- Entrada: manual, por bloco colado pelo humano. É consulta sob demanda; não demonstra notificação espontânea.
- Ferramenta: `mcp__conn2flow-hub__query_tasks`, servidor MCP `conn2flow-hub` em escopo de projeto. A sessão expõe as nove ferramentas do Hub (`approve_task`, `c2f_run_command`, `claim_task`, `dispatch_task`, `list_skill_feedback`, `log_session_event`, `query_tasks`, `report_completion`, `submit_skill_feedback`). Só `query_tasks` foi chamada, uma única vez.
- Parâmetros: `task_id: task-1797118554811-6b8a4023d498`, `attempt: 1`, `include_logs: true`.
- Fila devolvida (`queueDir`): `memory/raw/active/batch-107-hub-queue` na raiz da matriz, a mesma do `.mcp.json`.
- Retorno: uma tarefa e um recibo.

| Campo | Tarefa (`c2f-hub-task/1`) | Recibo (`c2f-hub-receipt/1`) |
| --- | --- | --- |
| ID da tarefa | `task-1797118554811-6b8a4023d498` | `task-1797118554811-6b8a4023d498` |
| Chave | `conn2flow-ai-workspace__REQ-105__BATCH-107__a1` | igual |
| Projeto | `conn2flow-ai-workspace` | `conn2flow-ai-workspace` |
| REQ / lote / tentativa | `REQ-105` / `BATCH-107` / 1 | `REQ-105` / `BATCH-107` / 1 |
| Estado | `completed` às 23:38:34.302Z de 12/12 | `success`, papel `executor`, mesmo instante |
| Recibo | `receiptIds`: `rec_1797118714302_d240526fba7c` | `receiptId`: `rec_1797118714302_d240526fba7c` |

- Histórico: `dispatched` 23:35:54.810Z → `approved` por `otavio` 23:37:57.034Z → `claimed` por `claude-code-mdd-implementer` 23:37:57.089Z → `receipt` → `completed` 23:38:34.302Z. `previousTaskId` nulo, modo `supervised`. Coincide com a tabela da seção E4 e E5.
- Token de reserva devolvido como `<redacted>`; nenhum token registrado aqui.
- Logs do recibo (`logSize` 1475): tarefa somente de leitura; citações das linhas 9 e 11 de `memory/SPEC.md`, seção "## Base metodológica do Conn2Flow" (título na linha 7); Opus 5.5 observado pelo implementador; esforço `medium` solicitado, não observável; limitações declaradas (recebimento automático não comprovado; o Hub não verifica que o aprovador é humano). Conteúdo igual ao registrado na seção E4 e E5. As citações não foram reconferidas contra o arquivo nesta sessão.
- Conforme a instrução: nenhum terminal, subprocesso ou leitura direta da fila; nenhum despacho, aprovação, reserva, delegação ou conclusão repetido; nenhuma configuração alterada. Arquivos lidos: `CURRENT.md` e este lote. Único arquivo editado: este lote.

Efeito nos critérios: a disponibilidade real do Hub no Claude Code fica comprovada para consulta sob demanda, com a matriz como pasta principal.

## Parecer final do Arquiteto Master — 13/12/2026

**Recomendo a homologação humana do piloto supervisionado com ressalva.** Este parecer substitui a avaliação parcial de 12/12. O lote permanece em `ready-for-review` até decisão do Engenheiro Chefe.

O Master consultou novamente `query_tasks` no Codex com logs. A mesma fila isolada devolveu uma tarefa `completed` e um recibo de executor `success`, `rec_1797118714302_d240526fba7c`. Projeto, REQ, lote, tentativa, chave e ID da tarefa coincidem com a terceira prova. As citações conferem com a seção e as linhas 7, 9 e 11 de `memory/SPEC.md`. A instalação local é Claude Code 2.1.346. A sessão da prova não informou sua versão diretamente.

O acionamento inicial foi manual. Aprovação, reserva e conclusão usaram o processo do Hub no terminal. A consulta nativa posterior comprova leitura pelos dois clientes. A execução do implementador ocorreu uma vez. O esforço efetivo continua indeterminado, conforme previsto pela cláusula de registro de indisponibilidade da REQ-105.

**Decisão para o ARCH-016.** Testar notificação espontânea em lote separado, com autorização própria, outra chave e outra tarefa. Manter a sessão ociosa e verificar se ela recebe o novo identificador sem mensagem humana ou consulta iniciada por prompt. Distinguir aviso visual do VS Code de evento entregue à sessão. O recebimento não autoriza a execução. Preservar a tentativa 1 concluída.

## Homologação humana — 13/12/2026

Otávio, Engenheiro Chefe, homologou expressamente o piloto supervisionado no chat. Esforço efetivo não observável. Notificação espontânea transferida à REQ-106 / BATCH-108.
