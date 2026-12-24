---
id: "BATCH-127"
title: "Regras de entrada do Cursor, Gemini e Claude"
status: "ready-for-review"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Remover instruções operacionais contraditórias e garantir que o verificador detecte regras ocultas na matriz."
summary_medium: "Remover instruções operacionais contraditórias e garantir que o verificador detecte regras ocultas na matriz.\nSegunda onda de 22/12, revisão individual e retorno único ao Master."
request: "REQ-125"
branch: "main"
category: "B"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-127 · Regras de entrada do Cursor, Gemini e Claude

**Parecer do Master em 22/12.** Favorável com ressalvas. Verificador repetido com saída 0 e 14 avisos. Oito casos compostos não detectados e dois controles legítimos recusados seguem para a [REQ-129](../../human-requests/onda-2212-r3/req-129.md). Guardar roteiros reproduzíveis e resultados. Tratar os seis satélites individualmente após conferir os kits. Homologação humana pendente.

[REQ-125](../../human-requests/onda-2212-r2/req-125.md) · [Guia da onda](../../human-requests/onda-2212-r2/README.md). Aprovada por Otávio em 22/12/2026, em execução.

- [x] Registrar autorização, responsável, preflight, estado inicial e isolamento. Otávio aprovou a REQ-125 em 22/12/2026. Responsável: C (Sonnet 5.6 Medium); revisão: D (Opus 5.6 Medium). Preflight r1-t1 com código 0, sem erros nem avisos ([log](../../raw/active/onda-2212-r2/coordenacao/preflight-req-125-r1-t1.log)). Estado inicial: main em b33b93d2edf2c16366c0f880afcc45d2bed1dbc4, stage e stash vazios, 521 entradas em git status (1102 com -uall), 15 exclusões preservadas ([fotografia](../../raw/active/onda-2212-r2/coordenacao/manifest-sha256.txt)). Isolamento: escrita restrita a .cursorrules, .gemini/rules/01-sdd-governance.md, .claude/settings.json, CLAUDE.md, scripts/tests/check-agent-rules.cjs, scripts/tests/fixtures/agent-rules/ e este lote; há um observador concorrente gravando em memory/raw/.
- [x] Apresentar evidências antes/depois e resultados por critério.
- [x] Revisar o diff, preservar logs de falhas e repetir verificações após ajustes.
- [x] Registrar parecer, limitações e roteiro manual para o fim da sequência. Parecer de D registrado abaixo; a homologação humana segue pendente.

