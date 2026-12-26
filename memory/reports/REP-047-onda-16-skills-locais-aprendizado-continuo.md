---
id: "REP-047"
title: "Onda 16 · Aprendizado contínuo e skills locais dos projetos"
status: "ready-for-review"
date: "2026-12-26"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Ciclo mdd learn, sync de skills locais, mdd eval local e personas publicados, com CIs verdes. Falta homologar."
summary_medium: "Retorno das REQ-170 a REQ-173 a Otávio e ao Arquiteto Master.\nAs duas etapas estão publicadas na matriz com Node CI 11/11 e MDD Python 4/4 verdes: ciclo mdd learn, sync, personas, mdd eval local e prova de ponta a ponta do ARCH-021.\nFaltam as decisões da seção 2 e a homologação, exclusiva de Otávio."
request: "REQ-170, REQ-171, REQ-172, REQ-173"
batch: "BATCH-172, BATCH-173, BATCH-174, BATCH-175"
---

# Onda 16 · Aprendizado contínuo e skills locais

Projeto conn2flow-ai-workspace, branch main, topologia dupla com revisão independente, autonomia autonomo_monitorado, categoria B, somente a matriz. Execução em 26/12/2026, a partir de `175219c`. Sem deploy.

Links: [guia da onda](../human-requests/onda-16-skills-locais-aprendizado-continuo/README.md) · lotes [172](../implementation/onda-16-skills-locais-aprendizado-continuo/batch-172.md), [173](../implementation/onda-16-skills-locais-aprendizado-continuo/batch-173.md), [174](../implementation/onda-16-skills-locais-aprendizado-continuo/batch-174.md) e [175](../implementation/onda-16-skills-locais-aprendizado-continuo/batch-175.md) · [ARCH-021](../backlog/ARCH-021-evolucao-skills-locais.md) · [DEC-015](../decisions/DECISION-LOG.md)

## 1. Resultado

Um projeto já pode registrar um erro resolvido, propor uma skill local, ativá-la com aprovação, espelhá-la nos seus clientes de IA e voltar atrás. As duas etapas estão publicadas na matriz, com as CIs verdes e parecer favorável nas quatro requisições.

Em dois projetos temporários e com os comandos reais, a prova demonstra que uma skill local só fica ativa após aprovação, é encontrada nos clientes sincronizados do projeto, não aparece no outro, é atualizada sem duplicar, pode ser revertida e sobrevive a syncs repetidos. A ativação é verificada por uma regra mecânica de palavras; o comportamento de um agente de IA real e a queda de reincidência não foram medidos.

| Requisição | O que passa a valer | Parecer |
| --- | --- | --- |
| [REQ-170](../human-requests/onda-16-skills-locais-aprendizado-continuo/req-170.md) · `mdd learn` | `local_skills.py` e os comandos `record`, `list`, `propose-skill`, `approve`, `rollback` e `promote-check`, todos com `--path` e `--json`. `feedback.py` ganhou o rascunho, sem mudar o envio | Favorável após correções |
| [REQ-171](../human-requests/onda-16-skills-locais-aprendizado-continuo/req-171.md) · Sync | `sync-skills.cjs --local-skills --target <projeto>`, com recusa de nome reservado, aviso de cópia órfã e retirada só nominal. `generate-skills-index.cjs --help` não grava mais | Favorável após correções |
| [REQ-172](../human-requests/onda-16-skills-locais-aprendizado-continuo/req-172.md) · Avaliação e prova | `mdd eval --local`, com métricas determinísticas, e `test_arch021_local_skills_e2e.py`, com os cinco passos do ARCH-021 e syncs reais | Favorável após correções |
| [REQ-173](../human-requests/onda-16-skills-locais-aprendizado-continuo/req-173.md) · Personas e CI | Ciclo descrito em Arquiteto, Executor e Curador, em PT-BR e EN; `req077-governance.py` nos `paths` da Node CI, em push e pull request | Favorável após correções |

