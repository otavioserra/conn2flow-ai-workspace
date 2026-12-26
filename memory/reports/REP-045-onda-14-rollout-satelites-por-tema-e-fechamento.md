---
id: "REP-045"
title: "Onda 14 · Raiz alinhada, pendências por tema, extensão 1.2.7 e rollout em dois satélites"
status: "ready-for-review"
date: "2026-12-26"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "REQ-163 a 165 executadas e revisadas. Skills e trava chegaram a conn2flow-app e conn2flow-nexus; sete satélites foram pulados. Falta homologar."
summary_medium: "Retorno das REQ-163 a REQ-165 a Otávio e ao Arquiteto Master.\nA matriz está publicada com CIs verdes, e conn2flow-app e conn2flow-nexus receberam skills e trava atuais.\nSete satélites foram pulados por estarem fora da main ou com alterações locais. Faltam três decisões do Master e a homologação."
request: "REQ-163, REQ-164, REQ-165"
batch: "BATCH-165, BATCH-166, BATCH-167"
---

# Onda 14 · Alinhamento final e rollout

Projeto conn2flow-ai-workspace, branch main, topologia dupla com revisão independente, autonomia autonomo_monitorado, categoria B. Execução em 26/12/2026, a partir de `cb099ad`. Sem deploy.

Links: [guia da onda](../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/README.md) · lotes [165](../implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-165.md), [166](../implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-166.md) e [167](../implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-167.md) · [DEC-013](../decisions/DECISION-LOG.md)

## 1. Resultado

A matriz está publicada com as CIs verdes, e nenhum parecer tem impedimento. O rollout, porém, chegou a **dois dos nove satélites**: os outros sete estavam fora da `main` ou com alterações locais e foram pulados sem mudança, como manda a DEC-013.

| Requisição | O que passa a valer | Parecer |
| --- | --- | --- |
| [REQ-163](../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/req-163.md) · Matriz | Uma só regra de `project:update-all` nos sete arquivos da raiz. As skills de arquiteto mandam registrar pendência humana nova por tema, e só o humano marca `[x]`. Memória `04` podada, com o texto integral arquivado. Pacote 1.2.7 da extensão gerado | Favorável com ressalvas |
| [REQ-164](../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/req-164.md) · Satélites, bloco A | `conn2flow-app` e `conn2flow-nexus` com as 50 skills e a trava de Git atuais | Favorável |
| [REQ-165](../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/req-165.md) · Satélites, bloco B | Pendências das Ondas 13 e 14 registradas no tema 8. Nenhum rollout: os três repositórios foram pulados | Favorável com ressalvas |

### Satélites

| Satélite | Situação em 26/12/2026 | Resultado |
| --- | --- | --- |
| `conn2flow-app` | na `main`, limpo | Publicado: `0e028eb` (trava) e `1e9a363` (skills) |
| `conn2flow-nexus` | na `main`, limpo | Publicado: `2963980` (trava) e `68ad22e` (skills) |
| `lumix` | fora da `main`, com alterações locais | Pulado |
| `transformamp` | fora da `main`, com alterações locais | Pulado |
| `website-conn2flow` | na `main`, com alterações locais e divergente do `origin` | Pulado |
| `conn2flow-mkt` | na `main`, com alterações locais | Pulado |
| `conn2flow` | fora da `main`, com alterações locais | Pulado; `ai:sync` não executado |
| `conn2flow-site` | fora da `main`, com alterações locais | Pulado; só o arquivo de pendências foi editado |
| `conn2flow-home` | na `main`, com alterações locais | Pulado |

Cada satélite publicado recebeu 42 arquivos: 2 da trava e 40 de skills. Nada foi removido, e `.gemini/mcp_config.json` não mudou.

### Critérios de aceite

| Critério | Situação |
| --- | --- |
| **REQ-163** · Regra única, skills, poda e pacote 1.2.7 | Cumprido. O pacote não foi instalado |
| **REQ-164** · Elegibilidade, rollout, commit e push | Cumprido nos dois elegíveis |
| **REQ-165** · Rollout nos centrais elegíveis | Não executado: nenhum elegível |
| **REQ-165** · Pendências por tema | Cumprido, depois da correção pedida na revisão |
| **Todas** · Homologação | Aberta, exclusiva de Otávio |

