---
id: "BATCH-154"
title: "Fonte única para contagens, versões e kits privados PT-BR na matriz (FEAT-044)"
status: "ready-for-review"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "REQ-152 executada: kits privados PT-BR com 50 skills, fonte única em scripts/docs/ e guias na 1.2.6. Revisão favorável e CIs verdes; falta a homologação. Os kits privados EN seguem com 46."
request: "REQ-152"
---

# BATCH-154 · Fonte única na matriz (`FEAT-044`)

[REQ-152](../../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/req-152.md) · [Guia da Onda 11](../../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/README.md).

## Live Todo List

- [x] Confirmar base da Onda 11 após commit de abertura (Fase 0): `7fd8419`.
- [x] Completar as 9 skills faltantes nos kits privados PT-BR (`private-project-claude-kit` e `private-project-copilot-kit`).
- [x] Implementar fonte única/checagem determinística em `scripts/docs/` para contagem de skills, versão da extensão (`1.2.6`) e paridade dos kits.
- [x] Alinhar `README.md`, `README-PT-BR.md`, `CHANGELOG.md`, `docs/pt-br/` e `docs/en/`.
- [x] Implementação validada em Windows e Ubuntu.
- [x] Revisão independente favorável na rodada 2. Os ajustes posteriores foram conferidos só pela coordenação.
- [x] Commit `3139df7`, com CIs verdes: [Node CI 51783099174](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51783099174) e [MDD Python 51783099309](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51783099309).
- [ ] Homologação humana (Otávio).

## Execução, 25/12/2026

### Decisões

- **Kits privados PT-BR**: as 9 skills foram copiadas da fonte, com as subskills do Executor (12 arquivos por kit). O `sync-skills.cjs` não foi alterado: ele só atualiza skill que o kit privado já traz, então a primeira cópia é manual. Os README dos kits não citam contagem nem lista de skills.
- **Fonte única**: `scripts/docs/public-facts.cjs` conta as skills em `.gemini/skills/`, lê a versão em `vscode-extension/package.json` e confere guias, `CHANGELOG.md` e os 14 kits de `templates/`. O `validate-public-docs.cjs` usa o mesmo código.
- **Fim da regra dos 80% na checagem**: todo "N skills" dos guias é tratado como total e toda versão da extensão como a atual. O que não for leva, na mesma linha, um comentário invisível no Markdown renderizado: `<!-- docs-fact: subset 3 -->` ou `<!-- docs-fact: history 1.2.0 -->`. A declaração vale só para aquele número, e a que sobra reprova.
- **Modo de escrita**: `node scripts/docs/public-facts.cjs --write` atualiza versões e totais próximos do real. Número abaixo de 80% pode ser um subconjunto, então fica para revisão e continua reprovando.
- **Histórico**: só a primeira versão do `CHANGELOG.md` é conferida, e nada nele é reescrito. A 1.2.0 ficou no roteiro de evolução, declarada como história.
- **`.vsix`**: em 25/12/2026 o repositório não tinha release no GitHub. Os guias dizem para gerar o pacote a partir do clone e não afirmam publicação no Marketplace.

### Extensão de escopo

`.github/workflows/node-ci.yml` ganhou um passo para `scripts/tests/check-public-facts.test.cjs`, porque os testes de `scripts/` são listados um a um. Os filtros de caminho já cobriam as fontes.

### Divergência com a REQ

Os kits privados **EN** não têm as 50 skills: cada um tem 46. Faltam `c2f-ai-features`, `c2f-multilingual-skills-governance`, `c2f-persona-curator` e `c2f-persona-optimizer`. As "50 pastas ou mais" do FEAT-044 incluíam skills próprias do kit. Como `templates/en/` está fora do escopo, a lacuna ficou registrada em `KNOWN_KIT_GAPS`, com a lista exata: perder outra skill reprova, e completar o kit também, até a lista ser corrigida.

### Evidências

| Verificação (Node 22.24.0) | Windows | Ubuntu (WSL) |
| --- | --- | --- |
| `validate-public-docs.cjs` | Saída 0 | Saída 0 |
| `check-public-facts.test.cjs` | 19 aprovados, 0 falhas | 19 aprovados, 0 falhas |
| Mutações na cópia do repositório | 14 de 14 reprovadas; subconjunto declarado aceito | 14 de 14 reprovadas; subconjunto declarado aceito |
| Instaladores dos dois kits privados, matriz | 32 aprovados (`ps1` e `sh`), 0 falhas | 16 aprovados (`sh`), 0 falhas |

- **Antes**: a conferência nova acusou 19 divergências, entre elas dois "48-skill" em guias EN que o verificador antigo não via. Com "12 skills" no README, o antigo saía com 0; o novo sai com 1.
- **Mutações**: versão errada (README, guia, manifesto e CHANGELOG), total 48, 34, 30 e 12, seção do catálogo, skill retirada de três kits, subskill retirada e skill nova na fonte.
- **Skills**: `sync-skills.cjs --repos conn2flow-ai-workspace`, em modo de checagem, deu PASS, com 0 divergência.
- **Python, no Windows**: 149 aprovados, 0 falhas, em 9 arquivos de `tools/mdd-client/tests` ligados a skills e kits.
- **`check-public-paths.cjs`**: aprovado, inclusive com os arquivos novos preparados numa cópia. Duas das skills copiadas (`c2f-mdd-indexing-and-handoffs` e `c2f-persona-architect`) citam caminho com nome de usuário, sob a exceção atual de `templates/`. A REQ-154 precisa corrigi-las também nestes kits.

