# Validation Checklist

## BATCH-077 — REQ-075 (2026-10-14)

- [x] Quatro skills MDD renomeadas, com caminhos/gatilhos/referências atualizados; catálogo canônico mantém 45.
- [x] Cinco superfícies nos seis repositórios sem pastas legadas; migrador preserva auxiliares e recusa links/coexistência.
- [x] Guias raiz, CODEX, agentes Claude e templates bilíngues atualizados; tradução inglesa de gardening preservada.
- [x] Proporcionalidade A/B/C e --skip-css nas três skills e STARTER-PROMPTS; comandos confrontados com código Core.
- [x] Propagação em 44 alvos e auditoria de 1.350 cópias; zero divergências, 21 traduções e 60 skills locais preservadas.
- [x] Python 131/131 PASS, sem skips, cobertura 97,17%; extensão 133/133 PASS, compilação limpa.
- [x] VSIX1.1.4 com prompts atualizados, pacote/hash conferidos.
- [x] Fila humana em03-memory-engineering-chief.md atualizada com instruções específicas, sem assinatura simulada.
- [x] Parecer independente [REV-077](../../../human-reviews/rev-077.md): RECOMMEND-APPROVAL; P1/P2 corrigidos e verificados.
- [x] Commits específicos e cinco pushes confirmados; home commit local sem remote. Whitespace herdado dos imports home comprovado sem alegar check tradicional limpo: [prova](../../../../completions/BATCH-077-home-whitespace.json).
- [ ] Homologação humana diferida; seguir fila do Engenheiro Chefe.

Evidências: [lote](../../../implementation/batch-077.md), [JUnit](../../../../completions/BATCH-077-pytest.xml), [resumo](../../../../completions/BATCH-077-test-summary.json), [auditoria](../../../../completions/BATCH-077-skills-audit.json), [contratos](../../../../completions/BATCH-077-governance-audit.json). Benchmark da flag: Core [BATCH-278](../../../../../conn2flow/memory/implementation/BATCH-278.md) mediu36s contra40s/cachequente; evidência anterior conferida, não repetida neste lote de CategoriaB. Sem deploy, banco ou buildTailwind. Limites Windows/CI e avisos de depreciação registrados no lote.

## BATCH-076 — REQ-074 (reposição do registro operacional)

- [x] MCP stdio/SSE/daemon, UI Bridge MDD e migração home implementados.
- [x] Python125/125PASS, cobertura97,01%; extensão131/131PASS.
- [x] Revisão independente REV-076 RECOMMEND-APPROVAL, com finding P2 corrigido.
- [x] Home SPEC e67arquivos preservados byte a byte na working tree; commit f5a7ea4.
- [ ] Homologação visual de Otávio Serra, adiada explicitamente para o fim.

Evidências preservadas em [batch-076.md](../../../implementation/archive/batch-076.md), [REV-076](../../../human-reviews/rev-076.md), [resumo](../../../../completions/BATCH-076-test-summary.json). VSIX1.1.3 permanece como evidência histórica; avaliação consolidada pode usar o1.1.4 da REQ-075.

> Nota de 24/12/2026 (REQ-143): `completions/BATCH-076-test-summary.json` saiu do versionamento público por confirmação de Otávio (DEC-008). O link acima não abre no GitHub: o arquivo permanece só na cópia local. SHA-256 do conteúdo guardado no Git (fim de linha LF): `b454db986e5b618cbfec00363148b1672b4a3a754efcf1ec27579d5e358a4c32`. O que provava: 125 testes Python e 131 da extensão aprovados, sem falhas, com 97,01% de cobertura; compilação e conteúdo do VSIX 1.1.3 conferidos.

Este documento concentra os checklists de aceitaÃ§Ã£o e os registros de testes empÃ­ricos de validaÃ§Ã£o para os lotes funcionais ativos.

## ValidaÃ§Ãµes Arquivadas

- [validation-001-003.md](../validation-001-003.md) (BATCH-001 a BATCH-003)
- [validation-006-007-014.md](../validation-006-007-014.md) (BATCH-006, BATCH-007 e BATCH-014)
- [validation-015.md](../validation-015.md) (BATCH-015)
- [validation-004-050.md](../validation-004-050.md) (BATCH-004 a BATCH-050)
- [validation-051-057.md](../validation-051-057.md) (BATCH-051 a BATCH-057)

---





---

## BATCH-058: Incorporação Canônica das Armadilhas 7, 8 e 9 e Sincronização Global nos 5 Repositórios

### 1. Checklist de Aceite Técnico

- [x] `c2f-shell-and-windows-traps/SKILL.md` atualizado na matriz com as Armadilhas 7 (cwRsync/SSH dup failed), 8 (sequências ANSI no CLI) e 9 (cd antes de sudo no HestiaCP).
- [x] Espelhamento completo das 39 skills em `.claude/skills/`, `.gemini/skills/`, `.codex/skills/`, `.cursor/skills/` e `.github/skills/` na matriz central.
- [x] Distribuição e sincronização das 39 skills para os 4 satélites (`conn2flow`, `conn2flow-site`, `lumix`, `transformamp`).
- [x] Preservação integral de 35 skills locais/privadas nos satélites.
- [x] Auditoria de integridade por hash criptográfico confirmando zero divergência em 975 arquivos verificados.
- [x] Suíte de testes `npm test` aprovada com 114/114 testes verdes.
- [x] Gate SDD sem links órfãos e janela de 10 requisições/batches ativos respeitada (arquivado `batch-048.md`).
- [x] Recibo emitido em `completions/BATCH-058-executor-receipt.json`.

