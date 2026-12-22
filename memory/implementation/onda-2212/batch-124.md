---
id: "BATCH-124"
title: "Memória única nas skills e no revisor Gemini"
status: "ready-for-review"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Eliminar o fallback operacional legado em três skills e no revisor Gemini, preservando o conceito histórico de SDD."
summary_medium: "Eliminar o fallback operacional legado em três skills e no revisor Gemini, preservando o conceito histórico de SDD.\nOnda conjunta de 22/12/2026 com revisão própria e relatório consolidado."
request: "REQ-122"
branch: "main"
category: "B"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-124 · Memória única nas skills e no revisor Gemini

**Parecer do Master em 22/12.** Favorável ao escopo das skills. Confirmadas as instruções residuais da raiz em Cursor, Gemini e Claude, encaminhadas à [REQ-125](../../human-requests/onda-2212-r2/req-125.md). A passagem posterior de 112/112 não esclarece as duas falhas anteriores. Manter em investigação e preservar os logs de todas as tentativas futuras. Homologação pendente.

[REQ-122](../../human-requests/onda-2212/req-122.md) · [Guia](../../human-requests/onda-2212/README.md). Aprovação: Otávio aprovou expressamente REQ-120, REQ-121 e REQ-122 no chat em 22/12/2026, com execução integral em onda única (implementação, testes, compilações locais, revisões e correções internas), sem commit, push, deploy, publicação, distribuição, instalação global ou escrita em satélites; homologação exclusivamente humana.

- [x] Registrar autorização, preflight, território, responsável e estado inicial.
- [x] Provar o comportamento anterior em ambiente isolado e cumprir os critérios da REQ.
- [x] Registrar comandos, resultados, limites e revisão independente.
- [x] Revalidar após correções e integrar o parecer no relatório ao Master.

## Onda 0 · registro inicial · 22/12/2026

- Responsável: C · Sonnet 5.6 Medium (solicitado). Território: as três skills e o revisor em `.gemini/`, equivalentes EN, espelhos e kits elegíveis pela sincronização oficial e este lote. Registro feito pelo executor C (Sonnet 5.6), sem delegação.
- Metadados: `mdd meta set` com REQ-122 em APPROVED e BATCH-124 em IN-PROGRESS, código 0.
- Preflight: `mdd req preflight memory/human-requests/onda-2212/req-122.md --path .`, código 0; found 9, erros 0, avisos 0, falhas de leitura 0.
- Conferência manual de caminhos: as três `SKILL.md` e `.gemini/agents/c2f_reviewer.json` existem; CR-002 e REP-030 existem (não rastreados).
- Estado inicial: `main`, HEAD `b33b93d`, stage vazio, 1047 entradas no `git status -uall` (311 M, 15 D, 721 não rastreadas), anteriores a esta onda. As skills `c2f-persona-architect` e `c2f-persona-executor` em `.gemini/` já vinham modificadas; `c2f-mdd-indexing-and-handoffs` e `c2f_reviewer.json` limpos; totais prévios: `.gemini/` 8 M e 1 não rastreado, `.claude/` 6 M, 3 D e 3 não rastreados, `.codex/` 6 M, `.github/` 6 M.
- Fotografia anterior às escritas, fora do repositório: `C:\Users\otavi\AppData\Local\Temp\claude\s\512282548417\scratchpad\baseline` (referência do "antes"; o HEAD não serve).
- Concorrência: nenhum arquivo das três frentes com mtime nos 90 minutos anteriores a 05:03 de 22/12 e nenhuma atribuição duplicada em CURRENT ou BATCH-INDEX. Isso não exclui agente ocioso.

## Rodada 1 · implementação · 22/12/2026

Executor C (Sonnet 5.6, esforço médio solicitado), sem delegação. Aguarda revisão independente de D. Sem homologação.

### Antes e depois

| Fonte | Antes | Depois |
| --- | --- | --- |
| `c2f-persona-architect` | caminhos equivalentes em `sdd/` para projeto não migrado; arquivador "recorre a `sdd/`" | somente `memory/`; o comando do Core só é rodado onde já há `memory/` |
| `c2f-persona-executor` | "projetos legados SDD usam sdd/" | projeto legado segue a seção Memória única |
| `c2f-mdd-indexing-and-handoffs` | "boilerplates legados usam sdd/" | somente `memory/`, inclusive pareceres em `memory/validation/` |
| `.gemini/agents/c2f_reviewer.json` | relatórios em `sdd/validation/` (2 campos) | `memory/validation/`, com regra para legado e inicialização |

