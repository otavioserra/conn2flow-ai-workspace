# BATCH-116 · Contrato comum Shell/PowerShell (Arquiteto de Execução, 15/12/2026)

Fonte única para A (Shell), B (PowerShell), C (regressão e instruções) e D (revisor). Deriva da [CR-002 R2](../../../change-requests/CR-002-memoria-unica-instaladores.md). Mudança neste arquivo só pelo coordenador; divergência encontrada vira pergunta ao coordenador, não decisão local.

## 1. Interface (os sete pares)

Mantidas: `<target> [--force] [--agent-prefix <p>] [--language <pt-br|en>]` (PS: `-Force`, `-AgentPrefix`, `-Language`, alvo posicional, conforme já existe em cada .ps1).

Novas, idênticas nos sete pares:

| Shell | PowerShell | Efeito |
| --- | --- | --- |
| `--dry-run` | `-DryRun` | Inventaria, classifica e imprime o plano. Nenhuma escrita no destino (nem kit, nem memória, nem `.mdd-migration/`). |
| `--migrate-sdd` | `-MigrateSdd` | Autorização explícita do operador (DEC-136) para incorporar `sdd/` em `memory/` e retirar `sdd/` da raiz após prova. |

`--force` continua valendo só para arquivos do kit. Nunca decide conflito de memória, nunca sobrescreve `memory/` e nunca autoriza retirada de `sdd/`.

## 2. Códigos de saída

| Código | Significado | Escrita no destino |
| --- | --- | --- |
| 0 | Sucesso (ou `--dry-run` com plano viável) | só no sucesso real |
| 1 | Erro de uso/argumento (comportamento já existente) | nenhuma |
| 2 | Destino inseguro: `memory` ou `sdd` é arquivo, link simbólico/junção em qualquer ponto das duas árvores, caminho que escapa da raiz, `.mdd-migration` ocupado por arquivo | nenhuma |
| 3 | `sdd/` presente sem `--migrate-sdd`: plano impresso, instalação legada interrompida | nenhuma |
| 4 | Conflito (conteúdo, caixa de nome, identificador ativo, CURRENT incompatível) | nenhuma |
| 5 | Falha durante a migração: destino restaurado ao estado anterior a partir da recuperação | restaurado |

Ordem de avaliação: argumentos (1) → segurança (2) → estado → conflitos (4) → autorização (3) → execução (5 em falha). `--dry-run` retorna 2 ou 4 quando aplicável, senão 0, mesmo sem `--migrate-sdd` (o plano diz que a autorização será necessária).

## 3. Estados (tabela da CR)

