---
id: "BATCH-148"
title: "Memória enxuta (CURRENT.md e BACKLOG-INDEX.md, FEAT-043) e gate anti-PENDENTE com CI verde (FEAT-041)"
status: "ready-for-review"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Relatório fechado com marcador pendente é recusado; CURRENT.md e backlog enxutos. Revisão favorável e CIs verdes; falta a homologação."
summary_medium: "REQ-146 (Onda 9, FEAT-041 e FEAT-043) publicada em ecf8343 e 6a6e5d9.\nGate no mdd-client e nas skills PT/EN; só os 7 itens COMPLETED homologados foram arquivados.\nParecer favorável nas duas partes, com ressalvas na parte 2; CIs finais verdes; falta a homologação."
request: "REQ-146"
---

# BATCH-148 · Memória enxuta (`FEAT-043`) e gate `FEAT-041`

[REQ-146](../../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-146.md) · [Guia da Onda 9](../../human-requests/onda-9-higiene-publica-hub-hooks-memoria/README.md).

## Live Todo List

- [x] Confirmar base da Onda 9 após commit de abertura (Fase 0): `36b7727`.
- [x] Implementar verificação anti-`[[PENDENTE` em relatórios fechados no `tools/mdd-client/` com testes (`pytest` >= 95%, `ruff` 0).
- [x] Atualizar skills `c2f-persona-execution-architect` e `c2f-persona-reviewer` PT-BR/EN (`OVER: 0`, `sync-skills.cjs` matriz, `mdd eval` PASS).
- [x] Enxugar `memory/human-requests/CURRENT.md` (`<= 4 KB`) e sanear `memory/backlog/BACKLOG-INDEX.md` arquivando apenas os 7 itens `COMPLETED` homologados com reparo de links.
- [x] Revisão independente favorável: parte 1 em 2 rodadas; parte 2 em 1 rodada, com ressalvas.
- [x] Commits `ecf8343` (parte 2) e `6a6e5d9` (parte 1).
- [x] CIs verdes em `6a6e5d9`: [Node CI 51644125464](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51644125464), 6 de 6 jobs, e [MDD Python 51644125475](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51644125475), 4 de 4.
- [ ] Homologação humana (Otávio).

## Parte 1 (itens 1 e 2 da REQ-146), 24/12/2026

O item 3 (`CURRENT.md`, `BACKLOG-INDEX.md` e arquivamento) foi feito por outro executor e está na parte 2.

### Gate

`mdd req report-gate [ALVO...] --path <raiz> [--json]`, só leitura. O alvo é um caminho sob `memory/`, um ID único ou uma pasta. Sem alvo, confere todos os `REP-*.md` de `memory/reports`, inclusive arquivados. Saída: 0 = sem achado, 1 = marcador em relatório de fechamento, 2 = falha de leitura ou nada para conferir.

- **Marcadores (lista fechada)**: `[[` seguido de `PENDENTE(S)`, `PENDENCIA(S)`, `PENDING`, `TODO`, `TBD`, `FIXME`, `PREENCHER`, `A PREENCHER` ou `A DEFINIR`, sem distinguir caixa nem acento.
- **Status**: vale só o do frontmatter. Aceitam marcador apenas os abertos: `draft`, `in-progress`, `in-discussion`, `wip`, `blocked`, `ready-for-intake`, `rascunho`, `em-andamento` e `em-execucao`. Todos os outros recusam.
- **Sem status, inválido ou desconhecido**: aviso visível; com marcador, vira achado (saída 1).
- **Citação**: código inline e cerca fechada não contam. Crase solta, cerca sem fechamento, comentário HTML e código só por recuo não escondem marcador.

### Evidências

| Verificação | Resultado |
| --- | --- |
| Testes do gate (`test_report_gate.py`) | 76 aprovados; 100% de `report_gate.py` |
| Suíte Python da CI, Windows, Python 3.12.4 | 1189 aprovados, 0 falhas; cobertura 96,61% |
| Suíte Python da CI, WSL/Ubuntu, Python 3.12.16 e Node 22.24.0 | 1186 aprovados, 3 pulados (exclusivos do Windows), 0 falhas; cobertura 96,47% |
| `ruff check tools` | 0 achado nos dois sistemas |
| `tools/verify_mdd.py` | PASS nos dois sistemas |
| Gate nos relatórios existentes | 42 conferidos, 0 achado, 1 aberto e 5 avisos de arquivados sem frontmatter |
| Sincronização, só na matriz | Simulação previu 20 cópias; aplicação gravou as mesmas 20 |
| Auditoria de skills | PASS: 50 skills, `OVER: 0`, sem drift de tradução |
| `mdd eval` | `EVAL-PASS` |
| `check-agent-rules.cjs` | Saída 0 |
| Skills dos 8 satélites | SHA-256 iguais antes e depois |

O WSL rodou num clone temporário de `36b7727` só com os arquivos deste lote. A rodada no Windows usou a árvore compartilhada com as outras frentes.

### Limites

- O gate não distingue uma pendência real escrita dentro de código de uma citação. A skill do Revisor pede essa conferência.
- O gate não consulta as CIs: a exigência do run verde com link está nas skills.
- O gate não roda sozinho na CI nem em hook: quem fecha a onda precisa executá-lo.
- O executor não testou o Python 3.11; o Revisor testou no Linux.

