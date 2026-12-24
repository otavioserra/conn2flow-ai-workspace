---
id: "REP-029"
title: "BATCH-116 · Memória única nos sete pares de instaladores"
status: "ready-for-review"
date: "2026-12-15"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "CR-002 R2 / REQ-114 R2 executadas: instalação só em memory/, migração verificável de sdd/ com recuperação, 112/112 e 436/436 aprovados."
summary_medium: "Retorno único do Arquiteto de Execução ao Master. Revisão independente RECOMMEND-APPROVAL na rodada 3.\nSem commit, push, deploy ou distribuição. Homologação de Otávio."
request: "REQ-114"
batch: "BATCH-116"
---

# REP-029 · Retorno do BATCH-116 ao Arquiteto Master

[CR-002 R2](../change-requests/CR-002-memoria-unica-instaladores.md) · [REQ-114 R2](../human-requests/infra-agentes/req-114.md) · [BATCH-116](../implementation/infra-agentes/batch-116.md) · evidências em [raw/active/batch-116](../raw/active/batch-116/).

> Nota de 24/12/2026 (REQ-143): na pasta `memory/raw/active/batch-116/`, 157 de 264 arquivos saíram do versionamento público por confirmação de Otávio (DEC-008); os demais continuam no GitHub.

Repositório conn2flow-ai-workspace, `main`, topologia dupla, autonomia supervisionada, categoria B. Otávio aprovou expressamente a CR-002 R2 e a REQ-114 R2 em 15/12/2026; as duas aprovações foram registradas por `mdd meta set` antes do despacho. Migração e retirada de `sdd/` aconteceram só em destinos descartáveis do scratchpad. Não houve commit, push, deploy, worktree, distribuição nem escrita em satélites ou projetos reais. A homologação é exclusiva de Otávio.

## Resultado

Recomendo aprovar. A revisão independente pediu mudanças duas vezes (4 achados importantes na rodada 1 e 3 médios na rodada 2), todas corrigidas e reproduzidas. Na rodada 3 o veredito foi RECOMMEND-APPROVAL, com a condição de a matriz final passar, e ela passou.

| Critério | Situação |
| --- | --- |
| Nenhuma pasta: criar só `memory/` a partir do `mdd-boilerplate` do idioma, conferindo CURRENT e `req-000` | Atendido nos 7 kits × 2 idiomas × 2 shells. |
| Só `memory/`: preservar, inclusive se parcial ou vazia, sem `sdd/` e sem acréscimos | Atendido. Só avisa quando está incompleta. |
| Só `sdd/` e ambas: inventário com SHA-256, conflitos sem escrita, recuperação, prova, retirada só com autorização | Atendido. `--dry-run` e a recusa sem `--migrate-sdd` (exit 3) não escrevem nada. |
| Recuperação após interrupção, repetição idempotente e uma única árvore ativa | Atendido. Falha induzida em cada estado, queda real com `kill -9` e trava órfã. |
| Hooks fora de `memory/` e `sdd/`, apontando para arquivos existentes que resolvem `memory/` | Atendido. Nenhum arquivo instalado pelo kit traz o token `sdd/`. |
| Preservar personalizações, skills locais e diffs dos lotes 114/115 | Atendido. `--force` vale só para os arquivos do kit. |
| 112 cenários básicos e casos complementares | 112/112 e 436/436 aprovados, nenhum pulado. |

## Contrato implementado

O contrato completo, com as decisões das revisões (seções 8 a 10), está em [contrato-comum.md](../raw/active/batch-116/contrato-comum.md).

- **Interface:** flags novas, idênticas nos 7 pares: `--dry-run`/`-DryRun` e `--migrate-sdd`/`-MigrateSdd`.
- **Códigos de saída:**
  - 0: sucesso;
  - 1: erro de uso;
  - 2: destino inseguro (link ou junção em qualquer componente do caminho escrito, trava presente, caminho longo demais no PowerShell 5.1);
  - 3: `sdd/` presente sem autorização;
  - 4: conflito de conteúdo, caixa (inclusive de pasta e Unicode), id de frontmatter ou CURRENT;
  - 5: falha durante a migração, com recuperação.
- **Mecanismo compartilhado:** `scripts/lib/mdd-memory.sh` (só bash e coreutils) e `scripts/lib/mdd-memory.ps1` (PowerShell 5.1, sem módulos). Os dois têm a mesma semântica e geram manifestos TSV iguais byte a byte.
- **Recuperação:** fica em `.mdd-migration/<carimbo>/`, com:
  - cópias de `sdd/`, `memory-before/` e `entrypoints-before/`;
  - manifestos antes e depois;
  - `had-memory` e `state`, que vai de `planned` a `completed`; `restored` também é estado terminal.
- **Proteção:**
  - a trava exclusiva `.lock` guarda o PID e a hora e nunca é removida pelo instalador;
  - os carimbos incompletos são restaurados do mais novo para o mais antigo;
  - a restauração nunca apaga nada.