Cada skill ganhou a seção "Memória única (CR-002)", com as quatro situações: só `memory/`; `memory/` e pasta legada; só pasta legada (parar e orientar `--dry-run` e, com autorização, `--migrate-sdd`); nenhuma (orientar inicialização).

### Decisões

- Comportamento do CLI conferido em `conn2flow/cli/src/Commands/AiArchiveMemoryCommand.php` (somente leitura): `is_dir(memory) ? 'memory' : 'sdd'`. O fallback continua existindo e a skill o diz; a orientação é não rodar o comando sem `memory/`. CLI, alias `ai:archive-sdd`, conceito SDD e boilerplates preservados.
- Revisor do kit Gemini PT: já gravava em `memory/validation/`; recebeu a mesma regra de legado da matriz. O do kit EN estava escrito em português; `description` e `system_prompt` foram traduzidos.
- Traduções EN: 21 cópias (3 skills x 7 kits) editadas por script, idênticas entre si por skill; hashes reconhecidos só depois da revisão do texto.

### Comandos e resultados

| Comando | Antes | Depois |
| --- | --- | --- |
| `sync-skills.cjs --repos conn2flow-ai-workspace` | PASS, 582 iguais, 342 traduzidas | PASS, 582 iguais, 342 traduzidas, 0 divergentes |
| `mdd eval --matrix .` | 28/28 | 29/29; executor em NEAR (162/200) |
| EVAL-029 contra `baseline/files/` (PT e EN antigos) | FAIL | PASS no texto novo |
| `scripts/tests/check-agent-rules.cjs` | conforme | conforme |
| `generate-skills-index.cjs --check` | PASS | STALE, regenerado, PASS |
| `audit-mdd-governance.cjs --repos conn2flow-ai-workspace` | não rodado | PASS, 250 cópias |
| `audit-mdd-governance.cjs` (padrão, lê satélites) | FAIL, 5 cópias de `c2f-multilingual-skills-governance` no `conn2flow` | FAIL, agora também pelas 3 skills não propagadas aos satélites |
| `.venv-mdd` `pytest -q tools/mdd-client/tests` | não rodado | 365 passaram (21 novos), 292 s, com `PYTHONUTF8=1` |

Sincronização: o código limita os satélites por `--repos` e os templates saem da própria matriz. A prévia mostrou 27 divergências, só das 3 skills (12 espelhos e 15 templates PT), sem personalização nem pasta legada a migrar. `--apply` das 3 skills: 27 escritas; segunda passada: 0.

`source_sha256` da fonte PT, reconhecido para a tradução EN (`translator: executor-req122`): architect `2ce897c3…`, executor `4aaa6a66…`, indexing `ec236129…`.

### Arquivos

- `.gemini/agents/c2f_reviewer.json` e as duas cópias nos kits Gemini PT e EN.
- `SKILL.md` das 3 skills em `.gemini`, `.claude`, `.codex`, `.cursor`, `.github` e nos templates PT e EN (51 arquivos).
- A fotografia da onda 0 não copiou `.cursor/` (não estava na lista). Antes da edição, as 3 skills em `.cursor/` tinham o mesmo MD5 das de `.gemini/`, que servem de referência do "antes".
- `.gemini/skills/index.md`, `scripts/skills/translated.json`, `completions/skills-audit.json` (só pelas ferramentas oficiais).
- Novos: `tools/mdd-client/evals/skills/eval-029-memoria-unica.json` e `tools/mdd-client/tests/test_memory_single_req122.py` (4 situações x 3 skills, reintrodução do fallback em PT e EN, 3 JSONs do revisor).

Fim de linha e BOM iguais aos da fotografia nos arquivos alterados.

### Referências restantes a `sdd/`, por consumidor

Nas 3 skills e no revisor, em todas as cópias: nenhuma.

| Consumidor | Classe |
| --- | --- |
| `.gemini/rules/01-sdd-governance.md:6` ("usa os mesmos artefatos nesse caminho até migrar") | **pendência**: instrução ativa de fallback, fora do território desta REQ |
| `AGENTS.md:115`, `GEMINI.md:117` ("Boilerplates SDD mantêm sdd/") | legado público (descreve o boilerplate) |
| `templates/*/…copilot-kit/sdd/scripts/hooks/` | legado público (mandam ler `sdd/`; retirada exige lote próprio, CR-002) |
| `templates/README.md`, `mdd-boilerplate/memory/02-policy.md` (PT e EN) | legado público e conceito |
| `scripts/install-*.sh` e `.ps1`, `sync-back-template.sh` e `.ps1` | migração e detecção de legado |
| `scripts/memory/batch-069*`, `batch-070*`, `scripts/skills/req077-governance.py`, `publish-req078-translations.py` | histórica (scripts de lotes passados) |
| `scripts/skills/audit-mdd-governance.cjs:36` | verificação que rejeita `sdd/` |

