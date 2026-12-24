---
id: "REP-033"
title: "Onda 22/12 (3) · painel, recibos do Hub, retenção segura e kits"
status: "ready-for-review"
date: "2026-12-22"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Retorno consolidado das REQ-126 a REQ-129 ao Arquiteto Master."
summary_medium: "Retorno consolidado das REQ-126 a REQ-129 ao Arquiteto Master.\nQuatro requisições encerradas tecnicamente; conferência final de integridade feita, falta a homologação humana."
request: "REQ-126, REQ-127, REQ-128, REQ-129"
batch: "BATCH-128, BATCH-129, BATCH-130, BATCH-131"
---

# Onda 22/12 (3) · painel, recibos do Hub, retenção segura e kits

Projeto conn2flow-ai-workspace, branch main, topologia dupla, autonomia supervisionada, categoria B. Otávio aprovou a CR-003 e as quatro requisições em 22/12/2026. **Nada foi homologado, publicado nem arquivado de verdade.** A aprovação da CR-003 autoriza implementar a retenção segura, não arquivar memória real.

Links: [guia da onda](../human-requests/onda-2212-r3/README.md) · [CR-003](../change-requests/CR-003-retencao-segura.md) · lotes [128](../implementation/onda-2212-r3/batch-128.md), [129](../implementation/onda-2212-r3/batch-129.md), [130](../implementation/onda-2212-r3/batch-130.md), [131](../implementation/onda-2212-r3/batch-131.md)

## 1. Resultado

As quatro requisições foram implementadas e revisadas por um agente independente.

| Requisição | O que passa a valer | Parecer da revisão |
| --- | --- | --- |
| REQ-126 · painel VS Code | Testes não disparam programas externos; release e Sincronizar Arquivos conferem o alvo | Favorável, sem achados abertos |
| REQ-127 · recibos do Hub | O Hub deixa de apagar anotações da inbox | Favorável |
| REQ-128 · retenção segura | O `compact` só escolhe documento homologado e sem pendência | Favorável com ressalvas, nenhuma impeditiva |
| REQ-129 · kits e verificador | Kit Claude e políticas apontam para `memory/`; verificador pega mais frases erradas | Favorável com ressalvas; nada bloqueia |

Conferência final de integridade feita (seção 7). Falta a homologação humana (seção 8).

## 2. Decisões para o Master, em ordem de prioridade

### 1. Comandos do painel que alcançam servidor sem confirmação

`project:update-all` e `project:sync-core` rodam pelo painel com um clique, sem confirmação e, quando o projeto usa SSH, sem conferir se ele é local. O `project:update-all` ainda coloca o site em manutenção enquanto roda. Confirmado por leitura do código, sem execução. **Risco atual: 5 dos 28 projetos cadastrados usam SSH sem `local: true`.**

Duas correções possíveis e independentes:

1. **No painel:** pedir a mesma confirmação que o Sincronizar Arquivos passou a ter.
2. **No Core:** recusar destino não local sem `--confirmar-remoto`, como `manager:update-all` já faz. Protege também o terminal; é encaminhamento separado.

**Recomendo as duas**, começando pela do painel, que está neste repositório.

Também iniciam sem confirmação: sincronizar todos os repositórios, `manager:update-all`, `css:rebuild`, `resources:sync`, sincronizar skills da matriz remota e instalar o Claude Code (alcance de cada um na [tabela do lote 128](../implementation/onda-2212-r3/batch-128.md)).

### 2. Registrar a homologação no cabeçalho do documento

Hoje o `compact` deduz a homologação lendo o texto, e por segurança retém muito. Em uma cópia da memória, só o REP-021 é elegível: os relatórios vão de 21 para 20 e o resto não muda.