### Revisão independente da parte 1, rodada 1, 24/12/2026

Parecer favorável com ressalvas. O Revisor aplicou 65 mutações, das quais os testes detectaram 41, e testou o Python 3.11 no Linux.

### Rodada 2 da parte 1

- **Skills**: exigem SHA e link do run verde de cada CI no último commit da onda que a dispara. Commit posterior que só mexe em `memory/` e não dispara CI dispensa novo run, com declaração no relatório. O gate roda com o relatório já em status de fechamento.
- **Marcador em qualquer posição**: `PENDENTE(S)` e `PENDING` contam como palavra inteira dentro de `[[...]]` na mesma linha, como em `[[CI PENDENTE]]`.
- **BOM**: não atrapalha mais o reconhecimento de uma cerca na primeira linha.
- **Saída em cp1252**: caractere fora da codificação sai como escape e não muda o código de saída. O `--json` usa só ASCII.
- **Testes**: cobrem as mutações vivas apontadas pelo Revisor.

| Verificação da rodada 2 | Resultado |
| --- | --- |
| Testes do gate | 108 aprovados; 100% de `report_gate.py` |
| Mutações dirigidas às correções | 19 aplicadas, 19 detectadas |
| Suíte Python da CI, Windows, Python 3.12.4 | 1221 aprovados, 0 falhas; cobertura 96,61% |
| Suíte Python da CI, WSL/Ubuntu, Python 3.12.16 e Node 22.24.0 | 1218 aprovados, 3 pulados (exclusivos do Windows), 0 falhas; cobertura 96,47% |
| `ruff check tools` e `tools/verify_mdd.py` | 0 achado e PASS nos dois sistemas |
| Gate nos relatórios existentes | 42 conferidos, 0 achado, 1 aberto e os mesmos 5 avisos |
| Sincronização, só na matriz | Simulação e aplicação com as mesmas 20 cópias |
| Auditoria de skills, índice, `mdd eval` e `check-agent-rules.cjs` | PASS: 50 skills, `OVER: 0` |
| Skills dos 8 satélites | SHA-256 iguais antes e depois |

Uma primeira rodada no WSL teve 1 falha, em `test_external_paths_are_not_read`: o teste depende de temporários sob `/tmp` e o executor os havia posto em `/dev/shm`. Com `/tmp`, a suíte inteira passou.

### Revisão independente da parte 1, rodada 2, 24/12/2026

Parecer favorável. Ficaram duas notas de prioridade baixa para o Master: o `req preflight` pode ter a mesma falha de cp1252, o que não foi testado, e o `report-gate` fica lento com uma linha artificial de 1.000 marcadores sem fechamento.

## Parte 2 (item 3 da REQ-146), 24/12/2026

### Entrega

- **`CURRENT.md`**: de 26.677 para 2.636 bytes. O texto integral está em [CURRENT-f9a7e1505689.md](../../human-requests/archive/original/CURRENT-f9a7e1505689.md), só com os links ajustados à nova pasta.
- **Backlog**: ARCH-018, FEAT-015 a FEAT-019 e FEAT-030 foram para `memory/backlog/archive/original/`. Os lotes de origem (083, 084, 089 a 093, 103 e 118) estão `HOMOLOGATED`.
- **`BACKLOG-INDEX.md`**: 69 itens antes e depois, conferidos por ID. São 10 na fila ativa, 12 aguardando homologação, 9 de outros repositórios, 13 no horizonte (3 deles táticos sem vaga) e 25 arquivados. Nenhum status mudou.
- **Links**: 20 documentos de `memory/`, 12 guias de `docs/` e o `CHANGELOG.md` apontam para o novo caminho.

### Método

O `mdd compact` recusa `memory/backlog/`. O `ai:archive-memory` do Core, em simulação, selecionou só os 7. A aplicação rodou numa cópia em `D:` e o resultado foi levado à matriz sem os `index.md`.

### Evidências

| Verificação | Resultado |
| --- | --- |
| Pendências do `CURRENT.md` anterior | Todas com destino, exceto duas mantidas no `CURRENT.md`: homologação do BATCH-076 e remoto do `conn2flow-mkt` |
| Links relativos | 7 quebras novas, todas em `memory/backlog/index.md`, que é gerado. Na cópia com `mdd index`, nenhuma |
| `mdd board` e `mdd compact` | Mesmas colunas nos 262 cartões e mesma seleção de retenção |
| Leitura pela extensão | 4 requisições ativas, topologia e autonomia reconhecidas; 69 itens de backlog, todos com arquivo |
| Testes do `mdd-client` ligados ao `CURRENT.md` | 379 aprovados |
| `check-public-paths.cjs`, `check-agent-rules.cjs`, `check-engineering-memory.cjs` | Saída 0 |
| `mdd req preflight` nas REQ-143 a REQ-146 | 0 erro |

### Limites

- O `mdd index` já foi rodado e corrigiu `memory/backlog/index.md`.
- `check-public-paths.cjs` só lê arquivos rastreados; os 8 novos dependiam da conferência no stage, antes do commit.
- `validate-public-docs.cjs` já falhava antes do lote e a saída não mudou.

### Revisão independente da parte 2, 24/12/2026

Parecer favorável com ressalvas, em 1 rodada. A homologação continua pendente. Retorno: [REP-040](../../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md).
