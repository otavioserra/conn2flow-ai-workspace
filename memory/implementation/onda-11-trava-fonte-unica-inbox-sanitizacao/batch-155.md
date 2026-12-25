---
id: "BATCH-155"
title: "Blindagem contra leitura truncada (pela metade) do índice da inbox em mdd-client e mdd-hub (FEAT-045)"
status: "ready-for-review"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "REQ-153 executada: índice da inbox gravado sob a mesma trava por mdd-client e mdd-hub, e leitura pela metade detectada. Revisão favorável e CIs verdes; falta a homologação."
request: "REQ-153"
---

# BATCH-155 · Blindagem contra leitura truncada da inbox (`FEAT-045`)

[REQ-153](../../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/req-153.md) · [Guia da Onda 11](../../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/README.md).

## Live Todo List

- [x] Confirmar base da Onda 11 após commit de abertura (Fase 0).
- [x] Garantir escrita atômica (`temp + os.replace` sob lock) nos escritores Python da inbox em `tools/mdd-client/src/` e `tools/mdd-hub/src/`.
- [x] Implementar validação estrutural contra leitura parcial/truncada de `memory/raw/inbox/index.md` sem quebrar testes de retry existentes.
- [x] Cobrir truncamento parcial e concorrência em `tools/mdd-client/tests/` e `tools/mdd-hub/tests/` (`pytest >= 95%`, `ruff` 0 erros).
- [x] Revisão independente favorável na rodada 2.
- [x] Commit `48b3abb`, com CIs verdes: [MDD Python 51799481093](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51799481093), 4 de 4 jobs, e [Node CI 51799481029](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51799481029), 11 de 11.
- [ ] Homologação humana (Otávio).

## Inventário (antes da mudança)

| Quem | Papel | Atômico? | Sob `memory/.mdd.lock`? |
| --- | --- | --- | --- |
| Cliente, `indexer.write_index` (`mdd index`, `init`, `compact`, MCP) | grava o índice | sim | sim |
| Cliente, `indexer.set_metadata` (`mdd meta set`) | grava o índice ou nota da pasta | sim | sim |
| Cliente, desfazer do `compact` | grava o índice | sim | sim |
| Hub, `receipts.update` | grava o índice | sim | **não**: usava só a trava `evolution` |
| Hub, `_receipt` (recibo `.json`) e checkpoint do observador | gravam estado | sim | não: travas próprias `evolution` e `watcher` |
| `write_index`, `read_settled`, `receipts.update` | leem para regravar | - | esperavam só o arquivo vazio, não a metade |
| Título para o índice da pasta-mãe, retenção e `render` | só leem | - | uma leitura ruim se corrige na próxima geração |

Só o laço do índice tentava de novo quando o Windows negava acesso. As demais gravações falhavam na primeira recusa.

## O que mudou

- **Trava única:** o Hub agora usa `memory/.mdd.lock`, só durante cada tentativa, e a solta nas pausas. Espera até 30 s. O cliente, que falhava na hora, espera até 2 s. Nenhum dos dois pega a trava duas vezes, e o cliente nunca pega a do Hub: não há impasse.
- **Windows:** troca do arquivo, limpeza do temporário e liberação da trava tentam de novo por até 1 s. No fim, o erro diz qual arquivo está preso, o original fica intacto e o temporário é removido.
- **Leitura pela metade:** são sinais de corte: última linha sem quebra (inclusive no meio de um caractere); cabeçalho, região, tabela, cerca de código ou comentário que abre e não fecha; cabeçalho YAML ou título da tabela genérica sem nada abaixo; lista que termina o arquivo com dois ou mais recibos do disco ausentes; só o título, com três ou mais recibos no disco; lista completa seguida de linha em branco; e texto que é só o começo do que já tinha sido lido. O índice é relido por até 2 s. Se a lista já confere com o disco, nada é gravado e não há espera.
- **Se continuar cortado:** o texto é mantido, a lista é refeita a partir dos recibos do disco e sai um aviso de que o índice **pode** estar incompleto. A única coisa retirada é uma última linha que seja o começo exato do título ou de uma entrada já com `](`; o aviso mostra o que saiu. Preferimos isso a falhar porque um índice legítimo pode terminar sem quebra de linha. Se o corte caiu no meio de um caractere, o arquivo não é tocado e o erro é claro.
- **Recibo removido** não é, sozinho, sinal de corte. Só há espera e aviso se o índice também tiver um dos sinais acima, como uma linha em branco sobrando no fim da lista.
- **Sem marcador no formato:** o Core e os satélites não precisam mudar.
- As regras são gêmeas nos dois pacotes, que não compartilham código. Um teste falha se divergirem.

Defeito achado no caminho: no Windows, resolver o nome de um arquivo que está sendo trocado pode devolver a cópia apagada, fora do projeto, e a gravação era recusada com "escapes project". Agora a conferência usa a pasta do arquivo; link no lugar do arquivo continua recusado.

## Evidências da rodada 1

| Verificação | Resultado |
| --- | --- |
| Windows, Python 3.12, linha de teste da CI | 1306 aprovados, 0 falhas, 0 pulados; cobertura 96,71% |
| Ubuntu (WSL), Python 3.12, linha de teste da CI | 1303 aprovados, 0 falhas, 3 pulados (só valem no Windows); cobertura 96,57% |
| `ruff check tools`, nos dois sistemas | 0 erros |
| Testes novos | 80, sem espera real, exceto o de processos, que tem limite de 120 s |
| Corte em cada posição do índice de exemplo | recuperado, exceto nos limites descritos abaixo |
| Processos reais: Hub, dois clientes e um editor que grava em partes | nenhuma nota perdida |
| Mutações (Ubuntu) | 27 de 27 detectadas, entre elas gravação direta, sem nova tentativa, sem validação e tentativa sem limite |

