---
id: "FB-020"
title: "FB-020 — Página Tailwind em layout sem CSS (Fomantic) perde padding/margem: o sidecar page-precompiled vira a 1ª folha e declara só utilities; o Preflight do CSS compilado entra depois e vence. A skil"
status: "READY"
verdict: "PENDING"
date: "2026-12-13"
author: "executor"
target_repo: "conn2flow-ai-workspace"
repo: "conn2flow-site"
request: "REQ-240"
batch: "BATCH-228"
persona: "executor"
skill: "c2f-tailwind-css-architecture"
kind: "gap"
severity: "medium"
scope: "global"
recurrence: "2"
evidence: "conn2flow/gestor/bibliotecas/gestor.php:694-756 (gestor_css_precompiled_ordenar conta com layout-precompiled); distribuido-conn2flow.local/subscription/: 1º <style> page-precompiled @layer [properties, utilities], compiled depois declara theme,base,components,utilities; .p-8 computado 0px; corrigido com bundle (conn2flow-site BATCH-228 §1.1)"
summary_short: "Página Tailwind em layout sem CSS (Fomantic) perde padding/margem: o sidecar page-precompiled vira a 1ª folha e declara só utilities; o Pref"
github_issue: ""
---

# FB-020 — Página Tailwind em layout sem CSS (Fomantic) perde padding/margem: o sidecar page-precompiled vira a 1ª folha e declara só utilities; o Pref

* **Skill**: `c2f-tailwind-css-architecture` · **Kind**: `gap` · **Severity**: `medium` · **Scope**: `global`
* **Origin**: `conn2flow-site` REQ-240 BATCH-228 (persona `executor`)

## Evidence

conn2flow/gestor/bibliotecas/gestor.php:694-756 (gestor_css_precompiled_ordenar conta com layout-precompiled); distribuido-conn2flow.local/subscription/: 1º <style> page-precompiled @layer [properties, utilities], compiled depois declara theme,base,components,utilities; .p-8 computado 0px; corrigido com bundle (conn2flow-site BATCH-228 §1.1)

## Proposal

Documentar: página Tailwind cujo layout não tem css_precompiled precisa compilar como bundle (ou o pré-compilado deve abrir com @layer theme, base, components, utilities;).