**Como o ciclo funciona:**

- O aprendizado fica em `memory/learnings/LRN-XXX-<slug>.md`. Segredo ou caminho pessoal detectado faz a gravação ser recusada.
- A proposta nasce `proposed`, sem efeito. A segunda ocorrência do mesmo tema atualiza a skill existente; tema só parecido é recusado até alguém escolher `--skill` ou `--new`.
- A skill ativa fica em `.gemini/skills/<projeto>-<slug>/SKILL.md`, com `scope: local`. Nomes `c2f-*` e os das skills canônicas são reservados, e a raiz da matriz é recusada.
- O `rollback` restaura a versão anterior a partir de um snapshot. O `promote-check` só gera rascunho; nunca envia.
- O sync espelha apenas nos clientes daquele projeto que já têm a pasta `skills/`. Antes de sobrescrever ou retirar uma cópia, guarda o conteúdo anterior.

### Critérios de aceite

| Critério | Situação |
| --- | --- |
| **REQ-170** · Módulo, comandos, supervisão, atualização, reversão, `promote-check` e CI | Cumprido. O `promote-check` verifica padrões e não detecta tudo (seção 2, item 5) |
| **REQ-171** · Preservação, colisão, espelhamento, `--help` e CI | Cumprido. `rollout-satellites.cjs` não precisou mudar: ele chama o sync e herda as proteções, o que foi provado com satélite simulado |
| **REQ-172** · Avaliação local, evals canônicos intactos e prova E2E | Cumprido, com CIs verdes. A força de cada passo da prova está na seção 3 |
| **REQ-173** · Personas, orçamento, sync na matriz, `mdd eval`, `paths` e CIs | Cumprido |
| **Todas** · Homologação | Aberta, exclusiva de Otávio |

## 2. Decisões pedidas ao Arquiteto Master e a Otávio

1. **O `mdd index` altera cópias de segurança.** Ele regenera um `index.md` que exista dentro de `skill-mirror-backups`. Proposta: o indexador ignorar essa pasta.
2. **As cópias de segurança do sync ficam em pasta versionável.** Uma cópia com dado privado pode entrar num commit. Decidir se `memory/learnings/skill-mirror-backups/` entra no `.gitignore` dos projetos. Elas também se acumulam, uma por cliente a cada atualização, sem limpeza automática.
3. **O `mdd learn rollback` deve retirar sozinho os espelhos da skill desativada?** Hoje exige o sync com retirada nominal, por causa da DEC-136. Até lá, a skill continua visível nos outros clientes.
4. **`--approved-by` é só uma declaração.** O comando não lê a autonomia do projeto nem impede que o autor aprove a própria proposta. Decidir se deve.
5. **Aceitar os limites do `promote-check`.** Ele deixa passar nome livre de cliente (há `--private-term` para informar), domínio solto de duas partes com terminação fora da lista (`minhaloja.pizza`), atributo como `cliente.name` e `gh repo clone dono/repo`, sem o endereço. A leitura humana do rascunho é obrigatória.
6. **`tools/mdd-client/evals/skills/README.md` não cita o `mdd eval --local`.** Ficou fora do escopo das requisições.
7. **Rollout das três personas aos satélites** fica para uma próxima onda. Até lá, os satélites divergem nelas.
8. **`c2f-persona-executor` está em 163 de 200 linhas.** Os próximos acréscimos devem condensar o texto ou ir para subskills.
9. **Duas lacunas de manutenção:** não há comando para recusar proposta, só a troca manual de `proposal_status`; e uma skill canônica nova sem prefixo `c2f-` fará falhar o teste da lista de nomes reservados, até entrar na constante.
10. **Para ciência:** a persona Arquiteto detalha a aprovação por modo de autonomia. Em `supervisionado`, só depois do aceite humano; nos modos autônomos, só se a requisição autorizar e os testes da skill tiverem sido conferidos. O Revisor considerou isso interpretação fiel do ARCH-021, não regra nova.
11. **Medir em uso real o que a prova mecânica não mede:** outro agente de IA em sessão nova, reincidência em tarefa comparável e tempo até a resolução. A "Prova de valor" do ARCH-021 cita essas medidas; a REQ-172 não as exige.
12. **Três limites do `mdd eval --local`:** o contraexemplo é testado só contra a própria skill, sem medir acionamento cruzado entre skills do mesmo projeto; a regra ignora negação; e um contraexemplo com palavras sem sentido (`- Lorem ipsum`) passa. Decidir se algum vira requisição.
13. **Menor em aberto:** em skill editada à mão, um subtítulo (`### Casos`) dentro da seção de casos é lido como caso e reprova. Erra para o lado seguro.
14. **Podar o `BATCH-INDEX.md`.** Ele tem 283 linhas e passa muito do teto de 10 itens correntes; nada foi arquivado nesta onda. A memória `04` está em 223 linhas, acima do alerta de 200 e abaixo do teto de 300: ainda não exige poda.

