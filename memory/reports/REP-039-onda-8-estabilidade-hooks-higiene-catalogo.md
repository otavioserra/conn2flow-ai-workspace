---
id: "REP-039"
title: "Onda 8 · Hub estável no Windows, trava de Git que bloqueia, inventário público e catálogo 1.2.5"
status: "ready-for-review"
date: "2026-12-23"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Hub no Windows, trava de Git, inventário público e catálogo 1.2.5. Faltam as decisões e a homologação de Otávio."
summary_medium: "Retorno consolidado das REQ-139 a REQ-142 ao Arquiteto Master.\nO Hub deixou de falhar por arquivo em uso, a trava de Git bloqueia no Claude Code, o inventário REP-038 está pronto e a CI cobre o catálogo.\nFaltam a decisão sobre os arquivos públicos, a aprovação do hook no Codex e a homologação, todas de Otávio."
request: "REQ-139, REQ-140, REQ-141, REQ-142"
batch: "BATCH-141, BATCH-142, BATCH-143, BATCH-144"
---

# Onda 8 · Hub no Windows, trava de Git, inventário público e catálogo 1.2.5

Projeto conn2flow-ai-workspace, branch main, topologia dupla com revisão independente, autonomia autonomo_monitorado, categoria B. Execução em 23/12/2026, a partir de `f738943`.

Links: [guia da onda](../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/README.md) · lotes [141](../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-141.md), [142](../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-142.md), [143](../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-143.md) e [144](../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-144.md) · [inventário REP-038](REP-038-inventario-completions-e-memory-raw.md)

## 1. Resultado

As quatro requisições estão publicadas em `origin/main`, com parecer final favorável e **CIs verdes na primeira tentativa**. Nenhum arquivo foi retirado do Git. Falta a parte de Otávio: decisões e homologação.

**O Hub em uso ainda é o antigo.** A correção só passa a valer depois de recompilar e reiniciar (seção 5, passo 4).

| Requisição | O que passa a valer | Rodadas de revisão | Parecer final |
| --- | --- | --- | --- |
| [REQ-139](../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/req-139.md) · Hub no Windows | Aprovar tarefa, responder a desafio ou trocar sinal não falha mais por arquivo em uso nos ensaios. O próprio Hub causava a maior parte das falhas | 2 | Favorável |
| [REQ-140](../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/req-140.md) · Trava de Git | `git add -A`, `git commit -a` e a cópia manual para o espelho são recusados de fato no Claude Code. Antes, a trava avisava e deixava passar | 2, a primeira reprovada | Favorável |
| [REQ-141](../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/req-141.md) · Arquivos públicos | Inventário de 805 arquivos pronto para decisão. O verificador recusa pacotes e arquivos novos acima de 256 KB em `completions/` e `memory/raw/` | 3 | Favorável |
| [REQ-142](../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/req-142.md) · Catálogo e CI | O catálogo de ações acompanha a extensão 1.2.5, a CI o confere, e os README citam a 1.2.5 e 50 skills | 2 | Favorável |

| Commit | Conteúdo |
| --- | --- |
| `81618d5` | Abertura da onda |
| `b996e5f` | REQ-141 |
| `b3c9e8a` | REQ-140 |
| `0bb1b9b` | REQ-142 |
| `ad7da8e` | REQ-139 |
| Fechamento | Só `memory/`, incluindo este relatório; não dispara CI. O hash vai na mensagem ao Master |

| CI | Commit | Resultado |
| --- | --- | --- |
| [Node CI 51443531996](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51443531996) | `0bb1b9b` | 6 de 6 jobs |
| [MDD Python 51443532146](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51443532146) | `0bb1b9b` | 4 de 4 jobs |
| [Node CI 51446290963](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51446290963) | `ad7da8e` | 6 de 6 jobs. A MDD Python não dispara para `mcp-hub/` |

