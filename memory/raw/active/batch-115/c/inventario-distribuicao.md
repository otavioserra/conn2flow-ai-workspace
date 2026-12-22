# C1 · Inventário de distribuição (simulação somente leitura) · REQ-113 / BATCH-115 · Frente C

Data: 14/12/2026. Matriz: `conn2flow-ai-workspace`, `main`, HEAD `0360015`. Nenhum satélite foi escrito. Nenhum sync, instalador, rollout, git add/commit/stash/checkout foi executado. Evidência de apoio nesta pasta: `sync-audit-<satélite>.json` (saída de `sync-skills.cjs` sem `--apply`).

## 1. Método e prova de que é somente leitura

- `scripts/skills/sync-skills.cjs` sem `--apply` é auditoria: o código só chama `writeFileSync` com `--report` (relatório), `--apply` (cópias e manifestos) e `--update-translation-hash` (linha 330+ e `skill-customizations.cjs:43`, que só roda em `saveManifests` sob `--apply`). Usado só com `--repos <um satélite>` e `--report` apontando para esta pasta.
- `scripts/skills/rollout-satellites.cjs` **não foi executado**: tem `--dry-run`, mas o fluxo usa checkouts isolados de `origin/main` (worktree, `git add` no checkout, linhas 95-213). Dry-run comprovado em leitura de código não é garantia de ausência de worktree; fica para decisão do Master.
- Comparação própria: script Node (`scratchpad/inv.cjs`) compara sha256 do conteúdo normalizado para LF (mesma normalização do `sync-skills`), por `origem → satélite/kit/arquivo`, com `git ls-files`, `git status --porcelain` e `git check-ignore --stdin` em cada satélite. Origem anterior = `git show HEAD:<arquivo>` na matriz; histórico = `git log --follow` + hashes das versões antigas.
- Origem canônica = `.gemini/skills/<skill>/` (o `sync-skills` copia dela para `.claude`, `.cursor`, `.codex`, `.github`). Conferido: `.claude`, `.codex` e `.github` da matriz são idênticos a `.gemini` para as 7 skills (sha256 raw iguais).

## 2. Origem alterada pelos BATCH-114/115 (hash = sha256 de 12 hex, LF)

| Arquivo de origem | Hash novo | Hash anterior (HEAD) | Situação |
| --- | --- | --- | --- |
| `.gemini/skills/c2f-payment-gateways/SKILL.md` | 242642d68400 | 5ef1c51d6748 | alterado |
| `.gemini/skills/c2f-persona-architect/SKILL.md` | 988ed471fd08 | ca1bfc5f1fa3 | alterado |
| `.gemini/skills/c2f-persona-executor/SKILL.md` | cabf13513116 | 3cac6039362e | alterado |
| `.gemini/skills/c2f-persona-reviewer/SKILL.md` | 4d938803c689 | 63e516b80521 | alterado |
| `.gemini/skills/review-current-batch/SKILL.md` | 4cd3cc20cd58 | bcf4fb5f93e8 | alterado |
| `.gemini/skills/start-mdd-slice/SKILL.md` | ce7d86a05920 | 5089d9fb4efc | alterado |
| `.gemini/skills/c2f-persona-execution-architect/SKILL.md` | a9619bc4ed21 | (novo, não rastreado) | nova skill |
| `.gemini/rules/01-sdd-governance.md` | 8ca567f01954 | 3d0c47e7e4c8 | alterado |
| Subskills de payment-gateways (5) e executor (3) | iguais ao HEAD | iguais | não mudaram, mas **faltam em vários destinos** |
| `.claude/agents/mdd-{coordinator,implementer,reviewer}.md` | 74bc4a84b05c, f2318715d632, 720b4bc78539 | (novos; `sdd-*` removidos da matriz) | agentes renomeados |
| `templates/{pt-br,en}/mdd-boilerplate/memory/human-requests/req-000.md` | e27fbdefd6fe (pt-br), 015a8f1444ae (en) | alterado | gabarito |
| `templates/{pt-br,en}/mdd-boilerplate/memory/implementation/batch-template.md` | não rastreado | novo | gabarito |
| `templates/rev-example.template.md` | 604a90c47ca8 | alterado | gabarito |

