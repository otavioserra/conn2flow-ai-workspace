# BATCH-116 · Inventário de dependências operacionais remanescentes do SDD

Levantado pelo Arquiteto de Execução em 15/12/2026, somente leitura, por `git grep` nos arquivos rastreados da matriz (excluídos `memory/`, `archive/`, `node_modules/` e `dist/`). Nada foi retirado nem alterado (DEC-136). Os instaladores e templates do kit estão em revisão neste lote e serão reconferidos no fechamento.

## Fora do escopo do BATCH-116: exigem lote específico

| Consumidor | Onde | Dependência |
| --- | --- | --- |
| Extensão VS Code | `vscode-extension/src/agentPromptPolicy.ts:33` (`SDD_DIRECTORY = 'sdd'`), `extension.ts:578-584,909`, `providers/agentBridgeManager.ts:25-30,188-193`, `modesManager.ts:181`, `gardeningManager.ts:180,228`, `releaseManager.ts:612`, `sddBrowserManager.ts:29`, `sddScopeManager.ts:117,214-222`, `conn2flowTreeProvider.ts:245`, `package.nls.pt-br.json`; o `out/` compilado repete o mesmo | Abre `sdd/human-requests/CURRENT.md`, `sdd/SPEC.md`, `sdd/handoffs/…` e descobre escopos por `sdd/`. A REQ-074 deu prioridade a `memory/`, mas o fallback e os atalhos fixos continuam. |
| MCP Hub | `mcp-hub/src/tools/logSessionEvent.ts:26,46`, `mcp-hub/src/server.ts:165`, `mcp-hub/test/sessionTimeline.test.cjs` | A linha do tempo da sessão é gravada em `<workspace>/sdd/sessions/` e recria `sdd/` num projeto que só tem `memory/`. **É o risco mais alto**: reintroduz a segunda árvore. |
| Sync reverso | `scripts/sync-back-template.sh:433` (`sdd/scripts/hooks`), `scripts/sync-back-template.ps1:35-71` (marcadores `sdd-workflow` e família `sdd`) | Copia de volta os hooks do Copilot a partir de `sdd/scripts/hooks`. Precisa acompanhar o novo local dos hooks. |
| Auditoria de governança | `scripts/skills/audit-mdd-governance.cjs:36` | Usa `sdd/` como marcador de conteúdo não migrado. É coerente com R2 e deve ser mantido. |
| Agente Gemini | `.gemini/agents/c2f_reviewer.json:3-4` | O prompt do revisor cita caminhos `sdd/`. |
| Cliente Python | `tools/mdd-client/tests/test_personas_subskills_learnings.py` (cita `sdd-boilerplate`) | Teste; nenhum código de produção do `mdd-client` referencia `sdd/` como pasta. |
| Boilerplate legado | `templates/{pt-br,en}/sdd-boilerplate/` e as pastas `sdd/` dentro dos templates dos kits; `templates/README.md` e READMEs dos kits privados | Fonte das instalações antigas. Retirada só depois de os consumidores acima mudarem. |

## Histórico: manter como evidência

`completions/BATCH-0xx-*.json`, `tasks/REQ-051.json`, `tasks/archive/REQ-04x.json` e `scripts/memory/batch-069*.cjs` / `batch-070-migrate.cjs` (scripts de migração de lotes antigos).

## CI

Nenhuma ocorrência de `sdd` em `.github/workflows/`.

## Acréscimos do fechamento (revisão D rodada 2)

| Consumidor | Onde | Dependência |
| --- | --- | --- |
| Skills canônicas dos kits | `c2f-mdd-indexing-and-handoffs/SKILL.md:13`, `c2f-persona-architect/SKILL.md:23`, `c2f-persona-executor/SKILL.md:102`, na matriz e nos 7 kits, PT e EN | Mandam projeto legado usar `sdd/`, o que contraria a CR-002 R2 (sem fallback). A correção exige lote de governança multilíngue com SHA-256. O instalador não reescreve skills e só avisa. |
| Instaladores: `sed -i` antigos | `scripts/install-*.sh` (prefixo de agente, `{{AGENT_NAME}}`, vínculo de prompts) | No Git Bash convertem CRLF em LF nos arquivos do kit que tocam. Já existia antes deste lote. |
