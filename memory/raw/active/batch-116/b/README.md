# BATCH-116 · Frente B · PowerShell (memória única nos sete instaladores)

Implementador B (Opus 5.5), 15/12/2026, `main`, categoria B, supervisionado. Sem commit, push, deploy, worktree ou git add. Contrato: [contrato-comum.md](../contrato-comum.md), seções 1 a 8, inclusive as decisões P1 a P5 da seção 8. Testes só em destinos descartáveis sob `%USERPROFILE%/AppData/Local/Temp/claude/s/135199836280/scratchpad/batch-116-b/`, com caminhos com espaços (`cp1 com espacos/`, `equiv com espacos/`). Nenhum projeto real foi tocado. Só Windows PowerShell 5.1 (5.1.26100): `pwsh` não está instalado nesta máquina e não foi exercitado.

## Arquivos tocados

| Arquivo | Mudança |
| --- | --- |
| `scripts/lib/mdd-memory.ps1` (novo, ASCII, LF, sem BOM) | Seleção de memória, inventário, conflitos, migração, prova, retirada, recuperação. API: `Resolve-MddTargetRoot`, `Invoke-MddMemorySetup` (devolve 0 a 5), `Write-MddLegacyProjectWarning`, `Write-MddHookTargetWarnings`. |
| `scripts/install-*.ps1` (7) | `-DryRun` e `-MigrateSdd`; dot-source do lib antes de qualquer escrita (o alvo nem é criado em dry-run); boilerplate passa a ser `templates/<idioma>/mdd-boilerplate/memory`; funções e chamadas de `sdd/` removidas; aviso de hook ausente no fim; mensagem `Dry run finished: nothing was written (neither kit files nor memory).` |
| `install-private-project-copilot-kit.ps1` | Deixa de instalar `scripts/hooks/` (os hooks vêm em `.github/hooks/scripts/` com a árvore `.github`, igual ao `.sh`). |
| `install-spec-driven-copilot-kit.ps1` | Deixa de copiar `sdd/scripts/hooks`. A recusa por marcadores Nexus (exit 1) continua antes do lib. |
| `install-spec-driven-{claude,copilot}-kit.ps1` | `Migrate-LegacySdd` (que movia `project/<x>` para `sdd/`) foi removido; `project/<x>` só é reportado. Os diffs dos lotes 114/115 (família de agentes `mdd`/`sdd`, mapa de renomeação, `Write-Utf8NoBom`) foram preservados. |

Codificação preservada: os sete `.ps1` continuam ASCII sem BOM; os dois privados continuam LF e os cinco spec continuam CRLF (o patcher normaliza e devolve o final de linha original). Hashes: [sha256-ps1-antes.txt](sha256-ps1-antes.txt) e [sha256-ps1-depois.txt](sha256-ps1-depois.txt).

## Decisões (todas espelham o Shell de A e a seção 8)

