---
id: "REP-021"
title: "REQ-102: transporte do Core e proatividade do Arquiteto"
status: "HOMOLOGATED"
date: "2026-12-01"
author: "executor"
target_repo: "conn2flow-ai-workspace"
batch: "BATCH-104"
summary_short: "Relatório FEAT-017 sobre a verificação da REQ-314 e a evolução bilíngue das skills."
summary_medium: "Registra diferenças entre o checkout principal e a implementação local do Core, os limites de publicação do rollout e as verificações realizadas."
---

# REP-021 — REQ-102 / BATCH-104

## Contexto da rodada

Matriz `conn2flow-ai-workspace` em `C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, branch `main`. Topologia dupla, autonomia supervisionada, Categoria B. [REQ-102](../human-requests/req-102.md) · [BATCH-104](../implementation/batch-104.md).

## Dificuldades e atritos

O checkout principal do Core ainda mostrava apenas `--skip-css`. A worktree preexistente `conn2flow-req314` continha o novo resolvedor e as flags. A leitura de `CoreTransportResolver.php`, `UsesCoreTransport.php` e `ManagerUpdateAllCommand.php` confirmou que o fallback implícito conclui o build, enquanto um transporte ou alvo explícito indisponível termina com erro. A API atualiza por release ou pacote já presente no servidor.

## Lacunas ou defasagens nas skills

As skills de inspeção e banco confundiam o runtime usado para autenticar, testar ou migrar. `AuthCookieCommand.php` oferece SSH e `DbTestCommand.php` executa PHPUnit a partir do checkout. A documentação orienta autenticação no navegador para ambientes somente API e mantém os testes em banco isolado. `c2f-persona-architect` já previa uma caixa copiável, mas precisava tornar obrigatório o fechamento da resposta, explicitar branch e limitar o conteúdo. A reserva atômica agora segue a autorização Git do modo de autonomia.

Foram consultadas `c2f-persona-executor`, `continue-mdd-batch`, `mdd-workflow`, `c2f-mdd-indexing-and-handoffs`, `c2f-multilingual-skills-governance`, `c2f-documentation-governance`, `project-validation` e `c2f-dev-scripts`.

## Solução validada

As orientações novas citam a REQ-314 e pedem conferir o `--help` da versão instalada. Os EVAL-022/023 falharam antes da edição e passaram com o conteúdo bilíngue. O gate de avaliação verifica o texto das skills e suas traduções. A Categoria B foi validada com checks locais. A auditoria passou em 19 alvos, os evals chegaram a 23/23 e a suíte de 200 testes obteve 95,60% de cobertura. O rollout abrangeu quatro satélites elegíveis e criou zero worktrees. A auditoria de conteúdo distinguiu oito cópias preexistentes com finais CRLF/LF diferentes. O Core, Lumix e Website foram pulados por árvore suja. Home e Mkt foram pulados por ausência de origin.

## Sugestão de melhoria

Em futuros lotes que documentem mudanças do Core em paralelo, registre no briefing os comandos ou arquivos autoritativos e a branch ou worktree onde a implementação pode ser conferida. Isso distingue opções planejadas das opções disponíveis no checkout principal.

