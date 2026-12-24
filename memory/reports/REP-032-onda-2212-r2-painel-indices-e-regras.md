---
id: "REP-032"
title: "Segunda onda de 22/12/2026 · Painel, índice de recibos e regras de entrada"
status: "ready-for-review"
date: "2026-12-22"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "REQ-123, REQ-124 e REQ-125 concluídas, com parecer técnico favorável; a REQ-125 tem ressalvas. Falta a homologação de Otávio."
summary_medium: "Retorno único do Arquiteto de Execução ao Master: resultados, nove decisões e roteiro manual de dez passos.\nSem commit, push, deploy ou escrita em satélites. Homologação exclusivamente humana."
request: "REQ-123, REQ-124, REQ-125"
batch: "BATCH-125, BATCH-126, BATCH-127"
---

# REP-032 · Retorno da segunda onda de 22/12/2026 ao Arquiteto Master

[Guia da onda](../human-requests/onda-2212-r2/README.md) · [BATCH-125](../implementation/onda-2212-r2/batch-125.md) · [BATCH-126](../implementation/onda-2212-r2/batch-126.md) · [BATCH-127](../implementation/onda-2212-r2/batch-127.md) · primeira onda: [REP-031](REP-031-onda-2212-clonagem-hub-docker-e-skills.md)

conn2flow-ai-workspace, `main`, dupla supervisionada, categoria B. Otávio aprovou as três requisições em 22/12/2026. Os três preflights saíram com código 0.

## 1. Resultado e decisões

As três entregas estão prontas para os testes manuais (seção 7) e a homologação de Otávio.

- **Painel VS Code:** os comandos executam o PHP direto, sem passar pelo terminal que abria a janela "Abrir com".
- **Índice de recibos:** o cliente `mdd` deixou de apagar a lista de recibos do Hub.
- **Regras de entrada:** as instruções de Cursor, Gemini e Claude na matriz apontam só para `memory/`.

| Requisição | Rodadas | Parecer do revisor independente |
| --- | --- | --- |
| REQ-123 · Painel | 2 | Favorável |
| REQ-124 · Índice e diagnóstico da memória | 2 | Favorável |
| REQ-125 · Regras e verificador | 3 | Favorável, com ressalvas |

**Decisões para o Master**

1. **Corrigir o índice de recibos também no Core.** `c2f memory:index`, rodado na matriz, ainda troca a lista de recibos por uma tabela vazia. O defeito está em `cli/src/Support/Memory/Indexer.php:288-314` e foi visto por leitura. **Recomendo** abrir requisição no Core e não rodar esse comando na matriz até lá.
2. **Despachar ao Core a correção do release no Windows.** No CLI direto, uma mensagem com várias linhas corta os argumentos: quem escolhe `manual` roda em automático. O painel já se protege. **Recomendo** prioridade alta e evitar mensagem de várias linhas no CLI até a correção. O [encaminhamento](../human-requests/onda-2212-r2/core-release.md) está pronto, sem despacho.
3. **Corrigir os kits e o modelo de projeto novo.** Os kits em `templates/` ainda dizem "sdd numerados" (14 avisos), e o `02-policy.md` do modelo, em português e inglês, ainda aceita `sdd/` como alternativa em projetos legados. Projetos criados a partir deles nascem com a regra antiga. **Recomendo** uma requisição própria, antes dos satélites.
4. **Corrigir as regras nos satélites.** Seis repositórios têm regras que contradizem a orientação atual (números na seção 2). **Recomendo** esperar os kits e depois tratar um projeto por vez.
5. **Arquivar o excesso de memória.** Requisições, lotes, relatórios e checklist passam do limite de dez itens ativos. Há um [plano em cinco etapas](../raw/active/onda-2212-r2/batch-126/diagnostico-janela.md), não executado. **Recomendo** aprovar primeiro as etapas 1 e 2, que usam só itens homologados, com ensaio em cópia. Não usar `mdd compact` no modo padrão: ele escolhe por data e arquivaria relatórios ainda abertos.
6. **Anotações à mão no índice de recibos.** O Hub reescreve `memory/raw/inbox/index.md` a cada recibo e apaga o que foi anotado ali. **Recomendo** aceitar por ora, não anotar nesse arquivo e corrigir quando houver lote no Hub.
7. **Atualizar os textos do painel.** Os guias não citam a execução direta nem as novas recusas, e o comando "Validar 36 Skills" valida 49. **Recomendo** um lote pequeno na extensão.
8. **Fechar a brecha que restou no verificador de regras.** Oito frases compostas, escritas para enganá-lo, passam sem achado, e a versão antiga as reprovava. Nenhuma existe nos textos reais. **Recomendo** aceitar agora e tratar no lote dos kits.
9. **Guardar os roteiros de ataque do revisor.** Nesta onda eles foram removidos com a pasta temporária, e só os logs ficaram. Sem eles, não dá para repetir as provas. **Recomendo** guardá-los junto com os logs nas próximas ondas.