### 2. Evidências de Validação

1. Auditoria MD5 recursiva: **25 kits**, **975 cópias oficiais**, `divergences=0`; todas as cópias contêm 39/39 skills perfeitamente idênticas.
2. Testes unitários: `npm test` em `vscode-extension/`, **114/114 testes aprovados** (180ms).
3. Preservação: 35 skills privadas/locais intactas nos 4 satélites.
4. Gate SDD final: 10 requisições, 10 batches ativos e zero links relativos órfãos; `batch-048.md` arquivado.
5. Detalhamento operacional: [batch-058.md](../../../implementation/archive/batch-058.md).

### 3. Revisão Técnica

- [x] Auditoria do Revisor Técnico: [review-058.md](../../review-058.md) emitido com parecer **APPROVED** em 2026-09-18.
- [x] Homologação executiva concluída pelo Macro-Arquiteto.
- Recibo: `completions/BATCH-058-executor-receipt.json`.

---

## BATCH-059: Migração da Governança de Configurações para `.gemini/config.json` e Aderência ao Antigravity v2.16+

### 1. Checklist de Aceite Técnico

- [x] `.agents/mcp_config.json` migrado para `.gemini/mcp_config.json` e diretório `.agents/` removido.
- [x] Arquivo canônico `.gemini/config.json` criado e padronizado nos 5 repositórios (`conn2flow-ai-workspace`, `conn2flow`, `conn2flow-site`, `lumix`, `transformamp`).
- [x] `GEMINI.md` e `AGENTS.md` atualizados incorporando a regra de `.gemini/config.json` e o slash command `/boost`.
- [x] Templates em `templates/` atualizados com `.gemini/config.json` e documentação atualizada.
- [x] Suíte de testes `npm test` aprovada com 114/114 testes verdes.
- [x] Gate SDD sem links órfãos e janela de 10 requisições/batches ativos respeitada (arquivado `batch-049.md`).
- [x] Recibo emitido em `completions/BATCH-059-executor-receipt.json`.

### 2. Evidências de Validação

1. Migração de arquivos: `.agents/mcp_config.json` → `.gemini/mcp_config.json` ativo; `.agents/` removido.
2. Configuração nos 5 repositórios: `.gemini/config.json` presente e válido em todos os 5 repositórios.
3. Testes unitários: `npm test` em `vscode-extension/`, **114/114 testes aprovados** (180ms).
4. Gate SDD final: 10 requisições, 10 batches ativos e zero links relativos órfãos; `batch-049.md` arquivado.
5. Detalhamento operacional: [batch-059.md](../../../implementation/archive/batch-059.md).

### 3. Revisão Técnica

- [x] Auditoria do Revisor Técnico: [review-059.md](../../review-059.md) emitido com parecer **APPROVED** em 2026-09-24.
- [x] Homologação executiva concluída pelo Macro-Arquiteto.
- Recibo: `completions/BATCH-059-executor-receipt.json`.

---

## BATCH-061: Auditoria Ampla do Ecossistema SDD, Poda de Arquivos Gigantes e Cristalização dos Aprendizados em Skills

### 1. Checklist de Aceite Técnico

- [x] Poda e arquivamento de arquivos > 50 KB nos 5 repositórios do ecossistema:
  - `conn2flow-ai-workspace`: `VALIDATION-CHECKLIST.md` podado de 82.29 KB para 17.98 KB (arquivado `validation-004-050.md`).
  - `conn2flow`: `DECISION-LOG.md` podado de 113.71 KB para 47.71 KB; `BATCH-INDEX.md` podado de 102.01 KB para 6.11 KB; `VALIDATION-CHECKLIST.md` mantido em 11.17 KB; `CURRENT.md` podado de 44.10 KB para 4.95 KB.
  - `lumix`: `VALIDATION-CHECKLIST.md` podado de 128.65 KB para 9.39 KB; `BATCH-INDEX.md` podado de 83.59 KB para 6.66 KB.
  - `conn2flow-site`: `VALIDATION-CHECKLIST.md` podado de 71.34 KB para 19.70 KB; `04-memory-engineering-execution.md` podado de 30.04 KB para 13.86 KB.
  - `transformamp`: `DECISION-LOG.md` podado de 49.04 KB para 22.21 KB.
  - Meta atingida: 10/10 arquivos abaixo de 50 KB (9/10 abaixo de 25 KB).
- [x] Atualização de `c2f-database-operations/SKILL.md`: `JSON_MERGE_PATCH`, proteção RFC 7396 (`null`), validação com `JSON_VALID()` e prevenção de race conditions.
- [x] Atualização de `c2f-hooks-system/SKILL.md`: sincronização automática de deploy e comando dedicado `./c2f project:sync-hooks <projeto-id>`.
- [x] Atualização de `c2f-gestor-functions/SKILL.md`: `nome_especifico`, caminhos relativos em `gestor_redirecionar()` e `<modulo>.ajax.public.php`.
- [x] Atualização de `c2f-modelo-templates/SKILL.md`: mockups defensivos `<!-- widgets#SIG < -->` e `<template>`.
- [x] Atualização de `c2f-shell-and-windows-traps/SKILL.md`: Armadilha 10 (colapso de barra invertida em heredoc Git Bash) e Armadilha 11 (timeout de `grep -rn` no Windows).
- [x] Espelhamento nos 5 kits da matriz e nos templates bilíngues (pt-br/en).
- [x] Propagação para os 20 diretórios de kit dos 4 satélites (`conn2flow`, `lumix`, `conn2flow-site`, `transformamp`).
- [x] Auditoria criptográfica MD5: 1.000 arquivos verificados com zero divergências e preservação de skills locais.
- [x] Suíte de testes `npm test` da extensão: 114/114 testes aprovados (0 fail).
- [x] Relatório `sdd/implementation/batch-061.md` criado e recibo emitido.

