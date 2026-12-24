---
id: "BATCH-152"
title: "Consertar verificadores na Node CI, alinhar backlog/VALIDATION-CHECKLIST e blindar mdd req preflight"
status: "ready-for-review"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Itens da REQ-150 executados, com os guias públicos corrigidos para 50 skills. Revisão favorável com ressalvas e CIs verdes; falta a homologação."
request: "REQ-150"
---

# BATCH-152 · Verificadores na Node CI, higiene de backlog/checklist e `mdd req preflight`

[REQ-150](../../human-requests/onda-10-painel-hub-hooks-windows-ci/req-150.md) · [Guia da Onda 10](../../human-requests/onda-10-painel-hub-hooks-windows-ci/README.md).

## Live Todo List

- [x] Confirmar base da Onda 10 após commit de abertura (Fase 0): `cbe64a6`.
- [x] Corrigir `scripts/docs/validate-public-docs.cjs` (50 skills) e `scripts/tests/check-installers-memory.cjs` (kit Claude) e plugá-los em `.github/workflows/node-ci.yml`.
- [x] Corrigir os guias de `docs/` que o verificador reprovava (extensão de escopo, abaixo).
- [x] Atualizar `memory/process/01-WORKFLOW.md` (checagem de pacotes/tamanho na CI).
- [x] Alinhar o frontmatter YAML (`status: "APPROVED"`) dos 8 arquivos `FEAT-*` no backlog.
- [x] Arquivar em `memory/validation/archive/` apenas itens já homologados de `memory/validation/VALIDATION-CHECKLIST.md`.
- [x] Blindar `mdd req preflight` contra símbolos incomuns no Windows com teste unitário em `tools/mdd-client/tests/`.
- [x] Revisão independente favorável, com ressalvas, na rodada 2.
- [x] Commit `7f59e8a`, com CIs verdes: [Node CI 51682787461](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51682787461) e [MDD Python 51682787419](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51682787419).
- [ ] Homologação humana (Otávio).

## Execução, 24/12/2026

### Decisões

- **Contagem de skills**: o total vem de `.gemini/skills/`, sem número fixo. O verificador reprova guia público que declare outro total (regra ajustada na rodada 2) e toda seção do catálogo cujo número não bata com as linhas listadas.
- **Falso positivo do kit Claude**: a busca cortava `$env:` e procurava uma pasta `CLAUDE_PROJECT_DIR/`. Agora só as formas exatas de `CLAUDE_PROJECT_DIR` valem como raiz do projeto. Antes, qualquer nome de variável era aceito.
- **`.agents/hooks.json`** entrou na conferência dos hooks instalados.
- **Ubuntu com `sh`, sem `pwsh`**: os `.ps1` são para o Windows PowerShell; o `pwsh` do Ubuntu provaria um ambiente que os kits não prometem. Sem `--shell`, fora do Windows só os `.sh` rodam, com aviso na saída.
- **Job `installers` separado**: no Windows a rodada inteira levou 24 minutos, acima do limite de 20. São 5 execuções em paralelo (Ubuntu `sh`; Windows `ps1` e `sh`, cada um com matriz e complementares), sem amostragem nos 7 kits. O `validate-public-docs` ficou no `scripts-tests`.
- **Gatilhos**: não entram `CURRENT.md`, `BACKLOG-INDEX.md`, `memory/index.md` e os índices de `inbox/feedback` e `learnings`. Mudam em todo fechamento e só quebrariam um link se saíssem do lugar.
- **`preflight`**: usa a mesma função de saída do `report-gate`. O `--json` passou a usar só ASCII. A mensagem de falha de leitura perdeu as marcas literais `[red]`.

### Extensão de escopo

A coordenação da onda autorizou, em 24/12/2026, corrigir 13 arquivos de `docs/`, fora do escopo original. Os guias citavam 48 ou 49 skills e os dois catálogos não listavam `c2f-persona-execution-architect`; sem a correção, a Node CI ficaria vermelha. Onze arquivos tinham os achados e dois só trocam a âncora da seção de personas, que passou de 5 para 6 skills.

### Checklist

| Lotes | Destino | Motivo |
| --- | --- | --- |
| 107, 108 e 110 | Arquivados | Homologação de Otávio registrada em 13/12/2026 |
| 102, 103 e 104 | Arquivados | Homologação humana registrada em 01/12/2026, sem citar o nome |
| 109 | Mantido | O Master interpretou "Vamos avançar" como homologação |
| 105 | Mantido | O lote está `HOMOLOGATED`, mas a homologação segue aberta no lote e no checklist |
| 132 a 134 | Mantidos | A DEC-006 cita as REQs 130 a 132, mas os lotes seguem na fila de pendências |
| Demais | Mantidos | Pendentes em `PENDENCIAS-HUMANAS.md` |

O checklist foi de 25 para 19 seções e continua acima de 10, porque o restante não tem homologação inequívoca. O texto movido foi preservado; só os links relativos mudaram.

### Evidências

| Verificação | Windows | Ubuntu (WSL) |
| --- | --- | --- |
| Instaladores, matriz | 112 aprovados, 0 falhas, 0 pulados; 12min57s | 56 aprovados (`sh`), 0 falhas, 0 pulados |
| Instaladores, complementares | 188 aprovados, 0 falhas, 0 pulados; 11min29s | 94 aprovados (`sh`), 0 falhas, 0 pulados; 1min12s com a matriz |
| Suíte Python da CI (Python 3.12) | 1226 aprovados, 0 falhas; 96,61%; 7min44s | 1223 aprovados, 0 falhas, 3 pulados; 96,47%; 4min34s |
| `ruff check tools` e `verify_mdd.py` | 0 achado e PASS | 0 achado e PASS |
| `validate-public-docs.cjs` | Antes dos guias, 19 achados em 11 arquivos; depois, saída 0 | Antes, os mesmos 19; depois, saída 0 |