Mecanismos de distribuição (conferidos no código):
- Skills e subskills: `sync-skills.cjs --apply <skills> --repos <satélites>` (ou `rollout-satellites.cjs`). Nunca apaga, não toca skill local, respeita `memory/sync-customizations.json`. Arquivos `.claude/skills` do Core são cópias locais ignoradas.
- Regras `01-03`: só com `--target PATH` (cliente) e para `.gemini/rules`; `.claude/rules/01-03` do Core são cópias locais manuais/ignoradas.
- Agentes `mdd-*`, `req-000.md`, `batch-template.md`, `rev-example.template.md`: **nenhum satélite tem estes arquivos** e `sync-skills` não os distribui; chegam por instalador (`install-*-kit`) ou cópia dirigida. Os satélites ainda têm `sdd-*` (ver §6). A remoção `sdd-*` da matriz não pode virar apagar nos satélites (DEC-136).

## 3. Estado dos satélites

| Satélite | Branch | Entradas sujas | HEAD | Observação |
| --- | --- | --- | --- | --- |
| conn2flow (Core) | `main` | 53 | a809ab3b | nenhuma entrada em `.gemini/.claude/.cursor/.codex/.github`; tem `memory/sync-customizations.json` (só `c2f-multilingual-skills-governance`, 5 kits) |
| conn2flow-site | `feat/req-217-222-conversao-checkout` | 133 | f253d8d2 | **não está em main**; nenhuma entrada suja nos diretórios de kit |
| conn2flow-nexus | `main` | 0 | 6f10bbd | só `.claude` e `.github`; legado `sdd-workflow` em `.github/skills` |
| conn2flow-app | `main` | 0 | 1c69221 | só `.claude` |
| lumix | `main` | 11 | 19cf6cc | nenhuma suja em kits; legado `c2f-architect-master`, `c2f-executor-agent`, `c2f-reviewer-agent` em `.claude/skills` ao lado dos novos |
| transformamp | `main` | 0 | f9d26a3 | tem agentes `transformamp-*` e regras locais `php-gestor.md`, `project-sdd.md` |
| conn2flow-mkt | `main` | 5 | 0071ca1 | só `.gemini`; 1 não rastreada `.gemini/c2f-infra-state.json` (coincide com arquivo novo da matriz) |
| conn2flow-home | `main` | 26 | 779e9ba | legado `c2f-architect-master/-executor-agent/-reviewer-agent` nos 5 kits; sem regras de agentes em `.gemini/rules` |

Todos os 8 existem. Resultado de “alteração local no destino”: **0 dos arquivos comparados está modificado no working tree em nenhum satélite** (nenhum `git status` marcado nos destinos).

## 4. Matriz origem → destino (SKILL.md), por kit

Legenda por célula, na ordem `gemini / claude / cursor / codex / github`:
- `N` destino igual à origem nova (nada a fazer); `A` igual à origem **anterior** (atualização limpa, sem conflito); `X` difere de ambas (divergência/customização/versão antiga, **não** é atualização limpa); `-` ausente (kit ou skill inexistente).
- Sufixo `i` = ignorado pelo git (cópia local, não versionada); sem sufixo = rastreado. Nenhum destino está sujo.

| Skill (origem nova) | Core | Site | Nexus (claude/github) | App (claude) | Lumix | Transformamp | Mkt (gemini) | Home |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| c2f-payment-gateways | A / Ai / A / A / A | A×5 | X / X | X | X / Xi / X / X / X | X×5 | X | X×5 |
| c2f-persona-architect | A×5 (claude rastreado) | A×5 | X / X | X | X×5 (claude rastreado) | X×5 | - | ausente (só legado) |
| c2f-persona-executor | A×5 (claude rastreado) | A×5 | X / X | X | X×5 (claude rastreado) | X×5 | - | ausente (só legado) |
| c2f-persona-reviewer | A / Ai / A / A / A | A×5 | A / A | A | A / - / A / A / A | A×5 | - | ausente (só legado) |
| review-current-batch | A / Ai / A / A / A | A×5 | A / A | A | A / Ai / A / A / A | A×5 | A | A×5 |
| start-mdd-slice | A / **Xi** / A / A / A | A×5 | A / A | A | A / **Xi** / A / A / A | A×5 | - | X×5 |
| c2f-persona-execution-architect (nova) | - ×5 | - ×5 | - | - | - ×5 | - ×5 | - | - ×5 |
| `.gemini/rules/01-sdd-governance.md` | X (rastreado) e `.claude/rules/01` Xi | X (rastreado); sem `.claude/rules/01` | sem arquivo | sem arquivo | X (rastreado) | X (rastreado, hash próprio) | sem arquivo | sem arquivo |

