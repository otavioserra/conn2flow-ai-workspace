---
id: "BATCH-129"
title: "Hub de documentação · preservar notas na inbox"
status: "ready-for-review"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Atualizar somente a lista gerada de recibos sem perder anotações manuais nem alterar arquivos JSON anteriores."
summary_medium: "Atualizar somente a lista gerada de recibos sem perder anotações manuais nem alterar arquivos JSON anteriores.\nTerceira onda de 22/12 com revisão individual e retorno consolidado."
request: "REQ-127"
branch: "main"
category: "B"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-129 · Hub de documentação · preservar notas na inbox

[REQ-127](../../human-requests/onda-2212-r3/req-127.md) · [Guia](../../human-requests/onda-2212-r3/README.md). Aprovada por Otávio em 22/12/2026, em execução.

- [x] Registrar autorização, responsável, preflight e isolamento. Otávio aprovou a REQ-127 em 22/12/2026. Responsável: B (Opus 5.6 Medium); revisão: D (Opus 5.6 Medium). Preflight r1-t1 com código 0, sem erros nem avisos ([log](../../raw/active/onda-2212-r3/coordenacao/preflight-req-127-r1-t1.log)). Estado inicial: main em b33b93d2edf2c16366c0f880afcc45d2bed1dbc4, stage e stash vazios, 1425 entradas em git status -uall, 15 exclusões pendentes preservadas ([fotografia](../../raw/active/onda-2212-r3/coordenacao/manifest-sha256.txt)). Isolamento das suítes: ainda não comprovado; o responsável audita antes de qualquer execução.
- [x] Provar antes/depois, reter roteiros e logs por tentativa.
- [x] Registrar resultados, parecer independente e revalidação.
- [x] Consolidar limitações e testes manuais para o fim.