### 2. Evidências de Validação

1. Auditoria de tamanhos: 10/10 arquivos abaixo de 50 KB confirmados via script de medição.
2. Auditoria MD5: 1.000/1.000 correspondências de hash canônico em todos os 25 kits dos 5 repositórios.
3. Testes da extensão: `npm test` em `vscode-extension/`, 114/114 testes aprovados (187ms).
4. Detalhamento operacional: [batch-061.md](../../../implementation/archive/batch-061.md).

---

## BATCH-062: Incorporação Canônica dos Aprendizados de E-commerce nas Skills e Criação da Skill c2f-payment-gateways

### 1. Checklist de Aceite Técnico

- [x] Criação da nova skill canônica `c2f-payment-gateways/SKILL.md` contendo os 8 padrões arquiteturais de segurança para gateways de pagamento (autoridade do servidor, HMAC com salt, prova de posse, captura no backend, webhooks idempotentes, SDK condicional, fallback seguro e dublês de testes sem credenciais).
- [x] Atualização de `c2f-gestor-functions/SKILL.md`: §12 Sessão em páginas públicas (`without_permission: true`) exigindo `isset($_COOKIE)` defensivo.
- [x] Atualização de `c2f-javascript-ajax/SKILL.md`: §5 Injeção de scripts no `<head>` via `gestor_pagina_javascript_incluir()`, `DOMContentLoaded` obrigatório e delegação de eventos.
- [x] Atualização de `c2f-interface-v2-architecture/SKILL.md`: §4 Variantes Tailwind no painel administrativo e restrição da listagem em Fomantic (BL-026).
- [x] Atualização de `c2f-tailwind-css-architecture/SKILL.md`: Registro formal de `tailwind_sources` e `tailwind_sources_reason` no `<id>.json` e `<template>` inerte para o core.
- [x] Atualização de `c2f-database-operations/SKILL.md`: §4 Limpeza de migrações Phinx renumeradas no destino para prevenção de erro `Duplicate migration`.
- [x] Atualização de `c2f-project-pipeline-and-tasks/SKILL.md`: §6 Expurgo de registros órfãos via `deletar` e páginas semente; §7 Diagnóstico de estouro de memória no deploy via API (`1024M`).
- [x] Atualização de `c2f-json-resources-sync/SKILL.md`: Preservação de barras escapadas (`\/`) em JSON de módulos por Python, `ensure_ascii=False` e quebras nativas.
- [x] Atualização de `c2f-shell-and-windows-traps/SKILL.md`: Armadilha 12 sobre perda de escapes de barra por `json.dumps()` no Python.
- [x] Atualização de `c2f-projects-system/SKILL.md`: §5 Regras de indexação do sitemap e exclusão automática de rotas de checkout/transacionais.
- [x] Atualização de `c2f-documentation-governance/SKILL.md`: §4 Fluxo mandatório pós-alteração de código em 5 etapas (`docs:audit`, `verified_at`, `docs:extract`, `docs:build`).
- [x] Atualização de `c2f-agent-visual-inspection/SKILL.md`: Roteiro de validação E2E em ambientes com acesso remoto restrito (read-only, 8 etapas).
- [x] Atualização de `c2f-reviewer-agent/SKILL.md`: Checklist de auditoria para integração de módulos concorrentes.
- [x] Espelhamento da nova skill e das 12 atualizações nos 4 kits centrais (`.claude`, `.codex`, `.cursor`, `.github`) e 14 templates bilíngues (494 arquivos propagados).
- [x] Propagação para todos os 20 diretórios de kit dos 4 satélites (`conn2flow`, `lumix`, `conn2flow-site`, `transformamp`).
- [x] Auditoria criptográfica MD5 atestando **1.025 / 1.025 correspondências** (zero divergências) em todas as 41 skills canônicas nos 25 kits.
- [x] Preservação integral de todas as 35 skills locais/privadas nos repositórios satélites (8 no lumix, 8 no conn2flow-site, 19 no transformamp).
- [x] Suíte de testes `npm test` da extensão: **114/114 testes aprovados** (0 fail, 184ms).
- [x] Relatório `sdd/implementation/batch-062.md` criado e recibo emitido em `completions/BATCH-062-executor-receipt.json`.

### 2. Evidências de Validação

1. **Auditoria Criptográfica MD5**: Execução do script `audit_md5_full.py`:
   - 41 skills canônicas carregadas.
   - 1.025 arquivos verificados nos 25 kits (5 repositórios).
   - 1.025 correspondências de hash MD5 exato (normalização LF/CRLF).
   - 0 divergências e 0 arquivos faltantes.
   - Veredito: `PASSED (ZERO DIVERGENCES)`.
2. **Preservação de Skills Locais**:
   - `lumix`: 8 skills locais preservadas.
   - `conn2flow-site`: 8 skills locais preservadas.
   - `transformamp`: 19 skills locais preservadas.
3. **Testes Unitários da Extensão**:
   - Execução de `npm test` no diretório `vscode-extension/`:
   - 114 subtestes executados, 114 aprovados, 0 falhas, duração 184ms.