Subskills (arquivos que **não mudaram**, mas que a atualização das skills-mãe também escreve):
- Core e Site: payment-gateways (5) e executor (3) presentes e iguais (`N`); no Core os de `.claude` são ignorados (`Ni`).
- Nexus e App: payment-gateways tem 3 de 5 (faltam `order-token-hmac`, `sdk-loading`); executor sem as 3.
- Lumix e Transformamp: payment-gateways 3 de 5; executor sem as 3. Lumix `.claude` não tem nenhuma.
- Mkt e Home: nenhuma subskill.

### 4.1 Rastreamento Git (versionado x ignorado)

| Satélite | `.claude/skills` | Demais kits (`.gemini/.codex/.cursor/.github`) | `.claude/rules` e `.claude/agents` |
| --- | --- | --- | --- |
| Core | **ignorado** por `.gitignore:25 .claude/skills/*`; só `c2f-persona-architect` e `c2f-persona-executor` (e outras com `git add -f`) são rastreadas. payment, reviewer, review-current-batch, start-mdd-slice e subskills = cópia local ignorada | rastreados | `.claude/rules` e `.claude/agents` ignorados (`.gitignore:23 .claude/*`); `rules/01-sdd-governance.md` é cópia local |
| Site | rastreado | rastreados | agentes `sdd-*` rastreados; `.claude/rules` só tem `sdd.md` |
| Nexus, App | rastreado | rastreado (`.github` no Nexus) | agentes `sdd-*` rastreados, hashes próprios (05de13f1ee89, 2eb39ce358fb, bfe2561d5510) |
| Lumix | ignorado em parte (payment, review, start = `i`; architect/executor rastreados) | rastreados | `.claude/agents` e `rules` ignorados |
| Transformamp, Mkt, Home | rastreado | rastreados | Transformamp: agentes e regras rastreados; Mkt e Home sem `.claude/agents` |

### 4.2 Conflitos (destino difere da origem anterior E foi editado localmente)

- **Conflito estrito (X + working tree sujo): 0 casos.** Nenhum destino comparado está sujo.
- **Divergência versionada (X, limpa, rastreada):** não é conflito de edição, mas atualização cega sobrescreveria. Classificação pelo histórico da matriz (`git log --follow`):
  - 57 células `X`: 53 coincidem com uma **versão histórica mais antiga da própria matriz** (satélite atrasado, atualização segura após revisão): Nexus 6, App 3, Lumix 16, Transformamp 15, Home 10, Mkt 1, Core 2 (`.claude/skills/start-mdd-slice` ignorado e `.claude/rules/01` ignorado).
  - 4 células sem correspondência histórica = **customização do satélite**: `.gemini/rules/01-sdd-governance.md` do Core, Site e Lumix (idêntico entre os três: `77273a2828fd`), e do Transformamp (`127bc74b3688`). É a regra local que ainda tem `css:rebuild` obrigatório e as pendências externas do BATCH-114 (regra 5). Sobrescrever sem decisão perde essa divergência.
- Core `memory/sync-customizations.json` só reconhece `c2f-multilingual-skills-governance` (fora do escopo da distribuição).

## 5. Resultado da auditoria `sync-skills.cjs` (sem `--apply`)

| Satélite | Exit | iguais | divergentes totais | Relatório |
| --- | --- | --- | --- | --- |
| conn2flow | 1 (FAIL) | 507 | 75 | `sync-audit-conn2flow.json` |
| conn2flow-site | 1 | 487 | 105 | `sync-audit-conn2flow-site.json` |
| transformamp | 1 | 512 | 120 | `sync-audit-transformamp.json` |
| conn2flow-home | 1 | 377 | 305 | `sync-audit-conn2flow-home.json` |
| conn2flow-app | 1 | 368 | 24 | `sync-audit-conn2flow-app.json` |
| conn2flow-mkt | 1 | 340 | 60 | `sync-audit-conn2flow-mkt.json` |
| lumix | aborta | n/a | n/a | sem relatório: erro `Skills antiga e nova coexistem` em `lumix/.claude/skills/c2f-architect-master` |
| conn2flow-nexus | aborta | n/a | n/a | sem relatório: mesma trava com `sdd-workflow` em `.github/skills` |