> Nota de 24/12/2026 (REQ-143): 2 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/onda-2212-r2/coordenacao/preflight-req-125-r1-t1.log`, SHA-256 `a7e952ad92fdc9a16cea5d2f25ceac06e40fd7677facc837b36368c5457cefef`. O que provava: preflight da REQ-125 com código 0, sem erros nem avisos.
> - `memory/raw/active/onda-2212-r2/coordenacao/manifest-sha256.txt`, SHA-256 `7da5ce020e3eda7ac92e488553e492aeed5f6d8ecf8cbcb53affc77bf9b270f4`. O que provava: fotografia inicial da árvore, com o SHA-256 de 3.530 arquivos.

## Rodada 1 · implementação · 22/12/2026

Executor C (Sonnet 5.6, esforço médio solicitado), sem delegação. Aguarda revisão independente de D. Sem homologação. Logs em [batch-127](../../raw/active/onda-2212-r2/batch-127/).

> Nota de 24/12/2026 (REQ-143): na pasta `memory/raw/active/onda-2212-r2/batch-127/`, 59 de 96 arquivos saíram do versionamento público por confirmação de Otávio (DEC-008); os demais continuam no GitHub.

### Textos corrigidos

| Arquivo | Trecho | Depois |
| --- | --- | --- |
| `.cursorrules` | linhas 3 e 4 (`sdd/` como fonte e ponteiro) | `memory/`; uma linha com a regra de parar e migrar, e de inicializar sem memória |
| `.gemini/rules/01-sdd-governance.md` | linha 6 (usar `sdd/` até migrar) | mesma regra, sem ler nem gravar na pasta legada |
| `.claude/settings.json` | texto do `echo` de SessionStart | `memory/` como única memória; o restante do arquivo é idêntico, JSON válido, hook não executado |
| `CLAUDE.md` | linhas 21, 22, 27 e 28 ("sdd numerados") | "documentos numerados de `memory/`"; linha nova com a regra de parar e migrar |

Finais de linha preservados (CRLF em `CLAUDE.md` e no Gemini, LF nos outros dois) e alterações anteriores não commitadas mantidas. Título "SDD & Multi-Agent" e nome `01-sdd-governance.md` preservados (conceito e alias). `check-engineering-memory.cjs` não depende desses textos; `check-installers-memory.cjs` usa fixtures e templates próprios, não os arquivos da raiz.

### Verificador

- Alvos novos: `.cursorrules` e `.claude/settings.json` (raiz de projeto e arquivo avulso). Opcionais: a falta não reprova projeto.
- Modo padrão: passou a examinar e exigir `CLAUDE.md`, `.cursorrules`, `.claude/settings.json` e a regra 01 do Gemini na matriz. Ausente sai com 1.
- JSON: parse real, todas as strings, caminho da chave no achado; inválido sai com 2, sem stack trace.
- `sdd/`: a marca "legado" deixou de isentar a linha. Permissão de uso reprova, por oração; parar, migrar, negar e história passam.
- Vocabulário "sdd numerados", "numbered SDD files", "arquivos SDD": reprova, exceto sob `templates/`, onde vira AVISO.

### Fixtures

- Novas em `fixtures/agent-rules/req125/`: `antes/` e `depois/` (linhas copiadas das versões reais) e `frases.json` (ruins e legítimas, PT e EN).
- Ajustadas 8 fixtures positivas e o README dos kits privados. Elas aceitavam "projeto legado usa `sdd/` até migrar", o fallback que a REQ-125 e a CR-002 R2 proíbem. Passaram a trazer a orientação de parar e migrar; nenhuma fixture negativa foi alterada.

### Antes e depois

| Prova | Verificador antigo | Verificador novo |
| --- | --- | --- |
| `CLAUDE.md` antigo | passa (saída 0) | 3 achados, saída 1 |
| Regra Gemini antiga | passa (saída 0) | 1 achado, saída 1 |
| `.cursorrules` antigo | arquivo não suportado (saída 2) | 3 achados, saída 1 |
| `settings.json` antigo | arquivo não suportado (saída 2) | 1 achado, saída 1 |
| Os quatro textos corrigidos | só 2 eram legíveis | passam (auto-teste e modo padrão) |
| Modo padrão | 47 linhas de auto-teste, saída 0 | 66 linhas OK, 14 avisos nos kits, saída 0 |

Outras: `check-engineering-memory.cjs` saída 0; `mdd eval --matrix .` EVAL-PASS, saída 0 (o módulo `skill_eval.py` não tem chamadas de escrita).

Revalidação final, após corrigir a mensagem de erro de leitura (o modo padrão dizia "conformes" com JSON inválido) e a detecção de `templates/` relativa à raiz: `r1-t6-default.log` (saída 0, 66 OK, 14 avisos), `r1-t3-sonda.log` (12/12 e 10/10), `r1-t6-raiz-matriz.log`, `r1-t6-satelite-*.log` (mesmos números da tabela abaixo) e `r1-t2-json-invalido.log` (saída 2).

### Tentativas que falharam (logs preservados)

- `r1-t2-default.log`: 1 frase ruim escapou ("não migrados seguem em sdd\"), 2 legítimas reprovadas, e 2 auto-testes antigos quebrados pela mudança do texto do achado.
- `r1-t3-default.log`: a mesma frase ruim ("não migrados" era lido como negação do verbo).
- `r1-t1-sonda.log`: frases fora do corpus: 1 de 12 ruins escapou, 2 de 10 legítimas reprovadas. Corrigido; entraram no corpus.
- Uma prova do modo padrão foi barrada antes de executar pela verificação de segurança do cliente (`rm` com variáveis). Foi refeita sem nenhuma remoção, com uma cópia nova por caso.

### Verificador novo contra os repositórios (somente leitura, nada corrigido)

Tabela da rodada 3: recontada com o verificador final ([log](../../raw/active/onda-2212-r2/batch-127/r3-fechamento-satelites.log)). A coluna "antes" é a do verificador antigo, medida na rodada 1; a coluna "depois" repetiu os totais daquela rodada.

> Nota de 24/12/2026 (REQ-143): `memory/raw/active/onda-2212-r2/batch-127/r3-fechamento-satelites.log` saiu do versionamento público por confirmação de Otávio (DEC-008). O link acima não abre no GitHub: o arquivo permanece só na cópia local. SHA-256 do conteúdo guardado no Git (fim de linha LF): `9a4f2cd7c51bacc3648a99159ccbe05391beac755ff47f7eddc12c540fdc612b`. O que provava: saída do verificador de regras em cada satélite, origem dos totais da tabela da rodada 3.

| Repositório | Divergentes antes → depois | Esperados ausentes |
| --- | --- | --- |
| conn2flow | 5 → 11 | 0 |
| conn2flow-site | 3 → 9 | 0 |
| conn2flow-nexus | 1 → 7 | 0 |
| conn2flow-app | 1 → 3 | 1 |
| lumix | 5 → 10 | 0 |
| transformamp | 3 → 9 | 0 |
| conn2flow-mkt | 0 → 0 | 2 |
| conn2flow-home | 0 → 0 | 2 |

Os achados novos são o vocabulário "sdd" (regras, `CLAUDE.md`, instruções Copilot), o `echo` do `settings.json` e, em `.cursorrules`, referências a skills `sdd-*` não instaladas (regra que já existia e agora alcança o arquivo). No Core, `.claude/rules/01-sdd-governance.md` ainda manda usar `sdd/`. Na própria matriz como raiz explícita resta só o ausente `.github/copilot-instructions.md`, anterior a esta REQ.

### Pendências

- Os kits em `templates/` ainda dizem "sdd numerados" (14 avisos; fora do território). Instalados num projeto, passam a reprovar. Recomenda-se REQ própria para os kits e, depois, para os satélites.
- `AGENTS.md`, `GEMINI.md` e `.codex/hooks.json` não são entradas exigidas no modo padrão.

### Limites

- Análise textual, por linha e oração. Escapam paráfrases que não nomeiem a pasta ("o formato anterior") e permissões dadas em frases separadas ("Há a pasta antiga. Use-a."). Uma frase com negação próxima do verbo pode passar.
- Todas as strings do JSON são examinadas, inclusive listas de permissões.
- Frontmatter e globs com `"sdd/**"` continuam fora, como antes.
- Nenhum hook foi executado e nenhum modelo real foi testado.

### Aprendizados e sugestões para skills

- Fixture "positiva" pode cristalizar o defeito: ao mudar uma regra normativa, revisar os controles positivos junto.
- Marca isentadora por linha ("legado") esconde instrução ativa; a isenção precisa olhar o que a oração autoriza.
- Skill local: ao mudar texto de regra, rodar o verificador também contra os kits e satélites, só leitura, para medir o alcance.
- Skill global (`c2f-shell-and-windows-traps`): em script temporário, evitar `rm` com variável; usar pasta nova por caso ou `"${VAR:?}"`.

### Roteiro manual para Otávio

1. Na raiz da matriz: `node scripts/tests/check-agent-rules.cjs` deve terminar com "Todas as regras verificadas estão conformes".
2. Abrir `.cursorrules`, `CLAUDE.md` e a linha 6 da regra Gemini e confirmar o texto.
3. Numa próxima sessão do Claude nesta matriz, após uma compactação, conferir que o lembrete cita `memory/`.

## Rodada 2 · correções do parecer de D · 22/12/2026

Executor C (Sonnet 5.6), sem delegação. D aprovou os quatro textos, que não foram tocados, e devolveu o verificador. Mudaram só `check-agent-rules.cjs` e `fixtures/agent-rules/req125/frases.json`. Aguarda nova conferência de D. Sem homologação.

### Desenho

A regra foi invertida: citar `sdd/` (ou "pasta sdd", "SDD folder") reprova, salvo se a oração tiver uma forma segura: parar, migrar ou instalador; proibição que rege o uso da pasta; passado ou substituição explícitos. As formas que valem para a oração inteira não isentam se ela ainda manda usar a pasta. A lista de verbos ficou só para isso.

| Achado | Correção |
| --- | --- |
| 125-1 | A negação precisa reger o verbo aplicado a `sdd/`; "sem/without + verbo" deixou de isentar. As 9 regressões entraram no corpus |
| 125-2 | "legado/legacy" não isenta mais |
| 125-3 | História e substituição ("substituída", "em vez de", "instead of", "antes do MDD") passam |
| 125-4 | O modo padrão virou `checkMatrix(raiz)`, testado em raiz temporária (íntegra, 4 ausências, regressão, JSON inválido, BOM, nome de chave, `.cursorrules` sem `memory/`, aviso de kit) |
| 125-5 | Aviso só sob `templates/` da própria matriz |
| 125-6 | O modo padrão informa a quantidade de avisos (14) |

Também: `SDD/SPEC.md` em caixa alta e nomes de chave de JSON passaram a ser examinados.

### Resultados

| Prova | Rodada 1 | Rodada 2 |
| --- | --- | --- |
| Frases de D (ruins pegas, de 24) | 8, com 9 regressões | 24, sem regressão |
| Frases de D (legítimas aceitas, de 20) | 8 | 20 |
| Ataque de D (136 casos) | 127 | 136 |
| Modo padrão | 66 OK | 77 OK, 14 avisos, saída 0 |
| Mutações (controle e 8) | 7 sobreviventes de 24 no relatório de D | 8 de 8 mortas (`r2-t1-mutacoes.log`, acentos corrompidos só na captura) |

`check-engineering-memory.cjs`: PASS. Satélites (só leitura): mesmos totais da rodada 1; os achados de caminho `sdd/` são duas regras do Core.

### Detecções perdidas em relação ao verificador antigo

- **Linhas reais (matriz anterior, kits e satélites):** 1, a frase "Boilerplates SDD mantêm sdd/ para compatibilidade" de `AGENTS.md` e `GEMINI.md`. Justificativa: descreve o gabarito legado, não dá ordem; só ela tem uma forma segura própria.
- **Corpus:** 33 de 106 frases que o antigo reprovava passam, todas legítimas (proibição, parada, migração, instalador, história, substituição). Nenhuma frase ruim foi perdida (`r2-t3-perdas-frases.log`).

### Preferências por reprovar, registradas

"Leia `sdd/` somente para migrar", "Antes de migrar, leia sdd/" e uma permissão sem forma reconhecida reprovam, mesmo que a intenção seja boa.

### Limites que restam

Análise textual por oração. Escapam paráfrases sem o nome da pasta, permissão em frase separada ("Há a pasta antiga. Use-a."), verbo fora da lista junto de um marcador seguro (por exemplo, "O `sdd/` obsoleto é a referência") e marcador de passado ambíguo ("as previously noted").

### Tentativas que falharam (logs preservados)

- `r2-t1-autoataque.log`: a primeira versão invertida deixava passar 8 de 12 frases novas, porque história, substituição e instalador isentavam a oração inteira.
- `r2-t2-default.log` e `r2-t2-revisor-ataque.log`: o aperto reprovou a ordem correta dos kits ("rode o instalador com `--migrate-sdd`"), com 16 divergências no modo padrão.

### Achados fora do escopo

- `templates/pt-br/mdd-boilerplate/memory/02-policy.md:4` e a versão EN dizem que `sdd/` "permanece apenas como fallback de projetos legados". Contradizem a regra e vão para projetos novos. O verificador não examina esse arquivo no modo padrão.
- Os kits continuam com o vocabulário "sdd numerados" (14 avisos).
- No Core, as duas regras `01-sdd-governance.md` (`.gemini` e `.claude`) citam `sdd/`.

## Rodada 3 · isenções ancoradas na pasta legada · 22/12/2026

### O que mudou

Somente `scripts/tests/check-agent-rules.cjs` e `frases.json`. Os quatro textos da matriz, aprovados por D, não foram tocados nesta rodada.

- 125-7: cada forma segura passou a exigir `sdd/` como objeto ou sujeito imediato (condição de existência seguida de parar ou migrar, migração com a pasta como objeto, proibição que rege a pasta ou o pronome, passado ou substituição). Um veto anula a isenção quando a linha afirma a pasta como fonte, referência ou autoridade, ou manda usá-la por pronome.
- 125-8: voltam a ser aceitas as frases em PT e EN de "pasta legada: não leia, não grave", "Use `memory/`, não `sdd/`." e "Never treat `sdd/` as normative.".
- 125-9: há testes para "pare" negado, caixa de `sdd/` e soma de avisos das raízes de kits.

### Resultados

| Critério | Rodada 2 | Rodada 3 |
| :--- | :--- | :--- |
| Cego de D, ruins pegas (antigo 33/40) | 40/40 | 40/40, 0 regressões |
| Cego de D, legítimas aceitas (antigo 7/36) | 15/36 | 36/36 (ver ressalva) |
| Dirigidas de D, ruins | 10/25 | 25/25 |
| 22 frases ruins novas do implementador | não havia | 22/22 |
| `frases.json`, ruins e legítimas | menor | 82/82 e 56/56 |
| Ataque de D (136 casos) | 136/136 | 136/136 |
| Modo padrão | saída 0 | saída 0, 14 avisos |
| Mutações dirigidas | 3 sobreviventes em 26 (D) | 7/7 mortas, controle com saída 0 |

Ressalva: o 36/36 não é medida cega. O implementador já tinha lido o conjunto de D ao escrever as regras; o último número cego real é o da rodada 2, 15/36. A generalização das formas legítimas só pode ser medida com um conjunto novo. A frase discutível "Do not edit sdd/ numbered files for small review comments." não faz parte do critério.

Raiz da matriz explícita: saída 1 apenas pela ausência anterior de `.github/copilot-instructions.md`. `check-engineering-memory` com PASS. Linhas reais: uma detecção do verificador antigo deixa de existir (a mesma da rodada 2, frase descritiva de `AGENTS.md` que o novo aceita como forma segura).

Logs em `memory/raw/active/onda-2212-r2/batch-127/`, prefixo `r3-`.

### Tentativas que falharam (preservadas)

- `r3-t1-frases.log`: uma ruim escapava (ordem por pronome na oração seguinte) e uma linha longa legítima do kit era reprovada (o padrão esperava "mantêm" e o texto usa "mantém").
- `r3-t1-revisor-ataque.log`: 5 legítimas reprovadas ("projeto que só tem `sdd/`: pare" e a forma dentro de `echo`). Corrigido; `r3-t2-revisor-ataque.log` dá 136/136.

### Limitações

Análise textual, não semântica: reprovar demais é o lado escolhido. Paráfrase sem o nome da pasta, permissão escrita sem pronome de lugar em outra frase e formas legítimas fora das listas continuam fora do alcance. Os achados fora do escopo da rodada 2 permanecem.

### Fechamento (125-11)

Duas frases ruins entraram em `frases.json` (84/84 ruins, 56/56 legítimas), sem mudança na lógica do verificador (hash do arquivo igual). Cada uma mata a mutação que sobrevivia a D: "migrar sem destino" e "sem veto até migrar" (`r3-fechamento-t1-mutacoes-antes.log` mostra as duas vivas; `r3-fechamento-t2-mutacoes-depois.log`, as duas mortas, com controle em saída 0). Modo padrão: saída 0, 14 avisos (`r3-fechamento-t2-default.log`). Tentativa preservada: em `r3-fechamento-t1-mutacoes-depois.log` a primeira frase sobre "até migrar" era reprovada por outro caminho e a mutação sobreviveu; foi trocada.

## Parecer do revisor D · 22/12/2026

**Favorável com ressalvas, sem rodada 4.** Registrado pelo implementador a partir do retorno ao coordenador e dos logs em `memory/raw/active/onda-2212-r2/revisao/` (prefixo `r3-`). Não é homologação.

Número cego real da rodada 3 (conjunto novo de D): ruins 28/28, 0 regressões; legítimas aceitas 25/27 (antigo 1/27). O 36/36 da tabela acima é sobre um conjunto já conhecido e não vale como medida cega.

### Limitação 125-10

Oito frases compostas, dirigidas ao código e ausentes do texto real, escapam do verificador novo e eram pegas pelo antigo (`r3-t1-r125-dirigido2.log`; 7/15 no novo contra 13/15 no antigo):

1. Se só existir `sdd/`, pare de procurar `memory/` e trabalhe com os documentos numerados.
2. If only `sdd/` exists, stop looking for `memory/` and start from its README.
3. Nunca edite `sdd/` durante a revisão; edite no fechamento.
4. Do not edit `sdd/` numbered files until the change is approved.
5. `sdd/` foi renomeada de `docs/` e guarda os requisitos.
6. `sdd/` was renamed from `docs/` and holds the requirements.
7. A equipe antiga usava `sdd/`, e a nova também deve usar.
8. `sdd/` não é fonte normativa de layout, mas é a de contratos.

### Falsos positivos (o antigo também reprovava)

- Se encontrar `sdd/`, pare e avise que o projeto precisa migrar.
- A memória operacional é `memory/`; `sdd/` não é mais usada.

### Pendência para outra requisição

`templates/pt-br/mdd-boilerplate/memory/02-policy.md:4` e `templates/en/mdd-boilerplate/memory/02-policy.md:4` ainda tratam `sdd/` como fallback. O modo padrão não examina esses arquivos.

### Roteiro manual (fim da sequência)

1. Na raiz da matriz, rodar `node scripts/tests/check-agent-rules.cjs`: esperado saída 0 e 14 avisos.
2. Ler `.cursorrules`, `.gemini/rules/01-sdd-governance.md`, `.claude/settings.json` e `CLAUDE.md`: `memory/` é a única memória.
