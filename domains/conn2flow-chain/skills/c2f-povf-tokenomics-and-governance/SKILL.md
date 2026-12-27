---
name: c2f-povf-tokenomics-and-governance
description: "LEIA ANTES de implementar ou simular PoVF, emissão e queima, C2FU, C2FC, vC2F, quóruns, votação, elegibilidade ou licença C2F-PIL. Se não ler: moeda emitida sem aprovação, volume fabricado premiado, boicote que derruba votação e voto ligado à pessoa."
user-invocable: false
---

# PoVF, economia e governança

# ⚡ Gatilho Obrigatório
- **TRIGGER**: Escrever regra ou simulação de recompensa, emissão, queima, reputação, licença, royalty, elegibilidade, voto ou quórum.
- **SKIP APENAS SE**: O trabalho só codifica ou verifica recibos já definidos; use `c2f-crypto-and-merkle-ledger`.
- **CONSEQUÊNCIA DE IGNORAR**: Risco financeiro e regulatório, e governança capturável.

---

Estas são invariantes de projeto, não descrição do que já funciona. Emissão circulante, saque, transferência entre contas, pagamento a terceiros com crédito e votação vinculante só com requisição aprovada que os cite. Todos, menos a votação, exigem também parecer jurídico. Regra legal ou tributária só entra com fonte conferida por profissional.

## Tríade: três registros que não se misturam

| Unidade | O que é | Proibido |
| --- | --- | --- |
| `C2FU` | Crédito de uso, pré-pago e fechado: a mesma conta compra e consome serviços da plataforma. Para o público, "Créditos Conn2Flow". | Saque, transferência, apresentar como moeda ou investimento |
| `C2FC` | Moeda do protocolo. Só em simulação (*shadow mode*) até aprovação expressa. | Emitir saldo circulante a partir da simulação, prometer rendimento |
| `vC2F` | Reputação intransferível, separada por domínio de atuação. | Vender, transferir, converter em voto; usar doação como autoridade técnica |

- Valor devido por trabalho aceito é conta a pagar, em livro próprio, e não expira como bônus.
- Oferta simulada: `S[t+1] = S[t] + E[t] - B[t]`, com teto `E[t] <= B[t] + δ · S[t]`. `δ` é razão de inteiros, e o teto arredonda para baixo.
- PoVF atesta trabalho útil e elegibilidade. Consenso ordena e finaliza lançamentos. São camadas e crates separados.
- **Nenhuma recompensa depende de volume que o próprio participante consegue gerar.** Conte só contraparte independente, com teto por par e exclusão de partes relacionadas. O mesmo trabalho não é remunerado duas vezes.

## Governança

- **1 Pessoa Elegível = 1 Voto por proposta**, com várias chaves recuperáveis. Saldo, `C2FC` e `vC2F` não dão voto extra.
- `Ea` são as pessoas elegíveis ativas, congeladas na abertura da proposta. `S` são votos a favor e `N`, contrários; abstenção não conta.

| Nível | Regra | Patamar (proposta, a confirmar) |
| --- | --- | --- |
| Minoria, `30%` | Poder de freio: a minoria que atinge o patamar exige segundo turno ou auditoria. Não aprova proposta. | 30% dos votos válidos |
| Ordinário, `50%+1` | `S > N` e mínimo de votos **a favor** sobre `Ea` | 15% de `Ea` |
| Constitucional, `3/5` | `5·S >= 3·(S+N)` e mínimo de votos **a favor** sobre `Ea`, em dois turnos com texto idêntico | 30% de `Ea` |

- **Não premie boicote**: é proibido exigir participação mínima. Trocar um voto contrário por ausência nunca pode derrubar uma proposta que passaria.
- Percentuais sobre `Ea`, janelas e carências são parâmetros versionados, não constantes espalhadas.
- Compare quóruns por multiplicação cruzada de inteiros. Proposta sem votos nunca é aprovada.
- No período fundacional a governança é consultiva, declarada como tal, com critério de saída escrito.
- Inclusão, recusa e revogação de elegibilidade têm registro auditável, contagem pública e recurso. Biometria nunca é obrigatória.
- Voto aprova especificação assinada e hash de build reproduzível. Ele **não executa código** nem altera skills na máquina de ninguém; o operador verifica e ativa.

## Cédula por assinatura cega

1. A pessoa se autentica; o cadastro marca a retirada da cédula daquela eleição e assina às cegas um vale.
2. O voto é depositado depois, sem identificação, em janela de lote.
3. O vale serve a uma única eleição e é gasto uma única vez.

- O cadastro sabe quem participou, nunca como votou. Não registre IP, conta, carteira ou horário exato junto ao voto.
- Recuperar a conta antes de votar devolve o acesso à **mesma** cédula já retirada; depois de votar, não há nova cédula. Vales emitidos e elegíveis são contagens públicas.
- Use esquema padronizado e biblioteca revisada (por exemplo, RSA cego do RFC 9474). Ed25519 comum não é assinatura cega, e circuito ou esquema próprio é proibido.

## Licença `C2F-PIL`

- Manifesto assinado com identificador do ativo, `content_sha256`, versão da licença, autor e permissões separadas: `allow_human_install`, `allow_ai_rag_read`, `allow_ai_derivative`, `allow_ai_training`, `commercial_use`.
- Consentimento é explícito: permissão ausente ou desconhecida é negada. Permitir leitura por IA não permite treino.
- Registro com horário é alegação, não prova de autoria. Ativo importado fica em quarentena e pode ser contestado.
- Royalty é rateado por período dentro do gasto de **cada pagador**, entre versões licenciadas realmente incluídas no contexto dele. Não há bolsa global, liquidação por chamada nem alegação de "influência" na resposta do modelo.

## Como testar

- `proptest`: conservação da oferta, teto de emissão, rateio que soma o total e a propriedade de boicote (reduzir `N` nunca reprova proposta aprovada).
- Fronteiras exatas: empate, `50%+1`, `3/5`, um voto abaixo e um acima do mínimo, zero votos e `Ea` pequeno.
- Simulação sintética com semente fixa: conluio entre comprador e vendedor, identidades falsas, bloco coordenado e baixa participação. O fraudador não pode ter lucro líquido depois das taxas.
- Voto: vale repetido e vale de outra eleição são recusados; conta recuperada antes do voto usa a mesma cédula, e depois dele não vota de novo; os registros não permitem ligar pessoa e voto.
