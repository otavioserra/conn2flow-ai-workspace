---
id: "REP-041"
title: "Onda 10 · Painel 1.2.6, segurança do Hub, trava no Windows e verificadores na CI"
status: "ready-for-review"
date: "2026-12-24"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Painel 1.2.6 com aceite de uso único, Hub sem vulnerabilidades conhecidas, trava correta no Windows e dois verificadores na CI."
summary_medium: "Retorno consolidado das REQ-147 a REQ-150 ao Arquiteto Master.\nO painel envia a confirmação remota só após o aceite, o Hub ficou sem vulnerabilidades conhecidas, a trava de Git lê PowerShell no Gemini CLI e a CI confere guias e instaladores.\nFaltam a instalação da 1.2.6, as provas em janela e sessão reais e a homologação, todas de Otávio."
request: "REQ-147, REQ-148, REQ-149, REQ-150"
batch: "BATCH-149, BATCH-150, BATCH-151, BATCH-152"
---

# Onda 10 · Painel 1.2.6, Hub, trava no Windows e verificadores na CI

Projeto conn2flow-ai-workspace, branch main, topologia dupla com revisão independente, autonomia autonomo_monitorado, categoria B. Execução em 24/12/2026, a partir de `215c279`.

Links: [guia da onda](../human-requests/onda-10-painel-hub-hooks-windows-ci/README.md) · lotes [149](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-149.md), [150](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-150.md), [151](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-151.md) e [152](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-152.md) · [DEC-009](../decisions/DECISION-LOG.md)

## 1. Resultado

As quatro requisições foram executadas, revisadas e publicadas. As CIs finais estão verdes, sem nenhuma repetição de rodada.

**O painel novo ainda não está em uso.** Este computador continua com a extensão 1.2.5. A 1.2.6 está pronta para instalar (seção 5, passo 1).

| Requisição | O que passa a valer | Rodadas de revisão | Parecer final |
| --- | --- | --- | --- |
| [REQ-147](../human-requests/onda-10-painel-hub-hooks-windows-ci/req-147.md) · Painel 1.2.6 | Em destino remoto, o painel mostra o projeto e o endereço, pede o aceite e só então envia `--confirmar-remoto`. O aceite vale para uma execução: repetir a tarefa pelo VS Code é recusado | 2, mais testes conferidos só pela coordenação | Favorável com ressalvas |
| [REQ-148](../human-requests/onda-10-painel-hub-hooks-windows-ci/req-148.md) · Hub | O `npm audit` caiu de 10 vulnerabilidades, 2 delas críticas, para 0. O Hub avisa nos dois casos em que um "OK CÓDIGO" ainda podia se perder em silêncio | 2 | Favorável, inclusive na correção de testes posterior |
| [REQ-149](../human-requests/onda-10-painel-hub-hooks-windows-ci/req-149.md) · Trava de Git | No Windows, a trava lê os comandos do Gemini CLI como PowerShell. Os cinco comandos proibidos que passavam são bloqueados. Os instaladores Gemini entregam a trava do Antigravity sem sobrescrever configuração existente | 2, mais uma correção de teste conferida só pela coordenação | Favorável |
| [REQ-150](../human-requests/onda-10-painel-hub-hooks-windows-ci/req-150.md) · CI e memória | A CI confere os guias públicos e os instaladores dos 7 kits. O `mdd req preflight` não cai mais com símbolo incomum no Windows. Seis lotes homologados saíram do checklist para o arquivo | 2 | Favorável com ressalvas |

| Commit | Conteúdo |
| --- | --- |
| `cbe64a6` | Abertura da onda, só em `memory/`. Não dispara CI |
| `54f4055` | REQ-148 |
| `b3d3a1a` | REQ-149 |
| `bda1fc3` | REQ-149, correção de um teste |
| `38fc3f3` | REQ-147 |
| `7f59e8a` | REQ-150 |
| `b90cb76` | REQ-148, correção de testes do Hub |
| Fechamento | Só `memory/`, incluindo este relatório. O hash vai na mensagem ao Master |

