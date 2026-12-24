---
id: "BATCH-130"
title: "MDD Client · proteção da retenção"
status: "ready-for-review"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Proteger documentos pendentes no compact do CLI e MCP e validar seleção explícita em dados descartáveis."
summary_medium: "Proteger documentos pendentes no compact do CLI e MCP e validar seleção explícita em dados descartáveis.\nTerceira onda de 22/12 com revisão individual e retorno consolidado."
request: "REQ-128"
branch: "main"
category: "B"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-130 · MDD Client · proteção da retenção

[REQ-128](../../human-requests/onda-2212-r3/req-128.md) · [Guia](../../human-requests/onda-2212-r3/README.md). Aprovada por Otávio em 22/12/2026, em execução.

- [x] Registrar autorização, responsável, preflight e isolamento. Otávio aprovou a REQ-128 em 22/12/2026. Responsável: B (Opus 5.6 Medium); revisão: D (Opus 5.6 Medium). Preflight r1-t1 com código 0, sem erros nem avisos ([log](../../raw/active/onda-2212-r3/coordenacao/preflight-req-128-r1-t1.log)). CR-003 aprovada no mesmo bloco, preflight r1-t1 com código 0 ([log](../../raw/active/onda-2212-r3/coordenacao/preflight-cr-003-r1-t1.log)); sem autorização de arquivamento real. Estado inicial: main em b33b93d2edf2c16366c0f880afcc45d2bed1dbc4, stage e stash vazios, 1425 entradas em git status -uall, 15 exclusões pendentes preservadas ([fotografia](../../raw/active/onda-2212-r3/coordenacao/manifest-sha256.txt)). Isolamento das suítes: ainda não comprovado; o responsável audita antes de qualquer execução.
- [x] Provar antes/depois, reter roteiros e logs por tentativa.
- [x] Registrar resultados, parecer independente e revalidação.
- [x] Consolidar limitações e testes manuais para o fim.

