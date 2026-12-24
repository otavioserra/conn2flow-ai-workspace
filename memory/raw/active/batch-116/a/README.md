# BATCH-116 · Frente A · Shell (mecanismo de memória única)

Implementador A (Opus 5.5), 15/12/2026, `main`, categoria B, supervisionado. Sem commit, push, deploy, worktree ou git add. Contrato: [contrato-comum.md](../contrato-comum.md), derivado da [CR-002 R2](../../../../change-requests/CR-002-memoria-unica-instaladores.md). Testes só em destinos descartáveis sob o scratchpad da sessão (`.../scratchpad/batch-116-a/`), nunca em satélites ou projetos reais.

## Arquivos tocados

| Arquivo | Mudança |
| --- | --- |
| `scripts/lib/mdd-memory.sh` (novo) | Seleção de memória, inventário, conflitos, migração, prova, retirada, recuperação. `mdd_memory_prepare` e `mdd_check_hook_targets`. |
| `scripts/install-private-project-claude-kit.sh` | `--dry-run`/`--migrate-sdd`; biblioteca antes de qualquer escrita; sem `sdd/`; checagem de hooks. |
| `scripts/install-private-project-copilot-kit.sh` | Idem; deixa de instalar `scripts/hooks/` (hooks vêm em `.github/hooks/scripts/`). |
| `scripts/install-spec-driven-claude-kit.sh` | Idem; funções de `sdd/` removidas; `project/<x>` legado só reportado. Diffs dos lotes 114/115 preservados; CRLF preservado (369/369). |
| `scripts/install-spec-driven-copilot-kit.sh` | Idem; marcadores Nexus continuam antes de qualquer escrita; deixa de instalar `sdd/scripts/hooks`. CRLF preservado. |
| `scripts/install-spec-driven-{codex,cursor,gemini}-kit.sh` | Idem; Codex ganhou validação de `--language` (antes aceitava qualquer valor). CRLF preservado. |
| `templates/{pt-br,en}/templates/spec-driven-project-copilot-kit/.github/hooks/sdd-session-start.json` | Comandos apontam para `./.github/hooks/scripts/sdd-session-start.{ps1,sh}`. |
| `templates/{pt-br,en}/templates/spec-driven-project-copilot-kit/.github/hooks/scripts/sdd-session-start.{sh,ps1}` (novos) | Mensagem com `memory/README.md` e `memory/`. O antigo `sdd/scripts/hooks/` do template fica no repositório (DEC-136) e não é mais instalado. |
| `templates/{pt-br,en}/templates/private-project-copilot-kit/.github/hooks/private-project-session-start.json` | Aponta para `./.github/hooks/scripts/`. |
| `templates/{pt-br,en}/templates/private-project-copilot-kit/.github/hooks/scripts/private-project-session-start.{sh,ps1}` (novos) | Cópia de `scripts/hooks/` (que permanece no template) com o lembrete acrescido de `memory/README.md` e `memory/human-requests/CURRENT.md`. |
| `templates/{pt-br,en}/templates/spec-driven-project-codex-kit/.codex/hooks.json` e `.codex/hooks/pre-tool-guard.{ps1,sh}` (novos) | O hook apontava para `.claude/hooks/pre-tool-guard.ps1`, que o kit Codex não instala. Agora aponta para arquivo do próprio kit. |
| `templates/{pt-br,en}/templates/spec-driven-project-gemini-kit/.gemini/hooks.json` e `.gemini/hooks/pre-tool-guard.{ps1,sh}` (novos) | Mesmo defeito e mesma correção no Gemini. |
| `templates/{pt-br,en}/templates/spec-driven-project-claude-kit/.claude/settings.json` | Lembrete `SessionStart` cita `memory/` em vez de “sdd artifacts”. |
| `memory/raw/active/batch-116/a/` | Este README, roteiros e saídas. |

## Decisões de implementação (B deve espelhar a semântica)