4. **Detalhamento Operacional**:
   - Registro de lote completo em [batch-062.md](../../../implementation/archive/batch-062.md).
   - Recibo emitido em `completions/BATCH-062-executor-receipt.json`.

### 3. Revisão Técnica

- [x] Auditoria do Revisor Técnico: parecer emitido em [review-062.md](../../review-062.md) (APPROVED).
- [x] Homologação executiva pelo Macro-Arquiteto.
- Recibo: `completions/BATCH-062-executor-receipt.json`.

---

## BATCH-063 — Choques das Entregas na Extensão do VS Code (REQ-061, 2026-09-30)

### 1. Checklist de Aceite Técnico

- [x] A árvore oferece acesso aos choques por projeto definido em `devProjects`.
- [x] O parser aceita IDs numéricos observados no JSON real, tolera `acoes: []` e apresenta claramente `{ok:false, erro}`.
- [x] O diff abre as versões no ar e recebida; o editor mesclado é exigido/aberto somente quando `mesclar` está entre as ações oferecidas.
- [x] QuickPick limita decisões às `acoes` do CLI; a mescla confirma salvamento e pergunta sobre `--local`.
- [x] Execução do CLI é bloqueada sem Workspace Trust e os textos/tooltips estão localizados em PT-BR e EN.
- [x] `npm test`: **124/124 aprovados**, 0 falhas e 0 skips; `get_errors` e `git diff --check` limpos.
- [x] Correção de choques de arquivo retirado e registro do banco (`db:<tabela>?<chave>`), além de tolerância a `[]` do PHP.
- [ ] Fluxo interativo visual no VS Code (clique manual de usuário pendente).

### 2. Evidências de Validação

1. `npm test` em `vscode-extension/`: compilação TypeScript limpa e **124/124 testes aprovados** (0 falhas, 0 skips, 190ms).
2. Validação ponta a ponta com o CLI compilado contra o tenant `project-test` (lista ➔ detalhe ➔ resolução `manter` ➔ bloqueio idempotente de nova resolução).
3. Testes focados de política, cobertura de comando, NLS e tooltips: **22/22 aprovados**.
4. Detalhamento operacional: [batch-063.md](../../../implementation/archive/batch-063.md).

### 3. Revisão Técnica

- [x] Auditoria do Revisor Técnico: parecer emitido em [review-063.md](../../review-063.md) (APPROVED).
- [x] Homologação executiva pelo Macro-Arquiteto.
- Recibo: `completions/BATCH-063-executor-receipt.json`.

---

## BATCH-064 — Fix vsce, Bump v1.1.2 e Publicação no Marketplace (REQ-062)

### 1. Checklist de Aceite Técnico

- [ ] Ajuste no `package.json` fixando `@vscode/vsce@2.24.0` para compatibilidade com Node 20.14.
- [ ] Version bump para 1.1.2 no `package.json` e `package-lock.json`.
- [ ] Atualização do `CHANGELOG.md` documentando as novidades da v1.1.2.
- [ ] Suíte de testes `npm test` verde (124/124 testes).
- [ ] Geração do pacote `conn2flow-tools-1.1.2.vsix` via `npm run package`.
- [ ] Publicação no Microsoft Visual Studio Marketplace.

---

## BATCH-065 — Integração do Chrome DevTools MCP Server (REQ-063)

### 1. Checklist de Aceite Técnico

- [x] Configuração canônica do servidor `chrome-devtools` no `.gemini/mcp_config.json`.
- [x] Criação do script de bootstrap e sandbox de perfil isolado `scripts/mcp/launch-devtools-chrome.ps1`.
- [x] Varredura e revisão das 41 skills canônicas, com racional por skill no lote: sete atualizadas; `c2f-quill-editor` ausente, verificações de editor incorporadas à inspeção visual.
- [x] Atualização da skill `c2f-agent-visual-inspection` com inspeção ativa, screenshot/snapshot, DOM, layout e modais.
- [x] Atualização da skill `c2f-javascript-ajax` com rede, console traces, headers e CSRF.
- [x] Propagação consistente para os 25 kits dos 5 repositórios e 14 templates PT-BR/EN.
- [x] Auditoria MD5: **1.025/1.025**, zero divergências; **44 arquivos locais** preservados por SHA-256.
- [x] `npm test` da extensão: **124/124**, zero falhas/skips, compilação TypeScript limpa, exit 0.
- [x] [Relatório operacional](../../../implementation/archive/batch-065.md), checklist e [recibo](../../../../completions/BATCH-065-executor-receipt.json) emitidos.

### 2. Evidências e alcance

