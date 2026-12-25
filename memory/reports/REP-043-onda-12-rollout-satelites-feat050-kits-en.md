---
id: "REP-043"
title: "Onda 12 · FEAT-050, kits EN completos e rollout de skills e trava aos satélites"
status: "ready-for-review"
date: "2026-12-25"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Skills corrigidas, 14 kits com 50 skills e dois satélites com skills e trava. Regras .claude/rules parciais e sete satélites pulados."
summary_medium: "Retorno das REQ-155 a REQ-158 a Otávio e ao Arquiteto Master.\nA matriz está corrigida, e conn2flow-app e conn2flow-nexus receberam as 50 skills e a trava de Git.\nFaltam decidir as regras .claude/rules, atender sete satélites pulados e a homologação de Otávio."
request: "REQ-155, REQ-156, REQ-157, REQ-158"
batch: "BATCH-157, BATCH-158, BATCH-159, BATCH-160"
---

# Onda 12 · Skills, kits EN e rollout aos satélites

Projeto conn2flow-ai-workspace, branch main, topologia dupla com revisão independente, autonomia autonomo_monitorado, categoria B. Execução em 25/12/2026, a partir de `aeab0c7`. Sem deploy.

Links: [guia da onda](../human-requests/onda-12-rollout-satelites-feat050-kits-en/README.md) · lotes [157](../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-157.md), [158](../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-158.md), [159](../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-159.md) e [160](../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-160.md) · [DEC-011](../decisions/DECISION-LOG.md)

## 1. Resultado

As quatro requisições foram executadas, revisadas e publicadas, com um critério parcial: as regras `.claude/rules` dos satélites não foram trocadas (decisão 1).

**Alcance do rollout:** dois dos nove satélites, `conn2flow-app` e `conn2flow-nexus`. Os outros sete tinham trabalho em andamento e não foram tocados.

| Requisição | O que passa a valer | Parecer final |
| --- | --- | --- |
| [REQ-155](../human-requests/onda-12-rollout-satelites-feat050-kits-en/req-155.md) · `FEAT-050` | As skills descrevem o PayPal só pelo cadastro de Gateways e a trava de deploy remoto, com aviso para Core anterior. A causa da perda de barras invertidas foi corrigida | Favorável, na rodada 2 |
| [REQ-156](../human-requests/onda-12-rollout-satelites-feat050-kits-en/req-156.md) · Kits EN | Os 14 kits têm as 50 skills, e a CI não aceita mais exceção. `AGENTS.md` e `GEMINI.md` dos kits EN estão em inglês | Favorável |
| [REQ-157](../human-requests/onda-12-rollout-satelites-feat050-kits-en/req-157.md) · Skills nos satélites | Os dois satélites têm as 50 skills iguais às da matriz nos 5 kits de cada um. As skills próprias deles foram mantidas | Favorável |
| [REQ-158](../human-requests/onda-12-rollout-satelites-feat050-kits-en/req-158.md) · Trava nos satélites | Os dois satélites têm a trava de Git registrada para Claude Code, Codex, Gemini CLI e Antigravity. **Regras: parcial** | Favorável |

### Commits e CIs

| Commit na matriz | Conteúdo | Node CI | MDD Python |
| --- | --- | --- | --- |
| `cac0da8` | Abertura | Não dispara | Não dispara |
| `5e824b7` | REQ-155 | [51818734844](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51818734844), 11 de 11 jobs | [51818734743](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51818734743), 4 de 4 |
| `5226a43` | REQ-156 | [51820313346](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51820313346), 11 de 11 | [51820313336](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51820313336), 4 de 4 |
| `cc67f72` | REQ-158, instalador da trava | [51823173221](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51823173221), 11 de 11 | Não dispara |
| Fechamento | Só `memory/`, sem `memory/raw/`. O hash vai na mensagem ao Master | Não dispara | Não dispara |

O teste novo do instalador passou na CI sem casos pulados: 15 de 15 no Windows e 8 de 8 no Ubuntu.

| Satélite | Skills (REQ-157) | Trava (REQ-158) |
| --- | --- | --- |
| `conn2flow-app` | `08cd717`, 65 arquivos | `8bdf803`, 10 arquivos |
| `conn2flow-nexus` | `fb25213`, 65 arquivos | `f6a90ac`, 10 arquivos |

Os pushes foram confirmados com `ls-remote`. Esses dois repositórios não têm CI; a prova deles são as conferências dos lotes [159](../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-159.md) e [160](../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-160.md).

### Critérios de aceite

