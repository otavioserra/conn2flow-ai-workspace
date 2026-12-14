---
id: "FEAT-025"
title: "Ruído de CRLF: .gitattributes com eol=lf e guia de normalização de fim de linha"
status: "ICEBOX"
date: "2026-12-14"
author: "architect-execution"
target_repo: "conn2flow-ai-workspace"
summary_short: "core.autocrlf=true gera avisos em todo commit e agentes alternam fim de linha; propõe .gitattributes com eol=lf e guia."
summary_medium: "Avalia o impacto de .gitattributes eol=lf em conn2flow e conn2flow-site e define guia de normalização, sem renormalizar em massa antes da decisão humana."
---

# FEAT-025 — Higiene de fim de linha (CRLF/LF)

* **Status**: `ICEBOX` (rascunho; renormalização em massa exige decisão humana)
* **Tipo**: Governança / Git / Ferramental
* **Origem**: Observação do Arquiteto de Execução, Bloco 1 (conn2flow REQ-354 / conn2flow-site REQ-244), 2026-12-14
* **Relacionado**: `FEAT-018` (estabilidade de hashes frente a CRLF/LF), `BL-084` do `conn2flow` (plano de `.gitattributes`)
* **Repositórios alvo**: `conn2flow` e `conn2flow-site`; guia no workspace

## Contexto observado

Com `core.autocrlf=true` no Windows, todo commit emite avisos de conversão. Agentes alternam o fim de linha dos arquivos que editam e alguns testes só passam no clone LF do `ssh lab`.

## Problema

Diffs ruidosos, risco de hash divergente em skills e testes dependentes do ambiente.

## Proposta

1. Avaliar o impacto de um `.gitattributes` canônico (`* text=auto eol=lf`, com exceções para `*.bat`/`*.ps1` em CRLF se necessário) nos dois repositórios: quantidade de arquivos afetados e efeito em recursos com checksum.
2. Se aprovado pelo humano, executar a renormalização em commit isolado, sem misturar com lote funcional.
3. Escrever guia de normalização (skill `c2f-shell-and-windows-traps` e `c2f-dev-scripts`): como editar sem trocar o fim de linha, como verificar e como lidar com `core.autocrlf` por máquina.

## Critérios de aceite sugeridos

1. Relatório de impacto por repositório com número de arquivos e riscos.
2. Após a decisão, `git commit` não emite avisos de CRLF em arquivos de texto.
3. A suíte passa igualmente no Windows e no clone LF.
4. Guia publicado nas skills com propagação sem drift de hash.

## Onde se aplica

Guia e skills no workspace; `.gitattributes` nos repositórios `conn2flow` e `conn2flow-site` após decisão humana.
