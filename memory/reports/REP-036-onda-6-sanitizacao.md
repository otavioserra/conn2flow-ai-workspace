---
id: "REP-036"
title: "Onda 6 · Caminhos com nome de usuário fora dos documentos vigentes"
status: "ready-for-review"
date: "2026-12-23"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Retorno da REQ-135: documentos sanitizados, verificador criado e exceções justificadas. A CI não roda nesta onda. Falta a homologação de Otávio."
summary_medium: "Retorno da REQ-135 ao Arquiteto Master.\n218 arquivos sanitizados e um verificador contra reincidência; restam skills, templates e 14 arquivos individuais.\nA CI não dispara para estes arquivos. Falta a homologação de Otávio."
request: "REQ-135"
batch: "BATCH-137"
---

# Onda 6 · Sanitização de caminhos com nome de usuário

Projeto conn2flow-ai-workspace, branch main, topologia dupla com revisor independente, autonomia autonomo_monitorado, categoria B. Execução em 23/12/2026, a partir de `fa5cf22`.

Links: [guia da onda](../human-requests/onda-6-sanitizacao/README.md) · [REQ-135](../human-requests/onda-6-sanitizacao/req-135.md) · [lote 137](../implementation/onda-6-sanitizacao/batch-137.md)

## 1. Resultado

Os documentos vigentes dentro do escopo não trazem mais o caminho com o nome de usuário, e há um verificador local contra reincidência. **Dois pontos pedidos não foram atendidos:**

- **Aceite de zero:** além de skills e templates, restam 14 arquivos individuais (seção 3).
- **CI verde:** a CI **não disparou nem disparará** nesta onda. Os filtros do `mdd-python.yml` não cobrem estes arquivos, e o workflow não tem acionamento manual.

O nome continua no histórico do Git, que não foi reescrito.

| Medida, fora de `memory/raw/` | Antes | Depois |
| --- | --- | --- |
| Arquivos com o padrão | 323 | 105 |
| Linhas | 1.479 | 156 |

No início, o `git grep` mostrava 321 e 1.476, porque não lê dois logs em UTF-16. Os 156 restantes são exceções.

| Fechamento | Situação |
| --- | --- |
| 15 exclusões `sdd-*` | `185b60f`, já publicado |
| Sanitização | `393b542`, 219 arquivos, +1327 −1321 |
| Verificador, testes e seção 4 do `01-WORKFLOW` | `9d225b3` |
| Commit de fechamento | Este relatório, lotes e índices. O hash vai na mensagem ao Master |
| Publicação | `393b542` e `9d225b3` vão em `origin/main` no push do fechamento, sem força |
| CI | Não disparada (ver acima) |

**Prova no lugar da CI**, só no Windows com Python 3.12.4: Ruff aprovado, pytest com 1.048 aprovados, 0 falhas e 96,29% de cobertura, e `verify_mdd` PASS. Nada coberto pela CI mudou desde `20ab20a`, a última execução verde ([CI 51345381904](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51345381904)).

## 2. Decisões pedidas

### Para Otávio

1. **Retirar `memory/raw/` do rastreamento do Git?** São 284 arquivos (a REQ estimava 228), intocados. Depende da sua confirmação nominal. **Recomendo** decidir em pedido próprio, depois de saber o que ali precisa continuar versionado; o histórico seguirá público.
2. **Manter a troca nos cinco `.log` de `completions/`?** A REQ citava só `.json`. **Recomendo** manter: só o caminho mudou, e os originais estão no commit `fa5cf22` e na cópia de segurança (byte a byte na cópia; no Git, três deles têm outro fim de linha).
3. **Homologar a REQ-135**, pelo uso (seções 6 e 7).

### Para o Master

1. **Incluir o teste do verificador na CI?** **Recomendo** que sim. O teste não precisa do nome real; a verificação do repositório continua local, porque a CI não conhece o nome.
2. **Aceitar as 14 exceções individuais?** **Recomendo** aceitar nesta onda e tratá-las na REQ futura.
3. **Abrir a REQ futura** da seção 5, para skills, templates e ferramentas. **Recomendo** que sim.
4. **`mdd doctor`** regrava o caminho em `.gemini/c2f-infra-state.json`. **Recomendo** corrigir o gerador nessa REQ.

## 3. O que mudou e o que ficou

### Sanitização

- 218 arquivos e 1.323 linhas trocados, 0 restantes no escopo. Com os índices, 219 arquivos no commit.
- O diff por palavra mostra só as ocorrências, mais um `& ` necessário para o comando em `local-req-007.md:36`.
- CRLF, LF, BOM e UTF-16 preservados. Os 38 JSON continuam válidos. Nenhum link novo quebrado.
- `mdd req preflight` das REQs 133, 134 e 135: 0 erros.
- O `mdd index` acrescentou a `memory/index.md` 6 pastas que faltavam e atualizou `memory/process/index.md`.
- Os cinco `.log` de `completions/`, que a REQ não listava, entraram por causa do aceite. O coordenador os incluiu e avisou no chat antes da aplicação; Otávio ainda não respondeu sobre este ponto.