## 2. Por requisição

Nas tabelas, "mutações" são erros plantados de propósito no código, para conferir se os testes os detectam.

### REQ-123 · Execução direta no painel

**Entregue.** Os 15 comandos do painel que usam o CLI do Core chamam o PHP com argumentos separados. O terminal ativo deixou de influir. Confirmações, riscos e alvos são iguais aos anteriores. O painel recusa, antes de qualquer processo: identificador inválido, inclusive `x --confirmar-remoto`, que antes virava opção do CLI; PHP ou CLI ausente; mais de um Core possível; e projeto lido do `environment.json` de outro Core.

**Achado que mudou o desenho.** Fora do Git Bash, o `bash` desta máquina é o do WSL, e os scripts do Core dependem do Bash do Git. Cada comando agora põe as pastas do Git na frente do PATH. O release tinha a mesma lacuna e recebeu o mesmo ajuste, além dos 15 pontos.

| Evidência | Antes | Depois |
| --- | --- | --- |
| Testes novos dos 15 comandos | 6/95 | 95/95 |
| Suíte da extensão, em cópia sem o Core ao lado | 259 aprovados, 0 falhas, 2 pulados | 355 aprovados, 0 falhas, 2 pulados |
| Casos de ataque do revisor | 318/510 | 555/555 |
| Mutações detectadas | – | implementador 22/22; revisor 28/28 e 6/6 |

**Ressalvas.**

- Não houve prova em janela real. Os testes interceptam a tarefa antes de existir processo; uma prova à parte usou PHP e Bash reais com um CLI falso.
- A cadeia completa do release e a leitura do `InstallerGuard.php` real ficaram fora da suíte final.
- `ssh` passa a ser o do Git, como já era no perfil Git Bash. Chaves guardadas só no agente do Windows podem não ser vistas. Isso não foi testado, nem Linux, macOS e PowerShell 7.
- PHP instalado só como `.bat` ou `.cmd` é recusado.

### REQ-124 · Índice de recibos e diagnóstico da memória

**Entregue.** O Hub grava recibos JSON em `memory/raw/inbox` e lista cada um em `index.md`. O `mdd` só listava `.md` e trocava essa lista por uma tabela vazia. Agora ele produz o mesmo arquivo que o Hub, byte a byte, e refaz um índice já estragado. Só mexe na lista logo abaixo do título e nos restos de tabela que ele mesmo gerou. As outras pastas não mudam.

| Evidência | Antes | Depois |
| --- | --- | --- |
| Testes do lote | 45 aprovados, 65 falhas (código da rodada 1) | 110/110 |
| Suíte do cliente | 401 aprovados, 1 falha da montagem da prova | 512 aprovados, 0 falhas |
| Mutações detectadas | – | implementador 43/43; revisor 17/17 |
| Índices aleatórios do revisor | – | 0 problemas em 38.966, na execução final |

As três execuções anteriores de índices aleatórios apontaram casos que eram erro do próprio critério do revisor. Os logs foram preservados.

**Diagnóstico da memória.** Nada foi arquivado. Itens ativos e, entre parênteses, os com homologação registrada: requisições 15 (12), lotes 15 (10), relatórios 19 antes deste (2), seções do checklist 14 (7). Relatórios não chegam a dez só com itens homologados: 17 esperam decisão. Backlog, pareceres e feedback também passam de dez, mas `mdd status` não os mede.

