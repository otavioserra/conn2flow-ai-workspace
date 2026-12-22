---
id: "BATCH-111"
title: "Motor de leitura dos estados do Kanban MDD"
status: "ready-for-review"
date: "2026-12-13"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Implementar no cliente MDD uma consulta local determinística dos seis estados do Kanban, com saída JSON e casos de regressão."
summary_medium: "Implementar no cliente MDD uma consulta local determinística dos seis estados do Kanban, com saída JSON e casos de regressão.\nExecução supervisionada com evidências por lote e homologação de Otávio."
req: "REQ-109"
topology: "dupla"
autonomy: "supervisionado"
branch: "main"
category: "B"
---

# BATCH-111 — Motor de leitura dos estados do Kanban MDD

[REQ-109 e Live Todo](../../human-requests/kanban/req-109.md) · Frente C autorizada para início pelo bloco manual de Otávio. Independente das outras duas.

## Evidências do Executor

- [x] Registrar início, contexto e arquivos alterados.
- [x] Registrar evidências de cada critério da requisição e eventuais bloqueios.
- [x] Entregar relatório ao Master pelo operador.

### Rodada 1 — 13/12/2026 (Executor Opus 5.5, categoria B, sem deploy)

**Início.** Manual, pelo bloco colado de Otávio, com autorização explícita da Frente C. Branch `main` conferida. O estado inicial já tinha alterações alheias em `tools/mdd-client/` (`mcp_server.py`, `sync.py` e seis testes), que foram preservadas sem edição. Sem worktree, commit, push, deploy, Hub, despacho ou aviso.

**Arquivos (todos em `tools/mdd-client/`).**

| Arquivo | Mudança |
| --- | --- |
| `src/mdd_client/board.py` | Novo. Projeção pura `build_board` sobre o leitor oficial `core/indexer.py` (`_walk`, `parse`, `metadata`) |
| `src/mdd_client/cli.py` | +24 linhas, só adição: comando `mdd board --path RAIZ [--path …] [--json] [--include-archive]` |
| `contracts/board-v1/schema.json` | JSON Schema `mdd-board/v1` (draft 2020-12) |
| `contracts/board-v1/example.json` | Saída real das fixtures alpha+beta com data fixa |
| `contracts/board-v1/README.md` | Contrato: colunas, aliases, precedência, vínculos, privacidade, alertas, instruções para Home e Site, limitações |
| `tests/test_board.py` | 45 casos |
| `tests/fixtures/board/` | Projetos `alpha`, `beta` e `twin/alpha` com estados históricos fixos; `.gitattributes` `eol=lf` mantém os hashes estáveis com `autocrlf=true` |

**Critérios da REQ-109.**

1. **Consulta e leitor oficial.** Comando `mdd board` livre e adotado. Sem nova dependência: `jsonschema` já vem do `mcp` e só é usado nos testes. Sem trava, escrita, banco, índice ou fila. A revisão Git é lida de `.git/HEAD`/`packed-refs` sem executar `git`.
2. **Seis estados por tipo.** `raw_status` preservado (sanitizado e limitado a 120 caracteres). Aliases, regras por tipo e precedência estão documentados no README do contrato. `DONE` de lote exige evidência humana: seção de decisão humana, “homologado por”/“X homologou” com sujeito humano, item `[x]`, revisão `homologated` ou linha positiva do CURRENT. ACK, recibo `success` e “homologada pelo Arquiteto” não homologam. Status desconhecido fica em `column: null` com `unknown_status`, sem promoção.
3. **Contrato v1.** Projeto (com revisão), demanda, lote, revisões de origem, coluna, estado original, motivo e alertas. Um card por projeto e lote, com tentativas em `attempts` e linha do tempo (`rounds`, `hub_attempts`, `tasks`, `receipts`, ACK). Links externos registrados como `{url, host}` ou `{repo, ref}` sem seguir. Saída sem caminhos absolutos, com redação de token e caminho privado, sem corpo de documento.
4. **Fixtures.** BATCH-109 devolvido para correção após recibo `success` → `IN_PROGRESS` + `receipt_success_not_homologation`. BATCH-110 aguardando decisão → `REVIEW_HOMOLOGATION`. BATCH-108 homologado com seção humana e revisão → `DONE`. Cobertos também: grafias equivalentes (15 parametrizadas), três projetos com o mesmo `BATCH-109` e dois com o mesmo nome, órfãos (requisição, lote e revisão), tentativa reaberta com cópia arquivada, divergência entre resumo e status, CRLF+BOM equivalentes e determinismo. Nada depende de datas atuais nem da fila.
5. **Validação.** Ver comandos abaixo.

