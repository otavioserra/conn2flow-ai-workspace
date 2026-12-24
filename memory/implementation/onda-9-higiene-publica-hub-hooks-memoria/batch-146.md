---
id: "BATCH-146"
title: "Sincronização de mcp-hub/dist/, teto de 20 s no challengeHook, .gitattributes LF, catálogo remote e CIs"
status: "ready-for-review"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "challengeHook limitado a 20 s, dist/ do Hub em dia e conferido na CI, *.sh em LF e catálogo remote. Revisão favorável e CIs verdes; falta a homologação."
summary_medium: "REQ-144 (Onda 9) implementada e provada em clones no Windows e no Linux.\nSuíte do Hub sem falhas nos dois sistemas; a conferência do dist/ reprovou os cinco defeitos simulados.\nParecer favorável na rodada 2 e CIs verdes em 0747f97; falta a homologação."
request: "REQ-144"
---

# BATCH-146 · `mcp-hub/dist/`, `challengeHook` 20 s, `.gitattributes` LF, catálogo e CIs

[REQ-144](../../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-144.md) · [Guia da Onda 9](../../human-requests/onda-9-higiene-publica-hub-hooks-memoria/README.md).

Executado em 24/12/2026 pelo Executor B, a partir de `36b7727`. Publicado em `0747f97`.

## Live Todo List

- [x] Confirmar base da Onda 9 após commit de abertura (Fase 0): `36b7727`.
- [x] Limitar a espera do `challengeHook` a 20 s, com teste, e recompilar `mcp-hub/dist/`.
- [x] Criar `.gitattributes` na raiz fixando `*.sh text eol=lf`.
- [x] Classificar `release.manager` e `release.installer` como `remote` e validar `npm test` + `npm run check`.
- [x] Atualizar `node-ci.yml` (conferência de `mcp-hub/dist/` e guarda pública da `REQ-143`) e `mdd-python.yml` (actions).
- [x] Corrigir as ressalvas da rodada 1 da revisão independente.
- [x] Versionar `mcp-hub/dist/`, com os 2 arquivos novos: `0747f97`.
- [x] Revisão independente favorável.
- [x] CIs verdes em `0747f97`: [Node CI 51639025615](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51639025615) e [MDD Python 51639025629](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51639025629).
- [ ] Homologação humana (Otávio).

## Limite do `challengeHook`

- **20 s para tudo o que o hook espera:** trava dos desafios, trava do sinal, novas tentativas por arquivo ocupado e liberação das travas. As esperas param em 15 s; os 5 s restantes ficam para soltar até duas travas.
- **Só este hook.** O limite acompanha a chamada (`withWaitLimit`, em `atomicFile.ts`). As outras operações, mesmo no mesmo processo, mantêm o prazo.
- **Ao estourar:** sai com 0, não mexe na trava alheia e mostra uma frase fixa: não foi possível confirmar a tempo, envie o mesmo código de novo. No stderr, `challengeHook: wait limit reached; not confirmed`. Se o sinal já tinha saído, o reenvio conclui sem criar outro.
- `challenges.ts`, citado na REQ, não precisou mudar: o limite entra em `challengeHook.ts` e `atomicFile.ts`.

## Conferência do `dist/` na CI

- O job `mcp-hub` apaga `dist/`, compila e reprova se houver diferença (`git diff --exit-code`) ou arquivo fora do Git (`git ls-files --others`).
- **Apagar antes é necessário:** o compilador não remove nada, e um arquivo sem fonte passaria despercebido. Hoje não há nenhum.
- `git status --porcelain` não foi usado: no Windows ele acusa arquivos que só diferem no fim de linha.
- O TypeScript, fixado em 5.9.3 no `package-lock.json`, gera LF nos dois sistemas. O `dist/` do Windows e o do Linux saíram iguais byte a byte. Não foi preciso regra de `.gitattributes` para `dist/`.

| Cenário, em clone, no Windows (`autocrlf=true`) e no Linux | Esperado | Observado |
| --- | --- | --- |
| `dist/` em dia | passa | passa |
| Fonte mudou e `dist/` não | reprova | reprova |
| `dist/` editado à mão | reprova | reprova |
| Arquivo de `dist/` fora do Git | reprova | reprova |
| Fonte nova sem `dist/` | reprova | reprova |
| Arquivo versionado sem fonte | reprova | reprova |
| Fonte em CRLF, com texto de várias linhas | passa | passa |

## Outras mudanças

- **`.gitattributes`.** Nenhum `.sh` está em CRLF no índice, então nada precisa ser renormalizado. Na pasta de trabalho, seis estavam em CRLF (cinco instaladores em `scripts/` e um em `memory/raw/`); só mudam no próximo checkout. No clone, os 36 saíram em LF.
- **Catálogo.** As duas ações passam a `remote`, seguem indisponíveis e com confirmação. Total por efeito: 41 `read`, 45 `local`, 7 `remote`, 8 `unknown`. O exemplo mínimo e `docs/POLITICAS.md` foram alinhados.
- **`node-ci.yml`.** Novos gatilhos: `completions/**`, `memory/raw/**`, `.agents/hooks.json`, `.gemini/settings.json` e `.gitattributes`. O job `scripts-tests` roda `check-public-paths.cjs --archives-and-size-only`.
- **`mdd-python.yml`.** Actions em `v7`, como na Node CI. Dois gatilhos a mais, porque os testes leem essas pastas: `domains/**` e `templates/*/mdd-boilerplate/**`.

## Evidências da rodada 1