Os testes usaram só pastas temporárias. A inbox real não foi tocada. Os testes que já existiam não foram alterados.

## Limites

- **Cortes que não dá para perceber** (o arquivo é igual a um índice válido): entre duas linhas das notas, com a lista antiga completa; quando falta uma única entrada no fim da lista; e logo após uma nota escrita antes do título. Se nesse instante houver algo a gravar, o resto das notas pode se perder.
- Quem grava em partes e para por mais de 2 s ainda pode ter o resto perdido, com aviso.
- Editores não usam a trava. Uma edição salva nos microssegundos entre a conferência e a troca ainda pode se perder, como antes.
- `mdd meta set` no próprio `index.md` reescreve o texto que leu. Com um corte que não dá para perceber, grava o arquivo sem o resto, mesmo que a lista esteja em dia.
- Os recibos `.json` e os checkpoints seguem sob as travas próprias `evolution` e `watcher`, não sob `memory/.mdd.lock`. Aceito pela coordenação: assim o recibo é guardado mesmo com o cliente ocupado.
- **Alarme falso** (2 s e um aviso, sem perda) continua possível em índice legítimo, quando há algo a gravar: última linha sem quebra; lista sem notas com dois ou mais recibos novos; só o título com três ou mais recibos; lista com linha em branco no fim quando um recibo saiu; cerca ou comentário deixado aberto; régua `---` no topo seguida de uma linha como `Nota: texto`. São iguais a um corte, e na dúvida preferimos o aviso à perda.
- Trava abandonada por processo morto continua exigindo remoção manual. O Hub espera por ela cerca de 31 a 34 s e falha com erro claro, guardando o recibo. Essa espera se soma por fonte alterada: cinco fontes levam perto de três minutos no mesmo ciclo.
- O Core em PHP não espera a trava: pode recusar um comando no instante em que o Hub grava. A versão lida grava por arquivo temporário e troca. A correção do Core que preserva as notas da inbox ainda não está na `main` dele: nessa versão, `memory:index` troca o índice da inbox por uma tabela genérica e as notas se perdem. Isso não se resolve aqui.
- Python 3.11 só foi testado na CI publicada (fim do lote).
- Tabela genérica do Core (`# Index — inbox`) cortada entre linhas, com recibo novo, ainda perde em silêncio as notas abaixo dela. É raro, porque o Core troca o arquivo de uma vez.
- Uma referência manual idêntica a uma entrada, como última linha sem quebra, é retirada do texto e mostrada no aviso.
- No Hub, falta teste direto para "linha em branco sobrando em lista em dia".

## Revisão 1

Favorável com ressalvas: uma regressão obrigatória, cortes detectáveis que passavam em silêncio, alarmes falsos, uma nota manual que podia sair sem aviso e mutações que nenhum teste pegava.

## Rodada 2

- **Regressão corrigida:** índice só com espaço rígido, quebra de página ou U+2028 fazia a leitura falhar e podia prender o observador do Hub. Agora conta como vazio, nos dois pacotes.
- **Novos sinais de corte:** título genérico sozinho, YAML sem nada abaixo, cerca e comentário abertos.
- **Menos alarmes falsos:** marca de região citada em cerca de código, `---` no topo como régua e linha em branco sobrando numa lista em dia não causam mais espera.
- **Nota manual preservada:** um começo de linha como `- ` ou `- [c` fica no arquivo.
- **Testes:** as mutações que sobreviviam agora são pegas por comportamento, não só pela comparação entre os gêmeos.

| Verificação | Resultado |
| --- | --- |
| Windows, Python 3.12, linha de teste da CI | 1357 aprovados, 0 falhas, 0 pulados; cobertura 96,72% |
| Ubuntu (WSL), Python 3.12, linha de teste da CI | 1354 aprovados, 0 falhas, 3 pulados (só valem no Windows); cobertura 96,58% |
| `ruff check tools`, nos dois sistemas | 0 erros |
| Testes novos da REQ, somadas as rodadas | 131 |
| Mutações (Ubuntu), sem os testes que comparam os gêmeos | 46 de 46 detectadas; três exigiram reforço nos testes desta rodada |

## Revisão independente · rodada 2 (25/12/2026)

**Parecer favorável**, informado pela coordenação: nenhuma posição nova de perda no corte byte a byte, 1354 aprovados e 3 pulados no Ubuntu e 131 testes novos aprovados no Windows.

## CI publicada · 25/12/2026

[MDD Python 51799481093](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51799481093) (4 de 4 jobs) e [Node CI 51799481029](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51799481029) (11 de 11 jobs) verdes em `48b3abb`, na primeira execução.

| MDD Python | Aprovados / falhas / pulados | Cobertura |
| --- | --- | --- |
| Ubuntu, Python 3.11 | 1353 / 0 / 4 | 96,58% |
| Ubuntu, Python 3.12 | 1354 / 0 / 3 | 96,58% |
| Windows, Python 3.11 | 1356 / 0 / 1 | 96,72% |
| Windows, Python 3.12 | 1357 / 0 / 0 | 96,72% |

Retorno: [REP-042](../../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md).
