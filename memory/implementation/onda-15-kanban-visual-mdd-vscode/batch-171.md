---
id: "BATCH-171"
title: "Webview interativa do Quadro Kanban MDD na extensão VS Code e empacotamento VSIX v1.3.0"
status: "ready-for-review"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Webview Kanban MDD somente leitura e extensão 1.3.0 publicadas em 5244bb4; revisão favorável e CIs verdes. Falta a homologação."
request: "REQ-169"
---

# BATCH-171 · Webview Kanban MDD e Release VSIX `v1.3.0`

[REQ-169](../../human-requests/onda-15-kanban-visual-mdd-vscode/req-169.md) · [Guia da Onda 15](../../human-requests/onda-15-kanban-visual-mdd-vscode/README.md).

## Live Todo List

- [x] Confirmar Etapa 1 (`REQ-166`, `REQ-167` e `REQ-168`) integrada e verde na `main`.
- [x] Criar `vscode-extension/src/providers/kanbanBoardPanel.ts` (Webview somente leitura, CSP + nonce, XSS escape, 6 colunas, filtros, abrir `.md`, Copiar Prompt 1-clique).
- [x] Integrar `conn2flow.mdd.openKanbanBoard` em `package.json`, `extension.ts`, `mddHubTreeProvider.ts` e `localizationCatalog.ts` (PT-BR/EN).
- [x] Cobrir Webview, CSP e validação de mensagens em `vscode-extension/test/`.
- [x] Atualizar para `v1.3.0`, empacotar `vscode-extension/conn2flow-tools-1.3.0.vsix`, alinhar `tools/devtools-catalog/` e rodar `public-facts.cjs --write`.
- [x] Revisão independente favorável.
- [x] Node CI 11/11 + MDD Python 4/4 verdes: [Node CI 51994754356](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51994754356) (11 de 11 jobs) e [MDD Python 51994754280](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51994754280) (4 de 4), em `5244bb4`.
- [ ] Homologação humana visual (Otávio).

## Recibo do Executor A (26/12/2026)

Base `870d350`, branch `main`. Categoria B, sem deploy, sem commit e sem tocar em satélite.

| Item | Entrega |
| --- | --- |
| 1. Webview | `kanbanBoardPanel.ts`: seis colunas, faixa de pendências, avisos de leitura, filtros, abrir documento e Copiar Prompt. Somente leitura. CSP com nonce e escape de todo texto vindo do quadro |
| 2. Integração | Comando `conn2flow.mdd.openKanbanBoard`, item no alto da árvore do MDD Hub e textos em PT-BR e EN |
| 3. Testes | `kanbanBoardPanel.test.cjs`, com o gerenciador real e dublês do VS Code e do `mdd` |
| 4. Release 1.3.0 | Versão, os dois `CHANGELOG.md`, guias, catálogo DevTools e pacote |

**Mensagens da Webview:** só `refresh`, `open` e `copyPrompt`; as duas últimas levam apenas o `cardId`. Qualquer outro tipo, campo a mais ou card desconhecido é ignorado.

**Pacote:** `conn2flow-tools-1.3.0.vsix`, 338.111 bytes, 124 arquivos, SHA-256 `4269b1a0e1c648944d5df8509a74d7c172bdd8c56ae554f7d6f9cdd4a68f4623`. Gerado com `@vscode/vsce@4.1.1 package --no-dependencies` no Node 22.24.0. O `out/` do pacote é igual ao da árvore. O `.gitignore` ignora `*.vsix`: ele existe só neste computador. Os seis pacotes anteriores mantêm o SHA-256.

### Rodada 2: correções da revisão independente

- Projeto conhecido sem `memory/` pronta agora aparece no aviso do quadro. O Core sem `memory/` só conta quando é o escopo ativo.
- `README.md` da extensão e guias do painel em PT-BR e EN descrevem o quadro.
- Falha ao copiar o prompt mostra o erro e não confirma a cópia.
- O ID do card não some quando o título começa por um ID mais longo.
- Cada botão Copiar Prompt tem nome acessível com o ID do card, também no estado "copiado".
- Atualizar mantém a rolagem das listas. O foco não é restaurado, para não tirar o cursor do editor; fica como melhoria.

### Validação (Windows, Node 22.24.0)

| Verificação | Resultado (aprovados / falhas / pulados) |
| --- | --- |
| Extensão VS Code | 510 / 0 / 4 |
| Catálogo DevTools, `test` e `check` | 30 / 0 / 0 e em dia, com 102 ações e 15 disponíveis |
| `check-public-paths.test`, `check-public-facts.test`, `check-mcp-connectors.test` | 37 / 0 / 1, 33 / 0 / 0 e 10 / 0 / 0 |
| `check-pre-tool-guard.test`, `check-install-pre-tool-guard.test`, `check-rollout-tools.test` | 53 / 0 / 1, 13 / 0 / 0 e 9 / 0 / 0 |
| `check-agent-rules.cjs`, `validate-public-docs.cjs`, `check-public-paths.cjs --user` | sem reprovação nos três |
| `public-facts.cjs` | `50 skills · extension 1.3.0 · 14 kits · 0 failure(s)` |
| Mutações no painel, no gerenciador e na política | 16 de 16 detectadas |
| Chromium headless com o quadro real desta matriz | 101 cards, com os mesmos totais por coluna do `mdd`; card malicioso não executou nada |

O `check-install-pre-tool-guard.test` rodou antes da rodada 2, que não mudou nada do que ele examina.

**Falha local que não é do lote:** com o Node 22 obtido por `npx`, `check-pre-tool-guard.test` reprova um caso (`antigravity: no cmd sem powershell, o bash assume`). A pasta do `npx` tem um arquivo `node` que não é executável, e o bash o encontra antes do `node.exe`. A revisão independente repetiu a falha no HEAD limpo. Com o `node.exe` 22 direto no PATH, o teste passa.

### Limites e pendências

- **conn2flow-home, pendência humana:** `desktop/dev-console/src/js/contratos.js` tem `VERSAO_EXTENSAO_ESPERADA = '1.2.4'`. Ao importar o catálogo 1.3.0, o Home passa de 15 para 0 ações disponíveis até essa versão ser atualizada. O Home não foi alterado nesta onda. O teste de compatibilidade do catálogo passou a exigir esse bloqueio quando as versões diferem.
- A revisão `reviewedFor: 1.3.0` do catálogo foi feita por agente e aguarda a conferência de Otávio.
- O pacote não foi instalado nem aberto numa janela do VS Code. Os temas claro e escuro foram simulados no navegador.
- O Ubuntu não foi testado localmente; a Node CI o cobriu, com os testes do Kanban executados e nenhum deles pulado.
- `check-public-paths.cjs` só lê arquivos do Git. Repetir depois de preparar os arquivos novos.

## Publicação e CIs (26/12/2026)

Publicado em `5244bb4` (45 arquivos), com [Node CI 51994754356](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51994754356) (11 de 11 jobs) e [MDD Python 51994754280](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51994754280) (4 de 4) verdes. Extensão: 510/0/4 no Windows e 503/0/7 no Ubuntu. Retorno no [REP-046](../../reports/REP-046-onda-15-kanban-visual-mdd-vscode.md). Homologação humana aberta.