**Comandos e resultados** (venv `.venv-mdd`, Python 3.12.4).

| Comando | Resultado |
| --- | --- |
| `python -m pytest tests/test_board.py -q` | 45 passed |
| `python -m pytest -q --cov=mdd_client` | 263 passed em 114 s; cobertura total 95% (`board.py` 91%) |
| `python -m ruff check .` | All checks passed (3 `UP017` nos arquivos novos corrigidos com `--fix` restrito a eles) |
| `mdd board --path conn2flow-ai-workspace --path conn2flow-site --path conn2flow-home --json` | exit 0, cerca de 2,7 s; 929 documentos lidos; 0 caminho absoluto na saída |
| Snapshot SHA-256 + mtime de `memory/` dos três projetos antes e depois | 3.939 arquivos; nenhum `.md` alterado, criado ou removido; sem `.mdd.lock`. Única diferença: um PNG em `conn2flow-site/memory/raw/active/req235/browser/`, gravado em paralelo pelo teste de navegador de outro agente (o board só lê `.md`) |

**Leitura real do Workspace (exemplo, não fixado).** BATCH-109 `DONE` (seção “Decisão humana” + CURRENT). BATCH-110 `REVIEW_HOMOLOGATION` com recibo `success` sinalizado. BATCH-111 e 112 `APPROVED`. Achado para o Master: BATCH-105 e BATCH-106 têm `HOMOLOGATED` no frontmatter, mas nenhuma evidência humana no lote, na revisão ou no CURRENT. Por isso aparecem em `REVIEW_HOMOLOGATION` com `homologation_evidence_missing` e `status_conflict`. BATCH-101 a 104 dependem só do registro do CURRENT.

**Limitações.** `validation/`, `decisions/`, `inbox/` e `handoffs/` não são lidos. A evidência é textual (PT-BR/EN), e grafias humanas não previstas caem, de forma conservadora, em `homologation_evidence_missing`. A redação é heurística. No Site, 92 cards ficam pendentes por status livre ou ausente, e 168 vínculos são inferidos. Isso é sinal real dos dados, não erro da consulta. Os índices (`index.md`) das pastas `kanban/` não foram regenerados, pois cabem ao Master.

**Contrato para o próximo lote.** `tools/mdd-client/contracts/board-v1/README.md` + `schema.json` + `example.json`; API Python `mdd_client.board.build_board`.

**Resumo copiável.**

```text
REQ-109 / BATCH-111 — ready-for-review (Executor Opus 5.5, 13/12/2026, categoria B, sem commit/push/deploy)
Entrega: mdd board --path RAIZ --json (tools/mdd-client/src/mdd_client/board.py + cli.py +24 linhas), contrato mdd-board/v1 em tools/mdd-client/contracts/board-v1/ (schema, exemplo, README com aliases, precedência e instruções Home/Site).
Validação: test_board 45/45; suíte 263 passed, cobertura 95%; ruff limpo; leitura real de Workspace+Site+Home exit 0 com 3.939 arquivos de memory/ preservados (único delta: PNG de outro agente).
Achado: BATCH-105/106 HOMOLOGATED sem evidência humana documentada → REVIEW_HOMOLOGATION.
Pendente: parecer do Master, regeneração de índices pelo Master e homologação de Otávio.
```

### Rodada 2 — 13/12/2026 (Executor Opus 5.5, categoria B, sem deploy)

**Início.** Conversa nova, aberta pelo bloco manual de Otávio, que autorizou o adendo do Master. Branch `main` conferida. As alterações alheias em `tools/mdd-client/` (`mcp_server.py`, `sync.py` e seis testes) seguem intactas. O `cli.py` não foi tocado nesta rodada. Sem worktree, commit, push, deploy, Hub, despacho, aviso ou edição de índices, CURRENT, checklist central e memória 04.

**Checklist individual.**

