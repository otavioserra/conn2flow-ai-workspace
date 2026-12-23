---
id: "REP-037"
title: "Onda 7 · Notas da inbox protegidas, CI Node/TS e pacote 1.2.5 da extensão"
status: "ready-for-review"
date: "2026-12-23"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Retorno das REQ-136, REQ-137 e REQ-138: proteção da inbox, CI Node/TS e pacote 1.2.5 pronto para instalar. Falta a homologação de Otávio."
summary_medium: "Retorno consolidado das REQ-136, REQ-137 e REQ-138 ao Arquiteto Master.\nClient e Hub Python esperam um índice da inbox zerado voltar, a CI passa a testar Hub e extensão, e o pacote 1.2.5 está pronto.\nFaltam a instalação do pacote e a homologação, ambas de Otávio."
request: "REQ-136, REQ-137, REQ-138"
batch: "BATCH-138, BATCH-139, BATCH-140"
---

# Onda 7 · Notas da inbox, CI Node/TS e pacote 1.2.5

Projeto conn2flow-ai-workspace, branch main, topologia dupla com revisão independente, autonomia autonomo_monitorado, categoria B. Execução em 23/12/2026, a partir de `46a2ec3`.

Links: [guia da onda](../human-requests/onda-7-blindagem-ci-vsix/README.md) · lotes [138](../implementation/onda-7-blindagem-ci-vsix/batch-138.md), [139](../implementation/onda-7-blindagem-ci-vsix/batch-139.md) e [140](../implementation/onda-7-blindagem-ci-vsix/batch-140.md)

## 1. Resultado

As três requisições estão publicadas em `origin/main`, com pareceres favoráveis e **as duas CIs verdes**. A CI Node/TS reprovou na estreia, em dois dos seis jobs, e passou depois da correção (seção 4). Falta a homologação de Otávio.

**O pacote 1.2.5 está pronto, mas não instalado:** o painel em uso continua na 1.2.4, em que atualizar projeto e sincronizar o Core começam com um clique. O comando de instalação está na seção 5.

| Requisição | O que passa a valer | Parecer da revisão |
| --- | --- | --- |
| [REQ-136](../human-requests/onda-7-blindagem-ci-vsix/req-136.md) · Client e Hub Python | Se outro programa esvazia o índice da inbox para regravá-lo, o `mdd` e o Hub esperam o texto voltar, em vez de apagar as notas | Favorável na rodada 2 |
| [REQ-137](../human-requests/onda-7-blindagem-ci-vsix/req-137.md) · CI Node/TS | Hub, extensão e verificadores são testados em Ubuntu e Windows quando mudam | Favorável com ressalvas nas duas rodadas |
| [REQ-138](../human-requests/onda-7-blindagem-ci-vsix/req-138.md) · Pacote 1.2.5 | O pacote traz as confirmações da REQ-133 | Favorável com ressalvas |

| Fechamento | Situação |
| --- | --- |
| Commit do preparo da onda | `69fd72c` |
| Commit da REQ-136 | `17b2b75` |
| Commit da REQ-137 | `b86362a` |
| Correção da CI Node | `c223fc6` |
| Commit da REQ-138 | `59f9b88` |
| Commit de fechamento | Só memória, incluindo este relatório. O hash vai na mensagem ao Master |
| CI Python, quatro ambientes | Verde em `17b2b75`, na primeira tentativa: [CI 51404880270](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51404880270) |
| CI Node/TS, Ubuntu e Windows | Reprovada na estreia, em `17b2b75`: [CI 51404880238](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51404880238). Verde em `c223fc6`, 6 de 6 jobs: [CI 51417382890](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51417382890) |

## 2. Decisões pedidas

### Para Otávio

1. **Instalar o pacote 1.2.5?** **Recomendo** que sim (seção 5, passo 1). Até lá, confira o projeto antes de clicar no painel.
2. **Apagar os temporários dos testes?** Não têm trabalho único. **Recomendo** apagar:
   - no Windows, `D:\c2f-onda7-b`, `D:\revD-137`, `D:\revD2-138` e `D:\revE-137`;
   - no WSL, `~/onda7-b`, `~/revD-137`, `~/revD2-138`, `~/revE-137`, `/tmp/revE-tt` e `/tmp/revE-o`;
   - a imagem Docker `python:3.11-slim`, se nenhum outro projeto a usar.
