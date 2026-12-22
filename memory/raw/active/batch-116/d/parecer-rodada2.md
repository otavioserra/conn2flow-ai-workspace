# BATCH-116 · D · Parecer da rodada 2

Revisor D (Opus 5.5), 15/12/2026, somente leitura no repositório; este arquivo é a única escrita. Os casos foram reproduzidos de novo em `C:/Users/otavi/AppData/Local/Temp/claude/s/135199836280/scratchpad/batch-116-d/r2/` contra o código atual. A matriz completa não foi rodada; ela está com C. A base é o [parecer da rodada 1](parecer.md) e a seção 9 do [contrato](../contrato-comum.md).

**Veredito: REQUEST-CHANGES, de escopo pequeno.** Os quatro achados importantes estão resolvidos no código, e I1, I2 e I3 foram reproduzidos de novo nos dois shells. Sobram três itens médios:
- uma regressão trazida pela correção do I3, que bloqueia instalações legítimas;
- um caso do harness que não prova a ordem de restauração;
- documentação que não explica a trava órfã.

Nenhum deles põe dados em risco. Depois de corrigidos, a aprovação pode sair por conferência pontual, sem nova revisão completa.

## Status dos achados da rodada 1

| Achado | Status | Evidência da rodada 2 |
| --- | --- | --- |
| I1 · falha antes de `planned` movia a `memory/` | **Resolvido** | O carimbo nasce com `mkdir` atômico, `state = planned` e `had-memory`. Estado vazio, ausente ou `planned` só marca `restored` (`mdd-memory.sh:322-333`, `mdd-memory.ps1:483-488`). Reproduzi no Shell com `cp` falhando no `manifest-before.tsv`: exit 5, `memory/` e `sdd/` intactas, carimbo `restored`, `had-memory = yes`, sem `.lock` residual. No PowerShell, a escrita de `had-memory` e de `state` vem antes do manifesto (verificado por leitura). |
| I2 · kits instalavam agentes dependentes de `sdd/` | **Resolvido** (há um resíduo, ver M-R4) | Fiz instalações novas dos 7 kits nos dois idiomas, via Shell. Nenhum arquivo fora de `memory/` e de `skills/` tem o token, e todos imprimem `Final check: no entry point references sdd/.` A lista da etapa 5 foi ampliada igualmente nos dois shells, e a mensagem de prova não afirma mais o estado final. |
| I3 · escape por junção no diretório pai | **Resolvido** (introduziu M-R1) | Com `.claude` como junção para fora: exit 2 nos dois shells, arquivo externo intacto e nada escrito. |
| I4 · harness vácuo | **Parcial** | Melhorou: `entrypointFiles` cobre a P2 e a seção 9, `verifyFresh` procura o token, há casos novos (I1, I3, caixa, BOM, `ID:`, `Archive/`, caixa de pasta, restauração comparada à árvore original), e os complementares rodam em mais kits. Continuam abertos M-R2 e N4. |
| M1 · caixa não ASCII | **Resolvido** | `Ação.md` contra `AÇÃO.md` e `sdd/Docs/a.md` contra `memory/docs/b.md` dão exit 4 nos dois shells, sem escrita. |
| M2 · paridade do frontmatter | **Resolvido** | `ID:` maiúsculo dá 0/0, `Archive/` dá 0/0, BOM com CRLF dá 4/4, e aspas de um lado só dão 4/4 (Shell/PowerShell). |
| M3 · corrida e ordem de restauração | **Resolvido no código** | Há trava exclusiva e carimbo nunca reutilizado. Com dois carimbos em `merged`, o segundo criado sobre o primeiro, a restauração vai do mais novo ao mais antigo e a raiz volta ao original nos dois shells: `memory/` sem `so-sdd.md` e `sdd/` presente. Na rodada 1 o resultado era misto. A restauração para na primeira falha nos dois shells. |
| M4 · fallback operacional nas instruções | **Resolvido nas instruções** | Não há mais nenhuma ocorrência de "até lá, leia"/"until then, read". Há 16 arquivos com "nenhum agente opera"/"no agent operates". O resíduo nas skills está em M-R4. |
| N1 · mensagens após restauração | Resolvido | Ver o nit N-R2 sobre paridade. |
| N2 · READMEs (`restored`, `.gitignore`) | Resolvido | O texto sobre trava órfã continua faltando (M-R3). |
| N3 · flag com erro de digitação no Codex | Aberto, por decisão | `install-spec-driven-codex-kit.sh:21` não mudou; o caso ficou como pendência anterior ao lote. |
| N4 · regex do harness | **Aberto** | `check-installers-memory.cjs:182` ainda tem a alternativa `\.\/` (casa `../sdd/`). A seção 9 pede que siga a P4 à risca. |
| N5 · erro de inventário | Resolvido | O código é 2 nos dois shells (`mdd-memory.sh:846`, `mdd-memory.ps1:1003`). |
| N6 · carimbo que é junção | Resolvido | Recusa com exit 2 nos dois shells (`mdd-memory.sh:464-470`, `mdd-memory.ps1:921-927`). |
| N7 · `.gemini/rules` do kit `en` em português | Aberto | Defeito anterior ao lote, fora do escopo. |