> Nota de 24/12/2026 (REQ-143): 2 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/onda-2212-r3/coordenacao/preflight-req-127-r1-t1.log`, SHA-256 `46d0e96d96774b3b0cca472d5b72d28daff42145f8797da10e16b90c8c694e4b`. O que provava: preflight da REQ-127 com código 0, sem erros nem avisos.
> - `memory/raw/active/onda-2212-r3/coordenacao/manifest-sha256.txt`, SHA-256 `9c0f3e3f0ebf55e6ed53fed5e0a07a6cf07702cb4dabb57b4f836c9cd636b458`. O que provava: fotografia inicial da árvore, com o SHA-256 de 3.845 arquivos.

## Rodada 1 · B · 22/12/2026

### Defeito e correção

O modo `reviewer` do Hub reescrevia `memory/raw/inbox/index.md` do zero a cada recibo e apagava qualquer anotação. Também regravava o JSON quando o mesmo recibo era reprocessado, desfazendo o que o revisor tivesse mudado nele.

- `src/mdd_hub/receipts.py` (novo): regras de montagem iguais às do Client e a gravação do índice.
- `src/mdd_hub/evolution.py`: usa o módulo novo e grava cada recibo uma única vez.
- `src/mdd_hub/storage.py`: `store` aceita uma última conferência antes de substituir o arquivo.
- `tests/test_receipts.py` (novo): 64 testes.

### Decisões

| Ponto | Decisão | Motivo |
| --- | --- | --- |
| Paridade | Módulo próprio no Hub, com teste que compara os dois lados | Os pacotes são instalados separadamente. Sem o Client ao lado, o teste é pulado com `PARITY NOT CHECKED` |
| Índice fora de UTF-8 | Erro, índice intacto, recibo JSON mantido | O ciclo seguinte tenta de novo; corrigida a codificação, conclui sem mudar o JSON |
| Recibo já existente | Fica byte a byte igual | Preserva a edição do revisor |
| Recibo ilegível ou de outra atualização com o mesmo nome | Erro, arquivo intacto | Antes era sobrescrito |
| Índice mudou entre a leitura e a gravação | Relê e refaz, por cerca de 5 segundos; depois, erro | Vale para o Client e para edição humana |
| Trava do Client (`memory/.mdd.lock`) | O Hub não a usa | O Client não espera por ela: `mdd index` falharia ao acaso. Os dois preservam as notas e conferem de novo depois de gravar |

### Evidências

| Prova | Código anterior | Código novo |
| --- | --- | --- |
| Testes novos | 56 falhas, 8 aprovados (`r1-t5-novos-testes-codigo-anterior`) | 64 aprovados |
| Suíte do Hub | 28 aprovados (`r1-t2-suite-codigo-anterior`) | 92 aprovados (`r1-t4-suite-codigo-novo`) |
| Testes de recibos do Client com o Hub novo | | 110 aprovados (`r1-t2-paridade-client`) |
| Fuzz: paridade, preservação, repetição e hashes | | 24 mil casos, 0 problemas (`r1-t2-fuzz`) |
| Mutações | | 34 de 34 detectadas (`r1-t2-mutacoes`) |
| Pessoa anotando 300 vezes durante gravações do Hub | 300 perdidas (`r1-t3-concorrencia-codigo-anterior`) | 0 perdidas (`r1-t1-concorrencia`) |
| Inbox real, só leitura | | 36 hashes iguais aos da fotografia; o Hub novo geraria o mesmo índice |

Na prova do código anterior, só `evolution.py` volta ao original: os testes precisam importar o módulo novo. Roteiros e logs: [pasta do lote](../../raw/active/onda-2212-r3/batch-129/). `isolar.py` monta a cópia; `fuzz.py`, `mutacoes.py` e `concorrencia.py` são as provas.

### Auditoria de isolamento

A suíte do Hub só inicia `git`, em repositórios temporários com remoto local; `uvicorn.run` é substituído e o HTTP é simulado. Os testes novos iniciam dois processos Python, sem janela. O teste de recibos do Client usa `cmd /c mklink`. Tudo rodou em cópia no temp, com dublês no PATH e uma guarda que registra cada processo aberto pelo Python e bloqueia os não previstos e a rede externa. Resultado: 0 bloqueios e 0 chamadas a dublês nas suítes.

### Falhas ocorridas, com logs preservados

1. `r1-t1-suite-codigo-anterior`: a saída do pytest não foi capturada, por erro do roteiro.
2. `r1-t1-suite-codigo-novo`: 1 falha, do próprio teste, que lia um aviso do Client como número.
3. `r1-t1-mutacoes`: 2 sobreviventes. Uma virou teste; a outra era equivalente e o código foi simplificado.
4. `r1-t1-fuzz`: 74 acusações em 20 mil. A examinada era falsa: meu critério não descontava o BOM na saída. Corrigido o critério, a mesma semente deu 0 em 12 mil.
5. `r1-t1-paridade-client`: 1 teste pulado. O `cmd` desta máquina executa `%USERPROFILE%\meus-comandos.cmd` ao abrir, e a pasta isolada não o tinha.

### Limitações

- **Resta uma janela mínima no Hub.** Entre a última conferência e a substituição, um programa que troque o arquivo inteiro pode perder a nota, sem erro. Em estresse contínuo: 1 perda em 300 e 1 em 1000 trocas. Quem grava no próprio arquivo também pode perder: nas minhas provas não ocorreu em 1600, mas D mediu 12 em 1500. (Corrigido na rodada 2.)
- **O Client ainda perde anotação simultânea.** Com ele regenerando sem parar, sumiram 64 de 300 notas; sem ele, nenhuma. Ele não confere o arquivo antes de gravar. Está fora desta REQ.
- Se a documentação voltar a uma versão já recebida, fica o primeiro recibo. O ciclo conta a mudança, sem recibo novo, e o Hub registra um aviso no log.
- Um recibo ilegível faz aquela fonte repetir o erro até alguém corrigir o arquivo.
- `memory/proxies/ai-updates/index.md` e `memory/reports/clients/index.md` seguem reescritos do zero: são outro contrato.
- Linux e macOS não foram testados.

### Aprendizados e sugestões para skills (não aplicadas)

- `project-validation`: `cmd /c` executa o AutoRun do operador; em testes, usar `cmd /d /c`.
- `project-validation`: um gancho de auditoria do Python (`sys.addaudithook`) registra e bloqueia processos melhor do que só dublês no PATH, pois o Windows procura em System32 antes.
- `mdd-workflow`: quem reescreve arquivo também editado por pessoas deve conferir os bytes lidos logo antes de substituir.

### Roteiro manual para Otávio

1. Escrever uma linha no fim de `memory/raw/inbox/index.md` e salvar.
2. Reiniciar o Hub, para que use o código novo, e esperar o próximo recibo.
3. Conferir que a linha continua lá e que o recibo novo entrou na lista do topo.

## Parecer independente · D · 22/12/2026

**Favorável com ressalvas**, comunicado pelo coordenador. Não é homologação, que cabe só a Otávio. D mediu a trava do Client e o `ReplaceFileW` e nenhum dos dois melhora a janela residual, que fica como limitação declarada. Logs `*-r127-*` na [pasta da revisão](../../raw/active/onda-2212-r3/revisao/).

## Rodada 2 · B · 22/12/2026

| Ressalva | Tratamento |
| --- | --- |
| 127-1, quem grava no próprio arquivo também perde nota | Limitação corrigida acima e na descrição de `receipts.update`. [Medição de D](../../raw/active/onda-2212-r3/revisao/r1-t3-r127-janela.log): 12 em 1500 gravando no lugar, 8 em 1500 trocando o arquivo; janela mediana de 232 microssegundos |
| 127-2, faltava teste da releitura final | Dois casos novos: recibo que chega e índice antigo regravado logo após a substituição. Sem a releitura, os testes falham |
| 127-3, volta a versão já recebida sem aviso | O Hub avisa no log sempre que mantém um recibo existente. O JSON não muda |

Revalidação: suíte do Hub 94 aprovados (`r2-t1-suite-codigo-novo`), recibos do Client 110 aprovados (`r2-t1-paridade-client`), mutações 34 de 34 (`r2-t1-mutacoes`), `ruff` limpo.

Os testes do Hub não usam `cmd /c` nem `shell=True`.

**Linux, só por leitura (REQ-130).** `receipts.py` do Hub tem as mesmas regras do Client e o mesmo comportamento: uma linha crua cujo nome tenha barra invertida ou quebra de linha não é reconhecida como gerada, fica como anotação e o recibo conta como já listado. O Hub não cria nomes assim, pois a origem só aceita letras minúsculas, números e hífen; só um arquivo posto à mão chegaria lá. Se a REQ-130 mudar a regra no Client, mudar também aqui: o teste de paridade só acusa se os nomes de amostra cobrirem o caso.

## Parecer da rodada 2 · D · 22/12/2026

**Favorável, encerrada**, comunicado pelo coordenador. Não é homologação, que cabe só a Otávio.

- [Casos congelados](../../raw/active/onda-2212-r3/revisao/r2-t1-r127-ataque.log): 0 falhas em 361.
- [Suíte do Hub](../../raw/active/onda-2212-r3/revisao/r2-t1-r127-suite-hub.log): 94 aprovados.
- [Mutações de D](../../raw/active/onda-2212-r3/revisao/r2-t1-r127-mutacoes.log): 15 de 16; a restante é equivalente na prática.
- [Versões A, B, A, B](../../raw/active/onda-2212-r3/revisao/r2-t1-r127-volta.log): aviso confirmado.
