---
id: "BATCH-145"
title: "Higiene pública autorizada (REP-038 / DEC-008), sanitização de B2b/batch-114/FB-018 e modo CI do verificador"
status: "ready-for-review"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "384 arquivos do REP-038 fora do índice, com cópias locais intactas, notas nos links e modo CI no verificador. Revisão favorável e CIs verdes; falta a homologação."
summary_medium: "REQ-143 publicada em db99ac0: 384 arquivos fora do Git, .gitignore exato, notas com SHA-256, seis documentos sanitizados e modo CI.\nCópias locais conferidas por SHA-256; histórico do Git não foi reescrito.\nParecer favorável com ressalvas e CIs verdes em 0747f97; falta a homologação."
request: "REQ-143"
---

# BATCH-145 · Higiene pública autorizada (`REP-038` / `DEC-008`)

[REQ-143](../../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-143.md) · [Guia da Onda 9](../../human-requests/onda-9-higiene-publica-hub-hooks-memoria/README.md).

## Live Todo List

- [x] Confirmar base da Onda 9 após commit de abertura (Fase 0).
- [x] Executar `git rm --cached` nos 384 arquivos dos blocos `A1, A2, A3, A4a, B1, B2a, B3a, B3c` do `REP-038`, atualizar `.gitignore` e registrar notas com SHA-256 nos links afetados.
- [x] Sanitizar os 4 documentos do `B2b` (`%USERPROFILE%`) e neutralizar o prefixo parcial em `batch-114.md` e `FB-018`.
- [x] Remover exceções legadas resolvidas e expor modo CI em `scripts/tests/check-public-paths.cjs` + testes em `scripts/tests/check-public-paths.test.cjs`.
- [x] Revisão independente favorável, com ressalvas.
- [x] Commit `db99ac0`, com CIs verdes em `0747f97`: [Node CI 51639025615](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51639025615) e [MDD Python 51639025629](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51639025629).
- [ ] Homologação humana (Otávio).

## Rodada 1 (Executor A, 24/12/2026)

Base `36b7727`. A rodada terminou sem commit; o lote foi publicado depois, em `db99ac0`. Sem deploy.

### O que mudou

- **Índice do Git:** 384 arquivos retirados com `git rm --cached`, por lista explícita. Os 421 restantes continuam rastreados.
- **`.gitignore`:** 292 regras que cobrem os 384 caminhos e nenhum outro. Uma classe como `[12]` junta nomes que diferem em um caractere.
- **Notas:** 47 documentos de `memory/` receberam nota com caminho, SHA-256 e síntese junto ao link. As sínteses de A1, A2 e A3 estão nos lotes [078](../batch-078.md) e [079](../batch-079.md) e em [REV-076](../../human-reviews/rev-076.md).
- **B2b:** o caminho com nome de usuário virou `%USERPROFILE%` nos 4 documentos, uma troca em cada.
- **`batch-114.md` e FB-018:** o prefixo de identificador de pagamento virou `<payment-id-prefix>`, em uma e duas ocorrências. Nenhum outro arquivo rastreado o contém.
- **`check-public-paths.cjs`:** saíram as quatro exceções legadas e a de `memory/raw/`. Entrou o modo `--archives-and-size-only`.

### Decisões

- **SHA-256 das notas:** é o do conteúdo guardado no Git, com fim de linha LF. Confere-se com `git show 81618d5:<caminho> | sha256sum`. Em 95 dos 384 arquivos a cópia do disco tem CRLF, e o hash dela é outro.
- **Originais com hash declarado:** `VALIDATION-CHECKLIST-ac952d691577.md`, `VALIDATION-CHECKLIST-b3b8b81070b3.md.txt` e `REP-006-batch085-worktrees-and-php.md.txt` não foram alterados, porque o SHA-256 deles está nas sínteses de `archive/compacted/`. A nota foi para essas sínteses.
- **Modo da CI com opções do nome:** `--user`, `--list` ou `--allow-absent` junto do modo sai com 2, sem examinar nada. A variável `C2F_PUBLIC_PATHS_USER` é ignorada.
- **Nada para examinar:** sem arquivo rastreado nas duas pastas, o modo da CI sai com 2, para não aprovar uma pasta renomeada.