### Limites

- O passo novo da Node CI, os casos complementares dos instaladores e a suíte Python inteira só foram provados na CI publicada (fim do lote).
- A conferência reconhece números em algarismos. "Cinquenta skills", "1.2" ou "48 no total" passam.
- Mudar a versão da extensão reprova a Node CI até rodar `--write` e criar a entrada no `CHANGELOG.md`.
- A conferência dos kits olha a presença das skills e subskills. O conteúdo é conferido pelo `sync-skills.cjs`, que não roda na CI.
- O total 50 continua fixo em `sync-skills.cjs`, no `mdd sync` e em testes Python. `AGENTS.md` e `GEMINI.md` da raiz também citam 50 e não são conferidos.

## Revisão independente, rodada 1, 25/12/2026

Favorável com ressalvas, informada pela coordenação: três importantes e notas menores, corrigidas na rodada 2.

## Rodada 2, 25/12/2026

- **`--write`**: só troca a versão em `conn2flow-tools-X`, "Conn2Flow Tools vX" e na frase do manifesto. Outras versões só reprovam, e a mensagem cita `<!-- docs-fact: other 1.90.0 -->` para outro produto. Antes, "VS Code 1.90.0" virava a versão da extensão.
- **História**: `history` agora vale também para a versão atual e para totais de skills, então o próximo bump não falsifica a frase. Os guias não tinham frase histórica da 1.2.6 para marcar.
- **Mais formas reconhecidas**: tabela "Skills canônicas | 48", número em HTML, "48+ skills", espaço não separável, "48 Conn2Flow/agent/shared skills", "Version: 1.2.5" e `"version": "1.2.5"`.
- **Kits**: `SKILL.md` ou subskill vazia reprova. Nos kits PT-BR, o conteúdo precisa ser igual ao da fonte, sem contar CRLF. Isso substitui o limite da rodada 1 sobre conteúdo.
- **CHANGELOG**: as ferramentas desta onda ficaram em "Workspace tools — 2026-12-25", acima da 1.2.6, com a lacuna de 4 skills dos kits EN. Completar esses kits é decisão do Master, pedida no [REP-042](../../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md).

| Verificação (Node 22.24.0) | Windows | Ubuntu (WSL) |
| --- | --- | --- |
| `validate-public-docs.cjs` | Saída 0 | Saída 0 |
| `check-public-facts.test.cjs` | 23 aprovados, 0 falhas | 23 aprovados, 0 falhas |
| Mutações na cópia do repositório | 20 de 20 reprovadas; 2 casos legítimos aceitos | 20 de 20 reprovadas; 2 casos legítimos aceitos |
| Versão 1.2.7 no manifesto e `--write` | 12 versões atualizadas; só o CHANGELOG ficou pendente | Igual |

`sync-skills.cjs` na matriz, em modo de checagem: PASS, 0 divergência. Instaladores e testes Python não foram repetidos, porque nenhum arquivo dos kits mudou nesta rodada.

### Limites da rodada 2

- Passam sem aviso: número por extenso, "1.2", "48 no total", "48 | skills" (número antes, em tabela) e nome desconhecido entre o número e "skills", como "48 core skills".
- Versão logo depois de Python, Node, npm, PHP, Core, Tailwind, Client ou Hub é lida como de outro produto.
- O comentário vale para todas as ocorrências daquele número na linha. Frase histórica sem ele pode ser atualizada pelo `--write`; só "since", "desde" e palavras parecidas antes de "Conn2Flow Tools" a protegem.
- Editar uma skill da matriz sem rodar o `sync-skills.cjs` agora reprova a Node CI.
- "Painel 1.2.5", "versão atual é 1.2.5" e "Total de skills é 48" ainda passam.
- Em bloco de código, o marcador aparece para o leitor. Se um número ali não for o atual, é melhor levá-lo para o texto.

### Parecer da rodada 2

Favorável, do Revisor D, informado pela coordenação. Os ajustes abaixo são posteriores ao parecer. A coordenação os conferiu pela leitura do diff e pela saída do verificador, sem nova revisão independente:

- `--write` só troca totais entre 80% e 120% do real. "1200 skills" e "2026 skills" reprovam e ficam para revisão. Uma data em tabela não é lida como total.
- "Até o Conn2Flow Tools v1.2.5" não é mais reescrito.
- A mensagem de kit desatualizado traz o comando do `sync-skills.cjs` que o corrige.

Depois dos ajustes, com Node 22.24.0, em Windows e Ubuntu: 24 testes aprovados e 0 falhas; `validate-public-docs.cjs` com saída 0; 20 de 20 mutações reprovadas e 2 casos legítimos aceitos.

## CI publicada · 25/12/2026

[Node CI 51783099174](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51783099174) (11 de 11 jobs) e [MDD Python 51783099309](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51783099309) (4 de 4 jobs) verdes em `3139df7`, na primeira execução. `check-public-facts.test.cjs`: 24 aprovados e 0 falhas, em Windows e Ubuntu.

Retorno: [REP-042](../../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md).