3. **Homologar as três requisições**, pelo uso (seções 5 e 6).

### Para o Master

1. **Abrir requisição para o Hub no Windows?** Aprovar uma tarefa ou responder a um desafio pode falhar se outro programa estiver com o arquivo aberto (seção 4). **Recomendo** que sim, com prioridade: a CI está verde agora, mas o defeito continua e pode reprová-la.
   - Na fila de tarefas, com 6 processos concorrentes, 11 de 600 rodadas tiveram erro. Uma reivindicação legítima pode falhar e deixar um `.tmp`; nunca houve dois vencedores.
   - Há um diff pronto no [lote 139](../implementation/onda-7-blindagem-ci-vsix/batch-139.md): em clone, 0 erros em 900 rodadas. Ele cobre só `taskQueue.ts` e não passou pela suíte completa.
2. **Abrir requisição para o catálogo de ações (`tools/devtools-catalog`)?** Ele só reconhece a versão 1.2.4 da extensão. **Recomendo** que sim, incluindo as 2 falhas antigas da suíte. Até lá, não regenerar o catálogo.
3. **Abrir requisição para o índice da inbox lido pela metade?** Se o `mdd` lê o índice inteiro e, na conferência seguinte, encontra só metade do texto, ele aceita a metade, sem aviso no Client. **Recomendo** que sim, mas não há correção simples:
   - exigir sempre duas leituras iguais só ajuda se o outro programa terminar em até cerca de 50 ms;
   - essa mudança quebra 19 testes, vários porque fixam o número de pausas.

   O defeito já existia: a regra nova só acrescenta espera, e o código anterior aceitava a metade na hora. Essa conclusão vem da lógica, não das medições, feitas só com o Client, em Linux com Python 3.11 e um escritor propositalmente lento. Com a metade mantida por 10 ms, de 40 notas gravadas, o código anterior não perdeu nenhuma em uma rodada, e o novo perdeu 0 e 11 em duas.
4. **Atualizar `README.md` e `README-PT-BR.md`?** As linhas 11 e 46 citam a 1.2.4, e a 46 manda instalar esse pacote. **Recomendo** corrigir. O `.vsix` não vai para o Git, então quem clona o repositório não o recebe; a instrução precisa dizer onde obtê-lo.
5. **Fazer seis ajustes pequenos na CI Node e nos verificadores?** **Recomendo** juntá-los em um lote:
   - incluir `tools/**` nos caminhos que a disparam, porque ela usa o `mdd` dessa pasta;
   - trocar as actions `v4` e `v5`, que miram o Node 20, obsoleto;
   - corrigir `vscode-extension/test/memoryScope.test.cjs:27` com `fs.realpathSync.native`. Hoje o workflow contorna o problema;
   - limitar a última espera sem prazo do ensaio de avisos Git, que só ocorre no Linux se o Hub congelar (M1);
   - corrigir a mensagem de erro que engana quando o Hub morre durante o `join` (B1);
   - esconder o nome de usuário nos dois casos em que o verificador de caminhos ainda o mostra, só na saída local (B2).

## 3. Por requisição

### REQ-136 · Client e Hub Python

- **Índice esvaziado:** Client e Hub esperam até cerca de 2 s. Se o texto volta, as notas ficam. Se não volta, o índice é refeito, com aviso se havia notas.
- **`mdd compact`:** repara os links da inbox sem perder uma nota que chegue ao mesmo tempo.
- **`mdd feedback submit`:** recusa um link de pasta dentro da caixa antes de gravar. Antes gravava, dava erro e duplicava ao repetir.
- **Banco do `mdd`:** não reindexa mais o mesmo documento por causa de um link de pasta dentro de `memory/`.

| Prova final (Windows, Python 3.12.4) | Resultado |
| --- | --- |
| Suíte completa | 1.113 aprovados, 0 falhas, 96,45% de cobertura |
| Ruff e `verify_mdd.py` | Aprovados |
| Proteções retiradas uma a uma | 24 de 24 detectadas pelos testes |