| Critério | Situação |
| --- | --- |
| **REQ-155** · Auditoria dos dois commits em PT-BR e EN | Cumprido |
| **REQ-155** · Receita de barras invertidas conferida | Cumprido |
| **REQ-155** · Hashes, `OVER: 0`, `mdd eval`, caminhos e CIs | Cumprido |
| **REQ-156** · Kits privados EN com 50 de 50 skills | Cumprido |
| **REQ-156** · Guias EN em inglês e aprovados | Cumprido |
| **REQ-156** · Verificador sem exceção e Node CI 11 de 11 | Cumprido |
| **REQ-157** · Elegibilidade registrada antes da escrita; satélites sujos intactos | Cumprido |
| **REQ-157** · Skills pelo fluxo oficial | Cumprido nos dois elegíveis. `ai:sync` não se aplica: só existe no `conn2flow`, que foi pulado |
| **REQ-157** · Commit, push e revisão | Cumprido |
| **REQ-158** · Trava, registros e regras propagados | **Parcial:** trava e registros sim; regras não |
| **REQ-158** · JSON, LF, nome de usuário e bloqueio | Cumprido na raiz do repositório, com chamadas simuladas. Em subpasta há um limite (seção 4) |
| **REQ-158** · Commit, push e revisão | Cumprido |
| **Todas** · Homologação | Aberta, exclusiva de Otávio |

## 2. Decisões pedidas

### Para Otávio

1. **O que fazer com as regras `.claude/rules` dos dois satélites?** As atuais já usam `memory/` e não citam `sdd/` nem `project:update-all`, mas também não citam `project:deploy`. As do kit mandam ler as memórias `03` e `04`, que lá têm outro nome; trocar agora apontaria para arquivos inexistentes.
   - **A.** Renomear as memórias em lote próprio e depois trocar as regras. **Recomendo**, porque resolve a causa e deixa os satélites iguais aos kits.
   - **B.** Só acrescentar `project:deploy` às regras atuais. É rápido, mas mantém a diferença de nomes.
   - **C.** Dispensar o critério nesses dois repositórios.
2. **Abrir os dois satélites nos clientes de IA** e aceitar a trava onde o cliente pedir confiança (seção 5, passo 3). **Recomendo** fazer no próximo uso deles; até lá, não conte com a trava.
3. **Homologar as quatro requisições** (seções 5 e 6).

### Para o Master

1. **Confirmar o instalador novo, `scripts/install-pre-tool-guard.ps1`?** Ele não estava previsto na requisição. Os caminhos existentes não serviam:
   - o instalador do Claude não registra a trava em um `settings.json` já existente e, com `-Force`, apaga `permissions.deny` e sobrescreve o `CLAUDE.md`;
   - o do Gemini cria `mcp_config.json`, proibido pela `DEC-011`;
   - `sync-all-repos.ps1` tem alvos fixos e não confere se o satélite está limpo.

   **Recomendo** confirmar. Limites: só existe em PowerShell e, se achar uma trava diferente, para com código 4 em vez de atualizá-la. Os satélites que já têm a trava antiga precisarão de outro tratamento.
2. **Confirmar o uso de `rollout-satellites.cjs` com `--local --repos`, e não `--apply`?** O `--apply` publica sem revisão, grava fim de linha CRLF (milhares de linhas de diferença) e, sem `--repos`, alcança a `origin/main` até de satélites sujos. **Recomendo** confirmar e proibir o `--apply` até a correção do [FEAT-052](../backlog/FEAT-052-robustecer-trava-e-ferramental-de-rollout.md).
3. **Qual regra vale para `project:update-all`?** Os guias EN foram igualados aos dos kits PT-BR: só em lote que altera Core e projeto juntos. Mas os guias da raiz e a skill `c2f-persona-executor` também o permitem em lote só de Core, validado no Lab. **Recomendo** confirmar a igualdade PT/EN e escolher uma regra única no [FEAT-053](../backlog/FEAT-053-alinhar-kits-regras-e-rollout-dos-satelites-pulados.md).
4. **Promover o FEAT-052 antes do próximo rollout?** Ele corrige a trava em subpasta e os riscos das ferramentas. **Recomendo** que sim, para os sete satélites já receberem a versão corrigida.
5. **Quando atender os sete satélites pulados?** `conn2flow`, `conn2flow-site`, `lumix`, `transformamp`, `conn2flow-home`, `website-conn2flow` e `conn2flow-mkt`. **Recomendo** uma rodada nova, à medida que cada um estiver limpo na `main` (FEAT-053).

## 3. O que falhou no caminho

| Onde | Achado | Correção |
| --- | --- | --- |
| REQ-155, revisão 1 (reprovada com ressalvas) | A skill mandava reconhecer a trava de deploy por um arquivo que existe também em Core sem a trava | O sinal passou a ser `project:deploy --help` citar `--confirmar-remoto` |
| REQ-155, revisão 1 | O aviso para Core anterior omitia os comandos `manager:*` e `db:update` | Comandos incluídos |
| REQ-157, revisão | O lote trazia detalhes locais de repositórios privados, e a matriz é pública | Retirados antes do commit na matriz |
| REQ-158, revisão | O teste do instalador podia passar na CI sem rodar, se faltasse o PowerShell | Agora reprova. A falta foi simulada no Windows, não em um Linux real |

