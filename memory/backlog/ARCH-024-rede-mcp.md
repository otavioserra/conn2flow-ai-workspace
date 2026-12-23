---
id: "ARCH-024"
title: "Identidade e autorização na rede MCP"
status: "ICEBOX"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Definir identidade global, regras de despacho, acesso e auditoria antes de conectar vários servidores MCP."
summary_medium: "Definir identidade global, regras de despacho, acesso e auditoria antes de conectar vários servidores MCP.\nPreparação do Master, sem despacho nem homologação."
---

# ARCH-024 · Identidade e autorização na rede MCP

Pedido de Otávio em 22/12. Evolução posterior à [coordenação local](../human-requests/coordenacao-mcp/req-131.md). Sem abertura de rede nesta etapa.

1. Registro de servidores MCP, projetos, agentes e sessões com identificadores únicos estáveis no escopo adequado. Correlacionar eventos, tarefas, tentativas e recibos entre servidores, inclusive com IDs locais iguais. Planejar migração dos identificadores existentes.
2. Política global de despacho no Hub, versionada e auditável. Home, extensão e agentes consultam o mesmo contrato. Autoridade de emissão, escopo de projeto, confiança entre servidores e revogação explícita. Negar por padrão em conflito ou origem desconhecida.
3. Antes de exposição externa, definir autenticação e autorização com padrões e bibliotecas mantidos, tokens de acesso com finalidade, validade e revogação, proteção de transporte e gestão de segredos. Diferenciar identidade, reserva de tarefa e permissão de publicar. Nunca registrar tokens em memória ou logs.
4. Provar isolamento entre projetos, recusa de credencial expirada ou revogada, reconexão, duplicação de eventos e auditoria de decisões sem dados sensíveis. Piloto privado entre dois servidores antes de avaliar qualquer rede aberta. Decisão humana separada para exposição e política de adesão.
