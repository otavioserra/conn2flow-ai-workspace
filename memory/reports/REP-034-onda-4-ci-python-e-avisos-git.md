---
id: "REP-034"
title: "Onda 4 · CI Python e avisos de operação Git"
status: "ready-for-review"
date: "2026-12-23"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "REQ-130 a REQ-132 publicadas, com pareceres favoráveis e CI Python verde. Falta a homologação de Otávio."
summary_medium: "Retorno consolidado das REQ-130 a REQ-132 ao Arquiteto Master.\nPublicadas em origin/main, com pareceres favoráveis e CI Python verde nos quatro ambientes.\nFalta a homologação de Otávio. Nenhum cliente real usou o canal de avisos."
request: "REQ-130, REQ-131, REQ-132"
batch: "BATCH-132, BATCH-133, BATCH-134"
---

# Onda 4 · CI Python e avisos de operação Git

Projeto conn2flow-ai-workspace, branch main, topologia dupla com revisor independente, autonomia autonomo_monitorado, categoria B. Execução em 23/12/2026.

Links: [guia da onda](../human-requests/coordenacao-mcp/README.md) · lotes [132](../implementation/infra-agentes/batch-132.md), [133](../implementation/coordenacao-mcp/batch-133.md) e [134](../implementation/coordenacao-mcp/batch-134.md)

## 1. Resultado

As três requisições estão publicadas, com parecer favorável da revisão independente, e a **CI Python está verde nos quatro ambientes**. Falta a homologação de Otávio.

| Requisição | O que passa a valer | Parecer da revisão |
| --- | --- | --- |
| [REQ-130](../human-requests/infra-agentes/req-130.md) · CI Python | As duas falhas do Linux, o smoke quebrado e uma falha do Windows com Python 3.11 estão corrigidos | Favorável, inclusive na rodada 3 |
| [REQ-131](../human-requests/coordenacao-mcp/req-131.md) · avisos no Hub | O `mcp-hub` ganha um canal local para avisar as sessões antes de uma operação Git. Vem desligado | Desfavorável na rodada 1; favorável com ressalvas na rodada 2 |
| [REQ-132](../human-requests/coordenacao-mcp/req-132.md) · ensaio e guias | O canal foi ensaiado com dois programas de teste, e há guias em PT e EN | Favorável; os cinco achados foram corrigidos e reconferidos |

**Nenhum cliente real usou o canal de avisos.** O ensaio prova o contrato, não que um agente real seguirá o procedimento.

| Fechamento (Fase 3) | Situação |
| --- | --- |
| REQ-130 | `fdcd96b` e `c36d615` (rodada 3) |
| REQ-131 | `302baec`. O README do Hub deste commit também traz texto da REQ-132 |
| REQ-132 | `9fefa82` |
| Publicação | `origin/main` em `c36d615`, sem push forçado. O revisor auditou o conteúdo antes dos commits |
| CI Python | Verde em `c36d615`: [CI 51312701100](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51312701100) |
| Commit de fechamento | Só memória, incluindo este relatório. O hash vai na mensagem ao Master |

## 2. Decisões pedidas

### Para Otávio

1. **Ativar o canal de avisos (`C2F_HUB_GIT_NOTICE_DIR`)?** **Recomendo** um piloto depois do fechamento, com Codex e Claude Code, uma pasta local fora do OneDrive e o aviso manual em paralelo. Reiniciar os clientes ao ativar.
2. **Trocar a regra "até prova do MCP, coordenar manualmente" do [workflow](../process/01-WORKFLOW.md)?** **Recomendo** manter até o piloto funcionar com clientes reais. O Hub não notifica ninguém: cada sessão precisa consultar.
3. **O que fazer com as 15 exclusões `sdd-*` pendentes?** São perfis antigos de agentes. Os 15 perfis `mdd-*` correspondentes existem nas mesmas pastas. **Recomendo** confirmar a exclusão, em commit próprio. Sem a sua confirmação, continuam fora.
4. **O que fazer com os caminhos que mostram o nome de usuário e já são públicos?** Em `1e70554` estão em 322 arquivos fora de `memory/raw/` e em 228 dentro. **Recomendo** uma requisição própria para os documentos vigentes, sem reescrever o histórico do Git, que exigiria push forçado.
5. **Homologar as três requisições**, pelo uso (seções 7 e 8).

### Para o Master

