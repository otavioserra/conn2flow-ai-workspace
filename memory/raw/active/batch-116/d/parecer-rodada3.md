# BATCH-116 · D · Parecer da rodada 3 (conferência pontual)

Revisor D (Opus 5.5), 15/12/2026, somente leitura no repositório; este arquivo é a única escrita. Os casos foram reproduzidos contra o código congelado em `C:/Users/otavi/AppData/Local/Temp/claude/s/135199836280/scratchpad/batch-116-d/r3/`. A matriz não foi rodada; ela está com C. A base é o [parecer da rodada 2](parecer-rodada2.md) e a seção 10 do [contrato](../contrato-comum.md).

**Veredito final: RECOMMEND-APPROVAL.** Os três itens médios da rodada 2 estão resolvidos, e M-R4 foi para o inventário residual por decisão do coordenador. Não encontrei regressão. Sobram só os nits abaixo, que não pedem nova rodada. A aprovação vale com a ressalva de que a matriz final de C termine aprovada.

## Conferência

| Item | Status | Evidência |
| --- | --- | --- |
| M-R1 · junção em pasta fora do kit | **Resolvido** | Destino só com `memory/` e `.claude` como junção, kit Codex: exit 0 nos dois shells, também em `--dry-run`, e o `settings.json` externo continua intacto. Com `sdd/` a migrar, o mesmo arranjo dá exit 2 nos dois shells, sem escrita. A proteção do I3 continua valendo onde o instalador escreveria. |
| M-R3 · trava órfã | **Resolvido** | Matei com `kill -9` uma migração Shell de 1.500 arquivos em `planned`. Ficaram `.lock/owner` com `pid=` e `time=` e o carimbo `planned`. Com a trava presente, Shell (`--migrate-sdd`) e PowerShell (`-DryRun`) saem 2 com a mesma mensagem, que cita PID, hora e o procedimento. Depois que removi a trava, o PowerShell restaurou o carimbo antigo (`restored`) e concluiu num carimbo novo (`completed`). O instalador nunca remove a trava sozinho. Os 14 READMEs documentam a trava na tabela (exit 2) e no parágrafo de recuperação, junto com o limite de 260 caracteres. |
| M-R2 · harness discrimina a ordem | **Resolvido** | O caso `dois-carimbos-incompletos` (`check-installers-memory.cjs:684-714`) monta o carimbo A em `merged` com `memory-before` sem `.oculto`, e o B, criado 1 s depois, em `backed-up`, com `memory-before` igual à união (com `.oculto`). Ele confere essas pré-condições e exige que a raiz restaurada seja igual à original. Da mais nova para a mais antiga, a raiz termina no `memory-before` de A, que é o original. Na ordem inversa terminaria no de B, com `.oculto`, e o caso falharia. |
| `trava-orfa` e `m-r1-…` no harness | Conferidos | Cobrem exit 2 sem escrita com a trava presente (migrar, dry-run e sem flags), a liberação da trava depois da falha induzida, a retomada depois da remoção e o exit 0 com `.claude` como junção no kit Codex. |
| N4 · regex do harness | **Parcial (nit)** | O harness deixou de casar `../sdd/` e `project/sdd/`, mas ainda casa `x./sdd/` e `a/./sdd/`, que os libs não reescrevem (testado em node e em `grep -E`). O efeito é só falso positivo no harness, nunca um caso aceito indevidamente. |
| M2 · passada única de `awk` (Shell) | **Sem regressão** | Bateria de 12 casos no dry-run, todos com o mesmo código e a mesma contagem de conflitos nos dois shells (Shell/PowerShell): BOM com CRLF 4/4; `ID:` maiúsculo 0/0; aspas de um lado só 4/4; `Archive/` 0/0; `x/ARCHIVE/y/` 0/0; `.mD` contra `.MD` 4/4; `...` dentro do bloco 4/4 (`...` não fecha); aspas com espaço interno 4/4; tab depois de `id:` 4/4; espaço antes de `---` 0/0; `id:` na linha 201 0/0; `id:` na linha 200 4/4. |

## Nits remanescentes (não bloqueiam)

- **Mensagem de junção no PowerShell:** a mesma junção aparece duas vezes, para `.claude/settings.json` e para `.claude/rules`, embora `.claude/rules` não exista. A seção 10 pede mensagem única e só pontos de entrada existentes. O Shell imprime uma linha só. O código de saída está certo.
- **PID na trava do Shell:** é o PID do MSYS (`$$`), não o do Windows. Quem procurar o processo no Gerenciador de Tarefas não o encontra pelo número. A trava do Shell também é uma pasta (`.lock/owner`), e a do PowerShell um arquivo. O README diz "remova `.mdd-migration/.lock`", o que para a pasta exige remoção recursiva. Basta uma frase no README.
- **N4:** ver a tabela acima.
- **Anteriores ao lote ou fora do escopo, por decisão:** N3 (flag com erro de digitação no Codex), N7 (`.gemini/rules` do kit `en` em português), M-R4 (skills no inventário residual) e 271/272 links por normalização do .NET.

## Histórico das três rodadas

- **Rodada 1:** quatro importantes, quatro médios e sete nits.
- **Rodada 2:** importantes resolvidos; três médios novos, um deles regressão da correção do I3.
- **Rodada 3:** médios resolvidos; não encontrei regressão na passada de `awk` do id, na trava, na ordem de restauração nem na verificação de junção.
