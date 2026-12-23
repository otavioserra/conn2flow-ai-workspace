---
id: "REP-035"
title: "Onda 5 · Confirmação no painel e notas preservadas na inbox"
status: "ready-for-review"
date: "2026-12-23"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Retorno das REQ-133 e REQ-134: confirmação no painel VS Code e notas preservadas no índice da inbox. Falta a homologação de Otávio."
summary_medium: "Retorno consolidado das REQ-133 e REQ-134 ao Arquiteto Master.\nO painel VS Code pede confirmação antes de gravar em um ambiente, e o Client deixa de apagar notas escritas ao mesmo tempo no índice da inbox.\nFalta a homologação de Otávio. O painel instalado só muda com um pacote novo."
request: "REQ-133, REQ-134"
batch: "BATCH-135, BATCH-136"
---

# Onda 5 · Confirmação no painel e notas preservadas na inbox

Projeto conn2flow-ai-workspace, branch main, topologia dupla com revisor independente, autonomia autonomo_monitorado, categoria B. Execução em 23/12/2026, a partir de `0c704cb`.

Links: [guia da onda](../human-requests/melhorias-p0/README.md) · lotes [135](../implementation/melhorias-p0/batch-135.md) e [136](../implementation/melhorias-p0/batch-136.md)

## 1. Resultado

As duas requisições estão publicadas, com parecer favorável da revisão independente, e a **CI Python está verde nos quatro ambientes**. A CI não cobre a REQ-133. Falta a homologação de Otávio.

| Requisição | O que passa a valer | Parecer da revisão |
| --- | --- | --- |
| [REQ-133](../human-requests/melhorias-p0/req-133.md) · painel VS Code | Os comandos do painel que gravam em um projeto, no Core ou nos repositórios mostram o destino e só começam com a caixa marcada. Servidor não marcado como local recebe um alerta | Favorável com ressalvas, sem impeditivos, na rodada 2 |
| [REQ-134](../human-requests/melhorias-p0/req-134.md) · Client, `.gitignore` e CI | O `mdd` deixa de apagar notas escritas no índice da inbox enquanto ele o atualiza. Travas e estado local saem do `git status`. Uma falha na CI não cancela mais os outros ambientes | Favorável na rodada 2, sem impeditivos |

**A proteção ainda não chegou ao painel que Otávio usa.** A extensão instalada é a 1.2.4, anterior a esta onda: nela, "Atualizar Projeto Alvo" e "Sincronizar Core → Projeto" ainda começam com um clique. Só um pacote novo, instalado, muda isso (decisão 1).

| Fechamento | Situação |
| --- | --- |
| Commit da REQ-133 | `bb41a01`, 38 arquivos |
| Commit da REQ-134 | `20ab20a`, 9 arquivos |
| Commit dos documentos da Onda 6 | `4b28bd1`, 13 arquivos, só preparação. Vai no mesmo push do commit de fechamento |
| Publicação em `origin/main` | Código em `20ab20a`, sem push forçado |
| CI Python, quatro ambientes | Verde em `20ab20a`: [CI 51345381904](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51345381904) |
| Commit de fechamento | Só memória, incluindo este relatório, por isso não dispara a CI. O hash vai na mensagem ao Master |

## 2. Decisões pedidas

### Para Otávio

1. **Gerar e instalar um pacote novo da extensão?** **Recomendo** que sim, depois que os passos 1 a 3 do roteiro derem certo. Até lá, confira o projeto antes de clicar no painel instalado.
2. **Homologar as duas requisições**, pelo uso (seções 6 e 7).

### Para o Master

1. **Índice zerado por outro programa.** Se um programa esvazia o arquivo antes de regravar e o `mdd` ou o Hub Python lê nesse instante, todo o texto humano do índice pode se perder. O defeito já existia. No Client ficou bem mais raro, mas não acabou. **Recomendo** uma requisição própria que mude Client e Hub juntos.
2. **Recusa no próprio Core.** O painel agora confirma, mas quem chama o Core por fora dele continua sem proteção. **Recomendo** que o Core recuse destino não local sem `--confirmar-remoto`, como já pedia o [REP-033](REP-033-onda-2212-r3-painel-recibos-retencao-e-kits.md).
3. **Suíte da extensão na CI.** A CI só cobre Python, então a REQ-133 tem apenas prova local, no Windows. **Recomendo** tratar junto com a [FEAT-036](../backlog/FEAT-036-suite-mcp-hub-ci-multiplataforma.md), que faz o mesmo para o `mcp-hub`.
4. **Regra do `.gitignore` para `memory/raw/active/ai-watch/`.** Como pedida, ela oculta também `sources.yml` e 11 pareceres, nenhum versionado. **Recomendo** manter a regra e abrir exceção só para o que deva ser público.
5. **`mdd compact` e o índice da inbox.** Ao reparar um link nesse índice, o comando ainda deixa um intervalo maior para perder uma nota. **Recomendo** incluir na requisição do item 1.
6. **Teto de `memory/reports/`.** A pasta tem mais relatórios que os 10 da política. Nada foi movido (DEC-136). **Recomendo** arquivar só os homologados, em lote próprio.