## 3. Evidências de teste

Preflight (FEAT-028) das quatro requisições: saída 0, sem erros nem falhas de leitura. A REQ-170 teve 2 avisos esperados: um nome de arquivo de exemplo e `local_skills.py`, que ainda seria criado.

**Etapa 1**, no Windows com Python 3.12, reexecutada pelo Revisor:

| Verificação | Resultado |
| --- | --- |
| `pytest` da suíte Python (`mdd-client`, `mdd-hub` e `tools`) | 1507 aprovados, 1 pulado, cobertura de 97,17% (`local_skills.py`: 99%) |
| `ruff check tools` e `verify_mdd.py` | 0 erros e PASS |
| `check-local-skills` e `check-rollout-tools` | 9/9 e 9/9 |
| Auditoria do sync na matriz | PASS, 0 divergentes |
| `mdd eval` das skills canônicas | EVAL-PASS, 29/29 |
| `validate-public-docs`, `check-agent-rules` e `check-public-paths --user` | saída 0 nos três |
| Orçamento de skills | 0 acima do limite, 1 perto dele (`c2f-persona-executor`, que já estava) |
| Mutações no Python | 13 de 13 (executor) e 5 de 5 (Revisor) detectadas |
| Mutações no sync | 5 de 5 (executor) e 4 de 4 (Revisor) detectadas |
| Oito satélites | conferidos antes e depois do sync, intactos |

**Etapa 2**, versão final, no Windows com Python 3.12.4, reexecutada pelo Revisor:

| Verificação | Resultado |
| --- | --- |
| `pytest` da suíte Python (`mdd-client`, `mdd-hub` e `tools`) | 1595 aprovados, 1 pulado, cobertura de 97,23%. O pulado é um teste de link simbólico em `test_infra.py`, que esta máquina não permite; não é da onda |
| `test_arch021_local_skills_e2e.py` | 6 testes, cerca de 15 s: os cinco passos do ARCH-021 e a reversão completa |
| E2E e `test_eval_local.py` em cópia limpa, sem `.git`, em caminho com espaço e acento | 53 aprovados |
| `ruff check tools` e `verify_mdd.py` | 0 erros e PASS, com 11 checagens |
| `mdd eval` das skills canônicas | 29/29, com JSON idêntico, byte a byte, ao anterior à mudança |
| `mdd eval --local --json` | bytes idênticos em 4 execuções, com ordem de criação e fim de linha diferentes; sem nome de usuário nem barra invertida |
| Mutações | 12 de 12 (executor) e 5 de 5 (Revisor) detectadas, inclusive a de isolamento, que antes escapava do E2E |

