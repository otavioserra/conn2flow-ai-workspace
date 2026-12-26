---
id: "REP-046"
title: "Onda 15 · Quadro Kanban Visual MDD na extensão VS Code 1.3.0"
status: "ready-for-review"
date: "2026-12-26"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "REQ-166 a 169 executadas e revisadas. Quadro Kanban somente leitura na extensão 1.3.0, com CIs verdes. Falta homologar."
summary_medium: "Retorno das REQ-166 a REQ-169 a Otávio e ao Arquiteto Master.\nA matriz está publicada com Node CI 11/11 e MDD Python 4/4 verdes; a extensão 1.3.0 traz o Quadro Kanban MDD somente leitura.\nFaltam as decisões da seção 2 e a homologação, exclusiva de Otávio."
request: "REQ-166, REQ-167, REQ-168, REQ-169"
batch: "BATCH-168, BATCH-169, BATCH-170, BATCH-171"
---

# Onda 15 · Quadro Kanban Visual MDD

Projeto conn2flow-ai-workspace, branch main, topologia dupla com revisão independente, autonomia autonomo_monitorado, categoria B, somente a matriz. Execução em 26/12/2026, a partir de `7fe3709`. Sem deploy.

Links: [guia da onda](../human-requests/onda-15-kanban-visual-mdd-vscode/README.md) · lotes [168](../implementation/onda-15-kanban-visual-mdd-vscode/batch-168.md), [169](../implementation/onda-15-kanban-visual-mdd-vscode/batch-169.md), [170](../implementation/onda-15-kanban-visual-mdd-vscode/batch-170.md) e [171](../implementation/onda-15-kanban-visual-mdd-vscode/batch-171.md) · [DEC-014](../decisions/DECISION-LOG.md)

## 1. Resultado

A matriz está publicada com as CIs verdes, e nenhum parecer tem impedimento. A extensão passa à versão 1.3.0, com o Quadro Kanban MDD somente leitura. O painel **não foi aberto dentro do VS Code real**.

| Requisição | O que passa a valer | Parecer |
| --- | --- | --- |
| [REQ-166](../human-requests/onda-15-kanban-visual-mdd-vscode/req-166.md) · Política e gerenciador | `kanbanBoardPolicy.ts`, puro e sem imports; `kanbanBoardManager.ts`, que roda o `mdd` sem shell e só abre caminho real contido em `memory/` e terminado em `.md`; testes | Favorável após correções |
| [REQ-167](../human-requests/onda-15-kanban-visual-mdd-vscode/req-167.md) · Envelope `board-v1` | Campos opcionais e aditivos `read_status`, `warnings` e `projects[].root` em `mdd-board/v1`. No Hub (`mdd-board-query/v1`), `warnings_total` e `warnings_truncated`, com avisos limitados a 100 itens e a um quarto do orçamento de bytes | Favorável após correção |
| [REQ-168](../human-requests/onda-15-kanban-visual-mdd-vscode/req-168.md) · Micro-ajustes | Destino local (`memory/PENDENCIAS-HUMANAS.md` do próprio projeto) nas três skills em PT e EN; sync só na matriz; trava `--reexecutar-migracao-historica` em `req077-governance.py`, que sai com código 2 antes de qualquer leitura ou escrita | Favorável com ressalvas menores, corrigidas |
| [REQ-169](../human-requests/onda-15-kanban-visual-mdd-vscode/req-169.md) · Webview e versão 1.3.0 | `kanbanBoardPanel.ts` e o comando `conn2flow.mdd.openKanbanBoard` na árvore do MDD Hub, em PT-BR e EN; catálogo DevTools e `public-facts.cjs` em dia | Favorável após correções |

**O Quadro Kanban:** somente leitura, com CSP `default-src 'none'` e nonce, escape de todo dado e mensagens em lista fechada (`refresh`, `open` e `copyPrompt`, as duas últimas só com o `cardId`). Tem faixa de Pendências, avisos de leitura parcial ou desconhecida, de itens descartados e de projetos deixados de fora, e filtro que separa alerta de governança de qualquer alerta.

### Critérios de aceite