1. **Retenção dos avisos encerrados do Hub.** Eles nunca são apagados e são relidos a cada chamada, então o custo cresce. Apagá-los à mão bloqueia a raiz. **Recomendo** desenhar a retenção antes do uso contínuo.
2. **Suíte do `mcp-hub` na CI.** Hoje a CI só roda Python; as REQ-131 e REQ-132 têm apenas prova local, em Windows e Linux. **Recomendo** incluir nos dois sistemas. Em clone Windows que converte fins de linha, o teste "fixture is the frozen BATCH-111 example" pode falhar, porque confere o hash do arquivo.
3. **`fail-fast: false` na matriz da CI.** **Recomendo com prioridade.** Uma falha cancela os outros jobs. Foi assim que o defeito do Windows com Python 3.11, vindo de `9775a54`, ficou escondido até esta onda.
4. **Dois defeitos antigos do Client, achados pelo revisor.** Ambos envolvem junctions, os atalhos de pasta do Windows. **Recomendo** juntar à próxima requisição do Client.
   - **Feedback:** com junction na caixa de feedback, `mdd feedback submit` grava o registro e termina com erro; repetir duplica. Nada é gravado fora do projeto (`feedback.py:104` e `:111`).
   - **Banco:** arquivos vistos por junction interna são reindexados sem necessidade (`db.py:172`).

## 3. Por requisição

### REQ-130 · CI Python

| Falha | Causa |
| --- | --- |
| Índice de recibos com nomes incomuns | Defeito real no Client e no Hub Python: um nome cru com quebra de linha ou barra invertida interrompia a lista, com entradas repetidas e recibos sem link válido |
| Ajuda do comando (`--root`) | Defeito na leitura feita pelo teste: na CI, as cores partem o nome da opção. A opção funciona |
| Smoke `tools/verify_mdd.py` | Quebrado desde a REQ-128: ainda esperava arquivar relatórios sem homologação. Estava escondido porque a CI parava antes |
| Windows com Python 3.11 | A função que reconhece junctions só existe no Python 3.12. No 3.11, o Client lia através delas ou parava com erro, e o Hub Python gravava quando apontavam para dentro do projeto |

Nenhuma verificação foi afrouxada, e o Client e o Hub usam a mesma regra.

| CI | Antes, em `1e70554` | Depois, em `c36d615` |
| --- | --- | --- |
| Ubuntu, Python 3.11 | Cancelado | 997 aprovados, 0 falhas, 3 pulados; 96,10% |
| Ubuntu, Python 3.12 | 862 aprovados, 2 falhas, 2 pulados; 95,97% | 998 aprovados, 0 falhas, 2 pulados; 96,10% |
| Windows, Python 3.11 | Cancelado | 999 aprovados, 0 falhas, 1 pulado; 96,27% |
| Windows, Python 3.12 | Cancelado | 1000 aprovados, 0 falhas; 96,25% |
| Ruff e smoke | O smoke não rodou | Aprovados nos quatro, com 11 verificações no smoke |

O revisor também testou 60.000 índices sintéticos: nenhum recibo ficou sem link e nenhum texto humano se perdeu. Na rodada 3, detectou 16 de 16 mutações e não viu perda de desempenho.

**Ressalvas** ([detalhe no lote 132](../implementation/infra-agentes/batch-132.md)):

- Arquivos do OneDrive não são confundidos com junctions, mas a parte de arquivos só na nuvem foi provada por simulação.
- Se uma pasta com junction precisar ter o índice refeito, `mdd index` e `compact --apply` param com erro, sem alterar o outro lado.
- Uma entrada crua digitada por uma pessoa dentro da lista gerada, sem comentário, é tratada como gerada.
- Nomes com quebra de linha ainda podem deixar entradas repetidas em dois casos raros.
- Com a lista vazia e duas linhas em branco após o título, um recibo pode aparecer com dois links. Já era assim em `1e70554`.
- Milhares de nomes hostis deixam a atualização lenta: 4.000 levam de 2,5 a 7 segundos. Nomes comuns não mudam.
- O Hub Python em execução precisa ser reiniciado.

### REQ-131 · Avisos no Hub

**Entregue:** seis ferramentas `git_notice_*`. Uma sessão entra, o autor anuncia, as outras respondem ocupado, ciente ou pronto, e o autor inicia e encerra. Só há um autor por repositório de cada vez, incluindo todas as worktrees. O Hub nunca executa nem autoriza Git. Com o canal desligado, a lista continua com as mesmas 12 ferramentas, e os canais reservados não foram tocados.

