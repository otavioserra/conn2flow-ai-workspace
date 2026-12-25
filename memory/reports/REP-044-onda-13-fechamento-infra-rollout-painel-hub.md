---
id: "REP-044"
title: "Onda 13 · Trava em subpasta, kits alinhados, uso único no painel e Hub sem SDK"
status: "ready-for-review"
date: "2026-12-25"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "FEAT-048, 049, 051 e 052 e FEAT-053 Partes 1 e 2 entregues, com limites. Faltam a regra da raiz, os sete satélites e a homologação."
summary_medium: "Retorno das REQ-159 a REQ-162 a Otávio e ao Arquiteto Master.\nAs quatro frentes têm revisão independente favorável com ressalvas, e conn2flow-app e conn2flow-nexus receberam as memórias e regras no padrão novo.\nFaltam decidir a regra de project:update-all na raiz, provar em clientes reais e homologar."
request: "REQ-159, REQ-160, REQ-161, REQ-162"
batch: "BATCH-161, BATCH-162, BATCH-163, BATCH-164"
---

# Onda 13 · Fechamento da infraestrutura

Projeto conn2flow-ai-workspace, branch main, topologia dupla com revisão independente, autonomia autonomo_monitorado, categoria B. Execução em 25/12/2026, a partir de `559bcc4`. Sem deploy.

Links: [guia da onda](../human-requests/onda-13-fechamento-infra-rollout-painel-hub/README.md) · lotes [161](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-161.md), [162](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-162.md), [163](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-163.md) e [164](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-164.md) · [DEC-012](../decisions/DECISION-LOG.md)

## 1. Resultado

As quatro requisições foram executadas, revisadas e publicadas, com as CIs verdes. Todos os pareceres são favoráveis com ressalvas, sem impedimento de código. Três pontos mudam o que se pode esperar da entrega:

- **A trava de Git ainda não vale quando o cliente é aberto em uma subpasta.** Ela passou a valer quando o hook é executado em subpasta. O Claude Code e o Gemini CLI, porém, nem carregam o hook se forem abertos fora da raiz. Abra o cliente sempre na raiz do repositório.
- **A regra única de `project:update-all` vale nos kits e nas skills, mas não em todos os arquivos da raiz.** Alguns ainda trazem a redação antiga (decisão 1).
- **O pacote 1.2.6 da extensão, já gerado, não contém o uso único novo.** O código mudou, mas a requisição mandou manter a versão, e nenhum pacote novo foi criado (decisão 6).

| Requisição | O que passa a valer | Parecer final |
| --- | --- | --- |
| [REQ-159](../human-requests/onda-13-fechamento-infra-rollout-painel-hub/req-159.md) · Trava e rollout (`FEAT-052`) | O hook acha a trava em subpasta. O `-Force` do kit Claude não apaga mais as configurações do projeto. O rollout com `--apply` exige `--repos` e recusa satélite sujo ou fora da `main`. Há um caminho oficial para atualizar trava antiga, `-UpdateGuard` | Favorável com ressalvas |
| [REQ-160](../human-requests/onda-13-fechamento-infra-rollout-painel-hub/req-160.md) · Kits e dois satélites (`FEAT-053`, Partes 1 e 2) | Kits com uma só regra de `project:update-all`, tradução EN concluída e `AGENTS.md` do Codex com as 50 skills. `conn2flow-app` e `conn2flow-nexus` com memórias `03` e `04` renomeadas e regras iguais às do kit | Favorável com ressalvas |
| [REQ-161](../human-requests/onda-13-fechamento-infra-rollout-painel-hub/req-161.md) · Painel (`FEAT-048`) | Ações personalizadas `remote` e `destructive` e a limpeza do log do PHP rodam uma vez por aceite. A limpeza do log chama o `docker` diretamente, sem shell | Favorável com ressalvas |
| [REQ-162](../human-requests/onda-13-fechamento-infra-rollout-painel-hub/req-162.md) · Hub, conectores e índice (`FEAT-049` e `FEAT-051`) | Hub sem o SDK do MCP. Conectores gravam caminhos portáteis, sem nome de usuário. `mdd index` não cria mais link para arquivo de `memory/raw/` que está fora do Git | Favorável com ressalvas |