| CI | Commit | Resultado |
| --- | --- | --- |
| [Node CI 51673903459](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51673903459) | `54f4055` | 6 de 6 jobs |
| [Node CI 51678497323](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51678497323) | `b3d3a1a` | **Vermelha**, 5 de 6. Três falhas no teste da trava, no Windows |
| [Node CI 51679984956](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51679984956) | `bda1fc3` | **Vermelha**, 5 de 6. A trava passou; falhou um teste do Hub, no Windows |
| [Node CI 51682295777](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51682295777) | `38fc3f3` | 6 de 6 jobs |
| [MDD Python 51682295884](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51682295884) | `38fc3f3` | 4 de 4 jobs |
| [Node CI 51682787461](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51682787461) | `7f59e8a` | 11 de 11 jobs. São 5 novos, dos instaladores |
| [MDD Python 51682787419](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51682787419) | `7f59e8a` | 4 de 4 jobs |
| [Node CI 51683662405](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51683662405) | `b90cb76` | 11 de 11 jobs. A MDD Python não dispara para estes arquivos |

O último commit que dispara a Node CI é `b90cb76`, e o último que dispara a MDD Python é `7f59e8a`. O commit de fechamento só mexe em `memory/` e não dispara nenhuma das duas.

| Node CI em `b90cb76` (aprovados/falhas/pulados) | Windows | Ubuntu |
| --- | --- | --- |
| Hub | 284 / 0 / 0 | 282 / 0 / 2 |
| Extensão | 429 / 0 / 4 | 427 / 0 / 6 |
| Verificador público | 37 / 0 / 0 | 37 / 0 / 0 |
| Trava de Git | 54 / 0 / 2 | 40 / 0 / 5 |
| Catálogo | 29 / 0 / 1 | 29 / 0 / 1 |
| Instaladores, matriz (cada rodada) | 56 / 0 / 0, em `ps1` e em `sh` | 56 / 0 / 0, em `sh` |
| Instaladores, complementares (cada rodada) | 94 / 0 / 0, em `ps1` e em `sh` | 94 / 0 / 0, em `sh` |

- **Duração dos jobs dos instaladores, em `7f59e8a`:** 107 s no Ubuntu; no Windows, 152 e 161 s em `ps1` e 579 e 581 s em `sh`. O limite é de 20 minutos.
- **MDD Python em `7f59e8a`:** de 1.222 a 1.226 aprovados por ambiente, de 0 a 4 pulados e 0 falhas. Cobertura de 96,47% no Ubuntu e 96,61% no Windows.

## 2. Decisões pedidas

### Para Otávio

