---
id: "BATCH-121"
title: "Sincronização reversa de hooks e marcadores MDD"
status: "ready-for-review"
date: "2026-12-21"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Alinhar Shell e PowerShell aos hooks instalados pelo BATCH-116 e preservar customizações e skills locais."
summary_medium: "Alinhar Shell e PowerShell aos hooks instalados pelo BATCH-116 e preservar customizações e skills locais.\nOnda conjunta de 21/12, revisão individual e retorno consolidado."
request: "REQ-119"
branch: "main"
category: "B"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-121 · Sincronização reversa de hooks e marcadores MDD

**Parecer do Master em 22/12/2026.** Favorável com ressalvas. Confirmei nos dois scripts a interpretação da seção 3 da SPEC para esta entrega. Atualizar arquivos mapeados já existentes no template e listar como Skipped os exclusivos do satélite. A entrada de nova skill ou subskill no template exige curadoria separada. Revisar o diff dos arquivos compartilhados para evitar importação de personalização. Aceito a preservação de BOM, UTF-8 e finais de linha. Conferência documental das 1.000 verificações, sem repetir a bateria. Pendências para lote próprio incluem omissões de caminhos longos com êxito aparente, paridade sem iconv e plataformas ausentes. Homologação humana pendente.

[REQ-119](../../human-requests/infra-agentes/req-119.md) · [Onda de 21/12](../../human-requests/infra-agentes/README.md). Aprovado por Otávio em 21/12/2026. Implementação concluída por C em 21/12/2026; parecer final de D favorável com ressalvas. Retorno único em [REP-030](../../reports/REP-030-onda-2112-memoria-unica.md). Aguarda a homologação de Otávio.

- [x] Registrar autorização, preflight, responsável, modelo e estado inicial.
- [x] Comprovar o comportamento antes e depois em cenários isolados.
- [x] Registrar comandos, resultados, limitações e diff da frente.
- [x] Revisar, repetir testes após correções e integrar o parecer no retorno único.

## Registro inicial · 21/12/2026

- Autorização: Otávio aprovou expressamente REQ-115, REQ-118 e REQ-119 em 21/12/2026, em uma única onda. Sem commit, push, deploy ou escrita em satélites. Homologação humana.
- Preflight: `mdd req preflight` da REQ-119, saída 0, 5 links encontrados, 0 erros, 0 avisos. A ferramenta conferiu só os links; os arquivos de código citados na REQ sem crase foram conferidos à parte e existem.
- Responsável: C, Sonnet 5.6. Revisão independente: D, Opus 5.6.
- Canal nativo (subagente direto do Arquiteto de Execução), esforço medium solicitado. Modelo efetivo registrado por C na seção de execução, e o primeiro item foi marcado.
- Estado inicial: branch main em `b33b93d`, stage vazio. `scripts/sync-back-template.sh` e `.ps1` já estavam modificados por trabalho anterior, a preservar. `.github/hooks`, `scripts/hooks` e `sdd/` não existem na raiz da matriz.

## Execução · C · 21/12/2026

Modelo efetivo declarado pelo ambiente: Claude Sonnet 5.6 (`claude-sonnet-5-6`). Esforço medium solicitado; não há como conferir o esforço efetivo de dentro do agente. Sem delegação, commit, stage, deploy ou escrita em satélites. O sync só rodou em cópias isoladas.

### Alterações

- `scripts/sync-back-template.sh` (LF) e `.ps1` (CRLF), por cima das alterações locais anteriores, que foram mantidas. Cópias do estado anterior em `scratchpad/req119/before/`.
- `scripts/tests/check-sync-back.cjs` (novo).

### Comportamento