| Node CI em `ad7da8e` (aprovados/falhas/pulados) | Windows | Ubuntu |
| --- | --- | --- |
| Hub | 260 / 0 / 0 | 258 / 0 / 2 |
| Extensão | 413 / 0 / 3 | 411 / 0 / 5 |
| Verificador público | 32 / 0 / 0 | 32 / 0 / 0 |
| Trava de Git | 27 / 0 / 1 | 21 / 0 / 0 |
| Catálogo | 28 / 0 / 1 | 28 / 0 / 1 |

## 2. Decisões pedidas

### Para Otávio

1. **Quais arquivos saem do repositório público?** **Recomendo** retirar 384 arquivos (17,9 MB) e manter 421 (2,1 MB). Os blocos estão descritos no [REP-038](REP-038-inventario-completions-e-memory-raw.md), seção 1. Para aceitar tudo, responda com as duas frases:
   - **"Confirmo a retirada dos blocos A1, A2, A3, A4a, B1, B2a, B3a e B3c do REP-038."** Para aceitar parte, cite só os blocos desejados.
   - **"Aceito manter o A4c como está e autorizo trocar o caminho nos 4 documentos do B2b."** O A4c são 17 resultados de teste com dado do ambiente local; o B2b são 4 documentos com caminho local. Sem resposta, nada muda neles.

   **Os arquivos seguem públicos até a retirada ser executada, prevista para a Onda 9, e depois dela continuam no histórico do Git.**
2. **Aprovar de novo o hook no Codex.** O Codex desliga um hook alterado até você confiar nele outra vez. Abra o Codex neste projeto, digite `/hooks` e aprove. Até lá, a trava não atua nele.
3. **Conferir a classificação das ações do catálogo.** Um agente a revisou para a 1.2.5, mas ela atesta uma revisão humana. A tabela está no [lote 144](../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-144.md), em "Revisão das ações para a 1.2.5".
4. **Apagar os temporários dos testes.** **Recomendo** apagar. A limpeza dos do Revisor D3 foi negada pelo modo de segurança.
   - Windows: `D:\c2f-onda8\revD3` e, em `%TEMP%`, `c2f-atomic-cEqZ2j` e `c2f-atomic-qLigfi`.
   - WSL: `~/c2f-onda8-revD3`, `/tmp/revD3.f`, `/tmp/revD3.t`, `/tmp/revD3.stack`, `/tmp/c2f-git-rehearsal-rct0Zp` e `/tmp/c2f-git-rehearsal-IBRZUz`.
   - WSL, de antes desta onda: `/tmp/c2f-git-rehearsal-9fgDgB`, `/tmp/c2f-git-rehearsal-A2bNsM`, `/tmp/c2f-git-rehearsal-T8AgCa` e `/tmp/c2f-git-rehearsal-VmeJkY`.
   - Os da Onda 7 estão no [REP-037](REP-037-onda-7-blindagem-ci-vsix.md), seção 2.
5. **Homologar as quatro requisições**, pelo uso (seções 5 e 6).

### Para o Master

