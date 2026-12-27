---
name: c2f-nexus-kafka-horizontal-scale
description: "LEIA ANTES de alterar tópicos, chaves de partição, producer, consumer, offset, outbox, DLQ ou réplicas do Conn2Flow Nexus. Se não ler: evento perdido ou repetido, chamada de IA cobrada em dobro, ordem quebrada e estado preso a uma réplica."
user-invocable: false
---

# Kafka e escala horizontal

# ⚡ Gatilho Obrigatório
- **TRIGGER**: Criar ou mudar evento, tópico, chave, producer, consumer, worker, política de retry, DLQ ou número de réplicas e partições.
- **SKIP APENAS SE**: A mudança não publica, consome nem guarda estado entre requisições.
- **CONSEQUÊNCIA DE IGNORAR**: Perda de tarefa ou efeito duplicado sob queda e rebalanceamento.

---

## Tópicos e chaves

- Kafka em KRaft, sem ZooKeeper. A chave é obrigatória e determinística; nunca aleatória, nula ou baseada em horário:

| Assunto | Chave |
| --- | --- |
| Tarefa | `task_id` |
| Orçamento | `issuer_id:account_id:asset` |
| Licença | `license_id` |
| Memória | `workspace_id` |

- A ordem só existe dentro da partição. Aumentar partições muda o destino das chaves: planeje a migração, não faça a quente.
- Todo evento traz `event_id` único, tipo, versão do esquema, `installation_id`, `account_id`, `project_id`, `budget_reservation_id` e `idempotency_key`. Reenvio mantém o mesmo `event_id`.
- Segredo não entra em evento, chave nem cabeçalho.

## Publicação (outbox)

- Mudança de estado e evento são gravados na **mesma transação** de um armazenamento durável; um publicador separado envia e marca como enviado.
- Gravar o estado e chamar o broker em seguida, sem outbox, é proibido quando a perda do evento importa.
- Producer com `acks="all"` e idempotência ativa. Isso evita duplicata do próprio producer, não do efeito no consumidor.
- Redis com TTL não serve de outbox nem de registro durável de idempotência.

## Consumo

1. `enable_auto_commit=False`.
2. Valide o esquema antes de qualquer efeito.
3. Registre `event_id` e efeito de forma atômica. Se já existe, não repita o efeito.
4. Só então confirme o offset, com o **próximo** a ler (`offset + 1`), por partição.

- Nunca confirme offset além de mensagem ainda sem desfecho. Com concorrência, confirme só o trecho contíguo concluído.
- No rebalanceamento, pare de iniciar trabalho e confirme apenas o concluído. Ajuste `max_poll_interval_ms` à chamada de IA mais longa.
- Efeito externo não entra na transação. Antes de chamar o provedor, grave a tentativa; se o processo cair sem resposta, **reconcilie antes de repetir ou cobrar**.
- Limite trabalho em voo e pause a partição quando o destino estiver lento. Fila em memória sem limite é proibida.

## Retry e DLQ

- Falha transitória: número limitado de tentativas, espera crescente com variação. Payload inválido e falha permanente vão direto para `c2f.dlq.<tópico>`.
- Confirme o offset original só depois da gravação confirmada na DLQ. Se ela falhar, não confirme.
- A DLQ guarda `event_id`, tópico, partição, offset, tentativas, código do erro e horário. Metadados e logs não trazem prompt, resposta ou credencial; o payload tem acesso restrito e retenção definida.
- Reprocessar é ação explícita, preserva `event_id` e passa pela mesma idempotência. A DLQ tem alarme.

## Réplicas sem estado

- Qualquer réplica atende qualquer requisição: sessão, tarefa, limite de uso e progresso não ficam em memória do processo nem em disco local.
- Diferencie vivo (*liveness*) de pronto (*readiness*). Ao receber `SIGTERM`, saia do balanceador, conclua ou devolva o trabalho e feche o consumer.
- Responda `202` só depois de a tarefa estar gravada de forma durável.

## Como testar

- `pytest` com dublês determinísticos, sem exigir broker. O dublê registra a ordem entre efeito e commit.
- Casos: mesmo `event_id` duas vezes gera um efeito; queda depois do efeito e antes do commit; queda depois da chamada ao provedor; payload corrompido; DLQ indisponível; rebalanceamento com trabalho em voo; mensagem 2 concluída antes da 1.
- Confirme que cada teste falha quando o commit acontece antes do efeito.
- Teste com broker real à parte; se não rodar, registre como não verificado.