| Suíte do `mcp-hub` | Testes | Aprovados | Falhas | Pulados |
| --- | --- | --- | --- | --- |
| Antes | 155 | 152 | 0 | 3 |
| REQ-131, rodada 1 | 188 | 185 | 0 | 3 |
| REQ-131, rodada 2, Windows / Linux | 202 | 199 / 197 | 0 | 3 / 5 |
| Com o ensaio da REQ-132, Windows / Linux | 218 | 215 / 213 | 0 | 3 / 5 |

As 86 mutações da rodada 2 foram detectadas.

**Ressalvas** ([detalhe no lote 133](../implementation/coordenacao-mcp/batch-133.md)):

- **N1:** quem sai depois de um cancelamento, sem ter respondido ocupado, não aparece no aviso seguinte.
- **N2:** se a worktree do autor for removida depois do início, é preciso esperar a presença expirar, e outra sessão dá baixa.
- **N3:** registro corrompido ou apagado só se resolve restaurando o arquivo.
- **N4:** o autor só pode prosseguir ao receber `newStart: true`, uma única vez. Se o programa cair logo após uma gravação incerta, antes de desfazê-la, o aviso fica como iniciado. Repetir o pedido devolve `started: true`, mas com `newStart: false`: isso não libera a operação. O revisor deduziu o caso pelo código, sem reproduzi-lo.
- **A4, residual:** um processo congelado por mais de 3 segundos ao gravar pode cobrir a mudança de outro. Ele é avisado, mas o conteúdo coberto não volta.
- WSL com pasta no disco do Windows não foi testado. A credencial evita engano, não protege contra um programa mal-intencionado na mesma máquina.

### REQ-132 · Ensaio e guias

