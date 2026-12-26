# Batch Index

## Onda 16 · Aprendizado Contínuo e Skills Locais dos Projetos (`ARCH-021`) (encerrada tecnicamente) · [Guia](../human-requests/onda-16-skills-locais-aprendizado-continuo/README.md)

**Fechamento técnico · 26/12.** Aprovada na [DEC-015](../decisions/DECISION-LOG.md). [Node CI 52015155919](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52015155919) e [MDD Python 52015155937](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52015155937) verdes em `14b989f`. Commits, limites e roteiro manual: [REP-047](../reports/REP-047-onda-16-skills-locais-aprendizado-continuo.md). Homologação de Otávio pendente.

- [BATCH-172](onda-16-skills-locais-aprendizado-continuo/batch-172.md) · [REQ-170](../human-requests/onda-16-skills-locais-aprendizado-continuo/req-170.md) · CLI `mdd learn` e ciclo supervisionado de skills locais (`ARCH-021`). Favorável após correções. Commit `e7c8061`. Falta a homologação.
- [BATCH-173](onda-16-skills-locais-aprendizado-continuo/batch-173.md) · [REQ-171](../human-requests/onda-16-skills-locais-aprendizado-continuo/req-171.md) · Proteção de skills locais no sync/rollout e `--help` de `generate-skills-index.cjs`. Favorável após correções. Commit `8580f22`. Falta a homologação.
- [BATCH-174](onda-16-skills-locais-aprendizado-continuo/batch-174.md) · [REQ-172](../human-requests/onda-16-skills-locais-aprendizado-continuo/req-172.md) · `mdd eval` para skills locais e prova E2E de valor (`ARCH-021`, Etapa 2). Favorável após correções. Commit `14b989f`. Falta a homologação, com um agente real em sessão nova.
- [BATCH-175](onda-16-skills-locais-aprendizado-continuo/batch-175.md) · [REQ-173](../human-requests/onda-16-skills-locais-aprendizado-continuo/req-173.md) · Governança `ARCH-021` nas personas canônicas e gatilho CI `req077-governance.py`. Favorável após correções. Commit `b223b0f`. Falta a homologação.

## Onda 15 · Quadro Kanban Visual MDD na Extensão VS Code `v1.3.0` (`ARCH-020` / `ARCH-023`) (encerrada tecnicamente) · [Guia](../human-requests/onda-15-kanban-visual-mdd-vscode/README.md)

**Fechamento técnico · 26/12.** Aprovada na [DEC-014](../decisions/DECISION-LOG.md). [Node CI 51994754356](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51994754356) e [MDD Python 51994754280](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51994754280) verdes em `5244bb4`. Commits, limites e roteiro manual: [REP-046](../reports/REP-046-onda-15-kanban-visual-mdd-vscode.md). Homologação de Otávio pendente.

- [BATCH-168](onda-15-kanban-visual-mdd-vscode/batch-168.md) · [REQ-166](../human-requests/onda-15-kanban-visual-mdd-vscode/req-166.md) · Camada `board-v1`, política pura Kanban (`kanbanBoardPolicy.ts`) e prompt 1-clique. Favorável após correções. Commit `8551708`. Falta a homologação.
- [BATCH-169](onda-15-kanban-visual-mdd-vscode/batch-169.md) · [REQ-167](../human-requests/onda-15-kanban-visual-mdd-vscode/req-167.md) · Envelope comum de leitura `board-v1` no `mdd-client` e `mcp-hub`. Favorável após correção. Commit `f569444`. Falta a homologação.
- [BATCH-170](onda-15-kanban-visual-mdd-vscode/batch-170.md) · [REQ-168](../human-requests/onda-15-kanban-visual-mdd-vscode/req-168.md) · 3 micro-ajustes do `REP-045` §2 nas skills e em `req077-governance.py`. Favorável com ressalvas menores, corrigidas. Commit `870d350`. Falta a homologação.
- [BATCH-171](onda-15-kanban-visual-mdd-vscode/batch-171.md) · [REQ-169](../human-requests/onda-15-kanban-visual-mdd-vscode/req-169.md) · Webview interativa do Quadro Kanban MDD e Release VSIX `v1.3.0` (Etapa 2). Favorável após correções. Commit `5244bb4`. Falta instalar o pacote e testar em janela real.

## Onda 14 · Alinhamento Final da Matriz (`por-tema/`, VSIX `1.2.7`, poda `04`) e Rollout dos Satélites (`FEAT-053` P3) (encerrada tecnicamente) · [Guia](../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/README.md)

**Fechamento técnico · 26/12.** Aprovada na [DEC-013](../decisions/DECISION-LOG.md). [Node CI 51945824933](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51945824933) e [MDD Python 51945824922](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51945824922) verdes em `0fbf546`. Commits, limites e roteiro manual: [REP-045](../reports/REP-045-onda-14-rollout-satelites-por-tema-e-fechamento.md). Homologação de Otávio pendente.

- [BATCH-165](onda-14-rollout-satelites-por-tema-e-fechamento/batch-165.md) · [REQ-163](../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/req-163.md) · Regra `project:update-all` na raiz, governança `por-tema/` nas skills, poda da memória `04` e VSIX `v1.2.7`. Favorável com ressalvas. Commit `0fbf546`. Falta instalar o pacote.
- [BATCH-166](onda-14-rollout-satelites-por-tema-e-fechamento/batch-166.md) · [REQ-164](../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/req-164.md) · Rollout oficial nos satélites privados e `conn2flow-app`/`conn2flow-nexus` (`FEAT-053` P3, bloco A). Favorável. Publicado em `conn2flow-app` (`1e9a363`) e `conn2flow-nexus` (`68ad22e`); quatro pulados. Falta a prova em sessão real.
- [BATCH-167](onda-14-rollout-satelites-por-tema-e-fechamento/batch-167.md) · [REQ-165](../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/req-165.md) · Rollout nos centrais elegíveis (`conn2flow`, `conn2flow-site`, `conn2flow-home`) e espelho `por-tema/08` (`FEAT-053` P3, bloco B). Favorável com ressalvas. **Parcial:** os três pulados, sem rollout; só o registro por tema foi feito.