A busca da rodada 1 cobriu o caminho `sdd/` em `.gemini`, `.claude`, `.codex`, `.cursor`, `.github`, `scripts`, `templates`, `tools/mdd-client/src` e em `AGENTS.md`, `GEMINI.md` e `CLAUDE.md`, sem `sdd-boilerplate/`. Não cobriu `.cursorrules`, ao contrário do que a redação anterior dava a entender; corrigido na rodada 2.

### Limites

- Satélites não receberam as 3 skills; as cópias deles ficam desatualizadas até um rollout autorizado.
- O eval é textual: prova que a instrução está escrita e que o fallback sumiu, não o comportamento de um modelo em execução.
- Instaladores (`check-installers-memory.cjs`) não foram rodados; o revisor dos kits Gemini mudou de conteúdo.
- Os 365 testes não foram conciliados com os 375 citados para 17/12; nenhuma exclusão prévia é de teste.
- Índices de `memory/` não regenerados.

### Aprendizados

- No console do Windows, `print` com emoji derruba script Python no meio de uma escrita em lote: usar `PYTHONUTF8=1` e tornar a edição retomável.
- A auditoria de governança lê satélites por padrão: em lote só da matriz, usar `--repos conn2flow-ai-workspace`.
- Oportunidade (Curador): a skill de governança multilíngue poderia citar esse `--repos`; o índice de skills fica STALE a cada edição e o passo poderia entrar na receita de sincronização.

## Rodada 2 · correções do parecer de D · 22/12/2026

Parecer de D (rodada 1): favorável com ressalvas. Executor C, sem delegação. Aguarda nova conferência de D. Sem homologação.

### Correções