**Entregue:** 16 cenários com programas separados e repositórios descartáveis, e uma seção equivalente nos guias em [português](../../docs/pt-br/GUIA-RAPIDO-CLI-E-MCP.md#aviso-antes-de-uma-operação-git) e [inglês](../../docs/en/QUICKSTART-CLI-AND-MCP.md#notice-before-a-git-operation), com modelos de aviso e alternativa manual.

O ensaio mostrou que a operação não começa com sessão ocupada, sem resposta ou expirada, que repetir não duplica o commit, que mudança de HEAD exige nova leitura e que sessão sem suporte nunca aparece como avisada. As 22 mutações foram detectadas.

**Clientes reais, em 23/12/2026:** todos dependem de aviso manual hoje. Codex e Claude Code já consultaram outra ferramenta do Hub. Antigravity mantém conexão, sem chamada observada. Em Copilot e Cursor, o uso não foi verificado.

**Ressalvas** ([detalhe no lote 134](../implementation/coordenacao-mcp/batch-134.md)): sem prova de rede nem de WSL com pasta no disco do Windows. N3 e A4 não foram reencenados no ensaio. O verificador da documentação pública confirma os links e a estrutura, mas termina em falha por três itens anteriores a esta onda: a contagem de skills (50 no disco, 49 esperadas) e os dois catálogos.

## 4. O que a revisão e a CI pegaram

| Requisição | Defeitos | Situação |
| --- | --- | --- |
| REQ-130 | **B1:** um nome com barra invertida antes de pontuação contava como listado, e o recibo podia ficar sem link válido | Corrigido e aceito na reconferência |
| REQ-130, pela CI | Em `9fefa82`, o Windows com Python 3.11 falhou em 1 teste ([CI 51302630474](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51302630474)), por defeito anterior à onda | Corrigido na rodada 3 (`c36d615`) |
| REQ-131, rodada 1 | **A1, impeditivo:** a baixa de uma sessão expirada sumia no aviso seguinte, que saía como "confirmado" por todos | Corrigido e aceito na rodada 2 |
| REQ-131, rodada 1 | Registro apagado passava despercebido; repetir o início não relia a árvore; gravação após pausa longa podia cobrir a de outro processo; o mesmo repositório aberto por caminho de rede virava dois; registro ilegível travava a raiz; sessão ocupada que saía sumia | Corrigidos, com o resíduo A4 |
| REQ-132 | **E1:** o ensaio não provava que o participante relê o HEAD por conta própria. **E2:** troca de branch não ensaiada. **E3 e E4:** campos e um caso faltando no guia. **E5:** uma ressalva resumida demais no lote 133 | Corrigidos e aceitos na reconferência |

## 5. Fase 0 · abertura

Seis commits publicados em `origin/main`, sem push forçado, de `8d02ee2` a `1e70554`, com 139 arquivos. O revisor auditou o conteúdo antes de cada commit.

| Commit | Conteúdo | Arquivos |
| --- | --- | --- |
| `bf4df22` | REQ-126 | 66 |
| `959a69e` | REQ-127 | 4 |
| `3f16620` | REQ-128 | 14 |
| `b97e2f0` | REQ-129 | 15 |
| `da30223` | Memória da Onda 3 | 10 |
| `1e70554` | Continuidade, DEC-005, Ondas 4 e 5 | 30 |

- **Ficaram fora 829 entradas:** 814 em `memory/raw/` e as 15 exclusões `sdd-*`.
- **Caminhos com nome de usuário:** neutralizados em 19 linhas de 12 documentos antes da publicação, conforme a DEC-005, item 3.
- **[CI 51284535149](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51284535149) em `1e70554`: falhou.** Ubuntu com Python 3.12 teve 862 aprovados, 2 falhas e 2 pulados, com 95,97% de cobertura. Os outros três jobs foram cancelados e o smoke não rodou. As duas falhas são as da REQ-130.

## 6. Desvios e resíduos preservados

- **Avisos não entregues.** Três avisos a sessões ociosas ficaram retidos. Otávio confirmou que aquelas conversas já tinham encerrado.
- **Troca de implementador.** A REQ-132 foi para E, e não para B como previa o guia, porque B estava na REQ-130.
- **Links sem destino público.** 78 links do REP-033 e dos lotes 128 a 131 apontam para arquivos de `memory/raw/` que não são publicados. Funcionam só na máquina de Otávio.
- **Continuam locais:** `memory/raw/` bruto e as 15 exclusões. Às 05:51 de 23/12, a coleta automática gravou mais quatro recibos e um parecer em `memory/raw/`.
- **Onda 5:** a REQ-134 altera o mesmo `receipts.py` do Client mudado aqui. Deve partir do HEAD final desta onda, em conversa nova, e manter a mesma regra no Hub Python.

**Equipe:** coordenação, implementação (B, C e E) e revisão (D) em Opus 5.6 Medium; operação Git em Sonnet 5.6 Medium. No máximo quatro simultâneos, sem redelegação.

## 7. Roteiro de testes manuais para Otávio

Usar o **PowerShell**, na ordem. Os testes trabalham em pastas temporárias. Não rodar `mdd compact` nem `c2f memory:index` na matriz. Se o resultado for diferente do esperado, **pare** e anote o que apareceu.

**1. CI Python (REQ-130).** Abrir a [CI 51312701100](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51312701100). Esperado: os quatro jobs verdes.

**2. Recibos e ajuda (REQ-130).** Leva cerca de meio minuto.

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
& .\.venv-mdd\Scripts\python.exe -B -m pytest -q -p no:cacheprovider tools\mdd-client\tests\test_receipts_index.py tools\mdd-client\tests\test_req_preflight.py tools\mdd-hub\tests\test_receipts.py
```

Esperado: `314 passed`, sem falhas.

**3. Regras do aviso (REQ-131).** Leva cerca de um minuto.

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace\mcp-hub"
node --test test/gitNotices.test.cjs
```

Esperado: `pass 47` e `fail 0`.

**4. Ensaio entre dois participantes (REQ-132).** Na mesma pasta:

```powershell
node --test test/gitNoticeRehearsal.test.cjs
```

Esperado: 16 cenários com nomes em português, `pass 16` e `fail 0`.

**5. Guia (REQ-132).** Ler "Aviso antes de uma operação Git" em `docs\pt-br\GUIA-RAPIDO-CLI-E-MCP.md`. Esperado: ficar claro quem avisa, quem responde e o que fazer quando alguém não responde. **Não ative o canal neste passo:** isso depende da decisão 1.

## 8. Homologação por requisição

Exclusivamente de Otávio.

| Requisição | Passos do roteiro | Situação |
| --- | --- | --- |
| REQ-130 · CI Python | 1 e 2 | Pendente |
| REQ-131 · avisos no Hub | 3 | Pendente |
| REQ-132 · ensaio e guias | 4 e 5 | Pendente |