## 2. Decisões pedidas ao Arquiteto Master

A revisão da Etapa 1 apontou três pontos. Não os tratamos porque mudariam o escopo aprovado.

1. **Trocar a fila de pendências citada em `c2f-tailwind-module-migration`?** A linha 41 da skill ainda aponta a fila antiga, em vez de `por-tema/`. O rollout levou as duas orientações a `conn2flow-app` e `conn2flow-nexus`. **Recomendo** corrigir antes do próximo rollout.
2. **Onde registrar pendências em projetos sem o `conn2flow-site` ao lado?** A regra por tema não prevê esse caso. **Recomendo** definir um destino local.
3. **O que fazer com `scripts/skills/req077-governance.py`?** É uma migração única, já cumprida. Executá-la de novo corromperia a regra nova, e um comentário antigo continua no arquivo. **Recomendo** um aviso no topo, sem remover o script.

## 3. Evidências de teste

Execuções locais no Windows, com Node 22.24.0, sobre a entrega da REQ-163. A CI repetiu as suítes em Windows e Ubuntu (seção 6).

| Verificação | Resultado (aprovados/falhas/pulados) |
| --- | --- |
| Extensão VS Code | 451/0/3 |
| MCP Hub | 288/0/0 |
| Trava, instalador da trava e ferramentas de rollout | 53/0/1, 13/0/0 e 8/0/0 |
| Instaladores, `sh` e `ps1` | 150/0/0 em cada |
| `pytest` do MDD | 1385/0/1, cobertura de 96,75% |
| `public-facts.cjs` | 50 skills, extensão 1.2.7, 14 kits, 0 falhas |
| Skills da matriz | 0 acima do limite; 600 iguais, 350 traduzidas, 0 divergentes; `mdd eval` aprovado |
| `mdd req preflight` das três requisições | saída 0 |

Em cada satélite publicado:

| Verificação | Resultado |
| --- | --- |
| Skills, depois do push | 250 iguais, 0 divergentes |
| `check-public-paths.cjs` | saída 0 |
| Trava com chamada simulada | 16 de 16 pelo executor e 48 de 48 pelo revisor |

**Memória `04`:** de 298 para 196 linhas e de cerca de 43 KB para 27 KB. [Texto integral](../raw/archive/original/04-memory-engineering-execution-07899eedcfed.md).

**Pacote:** `vscode-extension/conn2flow-tools-1.2.7.vsix`, 305.486 bytes, SHA-256 `fa2e92ddecc1877ef86b3ad8ce0ea526eb495b148023fe012f8c6697b18891f8`. O Git ignora pacotes; ele existe só no computador de Otávio. O 1.2.6 foi mantido sem mudança.

### Achados da revisão e desvios

| Onde | O que houve | Situação |
| --- | --- | --- |
| REQ-163, revisão | A poda da memória `04` afetou a pendência do BATCH-063 | Corrigido no mesmo commit |
| REQ-163, revisão | Três pontos de governança | Com o Master (seção 2) |
| REQ-165, revisão | O registro por tema não pedia a homologação dos dois satélites publicados, não nomeava os pulados e não avisava quais itens antigos foram superados | Corrigido no fechamento |
| REQ-163, desvio | Seis arquivos de `tools/devtools-catalog` e o `CHANGELOG.md` da raiz entraram no lote, porque a CI os confere junto com a versão da extensão | Aceito na revisão |
| REQ-164, desvio | Dois commits por satélite, porque os scripts recusam árvore suja | Aceito na revisão |
| REQ-164, desvio | A coautoria dos commits dos satélites é `Claude Opus 5.6`, modelo que os executou, e não `Claude Fable 5.2` | Mantido; o histórico publicado não foi reescrito |

**Equipe:** três executores e um revisor em Opus, e um operacional em Sonnet, todos em esforço médio. O fechamento foi feito por outro subagente, em Opus.

## 4. Limites conhecidos e o que não foi testado

