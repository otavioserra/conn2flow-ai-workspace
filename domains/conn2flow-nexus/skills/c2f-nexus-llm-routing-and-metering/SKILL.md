---
name: c2f-nexus-llm-routing-and-metering
description: "LEIA ANTES de alterar chamadas LiteLLM, grafos LangGraph, fallback, contagem de tokens, preço, reserva de orçamento ou registro de medição no Conn2Flow Nexus. Se não ler: uso sem pagador, tentativa paga e não medida, custo em float, saldo decidido no Redis e consumo que o livro não consegue conferir."
user-invocable: false
---

# Roteamento de modelos e medição

# ⚡ Gatilho Obrigatório
- **TRIGGER**: Mudar roteador, modelo, fallback, grafo, contagem de tokens, tabela de preço, reserva, liquidação, registro de medição ou intenção de consumo.
- **SKIP APENAS SE**: A mudança não chama modelo nem lida com uso ou custo.
- **CONSEQUÊNCIA DE IGNORAR**: Cobrança errada, em dobro ou impossível de auditar.

---

## Identidade antes da chamada

- Toda tarefa traz `installation_id`, `account_id`, `project_id`, `budget_reservation_id` e `idempotency_key`. Faltou um, responda `422`, sem chamar o modelo.
- A credencial define a instalação; confira que conta, projeto e reserva pertencem a ela. Não confie no corpo da requisição.
- Os campos seguem inalterados pela API, eventos, grafo, resultado e medição. `metadata` livre não os substitui.

## Roteamento

- Toda chamada a provedor passa pelo roteador. Nó de grafo não importa SDK de provedor.
- Modelo solicitado, modelo usado, provedor e versão da tabela de preço são registrados. O preço é o do modelo **usado**.
- Fallback só para modelo permitido àquela conta e cujo custo máximo cabe na reserva.
- Cada tentativa é registrada, inclusive retry e fallback internos do LiteLLM: tentativa que falhou também pode ter custo.
- Limite de tokens de saída, tempo e passos do grafo são obrigatórios. Sem eles não há custo máximo para reservar.
- Em LangGraph, o uso é a soma de todos os nós e ciclos; retomar de checkpoint não repete chamada já concluída.
- Chaves de provedor não entram em estado do grafo, log ou erro.

## Contagem e custo

- A fonte é o uso informado pelo provedor, em inteiros: entrada, saída e, quando houver, cache e raciocínio. Não some o mesmo token em duas categorias.
- Sem esse dado, ou com uso impossível para o pedido (saída acima de `max_tokens`, ou entrada acima dos bytes UTF-8 das mensagens mais a folga fixa), entregue a resposta e deixe a cobrança em `needs_reconciliation`, sem registro de medição nem intenção. **Não estime.** Ausência de uso **não é zero**. Streaming não é suportado; se passar a ser, exija o uso do trecho final.
- **`float` é proibido em valor monetário.** O custo em ponto flutuante do LiteLLM não serve para cobrança.
- Preço é inteiro em micro-unidades por quantidade de tokens, em tabela versionada. Some tudo e arredonde uma única vez para centavos, pela regra da tabela.
- Mesmo uso e mesma versão da tabela produzem sempre o mesmo custo.

## Redis e livro

- O Redis guarda estimativa e progresso para a tela, com TTL curto. Ele **não autoriza, reserva nem liquida** saldo. Prompt e resposta não ficam nele além do necessário.
- Somente o livro (Ledger) reserva e liquida. Ordem: reservar o custo máximo → chamar o modelo → liquidar o custo real ou liberar.
- Livro indisponível ou reserva recusada: não chame o modelo. Não há modo degradado sem reserva.
- Pendência: o Nexus ainda não consulta a reserva ao livro (não há API). Até lá, quem chama reserva antes; não descreva essa conferência como existente.
- Reserva repetida devolve o estado gravado, e isso não autoriza chamar o modelo de novo.
- Custo acima do reservado não gera débito extra ao cliente. Custo zero libera a reserva.
- Liquidação sem resposta é repetida com a mesma chave. Queda depois da chamada passa por reconciliação.

## Registro de medição e recibo

O Nexus entrega dois dados ao livro, e só o livro emite recibo:

1. **Registro de medição**: identificador da tarefa, reserva, `idempotency_key`, provedor, modelo usado, tokens de entrada e de saída, origem do uso, versão da tabela e custo inteiro em micro-unidades.
2. **Intenção de consumo**: `installation_ref`, `account_ref`, `project_ref`, reserva, `idempotency_key`, hash do registro e valor em **centavos inteiros**. Custo zero vira pedido de liberação. O livro deve recusar referência diferente da reserva ou valor acima dela.

- O registro segue as regras de bytes do protocolo: campos em ordem fixa com `LP(v) = tamanho em u32 big-endian || v`, só inteiros sem sinal e texto restrito, rótulo e versão próprios, e `SHA-256` do corpo. O hash nunca é do JSON. Mudança de campo cria versão nova.
- O livro transforma a intenção em `C2F-RECEIPT-V1`, com `sequence`, horário, lotes, partidas, assinatura e chave **dele**. O Nexus não monta nem assina esse recibo, não tem a chave do livro e não usa o rótulo `C2F-RECEIPT-V1`.
- O recibo V1 não tem campo de tokens, modelo ou micro-unidades, e o verificador recusa campo desconhecido. O vínculo é pela reserva e pela `idempotency_key`; não acrescente campos ao recibo.
- `idempotency_key` usa só `[A-Za-z0-9._:-]`, de 1 a 128 caracteres. No registro, instalação, conta e projeto aparecem por referências opacas (HMAC), não por `account_id` ou `project_id`.
- Prompt, resposta e dado pessoal não entram no registro nem na intenção.
- A especificação (`docs/protocol/c2f-canonical-receipt-v1.md`), os vetores e o verificador (`tools/c2f-chain-verifier/`) ficam **no repositório que hospeda o livro**, não neste. Sem acesso a ele, registre a compatibilidade como não verificada; não recrie o formato de memória.

## Como testar

- `pytest` sem rede, com respostas simuladas: identidade ausente, reserva recusada, fallback com preço diferente, tentativa falha com uso, uso ausente, streaming interrompido, vários nós e repetição da mesma chave.
- Afirme valores inteiros exatos e o número de chamadas ao provedor e ao livro, não só o status HTTP.
- Registro de medição: vetor fixo com bytes e hash esperados; o mesmo uso gera o mesmo hash, e qualquer campo alterado muda o hash.
- Intenção de consumo: centavos inteiros exatos, repetição com a mesma chave e ausência de `sequence`, partidas e assinatura do livro.
- Com acesso ao repositório do livro, confira o recibo gerado por ele com o verificador: só a saída `0` é sucesso. Sem acesso, registre como não verificado.
- Apague o Redis durante o teste: saldo e cobrança não podem mudar.
