---
name: c2f-crypto-and-merkle-ledger
description: "LEIA ANTES de alterar recibo canônico, assinatura Ed25519, chaves, árvore de Merkle, partidas dobradas ou verificador da Conn2Flow Chain. Se não ler: bytes incompatíveis entre linguagens, assinatura sobre JSON, livro reescrito, dado pessoal em registro imutável e fraude sem alarme."
user-invocable: false
---

# Criptografia, recibo canônico e livro Merkle

# ⚡ Gatilho Obrigatório
- **TRIGGER**: Codificar, assinar, verificar, exportar ou ancorar recibos; mudar chaveiro, plano de contas, operação, folha, raiz ou prova.
- **SKIP APENAS SE**: A mudança não lê nem produz recibo, chave, saldo ou raiz.
- **CONSEQUÊNCIA DE IGNORAR**: Recibo recusado pelo verificador ou saldo errado aceito como válido.

---

A especificação é `docs/protocol/c2f-canonical-receipt-v1.md`, com os vetores oficiais, no repositório que hospeda `tools/c2f-chain-verifier/`. Esta skill resume; em divergência entre texto, vetores e verificador, pare e trate como defeito.

## Recibo canônico V1

- Assinam-se **bytes montados campo a campo**, nunca JSON nem a saída de `serde`. JSON é só transporte.
- Todo campo é `LP(v) = tamanho em u32 big-endian || v`. Inteiros são big-endian, sem sinal, até 2^63-1; no JSON, `u64` é string decimal sem zero à esquerda, e bytes são hexadecimal minúsculo.
- Ordem do corpo: rótulo `C2F-RECEIPT-V1`, `format_version` (u16 = 1), `key_id`, `issuer`, `sequence`, `occurred_at_ms`, `operation` (u16), `account_ref`, `project_ref`, `idempotency_key`, `business_ref`, `asset`, `amount_cents`, `lot_origin` (u16), `lot_expires_at_ms`, quantidade de partidas (u16) e as partidas.
- Cada partida: `ledger_account` (u16), `side` (u8: 1 débito, 2 crédito), `lot_ref`, `amount_cents`. São de 2 a 1024, em ordem estritamente crescente de `(ledger_account, side, lot_ref)`.
- `key_id` e as referências têm 16 bytes. `sequence`, horários e valores são `u64`. Na V1, `asset` é exatamente `BRL_CLOSED_CREDIT`.
- `receipt_hash = SHA-256(corpo)` e `signature = Ed25519(corpo)`. **Assina-se o corpo, não o hash.**
- Leitura estrita: recuse campo desconhecido, byte sobrando, código fora da tabela e codificação não canônica. Nunca normalize.
- A V1 nunca muda de significado. Campo, ordem, tipo, conta ou operação nova exige rótulo e versão novos.

## Chaves

- `key_id` = 16 primeiros bytes de `SHA-256(LP("C2F-KEY-ID-V1") || LP(chave pública))`.
- Finalidades `receipt` e `root` usam chaves diferentes; chaveiro `test` nunca vale em `live`, e as chaves dos vetores são públicas.
- Chave antiga continua no chaveiro depois da rotação. Recibo de chave comprometida só vale com raiz confiável anterior ao comprometimento ou reatestação válida.
- Chave privada nunca entra em repositório, banco, log, exportação ou mensagem de erro.
- Cada tipo de documento assinado tem rótulo próprio, para que a assinatura de um não sirva a outro.

## Merkle e raiz semanal

- Corpo da folha: `LP("C2F-LEAF-V1") || LP(receipt_hash) || LP(signature)`.
- `folha = SHA-256(0x00 || corpo)`, `nó = SHA-256(0x01 || esquerdo || direito)`, árvore vazia = `SHA-256("")`. Os prefixos são um byte cru.
- Nó ímpar **sobe sem alteração**; nunca é duplicado (igual ao RFC 6962).
- Raiz `C2F-MERKLE-ROOT-V1`: semana de segunda-feira 00:00 UTC, limite final exclusivo, encadeada por `previous_root_id`, inclusive semana vazia. Raiz publicada não é refeita.
- A prova de inclusão não garante que nada foi omitido; isso exige o livro completo. Guardar raízes com terceiros é o que detecta reescrita por quem tem as chaves.

## Livro

- Partidas dobradas: débitos = créditos = `amount_cents` em cada recibo. Um recibo por transação, com todas as partidas.
- Só acrescenta. Correção é recibo novo; `UPDATE` ou exclusão de lançamento é proibido.
- `sequence` começa em 1 e não tem buraco; `idempotency_key` é única no livro. Repetir a operação devolve o resultado gravado, sem novo lançamento.
- Nenhum saldo fica negativo. Reserva fecha uma única vez e por inteiro, e o consumo não passa do reservado.
- Há **uma autoridade de saldo por livro**. O verificador recalcula e acusa; nunca corrige, assina ou grava.
- Livros de créditos de uso, contas a pagar, reputação e moeda são separados. Não lance um ativo no livro de outro.

## Zero dado pessoal

- Nome, e-mail, documento, IP, prompt, resposta de IA e texto livre não entram em recibo, folha, raiz, DID ou alarme.
- Referência é 16 bytes aleatórios persistidos ou `HMAC-SHA-256` com segredo, truncado. Hash simples de id, e-mail ou documento é proibido, porque se descobre por tentativa.
- O vínculo entre referência e pessoa fica fora do livro, apagável. DID identifica nó ou chave, não a pessoa civil.

## Como testar

- Confira os vetores oficiais em Rust e em outra implementação independente: mesmos bytes, hash, assinatura e raiz. Teste também cada item inválido.
- Com `proptest`, prove ao menos: ida e volta do corpo; byte trocado, cortado ou acrescentado é recusado ou vira outro recibo; débitos = créditos; saldo nunca negativo; repetição não muda saldo; Merkle igual ao RFC 6962 para qualquer quantidade de folhas; prova com um bit trocado falha.
- Para cada alarme novo, inclua um caso que o dispara e um livro válido que não o dispara.
- Rode `c2f-chain-verifier verify-ledger --export <arquivo> --keyring <arquivo>`: só a saída `0` é sucesso.