> Nota de 24/12/2026 (REQ-143): 3 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/onda-2212-r3/coordenacao/preflight-req-128-r1-t1.log`, SHA-256 `9ab9ff46121b050d513f428f7dc3bd65e6edcbbb8f32d38712eb44e92c3c5352`. O que provava: preflight da REQ-128 com código 0, sem erros nem avisos.
> - `memory/raw/active/onda-2212-r3/coordenacao/preflight-cr-003-r1-t1.log`, SHA-256 `0ff8c1655ff31fac064ee07940beabd548c7f47d0a53269d0780cf1e43550c93`. O que provava: preflight da CR-003 com código 0, sem erros nem avisos.
> - `memory/raw/active/onda-2212-r3/coordenacao/manifest-sha256.txt`, SHA-256 `9c0f3e3f0ebf55e6ed53fed5e0a07a6cf07702cb4dabb57b4f836c9cd636b458`. O que provava: fotografia inicial da árvore, com o SHA-256 de 3.845 arquivos.

## Rodada 1 · B · 22/12/2026

### O que mudou

- [retention.py](../../../tools/mdd-client/src/mdd_client/retention.py) (novo): critérios de proteção e leitura do CURRENT.
- [memory.py](../../../tools/mdd-client/src/mdd_client/memory.py): `compact` planeja, explica, confere de novo e só então grava. `protected()` e `retain_history()` saíram.
- [cli.py](../../../tools/mdd-client/src/mdd_client/cli.py): opção repetível `--only DOCUMENTO`, ajuda e descrição. [mcp_server.py](../../../tools/mdd-client/src/mdd_client/mcp_server.py): só a descrição de `mdd_compact`; mesmos critérios, sem lista.
- Testes: [test_retention.py](../../../tools/mdd-client/tests/test_retention.py) (novo, 102 casos) e ajustes em test_compact, test_edge_cases, test_indexer, test_init, test_receipts_index e test_req_preflight.

### Regras aplicadas

1. Só sai documento cujo próprio status é HOMOLOGATED (ou homologado/homologada), sem caixa aberta em nenhum ponto do texto, sem frase que contradiga a homologação e sem ligação com trabalho ativo no CURRENT. REVIEWED, ausente, composto ou desconhecido ficam.
2. O CURRENT protege documento citado ou linkado em seção ativa, inclusive em pasta temática e em faixas ("REQ-126 a 129"), e a contraparte REQ↔BATCH. Seção claramente histórica não prende. CURRENT ausente protege tudo; ilegível é erro.
3. Divisão por tamanho só alcança documento elegível. JSON nunca é elegível, porque não registra homologação; o alerta continua.
4. Checklist: só sai bloco homologado, sem caixa aberta e cujo lote, se existir, também seja homologado e sem pendência. BATCH-INDEX e DECISION-LOG: só linha com estado final claro.
5. `--approved-only` continua aceito e só desliga a divisão. `--only` arquiva apenas os listados; lista vazia, duplicada (mesmo com outra grafia) ou com item inválido é recusada citando cada um, sem gravar. `--apply` continua necessário. Em pasta com até 10 itens a lista é aceita e o plano mostra que não havia excesso.
6. O retorno mantém as chaves anteriores e ganha `items` (caminho, ação, selecionado, motivo). `protected` passou a listar todo documento acima do limite que não será dividido. Entre elegíveis, a ordem vem da data do frontmatter e do nome, não mais da data do arquivo.

Interpretação a confirmar: linha do DECISION-LOG com APPROVED, ACCEPTED, SUPERSEDED, REJECTED ou REVOKED conta como estado final, pois decisões não têm homologação própria.

### Defeito antes e depois

- [Mesma árvore nas duas versões](../../raw/active/onda-2212-r3/batch-130/r1-t1-defeito-antes-e-depois.log): o código anterior, no padrão e no MCP, escolhia lote com caixa aberta, relatório ready-for-review, REVIEWED, documento sem status e JSON grande, e dividia documento pendente. `--approved-only` ainda levava caixa aberta e REVIEWED. As caixas abertas do checklist caíam de 12 para 10. O código novo escolhe só o lote homologado nas três vias e mantém as 12.
- [Testes novos no código anterior](../../raw/active/onda-2212-r3/batch-130/r1-t1-novos-testes-codigo-anterior.log): 94 falhas e 7 aprovados. Parte falha apenas porque `only` e `items` não existiam. Prova feita com 101 casos; o 102º veio depois.

### Expectativas antigas alteradas, uma a uma

| Teste | Antes | Agora e por quê |
|---|---|---|
| `populate()` (base de test_compact) | itens sem status | itens HOMOLOGATED: idade sem homologação não arquiva mais. Janela, bytes, links e colisão seguem cobertos |
| `test_split…` e partição | documento grande qualquer | documento homologado: só elegível se divide |
| `test_oversized_json…` | JSON era arquivado | JSON fica inteiro e o alerta permanece |
| `test_aggregate_history_window` | "Evidence" / "complete" | blocos e linhas HOMOLOGATED: os textos antigos não são estado final |
| `test_cli_unhealthy_and_sync` | documento grande sem status | documento homologado, para ainda exercitar a gravação |
| `test_approved_retention…` | itens sem status | mantido com itens sem status, agora explícitos |
| Colisão de arquivo | só na aplicação | também na simulação |
| Paridade com PHP (test_indexer) | rodava se houvesse Core ao lado | só com `MDD_TEST_PHP=1`; `MDD_TEST_NO_PHP` sempre vence |

Os quatro `cmd /c mklink` receberam `/d`, para não executar o AutoRun do operador.

### Isolamento comprovado

[isolar.py](../../raw/active/onda-2212-r3/batch-130/isolar.py) executa tudo em cópia descartável, com perfil e temporários próprios, proxies em porta morta, git só por arquivo local, executáveis inofensivos no PATH e guarda que bloqueia processo fora da lista. A [suíte completa](../../raw/active/onda-2212-r3/batch-130/r1-t3-suite-client.log) usou apenas mklink, git, node e python: 0 bloqueios e 0 chamadas aos dublês. Com um Core falso ao lado, o [teste anterior tentou PHP](../../raw/active/onda-2212-r3/batch-130/r1-t1-paridade-php-opt-in.log) e o novo não.

### Resultados

- Client: 614 aprovados, 0 falhas, cobertura de 95% (memory.py 97%, retention.py 98%).
- [Hub com o Client novo](../../raw/active/onda-2212-r3/batch-130/r1-t1-suite-hub-com-client-novo.log): 94 aprovados. Ruff limpo nos dois pacotes.
- Mutações: 52 defeitos plantados, 52 detectados, somando [r1-t2](../../raw/active/onda-2212-r3/batch-130/r1-t2-mutacoes.log) (47) e [r1-t3](../../raw/active/onda-2212-r3/batch-130/r1-t3-mutacoes-sobreviventes.log) (os 5 que haviam escapado, após novos testes). Não houve uma passada única com os 52.
- Árvores aleatórias com critério independente ([t1](../../raw/active/onda-2212-r3/batch-130/r1-t1-fuzz.log), [t2](../../raw/active/onda-2212-r3/batch-130/r1-t2-fuzz.log)): 340 árvores, 1621 documentos retirados, 95 listas recusadas, 0 problemas.

### Tentativas com falha preservadas

- `r1-t1` e `r1-t2-testes-focados`: a mesma falha, expectativa errada no meu teste (REQ quebrada em duas linhas deve proteger). Na segunda, a correção ainda não havia sido aplicada.
- `r1-t1-mutacoes`: não iniciou, por nome de módulo duplicado no roteiro.
- `r1-t1-suite-client`: 610 aprovados e 3 falhas da minha guarda, que barrava node (caminho com espaço) e cmd.exe. Corrigida; os arquivos afetados passaram (22) e a suíte foi repetida inteira.

### Garantias da gravação

- Todos os bytes são calculados antes; o plano é refeito e comparado antes da primeira gravação. Qualquer diferença aborta sem gravar.
- Falha ou interrupção no meio desfaz tudo o que foi feito, sem sobrescrever edição alheia, e a mensagem diz se tudo voltou ou quais arquivos conferir.
- Não garantido: queda abrupta do processo ou da máquina não é desfeita. Os originais são gravados antes de qualquer retirada. Para repetir, primeiro conferir que nenhum outro comando está rodando e remover `memory/.mdd.lock`, que a queda deixa para trás. Resta um intervalo mínimo entre conferir e gravar.

### Excessos remanescentes na memória real

Medidos em [cópia descartável](../../raw/active/onda-2212-r3/batch-130/r1-t2-excessos-na-copia.log); a matriz não foi alterada.

| Área (limite 10) | Hoje | Após aplicar na cópia |
|---|---|---|
| human-requests | 15 | 12 |
| implementation | 15 | 11 |
| reports | 21 | 20 |
| Checklist (blocos) | 14 | 12 |
| JSON grandes | 3 | 3 |

Sairiam REQ-105, 106 e 107, BATCH-101, 102, 103 e 106, REP-021 e os blocos BATCH-102 e 103 do checklist. Os demais ficam por caixa aberta, texto contraditório, ligação com o CURRENT ou falta de homologação; `items` traz o motivo de cada um. O alerta de excesso continua, como manda a CR-003. O código anterior escolheria os REP-011 a 018 e os três JSON.

### Limitações

- O código lê a marca de homologação, mas não verifica se foi um humano que a escreveu.
- A busca por texto contraditório é conservadora: BATCH-107 a 109 ficam retidos por frases que podem ser históricas.
- Não há caminho no comando para retirar JSON grande.
- Original arquivado mantém os links relativos do endereço antigo; links em documentos fora de `memory/` não são ajustados.
- Desfazer uma falha muda a data de modificação dos arquivos restaurados. Linux e macOS não foram testados. A paridade com PHP ligado não foi executada, por regra da onda.

### Fora deste lote

- `docs/pt-br/GUIA-ECOSSISTEMA-PYTHON-MDD.md` e `docs/en/MDD-PYTHON-ECOSYSTEM-GUIDE.md` (linha 52) descrevem o `compact` antigo.
- Skills, sem alteração aplicada: `mdd-memory-gardening` e `mdd-workflow` devem orientar a simulação, a leitura de `items` e o `--only` como escolha do operador; `project-validation` deve pedir `cmd /d /c`, guarda de processos por auditoria do Python e paridade com CLI real sempre opcional.

### Roteiro manual proposto

Retirado: rodava o comando na matriz, o que cria a trava mesmo em simulação. Usar o da rodada 3.

Revalidação técnica: `python memory/raw/active/onda-2212-r3/batch-130/isolar.py -- -m pytest tools/mdd-client/tests -q -p no:cacheprovider`

## Rodada 2 · B · 22/12/2026

Dois ajustes pedidos pelo coordenador antes da revisão desta frente. Substituem a "interpretação a confirmar" e o item dos guias em "Fora deste lote", da rodada 1.

### Mudanças

- DECISION-LOG: APPROVED e ACCEPTED (e formas em português) são decisões em vigor e protegem a linha, com o motivo `decision in force`. Só sai linha HOMOLOGATED, SUPERSEDED, REJECTED ou REVOKED, ou substituída, rejeitada ou revogada. Em tabela sem coluna de status, linha que traga os dois tipos de estado é ambígua e fica.
- Teste: a expectativa de `test_logs_lose_only_rows…` passou de APPROVED para SUPERSEDED, por causa da nova regra. `test_decisions_in_force_stay…` é novo e cobre os estados com e sem coluna de status.
- [Guia PT](../../../docs/pt-br/GUIA-ECOSSISTEMA-PYTHON-MDD.md) e [guia EN](../../../docs/en/MDD-PYTHON-ECOSYSTEM-GUIDE.md): linha do `compact` corrigida e seção "Retenção segura" / "Safe retention", equivalentes.

### Provas

- [Testes do compact](../../raw/active/onda-2212-r3/batch-130/r2-t2-testes-focados.log): 124 aprovados. [Suíte do Client](../../raw/active/onda-2212-r3/batch-130/r2-t2-suite-client.log): 616 aprovados, 0 falhas, cobertura de 96%. Ruff limpo.
- Mutações afetadas: 10 de 10, somando [r2-t2](../../raw/active/onda-2212-r3/batch-130/r2-t2-mutacoes-afetadas.log) (9) e [r2-t3](../../raw/active/onda-2212-r3/batch-130/r2-t3-mutacao-52.log) (1). A 52 original sobreviveu por ser equivalente: a linha em vigor é barrada antes. Foi trocada pela volta à regra da rodada 1, que é detectada. O total do roteiro passou a 55; as demais não foram repetidas.
- [Excessos em cópia](../../raw/active/onda-2212-r3/batch-130/r2-t3-excessos-na-copia.log): mesma seleção e mesmos números da rodada 1. Muda só o motivo de DEC-001 a 004, agora em vigor.
- O fuzz não foi repetido: ele não cobre o DECISION-LOG.

### Tentativas com falha preservadas

- `r2-t1-testes-focados` e `r2-t1-suite-client`: 1 falha, expectativa errada no meu teste novo (motivo na tabela sem coluna de status).
- `r2-t1-mutacoes-afetadas`: inválida como prova, porque rodou com esse teste já falhando. Refeita em r2-t2.
- `r2-t1-excessos-na-copia`: faltou o argumento da raiz. `r2-t2-excessos-na-copia`: só simulação, sem aplicar na cópia.

### Pendência encontrada

`tools/README.md`, linha 43, ainda descreve o contrato antigo: arquiva os mais antigos, JSON grande inteiro e proteção só por CURRENT. Não foi editado, por estar fora da posse deste lote. As duas especificações do framework (linha 91) citam o `compact` como implementação futura a conferir.

### Complemento: tools/README.md

Com a posse concedida pelo coordenador, o trecho do `compact` em [tools/README.md](../../../tools/README.md) foi alinhado ao contrato novo, com o mesmo texto do guia em inglês. A pendência da linha 43 está resolvida; as especificações do framework seguem como estavam. Só texto: nenhum teste repetido.

## Rodada 3 · B · 22/12/2026

D devolveu a rodada 2 para ajuste, com o núcleo aprovado. A leitura de texto passou de "procurar contradições conhecidas" para "aceitar só confirmações reconhecidas". Onde divergir das rodadas anteriores, vale esta.

### Tratamento

| Item | O que mudou |
|---|---|
| 128-1 | Seção do CURRENT só é histórica se o título for um marcador (histórico, homologadas, encerradas, arquivadas) seguido apenas de datas, números ou nomes. O H1 nunca fecha o arquivo; subtítulo que diga outra coisa fica ativo, e item ativo mantém ativos os subitens |
| 128-2 | Sem frontmatter, vale só a linha de status do próprio documento: antes da primeira seção, fora de código, citação e comentário. No checklist, o Status do bloco é lido e frase sobre outro número não conta |
| 128-3 | Toda frase que fale de homologação precisa ser confirmação simples, com nome ou data. Também protegem: outro estado em texto, tabela, código ou frontmatter; `homologated: false`; título "Homologação" sem confirmação logo abaixo; reabertura e pendência |
| 128-4 | Faixa com prefixo repetido, `..`, seta ou links protege as intermediárias. CURRENT vazio age como ausente. Contraparte também por link no corpo, guia da onda, `req_id`, `batch_id` e outros campos |
| 128-5 | `[ ]` em qualquer posição, `-[ ]`, `a) [ ]`, `• [ ]`, input não marcado, ⬜ e similares |
| 128-6 | Roteiro manual novo, abaixo. O antigo foi retirado |
| 128-7 | Guias, `tools/README.md` e este lote explicam a trava deixada por queda |
| 128-8 | Testes para linha repetida no BATCH-INDEX, link codificado no CURRENT e contradição só no frontmatter |
| 128-9 | Feito. CURRENT, contrapartes e elegibilidade são relidos logo antes de retirar os originais; se algo mudou, tudo volta. O intervalo restante é o da própria retirada |

Também mudou: índice sem coluna de status não libera linha, porque não dá para saber qual célula é o estado.

### Expectativas de teste alteradas

- "Somente Otávio homologa." deixou de ser neutra: não confirma nada, então protege.
- `[ ](x.md)` passou a contar como caixa aberta.
- "History: REQ-007" fora de seção histórica e "Onda de dezembro · concluída e homologada" agora protegem (128-1).
- No checklist, "HOMOLOGATED." sem nome nem data não basta; os textos de teste ganharam nome ou data.
- DECISION-LOG com coluna "Result": nenhuma linha sai.

### Provas na versão final ([hashes](../../raw/active/onda-2212-r3/batch-130/r3-versao-final.sha256))

- [Suíte do Client](../../raw/active/onda-2212-r3/batch-130/r3-t2-suite-client.log): 769 aprovados, 0 falhas, cobertura de 96% (retention.py 99%, memory.py 97%). [Hub](../../raw/active/onda-2212-r3/batch-130/r3-t2-suite-hub.log): 94. [Testes do compact](../../raw/active/onda-2212-r3/batch-130/r3-t6-testes-focados.log): 277. Ruff limpo.
- [Gerador](../../raw/active/onda-2212-r3/batch-130/r3-t2-gerador.log): 45.758 textos que combinam formas legítimas com contradições PT/EN em 15 posições. Nenhuma contradição passou e nenhuma forma legítima ficou retida. As frases foram escritas por mim; não prova que a lista seja completa.
- Fuzz (`r3-t3-fuzz-2`, `-5`, `-6`): 300 árvores, 1.434 documentos retirados, 77 listas recusadas, 0 problemas.
- Mutações: 94 de 94, somando [r3-t2](../../raw/active/onda-2212-r3/batch-130/r3-t2-mutacoes.log) (93) e [r3-t3](../../raw/active/onda-2212-r3/batch-130/r3-t3-mutacao-58.log) (1, após corrigir um teste; o código não mudou depois de r3-t2).
- Roteiros de D, executados por mim: [689 casos congelados](../../raw/active/onda-2212-r3/batch-130/r3-t2-ataque-de-D.log), 0 falhas. [Sondas](../../raw/active/onda-2212-r3/batch-130/r3-t3-sondas-de-D.log): 118 de 119; a restante é CURRENT em UTF-16, que gera erro sem gravar. [Históricos](../../raw/active/onda-2212-r3/batch-130/r3-t2-historicos-de-D.log): 2 divergências, ambas porque agora protegem mais ("falta revisar" e "reaberto" na linha).

### Tentativas com falha preservadas

- `r3-t1-sondas-de-D`: interrompida por mim; uma expressão ficava lenta demais com arquivo muito longo. Corrigida.
- `r3-t1` e `r3-t2-testes-focados`: 16 e 3 falhas, por expectativas da regra antiga, dois erros nos testes novos e um defeito real (linha REVOKED retida pelo próprio estado).
- Primeiras rodadas do gerador, sem log próprio: 3.595 e 280 textos passaram, entre eles "Nunca homologou" e "Pedir que Otávio homologue". Corrigidas até zerar.
- `r3-t1-fuzz-2`: 2 recusas causadas pelo gerador, que juntava frases no mesmo parágrafo.
- `r3-t1-mutacoes`: 81 de 95. Geraram testes novos e a retirada de uma linha redundante.

### Excessos remanescentes

Medidos em [cópia](../../raw/active/onda-2212-r3/batch-130/r3-t3-excessos-na-copia.log). Só REP-021 continua elegível: reports cai de 21 para 20; human-requests (15), implementation (15), checklist (14 blocos) e os três JSON não mudam. O alerta continua.

| Antes elegível | Por que fica |
|---|---|
| REQ-105 | Contraparte do BATCH-107, ativo no CURRENT |
| REQ-106 | "após homologar a REQ-105" não é confirmação simples |
| REQ-107 | O resumo cita "após homologar o piloto" |
| BATCH-101 | Cita REQ-023 e REQ-025, números ativos no CURRENT. São da Home; o código não distingue o projeto |
| BATCH-102 | O texto usa "falta" |
| BATCH-103 | Cita o comando `--status=HOMOLOGATED,REVIEWED`, lido como outro estado |
| BATCH-106 | Tem seção "Pendências" |
| Blocos BATCH-102 e 103 do checklist | Seguem os respectivos lotes |

**Para Otávio:** o BATCH-106 está HOMOLOGATED, mas ainda tem a seção "Pendências". Conferir antes de qualquer arquivamento real.

### Limitações

- Reconhecer texto nunca é completo. Uma contradição sem nenhuma palavra conhecida, como "Voltar a olhar isto", passa se o resto estiver homologado.
- A regra retém muito: documento real que só comente homologação não sai, nem com `--only`. Hoje o comando quase não reduz o excesso; a saída é Otávio ajustar o texto ou decidir por outra via.
- CURRENT só com título conta como preenchido.
- Números de outros projetos citados no CURRENT protegem os iguais daqui.

### Roteiro manual (substitui o da rodada 1)

Não rodar `mdd compact` na matriz, nem em simulação: ele cria a trava `memory/.mdd.lock`. Colar no PowerShell, que trabalha em uma cópia fora da pasta GIT:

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

Esperado:

1. Primeira tabela: só REP-021, se a memória não tiver mudado. Nenhum documento pendente.
2. Segunda tabela: todos os outros, cada um com o motivo.
3. "Arquivos alterados pela simulação: 0".
4. O último comando recusa o BATCH-106 por "Pendencias", com código 1 e o lote ainda na pasta.

Ao terminar, `Remove-Item $copia -Recurse` apaga só a cópia. Executei este roteiro no Windows PowerShell, com a versão final e em uma cópia, com esses resultados.

## Parecer da rodada 3 · D · 22/12/2026

**Favorável com ressalvas**, nenhuma impeditiva, comunicado pelo coordenador. Não é homologação, que cabe só a Otávio.

Revalidação feita por D:

- 689 casos congelados, 0 falhas. Suíte do Client com 769 aprovados. 23 de 23 mutações próprias detectadas.
- Falha provocada em 40 gravações e 2 retiradas, sempre com volta ao estado inicial. Edição feita no CURRENT foi preservada.
- Simulação em 2,2 s. Roteiro manual executado.

### Ressalvas declaradas

| Ressalva | O que acontece |
|---|---|
| R1 | Estado sem palavra conhecida, como "Em revisão", "Não aprovado por Otávio" ou READY-FOR-REVIEW solto, não impede a retirada de documento marcado e confirmado como homologado |
| R2 | "Status READY-FOR-REVIEW" ou "Status — ...", sem dois-pontos, também passa |
| R3 | Na seção "Histórico" do CURRENT, "em revisão", "em validação" e "Retomar REQ-001" não protegem |
| R4 | No instante da retirada, uma edição do próprio lote entre a conferência e a exclusão se perde. Uma edição do CURRENT nesse intervalo fica preservada, mas não interrompe a retirada |
| R5 | "Homologado por IA" conta como homologação: o código não sabe quem é humano |

Por R1 a R3 e R5, ler o documento, e não só `items`, antes de aplicar. Por R4, não editar a memória enquanto o comando roda.

### Retenções indevidas

Documentos homologados que ficam sem haver pendência real:

| Documento | Motivo da retenção |
|---|---|
| BATCH-101 | Cita REQ-023 e REQ-025 da Home, ativas no CURRENT; o código não distingue o projeto |
| BATCH-103 | O comando `--status=HOMOLOGATED,REVIEWED`, citado no texto, é lido como outro estado |
| REQ-106 | "após homologar a REQ-105" não é uma confirmação simples |
| REQ-107 | O resumo cita "após homologar o piloto", que também não é |

A frase dos guias e do `tools/README.md` sobre outro estado foi ajustada a R1 e R2. Só texto; código e testes não mudaram.