## Onda 13 · Fechamento Final da Infraestrutura (`FEAT-052`, `FEAT-053` P1–2, `FEAT-048`, `FEAT-049`, `FEAT-051`) (encerrada tecnicamente) · [Guia](../human-requests/onda-13-fechamento-infra-rollout-painel-hub/README.md)

**Fechamento técnico · 25/12.** Aprovada na [DEC-012](../decisions/DECISION-LOG.md). [Node CI 51841481371](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51841481371) e [MDD Python 51841481381](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51841481381) verdes em `f731bb5`. Commits, decisões e roteiro manual: [REP-044](../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md). Homologação de Otávio pendente.

- [BATCH-161](onda-13-fechamento-infra-rollout-painel-hub/batch-161.md) · [REQ-159](../human-requests/onda-13-fechamento-infra-rollout-painel-hub/req-159.md) · Trava em subpasta e ferramentas de rollout (`FEAT-052`). Favorável com ressalvas. **Limite:** não cobre o cliente aberto em subpasta. Falta a prova em sessão real.
- [BATCH-162](onda-13-fechamento-infra-rollout-painel-hub/batch-162.md) · [REQ-160](../human-requests/onda-13-fechamento-infra-rollout-painel-hub/req-160.md) · Kits alinhados e Opção A em `conn2flow-app` (`0afc9ad`) e `conn2flow-nexus` (`0ef0d76`) (`FEAT-053` P1–2). Favorável com ressalvas. **Aberto:** redação antiga de `project:update-all` na raiz.
- [BATCH-163](onda-13-fechamento-infra-rollout-painel-hub/batch-163.md) · [REQ-161](../human-requests/onda-13-fechamento-infra-rollout-painel-hub/req-161.md) · Uso único nas ações por shell do painel e na limpeza do log do PHP (`FEAT-048`). Favorável com ressalvas. Sem pacote novo; falta a janela real.
- [BATCH-164](onda-13-fechamento-infra-rollout-painel-hub/batch-164.md) · [REQ-162](../human-requests/onda-13-fechamento-infra-rollout-painel-hub/req-162.md) · Hub sem SDK (`FEAT-049`), conectores portáteis e `mdd index` sem link quebrado (`FEAT-051`). Favorável com ressalvas. Falta abrir os clientes MCP.

## Onda 12 · Auditoria `FEAT-050`, Kits EN 50/50 e Rollout Oficial Consolidado aos Satélites (encerrada tecnicamente) · [Guia](../human-requests/onda-12-rollout-satelites-feat050-kits-en/README.md)

**Fechamento técnico · 25/12.** Aprovada na [DEC-011](../decisions/DECISION-LOG.md). [Node CI 51823173221](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51823173221) verde em `cc67f72` e [MDD Python 51820313336](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51820313336) verde em `5226a43`. Decisões e roteiro manual: [REP-043](../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md). Homologação de Otávio pendente.

- [BATCH-157](onda-12-rollout-satelites-feat050-kits-en/batch-157.md) · [REQ-155](../human-requests/onda-12-rollout-satelites-feat050-kits-en/req-155.md) · Skills da `FEAT-050` (PayPal por Gateways e trava de deploy remoto) e receita de barras invertidas. Reprovada com ressalvas na rodada 1, favorável na 2. Commit `5e824b7`.
- [BATCH-158](onda-12-rollout-satelites-feat050-kits-en/batch-158.md) · [REQ-156](../human-requests/onda-12-rollout-satelites-feat050-kits-en/req-156.md) · Kits privados EN com 50 de 50 skills, guias EN em inglês e verificador sem exceção. Favorável. Commit `5226a43`.
- [BATCH-159](onda-12-rollout-satelites-feat050-kits-en/batch-159.md) · [REQ-157](../human-requests/onda-12-rollout-satelites-feat050-kits-en/req-157.md) · Skills em `conn2flow-app` (`08cd717`) e `conn2flow-nexus` (`fb25213`). Favorável. Sete satélites pulados.
- [BATCH-160](onda-12-rollout-satelites-feat050-kits-en/batch-160.md) · [REQ-158](../human-requests/onda-12-rollout-satelites-feat050-kits-en/req-158.md) · Trava em `conn2flow-app` (`8bdf803`) e `conn2flow-nexus` (`f6a90ac`), com instalador próprio (`cc67f72`). Favorável. **Parcial:** regras `.claude/rules` não trocadas. Falta a prova em sessão real.

## Onda 11 · Trava PowerShell & `FEAT-047`, Fonte Única (`FEAT-044`), Inbox Atômica (`FEAT-045`) e Sanitização (`FEAT-038`) (encerrada tecnicamente) · [Guia](../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/README.md)

**Fechamento técnico · 25/12.** Aprovada na [DEC-010](../decisions/DECISION-LOG.md). [Node CI 51809604726](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51809604726) e [MDD Python 51809604820](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51809604820) verdes em `f54fa3b`. Decisões e roteiro manual: [REP-042](../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md). Homologação de Otávio pendente.

