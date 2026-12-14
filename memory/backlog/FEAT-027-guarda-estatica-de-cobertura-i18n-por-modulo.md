---
id: "FEAT-027"
title: "Guarda de cobertura i18n por módulo: acusar módulo exposto em idioma do site sem recursos nesse idioma"
status: "ICEBOX"
date: "2026-12-14"
author: "architect-execution"
target_repo: "conn2flow-site"
summary_short: "Teste estático que detecta módulo exposto em idioma do site sem variáveis/recursos naquele idioma (checkout e subscription-checkout sem es)."
summary_medium: "Os módulos checkout e subscription-checkout do conn2flow-site não tinham recursos es e exibiam inglês; só o Chromium acusou. Propõe guarda estática no CI."
---

# FEAT-027 — Guarda de cobertura i18n por módulo

* **Status**: `ICEBOX` (rascunho; não executável sem promoção humana)
* **Tipo**: Qualidade / Testes / i18n
* **Origem**: Observação do Arquiteto de Execução, Bloco 1 (conn2flow REQ-354 / conn2flow-site REQ-244), 2026-12-14
* **Relacionado**: `BL-095` do `conn2flow-site` (cobertura es do checkout e guarda i18n)
* **Repositórios alvo**: `conn2flow-site` (teste) e `conn2flow` (teste genérico, se couber); skill no workspace

## Contexto observado

Os módulos `checkout` e `subscription-checkout` do `conn2flow-site` não tinham recursos em `es` e mostravam textos em inglês nesse idioma. A falha só foi percebida na inspeção visual no Chromium; nenhum teste estático a acusou.

## Problema

Lacunas de tradução por módulo passam despercebidas até a validação visual, que é cara e tardia.

## Proposta

1. Teste estático (PHPUnit ou script do CLI) que lista os idiomas expostos pelo site, percorre os módulos expostos e falha quando um módulo não tem variáveis, páginas ou templates naquele idioma.
2. Lista de exceções explícita e versionada (módulos intencionalmente monolíngues).
3. Citar a guarda nas skills `c2f-multilingual-system`, `c2f-resources-system` e `project-validation`.

## Critérios de aceite sugeridos

1. Sobre o estado anterior ao Bloco 1, o teste acusa `checkout` e `subscription-checkout` sem `es`.
2. O teste roda no CI/`c2f test` sem acesso a navegador.
3. Exceções documentadas e revisáveis.

## Onde se aplica

Teste no `conn2flow-site`; orientação de skill no workspace, propagada aos satélites.