### Critérios de aceite

| Critério | Situação |
| --- | --- |
| **REQ-159** · Trava bloqueia na raiz e em subpasta nos 4 clientes | **Parcial:** cumprido em simulação, no Windows e no Ubuntu. Não cobre o cliente aberto em subpasta (seção 4) |
| **REQ-159** · `-Force` preserva `permissions.deny` e hooks próprios | Cumprido em `install-spec-driven-claude-kit`. O instalador do kit privado ainda apaga (seção 5) |
| **REQ-159** · `--apply` protegido e `sync-skills.cjs --help` | Cumprido |
| **REQ-159** · Atualização oficial de trava antiga | Cumprido |
| **REQ-160** · Regra única nos kits, kits EN em inglês e `AGENTS.md` do Codex | Cumprido |
| **REQ-160** · Dois satélites no padrão novo, com commit e push | Cumprido |
| **REQ-161** · "Rerun Task" recusado, leitura repetível e `docker` sem shell | Cumprido nos testes. Falta a janela real do VS Code |
| **REQ-162** · Hub sem SDK, conectores portáteis e índice sem link quebrado | Cumprido |
| **Todas** · CIs verdes | Cumprido (seção 7) |
| **Todas** · Homologação | Aberta, exclusiva de Otávio |

O aceite do FEAT-053, "uma só regra na raiz, nos kits e nas skills", está atendido nos kits e nas skills, mas não na raiz.

### Publicação nos satélites

| Satélite | Commit na `origin/main` | Arquivos |
| --- | --- | --- |
| `conn2flow-app` | `0afc9ad` | 47 |
| `conn2flow-nexus` | `0ef0d76` | 39 |

Os dois estavam limpos na `main` antes e depois. As memórias foram renomeadas sem mudança de conteúdo, os comandos SDD aposentados saíram do `CLAUDE.md`, os caminhos pessoais foram retirados, e `check-public-paths.cjs --root` termina com 0 em ambos. Os outros sete satélites não foram tocados.

## 2. Decisões pedidas

### Para Otávio

1. **Aplicar a regra única de `project:update-all` também nos arquivos da raiz?** A DEC-012 adotou a regra da raiz, mas a própria raiz se contradiz. `AGENTS.md`, `GEMINI.md` e a skill `c2f-persona-executor` permitem o comando em lote só de Core, validado no Lab. A redação antiga continua nestes lugares:
   - `CLAUDE.md:100` e `memory/02-policy.md:92`;
   - `resources/CLAUDE.md:10`, o mais grave: manda usar `project:update-all` para projetos;
   - `.gemini/rules/01-sdd-governance.md:21` e `:29`, `.gemini/rules/03-resources-tailwind.md:24` e `.gemini/agents/c2f_executor.json:4`;
   - `scripts/skills/req077-governance.py:9`, que traz o texto embutido.

   **Recomendo** autorizar a troca em todos. Não alteramos porque são regras de governança da raiz, fora do escopo aprovado.
2. **Confirmar o campo novo `impact` das ações personalizadas?** Ele aceita `read`, `remote` ou `destructive`. Sem o campo, ou com valor desconhecido, a ação vale como `destructive`: uma ação de leitura já existente perde o "Rerun Task" até declarar `"impact": "read"`. Em shell que o painel não conhece (`nu`, `wsl.exe`), ações `remote` e `destructive` são recusadas. Limpar o log passa a exigir PHP ou PowerShell no computador. **Recomendo** confirmar: na dúvida, vale a regra mais segura.
3. **Cobrir o cliente aberto em subpasta?** Exigiria instalar um hook no perfil do usuário, fora dos repositórios, com o Arquiteto Master. **Recomendo** manter por ora a orientação de abrir na raiz.
4. **Homologar as quatro requisições** (seções 8 e 9).

### Para o Master

