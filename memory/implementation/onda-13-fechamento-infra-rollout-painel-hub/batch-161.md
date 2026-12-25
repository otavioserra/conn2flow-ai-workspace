---
id: "BATCH-161"
title: "Robustecer a trava de Git (subpasta) e as ferramentas de rollout (FEAT-052)"
status: "ready-for-review"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Trava em subpasta e ferramentas de rollout prontas, com revisão favorável; não cobre cliente aberto em subpasta. Falta a homologação."
request: "REQ-159"
---

# BATCH-161 · Trava em subpasta e ferramentas de rollout (`FEAT-052`)

[REQ-159](../../human-requests/onda-13-fechamento-infra-rollout-painel-hub/req-159.md) · [Guia da Onda 13](../../human-requests/onda-13-fechamento-infra-rollout-painel-hub/README.md).

## Live Todo List

- [x] Confirmar base da Onda 13 após commit de abertura (Fase 0).
- [x] Fazer `.agents/hooks.json` e `.gemini/settings.json` (matriz + kits Gemini) funcionarem na raiz e em subpasta.
- [x] Proteger `permissions.deny` e hooks próprios no `-Force` de `scripts/install-spec-driven-claude-kit.{ps1,sh}`.
- [x] Blindar `scripts/skills/rollout-satellites.cjs --apply` (`--repos` obrigatório, recusa sujo, LF) e adicionar `--help` em `scripts/skills/sync-skills.cjs`.
- [x] Adicionar fluxo oficial de atualização de trava antiga em `scripts/install-pre-tool-guard.ps1` com testes.
- [x] Revisão independente favorável com ressalvas; correções reconferidas.
- [x] Publicação na matriz e CIs verdes: commit `d0eaa8d`; [Node CI 51841481371](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51841481371) (11 de 11 jobs) e [MDD Python 51841481381](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51841481381) (4 de 4), sobre `f731bb5`.
- [ ] Homologação humana (Otávio).

## Evidências do Executor (25/12/2026)

| Item | Entrega | Prova |
| --- | --- | --- |
| 1. Subpasta | `.agents/hooks.json` e `.gemini/settings.json` (matriz e kits PT/EN) usam a trava da pasta atual e, se ela não existir ali, a da raiz dada por `git rev-parse --show-cdup` (ordem da rodada 2) | `check-pre-tool-guard.test.cjs`: raiz, subpasta e raiz sem Git. A linha antiga em subpasta deixa passar (mutação) |
| 2. `-Force` | Um `.claude/settings.json` existente nunca é sobrescrito; só a trava é inserida | `check-rollout-tools.test.cjs`, em `.ps1` e `.sh`; `check-installers-memory.cjs` do kit: 40 de 40 em cada shell |
| 3. `--apply` | Exige `--repos`, recusa satélite sujo ou fora da `main` e mantém o fim de linha | `check-rollout-tools.test.cjs`, com remotos temporários |
| 4. `--help` | `sync-skills.cjs --help` e `-h` saem com 0 antes de qualquer leitura | Idem, em matriz sem catálogo |
| 5. Trava antiga | `install-pre-tool-guard.ps1 -UpdateGuard` troca só versões conhecidas; personalizada para com código 4 | `check-install-pre-tool-guard.test.cjs` |

Os testes novos de `check-rollout-tools` reprovam as ferramentas do `HEAD 77233ce` (7 de 8).

**Escopo ampliado:** o Arquiteto de Execução incluiu `.gemini/hooks.json` (matriz e kits PT/EN), que recebeu a mesma linha de `.agents/hooks.json`. O teste de alinhamento entre os dois passa.

## Rodada 2 · correções da revisão independente (25/12/2026)

| Achado | Correção | Prova |
| --- | --- | --- |
| Importante: com o kit em subpasta de um repositório sem trava na raiz, ou com `GIT_DIR`/`GIT_WORK_TREE` de outra raiz, a linha da rodada 1 deixava passar `git add -A` | Nos 9 arquivos (`.agents/hooks.json`, `.gemini/hooks.json` e `.gemini/settings.json`, na matriz e nos dois kits), a trava da pasta atual vem primeiro; depois, a da raiz do Git | Casos novos em `check-pre-tool-guard.test.cjs`. Com a linha da rodada 1, eles falham em Windows e Ubuntu |
| Encontrado na correção: no `sh`, a linha da rodada 1 do Antigravity executava comandos contidos no nome da pasta de `GIT_WORK_TREE` | A resposta do Git fica restrita a pontos e barras | Caso "nome de pasta não vira comando"; a linha da rodada 1 falha no Ubuntu |
| Menor: o instalador do kit Claude não dizia que o resto do kit ficou de fora | A saída do `.ps1` e do `.sh` informa que o arquivo foi mantido, que só a trava entrou e que as demais configurações não foram aplicadas; indica `-UpdateGuard` | `check-rollout-tools.test.cjs`, com e sem `-Force` |

A linha da rodada 1 nunca foi publicada e não entrou na lista de versões antigas de `-UpdateGuard`. Os instaladores leem a linha dos arquivos do kit; nenhuma constante precisou mudar.

