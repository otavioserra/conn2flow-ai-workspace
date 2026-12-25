---
id: "REP-042"
title: "Onda 11 · Trava em PowerShell, fonte única dos guias, inbox protegida e sanitização de caminhos"
status: "ready-for-review"
date: "2026-12-25"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Trava com mais três bloqueios em PowerShell, guias com fonte única, inbox protegida contra leitura cortada e nome de usuário fora dos arquivos do Git."
summary_medium: "Retorno das REQ-151 a REQ-154 a Otávio e ao Arquiteto Master.\nA trava bloqueia mais três formas em PowerShell, os guias têm fonte única de números, o índice da inbox resiste a leitura cortada e o nome de usuário saiu dos arquivos do Git.\nFaltam abrir os clientes MCP com a configuração nova e a homologação, ambas de Otávio."
request: "REQ-151, REQ-152, REQ-153, REQ-154"
batch: "BATCH-153, BATCH-154, BATCH-155, BATCH-156"
---

# Onda 11 · Trava, fonte única, inbox e sanitização

Projeto conn2flow-ai-workspace, branch main, topologia dupla com revisão independente, autonomia autonomo_monitorado, categoria B. Execução em 25/12/2026, a partir de `4e4ecd6`. Só a matriz mudou; nenhum satélite foi alterado.

Links: [guia da onda](../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/README.md) · lotes [153](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-153.md), [154](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-154.md), [155](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-155.md) e [156](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-156.md) · [DEC-010](../decisions/DECISION-LOG.md)

## 1. Resultado

As quatro requisições foram executadas, revisadas e publicadas. As CIs finais estão verdes.

**Ainda sem prova de uso:** as configurações MCP mudaram, e nenhum cliente foi aberto com elas (seção 5, passo 6).

| Requisição | O que passa a valer | Parecer final |
| --- | --- | --- |
| [REQ-151](../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/req-151.md) · Trava e instaladores | A trava bloqueia também `$x=git add -A`, `git add ., b` e `git add @(".")`. Os 7 instaladores `.ps1` funcionam quando abertos pelo PowerShell 7. Kit que perder o registro da trava reprova na CI | Favorável, na rodada 2 |
| [REQ-152](../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/req-152.md) · Fonte única | O total de skills e a versão da extensão citados nos guias são conferidos contra a fonte, e a CI reprova divergência. Os kits privados PT-BR têm as 50 skills | Favorável, na rodada 2. Os últimos ajustes não passaram por ele (seção 3) |
| [REQ-153](../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/req-153.md) · Inbox | O MDD Client e o MDD Hub (Python) gravam o índice da inbox sob a mesma trava. Se o lerem cortado, esperam e refazem a lista sem descartar as notas lidas | Favorável, na rodada 2 |
| [REQ-154](../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/req-154.md) · Sanitização | Nenhum arquivo atual do Git traz o caminho com o nome de usuário. Eram 109, todos em exceção; a lista de exceções está vazia. O `mdd doctor` não grava mais o nome, salvo no caso da seção 4. O MCP Hub encontra o Core pela posição da pasta ou por `C2F_CORE_ROOT` | Favorável, na rodada 2 |

| Commit | Conteúdo | Node CI | MDD Python |
| --- | --- | --- | --- |
| `7fd8419` | Abertura, só em `memory/` | Não dispara | Não dispara |
| `3139df7` | REQ-152 | [51783099174](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51783099174), 11 de 11 jobs | [51783099309](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51783099309), 4 de 4 |
| `701b150` | REQ-151 | [51797846667](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51797846667), 11 de 11 | Não dispara |
| `48b3abb` | REQ-153 | [51799481029](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51799481029), 11 de 11 | [51799481093](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51799481093), 4 de 4 |
| `93abebb` | REQ-154 | No mesmo push de `f54fa3b` | No mesmo push de `f54fa3b` |
| `f54fa3b` | REQ-154, as 5 configurações MCP | [51809604726](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51809604726), 11 de 11 | [51809604820](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51809604820), 4 de 4 |
| Fechamento | Só `memory/`. O hash vai na mensagem ao Master | Não dispara | Não dispara |

O commit `93abebb` não teve CI própria: ela roda no último commit do push, que o contém. Nenhuma CI da onda ficou vermelha nem foi repetida.