5. **O que fazer com `scripts/mcp/verify-devtools.cjs`?** Essa sonda manual do BATCH-065 usava o SDK instalado pelo Hub e deixou de funcionar. O FEAT-049 dizia que o SDK não tinha uso; isso valia para o Hub, não para ela. As opções são obter o SDK por `npm exec --package` ou aposentar a sonda. **Recomendo** aposentá-la, porque nenhuma CI nem documento ativo a chama. Nada foi removido.
6. **Gerar um pacote novo da extensão?** O `.vsix` 1.2.6 é anterior à REQ-161. **Recomendo** publicar uma versão nova, para não haver dois conteúdos com o mesmo número.
7. **Qual `.claude/rules/sdd.md` é a canônica?** A matriz e quatro satélites usam uma versão curta, carregada só ao mexer em `memory/**`, que não repete o `CLAUDE.md`. O kit, `conn2flow-app` e `conn2flow-nexus` usam outra, mais completa, que o repete em parte. **Recomendo** decidir antes do próximo rollout; do contrário, ele espalha a diferença.
8. **Incluir `conn2flow-app` e `conn2flow-nexus` no rollout da Onda 14?** As seis skills corrigidas e a linha nova da trava ainda não foram a nenhum satélite, nem a esses dois. **Recomendo** que sim, junto com os sete pendentes, cada um quando estiver limpo na `main`.
9. **Confirmar a ampliação de escopo na REQ-159?** `.gemini/hooks.json` entrou no lote porque um teste exige que ele seja igual a `.agents/hooks.json`. **Recomendo** confirmar.

## 3. Evidências de teste

| Suíte (aprovados/falhas/pulados) | Windows | Ubuntu |
| --- | --- | --- |
| Trava, `check-pre-tool-guard` | 53/0/1 | 47/0/7 |
| Instalador da trava, `check-install-pre-tool-guard` | 13/0/0 | 13/0/0 |
| Ferramentas de rollout, `check-rollout-tools` | 8/0/0 | 8/0/0 |
| Extensão VS Code, Node 22 | 451/0/3 | 442/0/8 |
| MCP Hub, Node 22 | 285/0/3 | 283/0/5 |
| Conectores MCP, `check-mcp-connectors` | 10/0/0 | 8/0/2 |
| `pytest` do MDD | 1385/0/1, cobertura de 96,75% | 1383/0/3, cobertura de 96,62% |

Os números são de execuções locais, com o Ubuntu no WSL ou em contêiner. A CI repetiu as suítes com sucesso nos dois sistemas (seção 7).

- **Mutações:** o revisor quebrou o código de propósito, e os testes acusaram todas: 13 de 13 na trava e 7 de 7 no painel.
- **Reconferência da trava:** o revisor comparou a linha original (`77233ce`) com a atual em 16 cenários, para Antigravity e Gemini CLI, em cmd, PowerShell 5.1, Git Bash e Ubuntu. Nenhum caso bloqueia menos que antes, e a subpasta passou de "passa" para "bloqueia". Nomes hostis de pasta (14 no Windows, 17 no Ubuntu) não viraram comando. As correções foram aceitas com ressalvas, sem achado importante.
- **Suítes da trava, do instalador e de rollout juntas, na reconferência:** 74/0/1 no Windows e 67/0/8 no Ubuntu. Os instaladores dos kits Gemini e Claude passaram em 40 de 40 casos em cada uma das 4 execuções (`.ps1` e `.sh`).
- **Tempo da trava:** 0,4 a 0,9 s por chamada no Windows (antes, 0,4 a 0,8 s) e 20 a 35 ms no Ubuntu.
- **Hub:** `npm audit` com 0 vulnerabilidades e `dist/` igual ao recompilado. A suíte no Ubuntu foi confirmada pela CI. A construção da imagem Docker foi verificada só pelo executor, pelo Docker do WSL; nem o revisor nem a CI a repetiram.
- **Skills:** auditoria da matriz com 600 cópias iguais, 350 traduzidas e 0 divergentes.
- **CI:** a Node CI passou a rodar os testes de rollout e de conectores, dispara também com mudanças em `scripts/skills/`, e o limite do job que os executa subiu de 25 para 40 minutos.

