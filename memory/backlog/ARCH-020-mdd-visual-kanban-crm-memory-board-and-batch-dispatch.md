---
id: "ARCH-020"
title: "ARCH-020 — CRM Visual das Memórias MDD: Contrato de Estados Kanban, Metadados e Despacho Interativo de Lotes via Painel Conn2Flow"
status: "PROMOTED"
type: "architecture + mdd + kanban + mcp-hub + ui"
date: "2026-12-12"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Propõe seis estados MDD e uma consulta compartilhada pelo Kanban do Home e do Site."
---

# ARCH-020 — CRM Visual das Memórias MDD: Contrato Kanban & Despacho Interativo de Lotes

- **Repositório Alvo:** `conn2flow-ai-workspace` (em par com `conn2flow-site` [BL-089](../../../conn2flow-site/memory/backlog/BL-089-crm-visual-das-memorias-mdd-kanban-estados-e-despacho-lotes.md) e [BL-081](../../../conn2flow-site/memory/backlog/BL-081-operacao-privada-por-ia-deploy-host-manager-e-memoria.md))
- **Origem:** Reunião de briefing de 2026-12-12 (`00:15:46`–`00:17:50` — diretriz do Engenheiro Chefe Humano)
- **Relacionados:** [ARCH-017](ARCH-017-mdd-database-engine-sqlite-fts5-and-sql-driver.md), [ARCH-016](ARCH-016-mcp-hub-dual-dispatch-channels-headless.md), `Core BL-071` / `BL-073`
- **Status:** `PROMOTED` para [REQ-109](../human-requests/kanban/req-109.md) em 13/12/2026. Painel Site BL-089 ainda em planejamento.

---

## 1. Objetivo Arquitetural

Fornecer a especificação normativa e os endpoints do motor MDD (`mdd` CLI / `mcp-hub` / `ai-memory`) para que o painel web do Conn2Flow renderize e opere todas as memórias de projetos MDD como um **Quadro Kanban Vivo ("CRM das Memórias")**:

1. **Normalização Canônica de Estados MDD (6 Colunas Kanban):**
   - Mapear de forma bijetiva e determinística os valores de `status` no frontmatter YAML de `backlog/`, `human-requests/`, `implementation/` e `validation/` para 6 estágios canônicos (`DISCOVERY`, `READY`, `APPROVED`, `IN_PROGRESS`, `REVIEW_HOMOLOGATION`, `DONE`), eliminando variações livres de grafia.
2. **Transições Auditadas com Reserva Atômica:**
   - Mover um card de `READY` (`BL-XXX`) para `APPROVED` (`REQ-YYY`) via API/MCP executa automaticamente as regras de governança do `c2f-architect-master`: verifica o próximo ID livre, gera o esqueleto normativo da requisição, atualiza `CURRENT.md` / `BACKLOG-INDEX.md` / `index.md` e respeita a *Regra dos 10 Ativos*.
3. **Integração com `dispatch_task` e Caixa Copiar-e-Colar (`REQ-081`):**
   - Expor payload pronto do prompt de handoff (com repositório, caminho absoluto, topologia e autonomia) tanto para cópia 1-clique na UI web quanto para disparo via MCP Hub / conectores remotos (`BL-081`).


## 2. Primeiro contrato de leitura proposto em 13/12/2026

Base no [BATCH-110](../implementation/batch-110.md) e no [backlog do Home desktop](../../../conn2flow-home/memory/backlog/desktop/index.md). Sem promoção ou autorização automática. O contrato deve servir ao projeto Home sobre o Gestor e ao painel do Site. Manter a mesma amostra de aceite para ambos. A camada nativa Rust, se adotada, não decide estados ou permissões de negócio.

### Projeção

Preservar o valor original e expor uma coluna derivada. A proposta de bijeção da seção 1 precisa ser revista, pois várias grafias e estados de origem convergem na mesma coluna. Nunca regravar o estado original pela coluna exibida.

| Coluna | Evidência principal |
| --- | --- |
| DISCOVERY | Ideia, discussão ou backlog em espera |
| READY | Backlog pronto para promoção |
| APPROVED | Requisição aprovada sem execução iniciada |
| IN_PROGRESS | Execução ou correção em curso, inclusive retomada com pendência visível |
| REVIEW_HOMOLOGATION | Lote entregue para revisão ou homologação |
| DONE | Homologação humana registrada para o lote |

- Expor projeto, identificadores vinculados, revisão de origem, estado bruto, coluna, data da leitura, motivo e alertas. Um card por lote e projeto, com tentativas e recibos na linha do tempo. Antes do lote, manter o vínculo explícito com a demanda.
- Priorizar a homologação identificada e o estado vigente do lote. Sem lote, consultar a requisição e depois o backlog. Mostrar estado desconhecido ou conflito sem inferir aprovação. Confirmação de aviso não movimenta o cartão.
- Validar correção após recibo de sucesso no BATCH-109, revisão pendente no BATCH-110, reenvio de evento, grafias equivalentes e isolamento por projeto. Registrar exemplos com o estado histórico fixado, mesmo após novas homologações.
- Primeira entrega em leitura. Alteração de estado, sincronização e despacho interativo pertencem a etapas independentes.

## Compatibilidade de consumidores — 13/12/2026

Hub, Home e Site devem conferir cópias locais do esquema contra tools/mdd-client/contracts/board-v1/schema.json antes da integração. A v1 passou a incluir artifact_id composto e os alertas agent_homologation_rejected, homologation_negated_in_text, ambiguous_homologation_attribution e review_status_without_decision. Não descartar alertas ou inferir decisão por posição. O exemplo congelado do Hub é histórico. Acompanhar a rodada 3 da REQ-109 antes de promover a referência.

## Conciliação de evidências — rodada 3 de C · 13/12/2026

### Encaminhamento do Home K0 · 14/12/2026

[Parecer K0.12](../../../conn2flow-home/memory/implementation/desktop/batch-025.md). Planejamento documental para Home e Site BL-089, sem despacho ou alteração de v1.

- [ ] Especificar resposta comum de leitura separada da projeção, com falhas e leitura anterior. Home usará uma raiz autorizada por consulta.
- [ ] Fixar referência versionada de board-v1 antes da integração real, quando autorizado. Preservar a amostra e mapear os 12 grupos de K0.5 para exemplos complementares com resultados esperados.

### Pendência histórica da rodada 3

- [ ] Conferir as fontes históricas dos 15 cards que saíram de DONE. Workspace 101–104, Home 016, Site 177, 178, 187, 188 e 191–196. O 196 cita também Core 359. Registrar autoria, alvo e data apenas se confirmados. Manter divergências visíveis nos demais casos. Nenhuma mudança automática nos lotes de origem.