| Notas perdidas no ensaio da rodada 1, no Windows | Antes | Agora |
| --- | --- | --- |
| Só o Client | 0 | 0 |
| Só o Hub | 247 | 0 |
| Client e Hub | 200 | 0 |

No ensaio do revisor, o Client sozinho também perdia notas no código anterior, em 1 de 6 repetições; no novo, não perdeu nenhuma. O ensaio do executor não foi repetido na rodada 2, porque o comportamento do código não mudou.

| CI em `17b2b75` | Testes | Cobertura |
| --- | --- | --- |
| Ubuntu, Python 3.11 | 1.109 aprovados, 0 falhas, 4 pulados | 96,30% |
| Ubuntu, Python 3.12 | 1.110 aprovados, 0 falhas, 3 pulados | 96,30% |
| Windows, Python 3.11 | 1.112 aprovados, 0 falhas, 1 pulado | 96,45% |
| Windows, Python 3.12 | 1.113 aprovados, 0 falhas | 96,45% |

**Ressalvas** ([detalhe no lote 138](../implementation/onda-7-blindagem-ci-vsix/batch-138.md)):

- Se o arquivo fica vazio por mais de 2 s, o índice é refeito, e o que o outro programa gravar depois pode se perder.
- Se o índice é lido pela metade, sem passar por vazio, a outra metade pode se perder (Master, decisão 3).
- Se `mdd compact` for desfeito logo depois de chegar uma nota, a nota fica, mas um link pode continuar apontando para `archive/`. O comando avisa para conferir à mão.
- Conteúdo que `memory/` alcança só por um link de pasta para fora dela deixa de ser indexado no banco, como já ocorria em `mdd index`.
- Uma gravação externa no instante exato da troca do arquivo ainda some sem aviso, como já registrado na [Onda 5](REP-035-onda-5-melhorias-p0.md).

### REQ-137 · CI Node/TS

O novo `.github/workflows/node-ci.yml` tem três jobs independentes, cada um em Ubuntu e Windows com Node 22. Também pode ser acionado à mão. Um `.gitattributes` corrige o teste que falhava no Windows por causa do fim de linha. Nenhum teste foi pulado ou enfraquecido.

| Prova local, em clone limpo (aprovados/falhas/pulados) | Windows | Linux |
| --- | --- | --- |
| Hub, executor, após a correção | 218 / 0 / 0 | 216 / 0 / 2 |
| Hub, revisor, antes da correção | Falha em 11 de 12 rodadas (seção 4) | 216 / 0 / 2 |
| Extensão | 413 / 0 / 3 | 411 / 0 / 5 |
| Testes do verificador de caminhos, após a correção | 18 / 0 / 0 | 18 / 0 / 0 |
| Verificador de regras | Aprovado | Aprovado |

Antes da correção, Hub e extensão foram testados também pelo D2 com o `mdd` da REQ-136. A extensão e o Hub no Linux repetiram os números acima. No Windows, o Hub teve 217 de 218, com a falha conhecida de arquivo em uso, em `challenges.test.cjs:258`.

Na CI final, os números foram os mesmos: Hub 218 e 216, extensão 413 e 411, verificador 18 e 18, sem falhas.

**Ressalva:** três testes da extensão não rodam na CI em nenhum sistema. Dois dependem do Core e um, de shells reais.

Os testes pulados dependem do outro sistema operacional ou do Core vizinho, ou já eram pulados antes ([lista no lote 139](../implementation/onda-7-blindagem-ci-vsix/batch-139.md)).

### REQ-138 · Pacote 1.2.5

- **Arquivo:** `vscode-extension/conn2flow-tools-1.2.5.vsix`, 294.271 bytes. Só existe no computador de Otávio.
- **SHA-256:** `cdaa9594c8776b1524189fcac5ffde422639c1a955fd189d47f3c9557ea010c1`
- **Provas:** 416 testes, 414 aprovados, 0 falhas e 2 pulados. O revisor refez o build, com resultado idêntico, e exercitou as confirmações no pacote extraído.
- **Conteúdo:** sem nome de usuário, segredos, testes ou temporários. Os pacotes antigos estão intactos.