**Métricas:** `reincidencia_evitada` conta os casos do Teste positivo em que a skill é acionada em todos os clientes instalados; não mede erros evitados na prática. `ativacoes_indevidas` conta os casos do Contraexemplo que acionam a skill, mais os casos positivos acionados por uma cópia em projeto passado em `--isolated-from`. `linhas` é o tamanho do `SKILL.md`.

**Força da prova de ponta a ponta**, segundo o Revisor:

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

### Achados da revisão e desvios

Na Etapa 1, a revisão independente não encontrou bloqueante. Apontou 5 itens importantes e 8 menores, todos corrigidos antes do commit e conferidos de novo. Na Etapa 2, também não houve bloqueante: foram 2 importantes e 4 menores, corrigidos antes do commit e com reconferência favorável.

| Onde | O que houve | Situação |
| --- | --- | --- |
| REQ-170, importante | `rollback` interrompido marcava o histórico antes de trocar o arquivo | Corrigido |
| REQ-171, importante | `--confirmar-retirada` valia para tudo e podia apagar a única cópia de uma skill criada direto no cliente | Corrigido: retirada por nome, com cópia guardada |
| REQ-170, importante | `approve` rodado na matriz quebrava o sync | Corrigido: a raiz da matriz é recusada |
| REQ-170 e 173, importante | Nem o comando nem a persona diziam como completar a ativação e a reversão | Corrigido: o comando imprime o próximo passo |
| REQ-171, importante | Edição feita na cópia de um cliente era sobrescrita em silêncio | Corrigido: cópia guardada e aviso |
| Etapa 1, menores | Nomes reservados, detecção de dados privados, deduplicação, campos próprios da skill, marca `scope: local` e proteções sem teste | Corrigidos |
| Integração, antes da revisão | `rollback` que desativa a skill deixava os espelhos visíveis nos outros clientes | O sync agora acusa a cópia órfã e sai com 1 |
| Reconferência, menores | Repetir um `rollback` interrompido podia registrar a versão errada como retirada; o `promote-check` tratava código como domínio privado (`requests.get`, por exemplo) | Corrigidos na Etapa 2 |
| REQ-172, importante | Contraexemplo sem conteúdo real (`-`, `N/A` ou comentário) era aprovado e contado como verificado | Corrigido: caso com menos de 2 termos reprova e não é contado |
| REQ-172, importante | O ajuste do `promote-check` tinha deixado passar `github.com/<dono>/<repo>` | Corrigido: é acusado como `private repository`, salvo oito donos públicos de infraestrutura. `github.com` sozinho passa |
| REQ-172, menores | A saída JSON dependia da codificação do console; gatilho curto demais não avisava; o E2E não cobria a falha de isolamento; o recibo atribuía só ao `mdd-client` o total da suíte | Corrigidos |
| Abertura, desvio | O commit `6d23f7d` saiu com uma segunda linha de coautoria, além da pedida | Mantido, sem reescrever o histórico |

**Equipe:** subagentes nativos, sem redelegação. Na Etapa 1, três executores em paralelo na mesma árvore, com um dono por arquivo, e um Revisor independente. Na Etapa 2, um executor e o mesmo Revisor. Todos em Opus com esforço médio.

## 4. Limites conhecidos e o que não foi testado

- **A prova não envolve um modelo de IA.** A "nova sessão" é um processo que lê a pasta do cliente. O comportamento de um agente real, a queda de reincidência em tarefa comparável e o tempo até a resolução não foram medidos.
- **As métricas do `mdd eval --local` comparam palavras, não significado.** As definições estão na seção 3.
- **Projeto satélite real:** os cinco clientes não foram exercitados em nenhum.
- **Ambientes:** localmente, o Python rodou só no Windows com 3.12, e no Linux rodou apenas o teste Node do sync (WSL, Node 22). A suíte Python em Ubuntu e com Python 3.11, incluindo a prova de ponta a ponta com o sync real, foi exercitada só na CI, onde passou.
- **`mdd compact --apply`** não foi testado sobre as cópias de segurança.
- **Satélites:** não receberam as personas desta onda.