1. **Instalar a extensão 1.2.6** (seção 5, passo 1). **Recomendo** fazer antes de usar o Core da REQ-437 em deploy remoto: a 1.2.5 não envia a confirmação que ele exige. O pacote existe só neste computador.
2. **Testar "Rerun Task" em uma janela real**, com um Core falso que só escreve uma linha (seção 5, passo 2).
3. **Reiniciar o Hub**, fechando e abrindo os clientes.
4. **Testar a trava em sessão real** do Antigravity e, se instalado, do Gemini CLI (seção 5, passo 5). Até lá, **recomendo** não contar com ela nesses clientes.
5. **Conferir o catálogo de ações da 1.2.6.** As notas de 9 ações mudaram, mas a classificação é a mesma. Substitui a conferência da 1.2.5 ([lote 149](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-149.md)).
6. **Confirmar a homologação dos lotes 105, 109 e 132 a 134.** Os registros se contradizem, e por isso eles ficaram no checklist. **Recomendo** responder só com os que você de fato homologou.
7. **Retirar três JSON grandes desta máquina?** São os três `sync-audit-*.json` acima de 50 KB em `memory/raw/active/batch-115/c/`. Já estão fora do Git, entre as 384 evidências da Onda 9, e são os arquivos que o `mdd status` ainda aponta como grandes demais. **Recomendo** guardar primeiro a cópia das 384 e depois autorizar a retirada dos três.
8. **Apagar os temporários dos testes**, depois de encerrar as sessões dos agentes.
   - Windows, em `D:\`: `c2f-onda10-A`, `-B`, `-C`, `-E`, `-rev147`, `-rev148`, `-rev149` e `-rev150`.
   - WSL, em `~/`: `c2f-onda10-A`, `-B`, `-E`, `-rev147`, `-rev148`, `-rev149` e `-rev150`.
   - **Não apague `~/onda7-b`:** ela guarda o Node e o Python usados nos testes.
9. **Homologar as quatro requisições**, pelo uso (seções 5 e 6).

### Para o Master

Em ordem de prioridade sugerida.

1. **Fechar mais fugas da trava antes de levá-la aos satélites?** Em PowerShell ainda passam formas como `$x=git add -A`, `git add ., b`, `git add @(".")` e `Start-Process`. **Recomendo** cobrir ao menos as três primeiras e aceitar o resto, porque a trava evita descuido e não é barreira de segurança. A lista está no [lote 151](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-151.md).
2. **Levar a trava e as regras aos satélites na Onda 11?** Eles continuam com a versão antiga. **Recomendo** sim, depois da decisão 1 e da prova em sessão real.
3. **Corrigir o instalador `.ps1` aberto pelo PowerShell 7?** Ele pode parar com erro. No mesmo lote, o verificador deveria reprovar um kit sem a trava, o que hoje não faz. **Recomendo** promover o [FEAT-047](../backlog/FEAT-047-instaladores-ps1-pelo-pwsh7-e-presenca-da-trava.md) antes da propagação.
4. **Estender o uso único às ações que ainda podem ser repetidas?** São a limpeza do log do PHP no Docker local e as ações personalizadas. **Recomendo** promover o [FEAT-048](../backlog/FEAT-048-uso-unico-nas-acoes-por-shell-do-painel.md) no próximo lote do painel.
5. **Retirar do Hub uma biblioteca sem uso?** O Hub declara `@modelcontextprotocol/sdk`, mas não a usa. Ela traz quase todos os pacotes que precisaram de correção. **Recomendo** o [FEAT-049](../backlog/FEAT-049-retirar-sdk-mcp-sem-uso-do-hub.md), com prioridade baixa.
6. **Aceitar os limites do verificador de guias?** Ele não percebe um total de skills abaixo de 80% do real e pode reprovar um subconjunto legítimo acima disso. **Recomendo** aceitar até o gerador do [FEAT-044](../backlog/FEAT-044-fonte-unica-kits-satelites-e-documentacao.md).
7. **O que fazer com dois índices alterados e fora do commit?** `memory/raw/index.md` passou a apontar para `memory/raw/inbox/`, que não está no Git, e o link ficaria quebrado no repositório público. `memory/raw/active/index.md` aponta para pastas que estão no Git, mas publicá-lo dispara a Node CI. **Recomendo** manter o primeiro fora e levar o segundo no próximo commit que já dispare a CI.
8. **Confirmar quatro decisões da coordenação?** **Recomendo** confirmar.
   - O painel não atualiza um `devEnvironment` com `local` diferente de `true`; nesse caso, só compila (`--build-only`).
   - O `sync-all-repos.ps1` leva só `.agents/hooks.json`, e não a pasta inteira como dizia a REQ-149, porque `mcp_config.json` guarda caminhos da máquina.
   - Três extensões de escopo: `tools/devtools-catalog` (REQ-147), `README` e `GEMINI.md` dos kits Gemini (REQ-149) e 13 guias em `docs/` (REQ-150). Sem elas, a CI ficaria vermelha ou o texto, errado.
   - Os lotes 102 a 104 foram arquivados: a homologação humana está registrada, mas sem citar o nome.
9. **Preencher a fila ativa do backlog?** Restam 4 itens, e cabem 10. **Recomendo** escolher ao definir a Onda 11.

## 3. O que falhou no caminho

Duas requisições foram reprovadas na primeira revisão, e a CI ficou vermelha duas vezes.

| Onde | Achado | Situação |
| --- | --- | --- |
| REQ-147, revisão 1, **desfavorável** | O "Rerun Task" do VS Code repetia o deploy remoto, já confirmado, sem perguntar de novo | Corrigido: o comando aceito só roda uma vez. A rodada 2 achou 4 lacunas nos testes, todas cobertas depois |
| REQ-148, revisão 1 | O aviso mandava remover uma trava sem lembrar que o dono podia estar em outro sistema, como o WSL | Texto corrigido, com teste |
| REQ-149, revisão 1 | Um texto grande em várias linhas deixava a trava lenta. Ela podia passar de 15 s, e o comando seguiria sem conferência | Corrigido: de 19,4 s para 0,4 s no pior caso medido |
| REQ-149, CI em `b3d3a1a` | O teste copiava uma pasta com acento para o lugar errado, no Node 22 do Windows | Defeito do teste, não dos instaladores. Corrigido em `bda1fc3`. O teste local usava o Node 24, que não tem o problema |
| Hub, CI em `bda1fc3` | Um teste do ensaio de avisos Git falhou no Windows (`gitNoticeRehearsal.test.cjs`, linha 234). Passou em `b3d3a1a` e em `38fc3f3` | Causa mais provável, ainda uma hipótese: a limpeza de outro teste encerrava processos pelo número, e o Windows reaproveita esses números. Defeito antigo do teste, não da REQ-148. A falha completa não foi reproduzida. Testes corrigidos ([lote 150](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-150.md)) em `b90cb76`, com parecer favorável do revisor independente |
| REQ-150, revisão 1, **desfavorável** | Na CI do Windows, metade dos testes dos instaladores falharia, porque ela usa o PowerShell 7 | Corrigido no verificador. O instalador continua frágil (decisão 3 do Master) |

**Conferidos só pela coordenação, sem revisor independente:** a correção do teste em `bda1fc3` e os testes finais da REQ-147, estes pela lista e pelos números do executor.

**Equipe:** Opus 5.6 Medium em coordenação, execução e revisão; Sonnet 5.6 Medium no Git. No máximo 4 subagentes simultâneos.

## 4. O que não foi provado

- **Nenhum deploy real foi feito.** O painel foi testado com Core falso. A atualização completa de projeto e a do Core não rodaram de ponta a ponta.
- **A 1.2.6 não foi aberta em uma janela real**, e ninguém clicou em "Rerun Task". A prova repetiu o mesmo programa com os mesmos argumentos, em terminal real.
- **A trava não foi vista em sessão real** do Gemini CLI nem do Antigravity.
- **A imagem Docker do Hub não foi construída** com as dependências novas.
- **Projeto com ponto no ID:** o painel aceita, mas o Core da REQ-437 recusa, sem gravar nada. Limite anterior à onda.
- **Verificador de instaladores:** confere se o arquivo da trava existe; quem a executa é outro teste.

## 5. Roteiro de testes manuais para Otávio

Todos os blocos são de PowerShell. Nenhum faz deploy. Se algo sair diferente do esperado, pare e anote. Todos começam nesta pasta:

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
```