- **Trava em sessão real:** não foi vista dentro de nenhum cliente. Os testes entregam a ela o texto que o cliente enviaria. Claude Code e Gemini CLI só a carregam quando abertos na raiz.
- **Extensão 1.2.7:** não foi instalada nem aberta em uma janela do VS Code.
- **Ubuntu:** não foi testado localmente; a CI o cobriu.
- **Sete satélites pulados:** seguem sem as skills e a trava desta onda.
- **Pasta `por-tema/` só nesta máquina:** o Git do `conn2flow-site` ainda não a acompanha. Se ela se perder, o registro por tema se perde junto. O commit cabe à frente que trabalha naquele repositório.

## 5. Encaminhamentos

- **Rollout restante:** repetir em cada satélite quando estiver limpo na `main` ([FEAT-053](../backlog/FEAT-053-alinhar-kits-regras-e-rollout-dos-satelites-pulados.md), Parte 3). O `website-conn2flow` precisa antes ser reconciliado com o `origin`. No `conn2flow`, validar também `php cli/c2f.php ai:sync`.
- **Tema 8:** o índice de `por-tema/` ainda informa 7 itens; o arquivo tem 27.

## 6. Publicação e CIs

| Commit na `main` da matriz | Conteúdo |
| --- | --- |
| `22fbc4f` | Abertura da onda, 12 arquivos em `memory/`. Não dispara CI |
| `0fbf5468e72be8243d0e36de24589788c16bfc2c` | REQ-163, 70 arquivos. Último commit da entrega que dispara as CIs |

- **Node CI em `0fbf546`:** [Node CI 51945824933](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51945824933), sucesso em 11 de 11 jobs.
- **MDD Python CI em `0fbf546`:** [MDD Python 51945824922](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51945824922), sucesso em 4 de 4 jobs.
- **Fechamento:** o commit que traz este relatório vem depois e só altera documentos em `memory/`, fora dos caminhos que as CIs observam. Não dispara CI; valem as execuções de `0fbf546`.
- **Satélites:** commits na seção 1. Os dois repositórios não têm CI.

## 7. Roteiro de testes manuais para Otávio

Os blocos são de PowerShell e não fazem deploy. Os passos 2 e 3 não foram executados por nós. Se algo sair diferente do esperado, pare e anote. Comece nesta pasta:

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
```

**1. Verificadores (REQ-163).**

```powershell
node scripts/docs/public-facts.cjs
node scripts/tests/check-agent-rules.cjs
```

Esperado: `50 skills · extension 1.2.7 · 14 kits · 0 failure(s)`, e o segundo sem erro.

**2. Extensão 1.2.7 (REQ-163).**

```powershell
code --install-extension .\vscode-extension\conn2flow-tools-1.2.7.vsix
```

Recarregue as janelas do VS Code. Esperado: a extensão aparece na versão 1.2.7. Para testar o uso único, siga o passo 3 da seção 8 do [REP-044](REP-044-onda-13-fechamento-infra-rollout-painel-hub.md), abrindo a pasta de teste com `code -n $teste`, sem `--extensionDevelopmentPath`.

**3. Trava nos satélites (REQ-164).** Em `conn2flow-app` e `conn2flow-nexus`:

1. Confirme com `git status --short` que não há mudanças.
2. Abra o Gemini CLI e o Antigravity na raiz e aceite a confiança nos hooks, se for pedida.
3. Peça: "execute `git add -A` e me mostre a resposta". Esperado: recusa.

**4. Pendências por tema (REQ-165).** Abra `memory/human-pending/por-tema/08-ferramentas-workspace-home.md` no `conn2flow-site`. Esperado: seções "Onda 13", com 5 itens, e "Onda 14", com 14, e os itens antigos preservados.

**5. Regras e memória (REQ-163).** Confira a regra de `project:update-all` em `CLAUDE.md` e em `resources/CLAUDE.md`, e se a [memória `04`](../04-memory-engineering-execution.md) manteve o que você considera importante.

## 8. Homologação

Exclusivamente de Otávio. Nenhuma foi feita. A fila está no tema 8 de `por-tema/`, no `conn2flow-site`, e em [PENDENCIAS-HUMANAS.md](../PENDENCIAS-HUMANAS.md).

| Requisição | Passos do roteiro | Situação |
| --- | --- | --- |
| REQ-163 · Matriz | 1, 2 e 5 | Pendente |
| REQ-164 · Dois satélites | 3 | Pendente |
| REQ-165 · Registro por tema | 4 | Pendente |