- **Falha do `preflight` reproduzida antes da correção**: em cp1252, a saída normal, `--json` e `--warn-only` terminavam com erro de codificação; a falha de leitura saía com 1 em vez de 2. Agora saem 1, 1, 0 e 2, com stderr vazio.
- **Mutações**: 7 de 7 registros de hook quebrados, 6 de 6 divergências de documentação e 4 de 4 retrocessos do `preflight` foram detectados.
- **Workflow**: `actionlint` sem achado; listas de `push` e `pull_request` iguais.

As durações no Windows são de uma máquina com o processador em 100%, usada também pelas outras frentes. O WSL rodou num clone de `cbe64a6` com os arquivos desta onda.

### Limites

- O workflow novo e o Python 3.11 só foram provados na CI publicada (fim do lote).
- O verificador de instaladores confere se o arquivo do hook existe, não executa o hook. Isso é de `check-pre-tool-guard.test.cjs`.
- Os links dos lotes 102 a 104 para o checklist abrem o arquivo, mas a âncora da seção não existe mais.
- `memory/validation/archive/index.md` e `memory/backlog/index.md` foram regenerados pelo `mdd index` no fechamento.

## Revisão independente, rodada 1, 24/12/2026

Parecer desfavorável, por um impeditivo: na CI, o `run:` do Windows usa o `pwsh` 7, e o `PSModulePath` herdado impedia o Windows PowerShell 5.1 de achar `Get-FileHash`. Os instaladores `.ps1` saíam com 2, com 28 falhas em 56 na matriz. Houve quatro notas de prioridade 3: contagem de skills (duas), sintaxe de variável no hook e teste com acento.

## Rodada 2

- **`PSModulePath`**: o verificador de instaladores retira a variável do ambiente ao abrir o `powershell.exe`.
- **Contagem de skills**: só um número a partir de 80% do total real é tratado como total. "At most 3 skills", "REQ-140 skills" e "34 skills" passam. "49 entry points", número entre crases ou negrito e número separado da palavra por quebra de linha são detectados.
- **Sintaxe no hook**: `$CLAUDE_PROJECT_DIR` no trecho PowerShell e `$env:CLAUDE_PROJECT_DIR` no trecho bash são reprovados.
- **Teste do `preflight`**: exige que "ação" saia legível em cp1252 e que só o símbolo fora da codificação vire escape.

| Verificação da rodada 2 | Windows | Ubuntu (WSL) |
| --- | --- | --- |
| Instaladores `ps1`, a partir do `pwsh` 7.7.1 | Matriz 56/0/0 em 40 s; complementares 94/0/0 em 49 s | Não se aplica |
| Instaladores `sh` | Matriz 56/0/0 em 311 s; complementares 94/0/0 em 322 s, também a partir do `pwsh` | 56/0/0 e 94/0/0; 40 s ao todo |
| `validate-public-docs.cjs` | Saída 0 | Saída 0 |
| Testes de `preflight` e `report-gate` | 138 aprovados, 0 falhas | 138 aprovados, 0 falhas |
| `ruff check tools` | 0 achado | 0 achado |

Números em aprovados/falhas/pulados; a matriz cobre os 7 kits.

- **Mutações**: sem a retirada do `PSModulePath`, voltam as 28 falhas em 56. Também foram detectadas 9 de 9 em hooks, 6 de 6 contagens erradas nos guias, 1 de 1 seção do catálogo e 5 de 5 no `preflight`. As 5 frases legítimas testadas passaram.
- A suíte Python inteira não foi repetida: desde a rodada 1 só mudou um teste.

### Pendência para o backlog

O instalador `.ps1` continua frágil fora do verificador: aberto a partir do `pwsh` 7, o `powershell.exe` 5.1 pode não achar `Get-FileHash` (`scripts/lib/mdd-memory.ps1`) e sair com 2. Registrado no [FEAT-047](../../backlog/FEAT-047-instaladores-ps1-pelo-pwsh7-e-presenca-da-trava.md).

### Limites da rodada 2

- Um total desatualizado abaixo de 80% do real passa despercebido, e um subconjunto legítimo acima disso é reprovado.
- A distinção entre bash e PowerShell usa a marca `#>` do comando registrado e as chaves do Windows (`commandWindows`, `powershell`). Outro formato é lido como bash.

### Parecer da rodada 2

Favorável com ressalvas, informado pela coordenação.

## CI publicada · 24/12/2026

[Node CI 51682787461](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51682787461) (11 de 11 jobs) e [MDD Python 51682787419](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51682787419) (4 de 4 jobs) verdes em `7f59e8a`.

- **Instaladores:** matriz 56 / 0 / 0 e complementares 94 / 0 / 0 em cada rodada. Duração de 107 s no Ubuntu; no Windows, 152 e 161 s em `ps1` e 579 e 581 s em `sh`, para um limite de 20 minutos.
- **Python (aprovados/pulados, 0 falhas):** Ubuntu 3.11, 1.222/4; Ubuntu 3.12, 1.223/3; Windows 3.11, 1.225/1; Windows 3.12, 1.226/0. Cobertura de 96,47% no Ubuntu e 96,61% no Windows.

Retorno: [REP-041](../../reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md).
