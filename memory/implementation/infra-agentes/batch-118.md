---
id: "BATCH-118"
title: "Doutrina do Arquiteto de Execução (FEAT-030): skill canônica, EN, EVAL-028 e 8 satélites"
status: "HOMOLOGATED"
date: "2026-12-17"
author: "architect"
target_repo: "conn2flow-ai-workspace"
request: "REQ-116"
category: "B"
branch: "main"
topology: "dupla"
autonomy: "supervisionado"
summary_short: "Lote de implementação da doutrina da skill c2f-persona-execution-architect (FEAT-030), tradução EN, EVAL-028 e propagação nos 8 satélites."
summary_medium: "Execução coordenada pelo Arquiteto de Execução usando subagentes conforme a própria doutrina FEAT-030: atualização canônica PT-BR/EN, default de 8 satélites em sync-skills.cjs, propagação, EVAL-028 e revisão independente."
---

# BATCH-118 · Doutrina do Arquiteto de Execução (`FEAT-030`)

[REQ-116](../../human-requests/infra-agentes/req-116.md) · [FEAT-030](../../backlog/archive/original/FEAT-030-doutrina-arquiteto-de-execucao-subagentes-e-alto-nivel.md). Aprovada por Otávio em 2026-12-17 para execução coordenada pelo Arquiteto de Execução. Os números abaixo são do estado final, depois da rodada de correção.

## Checklist de Evidências do Lote

- [x] Registrar preflight (`mdd req preflight`), estado inicial da árvore `main`, mapa de dependências, ondas, slots e responsáveis (com perfil de modelo e canal de delegação).
- [x] Registrar evidência da skill canônica `.gemini/skills/c2f-persona-execution-architect/SKILL.md` (contagem de linhas vs. budget, busca comprovando ausência de versão fixa de modelo).
- [x] Registrar evidência da tradução EN, atualização de `scripts/skills/translated.json` e regeneração de `.gemini/skills/index.md` (`OVER: 0`, `0` mojibake).
- [x] Registrar evidência da atualização de `scripts/skills/sync-skills.cjs` (8 satélites no default + `--repos`) e do resultado da propagação nos 5 kits, `templates/` e 8 satélites locais.
- [x] Registrar evidência de `EVAL-028` (`mdd eval`), `pytest` e `ruff check tools`. O erro I001 do `ruff` foi resolvido pelo A1 do Adendo 1 (0 erros).
- [x] Registrar parecer da revisão independente e confirmar preservação integral das alterações pré-existentes na `main`.
- [x] Devolver relatório consolidado ao Arquiteto Master (homologação exclusivamente humana).

## Evidências

### 1. Preflight, estado inicial e ondas