| Critério | Situação |
| --- | --- |
| **REQ-166** · Política, gerenciador, testes e CI | Cumprido |
| **REQ-167** · Contrato sem quebra, `dist/` sem divergência e CIs | Cumprido, com as mudanças de comportamento da seção 2 a homologar |
| **REQ-168** · Skills, trava e CIs | Cumprido |
| **REQ-169** · Painel, comando, pacote, `public-facts` e CIs | Cumprido nos testes automatizados. O uso no VS Code e os temas não foram conferidos em janela real |
| **Todas** · Homologação | Aberta, exclusiva de Otávio |

## 2. Decisões pedidas ao Arquiteto Master e a Otávio

1. **O `conn2flow-home` recusa o catálogo 1.3.0.** `VERSAO_EXTENSAO_ESPERADA = '1.2.4'`: ao importar, ele passa de 15 para 0 ações disponíveis.
2. **Incluir `scripts/skills/req077-governance.py` nos filtros `paths` da Node CI.**
3. **`generate-skills-index.cjs` grava o índice mesmo com `--help`.**
4. **O item K0.12 do ARCH-020** (resposta comum para indisponível, negado e leitura anterior) não foi tratado.
5. **`projects[].alerts` do Hub segue sem limite.**
6. **Toda requisição que criar um `*Policy.ts` deve incluir `tools/devtools-catalog` no escopo.**
7. **O foco não é restaurado depois de "Atualizar";** só a rolagem.
8. **Quando nenhum projeto tem `memory/` pronta, o erro não lista os projetos pulados.**
9. **Falso positivo conservador:** requisição com status não reconhecido (por exemplo, `merged-to-main`) gera prompt para o Arquiteto.
10. **Rollout das skills aos satélites** fica para a próxima onda.

**Mudanças de comportamento da REQ-167 a homologar:** o `mdd board` sai com código 0 em leitura parcial; a raiz aparece só como `path_index`; o Hub recusa envelope malformado.

## 3. Evidências de teste

Preflight (FEAT-028) das quatro requisições: saída 0, sem erros, avisos ou falhas de leitura.

Na CI, sobre `5244bb4`, a suíte da extensão teve (aprovados/falhas/pulados):

| Sistema | Resultado |
| --- | --- |
| Windows | 510/0/4 |
| Ubuntu | 503/0/7 |

No Ubuntu, os testes de `kanbanBoardPolicy`, `kanbanBoardManager` e `kanbanBoardPanel` rodaram todos, sem nenhum pulado, inclusive os de link simbólico e o de ponta a ponta com o `mdd-client`. Os 7 pulados são de outras áreas.

Execuções locais no Windows, com Node 22:

| Verificação | Resultado |
| --- | --- |
| Extensão VS Code (REQ-169) | 514 testes: 510 aprovados, 0 falhas, 4 pulados |
| `pytest` do `mdd-client` (REQ-167) | 1393 aprovados, 1 pulado, cobertura de 96,91% |
| `ruff` | 0 |
| MCP Hub | 299/299, `dist/` sem divergência |
| Skills da matriz (REQ-168) | 0 divergentes, 0 acima do limite, `mdd eval` aprovado |
| Skills dos satélites | inalteradas, por SHA-256 de 3.017 arquivos |
| `public-facts.cjs` | 0 falhas |
| Mutações no painel, no gerenciador e na política | 16 de 16 detectadas |

**Pacote:** `vscode-extension/conn2flow-tools-1.3.0.vsix`, 338.111 bytes, 124 arquivos, SHA-256 `4269b1a0e1c648944d5df8509a74d7c172bdd8c56ae554f7d6f9cdd4a68f4623`. Não é versionado (`*.vsix` no `.gitignore`), como os anteriores, que seguem intactos.

### Achados da revisão e desvios

| Onde | O que houve | Situação |
| --- | --- | --- |
| REQ-166, revisão | O prompt de um clique mandava executar lote com requisição não aprovada | Corrigido: agora vai ao Arquiteto, inclusive no lote sem requisição vinculada |
| REQ-167, revisão | Avisos sem limite derrubavam a consulta do Hub a partir de cerca de 700 | Corrigido |
| REQ-168, revisão | Ressalvas menores em `POLITICAS.md` e no README do Hub | Corrigidas |
| REQ-169, revisão | Projeto sem `memory/` sumia sem aviso; README e guias não citavam o quadro | Corrigidos |
| Etapa 1, desvio | `tools/devtools-catalog` teve de ser regenerado já na Etapa 1, com `kanbanBoardPolicy` como portável; sem isso a Node CI falharia | Incorporado |

