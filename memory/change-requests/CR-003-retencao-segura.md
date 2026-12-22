---
id: "CR-003"
title: "Seleção segura no compact do MDD Client"
status: "APPROVED"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Impedir arquivamento de pendências por antiguidade e permitir seleção explícita de documentos elegíveis."
summary_medium: "Mesma política para CLI e MCP, com simulação por padrão.\nValidação somente em repositórios descartáveis e nenhuma autorização para arquivamento real."
request: "REQ-128"
---

# CR-003 · Proteção de pendências no MDD Client

[REQ-128](../human-requests/onda-2212-r3/req-128.md) · [Diagnóstico](../raw/active/onda-2212-r2/batch-126/diagnostico-janela.md). Após aprovação explícita de Otávio este adendo orienta a implementação do Client. A alteração de contrato não autoriza movimentar documentos reais.

**Aprovação:** expressamente aprovada por Otávio em 22/12/2026, no chat. Autoriza implementar este contrato; não autoriza arquivamento real da memória.

- Simulação continua padrão. CLI, API Python e MCP compartilham critérios na simulação e na aplicação. Nunca selecionar apenas por idade. A opção existente --approved-only permanece compatível e não permite afrouxar proteções.
- Proteger itens ativos, com caixas pendentes, status ausente, ambíguo ou sem homologação humana, documentos da Chefia e blocos abertos de checklist. REVIEWED sozinho não equivale a homologação. Não fragmentar documentos pendentes por tamanho. Preservar alertas quando não houver elegíveis suficientes.
- Permitir lista explícita opcional de documentos elegíveis no CLI, restrita à raiz e às áreas previstas. Nenhuma substituição silenciosa, ampliação por glob ou aplicação parcial diante de item inválido. Revalidar antes da escrita. Preservar originais, sínteses, links e índices. Selecionar não autoriza aplicar. Não modificar limites nem classificar pendências como concluídas.
- Homologação e autorização de arquivamento da matriz dependem de Otávio em decisão posterior.