- [x] IDs compostos do Home no filtro, nos vínculos, na serialização e no contrato, com ARCH-HOME-022, FEAT-HOME-023, link relativo e duas raízes sem colisão.
- [x] Evidência afirmativa, humana e ligada ao lote, com as regressões do adendo e os positivos.
- [x] Testes, lint e nova medição em leitura de Workspace, Site e Home.
- [x] Evidências registradas, Live Todo da REQ-109 marcada e relatório devolvido.

**Arquivos (todos em `tools/mdd-client/`).**

| Arquivo | Mudança |
| --- | --- |
| `src/mdd_client/board.py` | IDs compostos (`_ARTIFACT_ID`, `_REQ_ID`, `_BATCH_ID`, `_BACKLOG_ID`, `_DOC_ID`, `_natural`) e `artifact_id()` por tipo. Novo motor `evidence_scan()` (afirmativa, sujeito humano e ligação ao item) e `registry_scan()` (grupo por lote, linha `Status`, rótulo e ambiguidade). A revisão só conta com decisão no corpo. `homologation_evidence` e `registry_homologations` mantêm a assinatura antiga (parâmetros novos são opcionais). |
| `contracts/board-v1/schema.json` | `$defs/artifact_id` (simples ou composto) em `card.id` e 4 códigos de alerta novos. Mudança aditiva, ainda `mdd-board/v1`. |
| `contracts/board-v1/README.md` | IDs aceitos, regras de evidência (afirmativa, humana, ligada), estruturas do CURRENT, alertas novos, nota de compatibilidade e limitações. |
| `contracts/board-v1/example.json` | Regenerado. Única diferença: `agent_homologation_rejected` no BATCH-105. |
| `tests/test_board.py` | De 45 para 80 casos. |
| `tests/fixtures/board/home/`, `twin/home/`, `gamma/` | Projeto Home com IDs compostos, segunda raiz de mesmo nome e 16 lotes de regressão e positivos de homologação. |

**Item 1 — IDs compostos.** `ARCH-HOME-022` (por link relativo) e `FEAT-HOME-023` (pelo campo `backlog`) ficam ligados à REQ-031 do card BATCH-031. `FEAT-HOME-024`, sem `id` no frontmatter, vira card `home:FEAT-HOME-024` pelo H1. Na segunda raiz `twin/home`, o mesmo `ARCH-HOME-022` gera um card distinto (`home#<hash>:ARCH-HOME-022`). O link para a outra raiz é registrado como `{repo, ref: "ARCH-HOME-022"}` e não é seguido. O ID composto só vale sob o prefixo do tipo, para evitar falso lote: `ITERATION-CONTEXT-001` em `implementation/` do Site virava card na primeira versão desta rodada e foi barrado. Campos do v1 preservados. **Para o Master:** o schema ganhou `artifact_id` e 4 códigos no enum de alertas. Um consumidor (Hub, Home ou Site) que valide contra uma cópia antiga do schema precisa atualizá-la. O Hub não foi editado.

**Item 2 — evidência.** Regressões com status `HOMOLOGATED` que agora ficam em `REVIEW_HOMOLOGATION`:

| Fixture | Texto | Resultado |
| --- | --- | --- |
| BATCH-201 | “Não homologado por Otávio.” | `homologation_negated_in_text` |
| BATCH-202 | “Otávio não homologou o lote.” | `homologation_negated_in_text` |
| BATCH-203 | Seção de homologação com “Aguarda homologação por Otávio.” | `homologation_negated_in_text` |
| BATCH-204 | Decisão humana com “Otávio autorizou implementar o lote.” | sem evidência |
| BATCH-205 | `- [x] Solicitar homologação…` e `- [x] Enviar para homologação…` | `homologation_negated_in_text` (2) |
| BATCH-206 | REV-206 com status `HOMOLOGATED` e sem decisão | `review_status_without_decision` |
| BATCH-207 | “Homologado pelo Arquiteto Master. O Executor homologou…” | `agent_homologation_rejected` (2) |
| BATCH-209 | Citado no CURRENT ao lado do 208, homologação só do 208 | não reconhecido |
| BATCH-210/211 | “BATCH-210 e BATCH-211: um deles homologado por Otávio.” | `ambiguous_homologation_attribution` no card e no projeto |
| BATCH-214 | “Otávio homologou o BATCH-213.” | não vale para o 214 |