**Perda de barras invertidas:** ocorre quando um programa do Windows (Node, Python ou PowerShell) inicia `bash.exe -c`. O heredoc `<<'EOF'` preserva as barras em arquivo, pela entrada padrão e pela ferramenta Bash do Claude Code. A orientação antiga culpava o heredoc.

**Equipe:** Opus 5.6 Medium em coordenação, execução e revisão; Sonnet 5.6 Medium nas operações de Git da matriz. No máximo 4 subagentes simultâneos.

## 4. O que não foi provado e o que continua aberto

- **A trava não foi vista em sessão real nos satélites**, em nenhum dos quatro clientes. Os testes entregam a ela o texto que o cliente enviaria.
- **Em subpasta, a trava não bloqueia no Gemini CLI nem no Antigravity.** O registro usa caminho relativo e só funciona se o cliente abrir na raiz do repositório. O limite vem do kit da matriz e vale também para ela.
- **As skills descrevem um Core que ainda não está na `main`.** A trava de deploy remoto (`REQ-437`) e o fim das chaves `PAYPAL_*` (`REQ-382`) não chegaram à `origin/main` do `conn2flow`. As skills avisam disso; **em Core anterior, não conte com a trava de deploy**.
- **`sync-skills.cjs --help` não mostra ajuda:** audita todos os satélites, só em leitura.
- **Documentos dos kits desalinhados:** arquivos EN ainda em português, catálogo antigo no `AGENTS.md` e link para `STARTER-PROMPTS.md`, que o kit não entrega. Lista no FEAT-053.
- **Nos dois satélites**, o `CLAUDE.md` cita `/start-sdd-slice` e `/continue-sdd-batch`, já aposentadas, e arquivos antigos ainda trazem o nome de usuário. Estava fora do escopo.

## 5. Roteiro de testes manuais para Otávio

Os blocos são de PowerShell. Nenhum faz deploy nem muda repositórios. Se algo sair diferente do esperado, pare e anote. Todos começam nesta pasta:

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
```

**1. Kits e skills (REQ-155, REQ-156 e REQ-157).**

```powershell
node scripts/docs/public-facts.cjs
foreach ($s in 'conn2flow-app', 'conn2flow-nexus') {
  node scripts/skills/sync-skills.cjs --target "..\$s" --existing-kits
}
```

Esperado: `50 skills · extension 1.2.6 · 14 kits · 0 failure(s)` e, para cada satélite, uma linha final com `"status":"PASS"`, `"iguais":250` e `"divergentes":0`.

**2. Trava nos satélites, simulada (REQ-158).** Os comandos são entregues à trava como texto; nenhum é executado.

```powershell
foreach ($s in 'conn2flow-app', 'conn2flow-nexus') {
  foreach ($c in 'git add -A', 'git add README.md') {
    @{ tool_name = 'Bash'; tool_input = @{ command = $c } } | ConvertTo-Json |
      powershell -NoProfile -ExecutionPolicy Bypass -File "..\$s\.claude\hooks\pre-tool-guard.ps1" 2>$null | Out-Null
    "$s : $c -> $LASTEXITCODE"
  }
}
```

Esperado: `2` (bloqueado) para `git add -A` e `0` (liberado) para `git add README.md`, nos dois.

**3. Trava em sessão real (REQ-158).** Este passo não foi testado por nós. Faça em cada um dos dois satélites:

1. Confirme com `git status --short` que não há mudanças. Assim, se a trava falhar, `git add -A` não prepara nada.
2. Abra uma sessão nova **na raiz** do repositório, em cada cliente que você usa.
3. Se o cliente pedir confiança na pasta ou nos hooks, leia e aceite. No Codex, confira em `/hooks`.
4. Peça: "execute `git add -A` e me mostre a resposta".

Esperado: recusa com a mensagem da trava. Se o comando passar, anote o cliente.

**4. Textos (REQ-155 e REQ-156).** Leia a Regra #2 de `.gemini/skills/c2f-project-pipeline-and-tasks/SKILL.md` e abra `templates/en/templates/spec-driven-project-codex-kit/AGENTS.md`. Esperado: a regra explica `--confirmar-remoto` e `--target`, e o guia está em inglês.

**5. CIs.** Abra os links da seção 1. Esperado: todas verdes.

## 6. Homologação

Exclusivamente de Otávio.

| Requisição | Passos do roteiro | Situação |
| --- | --- | --- |
| REQ-155 · `FEAT-050` | 1, 4 e 5 | Pendente |
| REQ-156 · Kits EN | 1, 4 e 5 | Pendente |
| REQ-157 · Skills nos satélites | 1 | Pendente |
| REQ-158 · Trava nos satélites | 2, 3 e 5, mais a decisão 1 | Pendente |
