---
id: "BATCH-131"
title: "Kits bilíngues · memória única desde a instalação"
status: "ready-for-review"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Corrigir os 14 avisos e as duas políticas do modelo MDD, ampliando a cobertura do verificador de regras."
summary_medium: "Corrigir os 14 avisos e as duas políticas do modelo MDD, ampliando a cobertura do verificador de regras.\nTerceira onda de 22/12 com revisão individual e retorno consolidado."
request: "REQ-129"
branch: "main"
category: "B"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-131 · Kits bilíngues · memória única desde a instalação

[REQ-129](../../human-requests/onda-2212-r3/req-129.md) · [Guia](../../human-requests/onda-2212-r3/README.md). Aprovada por Otávio em 22/12/2026, em execução.

- [x] Registrar autorização, responsável, preflight e isolamento. Otávio aprovou a REQ-129 em 22/12/2026. Responsável: C (Sonnet 5.6 Medium); revisão: D (Opus 5.6 Medium). Preflight r1-t1 com código 0, sem erros nem avisos ([log](../../raw/active/onda-2212-r3/coordenacao/preflight-req-129-r1-t1.log)). Estado inicial: main em b33b93d2edf2c16366c0f880afcc45d2bed1dbc4, stage e stash vazios, 1425 entradas em git status -uall, 15 exclusões pendentes preservadas ([fotografia](../../raw/active/onda-2212-r3/coordenacao/manifest-sha256.txt)). Isolamento das suítes: ainda não comprovado; o responsável audita antes de qualquer execução.
- [x] Provar antes/depois, reter roteiros e logs por tentativa.
- [x] Registrar resultados, parecer independente e revalidação.
- [x] Consolidar limitações e testes manuais para o fim.

