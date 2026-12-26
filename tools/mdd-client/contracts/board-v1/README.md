# Contrato `mdd-board/v1` — Leitura dos estados do Kanban MDD

Origem: [ARCH-020](../../../../memory/backlog/ARCH-020-mdd-visual-kanban-crm-memory-board-and-batch-dispatch.md) · REQ-109 / BATCH-111.

Este contrato define uma projeção **somente leitura** das memórias MDD em seis colunas de Kanban. O mesmo contrato e a mesma amostra de aceite atendem ao Home (sobre o Gestor) e ao painel do Site (BL-089).

| Arquivo | Conteúdo |
| --- | --- |
| [schema.json](schema.json) | JSON Schema (draft 2020-12) da saída |
| [example.json](example.json) | Saída real das fixtures `tests/fixtures/board/alpha` e `beta`, com data fixa |
| `src/mdd_client/board.py` | Projeção pura (`build_board`) |

## Consulta

```bash
mdd board --path RAIZ --json                      # um projeto
mdd board --path RAIZ_A --path RAIZ_B --json      # vários projetos, isolados entre si
mdd board --path RAIZ --json --include-archive    # inclui cards só arquivados
mdd board --path RAIZ                             # tabela para leitura humana
```

Em Python: `from mdd_client.board import build_board; build_board([Path(raiz)])`.

A consulta lê os documentos pelo leitor oficial (`core/indexer.py`). Ela não grava nada: não toma a trava `memory/.mdd.lock`, não regrava frontmatter nem `index.md`, não abre banco SQLite e não acessa a fila do Hub. O commit é lido de `.git/HEAD` sem executar `git`.

## Escopo lido

| Pasta em `memory/` (com subpastas) | Tipo | Vira card? |
| --- | --- | --- |
| `backlog/` | `backlog` | Sim, até ser promovido; depois aparece em `links.backlog` do card da demanda |
| `human-requests/` | `request` | Só quando não há lote existente; senão aparece em `links.request` |
| `implementation/` | `batch` | Sim: **um card por projeto e lote** |
| `human-reviews/` | `review` | Não; aparece em `links.reviews` ou em `orphans` |
| `human-requests/CURRENT.md` | registro | Não; serve só de evidência de homologação |

**IDs aceitos.** Simples (`PREFIXO-número`, como `BATCH-111` ou `REP-022`) ou compostos (`PREFIXO-SEGMENTO-número`, como `ARCH-HOME-022` e `FEAT-HOME-023` do Home). O ID composto só vale sob o prefixo do tipo: `BL`, `ARCH`, `FEAT` ou `IDEA` em `backlog/`, `REQ` em `human-requests/`, `BATCH` em `implementation/` e `REV` em `human-reviews/`. Assim, `ITERATION-CONTEXT-001` em `implementation/` não vira lote. O ID composto vale também nos filtros de vínculo (campos, links relativos e texto), na ordenação natural e no `card_id`. Dois projetos com o mesmo ID composto continuam em cards distintos.

Ficam de fora documentos sem ID de artefato (por exemplo `BACKLOG-INDEX.md`) e os nomes de infraestrutura do indexador (`index.md`, `README.md`, `CURRENT.md`, `BATCH-INDEX.md`, etc.). `projects[].ignored` informa quantos foram ignorados. Pastas `archive/` e `archive-*` só viram card com `--include-archive`. Fora isso, servem de tentativas do mesmo lote.

## Colunas e aliases

