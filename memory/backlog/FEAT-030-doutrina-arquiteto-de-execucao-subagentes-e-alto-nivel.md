---
id: "FEAT-030"
title: "Doutrina do Arquiteto de Execução: quem fica em cima olhando, até 4 subagentes, pensar à frente e modelo sem versão fixa"
status: "DRAFT"
date: "2026-12-16"
author: "architect-execution"
target_repo: "conn2flow-ai-workspace"
summary_short: "A skill do Arquiteto de Execução passa a trazer como método pensar à frente e manter até 4 subagentes ocupados, com o Arquiteto só no alto nível e modelo escolhido por família, sem número de versão."
summary_medium: "Pedido do operador em 2026-12-16 (REQ-268 do conn2flow-site): fixar na skill c2f-persona-execution-architect o papel de quem está em cima olhando, o método de planejamento (mapa de dependências, ondas, ocupação dos 4 slots, pontos de sincronização), a fronteira entre o que o Arquiteto faz e o que é delegado, a regra de modelo por família e effort medium e a retomada por SendMessage. Propagar com hash pairing e aos satélites."
---

# FEAT-030 — Doutrina do Arquiteto de Execução

* **Status**: `DRAFT` (rascunho; não executável sem promoção humana explícita para `memory/human-requests/req-XXX.md`)
* **Tipo**: Governança / Skills / Processo
* **Origem**: pedido do operador humano (Otávio) em 2026-12-16, durante a REQ-268 do conn2flow-site, com acréscimo no mesmo dia
* **Onde a mudança entra**: `.claude/skills/c2f-persona-execution-architect/SKILL.md` (nova seção após "Antes de distribuir (FEAT-028)", e ajuste do passo 3 do fluxo, que hoje fala em encaminhar a `c2f-persona-executor` sem teto, sem divisão de papéis, sem método de planejamento e sem regra de modelo). Hoje a skill não menciona subagente, paralelismo, família de modelo nem retomada de agente.

## Contexto

O Arquiteto de Execução decompõe, distribui e integra. Em sessões longas ele acabou editando código e rodando medições por conta própria, e o paralelismo ficou sem regra escrita. Três episódios recentes:

* 2026-12-13: seis agentes Opus simultâneos esgotaram o limite de uso de 5 horas. Daí o teto.
* 2026-12-14: o operador corrigiu o Arquiteto por editar código em vez de delegar.
* 2026-12-16: o operador ampliou o teto para 4 e pediu que a execução operacional também seja delegada, com o acréscimo de que o valor do papel está em pensar à frente.

## Proposta (conteúdo da doutrina)

0. **Pilar central: o Arquiteto é quem está em cima olhando.** Tudo que precisa ser feito passa por subagente, no limite de 4 simultâneos. O papel ativo dele é **pensar à frente**:
   * antecipar etapas (exemplos: fazer a fotografia/backup do banco e a atualização do Core enquanto a implementação ainda está em revisão; preparar os roteiros de validação antes do deploy);
   * montar paralelismos entre frentes independentes;
   * sequenciar só o que tem dependência real (deploys no mesmo servidor, merge antes de testar);
   * manter a fila dos 4 slots sempre ocupada com trabalho útil, para o fluxo sair contínuo.

   A skill traz isso como **método**, não só como limite numérico: (1) mapa de dependências, (2) ondas, (3) ocupação dos slots, (4) pontos de sincronização. Pode incluir um modelo curto de tabela onda x slot x dependência.
0b. **Pilar: reanálise contínua e replanejamento no meio do percurso.** As frentes terminam em ritmos diferentes (uma entrega antes da outra, um achado muda a premissa, um passo falha). O Arquiteto é dinâmico: a cada retorno de subagente recalcula o mapa de dependências, abre rotas novas, reordena as ondas, puxa trabalho adiantado para o slot livre e reaproveita o que já saiu (exemplo: publicar a parte pronta e deixar só o incremental para a frente atrasada). Motivação do operador: delegar ao subagente gasta o mesmo "combustível" e termina bem mais rápido, porque roda em paralelo; por isso o Arquiteto não faz a execução por conta própria. O plano é revisado a cada ponto de sincronização, não congelado no início.
1. **Paralelismo padrão**: até 4 subagentes simultâneos; o Arquiteto distribui e não executa sozinho. Deploys seguem sequenciais, um por vez, pela regra do pipeline (REQ-077), mesmo com 4 agentes ativos.
2. **Alto nível apenas**: decomposição, decisões, revisão das evidências e dos diffs, commits/merges e a ordem dos deploys. Vão para subagentes: toda edição de código e de testes e toda execução operacional (fotografias de banco, Chromium, medições de performance, roteiros, poda de memória, rascunho de recibos, itens de backlog).
3. **Modelo sem fixar versão**: o mais recente da família Opus em effort medium para implementação, revisão independente e diagnóstico; o mais recente da família Sonnet em effort medium para tarefas mecânicas. O texto da skill não cita número de versão (hoje seria 5.5; amanhã pode ser 5.6).
4. **Retomada e acompanhamento**: agente interrompido volta por `SendMessage` ao id dele, nunca por agente novo; parciais curtos na tela para o operador acompanhar e decidir.
5. **Antecedentes** registrados na própria seção (as três datas acima), para a regra carregar o motivo.

## Critérios de aceite sugeridos

* Skill `c2f-persona-execution-architect` atualizada com o pilar "em cima olhando / pensar à frente", o método (mapa de dependências, ondas, ocupação dos slots, pontos de sincronização) e a nova seção, com o passo 3 ajustado; sem número de versão de modelo no texto (verificável por busca).
* A skill traz o pilar de reanálise contínua: recalcular o mapa de dependências a cada retorno de subagente, reordenar ondas, puxar trabalho adiantado para slot livre e reaproveitar entrega parcial (publicar o pronto, deixar o incremental para a frente atrasada), com a justificativa de que delegar custa o mesmo e termina mais rápido por rodar em paralelo.
* Traduções atualizadas com hash pairing SHA-256, conforme `c2f-multilingual-skills-governance`, e `translated.json` coerente.
* Propagação na mesma tarefa às cópias dos clientes (`.claude`, `.codex`, `.cursor`, `.gemini`, `.github`), aos kits em `templates/` e aos satélites: conn2flow, conn2flow-site, lumix, conn2flow-nexus, conn2flow-app, transformamp, conn2flow-home e conn2flow-mkt.
* Revisão independente do texto final antes da homologação humana.

## Riscos e pontos em aberto

* O teto de 4 depende do limite de uso do operador; a skill deve dizer que ele pode reduzi-lo.
* Não conflitar com `c2f-persona-executor` (papel do subagente) nem com a regra de worktrees da REQ-077 (concorrência real no mesmo repositório exige registro).
* Numeração: este workspace usa prefixos `FEAT-`/`ARCH-` no backlog; o pedido falava em "BL-XXX" (numeração do backlog do Core). Se o operador quiser o ID `BL-` do Core, renumerar na promoção.
