---
id: "FEAT-050"
title: "Validar e sincronizar skills atualizadas (fim do PayPal global e trava remota de deploy)"
status: "APPROVED"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Revisar os commits locais 45e02b0 e 6df8390 na matriz de skills (c2f-environment-configuration e c2f-global-variables) e propagar oficialmente aos satélites."
---

# FEAT-050 · Validar e sincronizar skills atualizadas (fim do PayPal global e trava remota de deploy)

Encaminhado pelo Arquiteto Master de Sistema + Temas (`conn2flow:REQ-437` / `BATCH-447`, em 25/12/2026) a pedido do Engenheiro Chefe. Não autoriza execução automática.

## Situação

- A frente **Sistema** (Onda 4 — Core `REQ-382` e Site `REQ-275`) aposentou o modo global do PayPal no Core: tanto PayPal quanto Stripe agora operam exclusivamente pelo cadastro de Gateways.
- A integração **Sistema + Temas** (`REQ-437` / `BATCH-447`) adicionou também a exigência de `--confirmar-remoto` + ID explícito em `project:deploy` / `project:update-system` e `--target` explícito em `manager:update-all`, `manager:sync-files` e `db:update` para destinos remotos.
- Durante o `BATCH-447`, a matriz de skills recebeu dois commits locais (`45e02b0` e `6df8390`) atualizando `c2f-environment-configuration` e `c2f-global-variables` (e a regra do deploy).
- A governança oficial de skills, traduções (hash pairing SHA-256) e propagação para os repositórios satélites pertence ao `conn2flow-ai-workspace`.

## Aceite

- [ ] Auditar os dois commits locais (`45e02b0` e `6df8390`) na matriz de skills verificando se `c2f-environment-configuration` e `c2f-global-variables` refletem fielmente o fim do PayPal global (sem chaves `PAYPAL_*` no `.env`) e a trava remota de deploy.
- [ ] Garantir paridade bilíngue e hash pairing SHA-256 conforme `c2f-multilingual-skills-governance`.
- [ ] Propagar oficialmente as skills atualizadas para os repositórios satélites (`conn2flow`, `conn2flow-site`, demais ativos) usando o fluxo oficial (`ai:sync` / sincronização de satélites), sem cópia manual.
- [ ] Validar `php cli/c2f.php ai:sync` verde nos alvos aplicáveis e consolidar commit/push quando autorizado pelo Engenheiro Chefe.

## Situação após a Onda 12 (25/12/2026)

- **Feito:** auditoria e paridade bilíngue na matriz (`REQ-155`, commit `5e824b7`); skills publicadas em `conn2flow-app` e `conn2flow-nexus` (`REQ-157`).
- **Aberto:** os outros sete satélites e `ai:sync` no `conn2flow` ([FEAT-053](FEAT-053-alinhar-kits-regras-e-rollout-dos-satelites-pulados.md)). O código correspondente ainda não está na `origin/main` do Core; as skills avisam disso.

Aguarda homologação de Otávio ([REP-043](../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md)).
