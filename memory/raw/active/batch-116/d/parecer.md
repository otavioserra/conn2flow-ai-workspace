# BATCH-116 · D · Parecer do revisor independente

Revisor D (Opus 5.5), 15/12/2026, `main`, categoria B, supervisionado. Somente leitura no repositório; este arquivo é a única escrita. Testes pontuais e destrutivos só em `C:/Users/otavi/AppData/Local/Temp/claude/s/135199836280/scratchpad/batch-116-d/`. A matriz completa não foi rodada (é de C). A correção de B no vínculo `agent:` do `install-private-project-copilot-kit.ps1` estava em andamento e não foi revisada.

Base: [contrato-comum.md](../contrato-comum.md) (seções 1 a 8), [CR-002](../../../../change-requests/CR-002-memoria-unica-instaladores.md), [REQ-114](../../../../human-requests/infra-agentes/req-114.md), READMEs de [A](../a/README.md), [B](../b/README.md) e [C](../c/README.md).

**Veredito: REQUEST-CHANGES.** Quatro achados importantes: um caminho de integridade (a `memory/` do usuário sai da raiz e a mensagem diz que o destino foi restaurado), kits que instalam instruções apontando para `sdd/`, escape da raiz pelos pontos de entrada e um harness que não detecta os dois últimos.

## Achados

### Importantes

**I1 · Uma falha antes de `planned` tira a `memory/` do usuário da raiz e informa “restaurado”.**
- Onde: `scripts/lib/mdd-memory.sh:387` (cópia do `manifest-before.tsv` antes de `_mdd_run_step planned`) com `_mdd_restore` em `:282-300`. No PowerShell: `scripts/lib/mdd-memory.ps1:589` (dentro do `try`, antes de `Set-MddState planned`) com `Restore-MddMigration` em `:437-459`.
- Causa: sem o arquivo `state`, o estado lido é vazio. Como vazio é diferente de `planned`, a restauração completa roda. `memory-before/` ainda não existe, e o ramo “memória criada pela tentativa” move a `memory/` legítima para `<R>/memory-failed`.
- Reprodução no Shell: estado “ambas”, `cp` falhando só para `manifest-before.tsv` (função de teste sobreposta ao comando). Saída: `Moved memory/ created by the failed attempt to: …/memory-failed`, `Destination restored to its previous state`, exit 5. A raiz ficou só com `sdd/`. O carimbo foi marcado `restored`, que é terminal, e nada mais o restaura. Com `--migrate-sdd`, a execução seguinte migraria só `sdd/` e deixaria o conteúdo exclusivo da memória escondido em `.mdd-migration/`. O PowerShell tem a mesma lógica e o mesmo resultado (verificado por leitura).
- Correção: gravar `planned` antes de qualquer outra escrita no carimbo, ou tratar estado ausente ou desconhecido como `planned` (sem nenhuma ação) nos dois shells. Melhor ainda: registrar no carimbo se havia `memory/`, para que a restauração nunca mova uma `memory/` sem essa marca. Acrescentar o cenário ao harness.

**I2 · Instalações novas, e a instalação logo após a migração, deixam agentes dependendo de `sdd/`.**
- Instalação nova (`--language en`) no scratchpad. Arquivos fora de `memory/` e fora de skills que ainda têm o token `sdd/`:
  - Cursor: `.cursorrules`, ponto de entrada pela P2 (linhas 3, 5, 6, 7 e 21: “read `sdd/README.md`”, “`sdd/human-requests/`”…);
  - Gemini: `.gemini/styleguide.md` (linhas 3-5) e `.gemini/agents/c2f_reviewer.json` (linhas 3-4);
  - Copilot spec: `.github/prompts/{start-sdd-slice,continue-sdd-batch,raise-spec-change,review-current-batch}.prompt.md`.
  Os mesmos arquivos existem nos templates `pt-br` (por exemplo `templates/pt-br/templates/spec-driven-project-cursor-kit/.cursorrules:3`).
- Na migração, a prova da etapa 6 roda antes de o kit ser escrito. Se o destino não tinha esses arquivos, o instalador os copia do template já com `sdd/`, logo depois de imprimir “no entry point references sdd/”. Isso contraria a REQ-114 (“nenhum agente instalado depende dela”) e a CR-002 R2.
- Correção (C, nos dois idiomas): levar `memory/` a esses arquivos. Decidir se `.github/prompts/**`, `.gemini/styleguide.md` e `.gemini/agents/**` entram na lista da etapa 5 (pergunta ao coordenador, porque muda a P2). Cobrir no harness (ver I4).