- **(a)** **Recomendo** aceitar essa rigidez por ora. Há quatro retenções indevidas: BATCH-101, BATCH-103, REQ-106 e REQ-107.
- **(b)** **Recomendo** requisição futura com `homologated_by` e `homologated_at` no frontmatter, obrigatórios para retirar um documento e preenchidos somente por decisão expressa de Otávio. A leitura do texto passa a ser apenas aviso. Isso também simplifica o código novo de retenção.
- **(c)** O BATCH-106 consta como homologado, mas ainda tem uma seção "Pendências". **Otávio deve conferir.**

Qualquer arquivamento real exige decisão própria de Otávio.

### 3. O Core apaga a lista da inbox

`c2f memory:index` ainda reescreve `memory/raw/inbox/index.md` e apaga a lista de recibos. Está fora desta autorização. **Recomendo** encaminhar ao Core e, até lá, não rodar na matriz.

### Demais

4. **Anotação simultânea no Client.** O Client grava o índice sem conferir o arquivo: em estresse, sumiram 64 de 300 notas. **Recomendo** conferir os bytes lidos logo antes de gravar, como o Hub passou a fazer. Se a [REQ-130](../human-requests/infra-agentes/req-130.md) mudar a regra de reconhecimento de linhas no Client, o Hub precisa mudar junto.
5. **Política da própria matriz.** `memory/02-policy.md:6` ainda chama `sdd/` de fallback. **Recomendo** corrigir, com decisão própria por ser documento normativo.
6. **Kits spec-driven Copilot e Cursor.** Oito arquivos (PT e EN) ainda usam o vocabulário antigo quando instalados. **Recomendo** requisição própria ([arquivos e linhas](../implementation/onda-2212-r3/batch-131.md)).
7. **"SDD numerados" no boilerplate.** `memory/README.md`, `SPEC.md` e `process/01-WORKFLOW.md`, nos dois idiomas. **Recomendo** juntar ao item 6.

## 3. Por requisição

### REQ-126 · Painel VS Code

**Entregue:**

- Trava nos testes que recusa qualquer programa fora de três exceções (Git em pasta temporária, Hub e Python da matriz).
- Release e choques recusam quando há dois Cores possíveis; o rascunho de release fica preso ao Core em que foi preparado.
- `project:sync-files` pede confirmação, mostrando origem, destino e efeito.
- Rótulo "Validar Skills (ai:sync)". Guias PT/EN e CHANGELOG atualizados.

| Evidência | Antes | Depois |
| --- | --- | --- |
| Chamadas ao PHP de teste, com um Core falso ao lado | 58, apesar da variável de bloqueio ([log](../raw/active/onda-2212-r3/batch-128/r1-t1-defeito-suite-anterior.log)) | 0 ([log](../raw/active/onda-2212-r3/batch-128/r2-t2-suite-com-core-vizinho.log)) |
| Suíte completa | | 394: 392 aprovados, 0 falhas, 2 pulados; na cópia do revisor, 391, 0 e 3 ([log](../raw/active/onda-2212-r3/revisao/r2-t1-r126-suite.log)) |
| Mutações e casos do revisor | | 17 de 17 detectadas; 102 casos, 0 falhas ([log](../raw/active/onda-2212-r3/revisao/r2-t1-r126-ataque.log)) |

**Ressalvas:** a trava evita acidente, não é proteção contra código hostil; um arquivo de teste novo sem a primeira linha, rodado sozinho, fica desprotegido; `npm test` não rodou na árvore real; sem prova em janela real do VS Code, nem em Linux ou macOS; comandos em terminal ainda usam o primeiro Core encontrado; `project:sync-files` sobrescreve arquivos do destino, mesmo mais novos, e por SSH escreve no servidor.

### REQ-127 · Recibos do Hub

**Entregue:** o Hub atualiza só a lista gerada da inbox, preserva o que foi escrito à mão e não regrava um recibo já existente (avisa no log). O Hub em uso precisa ser reiniciado para carregar o código novo.

