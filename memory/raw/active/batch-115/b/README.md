# BATCH-115 · Frente B · Evidências (kits privados e instalação isolada)

Implementador da frente B (Opus 5.5, esforço médio solicitado), 14/12/2026, `main`, categoria B, supervisionado. Sem commit, push, deploy, worktree ou git add. Core e Site não foram tocados.

## B1 · Kits privados

**Fontes:** as regras e os documentos dos kits `private-project-*` (`CLAUDE.md`, `.claude/rules`, `.github/copilot-instructions.md`, `.github/instructions`, agents, prompts, docs, hooks) são autoria manual dentro de `templates/<idioma>/templates/`. Nenhum gerador as produz. O `scripts/skills/sync-skills.cjs` só atualiza nos kits privados as skills canônicas que eles já trazem (`fullCatalog` só para `spec-driven-project-*`). As skills locais do kit (`private-project-*`, `continue/review-private-work`, `project-sdd-context`, `local-*`, `gestor-module-integration`) ficam fora da propagação. `translated.json` registra apenas as 50 skills canônicas em `en`, nenhuma regra de kit.

**Divergências comprovadas** (verificador antes da edição: 4 arquivos, saída 1):

| Arquivo | Achado | Correção |
| --- | --- | --- |
| `pt-br/.../private-project-claude-kit/CLAUDE.md` | `sdd/` normativo sem marca de legado (linhas 40, 42 e 77); deploy local só com `manager:update-all` | `memory/`, com o legado `sdd/` marcado; caminho efetivo do instalador declarado; deploy local por `project:deploy <id>` |
| `pt-br/.../private-project-copilot-kit/.github/copilot-instructions.md` | idem (linhas 21, 23 e 58) e sem `memory/` | idem |
| `en/.../private-project-claude-kit/CLAUDE.md` | idem; **sem a seção REQ-077/DEC-136** que o PT tem; “Branch or worktree isolation” contraria REQ-077 | idem; seção REQ-077/DEC-136 traduzida do PT; worktree só sob concorrência comprovada |
| `en/.../private-project-copilot-kit/.github/copilot-instructions.md` | idem ao EN Claude | idem |
| 4 × `README.md` dos kits privados | não diziam qual memória o instalador cria | seção “Memória do projeto (caminho efetivo)”, com o comportamento medido abaixo |

Depois: [verificador-kits-depois.txt](verificador-kits-depois.txt) com 4 PASS e saída 0. As regras instaladas (PT e EN, sh e ps1) também passam: [verificador-regras-instaladas.txt](verificador-regras-instaladas.txt). Os md5 estão em [antes/md5-antes.txt](antes/md5-antes.txt) e [md5-depois.txt](md5-depois.txt).

**Fixtures:** `scripts/tests/fixtures/agent-rules/private-kits/` (7 cenários, README com o esperado). Saída do verificador atual em [verificador-fixtures.txt](verificador-fixtures.txt).

> Nota de 24/12/2026 (REQ-143): `memory/raw/active/batch-115/b/verificador-fixtures.txt` saiu do versionamento público por confirmação de Otávio (DEC-008). O link acima não abre no GitHub: o arquivo permanece só na cópia local. SHA-256 do conteúdo guardado no Git (fim de linha LF): `d8f4d7a9d4f2f4b0aff4dca756f238eac6c829265db62f1cb95937f2e26fbc3f`. O que provava: saída do verificador para as fixtures `private-kits`, caso a caso.

## B2 · Instalação isolada

Os alvos ficam em diretórios descartáveis no scratchpad da sessão. Todos os instaladores rodaram de verdade, e nenhum foi simulado. A leitura prévia de `install-*.sh` e `install-*.ps1` não achou rede, `git`, `npm`, `node`, PATH, registro nem escrita fora do alvo. Os templates são lidos da árvore de trabalho da matriz, com os diffs locais de outros lotes. Cenários por instalador × shell (sh via Git Bash; ps1 via `powershell.exe -NoProfile -ExecutionPolicy Bypass`):

- **nova:** diretório vazio.
- **mdd:** `memory/README.md`, `SPEC.md`, `index.md`, `human-requests/CURRENT.md` e `04-…` com sentinelas.
- **sdd:** `sdd/README.md`, `CURRENT.md` e `04-…` legados com sentinelas.
- **atualizacao:** reexecução sem `--force` sobre a instalação nova, com memória alterada.
- **force:** reexecução com `--force` e regra local customizada.