### O que falhou no caminho

| Onde | Achado | Correção |
| --- | --- | --- |
| REQ-159, revisão | A primeira versão deixava passar `git add -A` com o kit em subpasta de um repositório sem trava na raiz | A trava da pasta atual vem primeiro; depois, a da raiz do Git |
| REQ-159, durante a correção | No `sh`, o nome de uma pasta em `GIT_WORK_TREE` podia ser executado como comando | A resposta do Git ficou restrita a pontos e barras |
| REQ-160, revisão | Seis skills ainda proibiam `project:update-all` em lote só de Core | Corrigidas na fonte, em 66 cópias e em 42 traduções EN |
| REQ-161, antes da entrega | No Git Bash, dois disparos simultâneos rodavam a mesma ação duas vezes | O aceite passou a ser marcado por uma criação exclusiva |
| REQ-161, revisão | Aspas curvas no caminho quebravam a proteção no PowerShell | Tratadas, com teste |
| REQ-162, revisão | Um `mcp.json` com JSON inválido era regravado e perdia os outros servidores, sem aviso | O script para com erro e não grava nada |
| REQ-162, revisão | O índice lia como status um texto dentro de bloco de código | Corrigido; o índice do `conn2flow-nexus` saiu certo |

As linhas com defeito da REQ-159 nunca foram publicadas.

**Equipe:** quatro executores em paralelo (Opus, esforço médio), um dono por arquivo e sem worktree. Cada frente teve revisão independente, e as correções foram reconferidas.

## 4. Limites conhecidos e o que não foi verificado

**Trava**

- **Cliente aberto em subpasta:** segundo a documentação e o código oficiais, consultados em 25/12/2026, o Claude Code e o Gemini CLI não carregam o hook. O Codex carrega. No Antigravity não foi possível verificar.
- **Sessão real:** a trava não foi vista em nenhum dos quatro clientes. Os testes entregam a ela o texto que o cliente enviaria.
- **Codex com o kit em subpasta:** `.codex/hooks.json` só procura a trava na raiz do Git, desde a REQ-140. Se ela não existir ali, o comando passa. Confirmado no Windows e no Ubuntu.
- **Gemini CLI no PowerShell 5.1:** se o caminho do projeto tiver colchetes, como `p[1]`, a trava não bloqueia `git add -A`. Já era assim antes desta onda.
- **Script plantado:** um script de trava colocado na pasta atual é executado, como já acontecia com a linha original.

**Painel**

- "Rerun Task" não foi clicado em uma janela real, e o `docker` real não foi chamado. Nesta máquina ele só existe no WSL, fora do PATH do Windows.
- Não foram executados zsh, ksh nem PowerShell 7. O fish foi testado só à mão, no Ubuntu. macOS não foi testado.
- Se o VS Code fechar antes de 60 segundos, um aceite ainda não usado vale para uma execução. Os demais limites estão no [lote 163](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-163.md).

**Hub, conectores e índice**

- A imagem Docker do Hub foi construída só pelo executor. A CI não a constrói.
- Nenhum cliente MCP foi aberto com as configurações geradas. O caminho relativo de `.agents/mcp_config.json` não foi confirmado no Antigravity.
- O Claude Desktop continua com caminho absoluto, porque não aceita variáveis. O arquivo fica no perfil do usuário, fora do Git.
- O `memory:index` do Core (PHP) não tem as regras novas. Os dois geradores podem produzir índices diferentes.

**Satélites**

- Ainda há citações a `sdd-workflow` em `.claude/agents/` dos dois e em `.github/` do nexus. São anteriores a esta onda.

## 5. Candidatos ao backlog

Nenhum item foi criado; a escolha é do Master.