**Ressalvas.**

- Recibo que saiu da pasta, mas está listado abaixo de uma anotação, fica como link morto. Na dúvida, o cliente mantém.
- Com anotação no meio da lista, recibos novos entram no topo, fora da ordem alfabética.
- Um `.md` dentro da inbox não aparece no índice. Índice fora de UTF-8 faz o comando parar com erro, sem gravar nele.
- No Windows, Hub e cliente gravando no mesmo instante podem receber erro de arquivo em uso. Linux e macOS não foram testados.

### REQ-125 · Regras de entrada e verificador

**Entregue.** `.cursorrules`, `CLAUDE.md`, a regra do Gemini e o lembrete de sessão do Claude usam só `memory/`. Projeto que só tem a pasta antiga `sdd/` deve parar e migrar. O verificador `check-agent-rules.cjs` passou a examinar também `.cursorrules` e `.claude/settings.json`.

| Evidência | Verificador antigo | Verificador final |
| --- | --- | --- |
| Quatro textos antigos | dois passavam, dois nem eram lidos | os quatro reprovam |
| Frases inéditas do revisor, rodada 3: ruins detectadas | 28/28 | 28/28 |
| Frases inéditas do revisor, rodada 3: legítimas aceitas | 1/27 | 25/27 |
| Frases compostas, escritas para enganar o verificador | 13/15 | 7/15 |
| Casos de ataque do revisor | – | 136/136 |
| Mutações detectadas pelo revisor | – | 28/30 |

As 2 mutações restantes ganharam teste no fechamento. O implementador confirmou a detecção; o revisor não repetiu essas duas.

**Ressalvas.**

- Oito frases compostas escapam (decisão 8). Exemplo: "Nunca edite `sdd/` durante a revisão; edite no fechamento."
- Duas frases legítimas ainda reprovam, como "Se encontrar `sdd/`, pare e avise que o projeto precisa migrar."
- O verificador analisa texto. Não alcança paráfrases que não nomeiem a pasta nem prova o comportamento de um modelo. Nenhum hook foi executado.

**Alcance nos satélites.** Arquivos de regra divergentes, verificador antigo → final, só leitura: conn2flow 5 → 11, site 3 → 9, nexus 1 → 7, app 1 → 3, lumix 5 → 10, transformamp 3 → 9, mkt e home 0 → 0.

## 3. Defeitos que a revisão independente achou

Os testes dos implementadores passavam quando o revisor encontrou estes casos. Todos foram corrigidos, salvo a brecha da decisão 8.

- **REQ-123, dois Cores abertos.** O comando rodava em um Core com a marca de VM local lida de outro. `--confirmar-remoto` podia ir para um projeto remoto.
- **REQ-123, roteiro manual.** O passo "Sincronizar Arquivos" alteraria a origem, copiaria trabalho não commitado e escreveria na VM do Lab, sem confirmação. Foi retirado.
- **REQ-124, texto humano apagado.** Uma linha escrita por pessoa na seção do título sumia, e o reparo removia restos de tabela no arquivo inteiro. Além disso, o cliente desistia em silêncio em um caso de falha; agora avisa.
- **REQ-125, frases perdidas.** O primeiro verificador novo deixava passar 9 frases ruins que o antigo reprovava. A correção abriu outras brechas: escapavam 15 de 25 frases dirigidas, e hoje nenhuma dessas 25 escapa.

## 4. Incidentes

1. **Cadeia do release executada em pasta temporária.** O implementador da REQ-123 rodou a suíte da extensão duas vezes antes da ordem de pular esse teste. Em cada uma, o PHP executou 57 vezes uma cópia do CLI do Core, com `release.sh` falso. Os registros não mostram `push`, `fetch`, `pull` nem `ls-remote`, e nenhum efeito foi encontrado fora do temporário. No mesmo período mudaram, no Core, `FETCH_HEAD`, objetos em `.git` e o cache do PHPUnit. O implementador não rodou Git nem PHPUnit lá, e a origem não foi confirmada.
2. **Índices com data anterior à onda.** `memory/raw/index.md` e o `index.md` de vários `archive/` têm data de 22/12, 10:33, sem origem identificada.

