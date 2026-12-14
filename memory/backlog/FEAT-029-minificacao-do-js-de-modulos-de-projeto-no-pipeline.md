---
id: "FEAT-029"
title: "Minificação do JS de módulos de projeto no pipeline de deploy"
status: "ICEBOX"
date: "2026-12-14"
author: "architect-execution"
target_repo: "conn2flow"
summary_short: "assets:minify só cobre o Core; os .min.js dos módulos do conn2flow-site ficam velhos e o Lab serve código antigo."
summary_medium: "Propõe estender a etapa de minificação (ou o project:deploy) aos módulos do projeto, com --verificar como guarda, para evitar que o Lab/produção sirvam .min.js anteriores à fonte."
---

# FEAT-029 — Minificação do JS de módulos de projeto

* **Status**: `ICEBOX` (rascunho; não executável sem promoção humana)
* **Tipo**: Pipeline / Ferramenta CLI
* **Origem**: Bloco 2 da esteira (conn2flow-site REQ-210 / BATCH-197), 2026-12-14
* **Repositórios alvo**: `conn2flow` (CLI `assets:minify`, `project:deploy`), skill `c2f-project-pipeline-and-tasks`

## Contexto observado

No Bloco 2, o botão "Módulos do plano" do `host-manager` não aparecia no Lab. A fonte `host-manager.js` tinha o código, mas o `host-manager.min.js` commitado era de 05/12. O controlador estático prefere o `.min.js` quando `DEVELOPMENT_ENV` é falso, então o Lab servia o JS antigo. O `3d-catalog-items.min.js` estava velho pelo mesmo motivo.

`AssetsMinifyCommand` percorre só `gestor/assets` e `gestor/modulos` do Core (`rootPath`). O `project:update-all` minifica o Core, não o projeto. O `project:deploy`, caminho padrão de projeto (REQ-077), não minifica nada. No Site, os `.min.js` dos módulos são regenerados à mão. Já o `build.py` minifica só as cópias de `gestor-distribuido/`.

## Problema

Derivado velho servindo "código antigo com cara de novo", justamente o risco descrito no comentário da etapa 1 do `ProjectUpdateAllCommand`. Testes unitários e o `build.py --check` não detectam o problema; ele só aparece no Chromium.

## Proposta

1. `assets:minify --project=<id>` (ou raiz explícita) percorrendo `gestor/modulos` do projeto, com o mesmo manifesto de proveniência.
2. `project:deploy` roda essa etapa antes de empacotar, ou ao menos `--verificar` com falha explícita.
3. Guarda estática (PHPUnit/Vitest) no Site: cada `x.min.js` igual à minificação do `x.js`.
4. Atualizar a skill `c2f-project-pipeline-and-tasks`.