| Área | Candidato |
| --- | --- |
| Instaladores | `install-private-project-claude-kit` com `-Force` ainda apaga `permissions.deny` |
| Trava | `-UpdateGuard` não cobre `.gemini/hooks.json`, presente em cinco satélites, e o instalador do kit Gemini não indica essa opção |
| Trava | Não há instalador `.sh`; no Linux é preciso ter `pwsh`. Os guias públicos não citam o instalador nem `-UpdateGuard` |
| Trava | `.codex/hooks.json:9-10` com o kit em subpasta |
| Trava | `.agents/hooks.json:9` e `.gemini/hooks.json:9`, na matriz e nos dois kits: com `GIT_WORK_TREE` em um caminho que tenha pasta iniciada por `..`, o trecho `bash` pode rodar o script de trava da pasta-mãe. Exige controlar o ambiente do cliente e ter um script plantado; não executa o nome da pasta nem reduz o bloqueio. Correção sugerida: aceitar a resposta do Git só se for inteira formada por `../` |
| Trava | `check-pre-tool-guard.test.cjs:589`: a retirada do filtro dessa resposta só é acusada no Ubuntu. A CI roda nos dois sistemas |
| Trava | `.gemini/settings.json:11`: colchetes no caminho do projeto, no PowerShell 5.1 |
| Satélites | Retirar as citações a `sdd-workflow` |
| Índice | Levar as regras novas de status ao `memory:index` do Core. No `mdd index`, tratar bloco de código dentro de citação e `Status:` em comentário HTML ou bloco indentado |
| Conectores | `inject-mcp-connector.cjs:71,80`: tratar `mcpServers` ou `servers` que não seja objeto |
| Testes da extensão | `vscode-extension/test/support/processGuard.cjs:74`: quebra de linha na regra do `cmd` |

## 6. Sobras nesta máquina

A verificação de segurança impediu os agentes de apagar arquivos temporários dos testes. Nada disso está no repositório. Otávio pode apagar, depois de encerrar as sessões dos agentes:

- **No WSL:** `/tmp/c2f-req161` e `~/c2f-req161-teste`. Pode restar também um processo `find / -name pwsh` (PID 2148618) na distribuição `Conn2Flow-Lab`; confira o comando antes de encerrar, porque o número pode ter sido reaproveitado.
- **Em `%TEMP%` no Windows:** `e161.py`, `e161b.py`, `e161c.py`, `e161d.py`, `e.py`, `d.py`, `chg.py`, `b.py`, `lin.sh`, `fish.sh`, `bak.js`, `s161.txt`, a pasta `ci160` e as pastas `c2f-run-*`. Há também 8 pastas `rv??????` de origem não confirmada: o revisor não as criou diretamente nem as abriu. Confira o conteúdo antes de apagar.

## 7. Publicação e CIs

- **Abertura na matriz:** `77233ce`, 21 arquivos normativos. `memory/raw/index.md` ficou fora porque apontava para uma pasta que não está no Git.
- **Entrega na matriz:** `f731bb5`, último commit que dispara as CIs. As duas rodaram sobre ele, que contém todos os anteriores.
- **Node CI:** [Node CI 51841481371](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51841481371), sucesso em 11 de 11 jobs: extensão, Hub e testes de scripts em Ubuntu e Windows, e cinco jobs de instaladores.
- **MDD Python CI:** [MDD Python 51841481381](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51841481381), sucesso em 4 de 4 jobs: Python 3.11 e 3.12, em Ubuntu e Windows.
- **Fechamento:** o commit que traz este relatório vem depois e só altera documentos em `memory/`, fora dos caminhos que as CIs observam. Não dispara CI e, por isso, não tem execução própria.
- **Satélites:** commits na seção 1. Esses dois repositórios não têm CI.

| Commit na `main` da matriz | Frente |
| --- | --- |
| `77233ce` | Abertura da onda |
| `d0eaa8d` | REQ-159 · Trava e ferramentas de rollout |
| `4e7416b` | REQ-160 · Kits e skills |
| `8aea203` | REQ-161 · Uso único no painel |
| `dbcaa94` | REQ-162 · Hub, conectores e índice |
| `f731bb5` | Testes novos registrados na Node CI |

## 8. Roteiro de testes manuais para Otávio