- [BATCH-153](onda-11-trava-fonte-unica-inbox-sanitizacao/batch-153.md) · [REQ-151](../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/req-151.md) · Trava PowerShell (3 fugas) e `FEAT-047` (`pwsh 7` + presença da trava). Favorável na rodada 2, Node CI verde. Homologação pendente. Commit `701b150`.
- [BATCH-154](onda-11-trava-fonte-unica-inbox-sanitizacao/batch-154.md) · [REQ-152](../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/req-152.md) · Fonte única para kits, contagens e versões na matriz (`FEAT-044`). Favorável na rodada 2, CIs verdes. Kits privados EN com 46 de 50 skills. Homologação pendente. Commit `3139df7`.
- [BATCH-155](onda-11-trava-fonte-unica-inbox-sanitizacao/batch-155.md) · [REQ-153](../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/req-153.md) · Blindagem contra leitura truncada da inbox (`FEAT-045`). Favorável na rodada 2, CIs verdes. Homologação pendente. Commit `48b3abb`.
- [BATCH-156](onda-11-trava-fonte-unica-inbox-sanitizacao/batch-156.md) · [REQ-154](../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/req-154.md) · Sanitização de skills, templates, `mcp-hub`, scripts e `mdd doctor` (`FEAT-038`, Etapa 2). Favorável na rodada 2. Falta abrir os clientes MCP com a configuração nova. Homologação pendente. Commits `93abebb` e `f54fa3b`.

## Onda 10 · Painel VS Code `1.2.6` (`FEAT-046`), Segurança do Hub, Trava Windows/Instaladores e Verificadores na CI (encerrada tecnicamente) · [Guia](../human-requests/onda-10-painel-hub-hooks-windows-ci/README.md)

**Fechamento técnico · 24/12.** Aprovada na [DEC-009](../decisions/DECISION-LOG.md). [Node CI 51683662405](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51683662405) verde em `b90cb76` e [MDD Python 51682787419](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51682787419) verde em `7f59e8a`. Decisões e roteiro manual: [REP-041](../reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md). Homologação de Otávio pendente.

- [BATCH-149](onda-10-painel-hub-hooks-windows-ci/batch-149.md) · [REQ-147](../human-requests/onda-10-painel-hub-hooks-windows-ci/req-147.md) · Painel VS Code `v1.2.6`: `--confirmar-remoto` só após o aceite, em execução de uso único (`FEAT-046`). Desfavorável na rodada 1, favorável com ressalvas na 2. Falta instalar. Commit `38fc3f3`.
- [BATCH-150](onda-10-painel-hub-hooks-windows-ci/batch-150.md) · [REQ-148](../human-requests/onda-10-painel-hub-hooks-windows-ci/req-148.md) · `npm audit` do `mcp-hub` de 10 para 0, avisos de `OK CÓDIGO` não confirmado, `dist/` e README. Favorável na rodada 2. Commits `54f4055` e `b90cb76` (testes).
- [BATCH-151](onda-10-painel-hub-hooks-windows-ci/batch-151.md) · [REQ-149](../human-requests/onda-10-painel-hub-hooks-windows-ci/req-149.md) · Trava lê PowerShell no Gemini CLI, `.agents/hooks.json` nos instaladores e textos corrigidos. Favorável na rodada 2; falta a prova em sessão real. Commits `b3d3a1a` e `bda1fc3`.
- [BATCH-152](onda-10-painel-hub-hooks-windows-ci/batch-152.md) · [REQ-150](../human-requests/onda-10-painel-hub-hooks-windows-ci/req-150.md) · Verificadores na Node CI, backlog e checklist alinhados e `mdd req preflight` sem erro de codificação. Desfavorável na rodada 1, favorável com ressalvas na 2. Commit `7f59e8a`.

## Onda 9 · Higiene Pública (`DEC-008`), `mcp-hub/dist/`, Hooks Antigravity/Gemini e Memória Enxuta (encerrada tecnicamente) · [Guia](../human-requests/onda-9-higiene-publica-hub-hooks-memoria/README.md)

**Fechamento técnico · 24/12.** Aprovada na [DEC-008](../decisions/DECISION-LOG.md). [Node CI 51639025615](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51639025615) e [MDD Python 51639025629](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51639025629) verdes em `0747f97`; [Node CI 51641024957](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51641024957) verde em `f70c369`. CIs finais, decisões e roteiro manual: [REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md). Homologação de Otávio pendente.

- [BATCH-145](onda-9-higiene-publica-hub-hooks-memoria/batch-145.md) · [REQ-143](../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-143.md) · Desrastreamento autorizado (`REP-038` / `DEC-008`), `B2b`/`batch-114`/`FB-018` e modo CI do verificador. Favorável com ressalvas em 1 rodada. Commit `db99ac0`.
- [BATCH-146](onda-9-higiene-publica-hub-hooks-memoria/batch-146.md) · [REQ-144](../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-144.md) · `mcp-hub/dist/` sincronizado, `challengeHook` 20 s, `.gitattributes` LF, catálogo `remote` e CIs. Favorável na rodada 2. Commit `0747f97`.
- [BATCH-147](onda-9-higiene-publica-hub-hooks-memoria/batch-147.md) · [REQ-145](../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-145.md) · Registro real da trava `PreToolUse` para Antigravity e Gemini CLI. Favorável com ressalvas; falta a prova em sessão real. Commit `f70c369`.
- [BATCH-148](onda-9-higiene-publica-hub-hooks-memoria/batch-148.md) · [REQ-146](../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-146.md) · Memória enxuta (`FEAT-043`, commit `ecf8343`) e gate anti-`[[PENDENTE` (`FEAT-041`). Gate favorável na rodada 2, commit `6a6e5d9`; memória favorável com ressalvas.

## Onda 8 · Estabilidade Windows do `mcp-hub`, Hooks `PreToolUse`, Higiene Pública e Catálogo/Docs `v1.2.5` (encerrada tecnicamente) · [Guia](../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/README.md)