**Ressalvas** ([detalhe no lote 140](../implementation/onda-7-blindagem-ci-vsix/batch-140.md)):

- O pacote ainda não foi aberto em uma janela real do VS Code. Instalar e voltar à 1.2.4 também não foram ensaiados.
- Se a extensão mudar, o pacote precisa ser gerado e auditado de novo.

## 4. O que a revisão pegou

| Requisição | Achado | Situação |
| --- | --- | --- |
| REQ-136 | **A1, médio:** o índice lido pela metade é aceito | Aberto, sem mudança; Master, decisão 3 |
| REQ-136 | **A2, baixo:** `mdd compact` desfeito pode deixar um link para `archive/` | Declarado como ressalva |
| REQ-136 | **A3, baixo:** a descrição de uma função do banco estava errada | Corrigido |
| REQ-136 | **A4, baixo:** cinco proteções podiam ser retiradas sem nenhum teste falhar | Corrigido, com cinco testes novos |
| REQ-137 | **Alto, antigo e fora do lote:** o Hub não tenta de novo quando o arquivo está em uso | Aberto; Master, decisão 1 |
| REQ-137 | **M1, médio:** resta uma espera sem limite no ensaio, só no Linux | Aberto; Master, decisão 5 |
| REQ-137 | **B1 e B2, baixos:** mensagem de erro que engana e nome de usuário visível na saída local do verificador | Abertos; Master, decisão 5 |
| REQ-137 | **B3, baixo:** o limite por arquivo não alcança um processo neto no Linux | Limite conhecido; vale o prazo de 20 minutos do job |
| REQ-138 | **Médio:** o catálogo de ações ficou desatualizado com a 1.2.5 | Aberto; Master, decisão 2 |
| REQ-138 | **Baixo:** os README da raiz citam a 1.2.4 | Aberto; Master, decisão 4 |

A revisão da REQ-136 foi favorável com ressalvas na rodada 1 e favorável na rodada 2.

**Primeira CI Node/TS.** Quatro jobs passaram e dois falharam:

| Job | O que houve | Correção |
| --- | --- | --- |
| Verificadores, Ubuntu | 16 de 17. O verificador de caminhos apagava a palavra "runner" do próprio aviso, porque a conta da CI tem esse nome | Só apaga o nome em valores vindos de fora. Um teste novo |
| Hub, Windows | Travou até o limite de 20 minutos. Um teste esperava para sempre se um processo do ensaio morresse | O teste agora falha em 1 s, e cada arquivo de teste tem limite de 4 minutos |

- A tentativa 2, só do Hub no Windows, passou com 218 de 218. Foi pedida para medir a intermitência.
- **O motivo da morte do processo no runner não foi provado.** O travamento não se repetiu em 42 execuções do ensaio e 12 da suíte. Se voltar, a CI encerra o arquivo e, em geral, diz onde parou; a exceção é o caso M1.
- O verificador de caminhos e seu teste estavam fora da lista de arquivos da REQ. A coordenação os incluiu porque o aceite exige a suíte verde no Ubuntu.

**Hub no Windows.** Seis pontos de `mcp-hub/src` trocam o arquivo uma única vez e falham com `EPERM` se outro programa o estiver usando. Com novas tentativas, aplicadas só na cópia do revisor, 3 de 3 rodadas passaram. Na revisão da rodada 2, o defeito reapareceu no computador local em 4 de 5 rodadas; com novas tentativas, em cópia, 2 de 2 passaram. A causa provável é o antivírus ou o indexador, mas não foi identificada. Uma das falhas, no teste "limite total" de `signalListener.test.cjs`, não mostrou `EPERM` e não foi investigada. Os pontos exatos estão no [lote 139](../implementation/onda-7-blindagem-ci-vsix/batch-139.md).

**Regra para a CI:** se o Windows falhar por esse `EPERM`, repetir só o job e registrar todas as tentativas.