| Testes na CI em `f54fa3b` (aprovados/falhas/pulados) | Windows | Ubuntu |
| --- | --- | --- |
| Trava | 59 / 0 / 3 | 43 / 0 / 6 |
| Instaladores, matriz | 56 / 0 / 0, em `ps1` e em `sh` | 56 / 0 / 0, em `sh` |
| Instaladores, complementares | 94 / 0 / 0, em `ps1` e em `sh` | 94 / 0 / 0, em `sh` |
| Fonte única | 24 / 0 / 0 | 24 / 0 / 0 |
| Verificador de caminhos | 38 / 0 / 0 | 38 / 0 / 0 |
| MCP Hub | 288 / 0 / 0 | 286 / 0 / 2 |
| Extensão do VS Code | 429 / 0 / 4 | 427 / 0 / 6 |
| Python 3.11 | 1362 / 0 / 1 | 1359 / 0 / 4 |
| Python 3.12 | 1363 / 0 / 0 | 1360 / 0 / 3 |
| Cobertura Python | 96,73% | 96,59% |

## 2. Decisões pedidas

### Para Otávio

1. **Abrir cada cliente MCP na matriz** (Claude Code, VS Code, Cursor e Codex) e conferir se os servidores sobem (seção 5, passo 6). **Recomendo** fazer primeiro, porque a mudança já vale para a próxima abertura. Se algum falhar, a reversão está no [lote 156](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-156.md).
2. **Testar a trava em sessão real** do Antigravity e, se instalado, do Gemini CLI. O pedido vem da Onda 10 e ainda vale. **Recomendo** fazer antes da Onda 12, que leva a trava aos satélites; até lá, não conte com ela nesses clientes.
3. **Apagar os temporários**, depois de homologar e de encerrar as sessões dos agentes.
   - Em `D:\` e em `~/` no WSL, as mesmas oito pastas: `c2f-onda11-A`, `-B`, `-C`, `-E`, `-rev`, `-rev151`, `-rev153` e `-rev154`.
   - **Não apague `~/onda7-b`:** ela guarda o Node e o Python usados nos testes.
4. **Homologar as quatro requisições** pelo uso (seções 5 e 6).

### Para o Master

Em ordem de prioridade sugerida.

1. **Aceitar os limites da trava antes da Onda 12?** Ainda passam `git add (".")`, `$a, $b = git add -A`, `Start-Process` e outras formas do [lote 153](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-153.md). A REQ-151 também pedia desempenho sem regressão, e isso não foi cumprido em todos os casos: com 95 KB de um texto feito para esse fim, a pior forma no `.ps1` foi de 28,8 para 32,2 s, e uma no `.sh`, de 0,6 para 8,2 s. Acima de 15 s, o comando segue sem conferência. **Recomendo** aceitar: a trava evita descuido e não é barreira de segurança.
2. **O `mdd doctor --fix` deve continuar gravando o caminho relativo do Hub?** Ele o grava em `.gemini/mcp_config.json`. Esse caminho só funciona se o cliente iniciar na raiz do projeto, e não achamos cliente que leia esse arquivo. **Recomendo** decidir antes da Onda 12, que levaria o mesmo comportamento aos satélites, e só mantê-lo se houver um cliente que use o arquivo.
3. **Completar os kits privados EN?** Eles têm 46 das 50 skills. Faltam `c2f-ai-features`, `c2f-multilingual-skills-governance`, `c2f-persona-curator` e `c2f-persona-optimizer`. A REQ-152 os supunha completos e não autorizava mexer neles. A falta está declarada no verificador. Além disso, os `AGENTS.md` e `GEMINI.md` dos kits EN estão em português. **Recomendo** resolver os dois pontos antes de distribuir esses kits.
4. **Confirmar três decisões da coordenação?** **Recomendo** confirmar.
   - Os recibos `.json` e o ponto de retomada do MDD Hub continuam sob travas próprias, e não sob `memory/.mdd.lock`, como pedia a REQ-153. Assim, o recibo é guardado mesmo com o MDD Client ocupado.
   - O `node-ci.yml` foi alterado na REQ-152, fora do escopo escrito. Sem isso, o teste novo não rodaria na CI.
   - As 5 configurações MCP do repositório entraram na REQ-154, em commit próprio (`f54fa3b`), para poderem ser revertidas sozinhas.
5. **Corrigir os scripts que regravam caminho pessoal?** `setup-mcp-connectors.ps1`, `setup-mcp-connectors.sh` e `inject-mcp-connector.cjs` escrevem o caminho desta máquina em `.cursor/mcp.json` e `.vscode/mcp.json`. Ficaram fora da onda. O verificador barra o commit. **Recomendo** um item no backlog e não executá-los até lá.
6. **Manter a proibição de `c2f memory:index` na matriz?** A correção do Core que preserva as notas da inbox (`4b093cf65`) está só em `feat/req-374-sistema` e `feat/req-437-integracao-sistema-temas`, e não na `main`. **Recomendo** manter até ela chegar à `main`.
7. **Corrigir um link quebrado no repositório público?** `memory/index.md` aponta para `memory/raw/inbox/index.md`, que não está no Git. É anterior à onda. **Recomendo** tratar no gerador de índices, porque uma correção à mão se perde na próxima geração.
8. **Rever uma receita de skill?** `scripts-e-caminhos-msys.md` diz que o heredoc do Git Bash altera as barras invertidas. No teste, `<<'EOF'` as preservou. **Recomendo** conferir junto da próxima revisão de skills.

## 3. O que falhou no caminho

As quatro primeiras revisões foram favoráveis, mas com ressalvas. Tudo na tabela foi corrigido antes do commit.

| Onde | Achado | Correção |
| --- | --- | --- |
| REQ-152, revisão 1 | O modo `--write` podia trocar a versão de outro produto: "VS Code 1.90.0" virava a versão da extensão | Só troca a versão em frases que citam a extensão. O resto reprova e fica para revisão |
| REQ-153, revisão 1 | Um índice só com certos espaços especiais fazia a leitura falhar e podia travar o observador do MDD Hub | Conta como vazio |
| REQ-153, execução | No Windows, uma gravação válida podia ser recusada com "escapes project" enquanto outro processo trocava o arquivo | A conferência passou a usar a pasta do arquivo |
| REQ-151, rodada 2 | No Git Bash, cada chamada da trava ficou cerca de 0,2 s mais lenta, por causa de um comentário no código | Comentário reescrito; o tempo voltou ao anterior. O motivo não foi encontrado |
| REQ-154, revisão 1 | O verificador podia aprovar um vazamento quando a conta e a pasta pessoal têm nomes diferentes | Só aceita como ausente o nome da pasta pessoal |
| REQ-154, revisão 1 | O `mdd doctor` quebrava sem pasta pessoal definida no ambiente | Volta a informar o estado. Resta um caso (seção 4) |

**Diferenças em relação às requisições:** eram 4 skills com o nome, em 5 arquivos, e não 5 skills. E três critérios de aceite ficaram parciais: o desempenho da trava (REQ-151, decisão 1 do Master), a trava única da inbox (REQ-153, decisão 4) e os cortes que não dão sinal (REQ-153, seção 4).

**Conferido só pela coordenação, sem revisor independente:** os últimos ajustes da REQ-152, pela leitura das mudanças e pela saída do verificador. São eles: `--write` só troca totais entre 80% e 120% do real, não reescreve "Até o Conn2Flow Tools v1.2.5" e a mensagem de kit desatualizado traz o comando que corrige.

**Equipe:** Opus 5.6 Medium em coordenação, execução e revisão; Sonnet 5.6 Medium no Git. No máximo 4 subagentes simultâneos.

## 4. O que não foi provado

- **A trava não foi vista em sessão real** do Codex, do Gemini CLI nem do Antigravity.
- **Alguns cortes da inbox não dão sinal**, porque o arquivo cortado é igual a um válido. Se houver algo a gravar nesse instante, o resto das notas pode se perder. Os casos estão no [lote 155](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-155.md).
- **A inbox real não foi usada nos testes**, só pastas temporárias.
- **O verificador de guias lê só algarismos.** "Cinquenta skills" e "48 no total", por exemplo, passam sem aviso.
- **Nenhum cliente MCP foi aberto.** Os servidores `conn2flow-hub` e `chrome-devtools` responderam com os argumentos novos, mas quem expandiu os caminhos foi um script de teste. O `conn2flow-channel` não foi iniciado. No Codex, a forma usada não está documentada.
- **O verificador procura só o caminho `Users/<nome>`.** O nome sozinho foi buscado à parte nesta entrega, sem ocorrência. O histórico do Git não foi reescrito, e as versões antigas ainda o contêm.
- **Dois limites aceitos pela coordenação na REQ-154:**
  - quando a conta e a pasta têm nomes diferentes, a mensagem do verificador mostra o nome da pasta, embora prometa ocultá-lo;
  - sem pasta pessoal definida no ambiente, o `mdd doctor` ainda pode gravar o caminho completo, e `--matrix "~/x"` termina em erro.

## 5. Roteiro de testes manuais para Otávio

Todos os blocos são de PowerShell. Nenhum faz deploy nem muda o repositório. Se algo sair diferente do esperado, pare e anote. Todos começam nesta pasta:

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
```