- **Nenhuma pasta**: copiar `templates/<lang>/mdd-boilerplate/memory` para `memory/`. Conferir que existem `memory/human-requests/CURRENT.md` e a requisição de exemplo (`req-000.md`); faltando, exit 5 com restauração. Nunca criar `sdd/`.
- **Só memory/**: preservar como está, inclusive vazia ou parcial. Sem `sdd/`, sem sobrescrita. Avisar (stdout, sem mudar o código) se faltar `README.md` ou `human-requests/CURRENT.md`.
- **Só sdd/** e **Ambas**: procedimento da seção 4.
- Os arquivos 03/04 de memória e qualquer outro “arquivo SDD avulso” que hoje vai para `sdd/` passam a existir só em `memory/` e só se ausentes.

## 4. Migração (`--migrate-sdd`)

1. **Inventário** de `sdd/` e, se existir, `memory/`: todos os arquivos, inclusive ocultos e binários. Manifesto TSV UTF-8 sem BOM, LF, cabeçalho `sha256\tsize\torigin\trel_path\tdest_rel_path`, linhas ordenadas por `dest_rel_path` em ordem ordinal de bytes (`LC_ALL=C sort` / `[StringComparer]::Ordinal`). `origin` ∈ `sdd`, `memory`. Hash minúsculo.
2. **Classificação**: `sdd/<rel>` → `memory/<rel>`.
   - caminho exclusivo → copiar;
   - mesmo caminho e mesmo SHA-256 → manter uma cópia, registrar as duas origens (`origin` = `sdd+memory`);
   - mesmo caminho, conteúdo diferente → conflito;
   - caminhos que diferem só por caixa → conflito;
   - mesmo `id:` de frontmatter YAML em arquivos `.md` distintos com conteúdo diferente → conflito de identificador;
   - `human-requests/CURRENT.md` presente nas duas com conteúdo diferente → conflito de CURRENT (mensagem própria).
   Qualquer conflito: exit 4 antes de escrever, listando cada caso e como resolver (“mova ou renomeie um dos lados e rode de novo”). Nunca escolher pelo mais recente.
3. **Recuperação** em `<raiz>/.mdd-migration/<AAAAMMDDTHHMMSSZ>/`: `sdd/` (cópia íntegra), `memory-before/` (se existia), `entrypoints-before/` (arquivos da etapa 5 antes de ajuste), `manifest-before.tsv`, `manifest-after.tsv`, `state` (uma palavra: `planned`, `backed-up`, `merged`, `verified`, `retired`, `completed`). Conferir o hash da cópia contra o inventário antes de avançar.
4. **União** em diretório de trabalho `<raiz>/.mdd-migration/<stamp>/memory-new/`, depois troca por renomeação de `memory/` (o anterior já está em `memory-before/`).
5. **Referências operacionais**: nos pontos de entrada dos agentes existentes no destino (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `.claude/rules/**`, `.cursor/rules/**`, `.gemini/rules/**`, `.github/instructions/**`, `.claude/settings.json`, `.github/hooks/**`, `.gemini/settings.json`, `.codex/**/*.md` de regras do kit) trocar apenas o token de caminho `sdd/` (precedido por início, espaço, aspas, `(`, `` ` ``, `./` ou `/` da raiz) por `memory/`. Não tocar em nomes como `start-sdd-slice`, `sdd-*`, `SDD` em prosa nem em nada dentro de `memory/` (histórico preservado). Registrar hash antes/depois por arquivo em `entrypoints.tsv`.
6. **Prova**: `manifest-after` de `memory/` deve conter cada linha do inventário (hash idêntico); links Markdown relativos ativos de `memory/human-requests/CURRENT.md` e dos REQ/BATCH que ele aponta resolvem; nenhum ponto de entrada da etapa 5 contém mais o token de caminho `sdd/`.
7. **Retirada**: só após prova completa, remover `<raiz>/sdd` (a cópia está na recuperação). `state` = `completed`. Resultado: uma única árvore ativa.
8. **Interrupção e repetição**: ao iniciar, se existir `.mdd-migration/*/state` diferente de `completed`, restaurar a partir dele (`memory-before/` ou ausência de `memory/`, `sdd/`, pontos de entrada) e informar; depois seguir o fluxo normal. Repetir após sucesso cai em “só memory/” e é no-op na memória. Falha induzida: variável de ambiente `MDD_MIGRATION_FAIL_AT=<state>` (só para testes) aborta logo após atingir aquele estado, sem limpar, para provar a recuperação. Esclarecimento de 15/12: a falha induzida simula queda do processo, sai com **exit 5 sem restaurar** e deixa `state` igual ao estado induzido; a restauração acontece na execução seguinte (passo 8), que então conclui com exit 0. Em `completed` a migração já terminou: sai com 5, e a execução seguinte é no-op (exit 0).

## 5. Hooks

Hooks instalados ficam fora de `memory/` e de `sdd/`: Copilot em `.github/hooks/scripts/` (com os `.json` apontando para lá); Claude via `.claude/settings.json` apontando para arquivos existentes. Todo hook instalado deve apontar para arquivo existente e resolver `memory/`. Arquivos antigos dos templates (ex.: `sdd/scripts/hooks` dentro do kit) permanecem no repositório (DEC-136) e entram no inventário de consumidores residuais.

## 6. Dependências permitidas

Shell: bash, coreutils (`sha256sum`, fallback `shasum -a 256`), `find`, `sort`, `sed`, `grep`, `cp`, `mv`, `rm`. Sem node, python, jq. PowerShell: 5.1 compatível, sem módulos externos, `Get-FileHash`, UTF-8 sem BOM nas escritas, caminhos com espaços.

