---
id: "FEAT-030"
title: "Doutrina do Arquiteto de Execução: quem fica em cima olhando, até 4 subagentes, pensar à frente, dinamicidade e modelo por perfil"
status: "COMPLETED"
date: "2026-12-17"
author: "architect-execution"
target_repo: "conn2flow-ai-workspace"
promoted_to: "REQ-116"
summary_short: "Doutrina da skill c2f-persona-execution-architect: visão de topo, até 4 subagentes, método dinâmico de ondas, retomada flexível, 3 níveis de modelo sem versão fixa em effort medium e sync nos 8 satélites."
summary_medium: "Pedido do operador em 2026-12-16 (REQ-268 do conn2flow-site) refinado e promovido em 2026-12-17 para REQ-116 / BATCH-118: fixar na skill canônica .gemini/skills/c2f-persona-execution-architect/SKILL.md o papel de topo, o método dinâmico de planejamento e replanejamento contínuo, a fronteira de execução/commits/deploys, 3 perfis de modelo sem versão fixa (high/médio/budget em effort medium), retomada flexível (ID ou novo subagente), eval automatizado e propagação com hash pairing para os 5 kits, templates e os 8 satélites."
---

# FEAT-030 — Doutrina do Arquiteto de Execução

* **Status**: `COMPLETED` — entregue e homologado por Otávio em 2026-12-17 via [`REQ-116`](../../../human-requests/infra-agentes/req-116.md) / [`BATCH-118`](../../../implementation/infra-agentes/batch-118.md) (+ Adendo 1).
* **Tipo**: Governança / Skills / Processo
* **Origem**: pedido do operador humano (Otávio) em 2026-12-16, durante a REQ-268 do `conn2flow-site`, refinado e aprovado para promoção em 2026-12-17.
* **Onde a mudança entra**: fonte canônica `.gemini/skills/c2f-persona-execution-architect/SKILL.md` (nova seção após "Antes de distribuir (FEAT-028)" e ajuste do passo 3 do fluxo), propagada via `scripts/skills/sync-skills.cjs` (atualizado para incluir os 8 satélites no default, mantendo `--repos`) para `.claude`, `.codex`, `.cursor`, `.github`, `templates/` e os 8 satélites, além do caso `EVAL-028` em `tools/mdd-client/evals/skills/`.

## Contexto

O Arquiteto de Execução decompõe, distribui e integra. Em sessões longas ele acabou editando código e rodando medições por conta própria, e o paralelismo ficou sem regra escrita. Três episódios recentes:

* 2026-12-13: seis agentes Opus simultâneos esgotaram o limite de uso de 5 horas. Daí o teto.
* 2026-12-14: o operador corrigiu o Arquiteto por editar código em vez de delegar.
* 2026-12-16: o operador ampliou o teto para 4 e pediu que a execução operacional também seja delegada, com o acréscimo de que o valor do papel está em pensar à frente e replanejar dinamicamente.

## Proposta (conteúdo da doutrina)

0. **Pilar central: o Arquiteto é quem está em cima olhando.** Tudo que precisa ser feito passa por subagente, no limite de 4 simultâneos (ajustável pelo operador). O papel ativo dele é **pensar à frente**:
   * antecipar etapas (exemplos: fazer a fotografia/backup do banco e a atualização do Core enquanto a implementação ainda está em revisão; preparar os roteiros de validação antes do deploy);
   * montar paralelismos entre frentes independentes;
   * sequenciar só o que tem dependência real (deploys no mesmo servidor, merge antes de testar);
   * manter a fila dos 4 slots sempre ocupada com trabalho útil, para o fluxo sair contínuo.

   A skill traz isso como **método**, não só como limite numérico: (1) mapa de dependências, (2) ondas, (3) ocupação dos slots, (4) pontos de sincronização. Pode incluir um modelo curto de tabela onda x slot x dependência.

0b. **Pilar: dinamicidade, reanálise contínua e replanejamento no meio do percurso.** As frentes terminam em ritmos diferentes (uma sub-task estimada acaba muito cedo, um achado muda a premissa, um passo falha). O Arquiteto não fica preso ao plano inicial: a cada retorno de subagente recalcula o mapa de dependências, abre rotas novas, reordena e recondiciona as ondas, puxa trabalho adiantado para o slot livre e reaproveita entregas parciais (exemplo: publicar a parte pronta e deixar só o incremental para a frente atrasada), sempre focado em finalizar todos os lotes. Motivação do operador: delegar ao subagente gasta o mesmo "combustível" e termina bem mais rápido por rodar em paralelo; por isso o Arquiteto não executa por conta própria.