1. Ordem: alvo que é arquivo dá 2; depois `.mdd-migration` inseguro dá 2; depois a restauração de carimbos não terminais; depois `memory/` e `sdd/` inseguros dão 2; estado; conflitos dão 4; sem autorização dá 3; execução, com 5 em caso de falha.
2. Inseguro (2): link ou junção (qualquer `ReparsePoint`, sem seguir) em qualquer ponto das duas árvores, `memory` ou `sdd` como arquivo, `.mdd-migration` como arquivo, nome com tab ou quebra de linha. Um placeholder de nuvem só (OneDrive) também é recusado, por ser `ReparsePoint`; arquivos locais do OneDrive não são (medido: atributo `Archive`).
3. Só `memory/` (P3): nada é acrescentado, nem 03/04 nem avulsos; só o aviso `Warning: incomplete MDD memory, missing: ...`. Na rodada 1 eu completava avulsos. O harness de C e a decisão P3 mostraram que estava errado, e isso foi removido.
4. `restored` é terminal (P1). Falha induzida (`MDD_MIGRATION_FAIL_AT`) sai 5 sem restaurar. A execução seguinte restaura, marca o carimbo antigo como `restored` e, com `-MigrateSdd`, conclui num carimbo novo (`completed`). `FAIL_AT=completed` sai 5, e a execução seguinte é no-op.
5. Uma falha real restaura na hora e sai 5. A restauração nunca apaga: o que sobrou vai para `memory-failed`, `sdd-failed` (`.2`, `.3`...), e a `memory/` trocada vai para `memory-replaced`. A exceção é a `memory/` recém-criada pela própria execução no estado "nenhuma", quando a cópia do boilerplate falha.
6. Manifesto: `rel_path` é relativo à origem; `dest_rel_path` é `memory/<rel>`; `origin` vale `sdd`, `memory` ou `sdd+memory`. A ordem segue os bytes UTF-8 de `dest_rel_path` e, no empate, a linha inteira, com ordenação ordinal sobre a chave hex UTF-8 (equivale a `LC_ALL=C`, inclusive fora do BMP). O arquivo é UTF-8 sem BOM, com LF e hash minúsculo. `entrypoints.tsv` tem o mesmo cabeçalho do Shell e lista só os arquivos que tinham token.
7. Conflitos: caixa comparada em ASCII; id só entre um `.md` exclusivo de `sdd/` e um exclusivo de `memory/`, fora de `archive/`; CURRENT tem mensagem própria. Mensagens e `How to resolve` com o texto de A (erros em stderr).
8. Token (P4): `(?<=(?:^|[ \t\r\n\f\v"'(`=])(?:\./)?)sdd/`. O texto é tratado como Latin-1 para trocar só bytes ASCII: CRLF, BOM e acentos ficam intactos. Em `.github/hooks/**`, `sdd/scripts/hooks/` vira antes `./.github/hooks/scripts/`.
9. Pontos de entrada (P2): a lista do contrato mais `CODEX.md`, `.cursorrules`, `.codex/hooks.json`, `.gemini/hooks.json` e `.github/hooks/**`; `.codex/**/*.md` sem `skills/`. As skills (`.claude|.github|.codex|.cursor|.gemini|.agents/skills/**`) não são reescritas, só avisadas: `Warning: skill keeps the sdd/ path token (skills are not rewritten): <rel>`.
10. Prova de links: só os links relativos de CURRENT e dos REQ/BATCH apontados por ele que resolviam antes. Um link já quebrado gera aviso e é preservado; um link que só resolvia através de `sdd/` falha na prova (5).
11. As cópias de memória são binárias (`File.Copy`): o atributo oculto, o binário e o CRLF chegam idênticos (conferido por bytes e atributos).

## Checkpoint 1 (rodada 2, código atual) — [checkpoint1/checkpoint1-results.tsv](checkpoint1/checkpoint1-results.tsv)

`powershell.exe -File scripts/checkpoint1.ps1` (via `install-spec-driven-codex-kit.ps1`, pt-br) → **52 PASS, 0 FAIL**. Cobre os 4 estados, dry-run sem criar o alvo, dry-run e recusa sem mutação (hash da árvore inteira antes e depois, também com `-Force`), migração `sdd` e `both`, P2/P4 (`CODEX.md`: `=sdd/` e `./sdd/` reescritos, `project/sdd/` mantido; `.cursorrules` e `.codex/hooks.json` reescritos; skill local intacta com aviso), repetição idempotente, 4 conflitos com e sem dry-run (exit 4, sem mudança), 3 inseguros (exit 2, sem mudança), falha induzida nos 6 estados com retomada, restauração sem `-MigrateSdd` devolvendo a árvore original (exit 3), link já quebrado (exit 0 com aviso), link através de `sdd/` (exit 5 com restauração automática) e uso inválido (exit 1). Manifestos e `entrypoints.tsv` do caso `both`: [manifest-before.tsv](checkpoint1/manifest-before.tsv), [manifest-after.tsv](checkpoint1/manifest-after.tsv), [entrypoints.tsv](checkpoint1/entrypoints.tsv). Logs em [checkpoint1/logs/](checkpoint1/logs/). **Os arquivos `fail-*-remigrate.log` e `fail-*-resume-norun.log` são da rodada 1 e foram superados: não valem como evidência.** Por decisão do coordenador, ficam preservados e não são apagados.

> Nota de 24/12/2026 (REQ-143): 2 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/batch-116/b/checkpoint1/manifest-before.tsv`, SHA-256 `1bb10d9dc1ab6702d363528af8b13c6758f7b75dabe3207b1bee53cb0d39d771`. O que provava: SHA-256 e origem dos 8 arquivos da fixture antes da migração.
> - `memory/raw/active/batch-116/b/checkpoint1/manifest-after.tsv`, SHA-256 `b3607989a9c1574f88c557dbbc3a0a7813847d4a5b3a89492cd3eafe57b4e6e5`. O que provava: SHA-256 e destino dos mesmos 8 arquivos depois da migração.
>
> A pasta `memory/raw/active/batch-116/b/checkpoint1/logs/` não abre no GitHub: os 60 arquivos dela saíram do versionamento público pelo mesmo motivo.

Defeitos achados e corrigidos antes da entrega:

- Rodada 1: `@()` em volta de uma função que devolve a lista com `return ,` gerou um array de um elemento, e os pontos de entrada viraram uma string só. A migração falhou, restaurou corretamente e saiu 5. Corrigido.
- O harness inicial passava `-Exclude ''` para um processo filho: os hashes vinham vazios e os PASS de não mutação não provavam nada. O harness agora aborta com hash vazio, e todos os casos foram refeitos.
- O preenchimento de avulsos no estado "só memory/" foi removido (P3).

## Equivalência com o Shell (A) — [equivalencia/](equivalencia/)

Os mesmos fixtures foram gerados duas vezes (gêmeos) e rodaram pelo `.sh` (Git Bash) e pelo `.ps1` (powershell.exe 5.1).

- Completa, `spec-driven-codex-kit` pt-br, 31 casos ([equiv-full-codex-pt-br.tsv](equivalencia/equiv-full-codex-pt-br.tsv)): **31/31 com o mesmo código de saída**. `manifest-before.tsv`, `manifest-after.tsv` e `entrypoints.tsv` são **iguais byte a byte** em todos os casos com migração (sdd, both, link quebrado, prova falha, falha induzida em cada estado). Na retomada, a sequência de estados é idêntica (`restored,completed`).
- Rápida, 7 kits × 2 idiomas × 10 casos (none, memory, dry-run, recusa, migração `both`, conflito CURRENT, junção, falha em `merged` e as duas retomadas): **códigos e manifestos iguais em todos**. A árvore final (memória e kit, sem `.mdd-migration`) é idêntica em 4 kits (privado Claude, spec Claude, Copilot, Codex). Nos demais, `memory/` é idêntica, mas há diferenças em arquivos do kit, todas anteriores a este lote:
  - spec Cursor e spec Gemini: só CR/BOM. Normalizado, o conteúdo é igual (0 linhas). O `sed -i` do Git Bash converte CRLF em LF ao trocar `{{AGENT_NAME}}`/prefixo, e o `Set-Content -Encoding UTF8` do PS grava BOM. A já registrou o caso do `sed`.
  - privado Copilot (rodada 2): os 3 prompts ficavam com `agent: agent` no `.ps1`, por um defeito já presente no HEAD (`-replace '^agent:\s*agent$'` sem `(?m)`). Corrigido na rodada 3, e agora a saída é idêntica ao `.sh` (ver abaixo).

## Harness de C, só ps1 — [harness-c-ps1.txt](harness-c-ps1.txt)

> Nota de 24/12/2026 (REQ-143): `memory/raw/active/batch-116/b/harness-c-ps1.txt` saiu do versionamento público por confirmação de Otávio (DEC-008). O link acima não abre no GitHub: o arquivo permanece só na cópia local. SHA-256 do conteúdo guardado no Git (fim de linha LF): `ec2330afbc739d07958f45ac59dac303a1ecb6e439091d1351f0b1831ebbe565`. O que provava: harness em PowerShell: aprovado, complementares 21 de 21.

`node scripts/tests/check-installers-memory.cjs --shell ps1 --jobs 2` → **matriz 56/56 APROVADO, complementares 21/21 APROVADO, RESULTADO: APROVADO** (exit 0). Na rodada 1, antes de P1, P3 e P5 e dos templates de hooks de A, o resultado tinha sido 42 e depois 31 falhas, de três causas: avulsos em "só memory/" (meu, corrigido), `restored` não aceito (harness, P1) e scripts de hook sem `memory/` (templates, P5).

## Rodada 3 · vínculo `agent:` do Copilot privado (autorizado pelo coordenador) — [rodada3/](rodada3/)

> Nota de 24/12/2026 (REQ-143): na pasta `memory/raw/active/batch-116/b/rodada3/`, 2 de 4 arquivos saíram do versionamento público por confirmação de Otávio (DEC-008); os demais continuam no GitHub.

- A correção autorizada foi aplicada em `install-private-project-copilot-kit.ps1`: `-replace '(?m)^agent:[ \t]*agent(?=\r?$)'`. O arquivo continua ASCII, LF e sem BOM.
- Ao passar a gravar, ela expôs um segundo defeito anterior ao lote, no mesmo bloco. O `Get-Content -Raw` sem `-Encoding` lia o UTF-8 sem BOM como ANSI no 5.1 (mojibake: `mudanÃ§a`), e o `Set-Content -Encoding utf8` acrescentava BOM e um CRLF final. Com só a linha autorizada, o `.ps1` corromperia os acentos dos 3 prompts. Por isso, a leitura e a escrita do mesmo bloco passaram a `[System.IO.File]::ReadAllText` e `WriteAllText` em UTF-8 sem BOM, como já faz o `install-spec-driven-copilot-kit.ps1`. São 2 linhas além da autorizada, informadas ao coordenador.
- Resultado: o kit privado Copilot sai **idêntico byte a byte** ao do `.sh` nos 2 idiomas e nos 4 casos comparados (`none`, `memory`, `both-migrate`, `fail-merged`; 0 diferenças, sem nem CR/BOM). Códigos de saída e manifestos são iguais em todos os 10 casos rápidos ([pt-br](rodada3/equiv-private-project-copilot-kit-pt-br.tsv), [en](rodada3/equiv-private-project-copilot-kit-en.tsv)).
- Harness de C, `--shell ps1 --kit private-project-copilot-kit`: **matriz 8/8 e complementares 21/21, APROVADO** ([harness-c-ps1-private-copilot.txt](rodada3/harness-c-ps1-private-copilot.txt)).
- Uma primeira execução com um work-dir mais longo falhou em `caminho-com-espacos`. O caminho `...\.mdd-migration\<stamp>\entrypoints-before\.github\copilot-instructions.md` tinha exatamente 260 caracteres, o limite MAX_PATH do .NET Framework no `powershell.exe` 5.1. A falha foi segura: exit 5 e destino restaurado ([log](rodada3/maxpath-260-caminho-com-espacos-ps1.log)). Com o work-dir curto, o caso passou.

> Nota de 24/12/2026 (REQ-143): 2 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/batch-116/b/rodada3/harness-c-ps1-private-copilot.txt`, SHA-256 `1fca1d1e24eec103c7a9f3acb80e7268a968566c6ae972b343a13b6c4a51e37a`. O que provava: kit privado Copilot em PowerShell: matriz 8 de 8 e complementares 21 de 21.
> - `memory/raw/active/batch-116/b/rodada3/maxpath-260-caminho-com-espacos-ps1.log`, SHA-256 `a14241a5f7249bf03e0817fca50a51b3bafbc72f4d3397459fcdfbe666492a66`. O que provava: falha segura no limite de 260 caracteres: saída 5 e destino restaurado.

## Rodada 4 · parecer D (seção 9) e limite de caminho — [rodada4/](rodada4/)

> Nota de 24/12/2026 (REQ-143): na pasta `memory/raw/active/batch-116/b/rodada4/`, 54 de 92 arquivos saíram do versionamento público por confirmação de Otávio (DEC-008); os demais continuam no GitHub.

Mensagens espelhadas de `a/README.md` ("Rodada 4 · mensagens"). Mudanças em `scripts/lib/mdd-memory.ps1` e nos 7 `.ps1` (ASCII, sem BOM; LF nos 2 privados e CRLF nos 5 spec, preservados):

- **I1.** O primeiro ato da migração cria um carimbo novo (nunca reutilizado, com a trava tomada) e grava `had-memory` (`yes`/`no`) e `state = planned`; só depois vem o `manifest-before.tsv`. Estado ausente, vazio ou desconhecido conta como `planned`: nada é movido e o carimbo vira `restored` (`state was: empty`). Com `had-memory = yes`, ou sem a marca, e sem `memory-before/`, a `memory/` fica no lugar (`Kept memory/ in place: ...`).
- **I2.** A etapa 5 ganhou `.github/prompts/**`, `.github/agents/**`, `.gemini/styleguide.md`, `.gemini/agents/**`, `.claude/agents/**` e `.cursor/agents/**`. A prova diz `no existing entry point references sdd/ (installed kit files are checked after the copy)`. Nova `Write-MddFinalEntrypointCheck`, chamada pelos 7 instaladores depois da cópia do kit: aviso por arquivo ou `Final check: no entry point references sdd/.`; o exit não muda.
- **I3 e N6.** Antes de qualquer escrita (restauração e trava incluídas), cada componente entre a raiz e cada caminho escrito é testado por `ReparsePoint`: `memory`, `sdd`, `.mdd-migration`, a lista da etapa 5 e os caminhos do kit. Cada instalador passa `-KitTemplateRoot` e `-KitPaths` (as raízes que copia), expandidas pela árvore do template. Carimbo que seja junção sai com exit 2 (`recovery folder is a symbolic link or junction`).
- **M1.** `ToLowerInvariant()` com `Dictionary` ordinal (caminhos e ids). Por decisão do coordenador, cada prefixo de pasta entra na união como `<prefixo>/`, como no `.sh`: pastas que só diferem na caixa (`sdd/Archive/x.md` x `memory/archive/y.md`) são conflito de caixa, exit 4 sem escrita. Também acusa o caminho exclusivo de `sdd/` que já resolve dentro de `memory/` no sistema de arquivos (`collides with an existing path in memory/ on this file system`).
- **M2.** Frontmatter pela regra única: `.md` sem diferenciar caixa, `---` na 1ª linha (BOM e CRLF aceitos), chave exatamente `id:` (`-cmatch`), fim só em `---`, até 200 linhas, aspas e espaços retirados das pontas. Exclusão por qualquer segmento `archive` sem diferenciar caixa.
- **M3.** Trava `.mdd-migration/.lock` por `FileMode.CreateNew`, tomada só antes de escrever em `.mdd-migration/` (restauração ou migração) e liberada no `finally` de `Invoke-MddMemorySetup`. Trava existente: exit 2, inclusive no dry-run. Carimbos pendentes vão do mais novo para o mais antigo, parando na primeira falha (exit 5, `older pending migrations were not touched`).
- **Nits.** Depois de restaurar carimbo pendente, os fechos de 2, 3 e 4 dizem `restored pending migration; nothing else was written`. Erro de inventário dá exit 2 (`Inventory failed: ...`), não mais 1. A criação de `.mdd-migration` e do carimbo ficou dentro do `try`.
- **Limite de 260 do 5.1 (acréscimo do coordenador, `c/limite-caminho-ps1.txt`).** Só no PowerShell < 6, antes de qualquer escrita: (a) raiz + maior caminho do kit, e raiz + `\memory\` + maior caminho do boilerplate quando a `memory/` será criada; (b) na migração, raiz + `\.mdd-migration\<carimbo>\memory-replaced\` + maior `rel_path` do inventário (`memory-replaced` e `memory-failed.N` são os prefixos mais longos que a migração usa, um pouco mais estritos que `memory-new`); (c) pasta que o inventário não consegue listar (248+). Passou de 259: exit 2, `path too long for Windows PowerShell 5.1 (N chars); use a shorter target path or pwsh`.
- **Achado do harness de C nesta rodada.** `sdd/decisions/archive/` e `memory/decisions/Archive/` são a mesma pasta no NTFS, e a migração saía com exit 5 (restaurada). Na primeira correção, o arquivo era procurado também no sistema de arquivos (`Test-MddHasFile`), e a migração concluía. Com a decisão do coordenador sobre pastas, esse caso passou a ser conflito de caixa (exit 4), e o `Test-MddHasFile` foi retirado. União e prova voltaram ao dicionário ordinal.

Provas: [provas.ps1](rodada4/provas.ps1) roda cada caso na versão anterior (cópia de antes da rodada 4) e na atual; resultados em [provas.tsv](rodada4/provas.tsv), logs em [rodada4/logs/](rodada4/logs/).

> Nota de 24/12/2026 (REQ-143): `memory/raw/active/batch-116/b/rodada4/provas.ps1` saiu do versionamento público por confirmação de Otávio (DEC-008). O link acima não abre no GitHub: o arquivo permanece só na cópia local. SHA-256 do conteúdo guardado no Git (fim de linha LF): `9b76a171cde0d8db04022e24554c1ef84013706730eea8a5949dc82f27b45f23`. O que provava: roteiro que roda cada caso na versão anterior e na atual.
>
> Na pasta `memory/raw/active/batch-116/b/rodada4/logs/`, 50 de 55 arquivos saíram do versionamento público pelo mesmo motivo; os demais continuam no GitHub.

| Caso | Antes | Depois |
| --- | --- | --- |
| I1a · reprodução do D: falha ao gravar `manifest-before.tsv`, estado "ambas" | exit 5, `memory/` movida para `memory-failed` | exit 5, `memory/` na raiz |
| I1b · carimbo sem `state` | ignorado para sempre | `restored`, nada movido |
| I1c · `merged`, `had-memory = yes`, sem `memory-before/` | `memory/` movida | `memory/` mantida |
| I2a · `.github/prompts/x.prompt.md` com `sdd/` | não reescrito | reescrito para `memory/` |
| I2b · `.gemini/styleguide.md` com `sdd/` depois do kit | sem aviso | aviso da verificação final, exit 0 |
| I3a · reprodução do D: `.claude` junção externa, `-MigrateSdd` | exit 0, arquivo externo reescrito | exit 2, externo intacto |
| I3b · `.codex` (pasta do kit) junção externa | exit 0, 78 arquivos gravados fora | exit 2, nada fora |
| N6 · carimbo junção para fora | exit 3, restaurou de fora | exit 2, nada tocado |
| M1 · `sdd/Ação.md` x `memory/AÇÃO.md` | exit 4 (já certo por acaso) | exit 4 com a mensagem do sistema de arquivos |
| M1b · ids `DEC-1` x `dec-1` | exit 4 (falso conflito) | exit 0 |
| M2a · `ID:` maiúsculo | exit 4 | exit 0 |
| M2b · `id:` depois da linha 200 | exit 4 | exit 0 |
| M2c · `id: "DEC-9` com BOM e CRLF x `DEC-9` | exit 0 (conflito perdido) | exit 4 |
| M2d · `Archive/` em outra caixa | exit 0 | exit 0 (regressão) |
| M3a · `.lock` presente | exit 0, migrou | exit 2, nada escrito |
| M3b · dois carimbos `merged` | `memory/` errada (`m0.md,so-sdd.md`) | `memory/` original (`m0.md`) |
| M3c · falha ao restaurar o mais novo | o mais antigo foi restaurado antes | o mais antigo segue `backed-up` |
| Nit3 · exit 3 depois de restaurar | fecho antigo | `restored pending migration; nothing else was written` |
| N5 · arquivo de `sdd/` bloqueado | exit 1 | exit 2, nada escrito |
| L260 · migração com caminho previsto acima de 259 | exit 5 (restaurado) | exit 2, nada escrito |
| L260k · instalação nova em que só o kit passa de 259 | exit 1, 4 itens gravados | exit 2, nada escrito |
| Arq · pastas `archive/` x `Archive/` | exit 5 (falha e restauração) | exit 4, nada escrito, `paths differ only by letter case: decisions/Archive/ decisions/archive/` |

Os destinos de 243, 219 e 195 caracteres do relatório de C saem com exit 2 e a mensagem de limite, sem escrever nada ([logs/limite-*.log](rodada4/logs/)). O M1 e o M2d já davam o código certo no PowerShell e ficam como regressão.

Reexecuções com o código final:

- Pastas que só diferem na caixa, nos dois shells ([pasta-caixa.sh](rodada4/pasta-caixa.sh), [pasta-caixa.tsv](rodada4/pasta-caixa.tsv), logs em [logs/pasta-caixa/](rodada4/logs/pasta-caixa/)). Casos: raiz (`Archive/` x `archive/`), o caso do harness (`decisions/archive/` x `decisions/Archive/`) e acento (`Ação/` x `AÇÃO/`). Os dois shells saem com 4, com a mesma mensagem e a árvore intacta (hash antes e depois). No controle, com pastas de mesma caixa, os dois migram com 0. No log do `.ps1`, os acentos da mensagem aparecem trocados pela página de código do console do 5.1; a detecção não muda.
- Provas, só a versão atual: 22/22 ([provas-atual-codigo-final.tsv](rodada4/provas-atual-codigo-final.tsv)).
- Checkpoint 1: 52/52 PASS ([checkpoint1-results.tsv](rodada4/checkpoint1-results.tsv)).
- Harness de C, `--shell ps1 --jobs 2`, work-dir curto: matriz 56/56; complementares 83/87 ([harness-c-ps1.txt](rodada4/harness-c-ps1.txt)). As 4 falhas são do harness:
  - `archive-excluido-do-id` (3 kits): nessa execução, a migração saía com 0 pelo `Test-MddHasFile`, e `verifyMigrated` exigia a caixa exata `archive/`. Pela decisão do coordenador, o esperado agora é exit 4 (conflito de pasta); o caso precisa ser ajustado no harness (C);
  - `i3-pasta-do-kit-como-juncao` no Copilot privado: `EEXIST` no `symlinkSync` do próprio harness, porque `.github` já existe no fixture.
- Equivalência com o Shell de A (estado de `scripts/lib/mdd-memory.sh` às 15:47, já com trava, I1 e I3), mesmo roteiro das rodadas anteriores ([rodada4/equivalencia/](rodada4/equivalencia/)):
  - Codex pt-br completo: 31/31 com o mesmo código de saída; `manifest-before.tsv`, `manifest-after.tsv` e `entrypoints.tsv` iguais byte a byte; mesmas sequências de estado nas retomadas;
  - 7 kits x 2 idiomas (subconjunto rápido, 14 linhas cada): códigos e manifestos iguais em todos; árvores idênticas em 5 kits. No Cursor e no Gemini, as árvores diferem só em CR/BOM de arquivos do kit (`Set-AgentIdentity`, anterior ao lote); sem diferença de lista de arquivos nem de conteúdo normalizado.
- Equivalência rápida refeita depois da regra de pastas, 7 kits x 2 idiomas ([rodada4/equivalencia-pastas/](rodada4/equivalencia-pastas/)): códigos e manifestos iguais em todos; árvores idênticas em 5 kits. No Cursor e no Gemini, as diferenças continuam só de CR/BOM, conferidas com listas de arquivos e conteúdo normalizado iguais.
- Com um work-dir mais longo, `caminho-com-espacos` saía com 1 (cópia do kit) ou 2 (limite) ([harness-c-ps1-workdir-longo.txt](rodada4/harness-c-ps1-workdir-longo.txt)). Depois da verificação de limite para o kit, esse destino sai com 2 e não escreve nada.

> Nota de 24/12/2026 (REQ-143): 3 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/batch-116/b/rodada4/pasta-caixa.sh`, SHA-256 `5ddda5f33d71ebdd7ea96ea37d937c7dace76ed1055f237c18927899c7d70db1`. O que provava: roteiro dos casos de pastas que só diferem na caixa.
> - `memory/raw/active/batch-116/b/rodada4/harness-c-ps1.txt`, SHA-256 `269b1e929bcb9c6ab370edacac08e337bac86c9e67549974a029e3c486da06ce`. O que provava: rodada 4 em PowerShell: complementares 83 de 87, com 4 falhas.
> - `memory/raw/active/batch-116/b/rodada4/harness-c-ps1-workdir-longo.txt`, SHA-256 `b35819b37e69771425961fe698cd3d34ffe068d49e28c7db2c5cbb5a5804d8ef`. O que provava: a mesma rodada em pasta de trabalho longa: complementares 80 de 87, com 7 falhas.
>
> Na pasta `memory/raw/active/batch-116/b/rodada4/logs/pasta-caixa/`, 4 de 8 arquivos saíram do versionamento público pelo mesmo motivo; os demais continuam no GitHub.

## Rodada 5 · segunda revisão do D (d/parecer-rodada2.md) — [rodada5/](rodada5/)

> Nota de 24/12/2026 (REQ-143): na pasta `memory/raw/active/batch-116/b/rodada5/`, 15 de 36 arquivos saíram do versionamento público por confirmação de Otávio (DEC-008); os demais continuam no GitHub.

Textos espelhados de `a/README.md`, seção "Rodada 5 · mensagens". Só `scripts/lib/mdd-memory.ps1` mudou; os 7 instaladores ficaram iguais.

- **M-R1.** Os pontos de entrada da etapa 5, de todas as famílias, só são verificados quando há `sdd/` a migrar ou carimbo pendente (a restauração reescreve pontos de entrada a partir de `entrypoints-before/`), e só se o caminho existir. Os caminhos do kit, `memory`, `sdd`, `.mdd-migration` e os carimbos continuam sempre verificados.
- **Mensagem de junção (nit N-R2).** Agora há um cabeçalho único, `Unsafe destination: symbolic link or junction on paths the installer writes:`. Abaixo dele vem uma linha por caminho, recuada: `  <abs> (for <rel>)`. Carimbos e `.lock` que sejam link aparecem na mesma lista como `  <abs> (recovery folder)`. Fecha com `Nothing was written.`. A ordem segue o `.sh`: base, pontos de entrada, carimbos, raízes do kit e entradas do kit que sejam link.
- **M-R3.** A trava (arquivo, `FileMode.CreateNew`) grava `pid=<PID>` e `time=<AAAA-MM-DDTHH:MM:SSZ>` em UTF-8 com LF. Com trava presente, o instalador sai com exit 2 e a mensagem de uma linha do A, que termina em `Nothing was written.`. O pid e a hora vêm do arquivo `.lock` (PowerShell) ou de `.lock/owner` (Shell); o que não puder ser lido vira `unknown`. O instalador nunca remove a trava que encontrou.
- **Limite de 260 (N-R3).** A estimativa da migração inclui `<carimbo>\entrypoints-before\<rel>` para cada ponto de entrada que será reescrito. Esse prefixo é 3 caracteres mais longo que `memory-replaced`.

Provas antes/depois. O "antes" é o código da rodada 4, obtido invertendo só as trocas desta rodada. Roteiro em [provas5.ps1](rodada5/provas5.ps1), resultados em [provas5.tsv](rodada5/provas5.tsv):

| Caso | Antes (rodada 4) | Depois |
| --- | --- | --- |
| R1a · reprodução do D: só `memory/` e `.claude` como junção, kit Codex | exit 2 (real e dry-run) | exit 0 (real e dry-run), arquivo externo intacto |
| R1b · mesma junção com `sdd/` a migrar (regressão do I3) | exit 2 | exit 2, externo intacto |
| R3a · trava presente | exit 2, sem `Nothing was written.` | exit 2, mensagem nova com `pid=1, time=...` e fecho; trava mantida |
| R3b · conteúdo da trava tomada | vazio | `pid=<n>`, `time=<UTC ISO>`; liberada no fim |
| R3c · trava depois de migração normal (regressão) | não sobra | não sobra |
| L260e · só a cópia em `entrypoints-before` passa de 259 (raiz de 140) | exit 5 (restaurado) | exit 2, nada escrito |

> Nota de 24/12/2026 (REQ-143): `memory/raw/active/batch-116/b/rodada5/provas5.ps1` saiu do versionamento público por confirmação de Otávio (DEC-008). O link acima não abre no GitHub: o arquivo permanece só na cópia local. SHA-256 do conteúdo guardado no Git (fim de linha LF): `20eadd4e9c8b7992c1859a0e944ee3c9909a1fef0051d1d7e1df29da952e8c3a`. O que provava: roteiro das provas da rodada 5, antes e depois.

Cruzamento com o `.sh` de A (16:52), junção real conferida pelo atributo ([rodada5/cruzamento/](rodada5/cruzamento/)): R1a dá 0 no dry-run e 0 na instalação real nos dois shells, com o arquivo externo intacto. R3a dá 2 nos dois, com a mesma mensagem (`pid=1, time=2026-01-01T00:00:00Z`) e a trava mantida.

> Nota de 24/12/2026 (REQ-143): na pasta `memory/raw/active/batch-116/b/rodada5/cruzamento/`, 2 de 6 arquivos saíram do versionamento público por confirmação de Otávio (DEC-008); os demais continuam no GitHub.

Reexecuções com o código final:

- Provas da rodada 4, versão atual: 22/22 ([provas-rodada4-atual.tsv](rodada5/provas-rodada4-atual.tsv)).
- Checkpoint 1: 52/52 PASS ([checkpoint1-results.tsv](rodada5/checkpoint1-results.tsv)).
- Equivalência rápida, 7 kits x 2 idiomas, depois do A: códigos e manifestos iguais em todos; árvores idênticas em 5 kits. No Cursor e no Gemini, as diferenças continuam só de CR/BOM: nos 4 estados das árvores comparadas, a lista de arquivos e o conteúdo sem CR e BOM são iguais ([rodada5/equivalencia/](rodada5/equivalencia/)).

## Limitações e o que não foi exercitado

- MAX_PATH no Windows PowerShell 5.1: desde a rodada 4, o destino longo é recusado com exit 2 antes de qualquer escrita (ver acima). A estimativa cobre o kit, o boilerplate e a migração. Não cobre a reescrita de pontos de entrada que já existam com caminho longo; nesse caso, a falha continua segura (exit 5 com restauração).

- `pwsh` 7 não foi testado (ausente na máquina). O código evita APIs exclusivas (sem classes PS, sem `-AsHashtable`, sem `LinkTarget`), mas isso não está provado.
- Linux/macOS com `pwsh` não foram exercitados (separadores são tratados com `DirectorySeparatorChar`, mas sem teste).
- Arquivos especiais (FIFO, dispositivo) não são detectados no PowerShell; no Windows eles não existem em NTFS comum.
- Um placeholder do OneDrive só em nuvem dentro de `memory/` ou `sdd/` é tratado como inseguro (2). É conservador e foi documentado; não foi testado com placeholder real.
- `Set-AgentIdentity` (Codex/Gemini/Cursor) e `Rebind-AgentPrefix` continuam regravando arquivos do kit com BOM ou sem preservar CRLF, como antes do lote. Isso não afeta `memory/`.

## Pendências para o coordenador

1. Resolvida na rodada 3: vínculo `agent:` do Copilot privado (mais as 2 linhas de codificação, ver acima).
2. Os logs da rodada 1 em `checkpoint1/logs/` (`fail-*-remigrate.log`, `fail-*-resume-norun.log`) foram superados, não valem como evidência e ficam preservados, por decisão do coordenador.
3. `memory/04-memory-engineering-execution.md` fica com o coordenador.
4. MAX_PATH no 5.1: tratado na rodada 4 com exit 2 antes de qualquer escrita.

Roteiros de reprodução em [scripts/](scripts/): `checkpoint1.ps1`, `make-fixture.ps1`, `treehash.ps1`, `equiv.sh <kit> <idioma>` (`QUICK=1` para o subconjunto), `run-all.sh`, e os patchers aplicados (`patch_installers.py`, `patch_lib_r2.py`).

> Nota de 24/12/2026 (REQ-143): na pasta `memory/raw/active/batch-116/b/scripts/`, 6 de 7 arquivos saíram do versionamento público por confirmação de Otávio (DEC-008); os demais continuam no GitHub.