## 7. Donos

| Dono | Arquivos |
| --- | --- |
| A | `scripts/install-*.sh` (7), `scripts/lib/mdd-memory.sh` (novo), hooks e `settings.json` dos templates dos kits, pastas `sdd/` internas dos templates (somente cópia para o novo local, sem retirar) |
| B | `scripts/install-*.ps1` (7), `scripts/lib/mdd-memory.ps1` (novo) |
| C | `scripts/tests/check-installers-memory.cjs` e fixtures em `scripts/tests/fixtures/installers-memory/`, `CLAUDE.md`/`AGENTS.md`/`GEMINI.md`/`copilot-instructions.md`/`rules`/`instructions`/`README.md` dos templates dos kits nos dois idiomas, documentação dos instaladores em `docs/`, evidências em `memory/raw/active/batch-116/c/` |
| D | somente leitura; parecer em `memory/raw/active/batch-116/d/` |

Evidências de A e B em `memory/raw/active/batch-116/a/` e `.../b/`. Os diffs existentes nos arquivos acima (lotes 114/115) são preservados.

## 8. Decisões do coordenador após o checkpoint 1 de A (15/12/2026)

- **P1 · estado terminal `restored`.** Depois de restaurar a partir de um carimbo incompleto, gravar `state = restored` nele. Os estados terminais são `completed` e `restored`, e só um carimbo não terminal dispara a restauração. A retomada cria um carimbo novo, que termina em `completed`. O harness aceita `restored` no carimbo antigo.
- **P2 · pontos de entrada da etapa 5.** A lista inclui também `CODEX.md`, `.cursorrules`, `.codex/hooks.json`, `.gemini/hooks.json` e `.github/hooks/*.json`. As skills (`*/skills/**`) não são reescritas. Um token `sdd/` que sobrar numa skill local é só avisado em stdout, com o caminho.
- **P3 · estado "só memory/".** Não acrescentar nada: nem 03/04 nem arquivos avulsos. Só avisar quando estiver incompleto. Isto prevalece sobre a frase da seção 3 a respeito dos 03/04.
- **P4 · token de caminho.** Só conta como token `sdd/` o que vem no início da linha ou depois de espaço, aspas, `(`, `` ` ``, `=` ou `./`. Não conta `/sdd/` precedido de outro segmento, como `project/sdd/`. Shell, PowerShell e harness usam a mesma regra.
- **P5 · hook que resolve `memory/`.** Basta que um hook instalado cite `memory/`, seja num script ou num comando embutido em `settings.json`/`hooks.json`, como o `echo` do `SessionStart` do Claude. O `pre-tool-guard` não muda.
- **Restauração.** Nunca apaga: o que sobrou vai para `memory-failed/`, `sdd-failed/` e `memory-replaced/` dentro da pasta de recuperação. No manifesto, `rel_path` é relativo à origem e `dest_rel_path` é `memory/<rel>`. O conflito de id só vale entre um arquivo exclusivo de `sdd/` e um exclusivo de `memory/`, fora de `archive/`. A prova de links só exige os links que já resolviam antes. Um `project/<nome>` legado é apenas reportado.

## 9. Decisões do coordenador após o parecer D (REQUEST-CHANGES, 15/12/2026)

Parecer em [d/parecer.md](d/parecer.md).

- **I1.** O primeiro ato de escrita da migração cria o carimbo com `state = planned` e `had-memory` (`yes`/`no`). Se o carimbo não tiver `state` ou ele vier vazio, trata-se como `planned`: a restauração não move nada, só marca `restored`. Também não move `memory/` quando `had-memory = yes` e `memory-before/` não existe.
- **I2.**
  - Os templates dos 7 kits, PT e EN, não podem trazer o token de caminho `sdd/` em nenhum arquivo instalado: prompts, styleguide, agents, `.cursorrules`, regras e hooks. Os arquivos são do C; hooks e `settings.json` continuam do A.
  - A lista da etapa 5 ganha `.github/prompts/**`, `.github/agents/**`, `.gemini/styleguide.md`, `.gemini/agents/**`, `.claude/agents/**` e `.cursor/agents/**`.
  - Depois de copiar o kit, os instaladores fazem uma verificação final da mesma lista. Token que sobrar gera aviso com o caminho, sem mudar o código de saída. A mensagem de prova anterior à cópia do kit não pode afirmar o estado final.
- **I3.** Todo componente entre a raiz e cada caminho que o instalador escreve (pastas do kit, `memory`, `sdd`, `.mdd-migration` e o carimbo) que seja link ou junção recusa com exit 2 antes de qualquer escrita.
- **M1/M2 · regra única de caixa e de frontmatter.**
  - Colisão de caixa: caminhos iguais após minúsculas Unicode simples. Shell: `${x,,}` sob locale UTF-8 (`C.UTF-8`); se o locale não existir, usar só ASCII e avisar. PowerShell: `ToLowerInvariant()`, com `Dictionary` de comparação ordinal no resto.
  - Frontmatter: só arquivos com extensão `.md` sem diferenciar caixa; primeira linha `---` (BOM aceito, CRLF aceito); chave exatamente `id:` em minúsculas; fim apenas em `---`; limite de 200 linhas; valor sem aspas simples ou duplas nas pontas e sem espaços.
  - Exclusão: qualquer segmento `archive` (sem diferenciar caixa).
- **M3.**
  - Trava exclusiva em `.mdd-migration/.lock`: `mkdir` atômico no Shell, `FileMode.CreateNew` ou `CreateDirectory` com verificação no PowerShell. Se a trava existir, sair com exit 2, mensagem "outra migração em andamento ou trava órfã: confira e remova .mdd-migration/.lock". Liberar a trava ao sair, inclusive em erro (`trap` / `finally`). Um carimbo que já exista nunca é reutilizado.
  - Restaurar os carimbos incompletos do mais novo para o mais antigo, parando no primeiro que falhar, com exit 5.
- **M4.** As instruções dos kits não mandam ler nem operar em `sdd`. Texto: o projeto legado deve rodar o instalador com `--migrate-sdd` (`-MigrateSdd`); antes disso, nenhum agente opera sobre a memória legada.
- **Nits.**
  - Depois de restaurar um carimbo pendente, os códigos 2, 3 e 4 dizem "restored pending migration; nothing else was written".
  - Erro de inventário dá exit 2 nos dois shells.
  - Um carimbo que seja junção recusa com exit 2.
  - Os READMEs citam `restored` e recomendam pôr `.mdd-migration/` no `.gitignore`.
  - O regex do harness segue a P4 à risca.
  - A flag com erro de digitação no Codex fica como pendência anterior ao lote.

- **Caixa de pasta (15/12, depois da rodada 4).** M1 vale para cada prefixo de pasta: `sdd/Docs/a.md` contra `memory/docs/b.md` dá exit 4, sem escrita, nos dois shells.

## 10. Decisões após a revisão D rodada 2 (REQUEST-CHANGES, escopo pequeno)

Parecer em [d/parecer-rodada2.md](d/parecer-rodada2.md).

- **M-R1.** A verificação de junção nos pontos de entrada de outras famílias só roda quando há `sdd/` a migrar e o ponto de entrada existe. Os caminhos do kit, `memory`, `sdd`, `.mdd-migration` e o carimbo continuam sendo verificados sempre.
- **M-R3.** A trava grava `pid=` e `time=`. Trava presente dá exit 2, com mensagem que explica o procedimento para trava órfã. O instalador nunca remove a trava sozinho.
- **M-R2 e N4.** O harness discrimina a ordem de restauração e segue a P4 à risca.
- **M-R4.** As skills canônicas dos kits que ainda citam `sdd/` para projeto legado (`c2f-mdd-indexing-and-handoffs`, `c2f-persona-architect`, `c2f-persona-executor`) ficam fora deste lote. Elas seguem a governança multilíngue com pareamento SHA-256 e entram no inventário de consumidores residuais.
- **Nits.** Checagem de id em uma passada só no Shell. Mensagem de junção única. "Nothing was written." também no PowerShell. Limite de 260 caracteres inclui `entrypoints-before`. A diferença de 271/272 links por normalização do .NET já existia e não é corrigida aqui.