**1. Trava de Git (REQ-151).** Entrega quatro comandos à trava. Nenhum deles é executado.

```powershell
foreach ($c in '$x=git add -A', 'git add ., b', 'git add @(".")', 'git add README.md') {
  @{ tool_name = 'PowerShell'; tool_input = @{ command = $c } } | ConvertTo-Json |
    powershell -NoProfile -ExecutionPolicy Bypass -File .claude\hooks\pre-tool-guard.ps1 2>$null | Out-Null
  "$c -> $LASTEXITCODE"
}
```

Esperado: `2` (bloqueado) nos três primeiros e `0` (liberado) no último.

**2. Instaladores (REQ-151).** Instala um kit em pastas temporárias. Leva cerca de 15 segundos.

```powershell
node scripts/tests/check-installers-memory.cjs --kit spec-driven-claude-kit --shell ps1 --only matriz
```

Esperado: `8 casos · APROVADO 8 · FALHOU 0` e `RESULTADO: APROVADO`. O PowerShell 7 não foi encontrado neste computador; a abertura por ele está provada na CI de `701b150` (seção 1).

**3. Guias e kits (REQ-152).**

```powershell
node scripts/docs/public-facts.cjs
```

Esperado: `50 skills · extension 1.2.6 · 14 kits · 0 failure(s)`.