- O sync só atualiza arquivo que já existe no template. O que só existe no satélite (skill, hook, agente, documento ou memória locais) é listado como `Skipped (...)` e não é copiado. Nada é criado no template. Não há flag nova.
- Junção e link não são seguidos (no PowerShell pela propriedade `LinkType`, para não confundir com os pontos de nova análise do OneDrive).
- `sdd/scripts/hooks` saiu do plano nos dois shells; se existir no satélite, gera diagnóstico. `.github/hooks` já cobria `scripts/`, sem regra nova. `scripts/hooks` do kit privado segue mapeado; origem ausente só avisa.
- Hook (`.github/hooks`, `scripts/hooks`, `.claude/hooks`, `.claude/settings.json`) que ainda referencie `sdd/` não é copiado.
- `.claude/hooks` entrou nos dois kits Claude. Evidência: `install-spec-driven-claude-kit` copia `.claude` inteiro (`.sh:295`, `.ps1:276`), `install-private-project-claude-kit` idem (`.sh:126`, `.ps1:92`), e o `settings.json` dos templates chama `.claude/hooks/pre-tool-guard.ps1`.
- `private-project-context` tem precedência sobre `mdd-workflow` na mesma plataforma.
- `sdd-workflow` sem `mdd-workflow` não seleciona kit; com `--kit` de spec, o sync recusa sem escrever. Aliases `sdd-*` de agentes continuam mapeados para `mdd-*`; a escolha é pelo destino: qualquer `mdd-<papel>` do satélite, com ou sem prefixo, vence os `sdd-<papel>`; com prefixo conhecido, o perfil prefixado vence o sem prefixo da mesma família. Na detecção de prefixo, `mdd` prefixado é preferido a `sdd` sem prefixo.
- Se o template não mostrar o conjunto completo `mdd-*` nem `sdd-*`, o sync aborta sem escrever.
- Arquivo de texto fora de UTF-8 que teria alias a trocar é pulado com aviso, nos dois shells; sem alias, é copiado byte a byte.
- Repositório sem kit agora falha com diagnóstico também no Shell (antes: saída 0 e nada feito).
- Conteúdo lido e gravado em UTF-8 preservando BOM e fim de linha; arquivo sem substituição é copiado byte a byte; `sed -b` no Git Bash.

### Provas

Comando: `node scripts/tests/check-sync-back.cjs` (4 kits, 2 idiomas, `bash` e Windows PowerShell 5.1; satélites criados pelos instaladores reais; segunda passada e comparação SHA-256 de caminhos e conteúdo entre shells).

| Execução | Resultado |
| --- | --- |
| Depois (PT e EN) | 136 execuções do sync, 692 verificações, 0 falhas |
| Antes (`--scripts-dir` com o estado anterior, só PT) | 68 execuções, 346 verificações, 122 falhas |
| `node scripts/tests/check-installers-memory.cjs --jobs 3` | 112 de matriz e 188 complementares aprovados, saída 0 |
| `... --only complementares --comp-kits all --jobs 3` | 436 de 436 aprovados, nenhum pulado, saída 0 |
| `node scripts/tests/check-agent-rules.cjs` | saída 0, regras conformes |

Antes, sincronizar o template com ele mesmo alterava, em PT, 30 arquivos no Shell e 79 (spec Claude) ou 84 (spec Copilot) no PowerShell; o kit privado abortava com `Multiple supported kits`. Depois, zero arquivos alterados.

Sobre 188 contra os 436 do [REP-029](../../reports/REP-029-batch116-memoria-unica-instaladores.md): a diferença é opção do teste, não verificação perdida. Por padrão os complementares rodam em 3 kits (`spec-driven-claude`, `spec-driven-cursor`, `private-project-copilot`); `--comp-kits all` roda os 7.

A execução completa do estado anterior nos dois idiomas estourou o limite de 595 s que impus e foi repetida só em PT.

### Limitações