**Fechamento técnico · 23/12.** [Node CI 51443531996](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51443531996) e [MDD Python 51443532146](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51443532146) verdes em `0bb1b9b`; [Node CI 51446290963](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51446290963) verde em `ad7da8e`. Decisões e roteiro manual: [REP-039](../reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md). Homologação de Otávio pendente.

- [BATCH-141](onda-8-estabilidade-hooks-higiene-catalogo/batch-141.md) · [REQ-139](../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/req-139.md) · Hub sem falha por arquivo em uso (`EPERM`) no Windows, `signalListener` e ensaio de avisos Git. Favorável na rodada 2. Commit `ad7da8e`.
- [BATCH-142](onda-8-estabilidade-hooks-higiene-catalogo/batch-142.md) · [REQ-140](../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/req-140.md) · Bloqueio real na trava `PreToolUse`, na matriz e nos kits PT/EN (`FEAT-040`). Favorável na rodada 2. Commit `b3c9e8a`.
- [BATCH-143](onda-8-estabilidade-hooks-higiene-catalogo/batch-143.md) · [REQ-141](../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/req-141.md) · Inventário [REP-038](../reports/REP-038-inventario-completions-e-memory-raw.md) de `completions/` e `memory/raw/` e guarda contra pacotes e arquivos pesados (`FEAT-042`, `FEAT-039`). Favorável na rodada 3; nada retirado. Commit `b996e5f`.
- [BATCH-144](onda-8-estabilidade-hooks-higiene-catalogo/batch-144.md) · [REQ-142](../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/req-142.md) · Catálogo de ações para a 1.2.5, Node CI ampliada e README/CHANGELOG (`FEAT-044`, parte). Favorável na rodada 2. Commit `0bb1b9b`.

## Onda 7 · Blindagem Python, CI Node/TS e VSIX v1.2.5 (encerrada tecnicamente) · [Guia](../human-requests/onda-7-blindagem-ci-vsix/README.md)

**Fechamento técnico · 23/12.** Resultado das duas CIs, decisões e roteiro manual: [REP-037](../reports/REP-037-onda-7-blindagem-ci-vsix.md). Homologação de Otávio pendente.

- [BATCH-138](onda-7-blindagem-ci-vsix/batch-138.md) · REQ-136 · Índice zerado, `mdd compact` e junctions residuais em Client + Hub Python (`FEAT-037`, `FEAT-034`). Parecer favorável na rodada 2. Commit `17b2b75`.
- [BATCH-139](onda-7-blindagem-ci-vsix/batch-139.md) · REQ-137 · CI multiplataforma Node/TS para `mcp-hub`, `vscode-extension` e verificadores (`FEAT-036`). Favorável com ressalvas nas duas rodadas. Commits `b86362a` e `c223fc6`.
- [BATCH-140](onda-7-blindagem-ci-vsix/batch-140.md) · REQ-138 · Empacotamento do VSIX `v1.2.5` da extensão VS Code (`DEC-007`). Favorável com ressalvas; falta instalar. Commit `59f9b88`.

## Onda 6 · Sanitização de caminhos (encerrada tecnicamente) · [Guia](../human-requests/onda-6-sanitizacao/README.md)

**Fechamento técnico · 23/12.** Commits `185b60f`, `393b542` e `9d225b3`. A CI não dispara para estes arquivos; a prova é local, no Windows. Homologação de Otávio pendente. Retorno: [REP-036](../reports/REP-036-onda-6-sanitizacao.md).

- [BATCH-137](onda-6-sanitizacao/batch-137.md) · REQ-135 · Sanitização de caminhos com nome de usuário e barreira contra reincidência. Parecer favorável na rodada 2 do verificador. Restam 14 arquivos individuais justificados.

## Onda 5 · Melhorias P0 (encerrada tecnicamente) · [Guia](../human-requests/melhorias-p0/README.md)

**Fechamento técnico · 23/12.** Código publicado em `origin/main` em `20ab20a`, com [CI 51345381904](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51345381904) verde nos quatro ambientes. Ela não cobre a REQ-133. Homologação de Otávio pendente. Retorno: [REP-035](../reports/REP-035-onda-5-melhorias-p0.md).

- [BATCH-135](melhorias-p0/batch-135.md) · REQ-133 · Confirmação obrigatória para operações remotas SSH no painel VS Code (`FEAT-032`). Favorável com ressalvas na rodada 2. Commit `bb41a01`.
- [BATCH-136](melhorias-p0/batch-136.md) · REQ-134 · Concorrência na inbox do `mdd-client`, `.gitignore` de travas/estado local e `fail-fast: false` na CI Python (`FEAT-033`). Parecer favorável na rodada 2. Commit `20ab20a`.

## Onda 4 · CI Python e Coordenação MCP (encerrada tecnicamente) · [Guia](../human-requests/coordenacao-mcp/README.md)

**Fechamento técnico · 23/12.** Publicada em `origin/main` até `c36d615`, com CI Python verde nos quatro ambientes. Homologação de Otávio pendente. Retorno: [REP-034](../reports/REP-034-onda-4-ci-python-e-avisos-git.md).

- [BATCH-132](infra-agentes/batch-132.md) · REQ-130 · Recuperação da CI Python. Parecer favorável. Commits `fdcd96b` e `c36d615`.
- [BATCH-133](coordenacao-mcp/batch-133.md) · REQ-131 · `mcp-hub/` local e avisos de operação Git. Favorável com ressalvas na rodada 2. Commit `302baec`.
- [BATCH-134](coordenacao-mcp/batch-134.md) · REQ-132 · Clientes e ensaio de coordenação Git. Parecer favorável, após correções. Commit `9fefa82`.