## 5. Encaminhamentos

- **Satélites:** levar as três personas no próximo rollout.
- **Backlog:** avaliar os itens 1, 2, 6, 9, 12 e 13 da seção 2.
- **Primeiro uso real:** escolher um projeto e um erro recorrente, testar o ciclo com um agente em sessão nova e medir reincidência e tempo.

## 6. Publicação e CIs

| Commit na `main` da matriz | Conteúdo |
| --- | --- |
| `6d23f7d` | Abertura da onda, 16 arquivos de `memory/`; não dispara CI |
| `e7c8061` | REQ-170, 4 arquivos |
| `8580f22` | REQ-171, 3 arquivos |
| `b223b0f` | REQ-173, 57 arquivos; fim da Etapa 1 |
| `14b989f91855a7f0d98220601c8273fbeb3b0a11` | REQ-172, 6 arquivos; Etapa 2. Último commit que dispara as CIs |

- **Etapa 1, em `b223b0f`:** [Node CI 52007160876](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52007160876), 11 de 11 jobs, e [MDD Python 52007160905](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52007160905), 4 de 4 (Ubuntu e Windows, Python 3.11 e 3.12).
- **Etapa 2, em `14b989f`:** [Node CI 52015155919](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52015155919), 11 de 11 jobs, e [MDD Python 52015155937](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/52015155937), 4 de 4 (Ubuntu e Windows, Python 3.11 e 3.12).
- **Fechamento:** este commit, que traz o relatório, só altera documentos em `memory/`, fora dos caminhos que as CIs observam, e não dispara CI. Valem as execuções de `14b989f`.

## 7. Roteiro de testes manuais para Otávio

