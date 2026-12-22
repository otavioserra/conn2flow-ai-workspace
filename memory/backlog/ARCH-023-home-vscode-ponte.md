---
id: "ARCH-023"
title: "Home e extensão VS Code com serviços e telas compartilháveis"
status: "ICEBOX"
date: "2026-12-14"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Avaliar a extensão como ponte para serviços comuns e medir o reaproveitamento de interface com o Home."
summary_medium: "Avaliar a extensão como ponte para serviços comuns e medir o reaproveitamento de interface com o Home.\nDiretriz de Otávio para planejamento posterior, sem despacho ou autorização de implementação."
---

# ARCH-023 · Home e extensão VS Code com serviços e telas compartilháveis

Estudo futuro do workspace. Sem alterar a onda do Home ou decidir pela substituição da extensão. Usar o [catálogo DevTools](../implementation/devtools/batch-113.md), [ARCH-014](ARCH-014-vscode-extension-mdd-client-hub-integration.md), [ARCH-020](ARCH-020-mdd-visual-kanban-crm-memory-board-and-batch-dispatch.md) e a comparação Edge/Tauri prevista em conn2flow-home FEAT-HOME-023.

## Hipótese e alternativas

Compartilhar primeiro contratos de comandos, leitura de memória, estados, eventos e recibos sobre o Client e o Hub existentes. Preservar a separação entre consulta e execução. Manter adaptadores pequenos para contexto do editor, arquivos e navegação no VS Code e para capacidades desktop no Home. Verificar o controlador já existente no Home antes de introduzir serviço ou runtime. Não exigir Rust no editor nem presumir que Webview e Tauri aceitam o mesmo pacote.

Comparar três opções com o mesmo cenário. A primeira reaproveita serviços com telas independentes. A segunda compartilha componentes web e adapta transporte, tema e permissões por cliente. A terceira usa a extensão como ponte que abre o Home. Avaliar experiência sem Home instalado, offline, atualização independente e falha do serviço. Nenhum dos clientes deve duplicar uma operação iniciada pelo outro.

## Primeiro experimento sugerido

Quadro MDD somente leitura em dados sintéticos com os mesmos projetos, estados e tentativas. Comparar navegador, Webview do VS Code e desktop quando disponível. Medir tempo de abertura, memória, código duplicado, acessibilidade, navegação, isolamento entre projetos e comportamento desconectado. Validar mensagens na fronteira do host e restringir acesso a arquivos, rede e processos. Produzir matriz de decisão e plano de compatibilidade antes de escolher. Fase seguinte poderá simular execução web e local, reconexão e recibos idempotentes. Coordenar qualquer mudança no Home com seu Master em requisição própria.