1. **Ordem**: a biblioteca roda antes de qualquer escrita do kit (inclusive renomeação de agentes e `mkdir` do alvo). Em `--dry-run` o instalador sai logo após o plano. Resultado: códigos 2, 3 e 4 e o dry-run não escrevem nada, nem kit nem memória nem `.mdd-migration/`. No spec Copilot, a recusa por marcadores Nexus (exit 1) continua antes da biblioteca.
2. **Só `memory/`**: nada é acrescentado, nem 03/04 nem READMEs de arquivo. Só avisos. Os 03/04 vêm com o `mdd-boilerplate` no estado “nenhuma”. Leitura de “preservar como está” + “só se ausentes”; ver pergunta P3.
3. **Estado terminal `restored`**: depois de restaurar, o `state` do carimbo vira `restored`, para a execução seguinte não restaurar de novo sobre uma migração nova bem-sucedida. Ver pergunta P1.
4. **Falha induzida**: `MDD_MIGRATION_FAIL_AT=<state>` grava o estado, imprime a mensagem e sai 5 sem restaurar (conforme o esclarecimento de 15/12). Falha real restaura na hora e sai 5.
5. **Restauração não apaga**: o que a tentativa falha deixou é movido para `<R>/memory-failed`, `<R>/sdd-failed` (sufixo `.2`, `.3` se repetir); a `memory/` anterior trocada vai para `<R>/memory-replaced`. Restaura `memory-before/` (ou ausência de `memory/`), `sdd/` a partir de `<R>/sdd` quando o inventário diverge e os pontos de entrada de `entrypoints-before/`. Exceção: no estado “nenhuma”, se a cópia do boilerplate falhar, a `memory/` recém-criada pela própria execução é removida (exit 5).
6. **Manifesto**: `rel_path` relativo à origem (`README.md`); `dest_rel_path` = `memory/<rel>`. `origin` ∈ `sdd`, `memory`, `sdd+memory`. Ordenação `LC_ALL=C sort -t TAB -k5,5 -k3,3`. `manifest-after.tsv` lista a `memory/` final com `origin = memory`. `entrypoints.tsv` tem cabeçalho `rel_path\tsha256_before\tsha256_after`.
7. **Conflito de id**: só entre arquivo exclusivo de `sdd/` e arquivo exclusivo de `memory/`, `.md` fora de qualquer segmento `archive/`, com SHA diferente. Pares que já coexistiam numa mesma árvore não são novos e não bloqueiam. Original/compacted em `archive/` compartilham id por desenho (REQ-103).
8. **Conflito de caixa**: comparação de caminhos completos em minúsculas ASCII (`tr A-Z a-z`).
9. **Token**: ERE `(^|[[:space:]"'(\`])(\./|/)?sdd/` → `\1\2memory/`. Não toca em `project/sdd/`, `start-sdd-slice`, `SDD`. Em `.github/hooks/**` aplica antes `…sdd/scripts/hooks/` → `\1./.github/hooks/scripts/`, para o hook antigo não passar a apontar para dentro de `memory/`.
10. **Pontos de entrada**: lista do contrato, estrita. `.codex/**/*.md` exclui `.codex/skills/**` (skills não são regras). Ver P2 sobre `CODEX.md`, `.cursorrules` e `hooks.json`.
11. **Prova de links**: só links relativos que resolviam antes (CURRENT e REQ/BATCH apontados por ele) precisam resolver depois e não podem cair em `sdd/`. Os já quebrados geram aviso e não bloqueiam.
12. **CRLF**: cópias com `cp -p` (binário). Na troca de token usa `sed -b` quando disponível: o `sed` do Git for Windows sem `-b` converte CRLF em LF (provado abaixo).
13. **Nomes recusados (exit 2)**: tab, quebra de linha ou barra invertida no nome dentro de `memory/` ou `sdd/`, além de links/junções e arquivos especiais.
14. **Carimbo**: `date -u +%Y%m%dT%H%M%SZ`; se já existir, espera 1 s.
15. **Hooks**: ao fim de cada instalador, `mdd_check_hook_targets` avisa (sem mudar o código de saída) quando um hook configurado aponta para arquivo ausente, com sugestão de `--force`.
16. **`project/<nome>` legado** (spec Claude/Copilot): não é mais movido para `sdd/` (o contrato proíbe criar `sdd/`). É reportado e preservado.

## Mensagens e linhas-chave para paridade com PowerShell

Saída padrão (stdout), salvo indicação:

- `Installed MDD memory: <alvo>/memory`
- `Preserving existing MDD memory directory (not modified): <alvo>/memory`
- `Warning: incomplete MDD memory, missing: memory/README.md memory/human-requests/CURRENT.md`
- `State: only sdd/ exists at <alvo>` · `State: both memory/ and sdd/ exist at <alvo>`
- `MDD memory plan for <alvo>` seguido de `  sdd/ files: N; memory/ files: M`, `  copy from sdd/ to memory/: N`, `  identical in both, one copy kept (origin sdd+memory): N`, `  kept from memory/: N`, `  conflicts: N`, `  entry points to update (sdd/ -> memory/): N` (com um caminho por linha), `  active links to prove: N`
- `  state: none; would create memory/ from <boilerplate> (N files). sdd/ is never created.` (dry-run, estado nenhuma)
- `Warning: link already unresolved before migration (kept as is): <origem>/<rel> -> <link>`
- `Warning: skill keeps the sdd/ path token (skills are not rewritten): <rel>` (rodada 2, P2; um por arquivo, logo após `active links to prove`)
- `Dry run: the plan is viable; applying it requires --migrate-sdd.` · `Dry run: the plan is viable; a real run with --migrate-sdd applies it.`
- `Dry run finished: nothing was written (neither kit files nor memory).` (instalador)
- stderr, exit 3: `sdd/ found at <alvo>/sdd. The legacy installation was interrupted and nothing was written.` + `Run again with --migrate-sdd to merge sdd/ into memory/ and retire sdd/ after proof (a recovery copy is kept in .mdd-migration/).`
- stderr, exit 4: `Conflict (content): <rel> differs between sdd/ (<sha>) and memory/ (<sha>).` · `Conflict (CURRENT): human-requests/CURRENT.md differs between sdd/ (<sha>) and memory/ (<sha>); the active request pointer is incompatible.` · `Conflict (case): paths differ only by letter case: <a> <b>` · `Conflict (id): id "<id>" is used by sdd/<a> and memory/<b> with different content.` + `How to resolve: move or rename one of the sides and run again. Both versions are kept until you decide; neither the newest file nor --force decides.` + `Nothing was written.`
- stderr, exit 2: `Unsafe destination: <label> is a symbolic link or junction: <p>` · `Unsafe destination: <label> exists and is not a directory: <p>` · `Unsafe destination: target exists and is not a directory: <p>` · `Unsafe destination: symbolic link or junction inside <label>/: <p>` · `Unsafe destination: special file inside <label>/: <p>` · `Unsafe destination: file name with tab, newline or backslash inside <label>/: <p>` + `Nothing was written.`
- Migração: `Recovery folder: <R>` · `Updated path token sdd/ -> memory/: <rel>` · `Proof passed: N inventory lines found in memory/ with identical SHA-256; N active links resolve; no entry point references sdd/.` · `Retired sdd/ after proof. Recovery copy: <R>/sdd` · `MDD migration completed: single active memory at <alvo>/memory`
- stderr, exit 5: `Induced failure after state '<s>' (MDD_MIGRATION_FAIL_AT). Nothing was cleaned up; the next run restores from <R>.` · `MDD migration failed: <motivo>` + `Destination restored to its previous state. Recovery kept at: <R>` (ou `Automatic restore failed. Recovery kept at: <R>`) · `Proof failed: …`
- Recuperação: `Interrupted MDD migration found: <R> (state: <s>). Restoring the previous state...` · `Moved memory/ left by the failed attempt to: <p>` · `Moved memory/ created by the failed attempt to: <p>` · `Restored the destination from <R> (state was: <s>; now: restored).` · dry-run: `Interrupted MDD migration found: <R> (state: <s>). A real run restores it before planning; this dry run plans on the current tree.`
- Hooks: `Warning: hook in <arquivo> points to a missing file: <p> (run again with --force to update kit hook files)`
- Legado: `Legacy SDD structure detected and preserved (not migrated): <alvo>/project/<nome>/`