Os blocos são de PowerShell, não fazem deploy e usam um projeto de teste em `%TEMP%`, fora da matriz. Os comandos dos passos 1 a 7 foram executados por agente e repetidos depois da revisão da Etapa 2, com os resultados abaixo; o passo 8 e a parte com agente do passo 4, não. Use a mesma janela do começo ao fim. Se algo sair diferente do esperado, pare e anote.

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
$env:PYTHONUTF8 = "1"
$mdd = "$PWD\.venv-mdd\Scripts\mdd.exe"
$sync = "$PWD\scripts\skills\sync-skills.cjs"
$p = "$env:TEMP\loja-teste"
New-Item -ItemType Directory -Force "$p\memory", "$p\.gemini\skills", "$p\.claude\skills", "$p\.codex\skills" | Out-Null
```

**1. Ajuda do indexador (REQ-171).**

```powershell
node scripts\skills\generate-skills-index.cjs --help
git status --short .gemini/skills/index.md
```

Esperado: a ajuda aparece e o segundo comando não mostra nada.

**2. Registrar e propor (REQ-170).**

```powershell
& $mdd learn record --path $p --kind learning --theme exportar-csv --title "Exportar CSV perde acentos no Excel" --problem "O CSV aberto no Excel mostra acentos trocados, porque foi gravado sem BOM." --reproduction "Exportar um pedido com acento em CSV e abrir no Excel." --cost "40 minutos" --solution "Gravar o arquivo com utf-8-sig." --evidence "Sem BOM os acentos aparecem trocados; com BOM, corretos." --req REQ-001 --batch BATCH-001
& $mdd learn propose-skill LRN-001 --path $p --limits "Só para CSV aberto no Excel." --counterexample "Resposta JSON de uma API não leva BOM."
& $mdd eval --local --path $p
```

Esperado: `LRN-001`; `SKP-001` como `proposed, not active`; e `EVAL-EMPTY`, porque nada está ativo.

**3. Aprovar e espelhar (REQ-170 e 171).** Leia a proposta em `memory\learnings\skill-proposals\` antes de aprovar.

```powershell
& $mdd learn approve SKP-001 --path $p --approved-by "Otávio"
node $sync --local-skills --target $p --apply
Get-ChildItem "$p\.gemini\skills", "$p\.claude\skills", "$p\.codex\skills" -Name
```

Esperado: `"status":"PASS"` e `loja-teste-exportar-csv` nas três pastas.

**4. Avaliar e usar (REQ-172).**

```powershell
& $mdd eval --local --path $p
```

Esperado: `EVAL-PASS`, com `reincidencia_evitada=1` (o caso positivo aciona a skill em todos os clientes) e `ativacoes_indevidas=0` (o contraexemplo não aciona). É uma comparação de palavras. Depois, abra um agente na pasta de teste, em sessão nova, e peça uma exportação em CSV para o Excel. Observe se ele usa a skill. Peça também uma resposta em JSON: ali ela não deve ser usada.

**5. Segunda ocorrência (REQ-170).**

```powershell
& $mdd learn record --path $p --kind learning --theme exportar-csv --title "Relatório de clientes com acentos trocados" --problem "O CSV do relatório também abre no Excel com acentos trocados." --reproduction "Exportar os clientes em CSV pelo relatório e abrir no Excel." --cost "20 minutos" --solution "No relatório, usar utf-8-sig também ao anexar linhas." --evidence "Com BOM, os acentos aparecem corretos." --req REQ-002 --batch BATCH-002
& $mdd learn propose-skill LRN-002 --path $p
& $mdd learn approve SKP-002 --path $p --approved-by "Otávio"
node $sync --local-skills --target $p --apply
& $mdd learn promote-check loja-teste-exportar-csv --path $p --private-term "Loja Teste"
```

Esperado: a proposta diz `update`, e continua existindo uma só skill. O sync avisa `[SKILL-LOCAL-SOBRESCRITA]` e guarda a cópia anterior. O `promote-check` responde `CLEAN` e grava um rascunho local, sem enviar. `CLEAN` não é garantia: leia o rascunho.

**6. Reverter (REQ-170 e 171).**

```powershell
& $mdd learn rollback loja-teste-exportar-csv --path $p --reason "Teste de reversão"
node $sync --local-skills --target $p --apply
& $mdd learn rollback loja-teste-exportar-csv --path $p --reason "Teste de desativação"
node $sync --local-skills --target $p
```

Esperado: o primeiro `rollback` diz `restored`; o segundo, `deactivated`. O último comando acusa `[SKILL-LOCAL-ORFA]` e `"status":"FAIL"`: é o correto, porque nada foi apagado dos clientes.

**7. Retirar as cópias por nome (REQ-171).**

```powershell
node $sync --local-skills --target $p --apply --confirmar-retirada loja-teste-exportar-csv
node $sync --local-skills --target $p
```

Esperado: `retirados` lista `.claude` e `.codex`, com o caminho da cópia guardada; o segundo comando dá `PASS`. A pasta `%TEMP%\loja-teste` pode ser apagada depois.

**8. Personas (REQ-173).** Leia os trechos novos, marcados com ARCH-021 em Arquiteto e Executor e na seção "Escopo Local" do Curador:

```powershell
git show b223b0f -- .gemini/skills/c2f-persona-architect/SKILL.md .gemini/skills/c2f-persona-executor/SKILL.md .gemini/skills/c2f-persona-curator/SKILL.md
```

## 8. Homologação

Exclusivamente de Otávio. Nenhuma foi feita. A fila está no tema 8 de `por-tema/`, no `conn2flow-site`, e em [PENDENCIAS-HUMANAS.md](../PENDENCIAS-HUMANAS.md).

| Requisição | Passos do roteiro | Situação |
| --- | --- | --- |
| REQ-170 · `mdd learn` | 2, 3, 5 e 6 | Pendente |
| REQ-171 · Sync e `--help` | 1, 3, 6 e 7 | Pendente |
| REQ-172 · Avaliação e prova | 4 | Pendente |
| REQ-173 · Personas e CI | 8 | Pendente |