**Catálogo de ações.** Com a 1.2.5, as falhas da suíte dele passam de 2 para 4, e `npm run check` passa de 15 para 0 ações disponíveis. Nenhuma CI cobre isso. A coordenação não corrigiu porque o campo `reviewedFor` atesta uma revisão feita por pessoa e a pasta está fora do escopo.

**Sessão concorrente:** durante o fechamento, outra sessão de arquiteto editou `memory/` e publicou o commit `030299b`; nada dela foi alterado nem revertido.

**Equipe:** Opus 5.6 Medium em coordenação, implementação e revisão; Sonnet 5.6 Medium no Git. Foram três revisores independentes: D nas REQs 137 e 138, D2 na 136 e E na rodada 2 da 137.

## 5. Roteiro de testes manuais para Otávio

**Nos passos 2 e 3, nunca marque a caixa nem clique em Executar.** Se algo sair diferente do esperado, pare e anote.

**1. Instalar o pacote (REQ-138).** No PowerShell:

```powershell
$ext = "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace\vscode-extension"
code --install-extension "$ext\conn2flow-tools-1.2.5.vsix" --force
code --list-extensions --show-versions | Select-String conn2flow-tools
```

Esperado: `conn2flow.conn2flow-tools@1.2.5`. Depois, em **cada** janela aberta do VS Code, `Ctrl+Shift+P` → **Developer: Reload Window** (Desenvolvedor: Recarregar Janela). Sem recarregar, a janela continua com o painel antigo.

**2. Confirmar que é o painel novo (REQ-138).** No painel Conn2Flow, em "Projetos & Ambiente de Testes", clique em **Deploy de Outro Projeto…** e escolha um projeto.

- Esperado: um formulário com **Origem**, **Destino** e **Transporte**. Clique em **Cancelar**.
- Se aparecerem só "Alvo" e "Comando", é o painel antigo. Cancele e não faça o passo 3: nele, a atualização começaria com um clique.

**3. Cancelar uma atualização (REQ-138).** Clique em **Atualizar Outro Projeto…** e escolha um projeto que use servidor SSH sem `"local": true`.

- Esperado: **ATENÇÃO: ALVO REMOTO** no alto, o servidor de destino e o aviso de modo manutenção.
- Clique em **Cancelar**. Repita e, desta vez, feche a aba. Nos dois casos, nenhum terminal ou tarefa começa.

**4. Só se precisar voltar à 1.2.4.** Rode o comando abaixo e recarregue as janelas. Nessa versão, a confirmação de atualizar e sincronizar deixa de existir.

```powershell
$ext = "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace\vscode-extension"
code --install-extension "$ext\conn2flow-tools-1.2.4.vsix" --force
```

**5. Notas da inbox e links de pasta (REQ-136).** Usa pastas temporárias e leva cerca de um minuto e meio.

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
& .\.venv-mdd\Scripts\python.exe -B -m pytest -q -p no:cacheprovider tools\mdd-client\tests\test_receipts_index.py tools\mdd-client\tests\test_links.py tools\mdd-hub\tests\test_receipts.py
```

Esperado: `417 passed`, sem falhas.

**6. Verificadores (REQ-137).** Na mesma pasta:

```powershell
node --test scripts/tests/check-public-paths.test.cjs
node scripts/tests/check-agent-rules.cjs
```

Esperado: no primeiro, `pass 18` e `fail 0`. No segundo, perto do fim, `Todas as regras verificadas estão conformes.`

**7. As duas CIs (REQ-136 e REQ-137).** Abra a [página de Actions](https://github.com/otavioserra/conn2flow-ai-workspace/actions) e procure as execuções citadas na seção 1. Esperado: **MDD Python** com 4 jobs verdes e **Node CI** com 6.

## 6. Homologação

Exclusivamente de Otávio.

| Requisição | Passos do roteiro | Situação |
| --- | --- | --- |
| REQ-136 · Client e Hub Python | 5 e 7 | Pendente |
| REQ-137 · CI Node/TS | 6 e 7 | Pendente |
| REQ-138 · Pacote 1.2.5 | 1 a 3 | Pendente |