Positivos em `DONE`: BATCH-208 (único lote da frase no CURRENT), BATCH-212 (decisão humana no corpo da REV-212), BATCH-213 (texto real do BATCH-110: “Otávio homologou o acionamento… e seguirá avaliando pelo uso”), BATCH-215 (grupo do CURRENT que cita também `BATCH-003`, como o registro real do BATCH-103) e BATCH-216 (`- [x] Homologação por Otávio em 13/12/2026`).

**Comandos e resultados** (venv `.venv-mdd`, Python 3.12.4).

| Comando | Resultado |
| --- | --- |
| `python -m pytest tests/test_board.py -q` | 80 passed |
| `python -m pytest -q --cov=mdd_client` | 298 passed em 114 s; cobertura total 95% (`board.py` 93%) |
| `python -m ruff check .` | All checks passed |
| `PYTHONIOENCODING=utf-8 mdd board --path conn2flow-ai-workspace --path conn2flow-site --path conn2flow-home --json` | exit 0 em cerca de 3,0 s; 0 caminho absoluto na saída |
| Snapshot SHA-256 + mtime de `memory/` dos três projetos antes e depois (três leituras) | 4.020 a 4.023 arquivos; nenhum `.md` alterado pela consulta; sem `.mdd.lock`. Deltas observados, todos de agentes em paralelo: `conn2flow-site/memory/raw/active/req235/*.log` (2 vezes) e `conn2flow-ai-workspace/memory/human-requests/devtools/req-111.md` (Frente D) |

**Medição real comparada com a Rodada 1** (leitura de 13/12/2026, não fixada).

| Projeto | Rodada 1 | Rodada 2 |
| --- | --- | --- |
| Home | 55 documentos, 28 ignorados, 0 card com ID composto, 2 `DONE` | 84 documentos, 1 ignorado, 16 IDs compostos ligados às requisições e `ARCH-HOME-028` como card próprio, 2 `DONE` (BATCH-015 pelo corpo e BATCH-016 pelo grupo do CURRENT) |
| Site | 81 pendentes, 12 `DONE`, 159 vínculos inferidos | 81 pendentes (70 sem status e 11 com status livre), 16 `DONE`, 159 vínculos inferidos |
| Workspace | 8 `DONE` | 7 `DONE` |

- **Site.** BATCH-199 a 202 passam a `DONE`. O CURRENT registra “`homologated` (…; homologada pelo Engenheiro Chefe…; [BATCH-X])”, mesma forma dos BATCH-196 e 203, que já estavam em `DONE`. BATCH-177, 178, 187, 188 e 191 a 196 continuam em `DONE` pela linha `Status`. O item `- [x] … human homologation remains separate` do BATCH-193 deixou de contar como evidência (falso positivo da rodada 1), e o lote segue em `DONE` pelo CURRENT. O Site não foi editado.
- **Workspace.** BATCH-101 a 104 seguem em `DONE` pelo CURRENT. BATCH-108 e BATCH-110 seguem em `DONE` (seção humana + CURRENT). BATCH-105 e 106 seguem em `REVIEW_HOMOLOGATION`, sem assinatura inferida. **BATCH-109 sai de `DONE`**: a seção “Decisão humana” diz “Otávio autorizou avançar” e “O Master registrou ‘Vamos avançar’ como homologação”, e o CURRENT diz “por Otávio ao autorizar avançar”. Pelo adendo, isso é autorização e registro do agente. Se Otávio confirmar que foi homologação, basta uma linha afirmativa, como “Otávio homologou o BATCH-109 em 13/12/2026”, no lote ou no CURRENT. Não foi editado aqui.
- **Fila.** Nenhuma consulta ou alteração da fila do Hub.

**Limitações.** As listas de agentes e de marcadores de negação são fechadas. Exemplos: um nome humano que comece como agente (“Cursor…”) é rejeitado, e um agente com nome próprio fora da lista é aceito. A linha `Status: homologated` do CURRENT é atribuída ao primeiro lote citado. A detecção continua textual (PT-BR/EN) e conservadora. No Windows, o redirecionamento de `--json` exige `PYTHONIOENCODING=utf-8` (comportamento de todo o CLI, fora do escopo). Os índices `index.md` não foram regenerados, pois cabem ao Master.

**Relatório REQ-081.**