## Achados novos

### Médios

**M-R1 · A verificação do I3 bloqueia instalações em que o kit não escreve no componente que é junção.**
- Onde: `_mdd_check_components` (`mdd-memory.sh:458-463`) e `Get-MddWritePaths` (`mdd-memory.ps1:766-771`). Os dois verificam sempre os pontos de entrada da etapa 5 de todas as famílias (`.claude/**`, `.cursor/**`, `.gemini/**`, `.github/**`), qualquer que seja o kit e o estado.
- Esses pontos de entrada só são escritos durante a migração, quando `sdd/` existe.
- Reprodução: destino só com `memory/` e `.claude` como junção para uma pasta compartilhada, instalação do kit Codex sem `--migrate-sdd`. Resultado: exit 2 nos dois shells, embora o kit Codex não escreva em `.claude`. O mesmo vale para `--dry-run`.
- Um `.claude` ou `.github` compartilhado por junção é um arranjo comum, e hoje ele impede a instalação de qualquer outro kit.
- Correção: verificar os pontos de entrada da etapa 5 só quando houver `sdd/` a migrar. Nos estados "nenhuma" e "só memory/", bastam os caminhos do kit, `memory` e `.mdd-migration`. Acrescentar ao harness o caso negativo correspondente (junção numa pasta fora do kit, sem `sdd/`: exit 0).

**M-R2 · O caso `dois-carimbos-incompletos` do harness não prova a ordem de restauração.**
- Onde: `check-installers-memory.cjs:674-689`.
- O carimbo "mais antigo" é uma cópia byte a byte do carimbo real e falha em `backed-up`, antes de qualquer troca. As duas ordens produzem o mesmo resultado, então o caso passaria também com o código da rodada 1, que restaurava do mais antigo ao mais novo.
- Correção: reproduzir o cenário que discrimina. O primeiro carimbo falha em `merged` e é marcado `restored` provisoriamente; o segundo é criado sobre o resultado do primeiro e também falha em `merged`; depois o primeiro volta a `merged`. Na execução seguinte, conferir que a árvore restaurada é igual à original e que `memory/` não ficou com arquivos de `sdd/`.

**M-R3 · A trava órfã muda o caminho de recuperação, e isso não está documentado nem testado.**
- Reprodução: matei com `kill -9` uma migração Shell com 1.500 arquivos depois de `planned`. Ficaram `.mdd-migration/.lock/` e o carimbo em `planned`. As execuções seguintes, inclusive `--dry-run` nos dois shells, saem 2 com "check and remove …/.lock".
- Depois que removi a trava à mão, o PowerShell restaurou o carimbo e concluiu (exit 0), o que confirma a interoperabilidade da trava em pasta (Shell) e em arquivo (PowerShell).
- Isso segue a seção 9 (M3), mas tem três consequências:
  - os READMEs dos kits ainda dizem que "a próxima [execução] restaura o destino", sem nenhuma menção à trava (`templates/pt-br/templates/spec-driven-project-claude-kit/README.md:37` e equivalentes nos dois idiomas);
  - a tabela de códigos não lista a trava no exit 2;
  - `MDD_MIGRATION_FAIL_AT` libera a trava ao sair, então nenhum teste exercita a recuperação depois de uma queda real.
- Correção: documentar a trava nos READMEs e na tabela (exit 2) e acrescentar ao harness o caso "trava presente → exit 2 sem escrita → remover → restaura e conclui". Opcional: gravar PID, host e hora na trava, para que a mensagem distinga "em andamento" de "órfã".

**M-R4 · Skills instaladas pelos kits ainda mandam usar `sdd/` em projeto legado, contrariando M4.**
- Três skills por kit, em todos os kits spec e no privado `en`:
  - `c2f-mdd-indexing-and-handoffs/SKILL.md:13` ("boilerplates legados usam sdd/ até migração autorizada");
  - `c2f-persona-architect/SKILL.md:23` ("projetos legados que ainda não migraram usam os mesmos caminhos sob `sdd/`");
  - `c2f-persona-executor/SKILL.md:102` ("projetos legados SDD usam sdd/").