FAIL é esperado: os totais incluem o catálogo inteiro e os templates da matriz; o recorte deste lote está nas linhas das 7 skills dos relatórios (conferido: bate com a matriz da §4; ex.: Core 5 kits × 7 skills = 35 itens, Site 35). A trava de coexistência só dispara sem seleção de skills; com `--apply` seletivo o `sync-skills` migra apenas os alias das skills selecionadas (`renamedSkills`), e **lança erro** se a skill nova e a antiga já coexistem, como no Lumix (`.claude`: `c2f-architect-master`, `c2f-executor-agent`, `c2f-reviewer-agent` ao lado de `c2f-persona-architect/-executor`) e no Home quando a skill-mãe for selecionada.

## 6. Agentes, gabaritos e regras

| Item de origem | Destinos hoje | Observação |
| --- | --- | --- |
| `.claude/agents/mdd-*.md` | nenhum satélite tem | todos têm `sdd-*` (Core, Lumix: ignorados; Site, Nexus, App, Transformamp: rastreados). Core/Site/Lumix/Transformamp têm `sdd-*` idênticos aos da matriz anterior (b304cee949ec, 227461e0c2eb, afea6a997731); Nexus/App têm outra versão. A matriz **removeu** `sdd-*`: nenhum sync pode apagar nos satélites (DEC-136). Distribuição só por instalador ou cópia dirigida, e `sdd-*` fica |
| `req-000.md`, `batch-template.md`, `rev-example.template.md` | nenhum satélite tem `memory/human-requests/req-000.md` nem `memory/implementation/batch-template.md` | não há destino para comparar; entram só em instalações novas (boilerplate). Não distribuir aos satélites existentes |
| `.gemini/rules/01` | ver §4 | Core, Site, Lumix e Transformamp com versão local própria |

## 7. Validação posterior sugerida (por satélite)

Pré-condições comuns: branch conferida, `git status` sem trabalho alheio nos kits, autorização humana de cada satélite, edição por lista explícita de caminhos, sem `git add -A`.

| Satélite | Plano seletivo | Pré-condição e proteção | Validação posterior |
| --- | --- | --- | --- |
| Core | `sync-skills --apply <7 skills> --repos conn2flow`; kits rastreados mudam no git; `.claude/skills` ignorado muda só localmente. Regra 01: decisão humana (customizada) | 53 entradas de outros lotes; não incluir nada além de `.gemini/.codex/.cursor/.github/skills/<7>` | auditoria sem `--apply` (7×5 `N`); `git status` só dos 5 kits; Core não faz deploy (categoria B); conferir `.claude/skills` cópia local |
| Site | idem; **adiar** até a branch ser integrada ou usar checkout isolado de `origin/main` (rollout) | está em `feat/req-217-222-…` com 133 entradas | auditoria; nenhum arquivo fora de kits; sem deploy |
| Lumix | resolver antes a coexistência legado/novo (decisão do Master: migrar por `renamedSkills`), depois sync seletivo. Subskills ausentes serão criadas | 11 entradas; `.claude/skills` parcialmente ignorado | auditoria; legado preservado até confirmação |
| Transformamp | sync seletivo; regra 01 própria | 0 sujas, limpo; mantém agentes e regras locais | auditoria; `project-sdd.md` local intacto |
| Nexus, App | sync seletivo só dos kits existentes (`--existing-kits` do rollout); `X` de payment/architect/executor são versões atrasadas | 0 sujas; Nexus `.github/skills/sdd-workflow` legado trava a auditoria geral | auditoria por repo |
| Mkt, Home | decisão separada: Mkt só tem 2 skills; Home usa nomes legados em 5 kits e `start-mdd-slice` divergente | Home 26 sujas; Mkt 5 | só após migração dos alias; auditoria |

Em todos: repetir `node scripts/skills/sync-skills.cjs --repos <sat>` sem `--apply` e conferir as 7 skills em `N`, `git diff --stat` restrito aos caminhos alvo, e idempotência (segunda execução escreve 0).

## 8. Limitações

- Comparação por hash LF; diferença só de CRLF não aparece. O `sync-skills` compara da mesma forma.
- “Versão histórica da matriz” foi inferida por `git log --follow` no repositório local; satélite pode vir de ramo fora desse histórico (conferir antes de sobrescrever).
- `rollout-satellites.cjs` e instaladores não foram exercitados. Instalação em `--target` dos kits de cliente (regras `01-03`) não foi simulada.
- `.cursor/.codex/.github` rules não foram comparadas (matriz só distribui `.gemini/rules`; satélites só têm `.gemini/rules`).
- Dados do inventário em `scratchpad` (temporário); os relatórios JSON do `sync-skills` estão nesta pasta.