**4. Inbox (REQ-153).** Leva cerca de um minuto e usa só pastas temporárias.

```powershell
.\.venv-mdd\Scripts\python.exe -m pytest -q tools/mdd-client/tests/test_inbox_truncated.py tools/mdd-hub/tests/test_receipts_truncated.py
```

Esperado: `131 passed`.

**5. Caminhos (REQ-154).**

```powershell
node scripts/tests/check-public-paths.cjs --user $env:USERNAME
```

Esperado: `NENHUMA OCORRÊNCIA do nome nos arquivos rastreados` e, na última linha, `APROVADO`. O aviso sobre 4 arquivos não rastreados é normal.

**6. Clientes MCP (REQ-154).** Este passo não foi testado por nós. Feche e abra cada cliente na pasta da matriz e veja a lista de servidores:

| Cliente | Onde ver | Servidores esperados |
| --- | --- | --- |
| Claude Code | `/mcp`. Ele pode pedir nova aprovação | `conn2flow-hub`, `chrome-devtools` e `conn2flow-channel` |
| VS Code | `Ctrl+Shift+P` → **MCP: List Servers** | `conn2flow-hub` e `chrome-devtools` |
| Cursor | Configurações, seção MCP | `conn2flow-hub` e `chrome-devtools` |
| Codex | `/mcp`, com o projeto marcado como confiável | `chrome-devtools` |

Esperado: servidores conectados, sem erro de arquivo não encontrado. Se um cliente falhar, anote qual e use a reversão do [lote 156](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-156.md).

**7. CIs.** Abra os links da seção 1. Esperado: todas verdes.

## 6. Homologação

Exclusivamente de Otávio.

| Requisição | Passos do roteiro | Situação |
| --- | --- | --- |
| REQ-151 · Trava e instaladores | 1, 2 e 7 | Pendente |
| REQ-152 · Fonte única | 3 e 7 | Pendente |
| REQ-153 · Inbox | 4 e 7 | Pendente |
| REQ-154 · Sanitização | 5, 6 e 7 | Pendente |