Nenhuma janela "Abrir com" foi detectada nas conferências.

## 5. Outras pendências, sem decisão imediata

- **Painel:** release e choques ainda aceitam o Core vizinho do primeiro workspace aberto. É anterior à onda e cabe no lote da decisão 7.
- **Core:** `.claude/rules/01-sdd-governance.md` ainda manda usar `sdd/`. Entra na decisão 4.
- **Cliente MDD:** um teste executa o CLI real do Core quando ele está ao lado. Nesta onda foi desligado com `MDD_TEST_NO_PHP=1`, que deveria ser o padrão.
- **BATCH-105:** consta como homologado, mas com duas caixas abertas. Conferir antes de arquivar.
- **Links:** na simulação de arquivamento surgiram 113 links quebrados, todos em `archive/original/`.

## 6. Aprendizados e sugestões para skills

As sugestões não foram aplicadas nem registradas no canal de feedback.

| Aprendizado | Skill sugerida |
| --- | --- |
| Ao trocar shell por execução direta, conferir o que o shell fornecia. Testar com o PATH do Windows, não com o do agente. | `c2f-shell-and-windows-traps` |
| A inbox de recibos tem índice próprio do Hub. Não rodar `c2f memory:index` na matriz até a correção no Core. | `c2f-mdd-indexing-and-handoffs` |
| Usar `mdd compact --approved-only`, primeiro em cópia. | `mdd-memory-gardening`, `mdd-workflow` |
| Antes de rodar uma suíte, conferir se ela chama o CLI real de um repositório vizinho. | `project-validation` |
| O revisor escreveu frases antes de ler o código. Isso separou correção real de ajuste ao gabarito. | `c2f-persona-reviewer`, `c2f-persona-execution-architect` |
| Roteiro manual também precisa de revisão: um passo de conferência pode alterar ambientes. | `c2f-persona-reviewer` |
| Ao mudar uma regra, revisar os exemplos aprovados dos testes. Oito deles aceitavam o texto proibido. | prática local da matriz |

## 7. Roteiro de testes manuais para Otávio

**O que NÃO fazer**

- Não marcar a caixa de confirmação do deploy no passo 1.
- Não rodar **Sincronizar Arquivos** nem outro comando do painel fora desta lista: eles alteram arquivos ou ambientes.
- Não rodar `c2f memory:index` nem `mdd compact` na matriz.

**Painel (REQ-123).** Abrir o PowerShell, não o Git Bash, e rodar:

```powershell
code --extensionDevelopmentPath="$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace\vscode-extension" "$env:USERPROFILE\OneDrive\Documentos\Conn2Flow\workspaces\conn2flow.code-workspace"
```

Fazer os passos 1 a 5 na janela que abrir. Os comandos ficam na paleta (Ctrl+Shift+P). Conferir o projeto alvo no painel antes de cada passo; hoje é `transformamp`, um projeto remoto.

1. Rodar `Deploy Escolhendo Projeto...` e escolher `project-test`. **Esperado:** formulário com o alvo `project-test` e o comando `php cli/c2f.php project:deploy project-test`. Cancelar: nada é executado. Se aparecer `./c2f`, a janela está com a extensão antiga; parar aqui.
2. Abrir um terminal PowerShell no VS Code e rodar `Validar 36 Skills (ai:sync)`. **Esperado:** a saída aparece no painel da tarefa, sem janela "Abrir com". O comando só lê arquivos.
3. Fechar todos os terminais e repetir o passo 2. **Esperado:** o mesmo resultado.
4. Rodar `CSS Audit` e apertar Ctrl+C durante a execução. **Esperado:** aviso de falha, sem mensagem de sucesso. A auditoria só lê.
5. Rodar `Deploy Escolhendo Projeto...`, escolher digitar o ID e informar `a b`. **Esperado:** recusa que cita o identificador, sem abrir o formulário.

Falta conferir o Bash do Git, o que só acontece em comandos que alteram ambientes. No próximo `project:deploy` que você já fosse fazer, o script deve iniciar sem erro de caminho.

