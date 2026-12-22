---
id: "BATCH-116"
title: "Memória única nos instaladores dos sete kits"
status: "ready-for-review"
date: "2026-12-14"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Instalar memory/ em projetos novos, preservar o legado e impedir a criação involuntária de duas memórias."
summary_medium: "Contrato comum aos sete pares de instaladores Shell e PowerShell.\nTestes isolados nos dois idiomas, sem migração de projetos reais."
request: "REQ-114"
category: "B"
branch: "main"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-116 · R2 · Instalação e migração isoladas

[REQ-114](../../human-requests/infra-agentes/req-114.md) · [CR-002](../../change-requests/CR-002-memoria-unica-instaladores.md).

## Aprovação e despacho · 15/12/2026

- Otávio aprovou expressamente a CR-002 R2 e a REQ-114 R2 em 15/12/2026, com execução integral em lote único. O acionamento R2 substitui o anterior. Registrado por `mdd meta set`: CR-002 e REQ-114 `APPROVED`, BATCH-116 `IN_PROGRESS`.
- Migração e retirada de `sdd/` autorizadas exclusivamente nos destinos descartáveis de teste deste lote. Sem satélites, projetos reais, commit, push, deploy ou distribuição.
- Preflight `mdd req preflight REQ-114 --path .`: exit 0, 5 links encontrados, 0 erros.
- `main`. Diffs prévios dos BATCH-114/115 preservados, inclusive nos instaladores spec Claude e Copilot, sem assumir autoria.
- Coordenação: Arquiteto de Execução Opus 5.5 Medium, via Agent nativo, sem recursão. A Shell Opus 5.5, B PowerShell Opus 5.5, C regressão e instruções Sonnet 5.5, D revisor independente Opus 5.5 somente leitura. Esforço médio solicitado, não observável no subagente.

- [x] Registrar autorização explícita R2, preflight, atribuições e diffs prévios.
- [x] Provar migração apenas em fixtures, manifesto de integridade, colisões sem escrita, recuperação e ausência de sdd/ ativa após sucesso.
- [x] Inventariar consumidores residuais para desativação futura na matriz, sem retirar arquivos reais.
- [x] Conferir paridade dos sete pares de instaladores e hooks.
- [x] Registrar resultados dos 112 cenários básicos e casos complementares.
- [x] Revisar documentação, testes, regressões e entregar parecer ao Master.

## Pausa · 15/12/2026

Otávio pediu pausa (saída do Windows) logo após o despacho de A, B e C. Os três foram interrompidos ainda na leitura de contexto, sem nenhuma escrita: não existe `scripts/lib/`, os diffs em instaladores, `check-agent-rules.cjs` e fixtures são dos lotes 114/115. Retomada: reacionar A, B e C pelo mesmo contrato (`memory/raw/active/batch-116/contrato-comum.md`).

## Pausa 2 · 15/12/2026

Otávio pediu pausa para reiniciar o computador, no meio da rodada 2. Estado no momento da pausa:
- A (Shell): checkpoint 1 com 79/79 PASS, 73 anteriores e 6 do cenário P2/P4; a amostra dos 7 kits ainda não tinha sido refeita.
- B (PowerShell): descartou a rodada antiga, que misturava código antigo e novo, e estava recomeçando o checkpoint 1 com as decisões da seção 8.
- C: ajustes P1/P4/P5 do harness em andamento.
Nenhum processo de teste ficou rodando. Retomada: reacionar A, B e C pelo SendMessage, pela seção 8 do contrato-comum.md.

## Aviso do Core REQ-359 (Tailwind rápido) · 15/12/2026

O aviso pede o merge antes do próximo deploy. Não se aplica a este lote: o BATCH-116 é categoria B, sem deploy nem pipeline do Core. Nada foi aplicado. O checkout do Core estava em `feat/req-358-polimento-distribuido-e-ui3`, com 10 alterações locais de outra frente, e `feat/req-359` não estava integrada. Não houve medição de tempo da etapa Tailwind.

## Fechamento · 15/12/2026

Retorno ao Master: [REP-029](../../reports/REP-029-batch116-memoria-unica-instaladores.md).
- Matriz final com o código congelado: 112/112. Complementares nos 7 kits: 436/436. Nenhum caso pulado.
- Revisão independente: REQUEST-CHANGES nas rodadas 1 e 2; RECOMMEND-APPROVAL na rodada 3.
- Validação integrada: `check-agent-rules` 0, índice de skills PASS (50), `mdd eval` EVAL-PASS, preflight REQ-114 exit 0.
- Contrato e decisões: [contrato-comum.md](../../raw/active/batch-116/contrato-comum.md). Dependências SDD remanescentes: [inventário](../../raw/active/batch-116/inventario-sdd-remanescente.md), com o MCP Hub (`sdd/sessions/`) como risco mais alto.
- Sem commit, push, deploy ou distribuição. Homologação de Otávio.

## Parecer do Master · 15/12/2026

Favorável ao escopo em Git Bash e Windows PowerShell 5.1. Conferidos 112 e 436 casos distintos aprovados nos registros, sem repetir integralmente as instalações. Reexecutados verificador, índice de 50 skills, mdd eval e preflights da REQ e CR. Complementares só PT-BR. Sem evidência em PowerShell 7, Linux, macOS ou placeholders do OneDrive. Conferir a alteração adicional do Copilot e diffs mistos antes do commit. Aguarda homologação humana.

Precisões sobre o REP-029. Em c/00-antes.txt, dos 14 casos somente memory/, dez criaram a árvore completa, dois do spec Copilot criaram a estrutura de suporte e dois do spec Claude preservaram somente memory/. A execução libera a própria trava ao sair normalmente. Trava preexistente ou órfã causa saída 2 e exige conferência do operador.

O Master chamou logSessionEvent do dist em raiz temporária contendo apenas memory/. Resultado sdd/sessions/batch-116-stream.md e duas árvores. O teste sessionTimeline.test.cjs exige esse caminho antigo. Prosseguir pela [REQ-115](../../human-requests/infra-agentes/req-115.md). Depois tratar extensão (já reconhece memory/ parcialmente), skills PT/EN, revisor Gemini, sync reverso e retirada controlada dos consumidores antigos. Antes da distribuição verificar opção inválida no Codex Shell, CRLF e demais plataformas.