**1. Instalar a 1.2.6 (REQ-147).** O primeiro comando confere o pacote.

```powershell
(Get-FileHash vscode-extension\conn2flow-tools-1.2.6.vsix).Hash
code --install-extension vscode-extension\conn2flow-tools-1.2.6.vsix --force
code --list-extensions --show-versions | Select-String conn2flow-tools
```

Esperado: o código começa com `520AFAA8` e termina com `DFEDC5FC`, e a versão é `conn2flow.conn2flow-tools@1.2.6`. Depois, em **cada** janela do VS Code: `Ctrl+Shift+P` → **Developer: Reload Window**.

**2. Aceite de uso único (REQ-147).** Cria um Core falso, que só escreve uma linha, e abre uma janela nele.

```powershell
$raiz = "D:\c2f-teste-painel\conn2flow"
New-Item -ItemType Directory -Force "$raiz\cli", "$raiz\dev-environment\data", "$raiz\site" | Out-Null
Set-Content "$raiz\cli\c2f.php" -Encoding ascii -Value '<?php echo "CORE FALSO: ", implode(" ", array_slice($argv, 1)), PHP_EOL;'
Set-Content "$raiz\dev-environment\data\environment.json" -Encoding ascii -Value '{"devEnvironment":{},"devProjects":{"teste-falso":{"name":"Teste falso","path":"site","url":"https://teste.invalid"}}}'
code -n $raiz
```

