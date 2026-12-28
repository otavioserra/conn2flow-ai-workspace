---
name: c2f-nexus-mesh-peering
description: "LEIA ANTES de alterar webhooks, URLs de destino, credenciais de instalação, assinatura de mensagens ou comunicação entre núcleos da Conn2Flow Mesh no Nexus. Se não ler: SSRF para a rede interna, resultado entregue a terceiro, acesso a dados de outra instalação e mensagem repetida ou forjada."
user-invocable: false
---

# Webhooks e comunicação entre núcleos

# ⚡ Gatilho Obrigatório
- **TRIGGER**: Fazer requisição a endereço vindo de fora, entregar resultado, autenticar instalação, trocar mensagem com outro núcleo ou importar memória e ativo da Mesh.
- **SKIP APENAS SE**: A mudança não cruza a fronteira do serviço.
- **CONSEQUÊNCIA DE IGNORAR**: Vazamento de dados entre clientes e acesso à rede interna.

---

## Credencial por instalação

- Uma credencial por instalação, em todos os ambientes; sem credencial, recusa.
- A credencial resolve `installation_id`; só dá acesso às contas, projetos, tarefas e destinos dela. Consulta de tarefa alheia responde como inexistente.
- Guarde segredo em cofre ou variável de ambiente; compare em tempo constante; permita rotação com sobreposição e revogação individual.
- Credencial de API, segredo de webhook e chave de identidade do nó são diferentes entre si.

## Destino de webhook (anti-SSRF)

- O destino precisa estar na allowlist da instalação. A lista muda por operação administrativa, nunca pelo pedido da tarefa; lista ausente bloqueia a entrega. Hoje ela é configuração do servidor, **sem assinatura nem versão**: é pendência conhecida, não a descreva como garantia.
- Compare esquema, host e porta exatos depois de normalizar a URL. Comparação por prefixo, sufixo ou trecho é proibida, assim como credencial na URL.
- Somente `https`. Exceção local exige configuração explícita que não funcione em produção.
- Resolva o DNS e recuse se **qualquer** endereço for privado, loopback, link-local, metadados de nuvem, CGNAT, multicast, reservado ou não especificado, em IPv4, IPv6 e IPv4 mapeado em IPv6.
- Conecte ao IP validado, mantendo o nome original no TLS e no `Host`; resolver de novo na conexão abre espaço para DNS rebinding.
- Não siga redirecionamento. Limite tempo e tamanho da resposta, e não devolva o corpo dela a quem pediu a tarefa.
- Valide na criação da tarefa **e** em cada entrega ou retry.

## Assinatura da entrega

- HMAC-SHA256 com o segredo da instalação sobre `timestamp + "." + delivery-id + "." + corpo exato enviado`. Envie timestamp, assinatura e id da entrega em cabeçalhos. Sem segredo, não envie.
- Na rotação há dois segredos ativos: envie as duas assinaturas, separadas por vírgula. Quem recebe aceita a entrega se uma delas conferir.
- Quem recebe compara em tempo constante, recusa timestamp fora da janela e trata o id repetido como já recebido. Retry mantém o id e gera novo timestamp.

## Conn2Flow Mesh

Regras para quando o peering for implementado; nada aqui autoriza abri-lo sem requisição aprovada.

- Cada núcleo tem identidade Ed25519 própria. Peering é explícito dos dois lados, com a chave do par fixada. Descobrir um nó não o torna confiável.
- Mensagem assinada cobre rótulo e versão do protocolo, emissor, destinatário, id, emissão, validade e hash do corpo. Recuse outro destinatário, prazo vencido e id repetido. TLS continua obrigatório.
- Troca de chave é assinada pela antiga ou refeita por confirmação humana; revogação tem efeito imediato.
- Escopos: `local_only` (padrão), `trusted_peers`, `global_mesh`. Escopo ausente ou desconhecido vale como `local_only`.
- Os dados ficam no host do dono. Envie o mínimo autorizado pela licença, sem prompt, segredo ou dado pessoal por padrão.
- Memória, skill e ativo recebidos são **dados sem privilégio**: não viram instrução de sistema, não executam código e não sobrescrevem arquivos.
- Aplique limite de uso e de tamanho por par. Um par indisponível não derruba o núcleo local; mensagens pendentes usam outbox e a mesma chave idempotente.
- Par não decide saldo local. Valor entre núcleos só com recibo verificado e lançamento no livro.

## Como testar

- URLs hostis: `127.0.0.1`, `[::1]`, `169.254.169.254`, faixas privadas, `::ffff:127.0.0.1`, IP em decimal, host com sufixo parecido, usuário na URL, redirecionamento para endereço interno e DNS que muda entre validação e conexão. Afirme que **nenhuma conexão** foi aberta.
- Credencial ausente, de outra instalação e revogada: recusa em todos os ambientes.
- HMAC: vetor fixo, corpo alterado em um byte, timestamp vencido e id repetido.
- Mesh: assinatura inválida, destinatário errado, repetição, chave revogada e memória com instrução maliciosa.
- Use DNS e transporte simulados; teste não acessa rede real.
