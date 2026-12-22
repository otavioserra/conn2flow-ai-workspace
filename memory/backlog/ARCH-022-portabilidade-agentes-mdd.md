---
id: "ARCH-022"
title: "Continuidade entre agentes, clientes e fornecedores"
status: "ICEBOX"
date: "2026-12-14"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Provar que modelos diferentes retomam a mesma tarefa pelo estado persistido, inclusive em um projeto externo."
summary_medium: "Provar que modelos diferentes retomam a mesma tarefa pelo estado persistido, inclusive em um projeto externo.\nDiretriz de Otávio para planejamento posterior, sem despacho ou autorização de implementação."
---

# ARCH-022 · Continuidade entre agentes, clientes e fornecedores

Prioridade estratégica 2 de Otávio. Separar portabilidade entre agentes de portabilidade entre frameworks. A primeira vale desde já para o desenho dos contratos. A segunda será comprovada numa etapa posterior da [ARCH-019](ARCH-019-framework-agnostic-mdd-universal-installer.md).

## Contrato e ensaio

- O agente começa por projeto e raiz, CURRENT, requisição, lote, permissões, topologia, autonomia, critérios e próximo passo. Histórico de conversa, conta do fornecedor ou formato privado de um modelo não são pré-requisitos.
- Declarar capacidades disponíveis e ausentes, incluindo CLI, MCP, edição, navegador e delegação. Prever caminho manual ou CLI equivalente sem ampliar permissões nem inventar resultados. Identificar tarefas e tentativas, detectar trabalho em andamento e impedir duplicação.
- Em sandbox local e em cenário web simulado, interromper a execução após um checkpoint. Retomar com outro cliente e modelo, sem repassar a conversa. Verificar mesmo escopo, arquivos preservados, recibo único e respeito às travas humanas. Medir tempo de retomada, intervenções, repetições, erros e uso de contexto quando observável.
- Segunda etapa em projeto independente do Conn2Flow, usando domains/generic e bootstrap existentes. Testar instalação, identificação dos comandos do projeto, uma tarefa real pequena, criação de skill local e retomada por outro fornecedor. Não exigir PHP, banco, convenções ou CLI do Conn2Flow. Reportar lacunas em vez de duplicar o instalador.

Aceite futuro com evidências de ao menos dois clientes e fornecedores, sem credenciais nos artefatos. Autonomia é configurável por projeto, sem dispensar homologação humana.