1. *Contexto*: conn2flow-ai-workspace, REQ-109 / BATCH-111, rodada 2, categoria B (cliente Python, contrato e testes).
2. *Atritos*: (a) o `mdd board --json > arquivo` falhou com `UnicodeEncodeError` (cp1252) na medição. Causa: `typer.echo` usa a codificação do console no redirecionamento. (b) Na primeira medição, o Site caiu de 12 para 1 `DONE`. Causa verificada: o CURRENT do Site usa `homologated` minúsculo em linhas `Status`, com o lote no parêntese, e o Home agrupa dois lotes numa linha. Os dois casos foram resolvidos com regras estruturais testadas. (c) O filtro composto aberto demais promoveu `ITERATION-CONTEXT-001` a lote. Causa: falta de prefixo por tipo. Corrigido.
3. *Lacunas nas skills*: `c2f-persona-executor` manda gravar REP e FB na matriz, mas a REQ desta onda restringe a escrita à requisição e ao lote. Prevaleceu a REQ, e o relatório ficou aqui. Nenhuma skill descreve o vocabulário de homologação aceito pelos leitores automáticos.
4. *Solução validada*: os testes de projeção (`gamma`, `home`, `twin/home`) e a medição real comparada fecham os três atritos.
5. *Sugestões*: registrar nas skills de persona (Architect e Executor) a forma canônica “`<Humano> homologou o BATCH-X em <data>`” e a linha `Status: homologated (…; [BATCH-X] …)` como as escritas que o quadro reconhece. Avaliar `PYTHONIOENCODING`/`sys.stdout.reconfigure(encoding="utf-8")` no `mdd` para saída redirecionada. Sem FB enviado nesta rodada, pela restrição de escrita.

**Contrato para o próximo lote.** `tools/mdd-client/contracts/board-v1/README.md` + `schema.json` (aditivo) + `example.json`; API Python `mdd_client.board.build_board`, `evidence_scan`, `registry_scan` e `artifact_id`.

**Resumo copiável.**

```text
REQ-109 / BATCH-111 rodada 2 — ready-for-review (Executor Opus 5.5, 13/12/2026, categoria B, sem commit/push/deploy/Hub)
IDs compostos: ARCH-HOME-022/FEAT-HOME-023 aceitos por tipo (BL/ARCH/FEAT/IDEA, REQ, BATCH, REV), ligados por campo, link relativo e texto; duas raízes sem colisão; schema v1 aditivo (artifact_id + 4 alertas), Hub não editado.
Evidência: só afirmação humana, sem negação/pendência/pedido, ligada ao lote; revisão exige decisão no corpo; agente rejeitado; CURRENT com dois lotes reconhece só a atribuição inequívoca (grupo por lote, linha Status, rótulo).
Validação: test_board 80/80; suíte 298 passed, cobertura 95%; ruff limpo; leitura real Workspace+Site+Home exit 0 com memory/ preservada (deltas só de agentes paralelos).
Medição: Home 28→1 ignorados, 16 IDs compostos ligados; Site 81 pendentes, 12→16 DONE (199–202 com "homologada pelo Engenheiro Chefe"); Workspace 101–104, 108 e 110 em DONE; 105/106 sem assinatura inferida.
Decisão pedida: BATCH-109 saiu de DONE (só "autorizou avançar" + registro do Master); confirmar com linha afirmativa de Otávio ou manter em revisão. Consumidores do schema devem atualizar o enum de alertas.
```

### Rodada 3 — 13/12/2026 (Executor Opus 5.5, categoria B, sem deploy)

**Início.** Conversa nova, aberta pelo bloco manual de Otávio, que autorizou C e depois G na mesma conversa. Branch `main` conferida. A infraestrutura está `ok`. As alterações alheias em `tools/mdd-client/` (`cli.py`, `mcp_server.py`, `sync.py` e seis testes) seguem intactas. O `cli.py` não foi tocado (hash igual). Sem worktree, commit, push, deploy, despacho ou edição de CURRENT, índices, checklist central e memória 04. A seção “Autorização de escopo” da REQ-109, gravada durante a rodada, foi preservada.

**Checklist individual.**