### Autorização

No chat, o coordenador apresentou quatro pontos e Otávio respondeu "Pode começar assim", sem comentar cada um:

1. Exceção para 6 arquivos de configuração.
2. Na memória 03, trocar somente o caminho (linhas 61, 67 e 70).
3. `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `memory/index.md` e `ARCH-016` entram na troca; 6 scripts ficam como exceção.
4. `mcp-hub` só como proposta.

### Verificador

`scripts/tests/check-public-paths.cjs` recebe o nome por parâmetro ou variável de ambiente, examina o disco e o que está preparado no índice, e mostra `<usuário>` na saída.

- Testes: 17 de 17 no Windows (Node 24) e no Linux/WSL (Node 22).
- Mutações: 53 de 53 detectadas pelo executor e 44 de 47 pelo revisor.
- No repositório: aprovado, 3.842 arquivos examinados, 0 fora das exceções.

### Exceções

| Exceção | Arquivos | Por que ficou |
| --- | --- | --- |
| Skills e templates | 91 | A REQ proíbe editar: pareamento SHA-256 e distribuição aos satélites |
| `mcp-hub` `src` e `dist` | 2 | O caminho tem efeito funcional para achar o core |
| Configurações MCP dos clientes | 5 | Caminho em uso pela ferramenta |
| `.gemini/c2f-infra-state.json` | 1 | Gerado pelo `mdd doctor` |
| Utilitários do logotipo | 4 | O caminho é lido ou gravado de verdade |
| Ajuda do script de worktree e migração do lote 069 | 2 | Sem efeito funcional; correção em lote próprio |

A justificativa arquivo a arquivo está no [lote 137](../implementation/onda-6-sanitizacao/batch-137.md). O verificador também isenta `memory/raw/`.

## 4. O que a revisão pegou e o que fica aberto

| Alvo | Parecer do Revisor D |
| --- | --- |
| Fase 0 | Favorável |
| Seleção do item 1 | Favorável com ressalvas, tratadas |
| Diff aplicado | Favorável |
| Verificador, rodada 1 | Favorável com ressalvas: 1 alto, 3 médios e 5 baixos |
| Verificador, rodada 2 | Favorável |

- **Achado alto, corrigido:** o verificador aprovava um commit que ainda levava o nome quando o disco estava corrigido e o stage não.
- **Queda do Node, corrigida:** depois surgiu a falha `0xC0000374` em log UTF-16, por leitura desalinhada. Após a correção, 0 quedas em 50 execuções do executor e 25 do revisor.
- **Desvio de ordem:** a preparação da Fase 1 começou em rascunho durante a Fase 0, sem gravar no repositório.

| Ressalva ou pendência | Efeito |
| --- | --- |
| Arquivos `skip-worktree` ou `assume-unchanged` escapam do verificador | Ocorrência neles não é vista |
| 300 arquivos divergentes do índice levam 14 s | Demora em árvore muito alterada |
| Três mutações sobrevivem | Trechos sem teste que os prenda |
| A CI não executa o verificador contra o repositório | Reincidência só aparece em execução local |
| Arquivo novo só é examinado depois do `git add` | Rodar o check depois de preparar o stage |
| 4 links quebrados antes da onda: memória 03 linha 61, `req-077:101`, `req-075:64`, `req-060:15` | Continuam quebrados |
| `AGENTS.md:108` e `GEMINI.md:101` pedem caminho absoluto, com exemplo em `%USERPROFILE%` | No handoff, o agente deve escrever o caminho real |
| Comandos em documentos históricos | Podem não executar se copiados |
| Hashes antigos em fichas compactadas (`req-096`, `batch-100`, `REP-003`, `REP-020`) e em recibos dos lotes 069, 078 e 105 | Não batem com o texto atual; não recalculados |
| Cópia anterior em `%USERPROFILE%/conn2flow-backups/onda6-req135-185b60f/` | Única fonte byte a byte do `REP-020`. Não apagar sem decidir |
| Nome separado de `Users` em `scripts-e-caminhos-msys.md` | O padrão e o verificador não pegam |
| Sincronizador de skills: 120 divergências nos 8 satélites | Anteriores à onda; tratar antes do próximo rollout |

## 5. Proposta de REQ futura: skills, templates e ferramentas

Contagem por linha na matriz (arquivos / linhas), pelo `git grep`. Nada foi editado.

| Grupo | Arq./linhas | Exemplo didático | Valor com função real | Texto histórico |
| --- | --- | --- | --- | --- |
| `.gemini`, `.claude`, `.codex`, `.github` (cada) | 5/7 | 5 | 1 | 1 |
| `.cursor/skills` (rastreado) | 1/1 | 0 | 0 | 1 |
| `templates/en` | 37/53 | 37 | 9 | 7 |
| `templates/pt-br` | 33/47 | 33 | 9 | 5 |

Nenhuma ocorrência é fixture de teste.

| Arquivo canônico em `.gemini/skills` | Classe | Troca sugerida |
| --- | --- | --- |
| `c2f-mdd-indexing-and-handoffs/SKILL.md` | Texto histórico (frase presa a um lote antigo) | Remover a frase ou usar `%USERPROFILE%` |
| `c2f-persona-architect/SKILL.md` | Exemplo | `%USERPROFILE%` |
| `c2f-shell-and-windows-traps/subskills/cli-e-ssh.md` | Exemplo | Nome neutro |
| `c2f-shell-and-windows-traps/subskills/scripts-e-caminhos-msys.md` | Exemplo | Nome neutro, mantendo as barras; incluir linhas 60 e 72 |
| `c2f-tailwind-module-migration/SKILL.md` | **Função real** (trava do Lab) | `"$USERPROFILE/..."` |

- `.claude`, `.codex`, `.github` e `templates/pt-br` são cópias; `templates/en` é tradução mantida à mão (35 arquivos de skill).
- As 4 skills estão em `scripts/skills/translated.json`; mudar o canônico exige atualizar os quatro hashes.
- Os `AGENTS.md`/`GEMINI.md` dos templates mandam o agente assumir o repositório da matriz nesse caminho, e a versão `en` está em português.
- `templates/en` tem 4 arquivos a mais porque dois kits privados de `pt-br` não têm duas dessas skills.
- A `.cursor/skills` da matriz é quase toda ignorada pelo Git e também contém o padrão. Os satélites também o têm nos kits.

**Itens:** corrigir os canônicos, sincronizar, ajustar traduções e hashes e rodar `mdd eval`; tratar as divergências e fazer o rollout; corrigir os `AGENTS.md`/`GEMINI.md` dos templates; no `mcp-hub`, usar variável de ambiente e caminho relativo ao módulo, com teste; ajustar configurações MCP, scripts e `mdd doctor`.

**Aceite:** verificador sem exceções retorna 0; sincronizador sem divergência nem drift; `mdd eval` e suíte do `mcp-hub` aprovados; cada cliente MCP sobe o Hub; `mdd doctor --refresh` não reintroduz o caminho.

## 6. Roteiro de testes manuais para Otávio

Só leitura e testes. **Não rode `mdd doctor`.** No PowerShell:

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
```