**I3 · Escape da raiz pelos pontos de entrada: um link ou junção no diretório pai faz o instalador reescrever arquivos fora do destino.**
- Onde: `scripts/lib/mdd-memory.sh:218-231` só testa `-L` no próprio arquivo ou na pasta folha (`.claude/rules`, `.github/hooks`…). Não testa `.claude`, `.github`, `.cursor`, `.gemini` nem `.codex`. No PowerShell, `scripts/lib/mdd-memory.ps1:289-297` tem a mesma lacuna.
- Reprodução nos dois shells: `.claude` como junção para uma pasta externa com `settings.json` contendo `leia sdd/README.md`, mais `--migrate-sdd` com o kit Codex. Resultado: exit 0, `Updated path token sdd/ -> memory/: .claude/settings.json`, e o arquivo externo passou a dizer `leia memory/README.md`. Um `.claude` compartilhado entre projetos por junção é um arranjo comum em máquina de desenvolvimento. O contrato classifica “caminho que escapa da raiz” como exit 2.
- Correção: antes do plano, para cada ponto de entrada, recusar com exit 2 (ou pular com aviso; decisão do coordenador) quando qualquer componente entre a raiz e o arquivo for link ou junção. No Shell, percorrer os componentes com `-L`. No PowerShell, testar `ReparsePoint` em cada ancestral até a raiz.

**I4 · O harness não prova “nenhum agente depende de `sdd/`” nem as decisões P2.**
- `scripts/tests/check-installers-memory.cjs:131,191-205`: `entrypointFiles` não inclui `CODEX.md` nem `.cursorrules`, que a P2 acrescentou. `:305-315`: `verifyFresh` não procura o token em nenhum ponto de entrada. Por isso o I2 passa em 28 das 112 combinações (estado “nenhuma”) e também nas migrações sem `.cursorrules` prévio. Os fixtures `entrypoints/` também não têm `.cursorrules` nem `CODEX.md`.
- Também não há cenário para: I1 (falha antes de `planned`); I3 (junção no pai); caixa não ASCII; BOM no frontmatter (A testou CRLF, não BOM); `ID:` ou `Archive/` em caixa diferente (M2); dois carimbos incompletos (M3); destino com acento na raiz.
- Os complementares rodam só no kit `spec-driven-claude-kit`, em pt-br. Os casos `falha-em-*` só conferem o estado final depois de uma nova migração; não conferem se a árvore restaurada é igual à anterior. Os checkpoints de A e B conferem isso, mas fora do harness.
- Correção: aplicar a lista de pontos de entrada da P2 também a `verifyFresh` e ao estado “só memory/” (os arquivos instalados pelo kit) e incluir os cenários acima.

### Médios

**M1 · Conflito de caixa não ASCII: o Shell sai 5 depois de escrever; o PowerShell sai 4 sem escrever.**
- Reprodução: `sdd/Ação.md` contra `memory/AÇÃO.md`. No Shell, `tr 'A-Z' 'a-z'` (`mdd-memory.sh:514`) não detecta o conflito. No NTFS, `cp` sobrescreve o arquivo em `memory-new`; a troca acontece, a prova falha e a restauração devolve a árvore: exit 5, com carimbo e `memory-failed`. Não há perda de dados.
- No PowerShell, `$byLower = @{}` (`mdd-memory.ps1:238`) é uma hashtable que ignora caixa pela cultura. Na prática ele compara em Unicode, e não em ASCII como dizem o comentário e o README de B. Resultado: exit 4.
- Correção: no Shell, para cada caminho exclusivo de `sdd/`, testar `[[ -e "$t/memory/$rel" ]]`. Num sistema de arquivos que ignora caixa, isso acusa a colisão real. Tornar explícita a comparação no PowerShell (`StringComparer`). Alinhar o contrato e o README de B.

