# BATCH-116 · Frente C · Evidências finais (regressão e instruções)

Código dos instaladores congelado por A e B; execução final em 15/12/2026 (horário local, UTC-3). Pasta de trabalho curta (scratchpad/m116*), sem projetos reais, sem rede.

## Totais

| Execução | Início / fim | APROVADO | FALHOU | PULADO |
| --- | --- | --- | --- | --- |
| Casos novos/alterados (dois-carimbos nos 7 kits x 2 shells, trava-orfa e m-r1) | 17:18:34 / 17:20:24 | 22 | 0 | 0 |
| [Matriz 112](matriz-112.txt) (7 kits x 2 shells x 2 idiomas x 4 estados) | 17:20:24 / 17:28:52 | 112 | 0 | 0 |
| [Complementares](complementares.txt) (7 kits x sh e ps1, pt-br; o caso m-r1 roda uma vez por shell) | 17:28:52 / 17:46:52 | 436 | 0 | 0 |
| [Validação integrada](validacao-integrada-final.txt) | 17:46:58 / 17:47:02 | check-agent-rules, generate-skills-index --check (50 skills), mdd eval e preflight REQ-114 passam (exit 0) | 0 | 0 |

Por shell na matriz: sh 56 APROVADO, ps1 56 APROVADO, 0 FALHOU, 0 PULADO. Complementares: sh 218 e ps1 218 APROVADO, 0 FALHOU, 0 PULADO.

## Matriz final por kit x idioma x shell (estados na ordem nenhuma, so-memory, so-sdd, ambas)

| Kit | pt-br sh | pt-br ps1 | en sh | en ps1 |
| --- | --- | --- | --- | --- |
| private-project-claude-kit | ok ok ok ok | ok ok ok ok | ok ok ok ok | ok ok ok ok |
| private-project-copilot-kit | ok ok ok ok | ok ok ok ok | ok ok ok ok | ok ok ok ok |
| spec-driven-claude-kit | ok ok ok ok | ok ok ok ok | ok ok ok ok | ok ok ok ok |
| spec-driven-codex-kit | ok ok ok ok | ok ok ok ok | ok ok ok ok | ok ok ok ok |
| spec-driven-copilot-kit | ok ok ok ok | ok ok ok ok | ok ok ok ok | ok ok ok ok |
| spec-driven-cursor-kit | ok ok ok ok | ok ok ok ok | ok ok ok ok | ok ok ok ok |
| spec-driven-gemini-kit | ok ok ok ok | ok ok ok ok | ok ok ok ok | ok ok ok ok |

Por combinação: --dry-run (exit 0, árvore idêntica), instalação sem --migrate-sdd com sdd/ (exit 3, árvore idêntica), migração (exit 0, prova por hash, state=completed, token sdd/ ausente nos pontos de entrada, hooks resolvendo memory/, links de CURRENT) e repetição idempotente.

## Casos pulados

Nenhum. Link simbólico e junção puderam ser criados neste ambiente (junção NTFS), então link-simbolico, i3 e m-r1 rodaram. Se o SO impedir a criação, o harness marca PULADO com o motivo.

## Limitação conhecida (não é reprovação)

[limite-caminho-ps1.txt](limite-caminho-ps1.txt): o PowerShell 5.1 estoura o limite de 260 caracteres em destinos longos (243 e 219 caracteres: exit 1 sem alterar nada; 195: exit 5 com árvore original preservada; 171: sucesso). Falha segura; usar caminho curto. A matriz e os complementares usam pasta curta. (A rodada final dos instaladores pode ter trocado o exit 1 por 2 nesse limite; o teste de limite foi feito na rodada 3 e não foi repetido.)

## Outros arquivos

- [00-antes.txt](00-antes.txt): prova "antes" (instaladores anteriores ao lote, 56 execuções).
- [matriz-112-pre-d.txt](matriz-112-pre-d.txt), [matriz-112-pre-r2.txt](matriz-112-pre-r2.txt), [complementares-pre-r2.txt](complementares-pre-r2.txt): execuções anteriores aos pareceres de D, mantidas como histórico; não valem como finais.
- [rodada4-antes-correcoes.txt](rodada4-antes-correcoes.txt), [rodada5-casos-alterados.txt](rodada5-casos-alterados.txt), [casos-novos-a.txt](casos-novos-a.txt), [casos-novos-b.txt](casos-novos-b.txt), [casos-novos-c.txt](casos-novos-c.txt), [validacao-integrada.txt](validacao-integrada.txt).
- Harness: scripts/tests/check-installers-memory.cjs; fixtures em scripts/tests/fixtures/installers-memory/. Reprodução: node scripts/tests/check-installers-memory.cjs --work-dir <pasta curta> --comp-kits all --out <arquivo>.