- **Pontos de entrada dos agentes:** só o token de caminho `sdd/` é ajustado, nas instruções, regras, hooks, prompts e agents. Nada é reescrito dentro de `memory/` (o histórico fica preservado) nem nas skills, que só geram aviso.
- **Templates:**
  - Os hooks do Copilot passaram para `.github/hooks/scripts/`.
  - Codex e Gemini ganharam hooks próprios. Antes, eles apontavam para `.claude/hooks/pre-tool-guard.ps1`, que esses kits não instalam.
  - As pastas antigas dos templates ficaram no repositório (DEC-136) e só deixaram de ser instaladas.
- **Instruções e docs dos 7 kits, em PT e EN:**
  - descrevem `memory/` como a única memória operacional;
  - documentam as flags, os códigos, a recuperação, a trava órfã e o limite de 260 caracteres;
  - a frase de fallback ("leia os artefatos na pasta `sdd`") foi removida.

## Evidências

| Verificação | Resultado |
| --- | --- |
| Prova do estado anterior (`c/00-antes.txt`, 56 execuções em PT) | Todas saíram 0. Todas criaram `sdd/`, inclusive em destino novo, e deixaram duas memórias onde `memory/` já existia. Nenhuma migração. |
| Matriz final, `node scripts/tests/check-installers-memory.cjs` com o código congelado (`c/matriz-112.txt`) | 112/112: sh 56, ps1 56. |
| Complementares nos 7 kits (`c/complementares.txt`) | 436/436: sh 218, ps1 218. Cobrem conflitos, duplicata idêntica, ocultos, binários, CRLF, link e junção, caminho com espaços, `--force`, personalizações, falha induzida em cada estado, I1, I3, caixa não ASCII, BOM, `ID:`, `Archive/`, caixa de pasta, dois carimbos (discrimina a ordem), trava órfã e junção em kit que não a usa. |
| Checkpoint do Shell (`a/checkpoint1-rodada5-*.txt`) | 111/111. Com a biblioteca da rodada anterior, 8 falhas. |
| Amostra do Shell, 7 kits × 2 idiomas | 182/182. |
| Provas do PowerShell (`b/rodada5/`) e checkpoint | 22/22 e 52/52, cada correção mostrada falhando antes. |
| Equivalência Shell × PowerShell | Códigos de saída, manifestos e `entrypoints.tsv` iguais. Árvores idênticas em 5 kits; em Cursor e Gemini difere só CR/BOM, por causa dos `sed -i` antigos. |
| Desempenho da checagem de id no Shell (800 `.md`) | De 48,2 s para 1,6 s no planejamento. |
| Validação integrada final | `check-agent-rules` exit 0, `generate-skills-index --check` PASS (50 skills), `mdd eval` EVAL-PASS, preflight REQ-114 exit 0. |
| Revisão independente D | [Rodada 1](../raw/active/batch-116/d/parecer.md): REQUEST-CHANGES. [Rodada 2](../raw/active/batch-116/d/parecer-rodada2.md): REQUEST-CHANGES, escopo pequeno. [Rodada 3](../raw/active/batch-116/d/parecer-rodada3.md): RECOMMEND-APPROVAL. |

## Dificuldades e aprendizados

- **A revisão independente valeu.** Ela achou quatro defeitos que a matriz verde não pegava:
  - I1: uma falha antes de `planned` tirava a `memory/` do usuário da raiz;
  - I3: uma junção em `.claude` deixava o instalador escrever fora do projeto;
  - I2: os kits instalavam agentes que ainda dependiam de `sdd/`;
  - I4: os testes não provavam o que afirmavam.
  
  A correção do I3 criou uma regressão (M-R1), achada na rodada 2.
- **Git Bash:** `sed` sem `-b` converte CRLF em LF, e `grep $'\r'` casa qualquer linha. A conversão de caminhos do MSYS mutilava `mklink /J`; a solução foi `MSYS_NO_PATHCONV=1`.
- **Windows PowerShell 5.1:**
  - `Get-Content -Raw` lê UTF-8 como ANSI;
  - `@{}` ignora caixa até em Unicode e `-match` também é insensível;
  - o limite de 260 caracteres aparece dentro de `.mdd-migration`.
- **NTFS:** `archive/` e `Archive/` são a mesma pasta. Por isso a caixa de pasta passou a contar como conflito.
- **Coordenação:**
  - Duas pausas pedidas por Otávio, uma delas para reiniciar o computador. A retomada por SendMessage não perdeu trabalho.
  - Uma matriz completa rodou com o código anterior à revisão 2. Ficou guardada como pré-r2 (112/112, 180/180) e foi refeita com o código congelado.

## Pendências