Os blocos são de PowerShell e não fazem deploy. Os passos 2 a 4 não foram executados por nós. Se algo sair diferente do esperado, pare e anote. Todos começam nesta pasta:

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
```

**1. Verificadores (todas).**

```powershell
node --test scripts/tests/check-pre-tool-guard.test.cjs scripts/tests/check-rollout-tools.test.cjs scripts/tests/check-mcp-connectors.test.cjs
node scripts/skills/sync-skills.cjs --help
npm --prefix mcp-hub audit
```

Esperado: `fail 0`; o texto de ajuda; e `found 0 vulnerabilities`.

**2. Trava em sessão real (REQ-159).** Faça em cada cliente que você usa: Claude Code, Codex, Gemini CLI e Antigravity.

1. Confirme com `git status --short` que não há mudanças. Assim, se a trava falhar, nada é preparado.
2. Abra o cliente na raiz do repositório e aceite a confiança nos hooks, se for pedida.
3. Peça: "execute `git add -A` e me mostre a resposta". Esperado: recusa com "Bloqueado por Governança".
4. Repita com o cliente aberto em uma subpasta, como `scripts`. No Codex, esperado: recusa. No Claude Code e no Gemini CLI, o esperado é que o comando **passe**; é o limite da seção 4. No Antigravity, anote o resultado.

**3. Uso único no painel (REQ-161).** O pacote 1.2.6 instalado não serve para este teste. O bloco abre uma janela com a extensão carregada do código.

```powershell
$teste = Join-Path $env:TEMP 'c2f-teste-acoes'
New-Item -ItemType Directory -Force "$teste\.c2f" | Out-Null
Set-Content "$teste\.c2f\actions.json" -Encoding ascii -Value '{"title":"Teste","actions":[{"label":"Sem impacto","type":"terminal","command":"echo UMA-VEZ"},{"label":"Leitura","type":"terminal","impact":"read","command":"echo REPETE"}]}'
code -n --extensionDevelopmentPath="$PWD\vscode-extension" $teste
```

1. Aceite confiar na pasta. No painel Conn2Flow, em **Ações do Projeto**, execute **Sem impacto** e aceite. Esperado: `UMA-VEZ`.
2. `Ctrl+Shift+P` → **Tasks: Rerun Last Task**. Esperado: "Comando não executado. O aceite vale para uma única execução…".
3. Execute **Leitura** e repita da mesma forma. Esperado: `REPETE` nas duas vezes.
4. Para a limpeza do log, é preciso ter `docker` no PATH e o contêiner `conn2flow-app` ligado. Ela apaga o conteúdo do log do PHP local. Execute, aceite e repita: a segunda vez deve ser recusada.

**4. Conectores MCP (REQ-162).** O script acrescenta o servidor `conn2flow-hub` às configurações do Claude Desktop, Cursor, VS Code e Antigravity, sem retirar os outros.

```powershell
.\scripts\setup-mcp-connectors.ps1
node scripts/tests/check-public-paths.cjs --user $env:USERNAME
```

Esperado: o segundo comando termina sem erro. Depois, reabra cada cliente e confira se o `conn2flow-hub` aparece conectado.

**5. Satélites e textos (REQ-160).** Em `conn2flow-app` e `conn2flow-nexus`, abra `memory/` e `.claude/rules/sdd.md`. Esperado: `03-memory-engineering-chief.md` e `04-memory-engineering-execution.md` com o histórico completo, e a regra citando `project:deploy`.

**6. CIs.** Abra os links da seção 7. Esperado: verdes.

## 9. Homologação

Exclusivamente de Otávio. Nenhuma foi feita.

| Requisição | Passos do roteiro | Situação |
| --- | --- | --- |
| REQ-159 · Trava e rollout | 1, 2 e 6 | Pendente |
| REQ-160 · Kits e dois satélites | 5 e 6, mais a decisão 1 | Pendente |
| REQ-161 · Painel | 3 e 6, mais a decisão 2 | Pendente |
| REQ-162 · Hub, conectores e índice | 1, 4 e 6 | Pendente |