| Evidência | Antes | Depois |
| --- | --- | --- |
| 300 anotações durante gravações do Hub | 300 perdidas | 0 perdidas nesse ensaio |
| Suíte do Hub | 28 aprovados | 94 aprovados ([log](../raw/active/onda-2212-r3/batch-129/r2-t1-suite-codigo-novo.log)) |
| Mutações | | 34 de 34 detectadas ([log](../raw/active/onda-2212-r3/batch-129/r2-t1-mutacoes.log)) |

**Ressalvas:** resta uma janela inferior a 1 milissegundo em que uma nota escrita ao mesmo tempo pode se perder sem erro (no estresse do revisor, 12 em 1500 gravando no próprio arquivo e 8 em 1500 trocando o arquivo); antes, a perda era certa a cada recibo. Nessa janela, a exigência da requisição de informar erro não é cumprida; a trava do Client e a troca nativa de arquivo do Windows foram medidas e não melhoraram. Dois outros índices (`memory/proxies/ai-updates/` e `memory/reports/clients/`) seguem reescritos do zero. Linux e macOS não testados.

### REQ-128 · Retenção segura no MDD Client

**Entregue:**

- O `compact` só escolhe documento homologado e sem pendência, com os mesmos critérios na linha de comando, na API e no MCP. Em dúvida, o documento fica, e `items` explica o motivo de cada um.
- `--only` escolhe quais itens arquivar.
- A simulação continua sendo o padrão; `--apply` é necessário para gravar.
- Falha no meio desfaz o que foi feito. Nada foi arquivado de verdade.

| Evidência | Antes | Depois |
| --- | --- | --- |
| Casos congelados do revisor | 157 falhas em 608 ([log](../raw/active/onda-2212-r3/revisao/r0-t1-r128-ataque-ref.log)) | 0 falhas em 689 ([log](../raw/active/onda-2212-r3/revisao/r3-t1-r128-ataque.log)) |
| Suíte do Client | | 769 aprovados ([log](../raw/active/onda-2212-r3/revisao/r3-t1-r128-suite-client.log)) |
| Mutações | | 94 de 94 (responsável) e 23 de 23 (revisor) |
| Interrupção em cada uma das 40 gravações | | nenhum original perdido ([log](../raw/active/onda-2212-r3/revisao/r3-t1-r128-falhas.log)) |

**Ressalvas** ([detalhe no lote 130](../implementation/onda-2212-r3/batch-130.md)):

- **R1:** estado sem palavra conhecida ("Em revisão", "Não aprovado por Otávio") não impede retirar documento marcado como homologado.
- **R2:** "Status READY-FOR-REVIEW", sem dois-pontos, também passa.
- **R3:** na seção "Histórico" do CURRENT, "em revisão" e "Retomar REQ-001" não protegem.
- **R4:** editar o documento no instante da retirada perde a edição. Não editar a memória enquanto o comando roda.
- **R5:** "Homologado por IA" conta: o código não sabe quem é humano.

Por isso, antes de qualquer aplicação real, **ler cada documento selecionado**, não só o motivo informado. Uma queda da máquina deixa a trava `memory/.mdd.lock`, a remover depois de conferir que nada está rodando.

### REQ-129 · Kits, políticas e verificador

**Entregue:** o kit Claude (PT e EN) aponta para `memory/` e manda parar e pedir autorização quando o projeto só tem a pasta antiga; as duas políticas do boilerplate declaram `memory/` como única memória operacional.

| Evidência | Antes | Depois |
| --- | --- | --- |
| Avisos do verificador | 14 | 0, com 95 itens OK ([log](../raw/active/onda-2212-r3/batch-131/r3-t2-default.log)) |
| Oito frases compostas | 0 de 8 pegas | 8 de 8 |
| Frases ruins reservadas pelo revisor | 31 de 39 | 39 de 39 |
| Frases legítimas do revisor aceitas | 19 de 32 | 19 de 32 |