1. **Commit seletivo.** Os arquivos deste lote se misturam com diffs ainda não commitados dos lotes 114/115 nos mesmos instaladores e templates. O commit precisa conferir hunks ou commitar os lotes em ordem. Arquivos deste lote:
   - `scripts/lib/` (novo);
   - os 14 `scripts/install-*`;
   - `scripts/tests/check-installers-memory.cjs` e `scripts/tests/fixtures/installers-memory/` (novos);
   - nos templates dos 7 kits, PT e EN: hooks novos (`.github/hooks/scripts/`, `.codex/hooks/`, `.gemini/hooks/`), `hooks.json`, `settings.json`, instruções, regras, prompts, agents e READMEs;
   - `docs/pt-br/GUIA-RAPIDO-CLI-E-MCP.md`, `docs/en/QUICKSTART-CLI-AND-MCP.md` e `templates/README.md`;
   - `memory/raw/active/batch-116/`.
   
   Não incluir os 12 `D` de `sdd-*` agents dos lotes anteriores sem conferir.
2. **Nits aceitos pelo revisor:**
   - o PowerShell repete a linha de junção quando dois pontos de entrada compartilham a mesma pasta-mãe (o código de saída está certo);
   - o regex do harness ainda casa `x./sdd/` (só falso positivo);
   - o PID da trava no Git Bash é do MSYS.
3. **Anteriores ao lote, não corrigidos:**
   - `sed -i` sem `-b` nos instaladores `.sh`, que convertem CRLF dos arquivos do kit;
   - flag com erro de digitação tratada como alvo no `install-spec-driven-codex-kit.sh` (N3);
   - `.gemini/rules` do kit EN em português (N7);
   - 271 contra 272 links por normalização do .NET.
4. **Sem teste:** `pwsh` 7, Linux e macOS (fallbacks `shasum` e `sed` sem `-b`) e placeholder do OneDrive. Este último é recusado como inseguro.
5. **Complementares** só em `pt-br`. A matriz de 112 cobre os dois idiomas.
6. **Fora do escopo, mas na área desta CR:** a correção do vínculo `agent:` dos prompts no `install-private-project-copilot-kit.ps1`, que já existia antes do lote, foi incluída com autorização do coordenador, por paridade. Foram 3 linhas.

## Dependências operacionais remanescentes do SDD

Inventário em [inventario-sdd-remanescente.md](../raw/active/batch-116/inventario-sdd-remanescente.md). Nada foi retirado (DEC-136). Cada item pede lote próprio, nesta ordem de risco:

1. **MCP Hub.** `mcp-hub/src/tools/logSessionEvent.ts:46` grava a linha do tempo em `<workspace>/sdd/sessions/` e recria `sdd/` num projeto já migrado. Isso anula a garantia de memória única. Prioridade alta.
2. **Extensão VS Code.** `agentPromptPolicy.ts:33` (`SDD_DIRECTORY = 'sdd'`), atalhos fixos para `sdd/human-requests/CURRENT.md`, `sdd/SPEC.md` e `sdd/handoffs/`, e a descoberta de escopo por `sdd/` em `sddScopeManager.ts`.
3. **Skills canônicas** `c2f-mdd-indexing-and-handoffs`, `c2f-persona-architect` e `c2f-persona-executor`. Mandam projeto legado usar `sdd/`, o que contraria a R2. Exige lote de governança multilíngue com SHA-256.
4. **Sync reverso.** `scripts/sync-back-template.sh:412/433` e `.ps1:35-71` mapeiam o local antigo dos hooks e marcadores `sdd-workflow`.
5. **Agente Gemini da matriz.** `.gemini/agents/c2f_reviewer.json` cita caminhos `sdd/`.
6. **Boilerplate legado.** `templates/*/sdd-boilerplate/`, pastas `sdd/` internas dos templates e o teste `tools/mdd-client/tests/test_personas_subskills_learnings.py`. A retirada vem por último, depois dos consumidores acima.
7. **Mantidos como evidência histórica:** `completions/`, `tasks/` e `scripts/memory/batch-069*`/`batch-070-migrate.cjs`. A auditoria `audit-mdd-governance.cjs:36` usa `sdd/` como marcador de não migrado, o que é coerente com a R2.

Não há `sdd` em `.github/workflows/`.

## Coordenação

| Papel | Modelo | Rodadas |
| --- | --- | --- |
| A · Shell e hooks dos templates | Opus 5.5 | 5 |
| B · PowerShell | Opus 5.5 | 5 |
| C · regressão, instruções e docs | Sonnet 5.5 | 7 |
| D · revisor independente, somente leitura | Opus 5.5 | 3 |

Todos foram acionados pelo Agent nativo, sem recursão, com um dono por arquivo. O esforço médio foi solicitado, mas não é observável no subagente. O contrato comum foi a fonte única entre as frentes.

Também chegou durante o lote o aviso do Core REQ-359 (Tailwind rápido). Ele não se aplica: o lote é categoria B, sem deploy, e o checkout do Core está em outra frente. Nada foi aplicado.

Homologação exclusiva de Otávio.