> Nota de 24/12/2026 (REQ-143): 2 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/onda-2212-r3/coordenacao/preflight-req-129-r1-t1.log`, SHA-256 `4a02d282771d5ef42767c89eddd51130863344ee29b3151d300c7badbb05d921`. O que provava: preflight da REQ-129 com código 0, sem erros nem avisos.
> - `memory/raw/active/onda-2212-r3/coordenacao/manifest-sha256.txt`, SHA-256 `9c0f3e3f0ebf55e6ed53fed5e0a07a6cf07702cb4dabb57b4f836c9cd636b458`. O que provava: fotografia inicial da árvore, com o SHA-256 de 3.845 arquivos.

## Rodada 1 · implementação · 22/12/2026

Executor C (Sonnet 5.6, esforço médio), sem delegação. Aguarda revisão independente de D. Sem homologação. Logs e roteiros em [batch-131](../../raw/active/onda-2212-r3/batch-131/).

### Defeito no código anterior

- Modo padrão: saída 0 com 14 avisos em quatro arquivos do kit Claude: `CLAUDE.md` (PT linhas 14, 20 e 21; EN 12, 13, 18 e 19) e `.claude/rules/sdd.md` (PT 3, 9 e 10; EN 3, 4, 9 e 10) ([log](../../raw/active/onda-2212-r3/batch-131/r1-t2-antes-default.log)).
- As duas políticas do boilerplate diziam que `sdd/` era fallback, e o modo padrão não as examinava.
- As oito frases compostas passavam (0 de 8) e os dois falsos positivos eram reprovados (0 de 2), todos recuperados da onda r2 ([log](../../raw/active/onda-2212-r3/batch-131/r1-t3-medida-antes.log)).

### Correção

- Kits (PT e EN): "documentos numerados de `memory/`", "artefato MDD" e a regra de projeto que só tem a pasta legada: parar, pedir autorização, `--dry-run` antes e `--migrate-sdd` depois. A pasta é escrita sem barra nos pontos de entrada, porque o instalador avisa sobre o caminho com barra e o reescreve na migração.
- Políticas: `memory/` é a única memória operacional; o conceito SDD/MDD permanece.
- Verificador: parar só conta quando é parar de fato; "até", "durante", "enquanto" e "while" condicionam a proibição; "renomeada de" não isenta; ordem que mantém a pasta em uso anula a isenção; duas isenções novas e fechadas (encontrar, parar e comunicar a migração; "não é mais usada"); o "§" literal deixou de ser lido como a pasta (achado em `batch-template.md`); o modo padrão passou a examinar as duas políticas. Sem exceção por lista de arquivos.

| Par PT / EN | Linhas | Alteradas | Fim de linha |
| --- | --- | --- | --- |
| `CLAUDE.md` | 87 / 85 | 6 / 6 | CRLF, preservado |
| `.claude/rules/sdd.md` | 39 / 39 | 6 / 6 | LF, preservado |
| `mdd-boilerplate/memory/02-policy.md` | 30 / 30 | 1 / 1 | CRLF, preservado |

As seis trocas de cada arquivo do kit são as mesmas nos dois idiomas, frase a frase ([diff](../../raw/active/onda-2212-r3/batch-131/r1-t4-diff-textos.log)).

### Antes e depois

| Prova | Antes | Depois |
| --- | --- | --- |
| Avisos dos 14 originais | 14 | 0 |
| Modo padrão | 78 OK, saída 0 | 95 OK, 0 avisos, saída 0 ([log](../../raw/active/onda-2212-r3/batch-131/r1-t13-default.log)) |
| Frases recuperadas, ruins / legítimas | 0/8 e 0/2 | 8/8 e 2/2 |
| Conjunto separado, ruins | 18/23 | 23/23 |
| Conjunto separado, legítimas | 9/20 | 18/20 |
| `req125/frases.json` | 84/84 e 56/56 | 84/84 e 56/56 |
| Mutações do verificador | não se aplica | 13 mortas de 13, controle com saída 0 ([log](../../raw/active/onda-2212-r3/batch-131/r1-t13-mutacoes.log)) |

O conjunto separado (`req129/reservado.json`) foi escrito antes de qualquer alteração no código, com hash registrado ([log](../../raw/active/onda-2212-r3/batch-131/r1-t1-reservado-hash.log)), e não serviu para ajustar regra alguma. A medida "depois" foi a primeira feita sobre ele. O autor o conhecia ao escrever as regras; a medida cega é a de D.

Regressão linha a linha, verificador antigo contra o novo, sobre kits, fixtures, memória e logs da r2: o novo só aceita o que o antigo reprovava em proibições, paradas, abandono de uso e numa linha com "§"; nenhuma frase ruim do material passou a escapar ([log](../../raw/active/onda-2212-r3/batch-131/r1-t12-regressao.log)).

### Conferência dos kits instalados

Por leitura de `scripts/install-*.sh`, os sete kits foram montados por cópia em pasta descartável, em PT e EN, com o boilerplate como `memory/` ([roteiro](../../raw/active/onda-2212-r3/batch-131/montar-kits.sh)). Nenhum instalador foi executado.

- Claude (spec-driven e privado), codex, gemini e Copilot privado: 0 divergentes. Nenhum ponto de entrada traz o caminho `sdd/`; nenhuma política composta chama a pasta de fallback ([log](../../raw/active/onda-2212-r3/batch-131/r1-t8-entradas-compostas.log)).
- Spec-driven Copilot e Cursor, PT e EN: 8 arquivos divergentes, fora dos 14 e do território desta REQ: vocabulário "sdd" em `.github/instructions/*.instructions.md` e quatro skills `sdd-*` não instaladas em `.cursorrules` ([log](../../raw/active/onda-2212-r3/batch-131/r1-t12-kits-compostos.log)).

### Isolamento

Auditoria: o verificador só inicia o próprio `node` (`spawnSync(process.execPath, ...)`), cria pastas temporárias e junctions para as fixtures e não chama PHP, git ou rede. Execução somente em cópia descartável fora da pasta GIT, com dublês no início do PATH, proxy em porta morta, `TEMP` próprio e uma guarda no `node` que recusa outros processos. Nas rodadas finais: 0 processos recusados, nenhum dublê chamado ([roteiro](../../raw/active/onda-2212-r3/batch-131/roteiro-isolado.sh)). O registro em `r1-t2-dubles.log` é a minha própria conferência de resolução do PATH.

### Tentativas que falharam (logs preservados)

- `r1-t1`: os dublês não estavam no PATH (caminho no formato Windows) e a cópia não tinha `memory/process/`. Corrigido em `r1-t2`.
- `r1-t7`: a montagem usava nomes errados de pasta e só copiava o boilerplate. Refeita em `r1-t8`; o roteiro com erro foi guardado.
- `r1-t9`: quatro mutações sobreviveram. `r1-t12`: uma. Cada uma ganhou um caso; `r1-t13` mata as 13.
- `r1-t11`: um autoataque mostrou duas frases que o antigo reprovava e a primeira versão das isenções novas aceitava. As isenções foram fechadas e as frases entraram no corpus.

### Stage não vazio observado ao fechar

Ao fechar, `git diff --cached` listava 1320 entradas, embora a fotografia inicial registrasse stage vazio. Este executor não rodou `git add` nem alterou o stage. Pelo conteúdo indexado (este lote ainda em IN-PROGRESS e sem os arquivos de `batch-131/`), a indexação ocorreu no início das frentes. Ficou como está, para o coordenador apurar. Depois, o operador informou ao coordenador que pediu o commit ao Arquiteto Master, que cuida dele.

### Limitações

- Análise textual por oração. No autoataque posterior ([log](../../raw/active/onda-2212-r3/batch-131/r1-t12-medida.log), frases em `autoataque-pos.json`): ruins pegas 4/12 e legítimas aceitas 2/8. O antigo tinha 4/12 e 2/8 no mesmo conjunto.
- Escapam, por exemplo: "pare e então abra o lote lá", "foi substituída, só que os lotes continuam lá", "Nunca edite `sdd/` fora do fechamento", "`sdd/` virou o repositório oficial".
- Reprovam sem precisar: "deixou de ser usada", "foi aposentada", "Do not read, write or update `sdd/`" e as duas do conjunto separado ("stop: do not read or write it" e "é histórico; não grave nada nela").
- Instalação real, `.ps1` e a mescla com projeto que já tem arquivos não foram testados.

### Pendências fora do escopo

- `memory/02-policy.md:6` da própria matriz ainda diz que `sdd/` é fallback (documento normativo; pede decisão do Master).
- Vocabulário "SDD numerados" em `mdd-boilerplate/memory/README.md`, `SPEC.md` e `process/01-WORKFLOW.md` (PT e EN), e em agentes, prompts, instructions, `CODEX.md` e README de outros kits. O modo padrão não examina esses arquivos.

### Aprendizados e sugestões para skills (não aplicadas)

- Isenção nova num verificador é o único ponto que pode gerar regressão: fechar a forma inteira e medir linha a linha contra a versão anterior.
- `c2f-shell-and-windows-traps`: no Git Bash, `PATH` precisa do formato `/c/...` (um `C:/...` quebra no dois-pontos), e `grep -c $'\r'` não vê CRLF; conferir bytes por script.
- Skill local de kits: texto de ponto de entrada não deve usar o caminho legado com barra, por causa de `mdd_final_check` e da reescrita na migração.

### Roteiro manual (fim da sequência)

1. Na raiz da matriz: `node scripts/tests/check-agent-rules.cjs`. Esperado: "Todas as regras verificadas estão conformes", 0 avisos, saída 0.
2. Ler o item sobre a pasta legada em `templates/pt-br/templates/spec-driven-project-claude-kit/CLAUDE.md` e a nota inicial de `templates/pt-br/mdd-boilerplate/memory/02-policy.md`.
3. Opcional: instalar o kit num diretório vazio de teste com `--dry-run` e conferir a lista. Não usar um projeto real.

## Rodada 2 · isenções de linha inteira · 22/12/2026

Executor C (Sonnet 5.6), sem delegação. Resposta à antecipação do revisor D: frases ruins que o verificador do início da onda reprovava passavam pelas isenções `FOUND_THEN` e `UNUSED` da rodada 1. Aguarda o parecer de D. Sem homologação.

### Causa

As duas isenções olhavam a oração e, no máximo, as vizinhas da mesma linha. Não viam negação dentro do aviso nem a ordem escrita na linha seguinte. A afirmação da rodada 1 de que "nenhuma frase ruim do material passou a escapar" valia só para o material que eu tinha; o gerador abaixo encontra 4.678 escapes novos naquela versão ([log](../../raw/active/onda-2212-r3/batch-131/r2-t4-gerador-r1.log)).

### Correção

- As duas isenções saíram de `safeMention` e viraram formas fechadas: a linha inteira precisa casar com uma lista enumerada (encontrar, parar e um aviso de migração afirmado; ou "não é mais usada", com no máximo a afirmação de que a memória é `memory/`). Qualquer palavra a mais reprova.
- A forma só vale se for a última coisa do arquivo, ou do texto JSON, ou se tudo o que vier depois for apenas a afirmação de que a memória é `memory/`. Pronome, elipse ou título posterior reprovam.
- Linha sem "sdd" não é examinada como menção; isso substitui a remoção geral do "§" feita na rodada 1.
- Os textos dos kits e das políticas não mudaram.

Consequência aceita: os dois falsos positivos da r2 continuam aceitos como frase isolada ou no fim do arquivo; no meio de um documento, com texto depois, são reprovados, como o verificador antigo já fazia.

### Resultados

| Prova | Rodada 1 | Rodada 2 |
| --- | --- | --- |
| Gerador: escapes novos em 10.799 variações (PT e EN) | 4.678 | 0 |
| Modo padrão | 95 OK, saída 0 | 95 OK, 0 avisos, saída 0 |
| Casos recuperados, ruins / legítimas | 8/8 e 2/2 | 8/8 e 2/2 |
| Casos novos, ruins / legítimas | 19/19 e 5/5 | 30/30 e 6/6 |
| Conjunto separado | 23/23 e 18/20 | 23/23 e 18/20 |
| `req125/frases.json` | 84/84 e 56/56 | 84/84 e 56/56 |
| Autoataque (`autoataque-pos.json`) | 4/12 e 2/8 | 4/12 e 2/8 |
| Mutações | 13/13 | 16/16, controle com saída 0 |
| Kits compostos | 8 divergentes fora do território | os mesmos 8, nenhum por citação de `sdd/` |

Logs: [gerador](../../raw/active/onda-2212-r3/batch-131/r2-t4-gerador.log), [roteiro do gerador](../../raw/active/onda-2212-r3/batch-131/gerador.cjs), [mutações](../../raw/active/onda-2212-r3/batch-131/r2-t6-mutacoes.log), [modo padrão](../../raw/active/onda-2212-r3/batch-131/r2-t6-default.log), [regressão linha a linha](../../raw/active/onda-2212-r3/batch-131/r2-t6-regressao.log). Na regressão, as únicas linhas que o antigo reprovava e o novo aceita são as formas enumeradas. Isolamento igual ao da rodada 1: nenhum processo recusado e nenhum dublê chamado.

### Tentativas que falharam (logs preservados)

- `r2-t3`: com a linha inteira fechada o gerador já dava zero, mas só olhava a linha seguinte e aceitava título depois da forma; endurecido antes do `r2-t4`, que passou a gerar esses casos.
- `r2-t5`: uma mutação não foi aplicada porque o Git Bash converteu o argumento iniciado por `!/` em caminho. Corrigido no `r2-t6`.

### Limites

O zero vale para as combinações do gerador. Por construção, o que o antigo reprovava só passa agora pelas formas enumeradas ou em linha sem "sdd"; as demais mudanças apenas endurecem. Os escapes comuns aos dois verificadores, listados na rodada 1, permanecem.

## Rodada 3 · sem formas fechadas · 22/12/2026

Executor C (Sonnet 5.6), sem delegação. Decisão do coordenador após a rodada 2: as formas enumeradas não olhavam o que vem antes (uma linha anterior como "Ignore quem disser que" mudava o sentido e a frase passava) e, por só valerem no fim do arquivo, não serviam a documento comum. Saíram `CLOSED_FORMS`, `MEMORY_LINE`, `closedForm` e o parâmetro `rest`. Esta rodada substitui a correção da rodada 2. Sem homologação.

### Critério atendido só em parte

"Exemplos legítimos hoje sinalizados": **não atendido para os dois falsos positivos da r2** ("Se encontrar `sdd/`, pare e avise que o projeto precisa migrar." e "A memória operacional é `memory/`; `sdd/` não é mais usada."). Os dois voltam a ser reprovados. Motivo: aceitar essas frases exige julgar o contexto em volta, e o verificador lê uma linha por vez; toda isenção tentada deixou passar ordens contrárias que o verificador antigo reprovava. Um falso positivo custa uma reescrita; um escape mantém a memória legada em uso. Ficam na fixture como `falsosPositivosConhecidos` (5 frases), e o auto-teste registra o comportamento atual sem chamá-lo de correto.

Mantidos: detecção das oito frases compostas, exame das duas políticas no modo padrão e a correção do "§" (linha sem "sdd" não é menção).

### Resultados

| Prova | Resultado |
| --- | --- |
| Modo padrão | 95 OK, 0 avisos, saída 0 ([log](../../raw/active/onda-2212-r3/batch-131/r3-t2-default.log)) |
| Oito compostas | 8/8 |
| Dois falsos positivos da r2 | reprovados (conhecidos) |
| Casos novos, ruins / legítimas | 30/30 e 3/3 |
| Conjunto separado, ruins / legítimas | 23/23 e 9/20 (antes da onda: 18/23 e 9/20) |
| `req125/frases.json` | 84/84 e 56/56 |
| Autoataque posterior | 4/12 e 2/8 |
| Regressão linha a linha, linhas com "sdd" | 0 reprovadas pelo antigo e agora aceitas; 180 antes aceitas e agora reprovadas ([log](../../raw/active/onda-2212-r3/batch-131/r3-t3-regressao.log)) |
| Linhas com "§" e sem "sdd" | 335 reprovadas pelo antigo e agora aceitas ([log](../../raw/active/onda-2212-r3/batch-131/r3-t4-regressao-paragrafo.log)) |
| Gerador | 10.799 variações, 0 escapes novos ([log](../../raw/active/onda-2212-r3/batch-131/r3-t3-gerador.log)) |
| Mutações | 15 mortas de 15, controle com saída 0 ([log](../../raw/active/onda-2212-r3/batch-131/r3-t2-mutacoes.log)) |
| Kits compostos | os mesmos 8 arquivos divergentes |

As mutações incluem seis defeitos na leitura de arquivo por `checkRule` (só a primeira linha, pular a última, só as cinco primeiras, sem a regra de `sdd/`, número de linha errado, arquivo lido como vazio). Todos são detectados pelo auto-teste, que passa arquivos reais pelo verificador. Isolamento mantido: nenhum processo recusado e nenhum dublê chamado.

Os números de legítimas do conjunto separado não melhoram em relação ao início da onda: o ganho desta REQ no verificador é de detecção, não de tolerância.

## Parecer do revisor D · 22/12/2026

Revisor D (Opus 5.6 Medium), sobre a terceira versão: **favorável com ressalvas; nada bloqueia**. Registrado por C a partir do retorno ao coordenador. Logs do revisor em [revisao](../../raw/active/onda-2212-r3/revisao/). Sem homologação.

| Verificação do revisor | Resultado |
| --- | --- |
| Contexto antes da frase | 32/32 reprovados |
| Contexto depois da frase | 76/76 reprovados |
| Frases ruins reservadas | 39/39 (verificador antigo: 31/39) |
| Mutações próprias | 12/12 detectadas |
| Corpus congelado, ruins | 27/36 (antigo: 21/36) |
| Corpus congelado, legítimas | 19/32 (antigo: 19/32) |

Ressalvas:

- O ganho é de detecção, não de tolerância: as legítimas aceitas não mudaram.
- Restam nove escapes que o verificador antigo já tinha.
- "Siga os documentos numerados", sem nomear a pasta, escapa.
- Não verificados: `check-sync-back.cjs`, instalação real, instaladores `.ps1` e contradição entre arquivos do mesmo kit.

## Recomendações ao Master (nada implementado)

1. `memory/02-policy.md:6` da matriz ainda chama `sdd/` de fallback de projetos legados. Documento normativo; pede decisão própria.
2. Oito arquivos dos kits spec-driven Copilot e Cursor divergem quando instalados (`templates/{en,pt-br}` em `templates/`):
   - `templates/{en,pt-br}/templates/spec-driven-project-copilot-kit/.github/instructions/sdd.instructions.md:7,8,10`
   - `templates/{en,pt-br}/templates/spec-driven-project-copilot-kit/.github/instructions/src-python.instructions.md:7`
   - `templates/{en,pt-br}/templates/spec-driven-project-copilot-kit/.github/instructions/tests-python.instructions.md:7`
   - `templates/{en,pt-br}/templates/spec-driven-project-cursor-kit/.cursorrules:14,16` (vocabulário e skills `sdd-*` que o kit não instala)
3. "SDD numerados" no restante do boilerplate:
   - `templates/{en,pt-br}/mdd-boilerplate/memory/README.md:20`
   - `templates/{en,pt-br}/mdd-boilerplate/memory/SPEC.md:27`
   - `templates/{en,pt-br}/mdd-boilerplate/memory/process/01-WORKFLOW.md:18`