**M2 · Paridade na leitura do frontmatter e no filtro `archive/`.**
- `mdd-memory.ps1:154`: `-match '^id:'` ignora caixa. O frontmatter `ID: DEC-7` nos dois lados dá exit 4 no PowerShell e 0 no Shell (testado).
- `mdd-memory.ps1:256`: `-match '/archive/'` ignora caixa. Com `sdd/Archive/a.md` contra `memory/b.md` e o mesmo id, o Shell sai 4 e o PowerShell 0 (testado).
- `$ids = @{}` (`:251`) agrupa ids que só diferem na caixa.
- Diferenças só por leitura: o Shell aceita `...` como fim do frontmatter e limita a 200 linhas (`mdd-memory.sh:126-128`); o PowerShell não. O Shell não trata a extensão `.mD` (`:529`) e remove aspas de um lado só (`:134`).
- Correção: usar `-cmatch` e coleções `Ordinal` no PowerShell, ou tornar o Shell insensível à caixa, conforme a decisão do coordenador. Alinhar o terminador, o limite e as aspas.

**M3 · Corrida de carimbos e restauração na ordem errada com dois carimbos incompletos.**
- A criação do carimbo não é exclusiva: `mkdir -p` (`mdd-memory.sh:383`) e `CreateDirectory` (`mdd-memory.ps1:585`) não falham se a pasta já existe, e não há trava. Dois processos no mesmo segundo compartilham `<R>`: `cp -pR sdd <R>/sdd` aninha a cópia, e o `catch` de um processo pode restaurar sobre o outro.
- A recuperação percorre os carimbos não terminais em ordem crescente, do mais antigo para o mais novo (`mdd-memory.sh:330`, `mdd-memory.ps1:425-426`). Reprodução no Shell: dois carimbos em `merged`, o segundo criado sobre o resultado do primeiro. Depois da “restauração”, a raiz ficou com `memory/` contendo `so-sdd.md` e com `sdd/` presente, que não é o estado original. O cenário exige concorrência ou edição manual.
- No Shell, uma restauração que falha não interrompe o laço (`:340-343`), que segue restaurando os outros carimbos. A mensagem “Nothing else was changed” fica falsa. O PowerShell para no primeiro erro.
- Correção: `mkdir` sem `-p` (atômico) para o carimbo, ou um arquivo de trava em `.mdd-migration/`. Restaurar do mais novo para o mais antigo e parar na primeira falha, ou recusar com exit 5 quando houver mais de um carimbo não terminal.

**M4 · Fallback operacional para `sdd` nas instruções dos kits.** Frase nova nos dois idiomas: “Projeto legado que ainda mantém a pasta `sdd` (…) até lá, leia os mesmos artefatos nela”. Aparece, por exemplo, em `templates/pt-br/templates/spec-driven-project-claude-kit/CLAUDE.md:23`, `.claude/rules/sdd.md:12`, `spec-driven-project-codex-kit/AGENTS.md:123`, `spec-driven-project-cursor-kit/.cursor/rules/sdd.mdc:17`, `spec-driven-project-gemini-kit/.gemini/rules/01-sdd-governance.md:6`, `spec-driven-project-copilot-kit/.github/copilot-instructions.md:62`, `private-project-claude-kit/CLAUDE.md:40` e `private-project-copilot-kit/.github/copilot-instructions.md:21`, com os equivalentes em `en`. A CR-002 R2 diz “Não oferecer modo SDD, fallback operacional”. Escrever “pasta `sdd`” sem barra também deixa a instrução fora da regra de token P4, e nenhuma verificação a alcança. Correção: trocar por “pare e peça a migração autorizada (`--migrate-sdd`); não opere sobre `sdd`”.

### Nits