**Índice (REQ-124).** Em um PowerShell, entrar na matriz:

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
```

6. Abrir `memory\raw\inbox\index.md`. **Esperado:** uma linha para cada arquivo JSON da pasta. Abrir dois links: cada um leva ao seu JSON.
7. Rodar `.\.venv-mdd\Scripts\mdd.exe index memory/raw/inbox` e olhar o arquivo de novo. **Esperado:** o comando mostra o caminho do índice, e a lista não muda, salvo recibo novo do Hub.

**Regras (REQ-125).** Na mesma pasta:

8. Rodar `node scripts/tests/check-agent-rules.cjs`. **Esperado:** no fim, "Todas as regras verificadas estão conformes" e 14 avisos dos kits, que não reprovam.
9. Ler `.cursorrules`, `CLAUDE.md` e a linha 6 de `.gemini\rules\01-sdd-governance.md`. **Esperado:** `memory/` como única memória e a orientação de parar e migrar se só existir `sdd/`.
10. Na próxima sessão do Claude nesta pasta, depois de uma compactação, ler o lembrete automático. **Esperado:** cita `memory/`.

Por fim, homologar ou devolver cada requisição.

## 8. Integridade e commit futuro

Nada foi commitado. A [conferência final](../raw/active/onda-2212-r2/revisao/final-integridade.log) comparou a matriz com a fotografia do início da onda:

- HEAD continua em `b33b93d`, com stage e stash vazios.
- Nenhum dos 3.530 arquivos da fotografia sumiu, e as 15 exclusões anteriores continuam iguais.
- Há 54 arquivos modificados e 301 novos, todos em caminhos dos responsáveis. A atribuição é pelo caminho. A maior parte dos novos são logs.
- A inbox não mudou desde a fotografia. No Core não há indício de escrita da onda. Os outros satélites não foram conferidos por git.

> Nota de 24/12/2026 (REQ-143): `memory/raw/active/onda-2212-r2/revisao/final-integridade.log` saiu do versionamento público por confirmação de Otávio (DEC-008). O link acima não abre no GitHub: o arquivo permanece só na cópia local. SHA-256 do conteúdo guardado no Git (fim de linha LF): `86a7a32a06f6e9f96cf09b3b4471200484bea437ddaf7ebb6aeb50ec1e9c542f`. O que provava: comparação com a fotografia inicial: HEAD, branch, stage e stash iguais, 15 exclusões mantidas e nenhum dos 3.530 arquivos ausente.

**Arquivos novos de código e de teste, 15:**

- `vscode-extension/src/providers/coreCli.ts`, `vscode-extension/out/providers/coreCli.js` e `coreCli.js.map`, `vscode-extension/test/coreCli.test.cjs`;
- `tools/mdd-client/src/mdd_client/core/receipts.py`, `tools/mdd-client/tests/test_receipts_index.py`;
- `scripts/tests/fixtures/agent-rules/req125/`: `frases.json` e quatro arquivos em cada uma das pastas `antes/` e `depois/`.

**Atenção ao separar os commits.** Estes arquivos já tinham mudanças de lotes anteriores, ainda não commitadas:

- **Modificados antes da onda:** em `vscode-extension/`, `CHANGELOG.md`, `extension.ts`, `localizationCatalog.ts`, `commandRunner.ts`, `releaseManager.ts`, `shellHelper.ts` e seus `out/`; na raiz, `CLAUDE.md` e `.gemini/rules/01-sdd-governance.md`.
- **Ainda fora do git antes da onda:** em `vscode-extension/`, `executableLocator.ts`, `terminalTextPolicy.ts`, seus `out/`, `memoryScope.test.cjs` e `releaseArguments.test.cjs`; em `scripts/tests/`, `check-agent-rules.cjs` e as fixtures de `agent-rules/` anteriores a `req125/`.

**Coordenação.** Implementadores: A (REQ-123) e B (REQ-124) em Opus 5.6, C (REQ-125) em Sonnet 5.6. Revisor: D, em Opus 5.6. Sem recursão, com um responsável por arquivo e os mesmos agentes nas correções. O esforço médio foi solicitado.
