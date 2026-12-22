---
id: "INTAKE-CORE-INDEX-2212"
title: "Paridade do índice de recibos no Core"
status: "DRAFT"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow"
summary_short: "Proteger a lista de recibos JSON e as notas locais quando o indexador PHP recebe a raiz da matriz."
summary_medium: "Encaminhamento independente para o Master do Core.\nReproduzir em raiz sintética sem gravar na matriz nem alterar satélites."
---

# Dois encaminhamentos urgentes ao Master do Core

Origem conn2flow-ai-workspace em C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace. Destino conn2flow em C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow. O Master do Core deve conferir frentes em andamento, numeração, branch e autorização próprias. Sugestão de dupla supervisionada. Nenhuma atribuição ou execução pelo arquiteto desta onda.

1. Priorizar o [release no Windows](../onda-2212-r2/core-release.md) conforme REQ-120 / BATCH-122. Provar que modo manual permanece manual ou falha antes do processo. Sem release real.
2. Em lote separado, alinhar cli/src/Support/Memory/Indexer.php, inclusive regeneração por metadados, ao contrato de [REQ-124](../onda-2212-r2/req-124.md) / [BATCH-126](../../implementation/onda-2212-r2/batch-126.md). A leitura do renderizador PHP mostra tabela limitada a Markdown. Testar global e explícito em réplica sintética com arquivos JSON, notas manuais, links, índice danificado e outras pastas Markdown. Comparar com fixtures do Client. Confirmar idempotência e nenhum arquivo alheio alterado. Nunca apontar a prova para a matriz real.

Retornar resultados e limitações por frente. Sem deploy, publicação, escrita externa ou aprovação implícita.