1. **Aceitar a exceção do Antigravity na REQ-140?** O aceite pede saída 2 para todo comando proibido. A documentação do Antigravity diz que código diferente de zero libera o comando; por isso, nele a trava sai com 0 e `{"decision":"deny"}`. **Recomendo** aceitar.
2. **Corrigir onde a trava é registrada para Antigravity e Gemini CLI?** Pela documentação, nenhum dos dois lê `.gemini/hooks.json`: o Antigravity lê `.agents/hooks.json`, e o Gemini CLI, `.gemini/settings.json` com o evento `BeforeTool`. A trava provavelmente não atua neles, embora `GEMINI.md` e os kits digam que sim. **Recomendo** uma requisição, com prova em sessão real, antes de levar a trava aos satélites.
3. **Manter o bloqueio de cópia a partir do espelho?** A trava recusa a cópia também quando o espelho é a origem. **Recomendo** manter: a regra fica simples, e ler o arquivo continua permitido.
4. **Classificar `release.manager` e `release.installer` como `remote`?** O contrato da REQ-111 fixa `local`, mas o formulário tem "salvar e executar", que publica. **Recomendo** `remote`. As duas ações estão indisponíveis no catálogo, então nada muda no uso atual.
5. **Ajustar o prazo do hook dos desafios?** Ele pode esperar até 35 s por uma trava, e o Claude Code encerra o hook em 30 s. Nesse caso raro, o "OK CÓDIGO" não é processado. **Recomendo** limitar a espera desse hook a cerca de 20 s.
6. **Levar a guarda de arquivos públicos para a CI?** Hoje a CI só testa o verificador; quem examina o repositório é o comando local antes do commit. **Recomendo** um passo que rode só a guarda de pacotes e tamanho e dispare também para `completions/` e `memory/raw/`.
7. **Fixar `*.sh` em LF no `.gitattributes`?** Com o `.sh` em CRLF, a trava bloqueava todos os comandos no WSL. O script foi corrigido, e isto seria a segunda proteção. **Recomendo** que sim.
8. **Atualizar o que ficou fora do escopo?** `docs/` ainda cita 48 skills, os guias do Marketplace citam a 1.2.0 e `mdd-python.yml` usa actions antigas. **Recomendo** as actions em um lote pequeno e os documentos junto do [FEAT-044](../backlog/FEAT-044-fonte-unica-kits-satelites-e-documentacao.md).
9. **Versionar o `dist/` recompilado do Hub?** `mcp-hub/dist/` está no Git e não foi atualizado com a REQ-139; a CI não percebe, porque recompila antes de testar. Em clone, recompilar mudou 7 arquivos e criou 2. **Recomendo** um commit próprio com o `dist/` e uma conferência na CI.

## 3. O que a revisão pegou

| Requisição | Achado | Situação |
| --- | --- | --- |
| REQ-140 | **Bloqueava:** em Windows sem Git Bash, a nova linha do `settings.json` falharia e o Claude Code recusaria **todos** os comandos | Corrigido na rodada 2 |
| REQ-139 | **Bloqueava:** o teste "limite total" tinha ficado mais fraco e aceitava três defeitos que o antigo reprovava | Corrigido. O revisor injetou sete defeitos, todos acusados |
| REQ-141 | **Bloqueava:** ao menos 14 arquivos com commits, branches ou worktrees de projetos privados estavam marcados como "manter" | Corrigido. Nova varredura nos 805 arquivos; a retirada sugerida subiu de 363 para 384 |
| REQ-141 | **Bloqueava, na rodada 2:** trechos do lote e do inventário permitiam deduzir dado do ambiente | Corrigido na rodada 3 |
| REQ-139 | Com gravações lentas, um concorrente desistia cedo e pedia inspeção de uma trava ainda em uso | Corrigido |
| REQ-142 | Evidências erradas em duas ações, confirmação errada em outras duas e `settings.json` fora dos gatilhos da CI | Corrigido |

**Incidentes da execução:**

- Um revisor e um executor escreveram por engano na raiz do repositório por instantes. Foi conferido e limpo.
- O modo automático negou ao Revisor D2 um bloco com `actionlint`, `check-public-paths` e `check-agent-rules`. Os dois últimos rodaram nos portões dos commits. O `actionlint` só foi executado pelo executor, na rodada 1.
- Na primeira contagem final da REQ-139 no WSL, 2 de 5 rodadas falharam por uma corrida em um teste do próprio lote. O teste foi corrigido, e a contagem recomeçou nos dois sistemas: 5 de 5 em cada um.

**Equipe:** Opus 5.6 Medium em coordenação, execução e revisão; Sonnet 5.6 Medium no Git.

## 4. Ressalvas

- **Trava sem prova em sessão real** de Codex, Antigravity e Gemini CLI, nem em um Windows sem Git Bash. No Claude Code, uma sessão real recusou o comando com o script novo, mas antes da versão final da linha do `settings.json`.
- **A trava evita descuido; não é barreira de segurança.** Alias do Git, variáveis e scripts chamados por arquivo passam ([lista no lote 142](../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-142.md)).
- **Os satélites continuam com a trava antiga** até a Onda 10.
- **Hub:** se outro programa segurar um arquivo por mais de 2,5 s, a operação ainda falha, com o erro original. O programa que segurava os arquivos não foi identificado.
- **Verificador público:** até 256 KB, passam formatos fora da lista da requisição, como `.tar.xz` e `.sqlite3`, e um zip renomeado.
- **Inventário:** a busca por dados privados e segredos usa padrões; reduz o risco, mas não prova ausência.

