---
id: "REP-019"
title: "FEAT-017 — Chrome DevTools MCP e higiene DEC-136"
status: "HOMOLOGATED"
date: "2026-12-01"
author: "executor"
target_repo: "conn2flow-ai-workspace"
batch: "BATCH-102"
summary_short: "Descreve a compatibilidade da configuração DevTools 1.14.0, o rollout local e a preservação de vínculos na curadoria."
summary_medium: "Registra a diferença entre opções JSON e CLI, os limites do rollout supervisionado, a verificação dos consumidores de arquivos históricos e os gates locais da REQ-100."
---

# REP-019 — Chrome DevTools MCP e higiene DEC-136

## Contexto da rodada

REQ-100 / [BATCH-102](../../implementation/batch-102.md) em `conn2flow-ai-workspace`, raiz `C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace`. Categoria B, topologia dupla e autonomia supervisionada.

## Dificuldades e atritos

O servidor MCP 1.14.0 encerrou a conexão ao receber `noUsageStatistics` em JSON. O modo `--apply` do rollout realiza push e a simulação cria worktrees. No rollout local, aliases fora da seleção coexistiam com suas versões novas em Lumix e Nexus, bloqueando a auditoria inicial. A REQ-311 abriu no Core entre o inventário e o rollout.

## Lacunas nas skills

A skill de inspeção descrevia a versão 1.10.1. A governança multilíngue descrevia a simulação e a publicação, enquanto a rodada exigia alterações locais revisáveis. A higiene de tarefas também exigiu conferir referências de código, pois o Hub e o probe da extensão liam registros já concluídos.

## Soluções verificadas

`usageStatistics: false` habilitou o handshake na versão 1.14.0 mantendo o opt-out. O modo `--local` checou a limpeza de cada checkout e o sincronizador limitou o bloqueio por aliases aos nomes selecionados em uma execução seletiva. Cinco satélites foram atualizados, incluindo o Core após sua árvore ficar limpa. Dois checkouts com trabalho local foram pulados. O gate Python revelou expectativas fixas para o catálogo anterior. O teste agora confere cada receita nos cinco kits e calcula a contagem a partir dos arquivos esperados. A suíte final passou 223/223 com 96,22% de cobertura. O Hub passou a localizar registros já arquivados e o probe da extensão verificou a integridade do vínculo entre a tarefa REQ-041 e o recibo BATCH-043.

O filtro de status do Core arquivou os dois registros homologados elegíveis e preservou os relatórios com outros estados. O `mdd compact` fechou a janela dos relatórios com o original e a síntese do REP-003. A verificação final encontrou zero links órfãos e retornou `healthy: true`.

## Aprendizados para a matriz

Registrar na governança multilíngue quando usar o rollout local para revisão supervisionada e quando usar o modo de publicação. Ao especificar ajustes de um MCP, listar as chaves JSON separadamente dos flags de CLI e verificar `initialize` com a configuração que será entregue.
