---
id: "BATCH-174"
title: "Estender mdd eval para skills locais e implementar prova de valor ponta a ponta do ARCH-021"
status: "ready-for-review"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "mdd eval --local e prova E2E do ARCH-021 publicados em 14b989f; revisão favorável e CIs verdes. Falta homologar."
request: "REQ-172"
---

# BATCH-174 · `mdd eval` local e prova E2E (`ARCH-021`)

[REQ-172](../../human-requests/onda-16-skills-locais-aprendizado-continuo/req-172.md) · [Guia da Onda 16](../../human-requests/onda-16-skills-locais-aprendizado-continuo/README.md).

## Live Todo List

- [x] Confirmar Etapa 1 (`REQ-170`, `REQ-171` e `REQ-173`) integrada e verde na `main`. [Node CI 52007160876](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52007160876) (11 de 11 jobs) e [MDD Python 52007160905](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52007160905) (4 de 4), em `b223b0f`.
- [x] Estender `tools/mdd-client/src/mdd_client/skill_eval.py` para skills locais com métricas determinísticas.
- [x] Criar `tools/mdd-client/tests/test_arch021_local_skills_e2e.py` provando todos os 5 passos do `ARCH-021` (incluindo 2 syncs reais).
- [x] Validar MDD Python CI 4/4 (`pytest >= 95%`, `ruff` 0) e Node CI 11/11 verdes: [MDD Python 52015155937](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52015155937) (4 de 4 jobs) e [Node CI 52015155919](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52015155919) (11 de 11), em `14b989f`.
- [x] Revisão independente favorável.
- [ ] Homologação humana (Otávio).

## Recibo do Executor A (26/12/2026)

Base `b223b0f`, branch `main`. Categoria B, sem deploy e sem tocar em satélite. Commit `14b989f`, 6 arquivos.

| Item | Entrega |
| --- | --- |
| 1. Avaliação local | `mdd eval --local`, com `--path`, `--skill`, `--isolated-from` e `--json`. Regra `terms/v1` e métricas `reincidencia_evitada`, `ativacoes_indevidas` e `linhas`, em JSON determinístico |
| 2. Prova de ponta a ponta | `test_arch021_local_skills_e2e.py`, com 6 testes: os cinco passos do ARCH-021, com syncs reais, e a reversão completa. Dura cerca de 15 s |
| 3. Testes da avaliação | `test_eval_local.py`, com 47 casos |

**Métricas:** `reincidencia_evitada` conta os casos do Teste positivo em que a skill é acionada em todos os clientes instalados; não mede erros evitados na prática. `ativacoes_indevidas` conta os casos do Contraexemplo que acionam a skill, mais os casos positivos acionados por uma cópia em projeto passado em `--isolated-from`. `linhas` é o tamanho do `SKILL.md`.

**JSON:** `status`, `scope`, `project` (só o nome da pasta), `rule`, `skills`, `passed`, `failed`, `metrics{reincidencia_evitada, ativacoes_indevidas, linhas}`, `isolated_from[{project, clients[]}]`, `orphans[]`, `without_scope[]` e `results[{skill, status, failures[], warnings[], metrics{...}}]`.

**Saídas:** 0 em `EVAL-PASS` e `EVAL-EMPTY`; 1 em `EVAL-FAIL`, uso inválido ou raiz da matriz.

**Itens menores da reconferência da Etapa 1, corrigidos aqui:** repetir um `rollback` interrompido não registra mais a versão errada como retirada, e o `promote-check` não trata mais referência de código, como `requests.get`, como domínio privado.

### Rodada 2: correções da revisão independente

Primeira passada favorável com ressalvas, sem bloqueante: 2 itens importantes e 4 menores. A reconferência foi favorável e liberou o commit.

- **Importante:** contraexemplo sem conteúdo real (`-`, `N/A` ou comentário) era aprovado e contado como verificado. Agora, caso de Teste positivo ou Contraexemplo com menos de 2 termos reprova (`no subject to test`) e não é contado.
- **Importante:** o ajuste do `promote-check` tinha deixado passar `github.com/<dono>/<repo>`. Agora `github.com` sozinho passa, e o endereço com dono é acusado como `private repository`, salvo oito donos públicos de infraestrutura: `actions`, `github`, `cli`, `python`, `nodejs`, `microsoft`, `astral-sh` e `pytest-dev`.
- **Menor:** a saída `--local --json` dependia da codificação do console no Windows. Agora é ASCII, e a saída em texto escapa o que não cabe na página de código.
- **Menor:** item de Gatilho com menos de 2 termos gera aviso em `results[].warnings`, sem reprovar.
- **Menor:** o E2E não cobria a falha de isolamento. O passo 3 agora exige PASS limpo e `EVAL-FAIL` com cópia plantada no projeto B. O campo `isolated_from` é novo, e `casos_em_outros_projetos` só conta projeto com pasta de cliente examinável.
- **Menor:** este recibo atribuía ao `mdd-client` o total de testes, que é da suíte Python inteira.