**1. Verificador no repositório.**

```powershell
node scripts/tests/check-public-paths.cjs --user $env:USERNAME
```

Esperado: `FORA DAS EXCEÇÕES: 0 arquivo(s), 0 linha(s)` e, no fim, `APROVADO`.

**2. Testes do verificador.** Usam pastas temporárias.

```powershell
node --test scripts/tests/check-public-paths.test.cjs
```

Esperado: 17 aprovados, 0 falhas.

**3. Sobraram só as exceções.**

```powershell
$f = git grep -I -l -E "Users[\\/]+$env:USERNAME" -- . ':!memory/raw'
$f.Count
$f | Where-Object { $_ -notmatch 'skills/|^templates/' }
```

Esperado: `105` e, na lista, os 14 arquivos individuais.

**4. Documentos legíveis.** Abra `AGENTS.md` e `memory/00-baseline-architecture.md`. Esperado: `%USERPROFILE%` no lugar da pasta do usuário, com o restante do texto igual.

**5. Hub continua subindo.** Abra uma sessão nova do cliente que você usa nesta pasta. Esperado: o Hub aparece conectado, como antes.

**6. Cópia de segurança.**

```powershell
Test-Path "$env:USERPROFILE\conn2flow-backups\onda6-req135-185b60f\manifest-sha256.tsv"
```

Esperado: `True`.

## 7. Homologação

Exclusivamente de Otávio.

| Entrega | Passos | Situação |
| --- | --- | --- |
| REQ-135, item 1 · sanitização | 3 a 6 | Pendente |
| REQ-135, item 2 · classificação | Seção 5 | Pendente |
| REQ-135, item 3 · verificador | 1 e 2 | Pendente |
| Exclusões `sdd-*` (DEC-006) | Commit `185b60f` | Pendente |

**Equipe:** Opus 5.6 Medium em coordenação, implementação e revisão; Sonnet 5.6 Medium em Git, classificação e documentos.
