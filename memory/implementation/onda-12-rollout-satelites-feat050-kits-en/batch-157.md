---
id: "BATCH-157"
title: "Auditar commits FEAT-050 (PayPal global e trava remota de deploy) e revisar scripts-e-caminhos-msys.md na matriz"
status: "ready-for-review"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Trava de destino remoto e fim do PayPal global completados em PT-BR/EN; causa da redução de barras no Git Bash corrigida. Revisão favorável e CIs verdes; falta a homologação."
request: "REQ-155"
---

# BATCH-157 · Auditoria `FEAT-050` e `scripts-e-caminhos-msys.md`

[REQ-155](../../human-requests/onda-12-rollout-satelites-feat050-kits-en/req-155.md) · [Guia da Onda 12](../../human-requests/onda-12-rollout-satelites-feat050-kits-en/README.md).

## Live Todo List

- [x] Confirmar base da Onda 12 após commit de abertura (Fase 0).
- [x] Auditar `45e02b0` e `6df8390` em `c2f-environment-configuration`, `c2f-global-variables` e `c2f-project-pipeline-and-tasks` (PT-BR e EN).
- [x] Conferir empiricamente `<<'EOF'` no Git Bash e alinhar `scripts-e-caminhos-msys.md` (PT-BR e EN).
- [x] Validar `generate-skills-index.cjs`, `translated.json` (SHA-256), `OVER: 0`, `sync-skills.cjs` apenas na matriz e `mdd eval` 100% verde.
- [x] Revisão independente: reprovada com ressalvas na rodada 1, favorável na 2.
- [x] Commit `5e824b7`, com CIs verdes: [Node CI 51818734844](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51818734844) (11 de 11 jobs) e [MDD Python 51818734743](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51818734743) (4 de 4).
- [ ] Homologação humana (Otávio).

## Evidências (25/12/2026, Executor A, base `cac0da8`)

**Refs do Core conferidos, só leitura:** `origin/main` em `57d2ede75` e `feat/req-437-integracao-sistema-temas` em `f1a725afd`.

| Fato | Em `f1a725afd` | Em `origin/main` |
| --- | --- | --- |
| PayPal só pelo cadastro de Gateways | Sim: `config.php` não lê `PAYPAL_*` | **Não:** `config.php` ainda lê as chaves |
| ID escrito e `--confirmar-remoto` em `project:deploy` e `project:update-system` | Sim: `ProjectDestinationGuard.php` | **Não:** publica sem recusar; sem ID, usa `projectTarget` |
| `--target` escrito em `manager:update-all`, `manager:sync-files` e `db:update` | Sim: `CoreTransportResolver.php` | Parcial: exige a flag, mas não o alvo escrito |

**Lacunas corrigidas em PT-BR e EN:**
- A exigência de `--target` escrito não aparecia, e a trava estava descrita só para destino HTTP-only. Agora fica na Regra #2 de `c2f-project-pipeline-and-tasks`, com aviso para Core sem a `REQ-437`.
- As skills de ambiente e de variáveis dizem a partir de qual versão `PAYPAL_*` deixa de ser lida; o PayPal usa `webhook_id`, não `webhook_secret`.
- `c2f-global-variables` trazia um segundo frontmatter no corpo, com BOM; retirado.

**Barras invertidas, medidas com `od -An -c` (Git Bash 5.2.26):** `<<'EOF'` em arquivo, pela entrada padrão e pela ferramenta Bash do Claude Code preserva `\\`, inclusive no fim da linha. Reduzem a uma: `<<EOF` sem aspas, `bash -c "..."` e `bash.exe -c` iniciado por Node, Python ou PowerShell 5.1, este último mesmo com `<<'EOF'`. A receita antiga com `printf` gravava quatro barras em vez de duas. Corrigidas a subskill e as armadilhas 3, 10 e 13 da skill-mãe.

**Verificações:** `sync-skills.cjs` na matriz deu PASS com 0 divergência, `OVER: 0`, 0 mojibake e `mdd eval` 29 de 29. Também com saída 0: `check-public-paths.cjs --user`, `check-agent-rules.cjs`, `validate-public-docs.cjs`, testes de caminhos e de fatos públicos, `devtools-catalog` e 98 testes do `mdd-client` ligados a skills. A conferência dos instaladores foi interrompida antes do fim e a da trava de Git não rodou aqui; ficam para a CI.

### Rodada de revisão independente (25/12/2026)

Quatro achados, conferidos no código do Core e corrigidos em PT-BR e EN:
- **P2-1:** a presença de `ProjectDestinationGuard.php` não prova a trava: `feat/req-374-sistema` tem o arquivo sem `authorizeApi`. O sinal passou a ser `project:deploy --help` citar `--confirmar-remoto`; o CLI responde ao `--help` sem executar o comando.
- **P2-2:** o aviso para Core anterior inclui `manager:update-all`, `manager:sync-files` e `db:update`, que em `origin/main` aceitam a flag sem `--target` e com qualquer valor.
- **P3-1:** listados os outros comandos que exigem a flag.
- **P3-2:** a descrição de `c2f-shell-and-windows-traps` não atribui mais bytes de controle ao heredoc.

Réplicas, 7 kits EN, hashes e índice refeitos. Nova conferência do revisor em 25/12/2026: parecer favorável, sem P0 a P2 em aberto.

Retorno: [REP-043](../../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md).