| Verificação da rodada 2 | Windows | Ubuntu (WSL, Node 22.24, `pwsh` 7.7.1) |
| --- | --- | --- |
| `check-pre-tool-guard.test.cjs` | 53 aprovados, 1 pulado, 0 falhas | 47 aprovados, 7 pulados, 0 falhas |
| `check-install-pre-tool-guard.test.cjs` | 13 de 13 | 13 de 13 |
| `check-rollout-tools.test.cjs` | 8 de 8 | 8 de 8 |
| `check-installers-memory.cjs`, kits Gemini e Claude | 40 de 40 em cada kit, em `.ps1` e `.sh` | não executado |

No Windows, `check-agent-rules`, `public-facts` e `check-public-paths` terminaram com código 0.

## Reconferência independente da rodada 2 (25/12/2026)

Veredito: correções aceitas com ressalvas, sem achado bloqueante nem importante.

| Verificação | Resultado |
| --- | --- |
| Linha original (`77233ce`) × atual: 16 cenários, Antigravity e Gemini, em cmd, PowerShell 5.1, Git Bash e Ubuntu (WSL, PATH só do Linux) | nenhum caso bloqueia menos que a original; subpasta passou de "passa" para "bloqueia" |
| Nomes hostis de pasta em 4 posições: 14 no Windows, 17 no Ubuntu | nenhum virou comando |
| Trava, instalador e rollout juntos | Windows: 74 aprovados, 1 pulado, 0 falhas; Ubuntu (Node 22.24, `pwsh` 7.7.1): 67 aprovados, 8 pulados, 0 falhas |
| `check-installers-memory.cjs`, kits Gemini e Claude, `.ps1` e `.sh` | 40 de 40 em cada uma das 4 execuções |
| `-UpdateGuard` com a linha atual | 10 arquivos inalterados, código 0 |
| `-UpdateGuard` com a linha de `77233ce` | código 4 sem a opção; atualização correta com ela |
| Mutações | linha da rodada 1 acusada nos dois sistemas; mensagem nova do instalador acusada em `.ps1` e `.sh` |
| Tempo por chamada, com trava | Windows: 0,4 a 0,9 s (original, 0,4 a 0,8 s); Ubuntu: 20 a 35 ms |
| Tempo por chamada, sem trava | Windows: até 0,8 s |

Ressalvas menores, candidatas ao backlog:

- **Filtro da resposta do Git:** no trecho `bash` da linha do Antigravity (`.agents/hooks.json:9`, `.gemini/hooks.json:9` e equivalentes nos dois kits), `tr -cd ./` ainda deixa montar um `../` quando `GIT_WORK_TREE` aponta para caminho com pasta iniciada por `..`. Roda então o script de trava da pasta-mãe. Exige controlar o ambiente do cliente e ter um script plantado; não executa o texto do nome nem perde bloqueio em relação à original. Sugestão: aceitar a resposta só se for inteira formada por `../`.
- **Teste do filtro:** a retirada dele só é acusada no Ubuntu, não no Windows (`scripts/tests/check-pre-tool-guard.test.cjs:589`). A CI roda nos dois.
- **Colchetes no caminho, anterior ao lote:** no PowerShell 5.1, o Gemini com projeto em pasta como `p[1]` não bloqueia `git add -A`, na linha original e na atual (`.gemini/settings.json:11`).

Um script de trava plantado na pasta atual é executado pelas duas linhas; não é regressão.

## Limites conhecidos

- **Cliente aberto em subpasta:** a trava cobre o hook executado em subpasta, não o cliente aberto nela. Segundo a documentação e o código oficiais consultados pelo revisor em 25/12/2026, o Claude Code lê `.claude/settings.json` da pasta de trabalho principal e o Gemini CLI lê `.gemini/settings.json` só da pasta de abertura; nos dois, o hook nem é carregado. O Codex cobre o caso, porque percorre as pastas até a raiz. No Antigravity não foi possível verificar. Orientação: abrir o cliente na raiz do repositório. Cobrir o caso exigiria um hook em nível de usuário, decisão do Arquiteto Master e de Otávio.
- **Sessão real:** não há prova em sessão real dos 4 clientes, pedida pelo FEAT-052. Fica com Otávio.
- **Situações que não bloqueiam, como antes:** subpasta com `dubious ownership`, subpasta sem Git no `PATH` e repositório aninhado ou submódulo sem trava. O mesmo vale para subpasta com `GIT_DIR` de outro repositório.
- **Codex com o kit em subpasta:** `.codex/hooks.json` só procura a trava na raiz do Git, desde a REQ-140. Com o kit em subpasta de um repositório sem trava na raiz, a linha não acha o script e não bloqueia (`.codex/hooks.json:9-10`; reproduzido no Ubuntu, código 127, e no Windows, código 0). Está fora dos 9 arquivos desta rodada.
- **Ambiente:** o `pwsh` foi exercitado só no Ubuntu do WSL.

Fora do escopo, para o backlog ou a Onda 14:

- `install-private-project-claude-kit.{ps1,sh}` com `-Force` ainda apaga `permissions.deny`.
- O instalador do kit Gemini não indica `-UpdateGuard`.
- `.gemini/hooks.json` está fora do `-UpdateGuard`; cinco satélites têm esse arquivo.
- Os guias públicos não citam `install-pre-tool-guard` nem `-UpdateGuard`.
- O aviso "points to a missing file" sai por engano por causa de `${CLAUDE_PROJECT_DIR}`; já existia antes deste lote.
- Não existe instalador `.sh` da trava; no Linux, ele exige `pwsh`.

Retorno: [REP-044](../../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md).