## 3. Por requisição

### REQ-133 · Painel VS Code

**Pedem confirmação agora:** atualizar projeto, sincronizar Core → projeto, atualizar o Core, reconstruir CSS, distribuir skills para os repositórios e sincronizar skills remotas pelo botão. Deploy e sincronização de arquivos já pediam. O deploy passou a mostrar o site de destino.

- O formulário mostra o destino e o efeito e, quando se aplica, a origem, o transporte e o modo manutenção. Cancelar, fechar a aba ou não marcar a caixa não inicia nada.
- O painel relê o destino depois da confirmação. Se ele mudou, recusa.
- **Projeto fora do `environment.json` não inicia mais deploy nem atualização.** O revisor considerou a proteção cabível, porque o Core já parava nesse caso.

| Decisão da coordenação | Motivo ou efeito |
| --- | --- |
| Em SSH, só `"local": true`, sem aspas, conta como local. Qualquer outro valor recebe o alerta | Na dúvida, avisar |
| `--confirmar-remoto` nunca vai para servidor remoto | O Core recusa CSS e assets depois de já ter gravado arquivos e banco, e a atualização fica incompleta. O formulário avisa antes. Com `"true"` em texto, o Core aceita essas etapas |
| Reconstruir CSS confirma; compilar recursos não | Compilar só altera arquivos do Core neste computador |
| Skills remotas em modo `auto` não confirmam; o clique manual confirma | Ligar a opção já é a autorização |

**Provas:** 416 testes, 414 aprovados, 0 falhas e 2 pulados, sem processo externo indevido. Antes da onda eram 394. As 33 mutações foram detectadas. Em cópia, o revisor passou 204 de 204 casos próprios e detectou 38 de 39 mutações.

**Ressalvas** ([detalhe no lote 135](../implementation/melhorias-p0/batch-135.md)):

- Sem prova em janela real do VS Code, nem em Linux e macOS. O roteiro cobre a janela real no Windows.
- As regras de destino foram copiadas da leitura do Core. Se o Core mudar, o painel precisa ser revisto.
- A lista de repositórios da distribuição de skills é lida do script. Formas incomuns de escrevê-lo passam sem recusa e podem deixar a lista errada. O script atual não usa nenhuma.
- Falta teste da pasta em que a distribuição de skills roda, sem efeito prático hoje.
- Entre a última conferência do painel e a leitura feita pelo Core há um intervalo sem controle.

### REQ-134 · Client, `.gitignore` e CI

Antes de trocar o índice da inbox, o Client confere se alguém o alterou. Se alterou, recomeça a partir do texto novo. As regras de reconhecimento de recibos da REQ-130 não mudaram, e nada foi alterado no Hub.

| Notas perdidas, só o Client gravando o índice | Windows | Linux |
| --- | --- | --- |
| Código anterior | 2.797 de 13.500 | 10.345 de 13.500 |
| Rodada 1 | 0 de 13.500 | 0 de 13.500 |
| Rodada 2 | 1 de 8.100 | 0 de 8.100 |

O revisor investigou a perda da rodada 2: é o intervalo residual descrito nas ressalvas, não uma regressão. No ensaio dele, as 19 perdas medidas caíram entre a última conferência e a troca do arquivo.

**Decisão da coordenação:** se o índice não para de mudar, o Client avisa e termina com sucesso, sem sobrescrever a nota. O Hub, no mesmo caso, dá erro. No Client, um erro faria `mdd meta set` desfazer a alteração do documento.

**Provas:** na [CI 51345381904](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51345381904), Ruff e smoke aprovados nos quatro ambientes. Antes dela, a suíte também passou em prova local no Windows e em Linux com Python 3.13. Foram 17 de 17 mutações detectadas. O revisor detectou outras 20 de 20, não perdeu nota em 26 de 26 intercalações forçadas e não achou divergência com o Hub.

| CI em `20ab20a` | Testes | Cobertura |
| --- | --- | --- |
| Ubuntu, Python 3.11 | 1.044 aprovados, 0 falhas, 4 pulados | 96,14% |
| Ubuntu, Python 3.12 | 1.045 aprovados, 0 falhas, 3 pulados | 96,14% |
| Windows, Python 3.11 | 1.047 aprovados, 0 falhas, 1 pulado | 96,29% |
| Windows, Python 3.12 | 1.048 aprovados, 0 falhas | 96,29% |

**Ressalvas** ([detalhe no lote 136](../implementation/melhorias-p0/batch-136.md)):

- A perda não chegou a zero: uma gravação externa no instante da troca, em geral de 0,2 a 1,4 ms no Windows, ainda some sem aviso.
- Com o Hub gravando junto ainda há perdas, inclusive com ele sozinho: 18 em 900 notas no Windows.
- Ao desfazer, `mdd meta set` não insiste se o próprio documento estiver em uso. Nenhum texto se perde, mas o comando termina com erro e o documento pode ficar com o status novo.
- Com milhares de recibos e disputa contínua, o comando pode levar minutos, e outro `mdd` responde que a trava está em uso.