- **N1** · Os códigos 3, 2 e 4 podem vir depois de uma restauração automática de carimbo pendente (`mdd-memory.sh:605`, `mdd-memory.ps1:715-728`). Nesse caso “nothing was written” e a tabela dos READMEs (“3 … nada escrito”) ficam imprecisos. Basta documentar a exceção, que é coerente com o contrato 4.8.
- **N2** · Os READMEs dos kits (por exemplo `templates/pt-br/templates/private-project-claude-kit/README.md:45` e equivalentes `en`) dizem “`state` diferente de `completed`” e omitem o terminal `restored` (P1). Também não orientam a manter `.mdd-migration/` fora do Git nem a excluí-la de ferramentas de índice e busca. Lá ficam cópias integrais de `sdd/` e `memory-before/`, com ids e `CURRENT.md` duplicados.
- **N3** · `scripts/install-spec-driven-codex-kit.sh:21`: `*) TARGET_REPO="$1"`. Um erro de digitação como `--dry_run` vira o alvo e provoca uma instalação real em `./--dry_run`. Os outros seis `.sh` saem 1 com `Unknown argument`, e o `.ps1` recusa. O defeito é anterior ao lote, mas as flags novas o tornam mais provável. Correção: `-*) Unknown argument; exit 1`.
- **N4** · Harness `:180`: a alternativa `\.\/` casa `../sdd/`, e os libs não. Isso só gera falso positivo, nunca falso negativo.
- **N5** · PowerShell: exceção no inventário ou no plano (arquivo bloqueado) e o `CreateDirectory($migRoot)` fora do `try` (`mdd-memory.ps1:578`) terminam como erro não tratado, com exit 1 sob `ErrorActionPreference = 'Stop'`. O Shell mapeia o mesmo caso para 2 (`mdd-memory.sh:658`) ou 5. A mensagem de nome inseguro cita barra invertida, que não é verificada (`:192-193`); isso é inofensivo no Windows.
- **N6** · Um carimbo `.mdd-migration/<stamp>` que seja junção não é verificado em nenhum dos dois shells. A restauração leria `memory-before/` de fora da raiz e moveria `memory/` para lá. O caso exige pasta forjada.
- **N7** · O `.gemini/rules/01-sdd-governance.md` do idioma `en` está em português desde o HEAD; a frase nova seguiu o arquivo. Isso é anterior ao lote e afeta a DEC-004 (bilinguismo).

## Verificado sem achado

- **Ordem de escrita.** Nos 14 instaladores, a biblioteca roda antes de qualquer escrita do kit e antes do `mkdir` do alvo. O `--dry-run` sai antes do kit. Os códigos 2, 3 e 4 saem antes de qualquer escrita quando não há carimbo pendente. Os `.ps1` não têm `New-Item`, `Copy`, `Set-Content` nem `CreateDirectory` antes de `Invoke-MddMemorySetup` (grep). No spec Copilot, os marcadores Nexus continuam antes.
- **Cópia antes de retirar.** A cópia de `sdd/` e de `memory/` para a recuperação é conferida contra o inventário antes de `backed-up`. A união é feita em `memory-new` e a troca por renomeação guarda a memória anterior em `memory-replaced` e em `memory-before`. A prova compara pares (sha, dest) de `manifest-before` contra a árvore final. A retirada de `sdd/` só acontece depois de `verified`. Se `rm` ou `Remove-Item` falhar, a restauração devolve `sdd/` a partir da cópia. A restauração move o que sobrou para pastas de falha e não apaga nada.
- **Estados.** A falha induzida sai 5 sem restaurar. `restored` e `completed` são terminais. `FAIL_AT=completed` seguido de uma nova execução não faz nada.
- **Frontmatter com BOM e CRLF.** O conflito de id foi detectado nos dois shells (testado: exit 4 em ambos).
- **Token P4.** O ERE do Shell e o lookbehind do PowerShell são equivalentes por leitura. `sed -b` preserva CRLF; Latin-1 no PowerShell preserva bytes não ASCII e o BOM. A realocação de `sdd/scripts/hooks/` só em `.github/hooks/**` tem a mesma regra nos dois.
- **`--force`.** Não chega à biblioteca: não decide conflito, não altera `memory/` nem autoriza a retirada (também coberto pelo harness, caso `force-nao-muda-memoria`).
- **Estado “só memory/”.** Nada é acrescentado, só há aviso (P3).
- **Histórico.** Nada dentro de `memory/` é reescrito na migração.
- **Restauração parcial.** O Shell restaura a árvore com `memory-before` e confere a cópia por hash. O PowerShell faz o mesmo.
- **Manifesto.** Cabeçalho, LF, sem BOM e ordenação conferidos pelo harness e pela equivalência byte a byte de B. Não refiz essa conferência.
- **OneDrive.** Nenhum dos 849 itens da `memory/` real do workspace (OneDrive) tem `ReparsePoint`, então a recusa conservadora de B para placeholders não afeta o uso local atual.

## Não verificado por mim

- Matriz completa e complementares (C).
- Paridade de mensagens linha a linha (B fez a equivalência).
- Bash 3.2, BSD e `pwsh` 7.
- Alvo com acento na raiz (testei nomes de arquivo com acento, não o caminho do destino).
- A correção em andamento de B no `install-private-project-copilot-kit.ps1`.
- A separação fina dos diffs dos lotes 114/115 nos instaladores spec Claude e Copilot. Confiei nos hashes de B e no relato de A.