- A P2 tira as skills da reescrita no destino, mas aqui se trata do texto do template. As fontes dessas skills são da matriz e estão sujeitas à governança multilíngue (pareamento por hash), não ao C.
- Decisão do coordenador: alinhar essas skills à frase da M4 neste lote ou registrá-las como consumidor residual para um lote próprio. A segunda opção é compatível com a CR-002, que manda mapear consumidores antes de retirar o legado.

### Nits

- **N-R1 · Desempenho do Shell.**
  - `_mdd_id_candidate` (`mdd-memory.sh:158-164`) abre `printf | tr` por arquivo, e `_mdd_fm_id` chama `_mdd_trim` em subshell.
  - Medido com a `memory/` real do workspace (851 arquivos): a checagem de id sobre todos eles leva cerca de 39 s, contra quase zero com o `case` da rodada 1.
  - No estado "só `sdd/`" com uma memória desse porte, a migração ganha cerca de 40 s.
  - O dry-run com as duas árvores idênticas levou 51 s no Shell e 4 s no PowerShell (o PowerShell parou no limite de caminho, ver N-R3).
  - Correção: `${rel,,}` ou `shopt -s nocasematch`, e trim sem subshell.
- **N-R2 · Paridade de mensagens.**
  - Com a trava presente, o PowerShell (`:928`) não imprime a linha final "Nothing was written."; o Shell imprime.
  - Para uma mesma junção, o Shell repete a mensagem `Unsafe destination` uma vez por caminho afetado (por exemplo `.claude/settings.json`, `.claude/rules`, `.claude/agents`); o PowerShell deduplica.
- **N-R3 · Limite de 260 caracteres do PowerShell 5.1.**
  - A recusa antecipada funciona: destino de 188 caracteres com o kit Codex dá Shell 0 e PowerShell 2 (`path too long … 277 chars`), sem escrita.
  - Mas os dois shells divergem de propósito, e isso não aparece nos READMEs dos kits. Exemplo: a `memory/` real do workspace copiada como `sdd/` e `memory/` num destino de 85 caracteres dá dry-run PowerShell 2 e Shell 0 "viable".
  - A estimativa não cobre `entrypoints-before/` (prefixo 3 caracteres mais longo que `memory-replaced`). O próprio B registrou essa lacuna, e a falha resultante é segura (exit 5 com restauração).
  - Correção: documentar nos READMEs e incluir `entrypoints-before` com os pontos de entrada na estimativa.
- **N-R4 · Resolução de links.**
  - O mesmo `CURRENT.md` deu 271 links ativos no Shell e 272 no PowerShell.
  - Causa: um link literal `...` em `req-079.md`. O .NET normaliza pontos finais (`GetFullPath`) e o resolve; o Shell não.
  - A prova continua coerente dentro de cada shell, mas os planos impressos divergem. A diferença é anterior à rodada 4.
- **N-R5 · Caixa de pasta numa árvore só.** A regra de prefixo também acusa duas pastas que diferem só na caixa dentro da mesma árvore (possível em Linux), embora isso já existisse antes da migração. A decisão do coordenador aceita isso; é só um registro.

## Regressões procuradas e não encontradas

- **Trava liberada em todo término normal:** sucesso, falha real, falha induzida, conflito e recusa. Nenhum `.lock` restou nos meus casos fora do `kill -9`. O laço `falha-em-*` do harness também falharia com exit 2 se a trava vazasse.
- **Traps do Shell:** INT, TERM e HUP liberam a trava e devolvem as traps do instalador. A trap EXIT do spec Copilot não é afetada.
- **Ordem nova:** a verificação de segurança vem antes de qualquer restauração ou trava, nos dois shells. O `--dry-run` não toma a trava nem restaura.
- **Carimbo:** nunca é reutilizado (no Shell, `mkdir` sem `-p` e até 5 tentativas). O `.lock` não é tratado como carimbo (glob sem ponto no Shell, filtro explícito no PowerShell).
- **Custo da verificação de junção:** irrelevante. Instalações novas levam de 7 a 16 s, dominadas pela cópia do kit.
- **Instalações novas dos 7 kits × 2 idiomas (Shell):** exit 0, verificação final limpa, sem `sdd/`.

## Ainda não verificado por mim

- Matriz final e complementares (C, em andamento).
- `pwsh` 7, Linux e macOS.
- Alvo com acento na raiz.
- Instalações novas pelo PowerShell nos 14 kits: os templates são os mesmos e a verificação final está nos 7 `.ps1`, mas não rodei.