- [x] `registry_scan`: vínculo pela oração, sem posição. Alvo indeterminado gera `ambiguous_homologation_attribution` e não promove nenhum lote.
- [x] CURRENT exige afirmação humana. Status sozinho, rótulo sem autor, agente, negação e pedido não contam, no registro e nos cards terminais.
- [x] Suíte, lint, medição comparativa em leitura, contrato atualizado e impacto aos consumidores.
- [x] Prova conjunta da REQ-110 (ver [BATCH-112](batch-112.md)).

**Arquivos (todos em `tools/mdd-client/`).**

| Arquivo | Mudança |
| --- | --- |
| `src/mdd_client/board.py` | `registry_scan` reescrito: só afirmações humanas (`_statements`) e o rótulo `Última homologação: … por <humano>`. Cada afirmação é ligada por `_hit_batches`, primeiro à oração, depois ao dono do grupo e por fim ao único lote da unidade. O token isolado (`_REGISTRY_TOKEN`) foi removido. `_plain` lê links Markdown pelo texto (as crases ficam). O verbo inglês `homologated` em `_SUBJECT` só vale em minúsculas. `evidence_scan` usa o mesmo vínculo por oração no corpo dos lotes. Assinaturas públicas mantidas |
| `tests/test_board.py` | De 80 para 100 casos. Três expectativas históricas foram revistas com justificativa no próprio teste: BATCH-101 (alpha), BATCH-215 (gamma) e as formas reais do Site e da Home no teste de registro |
| `tests/fixtures/board/gamma/` | CURRENT com a seção da rodada 3, mais 14 lotes: 217–219, 901–909, 920 e 921 |
| `contracts/board-v1/example.json` | Regenerado. Única diferença: `alpha:BATCH-101` passa de `DONE` a `REVIEW_HOMOLOGATION` (`homologation_evidence_missing`, `status_conflict` com a REQ-099), e `totals` muda de 4/3 para 5/2 |
| `contracts/board-v1/README.md` | Regras do vínculo por oração, do verbo em minúsculas e do CURRENT, nota de compatibilidade da rodada 3 e limitação revista |
| `contracts/board-v1/schema.json` | Sem mudança |

**Regressões e positivos** (fixture `gamma` e testes parametrizados de `registry_scan`).

| Caso | Resultado |
| --- | --- |
| `Status: homologated (referência BATCH-901, Otávio homologou o BATCH-902)`, com e sem links Markdown | 902 `DONE`; 901 em `REVIEW_HOMOLOGATION`, sem alerta de ambiguidade |
| `Status: homologated (BATCH-903 e BATCH-904; homologado por Otávio)` | Os dois com `ambiguous_homologation_attribution`; nenhum promovido |
| Status sozinho em linha `Status`, grupo `HOMOLOGATED` ou token solto (BATCH-905); rótulo sem autor | Sem promoção |
| Última homologação pelo Executor (906) ou pelo Arquiteto Master | Sem promoção |
| Linha negada (908), pedido (909) ou pendência | Sem promoção |
| Registros reais do Workspace com aposto antes de `` `HOMOLOGATED` `` (“piloto Mercado Pago, … Ativos, `HOMOLOGATED`”, “Mutação Atômica, … Human Reviews, `HOMOLOGATED`”) | Sem promoção (regressão do atrito d) |
| Corpo do lote com a linha do adendo (920 e 921) | 921 `DONE`; 920 não |
| Positivos: rótulo `por Otávio` (907), grupo com autor que cita outro lote (217), dois grupos independentes na mesma linha (218 e 219), linha `Status` do Site com um lote e “homologada pelo Engenheiro Chefe”, “Otávio homologou o BATCH-110” | Mantidos em `DONE` |

**Expectativas históricas revistas** (nenhuma evidência foi criada para preservar contagens):

- `alpha:BATCH-101` e `gamma:BATCH-215`: o CURRENT só tem `` (`BATCH-X`, …, `HOMOLOGATED` em …) ``, sem autor humano. Saem de `DONE`.
- O teste de formas reais: BATCH-016 (“homologado”) e BATCH-178 (`` `homologated` em … ``) só têm o token. O registro do BATCH-196 tem autor humano, mas cita o Core `BATCH-359` fora da oração e fica ambíguo.

**Comandos e resultados** (venv `.venv-mdd`, Python 3.12.4).