**Critério atendido só em parte.** A requisição pedia aceitar os exemplos legítimos então sinalizados; duas frases legítimas sobre a pasta antiga continuam reprovadas. Foi decisão do Arquiteto de Execução: um aviso a mais é preferível a uma regra ruim passar. O Master pode rever.

**Ressalvas:** o ganho é de detecção, não de tolerância; restam nove escapes que o verificador antigo já tinha; "Siga os documentos numerados", sem nomear a pasta, escapa; não verificados `check-sync-back.cjs`, instalação real, instaladores `.ps1` e contradição entre arquivos do mesmo kit.

## 4. O que a revisão pegou antes da entrega

| Requisição | Defeitos (corrigidos ou declarados) |
| --- | --- |
| REQ-126 | A trava dos testes podia ser contornada; duas lacunas nos testes; um caminho do código permitiria pular o formulário de confirmação (nenhum comando atual o usava) |
| REQ-127 | A nota também se perdia gravando no próprio arquivo, ao contrário do que o autor havia medido; faltava um teste; voltar a uma versão já recebida não gerava aviso |
| REQ-128 | Título como "Não homologadas" era lido como histórico; o status de outro lote valia como se fosse do próprio documento; homologação revogada era ignorada; o roteiro manual mandava rodar o `compact` na matriz |
| REQ-129 | A primeira versão passou a aceitar nove frases antes reprovadas; um gerador mostrou 4.678 variações novas escapando. As exceções que causavam isso foram removidas |

## 5. Incidentes e aprendizados

- **Commits durante a onda.** A pedido de Otávio, o Arquiteto Master fez três: `9775a54` (consolidação até a REQ-125, que levou versões parciais da memória desta onda, mas não o código dela), `ca032aa` (um teste da REQ-122) e `8d02ee2` (registro da REQ-130, ainda sem despacho).
- **Recibo novo na inbox real.** Às 15:15:03 entrou `codex-061285de7711.json`, compatível com o coletor automático; o processo que gravou não foi confirmado e nenhum agente encontrou sinal de ter gravado. O índice está correto, com 36 recibos.
- **Programas reais em sonda do revisor.** Ao testar seu isolamento, o revisor chegou a executar `cmd` e `wsl` reais ([log](../raw/active/onda-2212-r3/revisao/r0-t1-sonda-dubles.log)). Nesta máquina, `cmd /c` executa um script do perfil do operador; em testes, usar `cmd /d /c`.
- **Sobras.** Dois processos `git clone` em loopback, do revisor, foram encerrados por ele, que confirmou a autoria. Arquivos temporários da REQ-127 e REQ-128 não foram removidos.

Sugestões para skills, **nenhuma aplicada**:

| Onde | Sugestão |
| --- | --- |
| Coordenação | Avisar os outros agentes, pelo Hub, antes de stage, commit ou deploy que afete todos |
| `project-validation` | Trava de teste que recusa por padrão, atacada também por caminhos indiretos; `cmd /d /c`; guarda de processos em Python; comparação com CLI real sempre opcional |
| `mdd-memory-gardening` e `mdd-workflow` | Simular, ler `items`, escolher com `--only`; conferir os bytes antes de regravar arquivo editado por pessoas |
| `c2f-project-pipeline-and-tasks` | `project:sync-files` sobrescreve arquivos mais novos e pode escrever em servidor não local |
| `c2f-shell-and-windows-traps` | No Git Bash, `PATH` no formato `/c/...`; `grep -c $'\r'` não vê CRLF |
| Kits e verificadores | Não citar o caminho antigo com barra; medir cada exceção nova linha a linha contra a versão anterior |

## 6. Roteiro de testes manuais para Otávio

Executar na ordem, no **PowerShell**. Os passos 1 a 3 não abrem janela; o 2 e o 3 trabalham em cópia na pasta temporária.