## Evidências

Roteiros em [scripts/](scripts/): `checkpoint1.sh <workspace> <scratch> [kit] [idioma]` e `amostra-kits.sh <workspace> <scratch> [kits...]`.

> Nota de 24/12/2026 (REQ-143): na pasta `memory/raw/active/batch-116/a/scripts/`, 1 de 2 arquivos saíram do versionamento público por confirmação de Otávio (DEC-008); os demais continuam no GitHub.

### Checkpoint 1 (privado Claude, pt-br) — [checkpoint1-private-claude-pt-br.txt](checkpoint1-private-claude-pt-br.txt)

`bash memory/raw/active/batch-116/a/scripts/checkpoint1.sh <ws> <scratch>` → **73 PASS, 0 FAIL, exit 0** (≈4 min). Cobre os quatro estados; dry-run sem mutação (hash da árvore inteira antes/depois, inclusive com alvo inexistente); recusa sem `--migrate-sdd` sem mutação (também com `--force`); migração autorizada com manifesto (cabeçalho, sem CR, ordenado); conflitos de conteúdo, CURRENT, caixa, id e id com frontmatter CRLF, todos exit 4 sem escrita, também em dry-run; falha induzida em `planned`, `backed-up`, `merged`, `verified`, `retired` seguida de restauração (árvore igual à anterior) e retomada concluída; repetição idempotente; `sdd/` ausente após sucesso; junção, arquivo no lugar de `memory/` e `.mdd-migration` como arquivo (exit 2); argumento desconhecido (exit 1, nada criado). Arquivos ocultos, binário, nome com espaço e acento, pasta vazia e CRLF chegam idênticos a `memory/`.

Rodadas anteriores (o mesmo roteiro, preservadas como prova de que as checagens falham no estado errado):

- Rodada 1: 3 FAIL, todos do roteiro. O `mklink /J` foi mutilado pela conversão de caminhos do MSYS (nenhuma junção criada). A checagem de CR usava `grep $'\r'`, que no Git Bash casa todas as linhas de um arquivo LF (medido: 2 de 2 linhas sem CR). Corrigido com `MSYS_NO_PATHCONV=1 cmd /c mklink /J` + pré-condição, e com contagem de bytes `tr -cd '\r' | wc -c`.
- Rodada 2 ([checkpoint1-rodada1-antes-sed-b.txt](checkpoint1-rodada1-antes-sed-b.txt)): com a checagem confiável, **1 FAIL real**: `CLAUDE.md manteve CRLF`. A troca de token com `sed -i` convertia CRLF em LF no Git Bash. Teste isolado: `sed -i` → `a memory/x\n`; `sed -b -i` → `a memory/x\r\n`. Corrigido com `sed -b` quando suportado.
- Rodada 3: 73/73.

### Amostra 7 kits × 2 idiomas — [amostra-7kits-2idiomas.tsv](amostra-7kits-2idiomas.tsv)

`bash memory/raw/active/batch-116/a/scripts/amostra-kits.sh <ws> <scratch>` → **168 PASS, 0 FAIL, `TOTAL_FAILS 0`**. São 12 checagens × 7 kits × 2 idiomas:

- nova: exit 0, `memory/` idêntica ao `mdd-boilerplate/<idioma>` (diff recursivo) e sem `sdd/`;
- hooks da instalação nova: existem, fora de `memory/` e `sdd/`, sem token `sdd/`;
- repetição da instalação nova com árvore idêntica;
- só `memory/`: nada acrescentado;
- só `sdd/`: dry-run sem mutação, recusa exit 3 mesmo com `--force`, migração com `state completed` e binário/CRLF/oculto idênticos, hooks válidos após a migração e repetição no-op;
- ambas com CURRENT divergente: exit 4 sem escrita;
- falha induzida em `merged`: exit 5, seguida de retomada com restauração e exit 0.