| Comando | Resultado |
| --- | --- |
| `python -m pytest tests/test_board.py -q` | 100 passed |
| `python -m pytest -q --cov=mdd_client` | 318 passed em 143 s; cobertura total 95% (`board.py` 93%) |
| `python -m ruff check .` | All checks passed |
| Medição comparativa em leitura (scratchpad, `build_board` da rodada 2 contra o da rodada 3, mesmas raízes) | Exit 0 em cerca de 7 s; nenhum caminho absoluto na saída |
| Snapshot SHA-256 + mtime de `memory/` de Workspace, Site e Home antes e depois (duas medições) | 4.039 e 4.047 arquivos, sem `.mdd.lock`. Primeira medição sem diferença. Na segunda, o único delta foi `conn2flow-site/memory/raw/active/req238/deploy/deploy-dev-lumix.log`, gravado em paralelo pelo deploy de outro agente (o quadro só lê `.md`) |

A versão da rodada 2 usada na comparação foi reconstruída de forma reversa a partir do arquivo atual. O resultado tem SHA-256 `79aed914…` e 41.863 bytes, idênticos ao “antes” registrado. Portanto a comparação usa o código real da rodada anterior.

**Medição real, rodada 2 × rodada 3** (leitura de 13/12/2026, não fixada).

| Projeto | Rodada 2 | Rodada 3 | Lotes que saem de `DONE` e motivo |
| --- | --- | --- | --- |
| Workspace (274 documentos) | 7 `DONE` | 3 `DONE` | BATCH-101 a 104: o grupo do CURRENT só tem `` `HOMOLOGATED` em 2026-12-01 ``. BATCH-108 segue `DONE` pelo corpo e perde só a evidência `registry`, porque a linha do CURRENT diz apenas “[BATCH-108] homologado.”, sem autor. Só o BATCH-110 (“homologado por Otávio”) fica no registro |
| Site (608 documentos) | 16 `DONE`, 81 pendentes | 6 `DONE`, 81 pendentes | BATCH-177 (“validada visualmente pelo Engenheiro Chefe Humano” é validação, não homologação), 178, 187, 188 e 191 a 195 (só `Status: homologated`). BATCH-196 sai por `ambiguous_homologation_attribution` (par Core `BATCH-359` fora da oração). BATCH-199 a 203 seguem `DONE` |
| Home (84 documentos) | 2 `DONE` | 1 `DONE` | BATCH-016: o grupo só tem “homologado” |

BATCH-105, 106 e 109 do Workspace continuam fora de `DONE`, sem assinatura inferida. O Site e a Home não foram editados.

**Impacto aos consumidores.** O formato não muda e o `schema.json` continua igual, ainda `mdd-board/v1`. Mudam os resultados: lotes com registro apenas de status passam de `DONE` para `REVIEW_HOMOLOGATION`. O Hub não guarda estado entre leituras, e o cursor de uma paginação feita durante a troca de versão recebe `stale_cursor`, como previsto. Painéis do Home e do Site que guardem contagens verão a queda na primeira leitura. Para restaurar um lote, basta uma linha afirmativa, como “Otávio homologou o BATCH-X em <data>”, no lote ou no CURRENT.

**Limitações.** A oração é delimitada por pontuação. Uma afirmação que não cite lote, numa linha com dois lotes, fica ambígua mesmo que um deles seja de outro repositório. O rótulo “Última homologação” só conta com “por/pelo <humano>” explícito. As listas de agentes e de negações continuam fechadas. Os índices `index.md` não foram regenerados, pois cabem ao Master.

**Relatório REQ-081.**

1. *Contexto*: conn2flow-ai-workspace, REQ-109 / BATCH-111, rodada 3, categoria B, mais a prova conjunta da REQ-110.
2. *Atritos*: (a) o `board.py` não é rastreado pelo Git, então a versão da rodada 2 não podia ser recuperada para a comparação. Resolvido por reconstrução reversa conferida pelo hash do “antes”. (b) O `board.py` usa CRLF, e o script de reconstrução falhou na primeira tentativa até normalizar os finais de linha. (c) A REQ-109 recebeu a seção “Autorização de escopo” durante a rodada. Meu retorno foi posicionado depois dela, sem alterar o texto. (d) A primeira versão de `_plain` também removia as crases. Com isso, “piloto Mercado Pago, … Ativos, `HOMOLOGATED`” passou a casar como “<Nome>, aposto, homologated” e promovia BATCH-090 e BATCH-074 no CURRENT real. Detectei o problema pela leitura do registro real, antes do fechamento. Corrigi mantendo as crases e aceitando o verbo inglês só em minúsculas, e acrescentei três casos de regressão. O exemplo e a medição por lote ficaram iguais.
3. *Lacunas nas skills*: as mesmas da rodada 2. Nenhuma skill define a escrita canônica de homologação que os leitores automáticos reconhecem.
4. *Solução validada*: testes parametrizados de registro, fixtures terminais e medição comparativa com `memory/` preservada.
5. *Sugestões*: definir nas personas Architect e Executor a forma “`<Humano> homologou o BATCH-X em <data>`” para o CURRENT e para os lotes. Sem FB enviado, pela restrição de escrita desta REQ.

