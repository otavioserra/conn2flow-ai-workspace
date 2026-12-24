---
id: "FEAT-046"
title: "Painel do VS Code envia --confirmar-remoto após o aceite da pessoa"
status: "APPROVED"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "O Core da REQ-437 recusa deploy remoto sem a flag; o painel já pede confirmação e precisa passar a enviá-la."
---

# FEAT-046 · Painel do VS Code envia `--confirmar-remoto` após o aceite

Decisão do Engenheiro Chefe em 24/12/2026: a extensão pede confirmação explícita à pessoa e só então envia a flag. Encaminhado pela REQ-437 / BATCH-447 do `conn2flow`. Não autoriza execução.

## Situação

- O Core da REQ-437 recusa `project:deploy` e `project:update-system` em todo projeto sem `local: true` (booleano) quando falta `--confirmar-remoto` ou o ID do projeto. A flag só vale sem valor.
- A mesma exigência de destino escrito (`--target`) está sendo levada a `manager:update-all`, `manager:sync-files` e `db:update`.
- O painel já revisa o comando e alerta destino remoto (FEAT-032), mas `remoteConfirmationArgument` (`vscode-extension/src/providers/projectsManager.ts`, linha 191) só devolve a flag para VM local. Com o Core novo, o deploy remoto pelo painel será recusado.

## Aceite

- [ ] Em destino remoto, a revisão mostra o ID e o endereço, e a flag só segue depois do aceite daquela execução. Nada de aceite lembrado.
- [ ] Sem aceite, nenhum comando é executado.
- [ ] O ID vai sempre escrito; projeto padrão remoto nunca é usado de forma implícita.
- [ ] Core anterior à REQ-437 continua funcionando: detectar o suporte à flag ou provar que ela é ignorada sem efeito.
- [ ] Rever o texto `core.cssRebuildRefused`, que diz que o painel não envia a flag.
- [ ] Testes com Core falso, sem deploy real.

## Situação após a Onda 10 (24/12/2026)

Critérios atendidos no pacote 1.2.6 (`REQ-147` / `BATCH-149`, commit `38fc3f3`). O aceite vale para uma única execução, inclusive contra o "Rerun Task" do VS Code. Aguarda instalação e homologação de Otávio ([REP-041](../reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md)). As ações por shell que ainda podem ser repetidas estão no [FEAT-048](FEAT-048-uso-unico-nas-acoes-por-shell-do-painel.md).