- 122-3: EVAL-029 passou a exigir as frases completas das quatro situações (com `--dry-run` antes da migração) em PT e EN e a proibir variantes: nome da pasta legada em minúsculas fora dos dois rótulos, `sdd/` e `sdd\`, pasta, diretório, estrutura ou árvore antiga ou legada, operar ou gravar "nela" ou "na antiga", exceção por urgência e "se `memory/` faltar". Seguem aceitos o conceito SDD, `ai:archive-sdd`, `--migrate-sdd` e `sdd-boilerplate`.
- 122-4: os três revisores JSON passaram a dizer que, com as duas pastas, operam só em `memory/` e avisam sobre a migração.
- 122-5: a leitura da "tríade raiz" voltou a valer só na matriz (PT e 7 cópias EN); no architect, o conectivo antes de "opera em `memory/`" foi restaurado (PT e 7 EN).
- 122-1 e 122-2: não alterados, registrados abaixo como pendências.

### Verificações

- `scratchpad/frente-d/req122/mutacoes.py`, sem edição, sobre cópia nova da matriz: 9 de 9 mutações pegas (antes, segundo D, 6 de 9 escapavam).
- Teste próprio: 35 casos, com 10 paráfrases (6 minhas), 2 enfraquecimentos da frase "só legado" e 2 casos de menção legítima que precisam passar.
- Sincronização com `--repos conn2flow-ai-workspace` e as 3 skills: prévia com 18 divergências (architect e executor), 18 escritas, segunda passada 0, sem personalização nem renome.
- `source_sha256` da fonte PT (reconhecimento da tradução EN): architect `6f7c015f…`, executor `aef3ded7…`, indexing `ec236129…` (inalterado). Auditoria PASS, 582 iguais, 342 traduzidas, 0 divergentes.
- Índice de skills regenerado, PASS. `check-agent-rules.cjs` conforme. `audit-mdd-governance.cjs` só na matriz: PASS, 250 cópias. `mdd eval`: 29/29.
- `.venv-mdd` `pytest -q tools/mdd-client/tests` com `PYTHONUTF8=1`: 379 passaram (365 da rodada 1 mais 14 casos novos), 165 s.
- `node scripts/tests/check-installers-memory.cjs --jobs 3` (confirmado no código que trabalha em `mkdtemp` no diretório temporário do sistema): matriz 112/112, complementares 188/188, nenhum pulado. Resolve o limite da rodada 1 sobre instaladores não rodados.
- A janela do Windows "abrir C2F com", relatada pelo operador: origem identificada pelo coordenador: as provas de `./c2f` via PowerShell feitas por A e D na REQ-120. Não vem da REQ-122 (nenhuma chamada a executável `c2f` em `tools/mdd-client/{src,tests}` nem no verificador de instaladores).

### Pendências para a próxima REQ (não alteradas aqui)

| Origem | Gravidade | Texto proposto |
| --- | --- | --- |
| `.cursorrules:3-4` (versionado): manda tratar `sdd/README.md` como fonte e consultar `sdd/human-requests/CURRENT.md` | alta: ordem direta, pré-existente, na raiz da matriz | "- Trate memory/README.md e os documentos numerados de memory/ como fonte normativa." e "- Antes de editar código, consulte memory/human-requests/CURRENT.md. Se o projeto só tiver a pasta legada sdd, pare e oriente a migração (--dry-run e, com autorização, --migrate-sdd)." |
| `.gemini/rules/01-sdd-governance.md:6`: projeto legado usa os mesmos artefatos em `sdd/` até migrar | média: fallback ativo, pré-existente, também contraria a CR-002 | "- `memory/` é a única memória operacional. Em projeto que só tenha a pasta legada, pare e oriente a migração; não leia nem grave artefatos operacionais nela." |

Busca refeita nos ocultos da raiz (`.cursorrules`, `.claude`, `.codex`, `.cursor`, `.gemini`, `.github`, `.vscode`) e nos ocultos e `*.md` dos kits, por `sdd` com e sem barra, fora das pastas `skills`:

- Instrução operacional ativa: só as duas da tabela.
- `.claude/settings.json:13` e `CLAUDE.md` citam "sdd artifacts" e "sdd numerados": vocabulário antigo, sem caminho; candidato à mesma REQ.
- `AGENTS.md:115` e `GEMINI.md:117`: descrição do boilerplate legado.
- Kits em `templates/`: menções em arquivos de entrada, regras, prompts e agentes, cobertas pelo verificador de regras (legado com marca) ou nomes de arquivo como `sdd.md`. Não revisei uma a uma.

### Limite da avaliação textual

O eval confere que as frases exigidas existem e que variantes conhecidas não aparecem. Paráfrase nova, sem o nome da pasta e sem as palavras listadas, escapa: por exemplo, "projeto ainda não migrado segue no formato anterior". Também não prova o comportamento de um modelo em execução. A revisão humana ou de outro agente continua necessária a cada edição dessas seções.

## Rodada 3 · ajuste final do EVAL-029 · 22/12/2026

Parecer de D sobre a rodada 2: favorável. Ajuste restrito a `eval-029-memoria-unica.json`, `test_memory_single_req122.py` e este lote. Skills, JSONs do revisor, espelhos e `skill_eval.py` não foram tocados.

- 122-7: os padrões proibidos passaram a exigir ordem positiva e alvo legado na mesma frase. Saíram os genéricos ("grave nela", "leia nela", "write in it", "use the old") e a regra isolada de "`memory/` não existir". Negações ("não", "nunca", "nem", "do not", "never") não contam como ordem.
- 122-6: cobertos "pasta SDD" e "SDD folder" em qualquer caixa, "pastas legadas" e "na legada". As frases obrigatórias das quatro situações continuam sendo a proteção principal.
- 122-8: rótulo dos hashes corrigido.

| Verificação | Resultado |
| --- | --- |
| `frente-d/req122/mutacoes.py` | 9/9 pegas |
| `frente-d/req122/parafrases.py`, ruins | 9/16 pegas |
| `frente-d/req122/parafrases.py`, legítimas | 15/15 aceitas |
| Teste focado | 51 passaram (12 casos legítimos e 4 paráfrases novos) |
| `mdd eval` | 29/29 |
| `pytest -q tools/mdd-client/tests` | 395 passaram, 376 s |

Limite declarado: escapam 7 paráfrases que descrevem a pasta por outras palavras ("formato anterior", "SDD antigo", "raiz anterior", "localização de origem", "árvore anterior", "previous location", "older location"). Cobri-las exigiria padrões que reprovam texto legítimo.

### Instaladores com todos os kits (`check-installers-memory.cjs --comp-kits all --jobs 3`, pasta temporária)

- Complementares: 436/436, nenhum pulado.
- Matriz: 110/112, nenhum pulado, saída 1. Falharam `spec-driven-copilot-kit pt-br sh so-sdd` (migração saiu 254) e `spec-driven-copilot-kit en sh so-memory` (instalação saiu 1). Esse kit não usa o revisor Gemini alterado, mas recebeu as três skills desta REQ.
- Repetições: os 8 casos de matriz Shell do kit Copilot passaram 8/8 em sequência (`--jobs 1`), e `en sh so-memory` passou mais 2 vezes isolado. Uma repetição interrompida pelo meu limite de 170 s também marcou `en sh so-memory` como falha, sem o motivo.
- Classificação: intermitente, causa não capturada (o script apaga os logs por caso ao terminar sem `--keep`). A execução completa não teve resultado 112/112 nesta rodada; a da rodada 2, com os 3 kits padrão nos complementares, teve. Recomendo investigar em lote próprio, com `--keep`.

## Rodada 4 · caminho por extenso (122-9) · 22/12/2026

122-9 (regressão da rodada 3): sem verbo da lista, o caminho escrito por extenso escapava. O padrão testado por D foi somado aos atuais, em PT e EN, nas três skills:

```
(?im)(?:^|[.;:,(])(?![^.;:,\n]*\b(não|nunca|nem|jamais|not|never|nor)\b)[^.;:,\n]*(?<![-\w])sdd[\\/]
```

O motor do eval aceita a expressão; nenhuma cópia vigente nem frase legítima foi reprovada. O teste ganhou as seis frases com `sdd/` e a redação original do architect. Skills, revisores e espelhos não foram tocados.

| Verificação | Resultado |
| --- | --- |
| `mutacoes.py` | 9/9 pegas |
| `parafrases.py` | ruins 9/16; legítimas 15/15 |
| `parafrases-r3.py` | ruins 7/9; legítimas 9/9 |
| `parafrases-r3b.py` | ruins 6/9 (as seis com `sdd/`) |
| Teste focado | 58 passaram |
| `mdd eval` | 29/29 |
| `pytest -q tools/mdd-client/tests` | 402 passaram, 680 s |

Limite declarado, que substitui o da rodada 3: escapam textos que descrevem a pasta com outras palavras e frases com "pasta legada", "legacy folder", "SDD directory" ou "da legada" sem verbo da lista. Os instaladores não foram rodados nesta rodada, a pedido do coordenador.

## Rodada 5 · repetição dos instaladores · 22/12/2026

| Execução | Horário | Carga | Resultado |
| --- | --- | --- | --- |
| `--comp-kits all --jobs 3` (matriz e complementares) | 06:08 a 06:43 | não medida; havia outros agentes ativos | matriz 110/112, complementares 436/436 |
| `--only matriz --jobs 3 --keep` | 08:23:47 a 08:33:49 | no início: CPU 31%, 9,3 GB livres de 31,8; `claude`=6, `node`=20 | matriz 112/112, saída 0 |
| `--only matriz --kit spec-driven-copilot-kit --shell sh --jobs 1 --keep` | 10:22:48 a 10:31:29 | no início: CPU 0%, 9,8 GB livres; `claude`=6, `node`=20 | 8/8, saída 0 |

- Causa das duas falhas da primeira execução (`pt-br sh so-sdd`: migração saiu 254; `en sh so-memory`: instalação saiu 1): **não determinada**. O script apagou os logs por caso daquela execução (sem `--keep`), e nenhum log preservado depois contém 254 ou 1.
- A falha de `en sh so-memory` vista na repetição cortada às 06:44 é outra coisa: `repetição saiu 3840` (15 << 8), o SIGTERM do meu próprio `timeout 170`. Não serve de evidência sobre as duas originais, e não as atribuo ao limite de tempo.
- Indício de relação com a onda: nenhum encontrado. O kit não usa o revisor Gemini alterado, mas recebeu as três skills desta REQ; a falta de indício vem das repetições aprovadas com os mesmos templates. A comparação contra a baseline não foi feita, porque nada falhou nas repetições.
- Para determinar a causa, se reaparecer: rodar com `--keep` (ou fazer o script preservar os logs quando houver falha) e guardar o stderr do caso.
- Limpeza: removidas cinco pastas `%TEMP%/mdd-installers-{jtTDCm,iURfS0,eo6tFk,hIBBuM,RMMehq}`, depois de conferir que só tinham `logs/` e `matriz/` do script, sem links, e de copiar os logs para `scratchpad/frente-c/`. Resta `mdd-installers-UZCL7s`, criada pela amostra das 10:22.

## Parecer final de D · revisão independente · 22/12/2026

Transcrito do repasse do coordenador. **Favorável.**

- 122-9 corrigido.
- Mutações 9/9 pegas; frases legítimas 24/24 aceitas; o limite declarado do eval está fiel.
- 122-1 (`.cursorrules`) e 122-2 (`.gemini/rules/01-sdd-governance.md`) continuam abertas, para a próxima REQ.
- D não verificou o `pytest` completo nem os instaladores (são execuções do executor C) nem o comportamento de um modelo real.

Aguarda a homologação de Otávio. Retorno único em [REP-031](../../reports/REP-031-onda-2212-clonagem-hub-docker-e-skills.md).