Falsificação da checagem de hooks: aplicada ao `.codex/hooks.json` da versão HEAD (antes deste lote), sai 1 com `Warning: hook in .codex/hooks.json points to a missing file: .claude/hooks/pre-tool-guard.ps1 …`. Com o arquivo novo mais `.codex/hooks/pre-tool-guard.ps1`, sai 0.

### Harness de C, só Shell — [harness-c-sh-rodada1.txt](harness-c-sh-rodada1.txt), [harness-c-sh-private-copilot-rodada2.txt](harness-c-sh-private-copilot-rodada2.txt)

> Nota de 24/12/2026 (REQ-143): 2 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/batch-116/a/harness-c-sh-rodada1.txt`, SHA-256 `0f38a5391df7bb80b9d180fd38f6e5216243fe8c471c5b3fa4b287bcdb84d4fd`. O que provava: rodada 1 do harness em Shell: reprovada, com 31 falhas.
> - `memory/raw/active/batch-116/a/harness-c-sh-private-copilot-rodada2.txt`, SHA-256 `95df10a7eaeb8f7d6bb562fe5c0a28fcf97d410a91cb06e0e11d8eba7f2c9630`. O que provava: rodada 2 do kit privado Copilot: matriz 8 de 8.

`node scripts/tests/check-installers-memory.cjs --shell sh --jobs 2 --work-dir <scratch>/harness-c` → exit 1, 31 falhas. Todas se explicam por dois critérios em aberto:

- **P5** (`nenhum script de hook resolve memory/`): todas as falhas dos kits privado Claude, privado Copilot e spec Claude, matriz e complementares.
- **P1** (`sobrou migração não concluída`, carimbo `restored`): os cinco casos `falha-em-<estado>`, de `planned` a `retired`.

Aprovados: spec Codex, spec Copilot, spec Cursor e spec Gemini nos 4 estados × 2 idiomas, e os demais complementares (memória vazia e parcial, `--force` não muda memória, skill e regra locais etc.).

Depois do ajuste do lembrete de sessão do Copilot privado, `--kit private-project-copilot-kit --only matriz` saiu **APROVADO (8/8)**.

Observações sobre o harness (para C):

- Os logs são nomeados por `basename(root)`, então os complementares que usam `alvo` se sobrescrevem em `logs/alvo.log`.
- O caso `falha-em-completed` aceita saída diferente de zero; o comportamento aqui é exit 5.

A rodada 1 rodou com a listagem de caixa anterior à última correção, que é só de exibição. O checkpoint 1 final (73/73) já usou a versão corrigida.

## Rodada 2 · decisões da seção 8 do contrato (coordenador, 15/12/2026)

As decisões 3, 9 e 10 acima foram substituídas por esta seção. Mudanças em A:

- **P1**: `restored` é terminal (já implementado; sem mudança).
- **P2**: além da lista original, a etapa 5 reescreve `CODEX.md`, `.cursorrules`, `.codex/hooks.json` e `.gemini/hooks.json`. `.github/hooks/**` já era coberto. Skills (`.claude|.github|.codex|.cursor|.gemini|.agents/skills/**`) não são reescritas. Quando têm o token, o plano imprime `Warning: skill keeps the sdd/ path token (skills are not rewritten): <rel>`.
- **P3**: sem mudança.
- **P4**: a regex passou a `(^|[[:space:]"'(\`=])(\./)?sdd/`. Entra o `=` e sai a alternativa `/sdd/`. Teste direto: `X=sdd/w` → `X=memory/w`; `/sdd/z` e `project/sdd/k` ficam como estão; `start-sdd-slice` intacto. A mesma regra vale para a realocação `…sdd/scripts/hooks/` em `.github/hooks/**`.
- **P5**: o `pre-tool-guard` não mudou. O `echo` do `SessionStart` do `settings.json` do Claude privado (PT e EN) passou a citar `memory/README.md` e `memory/human-requests/CURRENT.md`; o do spec Claude já citava `memory/`. Falsificação: o `settings.json` do HEAD não cita `memory/` (grep rc 1) e o novo cita (rc 0).
- **Roteiros**: o checkpoint ganhou o cenário `pontos-p2-p4`. A amostra adotou a regex da P4 e a regra da P5, verificada nos mesmos arquivos do harness de C (`settings.json` e `.github/hooks/*.json`). Os caminhos e a ausência de `sdd/` continuam conferidos também em `.codex/hooks.json` e `.gemini/hooks.json`.
- **Codex e Gemini**: item pedido pelo coordenador depois da matriz `sh` de C, que teve 16 falhas por esta causa. O `pre-tool-guard` não mudou.
  - Gemini: o comando `Stop` de `.gemini/hooks.json` virou `echo 'Antes de encerrar: confira memory/validation/VALIDATION-CHECKLIST.md e memory/human-requests/CURRENT.md.'` (EN: `echo 'Before stopping: check memory/validation/VALIDATION-CHECKLIST.md and memory/human-requests/CURRENT.md.'`).
  - Codex: `.codex/hooks.json` ganhou `SessionStart` com `echo` no padrão do Claude, citando `memory/README.md`, `memory/human-requests/CURRENT.md` e `memory/validation/VALIDATION-CHECKLIST.md`, nos dois idiomas.
  - Os 4 JSON validados com `JSON.parse`. Falsificação: nas versões HEAD dos 4 `hooks.json`, `grep memory/` dá rc 1; nas novas, rc 0.
  - A checagem P5 da amostra passou a contar também `.codex/hooks.json` e `.gemini/hooks.json`.

### Resultados da rodada 2

| Execução | Resultado | Arquivo |
| --- | --- | --- |
| `checkpoint1.sh` (privado Claude, pt-br), com o cenário `pontos-p2-p4` | **79 PASS, 0 FAIL** | [checkpoint1-private-claude-pt-br.txt](checkpoint1-private-claude-pt-br.txt); rodada anterior em [checkpoint1-rodada3-antes-secao8.txt](checkpoint1-rodada3-antes-secao8.txt) |
| `amostra-kits.sh`, 7 kits × 2 idiomas (P5 só em `settings.json` e `.github/hooks/*.json`) | **168 PASS, 0 FAIL** | [amostra-7kits-2idiomas.tsv](amostra-7kits-2idiomas.tsv); rodada 1 em [amostra-rodada1-antes-secao8.tsv](amostra-rodada1-antes-secao8.tsv) |
| `amostra-kits.sh … spec-driven-codex-kit spec-driven-gemini-kit`, P5 em todos os `hooks.json` | **48 PASS, 0 FAIL** | [amostra-codex-gemini-rodada2b.tsv](amostra-codex-gemini-rodada2b.tsv) |
| Harness de C `--shell sh --kit spec-driven-codex-kit` | **APROVADO**: matriz 8/8, complementares 21/21 | [harness-c-sh-spec-driven-codex-kit-rodada2.txt](harness-c-sh-spec-driven-codex-kit-rodada2.txt) |
| Harness de C `--shell sh --kit spec-driven-gemini-kit` | **APROVADO**: matriz 8/8, complementares 21/21 | [harness-c-sh-spec-driven-gemini-kit-rodada2.txt](harness-c-sh-spec-driven-gemini-kit-rodada2.txt) |

> Nota de 24/12/2026 (REQ-143): 2 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/batch-116/a/harness-c-sh-spec-driven-codex-kit-rodada2.txt`, SHA-256 `af367d610f9730ada1a6c536ca8c0d22cacf8d6fd1fa6ae068827a450207eddb`. O que provava: kit Codex na rodada 2: matriz 8 de 8 e complementares 21 de 21.
> - `memory/raw/active/batch-116/a/harness-c-sh-spec-driven-gemini-kit-rodada2.txt`, SHA-256 `318aaccf95f8ed76e1387a3b7e53a28173ce1535529e26bdfdd2ef175acf1835`. O que provava: kit Gemini na rodada 2: matriz 8 de 8 e complementares 21 de 21.

A amostra completa rodou enquanto os `hooks.json` de Codex e Gemini eram alterados (o Codex já tinha passado). Por isso Codex e Gemini foram repetidos em seguida com a P5 ampliada. A matriz completa não foi rodada por A; ela é de C.

Pendência mantida por decisão do coordenador: as chamadas `sed -i` pré-existentes, sem `-b`, nos arquivos do kit (prefixo de agente, `{{AGENT_NAME}}`, vínculo de prompts) convertem CRLF em LF no Git Bash. Não foram corrigidas.

## Rodada 4 · mensagens (seção 9 do contrato; publicado antes da mudança de código, para B espelhar)

Texto exato. `<t>` é a raiz absoluta, `<R>` o carimbo e `<rel>` o caminho relativo à raiz. Mensagens de exit 2, 4 e 5 vão para stderr; o resto, para stdout.

| Item | Mensagem nova ou alterada | Código |
| --- | --- | --- |
| M3 trava | `Another MDD migration is in progress or an orphan lock remains: check and remove <t>/.mdd-migration/.lock` | 2 |
| I3 componente | `Unsafe destination: symbolic link or junction on a path the installer writes: <abs> (for <rel>)` | 2 |
| N6 carimbo | `Unsafe destination: recovery folder is a symbolic link or junction: <R>` | 2 |
| Nits: fecho do 2 e do 4 | sem restauração prévia: `Nothing was written.` (igual); depois de restaurar carimbo pendente na mesma execução: `Restored pending migration; nothing else was written.` | 2, 4 |
| Nits: fecho do 3 | sem restauração: igual à rodada 1. Depois de restaurar: `sdd/ found at <t>/sdd. The legacy installation was interrupted; restored pending migration; nothing else was written.` (a 2ª linha `Run again with --migrate-sdd …` não muda) | 3 |
| I2 prova (antes da cópia do kit) | `Proof passed: N inventory lines found in memory/ with identical SHA-256; N active links resolve; no existing entry point references sdd/ (installed kit files are checked after the copy).` | — |
| I2 verificação final (depois da cópia do kit; só aviso) | um por arquivo: `Warning: entry point still references the sdd/ path after the kit copy: <rel>`; sem nenhum: `Final check: no entry point references sdd/.` | não muda |
| I1 restauração | carimbo sem `state` ou vazio: `Restored the destination from <R> (state was: empty; now: restored).` (nada é movido); com `had-memory = yes` e sem `memory-before/`: `Kept memory/ in place: it existed before the migration and no memory-before copy was made.` | — |
| M3 restauração | os carimbos incompletos vão do mais novo para o mais antigo. Na primeira falha: `Restore from <R> failed; older pending migrations were not touched. Inspect <R> manually.` (stderr) | 5 |
| M1 caixa | sem `C.UTF-8`: `Warning: Unicode lower case is not available (C.UTF-8 locale missing); case conflicts are compared in ASCII only.`; colisão percebida pelo sistema de arquivos (caminho exclusivo de `sdd/` que já resolve dentro de `memory/`): `Conflict (case): sdd/<rel> collides with an existing path in memory/ on this file system.` | 4 |

Regras que B espelha (seção 9):

- **I1**:
  - o primeiro ato de escrita é `mkdir` do carimbo (atômico, sem `-p`), seguido de `state = planned` e do arquivo `<R>/had-memory` (`yes`/`no`, uma palavra e LF). Só depois vem `manifest-before.tsv`;
  - estado ausente, vazio ou desconhecido conta como `planned`: nada é movido e o carimbo vira `restored`;
  - carimbo sem `had-memory` (anterior à rodada 4) também não tem a `memory/` movida.
- **I2**: a etapa 5 ganha `.github/prompts/**`, `.github/agents/**`, `.gemini/styleguide.md`, `.gemini/agents/**`, `.claude/agents/**` e `.cursor/agents/**`. A verificação final percorre a mesma lista depois da cópia do kit.
- **I3**: antes de qualquer escrita, inclusive restauração e trava, são verificados todos os componentes, da raiz até cada caminho escrito:
  - arquivos do kit, conforme a lista de raízes que cada instalador passa;
  - `memory`, `sdd` e `.mdd-migration`;
  - cada carimbo existente;
  - cada raiz de ponto de entrada.
- **M3**: a trava é tomada só quando haverá escrita em `.mdd-migration/`, isto é, na restauração ou na migração. No dry-run, a trava existente dá exit 2, mas nenhuma é criada. A liberação ocorre no fim de `mdd_memory_prepare` e por `trap` em INT, TERM e HUP.
- **M2 (frontmatter)**:
  - extensão `.md` sem diferenciar caixa; primeira linha `---` (BOM e CRLF aceitos); chave exatamente `id:`; fim só em `---`; até 200 linhas;
  - valor: tira os espaços das pontas, uma aspa (`"` ou `'`) no início, uma aspa no fim e de novo os espaços;
  - exclusão por qualquer segmento `archive` sem diferenciar caixa.
- **M1**: minúsculas por `${x,,}` sob `LC_ALL=C.UTF-8`. A disponibilidade é sondada com `Ç` → `ç`; sem o locale, vale `tr A-Z a-z` com o aviso.

### Rodada 4 · resultados

Alterações:

- `scripts/lib/mdd-memory.sh`:
  - I1: `_mdd_migrate` com carimbo, `state` e `had-memory` primeiro; `_mdd_restore` com estado vazio, ausente ou desconhecido tratado como `planned`, e `memory/` mantida sem `memory-before/`, salvo `had-memory = no`.
  - I2: `_MDD_ENTRY_FILES` e `_MDD_ENTRY_DIRS` ampliados; função pública `mdd_final_check`; mensagem de prova nova.
  - I3 e N6: `_mdd_check_components` e `_mdd_link_component`. Todas as checagens de segurança rodam antes da restauração.
  - M1: `_mdd_lower_lines` mais pastas na união e colisão vista pelo sistema de arquivos.
  - M2: `_mdd_fm_id` e `_mdd_id_candidate`.
  - M3: `_mdd_lock_take` e `_mdd_lock_release` com `trap` INT, TERM e HUP; `_mdd_pending_stamps` em ordem reversa, parando na primeira falha.
  - Nits: `_mdd_nothing_written`.
  - `_mdd_word` lê `state` e `had-memory` sem falhar sob `set -e` em substituição de processo. Esse defeito foi achado pelo próprio checkpoint: carimbo sem `state` não era restaurado.
- Os 7 `.sh`:
  - passam `template_root` e as raízes do kit a `mdd_memory_prepare`, lista que B espelha:
    - Claude privado: `CLAUDE.md .claude docs`;
    - Copilot privado: `.github docs`;
    - Claude spec: `CLAUDE.md .worktreeinclude .claude gestor/modulos/CLAUDE.md resources/CLAUDE.md cli/CLAUDE.md`;
    - Codex: `CODEX.md AGENTS.md .codex`;
    - Copilot spec: `.github`;
    - Cursor: `.cursorrules .cursor`;
    - Gemini: `GEMINI.md .geminiignore .aiexclude .gemini`;
  - chamam `mdd_final_check` depois da cópia e da renomeação do kit;
  - mantêm CRLF nos 5 spec.
- `scripts/checkpoint1.sh`: seção 9, com 24 checagens novas, entre elas a reprodução do D. `scripts/amostra-kits.sh`: linha `nova-verificacao-final`.

Evidências:

| Execução | Resultado | Arquivo |
| --- | --- | --- |
| Checkpoint com a biblioteca da rodada 3 (antes) | 83 PASS e 20 FAIL; as 20 falhas são todas casos da seção 9. Passam só a paridade `r4-m2-chave` e a checagem de trava liberada. | [checkpoint1-rodada4-antes-lib-rodada3.txt](checkpoint1-rodada4-antes-lib-rodada3.txt) |
| Checkpoint com a biblioteca da rodada 4 (depois) | 103/103 | [checkpoint1-rodada4-private-claude-pt-br.txt](checkpoint1-rodada4-private-claude-pt-br.txt) |
| Amostra: 7 kits × 2 idiomas | 182/182, nenhum aviso de token na verificação final | [amostra-rodada4-7kits-2idiomas.tsv](amostra-rodada4-7kits-2idiomas.tsv) |

Como foi montado o "antes": cópia de `scripts/` e `templates/` no scratchpad, com a `mdd-memory.sh` da rodada 3 e um `mdd_final_check` vazio, porque a rodada 3 não tinha a verificação final. Os instaladores são os atuais.

Pendências mantidas:

- `sed -i` antigos sem `-b` nos arquivos do kit;
- N3 (erro de digitação de flag no Codex), anterior ao lote.

## Rodada 5 · mensagens (d/parecer-rodada2.md; publicado antes da mudança de código, para B espelhar)

| Item | Mensagem nova ou alterada | Código |
| --- | --- | --- |
| Nit · junção (substitui as duas mensagens da rodada 4) | uma linha de cabeçalho, uma vez: `Unsafe destination: symbolic link or junction on paths the installer writes:`; depois, uma linha por caminho, com dois espaços de recuo: `  <abs> (for <rel>)`. Para carimbo, a linha é `  <abs> (recovery folder)`. Por fim, o fecho de sempre: `Nothing was written.` | 2 |
| M-R3 · trava presente | `Migration lock present (pid=<PID>, time=<UTC ISO>): another migration is running or the lock is orphaned. If no installer is running, remove .mdd-migration/.lock and run again. Nothing was written.` Quando um dos valores não puder ser lido, vale `unknown`. O instalador nunca remove a trava sozinho. | 2 |

Regras que B espelha:

- **M-R1.** Os caminhos do próprio kit, `memory`, `sdd`, `.mdd-migration` e os carimbos são sempre verificados. Os pontos de entrada da etapa 5, de todas as famílias, só são verificados quando:
  - existe `sdd/` a migrar ou há carimbo pendente, porque a restauração reescreve pontos de entrada a partir de `entrypoints-before/`;
  - e o caminho existe.

  Caso negativo exigido: destino só com `memory/` e `.claude` como junção, instalando o Codex, dá exit 0. O mesmo vale para o dry-run.
- **M-R3.** O Shell cria a trava como pasta `.mdd-migration/.lock/`, com o arquivo `owner` dentro. Esse arquivo tem duas linhas LF: `pid=<PID>` e `time=<AAAA-MM-DDTHH:MM:SSZ>`.
  - Se `.lock` for um arquivo (trava do PowerShell), o Shell lê `pid=` e `time=` direto dele.
  - A liberação remove `owner` e a pasta, e só a trava criada pela própria execução.
- **Desempenho do id.** A coleta de ids é feita numa passada única por lado, com `awk` em `LC_ALL=C` sobre a lista, sem subprocesso por arquivo. A regra M2 continua a mesma.

### Rodada 5 · resultados

Alterações em `scripts/lib/mdd-memory.sh`:

- **M-R1:** `_mdd_check_components <t> <entries> <tpl> <kit…>`. Os pontos de entrada entram na verificação só com `entries=yes`, isto é, com `sdd/` ou carimbo pendente, e só se o caminho existir.
- **M-R3:** `_mdd_lock_message` e o arquivo `owner` na trava. A trava existente é recusada antes da restauração e nunca é removida pelo instalador.
- **Id:** `_mdd_fm_ids` faz uma passada `awk` por lado e substitui `_mdd_fm_id`, `_mdd_trim` e `_mdd_id_candidate`.
- **Nit:** `_MDD_LINK_HITS` e `_mdd_link_hit` montam uma única mensagem com a lista. A checagem de componentes roda antes das outras, então uma junção em `memory/` não gera mensagem dupla.

Evidências:

| Execução | Resultado | Arquivo |
| --- | --- | --- |
| Checkpoint com a biblioteca da rodada 4 (antes) | 103 PASS e 8 FAIL. Falham os 5 casos novos da rodada 5 e as 3 checagens cujo texto de mensagem mudou. Passam nos dois, como controle, `r5-mr1-com-sdd` e `r5-mr3-queda`. | [checkpoint1-rodada5-antes-lib-rodada4.txt](checkpoint1-rodada5-antes-lib-rodada4.txt) |
| Checkpoint com a biblioteca da rodada 5 (depois) | 111/111 | [checkpoint1-rodada5-private-claude-pt-br.txt](checkpoint1-rodada5-private-claude-pt-br.txt) |
| Reprodução do D: Codex, só `memory/`, `.claude` como junção | antes: exit 2 no dry-run e no real; depois: exit 0 nos dois | [mr1-codex-reproducao-rodada5.txt](mr1-codex-reproducao-rodada5.txt) |
| Coleta de ids com 800 `.md` | 43.940 ms → 135 ms; `_mdd_plan` inteiro: 48.208 ms → 1.554 ms | [desempenho-id-rodada5.txt](desempenho-id-rodada5.txt) |
| Amostra: 7 kits × 2 idiomas | 182/182 | [amostra-rodada5-7kits-2idiomas.tsv](amostra-rodada5-7kits-2idiomas.tsv) |

Casos novos no checkpoint (seção 10):

- junção fora do kit, sem `sdd/`: exit 0 no dry-run e no real;
- a mesma junção com `sdd/` e ponto de entrada existente: exit 2;
- mensagem única com a lista;
- trava em pasta com `owner` e trava em arquivo no formato do PowerShell, com `pid` e `time` na mensagem e a trava mantida;
- trava órfã depois de uma queda: exit 2; depois que o operador a remove, a execução restaura;
- a trava da própria execução grava `pid` e `time` e é liberada.

## Perguntas ao coordenador (rodada 1; resolvidas pela seção 8 do contrato)

- **P1 · estado após restauração.** O contrato diz para restaurar quando `state` ≠ `completed`. Sem um estado terminal, a execução seguinte restauraria de novo a partir do carimbo antigo, desfazendo uma migração nova bem-sucedida. Gravei `restored`, palavra fora da lista do contrato. O harness de C (`check-installers-memory.cjs:563`) falha se sobrar carimbo diferente de `completed`. É preciso decidir: aceitar `restored` no contrato e no harness, ou outra marca.
- **P2 · pontos de entrada fora da lista.** `CODEX.md`, `.cursorrules`, `.codex/hooks.json` e `.gemini/hooks.json` não estão na lista do passo 5 e não são reescritos nem provados. Hoje os templates desses arquivos não têm token `sdd/`. Um destino legado personalizado, porém, poderia ter.
- **P3 · só `memory/`.** Interpretei que nada é acrescentado (nem 03/04). Se a intenção for completar 03/04 ausentes, isso é uma linha na biblioteca e outra no PowerShell.
- **P4 · regex de token de C.** `check-installers-memory.cjs:180` usa `(^|[\s"'(\`]|\.\/|\/)sdd\/`, que também casa `project/sdd/` (qualquer `/` antes). O meu reescritor só aceita `/sdd/` no início ou depois de delimitador (`"/sdd/`, ` /sdd/`). Num destino com `project/sdd/` num ponto de entrada, C acusaria token remanescente que A, de propósito, não reescreve.
- **P5 · “hook resolve memory/”.** C exige que ao menos um script de hook cite `memory`. Nos kits Claude (privado e spec), o único script é o `pre-tool-guard`, que não lida com memória. O `SessionStart` é um `echo` inline no `settings.json`, que o harness não conta como script. Resultado: `nenhum script de hook resolve memory/` nesses kits. Não alterei o comportamento do guarda por conta própria. Proposta, se o coordenador aprovar: acrescentar ao `pre-tool-guard.{sh,ps1}` uma regra que bloqueie recriar `sdd/` na raiz com a mensagem “a memória do projeto fica em memory/”. A alternativa é C contar o `echo` do `settings.json`. No Copilot privado, o lembrete de sessão passou a citar `memory/README.md` e `memory/human-requests/CURRENT.md`.

## Consumidores remanescentes (para retirada coordenada posterior, sem ação neste lote)

- `scripts/sync-back-template.sh:412` (`scripts/hooks`) e `:433` (`sdd/scripts/hooks`): o sync reverso ainda mapeia os locais antigos dos hooks.
- `templates/*/templates/private-project-copilot-kit/README.md:29` e `docs/hooks-e-handoffs.md:43` (PT e EN) ainda citam `scripts/hooks/`. README é de C; `docs/` interno do kit não tem dono no contrato.
- `templates/{pt-br,en}/sdd-boilerplate/` e `templates/*/templates/spec-driven-project-copilot-kit/sdd/scripts/hooks/`, além de `private-project-copilot-kit/scripts/hooks/`: permanecem no repositório (DEC-136) e não são mais lidos pelos instaladores `.sh`.
- Fora dos instaladores, `sdd-boilerplate` aparece em `scripts/tests/check-agent-rules.cjs`, `tools/mdd-client/tests/test_personas_subskills_learnings.py`, `completions/BATCH-07x-*.json` (históricos) e `temp/*.py`.

## Limitações conhecidas

- Testado só no Git Bash do Windows (bash 5.2.26 msys). Linux e macOS (bash 3.2, BSD `find`/`sed`) não foram exercitados. Há caminhos de fallback (`shasum`, `wc -c`, sed sem `-b`), mas não foram executados.
- A caixa é comparada só em ASCII. Diferença só de caixa em diretórios com nomes de arquivo distintos não é detectada.
- A ordenação ordinal por bytes UTF-8 (`LC_ALL=C`) pode divergir da `StringComparer::Ordinal` (UTF-16) do PowerShell em caracteres fora do BMP. Acentos comuns ficam na mesma ordem nos dois.
- Chamadas `sed -i` pré-existentes dos instaladores (prefixo de agente, `{{AGENT_NAME}}`, vínculo de prompts) continuam sem `-b`. No Git Bash elas convertem CRLF em LF nos arquivos do kit que tocam. Isso é anterior a este lote e ficou fora do escopo.
- Um alvo com `memory/` interrompida e editada à mão depois da queda tem essas edições movidas para `<R>/memory-failed` na restauração. Nada se perde, mas a restauração não as funde.