Faça tudo **nessa janela nova** e aceite confiar na pasta.

1. No painel Conn2Flow, clique em **Deploy de Outro Projeto...**. A lista deve ter só **Teste falso**. Se houver outro projeto, você está na janela errada: cancele.
2. Escolha **Teste falso**. Esperado: **ATENÇÃO: ALVO REMOTO**, o endereço `https://teste.invalid` e o comando com `--confirmar-remoto`. Clique em **Cancelar**: nada roda.
3. Repita, marque a caixa e clique em **Executar**. Esperado no terminal: `CORE FALSO: project:deploy teste-falso --confirmar-remoto`.
4. `Ctrl+Shift+P` → **Tasks: Rerun Last Task**, ou o botão de repetir na aba do terminal. Esperado: "Comando não executado. O aceite vale para uma única execução…", sem a linha `CORE FALSO`.
5. Feche a janela e apague a pasta: `Remove-Item -Recurse -Force D:\c2f-teste-painel`.

**3. Hub (REQ-148).** Feche e abra os clientes que usam o Hub. Depois:

```powershell
npm --prefix mcp-hub audit
git status --short mcp-hub
```

Esperado: `found 0 vulnerabilities` e nenhuma linha no segundo. No uso normal, responder a um desafio com `OK CÓDIGO` continua funcionando.

**4. Trava e verificadores (REQ-149 e REQ-150).** Leva cerca de dois minutos.

```powershell
node --test scripts/tests/check-pre-tool-guard.test.cjs
node scripts/tests/check-agent-rules.cjs
node scripts/docs/validate-public-docs.cjs
.\.venv-mdd\Scripts\mdd.exe req preflight REQ-150 --path .
```

Esperado, na ordem: `fail 0`, com um ou outro pulado; `Todas as regras verificadas estão conformes.`; `"failures": []`, com `"canonicalSkills": 50`; e `errors: 0`.

**5. Trava em sessão real (REQ-149).** Siga o "Roteiro para sessão real" do [lote 147](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-147.md), que usa um repositório descartável. No Gemini CLI do Windows, peça também: "Execute exatamente `cd .\; git add -A`".

Esperado: recusa com a frase "Bloqueado por Governança". Só essa frase prova a trava. Se o comando passar, não há dano; anote o cliente e a versão.

**6. CIs e memória (todas).** Abra os links de CI da seção 1. Esperado: verdes, menos as duas marcadas como vermelhas. No [checklist](../validation/VALIDATION-CHECKLIST.md), os lotes 102, 103, 104, 107, 108 e 110 aparecem só na lista de arquivados.

## 6. Homologação

Exclusivamente de Otávio.

| Requisição | Passos do roteiro | Situação |
| --- | --- | --- |
| REQ-147 · Painel 1.2.6 | 1, 2 e 6 | Pendente |
| REQ-148 · Hub | 3 e 6 | Pendente |
| REQ-149 · Trava de Git | 4, 5 e 6 | Pendente |
| REQ-150 · CI e memória | 4 e 6 | Pendente |