**Equipe:** subagentes nativos, sem redelegação e com no máximo quatro ao mesmo tempo; executores em Opus e operacional em Sonnet, em esforço médio.

## 4. Limites conhecidos e o que não foi testado

- **Painel no VS Code:** não foi instalado nem aberto em janela real; só em Chromium headless. Os temas foram simulados no navegador.
- **Ubuntu:** só pela CI.
- **Falha local de ambiente:** com o Node 22 obtido por `npx`, `check-pre-tool-guard.test` reprova um caso. Repete-se no HEAD limpo e passa com o `node.exe` 22 direto.
- **Durante a onda:** um revisor rodou `generate-skills-index.cjs --help`, que regravou o índice com conteúdo idêntico, sem diferença no Git. Outro revisor travou em trabalho de segundo plano, e a segunda revisão da REQ-169 foi refeita por um revisor novo.
- **Satélites:** não receberam as skills desta onda.

## 5. Encaminhamentos

- **Home:** atualizar `VERSAO_EXTENSAO_ESPERADA` e a cópia do schema, para mostrar a leitura parcial.
- **Satélites:** levar os textos da REQ-168 no próximo rollout.

## 6. Publicação e CIs

| Commit na `main` da matriz | Conteúdo |
| --- | --- |
| `b3afcd2` | Abertura da onda |
| `8551708` | REQ-166 |
| `f569444` | REQ-167 |
| `870d350` | REQ-168; fim da Etapa 1 |
| `5244bb441e073a9696b463198657a222814ba1dc` | REQ-169, 45 arquivos. Último commit que dispara as CIs |

- **Etapa 1, em `870d350`:** [Node CI 51958190443](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51958190443), 11 de 11 jobs, e [MDD Python 51958190469](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51958190469), 4 de 4.
- **Etapa 2, em `5244bb4`:** [Node CI 51994754356](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51994754356), 11 de 11 jobs, e [MDD Python 51994754280](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51994754280), 4 de 4.
- **Fechamento:** este commit, que traz o relatório, só altera documentos em `memory/`, fora dos caminhos que as CIs observam, e não dispara CI. Valem as execuções de `5244bb4`.

## 7. Roteiro de testes manuais para Otávio

Os blocos são de PowerShell e não fazem deploy. Os passos 2 a 4 não foram executados por nós. Se algo sair diferente do esperado, pare e anote. Comece nesta pasta:

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
```

**1. Verificadores (todas).**

```powershell
node scripts/docs/public-facts.cjs
node scripts/tests/check-agent-rules.cjs
```

Esperado: `50 skills · extension 1.3.0 · 14 kits · 0 failure(s)`, e o segundo sem erro.

**2. Instalar a extensão 1.3.0 (REQ-169).**

```powershell
code --install-extension .\vscode-extension\conn2flow-tools-1.3.0.vsix
```

Recarregue a janela. O pacote só existe no disco da matriz.

**3. Quadro Kanban (REQ-166, 167 e 169).** Abra o quadro pela árvore do MDD Hub e pela paleta. Esperado: seis colunas; filtros de projeto, busca e alertas funcionando; clique no card abrindo o `.md`; faixa de Pendências e avisos de leitura visíveis quando houver. Confira os temas claro, escuro e de alto contraste, o painel estreito e a navegação por teclado.

**4. Prompt de um clique (REQ-166).** Use "Copiar Prompt" em um lote aprovado e em um não aprovado e cole em um agente. Esperado: o primeiro vai ao Executor; o segundo, ao Arquiteto.

**5. Skills e trava (REQ-168).** Confira o destino local nas três skills. Para a trava, leia o topo de `scripts/skills/req077-governance.py`; não passe `--reexecutar-migracao-historica`.

## 8. Homologação

Exclusivamente de Otávio. Nenhuma foi feita. A fila está no tema 8 de `por-tema/`, no `conn2flow-site`, e em [PENDENCIAS-HUMANAS.md](../PENDENCIAS-HUMANAS.md).

| Requisição | Passos do roteiro | Situação |
| --- | --- | --- |
| REQ-166 · Política e prompt | 3 e 4 | Pendente |
| REQ-167 · Envelope de leitura | 3 | Pendente |
| REQ-168 · Skills e trava | 1 e 5 | Pendente |
| REQ-169 · Webview e 1.3.0 | 2 e 3 | Pendente |