**Regras:** não rodar `mdd compact` nem `c2f memory:index` na matriz (o primeiro cria a trava mesmo em simulação); nunca marcar a caixa de confirmação; nunca confirmar deploy, release ou sincronização. Se o resultado for diferente do esperado, **pare naquele passo** e anote o que apareceu.

**1. Verificador (REQ-129).**

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
node scripts/tests/check-agent-rules.cjs
```

Esperado: todas as regras conformes, 0 avisos. Depois, ler o item sobre a pasta antiga em `templates\pt-br\templates\spec-driven-project-claude-kit\CLAUDE.md` e a nota inicial de `templates\pt-br\mdd-boilerplate\memory\02-policy.md`.

**2. Retenção segura (REQ-128), em cópia.** Colar o bloco inteiro:

```powershell
$raiz = "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
$mdd = "$raiz\.venv-mdd\Scripts\mdd.exe"
$copia = Join-Path $env:TEMP ("mdd-retencao-" + (Get-Date -Format "yyyyMMdd-HHmmss"))
New-Item -ItemType Directory $copia | Out-Null
Copy-Item "$raiz\memory" $copia -Recurse
Remove-Item "$copia\memory\.mdd.lock" -ErrorAction SilentlyContinue
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$antes = Get-ChildItem "$copia\memory" -Recurse -File | Get-FileHash
$plano = & $mdd compact --path $copia | ConvertFrom-Json
$plano.items | Where-Object selected | Format-Table path, entry, action, reason
$plano.items | Where-Object { -not $_.selected } | Format-Table path, entry, reason -Wrap
$depois = Get-ChildItem "$copia\memory" -Recurse -File | Get-FileHash
"Arquivos alterados pela simulação: " + @(Compare-Object $antes $depois -Property Path, Hash).Count
& $mdd compact --path $copia --apply --only memory/implementation/batch-106.md
"Código de saída: $LASTEXITCODE; lote ainda na pasta: " + (Test-Path "$copia\memory\implementation\batch-106.md")
```

Esperado: a primeira tabela traz só o REP-021 (se a memória não tiver mudado); a segunda, todos os outros com o motivo; 0 arquivos alterados pela simulação; o último comando **recusa** o BATCH-106 por "Pendencias", com código 1 e o lote ainda na pasta. Pare se algum documento pendente aparecer na primeira tabela.

**3. Recibos do Hub (REQ-127), em cópia.**

```powershell
$raiz = "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
$copia = Join-Path $env:TEMP ("mdd-recibos-" + (Get-Date -Format "yyyyMMdd-HHmmss"))
New-Item -ItemType Directory "$copia\memory\raw" | Out-Null
Copy-Item "$raiz\memory\raw\inbox" "$copia\memory\raw" -Recurse
Add-Content "$copia\memory\raw\inbox\index.md" "`nANOTACAO DE TESTE"
Set-Content "$copia\memory\raw\inbox\teste-manual.json" "{}"
$env:PYTHONPATH = "$raiz\tools\mdd-hub\src"
& "$raiz\.venv-mdd\Scripts\python.exe" -B -c "import sys; from pathlib import Path; from mdd_hub import receipts; r=Path(sys.argv[1]); receipts.update(r, r/'memory'/'raw'/'inbox')" $copia
"Codigo de saida: $LASTEXITCODE"
Select-String -Path "$copia\memory\raw\inbox\index.md" -Pattern "ANOTACAO DE TESTE", "teste-manual"
Remove-Item Env:PYTHONPATH
```

Esperado: código 0 e duas linhas encontradas, o recibo `teste-manual` na lista e a sua anotação preservada no fim.

**4. Painel (REQ-126).** Abrir a versão nova da extensão:

```powershell
code --extensionDevelopmentPath="$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace\vscode-extension" "$env:USERPROFILE\OneDrive\Documentos\Conn2Flow\workspaces\conn2flow.code-workspace"
```

**Na janela aberta, use somente a paleta de comandos** (Ctrl+Shift+P). Não clique em itens da árvore nem em botões do painel: alguns iniciam na hora, inclusive em servidor. Não execute `project:update-all` nem `project:sync-core`.

- 4.1. Procurar `Validar Skills (ai:sync)`. Se o rótulo mostrar "36", a extensão é a antiga: **pare**.
- 4.2. Executar. Esperado: tabela dos kits no terminal, sem janela "Abrir com". Falha por skill ausente é resultado da conferência.
- 4.3. Abrir o Sincronizar Arquivos, conferir origem, destino, tipo e efeito, **não marcar a caixa** e clicar em Cancelar. Esperado: nenhuma tarefa inicia. Se iniciar, encerre o terminal e **pare**.
- 4.4. Abrir de novo e fechar a aba. Esperado: o mesmo.

**5. Dois Cores (REQ-126).** Fechar a janela do passo 4 e abrir outra com duas pastas vazias de teste:

```powershell
$t = Join-Path $env:TEMP 'c2f-dois-cores'
foreach ($n in 'a','b') { New-Item -ItemType Directory -Force "$t\$n\conn2flow\cli", "$t\$n\projeto" | Out-Null; New-Item -ItemType File -Force "$t\$n\conn2flow\cli\c2f.php" | Out-Null }
code --new-window --extensionDevelopmentPath="$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace\vscode-extension" "$t\a\projeto" "$t\b\projeto"
```

Confiar no workspace e executar pela paleta `Verificar Permissão de Release`. Esperado: recusa que cita os dois caminhos. Fechar a janela.

As cópias criadas nos passos 2, 3 e 5 ficam na pasta temporária (`%TEMP%`, nomes `mdd-retencao-*`, `mdd-recibos-*` e `c2f-dois-cores`) e podem ser apagadas depois.

## 7. Integridade e commit futuro

**Estado inicial:** main em `b33b93d2edf2c16366c0f880afcc45d2bed1dbc4`, stage e stash vazios, 1425 entradas em `git status -uall`, 15 exclusões pendentes, 3845 arquivos na [fotografia](../raw/active/onda-2212-r3/coordenacao/manifest-sha256.txt). Depois dos commits citados, o HEAD é `8d02ee2`.

> Nota de 24/12/2026 (REQ-143): `memory/raw/active/onda-2212-r3/coordenacao/manifest-sha256.txt` saiu do versionamento público por confirmação de Otávio (DEC-008). O link acima não abre no GitHub: o arquivo permanece só na cópia local. SHA-256 do conteúdo guardado no Git (fim de linha LF): `9c0f3e3f0ebf55e6ed53fed5e0a07a6cf07702cb4dabb57b4f836c9cd636b458`. O que provava: fotografia inicial da árvore, com o SHA-256 de 3.845 arquivos.

**Conferência final**, em 22/12/2026 às 18:20 ([roteiro](../raw/active/onda-2212-r3/coordenacao/conferencia-final.py), [log](../raw/active/onda-2212-r3/coordenacao/conferencia-final-r1-t1.log), [repetição](../raw/active/onda-2212-r3/coordenacao/conferencia-final-r2-t1.log)):

| Item | Resultado |
| --- | --- |
| Nada sumiu | Os 3845 arquivos da fotografia existem; as 15 exclusões que já estavam pendentes continuam iguais |
| Git | HEAD `8d02ee2`, branch main, stage e stash vazios; os três commits são os citados na seção 5 |
| Links dos documentos da onda | 268 em 16 documentos. O único apontado como quebrado é um exemplo de texto entre crases no lote 130 (`[ ](x.md)`), não um link; o roteiro foi corrigido para ignorar esses trechos. Na repetição, 269 links e nenhum quebrado, sem outra diferença |
| Inbox | Os recibos anteriores estão inalterados; 36 recibos, todos no índice; um recibo novo (seção 5) |

Mudanças desde a fotografia, agrupadas pelo caminho: 95 da REQ-126, 134 das REQ-127 e REQ-128, 129 da REQ-129, 463 da revisão, 16 da coordenação, 2 da inbox, 2 de commit do Master e **13 fora das frentes da onda**:

- `memory/backlog/`: `ARCH-024-rede-mcp.md`, `BACKLOG-INDEX.md`, `index.md`.
- `memory/human-requests/`: `coordenacao-mcp/` (4 arquivos) e `infra-agentes/` (`index.md`, `req-130.md`).
- `memory/implementation/coordenacao-mcp/` (3 arquivos).
- `memory/raw/archive/watcher-state/codex.json`.

Os doze primeiros foram gravados entre 14:09:35 e 14:09:56 e correspondem à próxima sequência anunciada no topo do `CURRENT.md` (REQ-130 a REQ-132), compatível com o trabalho do Master. O `codex.json` foi gravado às 15:15:03, no mesmo segundo do recibo novo, compatível com o coletor. Nada disso foi alterado pela onda nesta conferência.

**Satélites.** Não há fotografia inicial deles, então só se vê o que mudou desde o início, sem provar autoria. `conn2flow`: 14 arquivos modificados, todos em `memory/`, e 4 commits de Otávio sobre temas do painel. `conn2flow-site`: 193 arquivos modificados em `gestor/`, `gestor-distribuido/`, `tests/` e `memory/`. Nenhum dos dois teve arquivo de kit ou skill modificado, nem exclusão. Os outros seis não tiveram mudança. A onda não tinha autorização nem tarefa de escrita em satélites; os dados indicam trabalho paralelo, sem prova.

**Não coberto:** arquivos ignorados pelo git, arquivos criados e apagados durante a onda e a autoria real de cada mudança (o dono é deduzido pelo caminho).

**Commit futuro**, por caminhos explícitos e só a pedido:

| Requisição | Arquivos |
| --- | --- |
| REQ-126 | `vscode-extension/` (CHANGELOG, manifestos, `src/`, `out/`, `test/`), `docs/en/VSCODE-DEV-TOOLS-PANEL-GUIDE.md`, `docs/pt-br/GUIA-PAINEL-DEV-TOOLS-VSCODE.md` |
| REQ-127 | Em `tools/mdd-hub/`: `src/mdd_hub/{receipts,evolution,storage}.py`, `tests/test_receipts.py` |
| REQ-128 | Em `tools/mdd-client/`: `src/mdd_client/{retention,memory,cli,mcp_server}.py`, `tests/` (`test_retention`, `test_compact`, `test_edge_cases`, `test_indexer`, `test_init`, `test_receipts_index`, `test_req_preflight`); `tools/README.md`; os dois guias do ecossistema Python em `docs/` |
| REQ-129 | `scripts/tests/check-agent-rules.cjs`, `scripts/tests/fixtures/agent-rules/req129/`; em `templates/{pt-br,en}/`, o `CLAUDE.md` e o `.claude/rules/sdd.md` do kit spec-driven Claude e o `mdd-boilerplate/memory/02-policy.md` |

Entram também a memória e as evidências da onda e este relatório.

**Coordenação:** implementadores A (Opus 5.6 Medium, REQ-126), B (Opus 5.6 Medium, REQ-127 e REQ-128) e C (Sonnet 5.6 Medium, REQ-129); revisor D (Opus 5.6 Medium). Um responsável por arquivo, sem delegação recursiva.

## 8. Homologação por requisição

Exclusivamente de Otávio.

| Requisição | Passos do roteiro | Situação |
| --- | --- | --- |
| REQ-126 · painel | 4 e 5 | Pendente |
| REQ-127 · recibos | 3 | Pendente |
| REQ-128 · retenção | 2 | Pendente |
| REQ-129 · kits e verificador | 1 | Pendente |