## Terceira onda de 22/12/2026 · [Guia](../human-requests/onda-2212-r3/README.md)

**Fechamento técnico do Master · 22/12.** Parecer documental favorável conforme [REP-033](../reports/REP-033-onda-2212-r3-painel-recibos-retencao-e-kits.md), com ressalvas na retenção e no verificador. Código publicado em 23/12, na Fase 0 da Onda 4 (`bf4df22` a `da30223`). Testes manuais da seção 6 e homologação individual por Otávio ao fim. Não arquivar documentos reais. Priorizar confirmação de destinos remotos e preservação de notas concorrentes no Client. [Continuidade preparada pelo novo Master](../human-requests/coordenacao-mcp/README.md), sem despacho.

- [BATCH-128](onda-2212-r3/batch-128.md) · REQ-126 · Painel e isolamento.
- [BATCH-129](onda-2212-r3/batch-129.md) · REQ-127 · Recibos do Hub Python.
- [BATCH-130](onda-2212-r3/batch-130.md) · REQ-128 e CR-003 · Retenção segura.
- [BATCH-131](onda-2212-r3/batch-131.md) · REQ-129 · Kits e políticas PT/EN.

## Segunda onda de 22/12/2026 · [Guia](../human-requests/onda-2212-r2/README.md)

- [BATCH-125](onda-2212-r2/batch-125.md) · REQ-123 · Comandos do painel.
- [BATCH-126](onda-2212-r2/batch-126.md) · REQ-124 · Índice de recibos e diagnóstico de retenção.
- [BATCH-127](onda-2212-r2/batch-127.md) · REQ-125 · Regras de entrada da matriz.

## Onda de 22/12/2026 · [Guia](../human-requests/onda-2212/README.md)

- [BATCH-122](onda-2212/batch-122.md) · REQ-120 · Clonagem, argumentos de release e guias da extensão.
- [BATCH-123](onda-2212/batch-123.md) · REQ-121 · Raiz das sessões do Hub no Docker.
- [BATCH-124](onda-2212/batch-124.md) · REQ-122 · Memória única nas skills e no revisor Gemini.

## Onda de 21/12/2026 · [Guia](../human-requests/infra-agentes/README.md)

- [BATCH-117](infra-agentes/batch-117.md) · REQ-115 · Hub.
- [BATCH-120](infra-agentes/batch-120.md) · REQ-118 · Extensão VS Code.
- [BATCH-121](infra-agentes/batch-121.md) · REQ-119 · Sync reverso.

## Infraestrutura dos agentes · 17/12/2026

[BATCH-119](infra-agentes/batch-119.md) · [REQ-117](../human-requests/infra-agentes/req-117.md) · Commit seletivo e push na nuvem da `REQ-116` (+ Adendo 1) na matriz e nos 8 satélites. **`HOMOLOGATED`** por Otávio em 17/12/2026 (`origin/main` em `b33b93d`, CI verde 4/4, 8/9 na nuvem, `conn2flow-mkt` local `20acac1`).

[BATCH-118](infra-agentes/batch-118.md) · [REQ-116](../human-requests/infra-agentes/req-116.md) · Doutrina do Arquiteto de Execução (`FEAT-030`) + Adendo 1. **`HOMOLOGATED`** por Otávio em 17/12/2026 (`ruff` 0, `sync-skills` PASS 59 alvos, `mdd eval` 28/28, `pytest` 375/375; pendências residuais em `FEAT-031`).

## Infraestrutura dos agentes · 15/12/2026

[BATCH-117](infra-agentes/batch-117.md) · [REQ-115](../human-requests/infra-agentes/req-115.md) · Sessões do MCP Hub em memory/. Aguardando aprovação.

[BATCH-116](infra-agentes/batch-116.md) · [REQ-114](../human-requests/infra-agentes/req-114.md) · Instalação com memória única. Executado; 112/112 e 436/436, revisão independente favorável. [REP-029](../reports/REP-029-batch116-memoria-unica-instaladores.md). Aguarda homologação humana.

[BATCH-115](infra-agentes/batch-115.md) · [REQ-113](../human-requests/infra-agentes/req-113.md) · Favorável com ressalvas. Aguarda homologação humana.

[BATCH-114](infra-agentes/batch-114.md) · [REQ-112](../human-requests/infra-agentes/req-112.md) · Parecer favorável com ressalva. Aguarda homologação de Otávio.

## Sequência de 13/12/2026

| Lote | Entrega | Requisição | Situação |
| --- | --- | --- | --- |
| [BATCH-111](kanban/batch-111.md) | Motor de leitura dos estados do Kanban MDD | [REQ-109](../human-requests/kanban/req-109.md) | ready-for-review · RECOMMEND-APPROVAL · aguarda Otávio |
| [BATCH-112](kanban/batch-112.md) | Consulta do quadro pelo Hub MCP | [REQ-110](../human-requests/kanban/req-110.md) | ready-for-review · RECOMMEND-APPROVAL · aguarda Otávio |
| [BATCH-113](devtools/batch-113.md) | Catálogo portátil dos comandos DevTools | [REQ-111](../human-requests/devtools/req-111.md) | D · ready-for-review · RECOMMEND-APPROVAL · aguarda Otávio |

## Ciclos anteriores

Este arquivo gerencia os lotes operacionais ativos e recentes do `conn2flow-ai-workspace`.

Entrega homologada: [REQ-103](../human-requests/req-103.md) / [BATCH-105](batch-105.md), `HOMOLOGATED`. Skill #49 e doctor persistente; governança temática, curadoria, cinco lacunas privadas e Optimizer. Gates locais: 218 testes, 95,91% de cobertura, 25/25 evals, 49 skills sem OVER/NEAR e rollout seletivo. Dependência Core REQ-341 ainda explícita. [REP-022](../reports/REP-022-batch105-satellite-infra-and-optimizer.md).

