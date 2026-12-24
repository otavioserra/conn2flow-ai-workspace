# BATCH-116 · Frente C · Evidências finais (regressão e instruções)

Código dos instaladores congelado por A e B; execução final em 15/12/2026 (horário local, UTC-3). Pasta de trabalho curta (scratchpad/m116*), sem projetos reais, sem rede.

## Totais

| Execução | Início / fim | APROVADO | FALHOU | PULADO |
| --- | --- | --- | --- | --- |
| Casos novos/alterados (dois-carimbos nos 7 kits x 2 shells, trava-orfa e m-r1) | 17:18:34 / 17:20:24 | 22 | 0 | 0 |
| [Matriz 112](matriz-112.txt) (7 kits x 2 shells x 2 idiomas x 4 estados) | 17:20:24 / 17:28:52 | 112 | 0 | 0 |
| [Complementares](complementares.txt) (7 kits x sh e ps1, pt-br; o caso m-r1 roda uma vez por shell) | 17:28:52 / 17:46:52 | 436 | 0 | 0 |
| [Validação integrada](validacao-integrada-final.txt) | 17:46:58 / 17:47:02 | check-agent-rules, generate-skills-index --check (50 skills), mdd eval e preflight REQ-114 passam (exit 0) | 0 | 0 |

> Nota de 24/12/2026 (REQ-143): 2 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/batch-116/c/matriz-112.txt`, SHA-256 `c6c73749fd60b0e0d32d43eef1fc2231ef79305b3af77fcc7839f744071194df`. O que provava: matriz final: 112 de 112.
> - `memory/raw/active/batch-116/c/complementares.txt`, SHA-256 `b49e1a1dc3e97f250833cbe628d45b290579c4dbf748d2a385d299e6114dce6b`. O que provava: complementares finais: 436 de 436.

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

> Nota de 24/12/2026 (REQ-143): `memory/raw/active/batch-116/c/limite-caminho-ps1.txt` saiu do versionamento público por confirmação de Otávio (DEC-008). O link acima não abre no GitHub: o arquivo permanece só na cópia local. SHA-256 do conteúdo guardado no Git (fim de linha LF): `bcaeff4280ef17767d60d1f8839d07706bf72f09fdf1f055970106933b6d020b`. O que provava: limite de 260 caracteres no PowerShell 5.1: falhas sem perda de arquivos.

## Outros arquivos

- [00-antes.txt](00-antes.txt): prova "antes" (instaladores anteriores ao lote, 56 execuções).
- [matriz-112-pre-d.txt](matriz-112-pre-d.txt), [matriz-112-pre-r2.txt](matriz-112-pre-r2.txt), [complementares-pre-r2.txt](complementares-pre-r2.txt): execuções anteriores aos pareceres de D, mantidas como histórico; não valem como finais.
- [rodada4-antes-correcoes.txt](rodada4-antes-correcoes.txt), [rodada5-casos-alterados.txt](rodada5-casos-alterados.txt), [casos-novos-a.txt](casos-novos-a.txt), [casos-novos-b.txt](casos-novos-b.txt), [casos-novos-c.txt](casos-novos-c.txt), [validacao-integrada.txt](validacao-integrada.txt).
- Harness: scripts/tests/check-installers-memory.cjs; fixtures em scripts/tests/fixtures/installers-memory/. Reprodução: node scripts/tests/check-installers-memory.cjs --work-dir <pasta curta> --comp-kits all --out <arquivo>.

> Nota de 24/12/2026 (REQ-143): 8 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/batch-116/c/00-antes.txt`, SHA-256 `21015bca4527e8ea25f98e5dece3af59d8dda4e2271c9b13aa1a83a77881afca`. O que provava: 56 execuções dos instaladores anteriores ao lote.
> - `memory/raw/active/batch-116/c/matriz-112-pre-r2.txt`, SHA-256 `2526f401ad9be69691763488f1f445ad6a291df43ff931d5a52bccdf938ce225`. O que provava: matriz anterior ao parecer da rodada 2: 112 de 112.
> - `memory/raw/active/batch-116/c/complementares-pre-r2.txt`, SHA-256 `9a64fdb8fce57b37fdad07e9d14adfa3150480849029aace83f278542c20d159`. O que provava: complementares anteriores ao parecer da rodada 2: 180 de 180.
> - `memory/raw/active/batch-116/c/rodada4-antes-correcoes.txt`, SHA-256 `428947b42bfd102510b25fec1294b9655dd2f99a50b25c2243b48e4be30d133e`. O que provava: casos novos do harness contra o código anterior às correções.
> - `memory/raw/active/batch-116/c/casos-novos-a.txt`, SHA-256 `0f96aee7dd40588ecdbb30124c7966905832707e51c0c8e09d73444562a6445e`. O que provava: 14 de 14 casos novos aprovados.
> - `memory/raw/active/batch-116/c/casos-novos-b.txt`, SHA-256 `a4ef2747658d1c05da026c7f885f7c842151feafd218760514849730d779db8d`. O que provava: 6 de 6 casos novos aprovados.
> - `memory/raw/active/batch-116/c/casos-novos-c.txt`, SHA-256 `5242fd14e3267804bd5115d9b0d4273cabc0f5482d66e25cb10b17d82750c74d`. O que provava: 2 de 2 casos novos aprovados.
> - `memory/raw/active/batch-116/c/validacao-integrada.txt`, SHA-256 `0f1b839150fab5d0ab377f50aeb23ce554dac6668320bf5b116ff8753eede2b9`. O que provava: validação integrada das 15:29, com saída 0.