### Arquivos retirados do A4a sem link em documentos

| Arquivo em `completions/` | SHA-256 no Git (LF) | O que provava |
| --- | --- | --- |
| `BATCH-068-executor-receipt.json` | `2d6b874f24e2d714aca831b1d01a7df1f640caca6f4709dccd884da5700202d3` | recibo da REQ-066: podas de memória e arquivamento no Core e no Site, com resultado por tarefa |
| `BATCH-077-before-propagation.json` | `85492267376c41e62c687ff5d64b521efb45d0ef9d75903c33024e29e768662d` | status Git dos repositórios antes da distribuição das skills |
| `BATCH-077-git-preflight.json` | `567938636eb7a304f343f521261398c0b6425bff8de5fbb8d66f97dbbc20d191` | conferência de branch e paridade com o remoto antes dos pushes |
| `rollout-req097-dryrun.json` | `c110bfad0f6d8667f1a4eafeeb5c0f5294e9d2b431844b30289782b4ed69b7a5` | simulação da distribuição de 2 skills a 9 repositórios |
| `rollout-req097.json` | `157245503cbee0dbc68fd7b34cc83025629ac40c3530ac92fa05e864c9d19a40` | aplicação da distribuição de 2 skills a 9 repositórios |

### Evidências

| Prova | Resultado |
| --- | --- |
| Listas dos 14 blocos contra o REP-038 | contagem, bytes e SHA-256 iguais |
| Cópias no disco depois da retirada | 384 de 384 com o SHA-256 de antes |
| Rastreados em `completions/` e `memory/raw/` | 421, os mesmos do commit `81618d5` |
| `git check-ignore` | 384 de 384 cobertos; 0 dos 421; nenhum não rastreado anterior sumiu do `git status` |
| Testes no Windows, Node 24.21.0 | 36 aprovados, 1 pulado, 0 falhas |
| Testes no Ubuntu 22.04 (WSL), Node 22.24.0 | 37 aprovados, 0 falhas |
| Mutações do verificador, com controle verde | 17 de 17 detectadas |
| `--user`, com o lote inteiro preparado em índice temporário | saída 0, sem ocorrência em `memory/raw/` |
| `--archives-and-size-only` com `CI=true` | saída 0, 421 arquivos |

O teste pulado no Windows é o do link simbólico, por falta de privilégio.

### Limites

- **O commit foi feito pelo índice preparado, sem caminhos.** `git commit -- <caminhos>` com alguma das pastas recoloca no Git os arquivos que estão no disco, mesmo ignorados. Comprovado em repositório de teste.
- **Voltar a um commit anterior e retornar à `main` apaga as cópias locais**, porque o Git volta a rastreá-las e depois as retira. Também comprovado em teste. Em outro clone, o próximo `git pull` as apaga.
- **O conteúdo continua público no histórico do Git.**
- `scripts/docs/validate-public-docs.cjs` sai com 1 por contagem de skills (espera 49, há 50). O resultado é igual na base.
- Textos que citam os arquivos sem link não receberam nota. Links para logs que nunca foram rastreados continuam quebrados no GitHub.

## Revisão independente

Em 24/12/2026: parecer favorável com ressalvas, em 1 rodada. A ressalva da síntese do `batch-073` foi corrigida. Os 135 pares de caminho e SHA-256 foram recalculados sem erro e 20 mutações foram detectadas.

Notas para o backlog: o modo da CI não recusa a própria pasta `completions/` virar submódulo ou link simbólico, e extensões fora da lista (`.tar.xz`, `.sqlite3`, `.exe`, `.jar`) passam até 256 KB. A homologação continua pendente.

## CI publicada · 24/12/2026

[Node CI 51639025615](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51639025615) (6 de 6 jobs) e [MDD Python 51639025629](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51639025629) (4 de 4 jobs) verdes em `0747f97`, que contém `db99ac0`. Testes do verificador com 37 / 0 / 0 no Windows e no Ubuntu. Retorno: [REP-040](../../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md).