- [Auditoria MD5](../../../../completions/BATCH-065-md5-audit.json): 41 skills × 25 kits, 14 templates; segunda execução em modo auditoria sem mudanças planejadas.
- [Lançador](../../../../completions/BATCH-065-launcher-smoke.json): Chrome 154, CDP loopback, perfil TEMP, guardas porta/perfil ocupados, modo headless real e flags visíveis por interceptação de Start-Process; teardown liberou 9222.
- [Smoke MCP](../../../../completions/BATCH-065-mcp-smoke.json): handshake com Node 22.23.3/MCP 1.10.1, 30 ferramentas, navegação, modal, DOM, [screenshot](../../../../completions/BATCH-065-sandbox-smoke.png), console com trace e rede AJAX HTTP 200 com header CSRF de fixture. Teste sintético local, sem homologação de telas específicas do Gestor.
- Comando reproduzível: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/mcp/verify-devtools.ps1`. Sintaxe CJS/PowerShell e diff sem erros.
- **Pré-requisito de ativação:** Node do host é 20.14.0 e o pacote requer `^20.19.0 || ^22.12.0 || >=23`. A configuração exata foi preservada; validação feita com Node 22 temporário via npm exec. Uso normal no cliente exige Node compatível no PATH e reload do servidor MCP; isso não foi simulado como concluído.
- Status: `ready-for-review`; revisão independente e aceite permanecem no fluxo SDD.

### 3. Revisão Técnica

- [x] Auditoria do Revisor Técnico: parecer emitido em [review-065.md](../../review-065.md) (APPROVED).
- [x] Homologação executiva pelo Macro-Arquiteto.
- Recibo: `completions/BATCH-065-executor-receipt.json`.

## BATCH-066 — Lições de 2026-10-01 nas skills (REQ-064)

- [x] Sete skills canônicas com as seções novas; segunda execução do script das lições não altera nada.
- [x] `node scripts/skills/sync-skills.cjs` em auditoria: `PASS`, 39 alvos, 1.550 cópias iguais, 21 traduções, 0 divergentes.
- [x] 59 skills locais dos satélites preservadas; nenhuma alterada.
- [x] Traduções dos templates em inglês não sobrescritas; bloco novo de `project-validation` acrescentado em inglês nas sete cópias.
- [x] `php cli/c2f.php ai:sync` no core sem erro novo.
- [ ] Aceite humano.
- [ ] Commit das cópias em `lumix` e `transformamp` (do operador).

Detalhes: [batch-066](../../../implementation/archive/original/batch-066.md); auditoria: [BATCH-066-skills-audit.json](../../../../completions/BATCH-066-skills-audit.json).

---

## BATCH-067 — Canonização de Novas Skills, Widgets, Armadilha 17 e Propagação Global (REQ-065)

### 1. Checklist de Aceite Técnico

- [x] Incorporação canônica de `c2f-module-visual-assets` em `.gemini/skills/` e nos kits da matriz (`.claude`, `.cursor`, `.codex`, `.github`).
- [x] Importação canônica de `c2f-tailwind-module-migration` do Core para a matriz, totalizando 43 skills canônicas.
- [x] Limpeza do YAML frontmatter duplicado e caracteres corrompidos em `c2f-module-crud-scaffolding`, adicionando a regra mandatória de capas via `c2f-module-visual-assets` e `manifest.json`.
- [x] Atualização de `c2f-widget-development` com contrato de grid modular (dimensões dinâmicas width/height, drag-resize) e endpoint AJAX `ajaxOpcao: 'widget-render'`.
- [x] Inclusão da Armadilha 17 em `c2f-shell-and-windows-traps` e alinhamento em `c2f-tailwind-css-architecture` (binários locais em `node_modules/.bin/`).
- [x] Atualização do catálogo oficial de skills em `AGENTS.md` e `GEMINI.md` para 43 skills.
- [x] Propagação consistente via `node scripts/skills/sync-skills.cjs --apply --all` para os 25 kits dos 5 repositórios e 14 templates.
- [x] Auditoria MD5: relatório `BATCH-067-skills-audit.json` com status `PASS` e zero divergências nas 43 skills.
- [x] Preservação de 100% das skills locais exclusivas dos satélites (`lumix`, `conn2flow-site`, `transformamp`).
- [x] Suíte de testes `npm test` da extensão do VS Code verde (124/124 testes).
- [x] Emissão do relatório `batch-067.md` e recibo `completions/BATCH-067-executor-receipt.json`.

### 2. Evidências de Validação

1. **Auditoria Determinística MD5**: `node scripts/skills/sync-skills.cjs --report completions/BATCH-067-skills-audit.json` gerou status `PASS`:
   - 43 skills canônicas auditadas nos 39 alvos de kits da matriz, satélites e templates.
   - 1.628 arquivos idênticos com hash canônico correspondente.
   - 21 arquivos de traduções em inglês preservados.
   - 0 arquivos divergentes.
   - 60 skills locais dos repositórios satélites (`lumix`, `conn2flow-site`, `transformamp`) 100% preservadas sem alterações.
2. **Suíte de Testes da Extensão VS Code**: Execução de `npm test` em `vscode-extension/`:
   - 124 testes executados e aprovados (0 falhas, 0 skips, duração 200ms).
3. **Detalhamento Operacional**: Registro em [batch-067.md](../../../implementation/archive/original/batch-067.md) e recibo em `completions/BATCH-067-executor-receipt.json`.

### 3. Revisão Técnica

- [x] Auditoria do Revisor Técnico: parecer emitido em [review-067.md](../../review-067.md) (APPROVED).
- [x] Homologação executiva pelo Macro-Arquiteto.
- Recibo: `completions/BATCH-067-executor-receipt.json`.

---

## BATCH-068 — Memory Gardening Global do Ecossistema SDD e Limpeza de Sobras Locais (REQ-066)

### 1. Checklist de Aceite Técnico

- [x] Poda e arquivamento de dumps JSON gigantes no Core (`req240-browser-results.json` e `req225-inventory.json`).
- [x] Arquivamento de decisões antigas (`DEC-116` a `DEC-122`) em `conn2flow/sdd/decisions/archive/decisions-114-122.md`, mantendo exatamente 10 decisões ativas no `DECISION-LOG.md`.
- [x] Arquivamento de 37 lotes antigos no Core em `conn2flow/sdd/validation/archive/validation-176-239.md`, mantendo exatamente os lotes ativos no `VALIDATION-CHECKLIST.md`.
- [x] Aplicação da janela 10/10 no Core: arquivamento de `req-230.md`/`req-231.md` e `BATCH-236.md`/`BATCH-237.md`.
- [x] Arquivamento de 37 lotes antigos no Site em `conn2flow-site/sdd/validation/archive/validation-037-090.md`, mantendo exatamente os lotes ativos no `VALIDATION-CHECKLIST.md`.
- [x] Reestruturação e saneamento do `BATCH-INDEX.md` no Site para a tabela canônica com lotes ativos e histórico arquivado.
- [x] Desvinculação e remoção da worktree temporária integrada `conn2flow-req240` via `git worktree remove` e `prune`.
- [x] Desvinculação e remoção da worktree temporária integrada `conn2flow-site-req106` via `git worktree remove` e `prune`.
- [x] Exclusão dos arquivos residuais `*.precompiled.css.bak-*` soltos no `conn2flow-site` (zero arquivos restantes).
- [x] Suíte `npm test` da extensão do VS Code verde (124/124 testes via `node --test test/*.test.cjs`).
- [x] Emissão do relatório `batch-068.md` e recibo `completions/BATCH-068-executor-receipt.json`.

### 2. Evidências de Validação

1. **Auditoria de Teto de 50 KB**: Todos os documentos de governança nos 3 repositórios estão rigorosamente abaixo de 50 KB. O maior documento ativo é `conn2flow/sdd/decisions/DECISION-LOG.md` com 37,83 KB.
2. **Expurgo de Sobras Físicas**: Dumps de 344 KB e 224 KB arquivados no Core. Worktrees `conn2flow-req240` e `conn2flow-site-req106` desvinculadas e podadas. Zero arquivos `.bak-*` em `conn2flow-site`.
3. **Suíte da Extensão do VS Code**: 124 testes executados e aprovados com 100% de sucesso (0 falhas).
4. **Detalhamento Operacional**: Registro em [batch-068.md](../../../implementation/archive/original/batch-068.md) e recibo em `completions/BATCH-068-executor-receipt.json`.

### 3. Revisão Técnica

- [x] Auditoria do Revisor Técnico: parecer emitido em [review-068.md](../../review-068.md) (APPROVED).
- [x] Homologação executiva pelo Macro-Arquiteto.
- Recibo: `completions/BATCH-068-executor-receipt.json`.

---

## BATCH-069 — Fundação Estrutural do MDD, Sistema Hierárquico de index.md com Compactação Dual e Incorporação das Lições do BL-028 (REQ-067)

### 1. Checklist de Aceite Técnico

- [x] Renomeação da raiz de governança de `sdd/` para `memory/` via `git mv`.
- [x] Criação dos 3 arquivos de fundação na raiz de `memory/`: `00-baseline-architecture.md`, `01-general-memory.md` e `02-policy.md`.
- [x] Criação das novas pastas `memory/reports/` (com `BL-028` importado) e `memory/raw/` com suas estruturas internas.
- [x] Provisionamento da estrutura hierárquica com `index.md` e subpastas `archive/compacted/` e `archive/original/` em todas as subpastas de `memory/`.
- [x] Criação da 44ª skill canônica `c2f-ai-features` cobrindo os 8 pilares de IA no Conn2Flow Pro.
- [x] Inclusão da Armadilha 18 (Junctions e `git worktree remove`) e Armadilha 19 (`iconv //TRANSLIT`) em `c2f-shell-and-windows-traps`.
- [x] Atualização das skills correlatas (`sdd-memory-gardening`, `c2f-tailwind-css-architecture`, `c2f-tailwind-module-migration`, `c2f-executor-agent`, `project-validation`, `c2f-documentation`, `sdd-workflow`).
- [x] Atualização do catálogo em `AGENTS.md` e `GEMINI.md` para refletir o paradigma MDD e as 44 skills.
- [x] Propagação determinística via `node scripts/skills/sync-skills.cjs --apply --all` com status `PASS` nos 39 alvos de kits e templates.
- [x] Preservação de 100% das 60 skills locais no escopo global: 36 nos satélites (`lumix`, `conn2flow-site`, `transformamp`) e 24 nos templates.
- [x] Suíte `npm test` da extensão do VS Code verde (124/124 testes).
- [x] Emissão do relatório `memory/implementation/batch-069.md` e recibo `completions/BATCH-069-executor-receipt.json`.

### 2. Evidências de Validação

1. **Auditoria de Estrutura MDD**: `memory/` ativa e funcional com tríade raiz e todas as pastas com `index.md`.
2. **Auditoria Determinística MD5**: Relatório `completions/BATCH-069-skills-audit.json` com status `PASS` nas 44 skills.
3. **Suíte da Extensão do VS Code**: 124 testes aprovados sem regressões.
4. **Detalhamento Operacional**: Registro em `memory/implementation/batch-069.md` e recibo em `completions/BATCH-069-executor-receipt.json`.

### 2.1 Evidências executadas pelo Executor

- Estrutura: 219 renames Git e preservação dos 231 arquivos físicos anteriores; tríade de 2.789 / 2.550 / 3.932 bytes; 50 índices, zero links de índice quebrados. [Auditoria](../../../../completions/BATCH-069-structure-audit.json).
- Skills: 44 canônicas, 39 alvos com PASS individual, 1.653 cópias idênticas, 21 traduções preservadas, zero divergências. [Auditoria](../../../../completions/BATCH-069-skills-audit.json).
- Preservação: 60 skills locais no sincronizador (36 nos satélites + 24 nos templates); SHA-256 independente para todos os arquivos das 36 skills dos satélites. [Evidência](../../../../completions/BATCH-069-preservation-audit.json).
- Extensão: compilação npm.cmd run compile, exit 0; 124/124 testes, zero falhas/skips; descoberta memory/ da matriz e sdd/ do core exercitada no JS compilado. [Testes](../../../../completions/BATCH-069-extension-tests.json) / [smoke](../../../../completions/BATCH-069-extension-scope-smoke.json).
- Nova skill validada com quick_validate.py; scripts com node --check e diffs stage/working tree sem erros. Sem execução real de IA, exclusão de worktrees ou deploy.
- Entrega técnica ready-for-review: [lote](../../../implementation/archive/batch-069.md) e [recibo](../../../../completions/BATCH-069-executor-receipt.json). Parecer independente e homologação continuam pendentes abaixo.

### 3. Revisão Técnica

- [x] Auditoria do Revisor Técnico: parecer emitido em [review-069.md](../../review-069.md) (APPROVED).
- [x] Homologação executiva pelo Macro-Arquiteto.
- Recibo: `completions/BATCH-069-executor-receipt.json`.


## BATCH-070 — Propagação da Transição Estrutural MDD nos 7 Repositórios Satélites (REQ-068, 2026-10-09)

- [x] Migração de `sdd/` para `memory/` via `git mv` nos 7 satélites (`conn2flow`, `conn2flow-site`, `conn2flow-nexus`, `conn2flow-app`, `lumix`, `transformamp`, `conn2flow-mkt`).
- [x] Injeção e adaptação da Tríade Fundamental (`00-baseline-architecture.md`, `01-general-memory.md`, `02-policy.md`) em todos os repositórios.
- [x] Provisionamento da árvore hierárquica de `index.md`, `memory/reports/` e `memory/raw/active|archive`.
- [x] Sincronização das 44 skills canônicas nos kits existentes, preservando integralmente 100% das 36 skills locais.
- [x] Commits atômicos sem `git add .` e push executado nos 6 repositórios com remote (`conn2flow-mkt` mantido local).
- [x] Suíte de testes da extensão do VS Code verde (124/124 testes aprovados).
- [x] Revisão técnica independente e homologação executiva do Macro-Arquiteto: [review-070.md](../../review-070.md) (APPROVED).

---

## BATCH-072 — Revamp da documentação pública (REQ-070, 2026-10-09)

- [x] READMEs EN/PT-BR executivos, cada um abaixo de 10 KB, com Mermaid, três passos, guias e sugestões de metadados GitHub.
- [x] Pares do framework MDD e do ecossistema Python criados; guias existentes atualizados para tríade, 44 skills, oito pilares, CLI/MCP e estado de v1.1.2/integração dual.
- [x] Router e índices de idioma atualizados; par EN do guia de publicação criado.
- [x] Auditoria executada: 23 documentos, 11 pares estruturais, 252 links relativos, 80 fontes existentes, catálogos 44/44 e READMEs de 5.089/5.394 bytes.
- [x] Verificador falsificável: 5/5 mutações detectadas em fixture temporária, incluindo o README antigo do HEAD.
- [x] Paridade temática revisada; sintaxe CJS e diff sem erros.
- [x] [Relatório](../../../implementation/archive/batch-072.md), [auditoria](../../../../completions/BATCH-072-docs-audit.json), [checagens negativas](../../../../completions/BATCH-072-validator-negative-checks.json) e [recibo](../../../../completions/BATCH-072-executor-receipt.json) registrados.
- [x] Revisão técnica independente e homologação executiva do Macro-Arquiteto: [review-072.md](../../review-072.md) (APPROVED).

Limites: Python ainda ausente; extensão 1.1.1 com alvo 1.1.2; ARCH-014 planejada. Não executados renderização Mermaid, testes do produto, publicação ou deploy. Divergência .agents/ do helper MCP registrada sem alterar sua implementação. Entrega homologada.


## BATCH-071 — Aplicações Python MDD Client e Hub (REQ-069, 2026-10-09)

- [x] Dois pacotes Python >=3.11 instaláveis separadamente, com entrypoints mdd/mdd-hub.
- [x] Init idempotente com tríade, índices e kits; sync oficial de 44 skills/regras preservando exclusivas.
- [x] Regra dos dez, históricos agregados, limites 50/30 KiB, original íntegro, síntese estrutural, partes completas e reparo de links.
- [x] Dashboard, relatório agregado e envio HTTP real, daemon/watch assíncronos e parada controlada.
- [x] API: ingestão, autenticação, schema, limites, deduplicação, conflito, persistência e consolidação.
- [x] Watcher: parsing, baseline, mudanças, checkpoint, retries e sete fontes reais coletadas.
- [x] Reviewer/monitored/headless, Git real isolado, preservação do stage e falhas de commit/publicação.
- [x] 61/61 pytest, zero falhas/erros/skips; cobertura global 97,23%; lint, pip check, sintaxe CJS e diff limpos.
- [x] 11 checks CLI, gramática Python 3.11 dos 15 módulos e CI Windows/Linux configurada.
- [x] Manual, guias bilíngues, lote e recibo versionados com stage de caminhos explícitos.
- [ ] Parecer técnico independente e homologação executiva.

Evidências: [lote](../../../implementation/archive/batch-071.md), [JUnit](../../../../completions/BATCH-071-pytest.xml), [resumo](../../../../completions/BATCH-071-test-summary.json), [smoke](../../../../completions/BATCH-071-smoke.json), [recibo](../../../../completions/BATCH-071-executor-receipt.json).
Limites: Python 3.12.4/Windows executado localmente; CI remota não conferida. Aviso de depreciação Starlette/AnyIO. Extração heurística, resumos estruturais e PR preparada em manifesto; sem PyPI, merge, deploy ou ARCH-014.


## BATCH-073: Canonical Engineering Memories (REQ-071)

- [x] 19 memórias existentes renomeadas via git mv, sem perda de registros; execução 04 inexistente no conn2flow-mkt inicializada e exceção registrada.
- [x] Matriz e sete satélites com os documentos raiz 00–04 e referências de IA atualizadas.
- [x] Política e mecânica conectadas a raw/active/ e raw/archive/, sem poda neste lote.
- [x] Quatro boilerplates en/pt-br completos e indexados; mdd init cria cinco arquivos sem sobrescrever existentes.
- [x] Compilação da extensão PASS, 124/124 testes PASS; seis cenários adicionais de descoberta da memória PASS.
- [x] MDD Client pytest 32/32 PASS; Ruff check e formato PASS.
- [x] Quatro skills selecionadas sem divergências, skills locais intactas; 84 divergências globais fora do lote comprovadas no baseline.
- [x] Nenhum link novo quebrado; links historicamente órfãos registrados no relatório de validação.
- [x] Commits com staging explícito; seis satélites com push confirmado, conn2flow-mkt sem remote e commit local.
- [x] Relatório, recibo e índices atualizados para ready-for-review; homologação independente não atribuída.

Evidências, comandos, hashes e limites: [BATCH-073](../../../implementation/archive/batch-073.md).

## BATCH-074 — Trava Tripla MDD (REQ-072, 2026-10-09)

- [x] CLI PHP memory:index/set/get e Typer mdd index/meta set/get registrados, com API reutilizável.
- [x] 111/111 pytest, incluindo 48 testes de paridade com PHP real e PyYAML; zero falhas/skips.
- [x] 124/124 testes VS Code e compilação TypeScript; arquivos de teste enumerados explicitamente para Node 24.
- [x] Ruff, pip check, PHP lint, diff check e skill quick_validate UTF-8.
- [x] 45 canônicas e dez espelhos idênticos da nova skill; c2f ai:sync 45/45 nos cinco kits do core.
- [x] Inbox matriz, skeletons EN/PT, três fichas-modelo, políticas e handoffs solo/dupla/triade × três autonomias.
- [x] Auditoria independente dos defeitos reproduzidos; regressões corrigidas e probes/48 testes reexecutados pelo Revisor.
- [x] Commits com caminhos específicos e recibo persistente.
- [x] Homologação humana identificada: Otávio, 2026-10-09, [REV-074](../../../human-reviews/rev-074.md).

Evidências: [lote](../../../implementation/archive/batch-074.md), [JUnit](../../../../completions/BATCH-074-pytest.xml), [resumo](../../../../completions/BATCH-074-test-summary.json), [artefatos](../../../../completions/BATCH-074-artifact-audit.json), [auditoria global de skills](../../../../completions/BATCH-074-skills-audit.json), [recibo](../../../../completions/BATCH-074-receipt.json), [revisão](../../../human-reviews/rev-074.md).

Limites: auditoria global FAIL/52 divergências nas três skills alheias preservadas; nova skill PASS. Sem MCP Hub remoto, Linux, banco/UI/deploy/CI remoto ou suíte PHP integral do produto. YAML escalar documentado; crash entre arquivos requer indexação. Starlette/AnyIO emite aviso de depreciação. Gerador legado de init/compact mantido; pendências humanas não auto-arquivadas.

REQ-073 registra BATCH-073 e BATCH-074 como frentes homologadas; o estado histórico ready-for-review do relatório BATCH-073 foi preservado.


## BATCH-075 — Consolidação harmônica (REQ-073, 2026-10-09)

- [x] Nove conflitos resolvidos; 45 skills, 00–04, raw, CLI e Trava Tripla preservados.
- [x] Quatro skeletons completos e inbox human-reviews descobrível nos routers.
- [x] Auto-cura raiz e hierárquica executada via CLI Python.
- [x] Python 111/111, extensão 124/124, compilação TypeScript e lint PHP 33/33 PASS.
- [x] Ruff, pip check, diff check e preservação de memórias/CLI PASS.
- [x] Revisão independente RECOMMEND-APPROVAL; dois P2 corrigidos.
- [x] Main matriz/Core integrada por fast-forward, push origin main confirmado.
- [x] Nove worktrees removidas sem força e dependências principais preservadas.
- [x] Relatório e recibo persistentes, staging por caminhos específicos.
- [x] Homologação humana identificada do BATCH-075 (Otávio, 2026-10-09, [REV-075](../../../human-reviews/rev-075.md)).

Evidências e limites: [lote](../../../implementation/archive/batch-075.md), [resumo](../../../../completions/BATCH-075-test-summary.json), [recibo](../../../../completions/BATCH-075-receipt.json), [REV-075](../../../human-reviews/rev-075.md). Sem deploy, banco/UI, Linux, CI remota ou suíte PHP integral; aviso Starlette/AnyIO; alterações locais alheias preservadas.