[REQ-105](../human-requests/req-105.md) / [BATCH-107](batch-107.md) homologado por Otávio em 13/12/2026. [REQ-106](../human-requests/req-106.md) / [BATCH-108](batch-108.md) homologado por Otávio em 13/12/2026. [REQ-107](../human-requests/req-107.md) / [BATCH-109](batch-109.md) homologado em 13/12/2026. [REQ-108](../human-requests/req-108.md) / [BATCH-110](batch-110.md) homologado por Otávio em 13/12/2026, com início assistido.

## Status

- `complete`: lote validado e integrado.
- `in-progress`: tarefas ativas sendo executadas pelo Executor.
- `ready-for-review`: implementação e validação técnica concluídas, aguardando aceite humano.
- `ready-for-intake`: reservado, aguardando briefing humano.
- `blocked`: depende de decisão adicional.

## Histórico consolidado

- **BATCH-000 a BATCH-003**: onboarding, reorganização bilíngue e otimizações iniciais; detalhes nos arquivos do lote e em `validation/archive/validation-001-003.md`.
- **BATCH-006 a BATCH-032**: lotes concluídos; detalhes preservados em [sdd/implementation/archive/](archive/) e no histórico Git.

| Batch | Resumo | Registro arquivado |
| --- | --- | --- |
| **BATCH-004** | Integração MCP para agentes locais | [batch-004](archive/batch-004-mcp-integration.md) |
| **BATCH-005** | Governança SDD em CI/CD | [batch-005](archive/batch-005-sdd-governance-ci.md) |
| **BATCH-050** | Regra dos 10 ativos e comando de arquivamento | [batch-050](archive/batch-050.md) |
| **BATCH-051** | Preferências de workspace e prompt SDD | [batch-051](archive/batch-051.md) |
| **BATCH-052** | Publicação SSH de projetos | [batch-052](archive/batch-052.md) |
| **BATCH-053** | Loading, resiliência VM e busca de docs | [batch-053](archive/batch-053.md) |
| **BATCH-054** | SSH no css:audit, Confirmação Remota em VM, Saneamento de Notificações, Status Bar VM e Busca de Docs | [batch-054](archive/batch-054.md) |
| **BATCH-055** | Logs VM com sudo, Sincronização do CLI, Rebuild SSH Duplo, Tailwind Global e Asserções Portáveis | [batch-055](archive/batch-055.md) |
| **BATCH-056** | Memory Gardening do Ecossistema SDD e Validação de Publicação de Release | [batch-056](archive/batch-056.md) |
| **BATCH-057** | Consolidação Canônica e Sincronização Global das 39 Skills nos 5 Repositórios | [batch-057](archive/batch-057.md) |
| **BATCH-058** | Incorporação Canônica das Armadilhas 7, 8 e 9 e Sincronização Global nos 5 Repositórios | [batch-058](archive/batch-058.md) |
| **BATCH-059** | Migração de Configurações para .gemini/config.json e Antigravity v2.16+ | [batch-059](archive/batch-059.md) |
| **BATCH-060** | Skill canônica `c2f-documentation` e propagação aos kits | [batch-060](archive/batch-060.md) |
| **BATCH-061** | Auditoria Ampla do Ecossistema SDD, Poda de Arquivos Gigantes e Cristalização em Skills | [batch-061](archive/batch-061.md) |
| **BATCH-062** | Incorporação Canônica dos Aprendizados de E-commerce nas Skills e Criação da Skill c2f-payment-gateways | [batch-062](archive/batch-062.md) |
| **BATCH-063** | Choques das entregas na extensão do VS Code | [batch-063](archive/batch-063.md) |

## Lote atual

[REQ-102](../human-requests/req-102.md) / [BATCH-104](batch-104.md) (`HOMOLOGATED` em 2026-12-01). Transporte do Core REQ-314, Gate Final do Arquiteto, EVAL-022/023 e [REP-021](../reports/REP-021-batch104-core-transport-and-architect.md).

[REQ-100](../human-requests/req-100.md) / [BATCH-102](batch-102.md) (complete, homologado em 2026-12-01). Chrome DevTools MCP 1.14+, FB-009, subskill bilíngue + EVAL-020 (20/20), 223 testes Python (96,22%), OVER: 0, higiene DEC-136 e rollout em 5/7 satélites com origin. [Relatório FEAT-017](../reports/archive/REP-019-batch102-chrome-devtools-and-dec136.md).

[REQ-099](../human-requests/req-099.md) / [BATCH-101](batch-101.md) (complete, homologado em 2026-11-27). Checklist de ativação de idiomas, EVAL-019 com 19/19, 223 testes Python (96,22%), OVER: 0 e rollout em sete satélites.

[REQ-098](../human-requests/req-098.md) / [BATCH-100](archive/original/batch-100.md) (complete, homologado em 2026-11-26). Saneamento de links em `validation/archive/` e EVAL-018 (18/18).
[REQ-097](../human-requests/req-097.md) / [BATCH-099](archive/batch-099.md) (complete, homologado em 2026-11-26). Regra de dist/ por modo de deploy (Lab/SSH vs HTTP-only) e REQ-306 em duas skills, EVAL-017 e rollout em 7 satélites.
[REQ-096](../human-requests/archive/original/req-096.md) / [BATCH-098](archive/batch-098.md) (homologado e arquivado). Sincronização remota de skills, VSIX 1.2.4 e workflow semanal opcional.

## Histórico de lotes arquivados — BATCH-068 a BATCH-075