O status original nunca é regravado: `raw_status` traz o valor lido, limpo de caracteres de controle e limitado a 120 caracteres, e `column` traz a coluna derivada. A normalização corta o texto no primeiro `` ` ``, `(`, `[`, `;`, `,`, `:`, `|`, travessão ou ` - `. Depois remove acentos, passa para minúsculas e troca espaços e `_` por `-`. Exemplo: `` `Ready_For_Review` (rodada 2) `` vira `ready-for-review`. Se a chave inteira não for reconhecida, usa-se a primeira palavra com o alerta `status_free_text`. Se nem ela for reconhecida, o card fica com `column: null` (pendência) e o alerta `unknown_status`. Ele nunca é promovido.

| Coluna | Chaves normalizadas |
| --- | --- |
| `DISCOVERY` | icebox, backlog, draft, rascunho, in-discussion, discussion, em-discussao, open, idea, ideia, proposed, proposal, proposta, discovery, quarantine |
| `READY` | ready, ready-for-intake, ready-for-promotion, pronto, pronta |
| `APPROVED` | approved, aprovado/a, approved-for-execution, approved-for-implementation, ready-for-execution, planned, planejado/a, accepted, promoted, promovido/a |
| `IN_PROGRESS` | in-progress, active, doing, executing, em-andamento, em-execucao, changes-requested, correction-requested, returned, returned-for-correction, devolvido/a, rework, reopened, reaberto/a, blocked*, bloqueado/a*, failed*, falhou* |
| `REVIEW_HOMOLOGATION` | ready-for-review, ready-for-human-review, ready-for-architect-review, ready-for-architect, ready-for-review-with-preservation, in-review, review, em-revisao, implemented-pending-homologation, implemented-pending-review, implemented-pending-validation, awaiting-human-homologation, awaiting-homologation, pending-homologation, aguardando-homologacao, recommend-approval, implemented, implementado/a, complete, completed, concluido/a, done |
| `DONE` | homologated, homologado/a — **apenas com evidência humana** (ver precedência) |
| fora do quadro (`excluded`) | cancelled, canceled, cancelado/a, superseded, substituido/a, rejected, rejeitado/a, archived, arquivado/a |

\* Também geram os alertas `blocked` ou `failed`.

Regras por tipo:

- **Backlog**: approved, accepted, approved-for-execution, approved-for-implementation, ready-for-execution e planned → `READY`. Um item de backlog nunca é executado. Complete, completed, implemented, done, resolved e homologated encerram o item na origem e o levam a `excluded`.
- **Lote e requisição**: complete, completed, implemented e done → `REVIEW_HOMOLOGATION` com `reason: completed_awaiting_homologation`. Conclusão técnica não é homologação.

## Precedência

1. **Estado vigente do lote.** Primeiro vale o status do próprio lote. Requisição, revisão e backlog nunca movem o card do lote. Divergência gera `status_conflict`.
2. **`DONE` exige homologação humana documentada.** Um lote `homologated` só fica em `DONE` com pelo menos uma destas evidências em `homologation_evidence`:
   - `homologated_by_human`: afirmação com sujeito humano. Formas aceitas: “Homologado por Otávio”, “Homologado em 13/12/2026 por Otávio”, “Otávio homologou…”, “Otávio, Engenheiro Chefe, homologou…”, “O operador homologou…” e “Homologação registrada por Otávio”;
   - `human_decision_section`: a mesma afirmação dentro de uma seção `## Decisão humana` ou `## Homologação humana`. Ali também vale a forma nominal “Homologação por Otávio”;
   - `checked_homologation_item`: a mesma afirmação num item marcado, como `- [x] Homologação por Otávio em 13/12/2026` (item `- [ ]` não conta);
   - `review:REV-XXX`: revisão vinculada cujo corpo traz a afirmação acima, ligada ao lote. O status da ficha sozinho não basta;
   - `registry:human-requests/CURRENT.md`: registro do CURRENT atribuído ao lote sem ambiguidade (ver abaixo).

   **Afirmativa.** A afirmação é descartada quando a sua oração (o trecho entre `.`, `;`, `:`, `,`, parênteses, colchetes ou travessão) contém negação, pendência ou pedido: não, nunca, sem, ainda, aguarda, pendente, falta, solicitar, pedir, enviar para, submeter, recomenda, propõe, “a ser”, “será”, “deve”, “precisa”, “quando” e “se”, além dos equivalentes em inglês. Por isso “não homologado”, “Otávio não homologou”, “aguarda homologação por Otávio” e “- [x] Solicitar homologação por Otávio” não contam. “Autorizou implementar”, “aprovou” e “Vamos avançar” registrado pelo Master são autorizações, não homologações.

   **Humana.** Agentes nunca são sujeito: Master, Arquiteto, Executor, Revisor, Agente, Curador, Implementador, Coordenador, Claude, Codex, Opus, Gemini, Sonnet, Copilot, Cursor, GPT, IA, bot e Hub. A afirmação de agente gera `agent_homologation_rejected`.

   **Ligada ao lote.** A afirmação vale primeiro para o lote citado na sua própria oração: em “referência BATCH-901, Otávio homologou o BATCH-902”, só o 902 é homologado. Links Markdown são lidos pelo seu texto, então `[BATCH-902](…)` continua na oração. O verbo inglês só conta em minúsculas (“Otávio homologated”): `HOMOLOGATED` em caixa alta é token de status, mesmo depois de um aposto. Se a oração não cita lote, vale a frase: a que cita outros lotes ou requisições não conta para este lote, a que cita este e outro lote é ambígua (`ambiguous_homologation_attribution`) e a que não cita nenhum vale para o documento que a contém.

   **No CURRENT (rodada 3).** O registro também exige afirmação humana: “Otávio homologou o BATCH-X”, “BATCH-X homologado por Otávio” ou o rótulo `Última homologação: BATCH-X por Otávio`. O token de status sozinho não conta (`HOMOLOGATED`, `` `homologated` ``, homologado/a, `Status: homologated (…)` ou o rótulo sem autor), nem a última homologação atribuída a agente, a linha negada ou o pedido. Cada afirmação vai para o lote da sua oração. Se a oração não cita lote, vai para o lote que abre o seu grupo `` (`BATCH-X`, …, homologado por Otávio …) `` ou para o único lote da frase ou da linha `Status`. A posição de uma referência não define autoria: o primeiro ID da linha não recebe a decisão de outro. Quando a afirmação pode valer para dois ou mais lotes, nenhum é reconhecido por ela, e o projeto recebe `ambiguous_homologation_attribution` com os lotes no `detail`. Grupos independentes na mesma linha, cada um com a sua afirmação, contam separadamente.

   Sem evidência, o lote vai para `REVIEW_HOMOLOGATION` com `homologation_evidence_missing`. Se o corpo nega a homologação que o status afirma, o card recebe também `homologation_negated_in_text`. Blocos de código são ignorados.
3. **ACK e recibo não homologam.** IDs `rec_…`, `task-…`, tentativas `__aN`, rodadas e menções a ACK alimentam só `timeline`. Recibo `success` fora de `DONE` gera `receipt_success_not_homologation`. Caso de referência: BATCH-109 devolvido para correção após recibo de sucesso fica em `IN_PROGRESS`.
4. **Sem lote**: o card é a requisição, com a mesma exigência de evidência para `DONE`. **Sem requisição**: o card é o item de backlog.
5. **Tentativas**: arquivos com o mesmo ID de lote no projeto viram um card só. O primário é o não arquivado, depois o maior campo `attempt`, depois a maior `date` e por fim o caminho. Os demais ficam em `attempts`. Um lote em andamento ou aprovado com homologação anterior (no corpo ou numa tentativa) recebe `reopened_after_homologation`.

## Vínculos

- Lote → demanda: campos `req`/`request`. Na falta deles, o primeiro link interno para uma requisição ou o `REQ-…` do título, com `request_link_inferred`.
- Requisição → lote: campo `batch`, que aceita vários IDs, ou links internos.
- Requisição → backlog: campos `backlog`, `backlog_origin` e `origin`, ou links internos. Backlog → requisição: `REQ-…` no status (“PROMOTED para REQ-110”), `promoted_to` ou `request`.
- Revisão → lote: campo `batch`, título, H1 (“REV-080 — REQ-078 / BATCH-080”) ou link interno.
- Órfãos: `orphan_request_link`, `missing_request_link`, `missing_batch`, `promoted_request_not_found` e `orphans[]` para revisões sem lote.
- **Links externos não são seguidos.** URLs viram `{type: url, host}`. Caminhos que saem da raiz viram `{type: repo, repo, ref}`, com o nome da pasta irmã e o ID do arquivo. A consulta a outro projeto é sempre explícita, por outro `--path`.

## Identidade, revisão de origem e privacidade

- `projects[].id` é o nome da pasta. Se dois `--path` tiverem o mesmo nome, ambos recebem `#<8 hex>` do caminho e o alerta `project_name_collision`. `card_id = <project_id>:<ID>`. O mesmo `BATCH-109` em projetos distintos gera cards distintos.
- **Revisão de origem**: `projects[].revision` (`branch`, `commit` de 12 caracteres) e `source.sha256` (16 hex dos bytes lidos) de cada documento. `generated_at` é a data da leitura em UTC.
- Caminhos são sempre relativos a `memory/`. Títulos e resumos têm até 160 caracteres e passam por redação de `token:`/`senha=`/`bearer`, de sequências longas e de caminhos absolutos. O corpo dos documentos nunca é exportado.

## Envelope de leitura (REQ-167)

Campos opcionais e aditivos dentro de `v1`, que dizem se a leitura foi completa. O `example.json` é anterior a eles.

| Campo | Conteúdo |
| --- | --- |
| `read_status` | `complete` ou `partial`. É `partial` quando há pelo menos um aviso com `severity: failure`, ou seja, algo sob `memory/` ficou fora do quadro |
| `warnings[]` | Uma entrada por documento ou pasta que não foi lido por inteiro (tabela abaixo). Alertas de governança continuam em `cards[].alerts` e `projects[].alerts` |
| `projects[].root` | `path_index` (posição, a partir de 0, da raiz entre os `--path` da consulta) e `memory_dir` (`memory`, base de todo `source.path`). O caminho absoluto não é exportado |

Cada item de `warnings[]` traz `project_id`, `severity`, `code`, `path` (relativo a `memory/`, sendo `.` a própria pasta) e `detail` (até 160 caracteres).

| `code` | `severity` | `detail` |
| --- | --- | --- |
| `unreadable_document` | `failure` | `encoding` ou `io` |
| `unreadable_directory` | `failure` | `io` |
| `frontmatter_errors` | `warning` (documento lido, parte do frontmatter descartada) | Mensagens do leitor de frontmatter |

**`unreadable_directory` aparece só em `warnings[]`.** Ele não entra em `projects[].alerts`, para não ampliar o enum de alertas que consumidores antigos validam. Os outros dois códigos aparecem nos dois lugares. Um consumidor que ignora o envelope, portanto, não fica sabendo que uma pasta inteira deixou de ser lida: verifique `read_status`.

`read_status` ausente significa que a saída veio de um cliente antigo: a completude é desconhecida e não deve ser presumida.

## Alertas

| Código | Significado |
| --- | --- |
| `unknown_status` | Status ausente ou não reconhecido; card em `column: null` |
| `status_free_text` | Classificado pela primeira palavra do texto livre |
| `blocked`, `failed` | Execução bloqueada ou falha visível em `IN_PROGRESS` |
| `homologation_evidence_missing` | Status homologado sem evidência humana |
| `status_conflict` | Requisição ou revisão diz homologado e o lote não |
| `reopened_after_homologation` | Lote reaberto após homologação anterior |
| `summary_divergence` | O resumo do frontmatter afirma homologação (ou pendência) contrária à coluna |
| `receipt_success_not_homologation` | Há recibo `success`, mas o lote não está homologado |
| `duplicate_active_documents` | Mais de um arquivo ativo com o mesmo ID de lote |
| `request_link_inferred`, `missing_request_link`, `orphan_request_link`, `missing_batch`, `promoted_request_not_found` | Vínculos inferidos ou ausentes |
| `external_link_not_followed` | Quantidade de referências externas registradas e não seguidas |
| `archived_source` | Card exibido a partir de arquivo arquivado (`--include-archive`) |
| `project_name_collision`, `unreadable_document`, `frontmatter_errors` | Alertas do projeto |
| `agent_homologation_rejected` | Afirmação de homologação com agente como sujeito; `detail` traz a quantidade |
| `homologation_negated_in_text` | O status afirma homologação, mas o corpo a nega ou a deixa pendente; `detail` traz a quantidade |
| `ambiguous_homologation_attribution` | Homologação citada junto com outro lote; no projeto, `detail` lista os lotes do CURRENT |
| `review_status_without_decision` | Revisão com status homologado e sem decisão humana no corpo |

Os quatro últimos códigos entraram na rodada 2 como acréscimo compatível ao `v1`. Um consumidor que valide o enum contra uma cópia antiga do `schema.json` precisa atualizá-la.

**Compatibilidade da rodada 3.** O formato e o `schema.json` não mudaram. Mudou o resultado: um lote que só tinha o token `HOMOLOGATED` no CURRENT, ou uma linha `Status` com dois lotes, deixa `DONE` e vai para `REVIEW_HOMOLOGATION` com `homologation_evidence_missing` (e `ambiguous_homologation_attribution`, quando for o caso). No `example.json`, o único efeito é no `alpha:BATCH-101`. Consumidores que guardem contagens de `DONE` ou um cursor sobre os cards (o Hub, por exemplo) precisam esperar essa mudança na primeira leitura após a atualização. Para que o lote volte a `DONE`, registre a forma canônica “`<Humano> homologou o BATCH-X em <data>`” no lote ou no CURRENT.

## Instruções para consumidores

**Home (desktop sobre o Gestor)** e **Site (painel BL-089)**:

1. Execute `mdd board --path <raiz> --json` (ou `build_board`) no servidor ou host que já tem acesso ao repositório. Não leia os `.md` diretamente, para que as duas telas usem a mesma regra.
2. Valide `schema == "mdd-board/v1"` e, opcionalmente, use o [schema.json](schema.json). Versões futuras trocam o sufixo (`/v2`). Campos novos opcionais podem aparecer dentro de `v1`, então ignore campos desconhecidos.
3. Renderize as seis colunas na ordem de `columns`. Mostre `column: null` numa faixa **Pendências** (`totals.PENDING`). Nunca encaixe esses cards numa coluna.
4. Mostre `raw_status` ao lado da coluna e os `alerts` como selos. `excluded` e `orphans` vão em listas separadas.
5. Use `card_id` como chave estável. Use `source.sha256` e `projects[].revision` para saber se o card mudou desde a última leitura.
6. A projeção é somente leitura. Mover cards, promover backlog, sincronizar e despachar pertencem a etapas posteriores do ARCH-020. Nenhuma ação na tela pode marcar `DONE` sem homologação humana registrada no lote.

## Limitações conhecidas (v1)

- `validation/`, `decisions/`, `inbox/` e `handoffs/` não são lidos.
- A detecção de evidência é textual (PT-BR e EN). Uma homologação humana escrita de outra forma aparece como `homologation_evidence_missing`, o que é conservador e não promove.
- A redação é heurística: ela reduz a exposição, mas não substitui o cuidado de não registrar segredos na memória.
- Os testes fixam os estados históricos (BATCH-109 devolvido, BATCH-110 em decisão e lote homologado) e não dependem da fila viva nem de datas.
- A lista de agentes e de marcadores de negação é fechada. Um nome humano que comece como um agente (por exemplo “Cursor…”) é tratado como agente; um agente com nome próprio fora da lista é tratado como humano. Os dois casos são raros nos registros atuais.
- No CURRENT, a oração é delimitada por pontuação. Uma afirmação humana que não cite lote na própria oração, numa linha `Status` com dois lotes, fica ambígua mesmo quando o segundo lote é de outro repositório (por exemplo “par Core `BATCH-359`”). O resultado é conservador e pede a forma canônica no registro.
- No Windows, `mdd … --json > arquivo` usa a página de código do console e falha com caracteres como `→`. Defina `PYTHONIOENCODING=utf-8` ao redirecionar a saída. O comportamento é de todo o CLI, não só do `board`.