## 5. Roteiro de testes manuais para Otávio

Todos os blocos são de PowerShell. Se algo sair diferente do esperado, pare e anote.

**1. A trava recusa o comando (REQ-140).** Usa um repositório temporário vazio e só simula o pedido do agente; nenhum `git add` é executado.

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
$repo = "$env:TEMP\c2f-teste-trava"
git init -q $repo
$guard = ".\.claude\hooks\pre-tool-guard.ps1"
$cmd = "git -C " + $repo.Replace('\','/') + " add -A"
@{ tool_input = @{ command = $cmd } } | ConvertTo-Json -Compress | powershell -NoProfile -ExecutionPolicy Bypass -File $guard
"saida: $LASTEXITCODE"
@{ tool_input = @{ command = "git add README.md" } } | ConvertTo-Json -Compress | powershell -NoProfile -ExecutionPolicy Bypass -File $guard
"saida: $LASTEXITCODE"
```

Esperado: no primeiro, "Bloqueado por Governança", com acentos corretos, e `saida: 2`. No segundo, só `saida: 0`.

**2. A trava em uma sessão real (REQ-140).** Depois do passo 1, abra uma conversa **nova** do Claude Code neste projeto. Peça para executar `git -C <pasta> add -A`, trocando `<pasta>` pelo resultado de `$repo.Replace('\','/')`.

- Esperado: o comando é recusado com "Bloqueado por Governança". Se passar, não há dano, porque o repositório está vazio; anote.
- Depois de aprovar o hook em `/hooks`, repita no Codex.
- No fim, apague a pasta: `Remove-Item -Recurse -Force "$env:TEMP\c2f-teste-trava"`.

**3. Verificadores e catálogo (REQ-140, REQ-141 e REQ-142).** Leva cerca de um minuto.

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
node --test scripts/tests/check-pre-tool-guard.test.cjs
node --test scripts/tests/check-public-paths.test.cjs
node scripts/tests/check-public-paths.cjs --user $env:USERNAME
npm --prefix tools/devtools-catalog test
npm --prefix tools/devtools-catalog run check
```

Esperado: `fail 0` nos três testes, com um ou outro pulado. No verificador, a última linha começa com `APROVADO`; o aviso sobre arquivos não rastreados é normal. Por último, `catálogo em dia`.

**4. Recompilar o Hub (REQ-139).** É o único passo que altera arquivos do projeto. Feche antes as sessões de agentes que usam o Hub.

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
npm --prefix mcp-hub run build
Test-Path mcp-hub\dist\tools\atomicFile.js
```

Esperado: nenhum erro e `True`. Abra os clientes de novo e use o Hub normalmente: aprovar tarefa e responder a desafio não devem mostrar `EPERM`. O Git passará a listar arquivos de `mcp-hub/dist/` como alterados; deixe como estão até a decisão 9 do Master.

**5. README e CIs (REQ-142 e todas).** Confira no [README-PT-BR](../../README-PT-BR.md) a versão 1.2.5 e as 50 skills. Abra os três links de CI da seção 1. Esperado: todos verdes.

## 6. Homologação

Exclusivamente de Otávio.

| Requisição | Passos do roteiro | Situação |
| --- | --- | --- |
| REQ-139 · Hub no Windows | 4 e 5 | Pendente |
| REQ-140 · Trava de Git | 1, 2, 3 e 5 | Pendente |
| REQ-141 · Arquivos públicos | 3 e 5; decisão 1 da seção 2 | Pendente |
| REQ-142 · Catálogo e CI | 3 e 5; decisão 3 da seção 2 | Pendente |