- `mdd req preflight` da REQ-116: código 0, 24 links encontrados, 1 criação planejada, 0 erros de leitura. Da FEAT-030: código 0, 12 encontrados.
- A primeira passagem terminou com código 2, porque 10 pastas do `transformamp` passam do limite de 260 caracteres do Windows. Resolvido apontando aquela raiz com o prefixo de caminho longo `\\?\`, sem omitir a raiz.
- Estado inicial: `main` em `fb7d5c90`, com 961 caminhos modificados ou não rastreados. Retrato sha256 dos 9 repositórios tirado antes de qualquer edição.
- Delegação pelo Agent nativo do Claude Code, todas as frentes em esforço médio, sem worktree, com um dono por arquivo:
  - Onda 1: autoria. Skill PT/EN, hash e índice (perfil médio); default do sync (perfil budget); EVAL-028 (perfil médio). As frentes usaram um contrato comum de 30 âncoras por idioma.
  - Onda 2: propagação e testes (budget), em paralelo com a revisão independente, parte 1 (médio), antecipada porque não dependia da propagação, e com o rascunho do recibo no slot livre.
  - Onda 3: correções na skill e no eval (médio), retomando os autores pelo ID.
  - Onda 4: nova propagação e testes (budget), em paralelo com a revisão independente, parte 2 (médio).
  - Onda 5: ajuste F3 no eval (médio); recibo e memória (budget).

### 2. Skill canônica

- `c2f-persona-execution-architect`: de 31 para 96 linhas (limite 200). Estado final após o Adendo 1: PT com 96 linhas e 8.054 bytes. Nenhuma versão de modelo fixa no texto.

### 3. Tradução EN, hash e índice

- EN com 96 linhas e 7 cópias idênticas.
- `source_sha256` final: `e9503297a7fae17de806d90542cde62d1adb56a37029bd6201f39c3da86df501` (o valor da fase inicial era `e6fc5bf8…`; mudou na correção I2 do Adendo 1).
- Índice de skills: 50 skills, `OVER: 0`, sem mojibake, `--check` PASS.

### 4. `sync-skills.cjs` e propagação

- No `sync-skills.cjs` só a linha 31 mudou no conteúdo. O arquivo de trabalho passou de CRLF para LF, igual ao índice do git. `--repos` conferido com dois satélites e com `none`.
- Segunda propagação (após as correções): 38 arquivos escritos, 0 divergência da skill, 0 drift de tradução. O revisor conferiu por hash as cópias da matriz, dos templates pt-br e dos 29 kits dos satélites.
- Comando exato da auditoria: `node scripts/skills/sync-skills.cjs c2f-persona-execution-architect`. Sem nome de skill, o status geral fica FAIL por pendências anteriores (ver abaixo).
- Em `conn2flow` e `lumix`, `.claude` é ignorado pelo git. Satélites fora da `main` na propagação: `conn2flow` em `feat/req-367-forms-tipos-documentos-pt-en-es`, `conn2flow-site` em `feat/req-217-222-conversao-checkout` e `lumix` em `feat/req-255-snapphoton-planos-3-colunas`.

### 5. EVAL-028, pytest e ruff

- Depois do ajuste F3: 133 de 133 mutações detectadas, `mdd eval` 28/28 e `test_eval.py` com 10 aprovados. O `pytest` completo (371 passed, 150 s) rodou antes desse último ajuste, que só acrescentou âncoras ao JSON.
- `ruff check tools` na fase inicial: 1 erro, I001 (ordem dos imports), em `tools/mdd-client/tests/test_req_preflight.py:3`, arquivo não rastreado da REQ-112, que não foi corrigido para preservar o lote alheio. Resolvido pelo A1 do Adendo 1.
- Limites atuais da regex de versão: inteiro após dois-pontos ("Opus: 5"), "Opus ≥ 5", versão quebrada em outra linha e famílias fora da lista. O eval também não detecta uma frase contraditória acrescentada sem remover as âncoras.

### 6. Revisão independente e rodada de correção

- Parte 1: aprovado com ressalvas, sem bloqueante. Corrigidos: I1 (o eval não detectava inversão da regra de delegação); M1 (formas de versão que escapavam da regex); M3 (worktree ambígua); M4 ("publicar o pronto" recuperado, condicionado à autorização); M5 ("roteiros" traduzido como "scripts" no EN). M2 aceito: "Opus 4 subagentes" é acusado pela regex.
- Parte 2, parecer final: recomenda aprovação com ressalvas. F1: atualizar este recibo (feito). F2: o `ruff` (pendente, acima). F3: ancorar no eval um deploy por vez e árvore compartilhada, corrigido no EVAL-028 sem repropagar e confirmado (resultado na seção 5).
- Incidente do revisor: regravou `.gemini/skills/index.md` uma vez ao chamar o gerador com `--help`. Conteúdo idêntico, só a data do arquivo mudou.

### 7. Preservação

- Kits contra o retrato original: 29 adicionados, 18 alterados (5 kits da matriz, 5 cópias pt-br, 7 EN e o índice), 0 removidos.
- Branch e HEAD estavam iguais nos 9 repositórios até o fim da segunda propagação. Durante o fechamento, outro agente trocou o `conn2flow-site` para `feat/req-269-site-pre-producao-checkout-rate-limit-e-merge`, com outro HEAD. As 5 cópias da skill continuam lá, íntegras e não rastreadas. Este lote não commitou nada.
- Alterações de outros agentes surgidas durante o lote e preservadas: cerca de 25 arquivos da REQ-367 no `conn2flow` e a `req-269` no `conn2flow-site`.

## Adendo 1 · Autorizado por Otávio em 2026-12-17

Escopo (ver Adendo 1 da REQ-116): A1 a A4, categoria B, sem deploy e sem commit. Este lote não commitou nada.

### Checklist A1–A4

- [x] A1 · Corrigir `I001` em `tools/mdd-client/tests/test_req_preflight.py`, sem alterar a lógica do teste.
- [x] A2 · Habilitar `Agent, SendMessage` em `mdd-coordinator.md` (matriz e templates pt-br e en; satélites onde existir).
- [x] A3 · Remover pastas legadas duplicadas nos satélites (DEC-136, com autorização), preservando skills locais.
- [x] A4 · `node scripts/skills/sync-skills.cjs --apply --all` nos 8 satélites, auditoria global e revisão independente.

### Critérios de aceite

- [x] `ruff check tools` com 0 erros e código 0; `pytest` e `mdd eval` verdes.
- [x] `mdd-coordinator.md` com `Agent, SendMessage` em `tools:` na matriz e nos templates. Nenhum satélite tem esse arquivo.
- [x] Nenhuma pasta legada duplicada nos satélites; skills locais preservadas.
- [x] Auditoria global sem filtro fecha limpa após o `--apply --all`.
- [x] Revisão independente do Adendo 1 registrada neste recibo.

### Delegação

Tudo em esforço médio, sem worktree.
- Onda 1: A1+A2 (budget) e A3+A4 (budget), em paralelo.
- Onda 2: revisão independente por agente novo (médio).
- Onda 3: correções I1 (médio) e I2 (médio), em paralelo.
- Onda 4: nova propagação e suíte (budget), com revisão final (médio).
- Onda 5: este recibo (budget).

### Evidências

- **A1:** em `test_req_preflight.py` só a linha `from typer.testing import CliRunner` mudou de lugar. `ruff check tools`: 0 erros, código 0.
- **A2:** `Agent, SendMessage` nos três `mdd-coordinator.md` (matriz e templates pt-br e en). Nenhum satélite tem esse arquivo.
- **A3:** removidas `lumix/.claude/skills/c2f-architect-master` e `c2f-executor-agent` (o conteúdo existe no histórico da matriz) e `conn2flow-nexus/.github/skills/sdd-workflow` (vazia). As demais legadas não tinham o par novo, então o sync renomeou: `lumix` `c2f-reviewer-agent` (1), `conn2flow-home` (15) e `conn2flow-mkt` (7).
- **A4, primeira passada:** 1.692 arquivos escritos em 59 alvos. O `--all` criou 11 kits que não existiam, com as 50 skills (73 arquivos cada): `nexus` `.gemini`, `.cursor` e `.codex`; `app` `.gemini`, `.cursor`, `.codex` e `.github`; `mkt` `.claude`, `.cursor`, `.codex` e `.github`.
- **Revisão, primeira rodada (pediu correção):**
  - I1: a passada sobrescreveu a customização registrada de `c2f-multilingual-skills-governance` nos 5 kits do `conn2flow`. O Arquiteto de Execução viu a diferença antes de propagar e a julgou irrelevante, sem consultar `memory/sync-customizations.json`. O script também falhou: comparava bytes CRLF com hash LF. Corrigido: os 5 arquivos restaurados byte a byte e limpos no git; `intentional()` em `scripts/skills/skill-customizations.cjs` aceita as formas LF e CRLF do mesmo conteúdo, e mudança real continua reabrindo o conflito; 4 testes novos em `test_customizations.py`, dos quais os 2 de reconhecimento falham no código antigo.
  - I2: o título do gatilho da skill `c2f-persona-execution-architect` estava fora do contrato do `ai:sync`. Alinhado em PT e EN. Estado final da skill: PT 96 linhas e 8.054 bytes; EN 96 linhas, 7 cópias idênticas; `source_sha256` `e9503297a7fae17de806d90542cde62d1adb56a37029bd6201f39c3da86df501`.
- **Segunda passada do `--apply --all`:** 49 escritos, todos dessa skill; customização intacta.
- **Auditoria global sem filtro:** código 0, PASS, 59 alvos, 0 divergências, 0 legadas, 5 customizadas reconhecidas. `ai:sync` do `conn2flow`: código 0, 50 contratos válidos em cada um dos 5 kits. Skills locais dos satélites: nenhuma alterada.
- **Testes finais:** `mdd eval` 28/28, `pytest` 375 passed (139 s), `ruff` 0 erros.
- **Preservação:** o `conn2flow` mudou de `feat/req-367-…` (`a7c3f8c9`) para `feat/req-371-core-pre-producao-3-3-1` (`c0604145`) por outro agente; os outros 8 repositórios ficaram na mesma branch e HEAD durante o Adendo. Há arquivos de outros agentes em `conn2flow` (`cli/`, `gestor/`) e `conn2flow-site` (teste da REQ-269), não tocados.
- **Parecer final:** aprovado com ressalvas (`pytest` verde, já cumprida; este recibo; pendências ao Master). Homologação de Otávio.

## Pendências ao Master, fora do escopo

O Adendo 1 resolveu o erro I001 do `ruff`, as pastas legadas duplicadas, as 869 divergências antigas e a falta da ferramenta de subagentes no `mdd-coordinator`. Restam:

- **N1:** `audit-mdd-governance.cjs` não consulta as customizações e acusa 5 "Different copy" no `conn2flow`. **M3:** a lista padrão dele não inclui `nexus`, `app` e `mkt`.
- `rollout-satellites.cjs` (`restoreCustomizations`) compara bytes crus e pode abortar com CRLF.
- **I3:** `AGENTS.md`, `GEMINI.md`, regras e agentes `sdd-*` de `conn2flow`, `conn2flow-site`, `lumix`, `transformamp`, `nexus` e `app` ainda citam nomes antigos de skill. No `lumix`, as pastas correspondentes deixaram de existir com o A3. **M5:** alguns desses arquivos falam em 46 skills.
- **M1:** os kits novos do `mkt` não têm as skills locais `mkt-*` e `home-*`, que ficam só em `.gemini`. **M2:** a instrução do `nexus` pede para não importar contexto do gestor, e os kits novos levam o catálogo inteiro; manter ou não é decisão de Otávio.
- **M4:** os `mdd-coordinator.md` dos templates têm a ferramenta, mas não carregam a skill da doutrina.
- **Decisão de Otávio:** adotar `# ⚡ Gatilho Obrigatório` também em `c2f-multilingual-skills-governance` na matriz eliminaria a exceção do `conn2flow`.

Retorno ao Master por este recibo. **HOMOLOGATED** por Otávio em 2026-12-17 (11 kits novos mantidos; pendências residuais encaminhadas para `FEAT-031`).