**Resumo copiável.**

```text
REQ-109 / BATCH-111 rodada 3 — ready-for-review (Executor Opus 5.5, 13/12/2026, categoria B, sem commit/push/deploy/despacho)
Correção: registry_scan liga cada afirmação humana ao lote da própria oração (senão dono do grupo ou lote único); "referência BATCH-901, Otávio homologou o BATCH-902" → só 902; alvo indeterminado → ambiguous_homologation_attribution sem promoção. Status sozinho, rótulo sem autor, agente, negação e pedido não contam. evidence_scan usa o mesmo vínculo no corpo.
Contrato: schema v1 inalterado; example.json muda só alpha:BATCH-101 (DONE → REVIEW_HOMOLOGATION); README com regras, compatibilidade e impacto.
Validação: test_board 100/100; suíte 318 passed, 95%; ruff limpo; medição em leitura com memory/ preservada (único delta: .log de deploy de outro agente).
Medição: Workspace 7→3 DONE (101–104 só status); Site 16→6 (177, 178, 187, 188, 191–195 só status; 196 ambíguo com Core BATCH-359; 199–203 mantidos); Home 2→1 (BATCH-016).
Hashes finais: board.py 13b1d471…, cli.py a5f23ab3…, schema 53b2e63e…, example 5105ab5b… (completos no BATCH-112).
```

## Revisão

- [x] Parecer do Master.
- [ ] Homologação por Otávio.

## Parecer do Master — 13/12/2026 — RECOMMEND-REVISION

O executor registrou 45 testes do quadro e 263 do cliente, 95% de cobertura. O alerta external_link_not_followed está correto. Em board.py o filtro _ARTIFACT_ID descarta ARCH-HOME-022 e FEAT-HOME-023. A busca de evidências por texto aceita palavras positivas em contextos negativos e pode atribuir a todos os IDs da linha uma decisão sobre um único lote. review_homologated utiliza só o status da ficha. Corrigir antes de expor o resultado como confiável. Estas constatações são de leitura estática.

Revisão estática sem repetir testes. Preservar o histórico da primeira rodada. A segunda rodada segue o adendo na requisição. Aguardar novo parecer e homologação humana.

## Parecer do Master — rodada 2 · 13/12/2026

RECOMMEND-REVISION. Aceitos IDs compostos e isolamento por projeto. Executor reportou 80/80, suíte 298 e 95% de cobertura. Revisão estática identificou pendência na atribuição humana em CURRENT. Em board.py, registry_scan seleciona o primeiro ID de toda linha de status e aceita o token isolado mesmo sem sujeito. O rótulo de última homologação também inicializa o resultado positivo sem avaliar autoria. O conjunto registry é evidência suficiente para preservar DONE de lote terminal. A posição da referência não estabelece autoria. Exigir vínculo inequívoco conforme adendo. Manter histórico da REQ-107 sem converter autorização de avanço em assinatura.

## Parecer final do Master — 13/12/2026 · rodada 3

RECOMMEND-APPROVAL · ready-for-review. Conferência estática de registry_scan e _hit_batches. A declaração afirmativa humana e a atribuição ao lote prevalecem sobre a posição do primeiro ID. Ambiguidade e status sem autoria não promovem. Executor registrou 100/100 do quadro, 318 na suíte e cobertura de 95%. Schema v1 preservado. A revisão trata da projeção em leitura. Os 15 casos históricos que saíram de DONE ficam para conciliação documental, sem editar fontes ou inferir decisões retroativas. Aguarda homologação de Otávio.