| Batch | Status | Escopo | Alvo de validação | Observações |
| --- | --- | --- | --- | --- |
| **BATCH-068** | complete | Memory Gardening Global do Ecossistema SDD: Poda de Arquivos Gigantes, Saneamento da Regra dos 10 e Limpeza de Sobras Locais | [batch-068.md](archive/original/batch-068.md) | REQ-066 homologada; dumps gigantes podados no Core, DECISION-LOG e VALIDATION-CHECKLIST saneados (<50KB), worktrees e backups .bak removidos, 124/124 npm test, review-068.md aprovado. |
| **BATCH-069** | complete | Fundação Estrutural do MDD (Memory Driven Development), Sistema Hierárquico de index.md com Compactação Dual e Incorporação das Lições do BL-028 | [batch-069.md](archive/batch-069.md) | REQ-067 homologada; fundação MDD (00, 01, 02), 50 índices, 44 skills (c2f-ai-features), Armadilhas 18 e 19, 39 alvos PASS, 124/124 testes, review-069.md aprovado. |
| **BATCH-070** | complete | Propagação da Transição Estrutural MDD nos 7 Repositórios Satélites do Ecossistema Conn2Flow | [batch-070.md](archive/batch-070.md) | REQ-068 homologada; migração nos 7 satélites, Tríade 00, 01, 02 e 44 skills, review-070.md aprovado. |
| **BATCH-071** | ready-for-review | Implementação das Aplicações em Python: MDD Client CLI & Daemon (ARCH-010) e MDD Hub & Documentation Watcher (ARCH-011) | [batch-071.md](archive/batch-071.md) | REQ-069 aprovada; desenvolvimento modular em Python 3.11+ em tools/mdd-client e tools/mdd-hub com pytest |
| **BATCH-072** | complete | Revamp da Documentação Pública: Modernização dos READMEs Raiz e Descentralização em docs/ | [batch-072.md](archive/batch-072.md) | REQ-070 homologada; 23 docs, 11 pares, 252 links PASS, 44 skills, review-072.md aprovado. |
| **BATCH-073** | complete | Padronização Canônica das Memórias de Engenharia em Inglês (03 e 04), Integração com raw/ e Boilerplates | [batch-073.md](archive/batch-073.md) | REQ-071 aprovada; renomeação para 03-memory-engineering-chief e 04-memory-engineering-execution, uso de raw/ e skeletons |
| **BATCH-074** | complete | Implementação da Trava Tripla MDD: Metadata Header com Auto-Cura de Índices, Handoffs Adaptáveis e Pasta Canônica memory/human-reviews/ | [batch-074.md](archive/batch-074.md) | REQ-072 homologada em rev-074.md; cabeçalho YAML frontmatter, auto-cura/mutação via CLI (PHP/Python) com fallback, 45ª skill c2f-mdd-indexing-and-handoffs, pasta human-reviews/ |
| **BATCH-075** | complete | Consolidação Harmônica das Branches MDD (REQ-071 e REQ-072), Resolução de Conflitos e Unificação na main | [batch-075.md](archive/batch-075.md) | REQ-073 aprovada; merge de feat/req-071 em feat/req-072, testes 100% verde (pytest e VS Code) e merge final na branch main |

## Entrega atual

[REQ-101](../human-requests/req-101.md) / [BATCH-103](batch-103.md) (complete, homologado em 2026-12-01). FEAT-015, saneamento e gate UTF-8, EVAL-021 (21/21), 231 testes Python (96,22%) e rollout nos cinco satélites elegíveis. [REP-020](../reports/archive/original/REP-020-batch103-resource-system.md).

[REQ-100](../human-requests/req-100.md) / [BATCH-102](batch-102.md) (complete, homologado em 2026-12-01). Chrome DevTools MCP 1.14+, FB-009, subskill bilíngue + EVAL-020 (20/20), 223 testes Python (96,22%), OVER: 0, higiene DEC-136 e rollout em 5/7 satélites com origin. [Relatório FEAT-017](../reports/archive/REP-019-batch102-chrome-devtools-and-dec136.md).

[REQ-099](../human-requests/req-099.md) / [BATCH-101](batch-101.md) (complete, homologado em 2026-11-27). Checklist de ativação de idiomas, EVAL-019 com 19/19, 223 testes Python (96,22%), OVER: 0 e rollout em sete satélites.

[REQ-098](../human-requests/req-098.md) / [BATCH-100](archive/original/batch-100.md) (complete, homologado em 2026-11-26). 0 links quebrados, EVAL-018 (18/18), 222 testes Python com 96,21% e OVER: 0.
[REQ-097](../human-requests/req-097.md) / [BATCH-099](archive/batch-099.md) (complete, homologado em 2026-11-26). Gate local PASS, 222 testes Python com 96,21%, EVAL-017 (17/17) e OVER: 0.
[REQ-096](../human-requests/archive/original/req-096.md) / [BATCH-098](archive/batch-098.md) (homologado e arquivado). Gate local PASS, 222 testes Python com 96,21% e extensão 172/172. [Relatório FEAT-017](../reports/REP-018-batch098-remote-skill-sync.md).

[REQ-095](../human-requests/archive/req-095.md) / [BATCH-097](archive/batch-097.md) (ready-for-review). VSIX 1.2.3, EVAL-016 e rollout confirmado nos sete satélites.

[REQ-094](../human-requests/archive/req-094.md) / [BATCH-096](archive/batch-096.md) (`ready-for-review`) valida o gate Python em 96,32%, entrega a extensão VS Code 1.2.2 e restabelece a janela de dez seções do checklist. [Relatório FEAT-017](../reports/REP-016-batch096-ci-hub-i18n-and-memory.md).

## Entregas anteriores