- PowerShell 7 ausente; Linux e macOS não exercitados. Link de arquivo não testado, só junção de pasta.
- PowerShell 5.1 não enxerga caminhos acima de 260 caracteres. Se os perfis do template ficarem invisíveis, o sync aborta sem escrever; outro arquivo nessa faixa aparece como `Skipped (only in the satellite...)` e não é sincronizado. O teste usa caminhos curtos por isso.
- Arquivo novo criado num satélite (inclusive subskill nova de skill do catálogo) não volta sozinho; precisa entrar antes no template. A SPEC seção 3 fala em puxar modificações; convém o Master confirmar que isso basta.
- Arquivo que já existe no template volta com o conteúdo do satélite, mesmo que seja personalização local (ex.: `CLAUDE.md`, `settings.json`, regras). Revisar o diff antes de aceitar um sync-back continua necessário.
- Codex, Cursor e Gemini seguem sem suporte no sync reverso.
- `check-engineering-memory.cjs` não foi usado: exige a raiz como argumento e testa a extensão, frente de B.
- Dois perfis atuais com prefixos diferentes no mesmo satélite: só o do prefixo detectado ou informado volta; os demais são listados como ausentes do template. No kit privado, a disputa entre `<prefixo>-<papel>` e `private-project-<papel>` com `--agent-prefix` segue como antes.
- Detector de hook legado: é textual e sem distinção de maiúsculas, procura `sdd/` ou `sdd\`. Falsos negativos: `Join-Path 'sdd'`, `"$root/sdd"` no fim do texto e caminhos montados por partes. Falso positivo: menção a `sdd/` só em comentário faz o hook ser pulado, com aviso.
- A checagem de UTF-8 no Shell usa `iconv`; sem ele, o arquivo segue para o `sed`.

## Revisão D · rodada 1 (registrada por C a partir do repasse do coordenador)

D reproduziu as 692 verificações e rodou 40 cenários próprios: paridade em 39, idempotência nos 40. Núcleo correto e integridade aprovada, com correção necessária:

- M1: `sdd-*` sobrescrevia o `mdd-*` atual quando os prefixos diferiam, com saída 0.
- M2: template sem `mdd-*` visível era tratado como família `sdd` (caminho de 262 caracteres gravou errado com saída 0).
- B1: arquivo fora de UTF-8 com alias saía com U+FFFD pelo PowerShell.
- B2: detector de hook legado sensível a maiúsculas, com falsos negativos e positivos não declarados.

Não testados por D: PowerShell 7, Linux, macOS e link simbólico de arquivo.

## Rodada 2 · C · 21/12/2026

M1, M2, B1 e B2 corrigidos nos dois shells; limites declarados acima. Casos novos no teste: `prefixo-misto`, `prefixo-misto-explicito`, `prefixado-vence-sem-prefixo`, `template-sem-perfis`, `nao-utf8` e `SDD/Scripts` em `conflito-hook-legado`.

| Execução | Resultado |
| --- | --- |
| Casos novos contra o código da rodada 1 (só PT, um `--case` por vez) | todos falham: 12, 12, 4, 12, 10 e 4 falhas |
| `node scripts/tests/check-sync-back.cjs` (PT e EN, inclui identidade) | 208 execuções do sync, 1000 verificações, 0 falhas |
| `node scripts/tests/check-installers-memory.cjs --comp-kits all --jobs 3` | 112 de matriz e 436 complementares aprovados, nenhum pulado |
| `node scripts/tests/check-agent-rules.cjs` | saída 0, regras conformes |

Depois da execução completa, o teste ganhou só a limpeza da própria pasta temporária, conferida com um caso isolado.

Revisão de D da rodada 2: concluída, abaixo.

## Parecer final de D · rodada 2 · 21/12/2026

Transcrito por A do repasse do Arquiteto de Execução. **Favorável com ressalvas. Integridade aprovada.** M1, M2, B1 e B2 resolvidos.

- Cenários próprios: 53, em 236 execuções, com 0 falhas de paridade, idempotência ou preservação do satélite.
- `check-sync-back.cjs`: 208 execuções, 1000 verificações, 0 falhas.
- Template em caminhos de 262, 275 e 300 caracteres: o sync sai com código 1 sem escrever.
- Identidade: sincronizar o template com ele mesmo não altera nada nos 4 kits, em PT e EN.

Ressalvas:

- PowerShell 7, Linux, macOS e link simbólico de arquivo não testados.
- No PowerShell 5.1, outro arquivo acima de 260 caracteres é só omitido, com código 0.
- Arquivo fora de UTF-8 sem `iconv` disponível: o Shell grava e o PowerShell pula, sem corromper.
- A leitura da SPEC seção 3 precisa da confirmação do Master.
- D não repetiu `check-installers-memory.cjs` nem `check-agent-rules.cjs`; valem as execuções de C.