| Instalador | Cria (nova) | Lê o gabarito de | Metadados do gabarito | Com `memory/` prévio | Com `sdd/` prévio | Risco de duas memórias |
| --- | --- | --- | --- | --- | --- | --- |
| private-project-claude-kit (sh/ps1) | `CLAUDE.md .claude docs sdd/` | `templates/<l>/sdd-boilerplate/sdd` | 1/45 `.md` com frontmatter (`human-reviews/README.md`); `req-000.md` sem | **cria `sdd/` completo ao lado de `memory/`** | preserva `sdd/` inteiro | **SIM** |
| private-project-copilot-kit (sh/ps1) | `.github docs scripts sdd/` | idem | idem | **cria `sdd/` completo** | preserva | **SIM** |
| spec-driven-claude-kit (sh/ps1) | `.claude .worktreeinclude CLAUDE.md sdd/` | idem | idem | não cria `sdd/` (guarda MDD por README/SPEC/index) | preserva e completa só arquivos ausentes (ex.: `03-…`) | não |
| spec-driven-copilot-kit (sh/ps1) | `.github sdd/` | idem | idem | **cria `sdd/scripts/hooks/` (2 hooks)**; sem `.md` de memória | preserva | parcial: pasta `sdd/` só de hooks, referenciada por `.github/hooks/*.json` |
| spec-driven-codex-kit (sh/ps1) | `.codex AGENTS.md CODEX.md sdd/` | idem | idem | **cria `sdd/` completo** | preserva | **SIM** |
| spec-driven-cursor-kit (sh/ps1) | `.cursor .cursorrules sdd/` | idem | idem | **cria `sdd/` completo** | preserva | **SIM** |
| spec-driven-gemini-kit (sh/ps1) | `.aiexclude .gemini .geminiignore GEMINI.md sdd/` | idem | idem | **cria `sdd/` completo** | preserva | **SIM** |

- Os 28 cenários deram saída 0 nos 7 instaladores (sh e ps1), e as sentinelas de memória ficaram intactas em todos: [instalacao-resultados.tsv](instalacao-resultados.tsv). sh e ps1 tiveram resultado idêntico.
- **Sem `--force`**, a atualização ignora todos os arquivos existentes (84 a 87 `Skipping`), inclusive as regras do kit. Assim, um projeto já instalado não recebe correções de regra. O resumo está em [instalacao-logs-resumo.txt](instalacao-logs-resumo.txt).
- **Com `--force`**, nos 14 casos a regra local customizada foi sobrescrita e a memória em `sdd/` ficou intacta: [instalacao-force-e-en.tsv](instalacao-force-e-en.tsv).
- A instalação EN dos dois kits privados terminou com saída 0, e as regras EN instaladas passam no verificador.
- Nenhum instalador cria `memory/` nem lê `templates/<l>/mdd-boilerplate/memory` (2/51 com frontmatter: `human-reviews/README.md` e `implementation/batch-template.md`).
- Os kits privados também não instalam `.mcp.json` e `.worktreeinclude` (Claude) nem `.vscode/mcp.json` (Copilot), embora os três estejam no template.

## Rodada 2 · M-5 (spec-driven-claude CLAUDE.md, PT e EN)

- **Antes**: 12 achados por arquivo (`sdd/` normativo e sem `memory/`), saída 1. Ver [rodada2-verificador-antes.txt](rodada2-verificador-antes.txt) e [rodada2-md5-antes.txt](rodada2-md5-antes.txt).
- **Correção**: `sdd/` virou `memory/` só nas 11 linhas apontadas, e entrou uma linha de projeto legado (`sdd/` marcado; DEC-136; sem duas memórias). O deploy local passou a `project:deploy <id>`. No EN, entraram a seção REQ-077/DEC-136 e a regra de worktree só sob concorrência. A seção de persona de outro lote foi preservada, e o CRLF original foi mantido.
- **Depois**: na raiz de cada kit, saída 0 (2 examinados, 0 divergentes). Ver [rodada2-verificador-depois-pt.txt](rodada2-verificador-depois-pt.txt), [rodada2-verificador-depois-en.txt](rodada2-verificador-depois-en.txt) e [rodada2-md5-depois.txt](rodada2-md5-depois.txt). O modo padrão do verificador também sai com 0.

Os scripts de reprodução estão em [scripts/](scripts/). Uso: `bash scripts/run-installers.sh <raiz-workspace> <scratch> sh|ps1`, depois `bash scripts/run-force.sh <raiz-workspace> <scratch>`.