[REQ-093](../human-requests/archive/req-093.md) / [BATCH-095](archive/batch-095.md) (`ready-for-review`) entrega a extensão v1.2.1 (UTF-8, triagem no menu, progresso, hub externo, domínio do projeto), `domains/` + `mdd bootstrap` (ARCH-019 Fase 1), FB-004/FB-007 e a 1ª rodada do Optimizer (0 skills OVER, eval 15/15). [Relatório FEAT-017](../reports/REP-015-batch095-domains-bootstrap-and-optimizer.md).

[REQ-092](../human-requests/archive/req-092.md) / [BATCH-094](archive/batch-094.md) (`HOMOLOGATED`) entregou VSIX v1.2.0 validado, saneamento cirúrgico de 57 sobras de skills, documentação bilíngue e inventário DEC-136. [Relatório FEAT-017](../reports/REP-014-batch094-vsix-skills-and-curation.md).


REQ-091 / BATCH-093 (`ready-for-review`): Fase 4 (final) do ARCH-018. Quarentena por recorrência em `mdd feedback` (origem `(repo, batch)`, `--force-ready` nos dois MCP), `--budget-report`, aviso de divergência entre cópias EN, `mdd eval` determinístico com 13 cenários, FB-001..003 aceitos e aplicados em PT-BR/EN (gate: pytest 153/153, EVAL-PASS 13/13). Rollout das 48 skills em 7 satélites via worktrees isoladas já removidas; `conn2flow-home` e `conn2flow-mkt` intocados. [Relatório](archive/batch-093.md).

REQ-090 / BATCH-092 (`ready-for-review`): Fase 3 do ARCH-018. Aba MDD Hub & Skills Control na extensão (servidores + triagem de feedbacks), fila serial no stdio do hub, tools de feedback no MCP Python, `docs/` em 48 skills, poda do checklist e, no Core via worktree isolada já removida, `ai:archive-memory` com `reports/` e `--status` publicado em `origin/main` (`6e146f7aa8b6`). [Relatório](archive/batch-092.md).

REQ-089 / BATCH-091 (`ready-for-review`): Fase 2 do ARCH-018 só na matriz. `mdd feedback submit/list/triage` com inbox `memory/inbox/feedback/`, tools MCP `submit_skill_feedback`/`list_skill_feedback` no `conn2flow-hub`, 4 personas conectadas e notas do REP-010. Auditoria PASS e pytest 141/141. [Relatório](archive/batch-091.md).

REQ-088 / BATCH-090 (`ready-for-review`): Fase 1 do ARCH-018 só na matriz. Cinco personas `c2f-persona-*` com aliases no sync, 48 skills, índice de skills, `subskills/` com piloto Mercado Pago e `memory/learnings/`. Auditoria PASS e pytest 130/130. [Relatório](archive/batch-090.md).

[REQ-084](../human-requests/archive/req-084.md) / [BATCH-086](archive/batch-086.md) atualizou três skills PT-BR/EN e aplicou a regra dos dez ativos.

[REQ-080](../human-requests/archive/req-080.md) / [BATCH-082](archive/compacted/batch-082-4a26865308ed.md) está concluído e arquivado com o original íntegro. O [BATCH-083](archive/compacted/batch-083-95aade2d8707.md) homologado também foi arquivado.

REQ-087 / BATCH-089 (`ready-for-review`): Fase 0 do ARCH-018 executada só na matriz. Quinze skills PT-BR/EN, saneamento SDD→MDD e MDD explicitado como evolução do SDD. Auditoria PASS e pytest 119/119. [Relatório](archive/batch-089.md).

REQ-083 / BATCH-085 (`ready-for-review`) aplicou os ajustes do REP-005 e a paridade PHP, com sete satélites publicados e dois sem `origin`. As worktrees foram removidas. [Relatório](archive/batch-085.md).

REQ-082 / BATCH-084 (`ready-for-review`): As três fases foram validadas em Categoria B, com 102 cópias verificadas na segunda propagação. O lote aguarda homologação final e integração na main. [Relatório](archive/batch-084.md).

REQ-079 / BATCH-081 (`ready-for-review`): Motor de Banco de Dados MDD (`SQLite3 + FTS5` local em `memory/.mdd.sqlite` e compatibilidade 1:1 com `ai_memories` no `conn2flow-site`), detalhado em [batch-081.md](batch-081.md) e [req-079.md](../human-requests/req-079.md).

REQ-077 / BATCH-079: governança validada; duas worktrees seguras removidas e 15 preservadas conforme decisão humana, em [batch-079.md](batch-079.md). Continuidade REQ-078 / BATCH-080 autorizada expressamente no chat de 2026-11-05.

REQ-078 / BATCH-080: implementação pronta para revisão; 46 skills EN, registro de hashes e auditoria de drift, Python 138 e extensão 133 PASS. [Relatório](batch-080.md). Homologação humana pendente.

`REQ-076` (`BATCH-078`): limpeza segura executada, com preservação de trabalho não integrado, árvores sujas e repositório sem remote. Evidências no lote; homologação humana não atribuída.

| Batch | Estado técnico | Escopo | Evidências |
| --- | --- | --- | --- |
| BATCH-078 | ready-for-human-review | Limpeza Git, arquivamento dual e saneamento de derivados do Site | [batch-078.md](batch-078.md), [REV-078](../human-reviews/rev-078.md) |
| BATCH-076 | ready-for-human-review | MCP nativo, UI Bridge MDD e migração home | [batch-076.md](archive/batch-076.md), [REV-076](../human-reviews/rev-076.md) |
| BATCH-077 | ready-for-human-review | Quatro skills MDD, proporcionalidade de build e propagação segura | [batch-077.md](batch-077.md), [REV-077](../human-reviews/rev-077.md) |

[Archived history](<archive/compacted/BATCH-INDEX-fe51f34e6321.md>)
