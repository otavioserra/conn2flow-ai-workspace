---
id: "RAW-MEMORY-04-2026-12-26-SINTESE"
title: "Síntese do que saiu da memória de execução 04 na poda da REQ-163"
status: "archived"
date: "2026-12-26"
author: "executor"
target_repo: "conn2flow-ai-workspace"
request: "REQ-163"
summary_short: "Registros de 31/08 a 14/12/2026 retirados do arquivo ativo, uma linha por item."
summary_medium: "O arquivo ativo manteve os registros da REQ-113 em diante sem mudança de texto.\nO texto completo de cada item abaixo está no original arquivado."
---

# Memória de execução 04 · síntese da poda de 26/12/2026

[Original integral](../original/04-memory-engineering-execution-07899eedcfed.md) · [Arquivo ativo](../../../04-memory-engineering-execution.md) · [REQ-163](../../../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/req-163.md)

Os 17 registros de REQ-113 a REQ-162 continuam no ativo, com o mesmo texto; só saíram linhas em branco. Saíram ou foram condensados:

| Data | Item | Conclusão | No ativo |
| --- | --- | --- | --- |
| 31/08 | BATCH-044 | `HubTaskWatcher`, linha do tempo de sessões e "Salvar e Executar Release" na extensão; 53/53 | retirado |
| 31/08 | REQ-043 / BATCH-045 | Árvore do painel reorganizada; 54/54 | retirado |
| 01/09 | REQ-044 / BATCH-046 | Prompts da extensão identificam o repositório; 66/66 | regra mantida |
| 01/09 | REQ-045 / BATCH-047 | Versão do instalador vem de `InstallerGuard::VERSION`, não de literal em `index.php`; 76/76 | retirado |
| 01/09 | REQ-046 / BATCH-048 | Tooltips centralizados em `treeTooltipPolicy.ts` e `localizationCatalog.ts`; 79/79 | condensado |
| 02/09 | REQ-047 / BATCH-049 | Limites da poda: bloqueio abaixo de 50 KB / 200 linhas, obrigação em 75 KB / 300 | política mantida |
| 02/09 | REQ-048 a REQ-050 / BATCH-050 a BATCH-052 | Arquivador com reparo de links, preferências em `settings.json` e publicação por SSH | pendência mantida |
| 25/09 | REQ-058 / BATCH-060 | Skill `c2f-documentation` criada e distribuída | retirado |
| 30/09 | REQ-061 / BATCH-063 | Choques das entregas na extensão; 122/122; falta só a homologação visual humana no VS Code | pendência mantida |
| 01/10 | REQ-064 / BATCH-066 | Sete skills com lições de trabalho paralelo; `sync-skills.cjs` audita sem argumentos e protege traduções | retirado; está nas skills |
| 04/11 | ARCH-016 | Fila do Hub sem consumidor, registrada como ideia no backlog (`ICEBOX`) | retirado |
| 27/11 | Checklist vivo | Output style e hook nos kits; propagado a seis satélites, sem `lumix` e `conn2flow-mkt` | pendência mantida |
| 12/12 | REQ-105 / BATCH-107 | Piloto Codex para Claude Code pelo Hub, com fila isolada | condensado |
| 13/12 | REQ-106 / BATCH-108 | Sinais nos dois sentidos, desafio de uso único e canal do Claude; prova real em Android | condensado; pendência mantida |
| 13/12 | REQ-107 / BATCH-109 | Sinais reservados e colisão entre aviso e desafio; 99/99 | condensado |
| 13/12 | REQ-109 a REQ-111 / BATCH-111 a BATCH-113 | Revisões do Kanban e do catálogo DevTools | condensado |
| 13/12 | Preferência de Otávio | Chat curto; detalhes na memória do projeto | mantido em uma linha |
| 14/12 | REQ-112 / BATCH-114 | `mdd req preflight`, revisão financeira e tamanho dos blocos | condensado |
| 14/12 | Transição do Master | Piloto do painel e planejador aceitos | ponteiro para o REP-027 |

Em "Particularidades do ambiente", os itens foram encurtados. Saíram do ativo:

- o esforço de raciocínio de um subagente não é observável;
- arquivar à mão deixa links quebrados (regra que já está em `mdd-memory-gardening`);
- a versão do instalador fica em `InstallerGuard.php`;
- a prova medida do canal e do App Server, com números de versão.