### Validação final (Windows, Python 3.12.4; reexecutada pelo Revisor)

| Verificação | Resultado |
| --- | --- |
| `pytest` da suíte Python (`mdd-client`, `mdd-hub` e `tools`) | 1595 aprovados, 1 pulado, cobertura de 97,23%. O pulado é um teste de link simbólico em `test_infra.py`, que esta máquina não permite; não é da onda |
| E2E | 6 testes, cerca de 15 s |
| E2E e `test_eval_local.py` em cópia limpa, sem `.git`, em caminho com espaço e acento | 53 aprovados |
| `ruff check tools` e `verify_mdd.py` | 0 erros e PASS, com 11 checagens |
| `mdd eval` das skills canônicas | 29/29, com JSON idêntico, byte a byte, ao de `b223b0f` |
| `mdd eval --local --json` | bytes idênticos em 4 execuções, com ordem de criação e fim de linha diferentes; sem nome de usuário nem barra invertida |
| Mutações | 12 de 12 (executor) e 5 de 5 (Revisor) detectadas, inclusive a de isolamento, que antes escapava do E2E |

### O que a prova demonstra

Em dois projetos temporários e com os comandos reais, a prova demonstra que uma skill local só fica ativa após aprovação, é encontrada nos clientes sincronizados do projeto, não aparece no outro, é atualizada sem duplicar, pode ser revertida e sobrevive a syncs repetidos. A ativação é verificada por uma regra mecânica de palavras; o comportamento de um agente de IA real e a queda de reincidência não foram medidos.

| Passo | O que foi exercitado | Força da prova |
| --- | --- | --- |
| 1. Erro reproduzido e registrado | O registro é real; a reprodução é simulada numa função do teste | Parcial |
| 2. Proposta e aprovação | Comandos reais | Real |
| 3a. Descoberta em nova sessão | Leitura dos arquivos, com um processo novo por cliente | Real, no nível de arquivos |
| 3b. Ativação e contraexemplo | Regra de palavras; gatilho e caso escritos pelo autor do teste | Fraca |
| 3c. Não repetir o erro | O teste aplica a solução por construção; nenhum agente decide | Fraca |
| 3d. Ausência no projeto B | Ausência conferida, e cópia plantada em B é acusada | Real, como regressão |
| 4. Atualização e reversão | Comandos reais | Real |
| 5. Syncs repetidos | Sync real, duas vezes o local e duas o canônico, com hashes iguais | Real, a mais forte |

### Limites

- As métricas comparam palavras, não significado, e a regra ignora negação. Um contraexemplo como `- Lorem ipsum` passa.
- O contraexemplo é testado só contra a própria skill. Acionamento cruzado entre skills locais do mesmo projeto não é medido.
- Da "Prova de valor" do ARCH-021, ficaram sem medição outro agente de IA real, tempo até a resolução e reincidência em tarefa comparável. A REQ-172 não os exige; a decisão está no [REP-047](../../reports/REP-047-onda-16-skills-locais-aprendizado-continuo.md), seção 2.
- **Menor em aberto:** em skill editada à mão, um subtítulo (`### Casos`) dentro da seção de casos é lido como caso e reprova. Erra para o lado seguro.
- Localmente, só Windows com Python 3.12. Ubuntu e Python 3.11 foram exercitados só na CI.
- `tools/mdd-client/evals/skills/README.md` ainda não cita o `--local`; estava fora do escopo.

## Publicação e CIs (26/12/2026)

Publicado em `14b989f`, com [Node CI 52015155919](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52015155919) (11 de 11 jobs) e [MDD Python 52015155937](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52015155937) (4 de 4: Ubuntu e Windows, Python 3.11 e 3.12) verdes. A prova E2E, com o sync real, rodou nos dois sistemas. Retorno no [REP-047](../../reports/REP-047-onda-16-skills-locais-aprendizado-continuo.md). Homologação humana aberta.