Os números do código final estão na rodada 2.

Clones em `D:` e no WSL. Node 24.21.0 no Windows e 22.24.0 no Linux.

| Prova (aprovados/falhas/pulados) | Windows | Linux |
| --- | --- | --- |
| Suíte do Hub, com `C2F_BOARD_REAL_CLI=1` | 262 / 0 / 0 | 260 / 0 / 2 |
| Catálogo, `npm test` | 29 / 0 / 1; na árvore principal, 30 / 0 / 0 | 29 / 0 / 1 |
| Catálogo, `npm run check` | saída 0 | saída 0 |
| `challengeHook.test.cjs`, 20 rodadas seguidas | 0 falhas | 0 falhas |

- Pulados: dois testes exclusivos do Windows e o que exige o repositório vizinho `conn2flow-home`.
- **Mutações no limite:** nove, todas reprovadas pelos testes. Entre elas, limite retirado, limite em 21 s e em 35 s, sem reserva para soltar a trava e limite aplicado a todas as operações.
- **Hook real, com a trava presa por um processo vivo:** desistiu em 15,1 s, deixou a trava alheia intacta, e o reenvio foi aceito.
- `check-public-paths.cjs --archives-and-size-only` na árvore: saída 0, 421 arquivos examinados.
- Os dois workflows abrem como YAML, e os filtros de `push` e `pull_request` são iguais em cada um.

## Limites

- O Executor B não tinha o `actionlint`; o revisor o executou na rodada 1 (ver a revisão independente).
- O limite cobre as esperas do hook. Disco travado ou a inicialização do Node não contam; para isso sobra a folga de 10 s até o corte do Claude Code.
- Se o Windows recusar soltar a trava por mais de 2,5 s, ela fica no disco, como antes.
- Passado o limite, um `.tmp` ainda ocupado pode ficar na fila. Ele é ignorado nas leituras.
- O hook já usa o código novo nesta máquina, porque cada mensagem abre um processo. O Hub em execução só o usa depois de reiniciar.

**Dois casos em que o `OK CÓDIGO` ainda se perde sem aviso ao humano.** São anteriores a este lote e não foram corrigidos:

- **Trava deixada por um processo morto.** O hook desiste em cerca de 8 s no Windows e 5 s no Linux (medição do revisor). Todo reenvio falha até alguém remover a trava.
- **Recusa do Windows por mais de 2,5 s, antes dos 15 s.** O hook termina como erro interno, só no stderr.

## Dependência de publicação (atendida)

Os dois lotes foram no mesmo push. O job `scripts-tests` só passaria se este lote fosse no **mesmo push** da [REQ-143](../../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-143.md). Ele precisava do `check-public-paths.cjs` com o modo novo e dos `git rm --cached` daquela requisição.

## Pendências

- **Master:** decidir se os dois casos acima viram requisição.
- **`mcp-hub/README.md`**, fora do escopo: não cita o limite de 20 s nem o aviso novo.
- **`conn2flow-home`**, outro repositório: os dados de demonstração em `desktop/dev-console/src/js/dados.js` ainda trazem `release.manager` e `release.installer` como `local`.

## Revisão independente · rodada 1 · 24/12/2026

**Parecer: favorável com ressalvas.** Das 15 mutações do revisor, 14 foram detectadas.

| Achado | Situação |
| --- | --- |
| Retirar `attempt === 0 \|\|` de `withFileLock` não era detectado por nenhum teste | Teste criado |
| O aviso dizia que a resposta não foi concluída, mas ela pode já estar gravada quando só a liberação da trava falha | Frase corrigida, com teste |
| Dependência da REQ-143, dois casos de perda sem aviso e documentos desatualizados | Registrados acima |

## Rodada 2 · correções da revisão · 24/12/2026

- **Trava.** Com o limite esgotado, uma trava livre ainda é obtida, e uma trava ocupada é tentada só uma vez. O mesmo vale para a troca de arquivo.
- **Aviso.** O texto diz que não foi possível confirmar e manda conferir o desafio e a trava se o aviso se repetir. O teste grava a resposta, impede a trava de sair e confere o primeiro envio e o reenvio, com um só sinal emitido.
- A lógica não mudou, e o `dist/` foi recompilado. O do Linux é igual byte a byte ao da árvore.

| Prova com o código final (aprovados/falhas/pulados) | Windows | Linux |
| --- | --- | --- |
| Suíte do Hub, com `C2F_BOARD_REAL_CLI=1` | 264 / 0 / 0 | 262 / 0 / 2 |
| `challengeHook.test.cjs`, 20 rodadas seguidas | 0 falhas | 0 falhas |

**Mutações:** quatro de quatro detectadas, no Windows: a que sobrevivia, duas tentativas em vez de uma, recusas ignorando o limite e a frase antiga.

## Revisão independente · rodada 2 · 24/12/2026

**Parecer: favorável.** As 6 mutações foram detectadas (6 de 6). O `dist/` recompilado saiu com diferença zero no Windows e no WSL. Na rodada 1, o `actionlint` 1.7.12 saiu com 0 nos dois workflows. A homologação continua pendente.

## CI publicada · 24/12/2026

[Node CI 51639025615](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51639025615) (6 de 6 jobs) e [MDD Python 51639025629](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51639025629) (4 de 4 jobs) verdes em `0747f97`. Hub com 264 / 0 / 0 no Windows e 262 / 0 / 2 no Ubuntu; catálogo com 29 / 0 / 1 nos dois. Retorno: [REP-040](../../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md).