## 4. O que a revisão pegou

Nenhum achado foi impeditivo. Os da rodada 1, abaixo, foram corrigidos.

| Requisição | Achado | Correção |
| --- | --- | --- |
| REQ-133 | **M1:** o formulário de reconstruir CSS mostrava destino e recusa errados | Mostra a pasta do `.env` que define o banco e avisa quando o Core vai recusar |
| REQ-133 | **M2:** a lista de repositórios da distribuição de skills podia sair incompleta | Entrada não reconhecida na lista faz o painel recusar, com o limite descrito na seção 3 |
| REQ-133 | **B1 a B3:** texto do projeto digitado, aviso de CSS em pasta local e ordem de uma escolha interna | Textos corrigidos, aviso acrescentado e escolha removida |
| REQ-134 | **B1:** `mdd meta set` falhava no primeiro acesso negado ao índice | Insiste, como as outras rotas |
| REQ-134 | **B2:** três mutações passavam sem ser detectadas | Testes novos |
| REQ-134 | **B3:** o tempo de espera declarado só valia para pastas pequenas | Texto corrigido |

Reconferência da REQ-133: correções aceitas na rodada 2, com três ressalvas menores, tratadas só em texto. Reconferência da REQ-134: B1 a B3 aceitos na rodada 2, com uma ressalva nova, sobre `mdd meta set` (seção 3).

## 5. Execução

- **Fase 0:** base `0c704cb`. Contagem inicial da árvore: 7 arquivos modificados, 15 exclusões `sdd-*` e 34 entradas não rastreadas. Fora de `memory/`, só essas exclusões.
- **Segundo revisor.** Um segundo revisor independente (D2) auditou a REQ-134, para não esperar a REQ-133.
- **Pausa.** Otávio pediu uma pausa durante a execução. Nenhum trabalho se perdeu, e as verificações interrompidas foram refeitas.
- **Onda 6.** O Master a preparou nesta mesma árvore durante a execução. Os documentos estão em commit próprio, `4b28bd1`. A execução segue em pausa até `GO ONDA 6`.
- **Ficaram fora:** `memory/raw/` bruto e as 15 exclusões `sdd-*`, já aprovadas na [DEC-006](../decisions/DECISION-LOG.md) e reservadas à Onda 6.
- **Equipe:** Opus 5.6 Medium em coordenação, implementação e revisão; Sonnet 5.6 Medium no levantamento Git.

## 6. Roteiro de testes manuais para Otávio

Os passos 1 a 3 abrem uma janela de teste com o painel novo, sem gerar nem instalar pacote. Este modo de abrir ainda não foi ensaiado nesta onda. **Em nenhum passo marque a caixa ou clique em Executar.** Se algo sair diferente do esperado, pare e anote.

**1. Abrir a janela de teste (REQ-133).** Feche antes a janela do VS Code que estiver com a pasta `conn2flow` aberta. No PowerShell:

```powershell
$git = "$env:USERPROFILE\OneDrive\Documentos\GIT"
code --new-window --extensionDevelopmentPath="$git\conn2flow-ai-workspace\vscode-extension" "$git\conn2flow"
```

Esperado: uma janela com "Host de Desenvolvimento da Extensão" (ou "Extension Development Host") no título. **Sem esse título, pare:** é o painel antigo, que executa com um clique.

**2. Confirmar que é o painel novo (REQ-133).** No painel Conn2Flow, em "Projetos & Ambiente de Testes", clique em **Deploy de Outro Projeto…** e escolha um projeto. Esperado: um formulário com **Origem**, **Destino** e **Transporte**. Clique em **Cancelar**. Se aparecerem só "Alvo" e "Comando", é o painel antigo: cancele e pare aqui.

**3. Cancelar uma atualização (REQ-133).** Clique em **Atualizar Outro Projeto…** e escolha um projeto que use servidor SSH sem `"local": true`.

- Esperado: **ATENÇÃO: ALVO REMOTO** no alto, o servidor de destino e o aviso de modo manutenção.
- Clique em **Cancelar**. Repita e, desta vez, feche a aba. Nos dois casos, nenhum terminal ou tarefa começa.

**4. Notas da inbox (REQ-134).** Usa pastas temporárias e leva cerca de meio minuto.

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
& .\.venv-mdd\Scripts\python.exe -B -m pytest -q -p no:cacheprovider tools\mdd-client\tests\test_receipts_index.py tools\mdd-hub\tests\test_receipts.py
```

Esperado: `337 passed`, sem falhas.

**5. CI (REQ-134).** Abrir a [CI 51345381904](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51345381904). Esperado: os quatro jobs verdes.

## 7. Homologação por requisição

Exclusivamente de Otávio.

| Requisição | Passos do roteiro | Situação |
| --- | --- | --- |
| REQ-133 · painel VS Code | 1 a 3 | Pendente |
| REQ-134 · Client, `.gitignore` e CI | 4 e 5 | Pendente |
