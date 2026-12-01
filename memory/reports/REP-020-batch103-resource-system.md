---
id: "REP-020"
title: "FEAT-015: receita de dados de módulo e armadilhas de portal"
status: "HOMOLOGATED"
date: "2026-12-01"
author: "executor"
target_repo: "conn2flow-ai-workspace"
batch: "BATCH-103"
summary_short: "Verificação do compilador, ajuste nas skills de portal e evidências de paridade e rollout local."
summary_medium: "Relatório FEAT-017 da REQ-101. Registra a origem das lacunas, os comportamentos confirmados no Core e as verificações locais."
---

# REP-020 — FEAT-015 no BATCH-103

## Contexto da rodada

Matriz `conn2flow-ai-workspace` em `C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace`. [REQ-101](../human-requests/req-101.md) · [BATCH-103](../implementation/batch-103.md). Topologia dupla, autonomia supervisionada, Categoria B.

## Dificuldades e atritos

- A Regra #6 exemplificava `deletar` com nomes de colunas. O atualizador exige seletores com valores e executa exclusão física. A skill agora documenta a chave natural completa ou o valor de PK, a confirmação humana exigida pelo DEC-136 e o efeito de `forcar_atualizacao` nas proteções.
- O wrapper `c2f resources:sync` não encaminha `--project-path`. A receita remete ao pipeline de projeto, cujo script chama o compilador com esse argumento. A verificação foi feita em `ResourcesSyncCommand.php`, `atualizacao-dados-recursos.sh` e `coletarConfigsTabelas()`.

## Lacunas de skills

A receita de sementes de portal era encontrada na skill de documentação. Em recursos e pipeline faltavam o caminho do projeto e o ciclo de vida completo. As personas precisavam explicitar a regra dinâmica 1..N e a exceção de último recurso. As skills de widgets, templates e Tailwind receberam as orientações nos pontos em que são aplicadas.

## Solução validada

A subskill contém exemplos JSON conferidos contra `conn2flow-site` e `website-conn2flow`. O exemplo de `publisher_highlights` veio do segundo repositório, pois essa entrada não está no manifesto atual do primeiro. A política de exceção exige evidência da inviabilidade mesmo com novo tipo, aviso explícito, justificativa e registro do mecanismo na saída e em `batch-YYY.md`. Nenhuma exceção foi usada na execução deste lote de skills.

O EVAL-021 cobre os procedimentos das sete skills em PT-BR e EN. A falha no estado anterior e a passagem depois da implementação estão registradas no lote.

## Sugestão para a matriz

Use a receita de recursos como referência única para sementes de portal em novos briefings. Preserve os exemplos de cada caso junto à skill de recursos e valide alterações nos contratos de diretivas contra o compilador e o atualizador do Core.

## Adendo 1 e gate preventivo

O detector contou 168 sequências nos três arquivos canônicos e 168 nas 21 traduções EN. As contagens canônicas de 66, 58 e 44 incluem caracteres Windows-1252 fora da faixa de continuação ISO-8859-1. Os espelhos PT-BR foram refeitos pelo sincronizador. A auditoria final de texto encontrou zero ocorrências em templates e docs. O gate do gerador falha antes da escrita do índice e os oito casos automatizados cobrem corrupção na fonte, nas subskills e nos kits traduzidos, inclusive bytes inválidos. O workflow Python roda também para mudanças nessas fontes.

## Propagação e verificação

A auditoria dos 19 alvos retornou PASS com zero divergências e zero drift. EVAL-PASS 21/21, 231 testes Python, 96,22% de cobertura, uma depreciação de Starlette/AnyIO e `OVER: 0`. Cinco satélites receberam 180 arquivos, conferidos por SHA-256 exato. Em Lumix o preflight detectou dois aliases legados ignorados pelo Git. Isolei temporariamente os dois diretórios, executei novamente `--local` no Lumix e restaurei os aliases com hashes idênticos. `conn2flow-site` e `website-conn2flow` foram pulados por alterações locais. `conn2flow-home` e `conn2flow-mkt` foram pulados por ausência de `origin`. Zero worktrees adicionais. Os detalhes dos gates e caminhos estão no BATCH-103.


## Preservação durante o arquivamento

O reparador de links do Core também reancorou links em dois snapshots Markdown sob archive/original/. Os bytes anteriores ao reparo foram preservados em .md.txt e os SHA-256 foram registrados nas sínteses. Os Markdown continuam disponíveis para leitura com os links atualizados.