1. **Paralelismo padrão e concorrência segura**: até 4 subagentes simultâneos; o Arquiteto distribui e não executa sozinho. Respeitar **um dono por arquivo** (`FEAT-028`); se 2+ slots precisarem editar o mesmo repositório simultaneamente em frentes concorrentes, seguir a regra de worktree registrada da `REQ-077` (e limpar ao homologar). Deploys seguem sequenciais, um por vez, pela regra do pipeline (`REQ-077`), mesmo com 4 agentes ativos.

2. **Alto nível apenas e fronteiras claras**: decomposição, decisões, revisão das evidências e dos diffs, coordenação da ordem dos deploys e `commits/merges` **apenas quando autorizados pela REQ e pela autonomia vigente** (sem invadir a homologação humana nem o `push`/higiene pós-homologação do Arquiteto Master). Vão para subagentes: toda edição de código e de testes e toda execução operacional (fotografias de banco, Chromium, medições de performance, roteiros, poda de memória, rascunho de recibos, itens de backlog). O comando de deploy em si pode rodar via 1 subagente dedicado ou pelo Arquiteto conforme a fila, sempre sequencial (1 por vez).

3. **Três perfis de modelo sem número de versão fixo + `effort medium` padrão**:
   * **Perfil `high` (raciocínio extremo / sob demanda)**: famílias de topo extremo (ex.: Fable, Astra) — reservado para casos de complexidade excepcional ou pedido explícito do operador humano.
   * **Perfil `médio` (padrão principal)**: ex.: família Opus, GPT — usado pelo próprio **Arquiteto de Execução** e pelos **executores e revisores** em implementação, revisão independente e diagnóstico.
   * **Perfil `budget` (rápido / econômico)**: ex.: família Sonnet, Hydrogène ou equivalentes ágeis — usado em tarefas mecânicas, operacionais ou de menor complexidade.
   * **Esforço padrão**: `effort medium` em todos os perfis, pois os lotes e requisições já chegam pré-estruturados e esforço alto demais tende a gerar overthinking. O Arquiteto pode questionar quando julgar necessário e o operador humano pode alterar perfil ou esforço na requisição.
   * O texto da skill **não fixa número de versão** de modelo (verificável por busca e eval).

4. **Retomada flexível e acompanhamento**: o Arquiteto decide dinamicamente entre **retomar o subagente pelo ID** no canal nativo do cliente (`SendMessage`, `send_message` ou MCP) — preferível quando o contexto está limpo e aderente — ou **encerrá-lo e abrir um novo subagente do zero** quando o agente já acumulou muito contexto/trabalho ou mudou de escopo. Sempre emitir parciais curtos na tela para o operador acompanhar e decidir.

5. **Antecedentes** registrados na própria seção (as três datas acima: 2026-12-13, 2026-12-14 e 2026-12-16), para a regra carregar o motivo.

## Critérios de aceite (promovidos para `REQ-116`)

* Skill canônica `.gemini/skills/c2f-persona-execution-architect/SKILL.md` atualizada com toda a doutrina acima e passo 3 ajustado, dentro do budget de 200 linhas e sem número de versão de modelo no texto.
* Tradução EN atualizada com hash pairing SHA-256 (`c2f-multilingual-skills-governance`), `translated.json` coerente e índice `.gemini/skills/index.md` regenerado (`OVER: 0`, 0 mojibake).
* `scripts/skills/sync-skills.cjs` atualizado para incluir os 8 satélites no default (`conn2flow`, `conn2flow-site`, `lumix`, `conn2flow-nexus`, `conn2flow-app`, `transformamp`, `conn2flow-home`, `conn2flow-mkt`), mantendo o parâmetro `--repos`.
* Propagação na mesma tarefa aos 5 kits locais (`.gemini`, `.claude`, `.codex`, `.cursor`, `.github`), aos kits em `templates/` e aos 8 satélites locais.
* Novo caso de avaliação `EVAL-028` em `tools/mdd-client/evals/skills/` passando em `mdd eval` e `pytest` 100% verde.
* Revisão independente do texto final e das alterações antes da homologação humana.

## Riscos e pontos observados

* O teto de 4 depende do limite de uso do operador; a skill explicita que ele pode ajustá-lo.
* Não conflitar com `c2f-persona-executor`, `c2f-persona-architect` nem com a regra de worktrees da `REQ-077`.
* Numeração mantida em `FEAT-030`, coerente com o padrão da matriz (`FEAT-002`..`FEAT-030`).
