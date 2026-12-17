# Engineering Memory - Execution

> **Propósito**: contexto operacional recente do workspace. Regras estáveis vivem em skills sob demanda.
>
> **Último lote concluído:** [BATCH-062 — Criação da skill c2f-payment-gateways](implementation/archive/batch-062.md)
>
> **Lote atual:** [BATCH-063](implementation/archive/batch-063.md) `in-progress`; aguarda validação interativa E2E e publicação autorizada da branch.

>
> **Política**: manter somente fatos recentes e acionáveis; é proibido podar abaixo de 50 KB / 200 linhas. Emitir alerta preventivo nesse patamar, podar obrigatoriamente apenas ao atingir 75 KB / 300 linhas e mirar ~25 KB, preservando 20 a 25 tarefas e aprendizados recentes. Detalhes históricos permanecem recuperáveis nos lotes, validações e Git.

## Atividades recentes

- **2026-11-27 — Checklist vivo no Claude Code (aprovado no chat, sem REQ):** output style `conn2flow-checklist` na raiz e nos 4 kits Claude (pt-br/en), `outputStyle` + hook `UserPromptSubmit` (`echo` de 1 linha) nos 6 `settings.json`, `.claude/output-styles` no `sync-back-template.sh/.ps1` (o instalador já copia a árvore `.claude` inteira), checklist no topo do `CLAUDE.md` e `.claude/rules/sdd.md` alinhado a `memory/**` com nomes MDD. `lumix` fora (REQ-148 ativa). **Propagado no mesmo dia** (fora de skill não há propagador oficial: `sync-skills.cjs`/`rollout-satellites.cjs` só tratam skills, `sync-all-repos.ps1` migra estrutura; cópia cirúrgica como na REQ-058, por script determinístico com merge de JSON): `transformamp` ac928ef, `website-conn2flow` 19e0a66, `conn2flow-app` 03aa0fe, `conn2flow-nexus` 471dcfa; `conn2flow-site` 1aa2cacd e `conn2flow-home` 06d4f2b na `main` por índice separado (árvores em `feat/req-164` e `infra/...`), sem push. `conn2flow-mkt` sem `.claude/` ficou fora. Atenção: `transformamp`, `conn2flow-app` e `conn2flow-nexus` ainda usam `MEMORIA-ENGENHARIA-*.md` (nome vigente lá, não legado); `rules/sdd.md` de app e nexus já era curto e ficou intocado. Pendente: `lumix` após a REQ-148.

- **2026-11-04 — ARCH-016 (backlog `ICEBOX`, sem código):** a fila do MCP Hub não tem consumidor. `dispatch_task` grava `tasks/<REQ>.json` (8 registros de REQ-041 a REQ-051 estão parados em `dispatched` desde então), o `executionToken` nunca é verificado e o `HubTaskWatcher` da extensão só mostra 4 s de barra de status. A ideia registrada propõe dois consumidores sobre a mesma fila: canal MCP (Claude Code Channels) para o chat visível/didático e runner `claude -p` headless com transcript em `sessions/`; o spike de Channels no painel do VS Code é o gate. Foi redigida como REQ-078 e rebaixada para backlog no mesmo dia por decisão humana; REQ-078 e BATCH-080 continuam livres.

- **2026-10-01 — REQ-064 / BATCH-066:** sete skills ganharam as lições de um dia com dois agentes em três repositórios (pipeline de 8 etapas, saída 0 não prova conteúdo, um deploy por vez, árvore compartilhada, validação que prova, texto público). Propagador genérico em `scripts/skills/sync-skills.cjs`: sem argumentos audita, `--apply <skills>` propaga. **Três skills dos templates em inglês são traduções** (`translated.json`): não sobrescrever; o bloco novo entra à mão em inglês. `glob` do Python não casa pasta iniciada por ponto (`.claude`): listar os kits pelo nome.

- **2026-09-30 — REQ-061 / BATCH-063:** integração de choques das entregas na extensão VS Code; `npm test` 122/122 e testes focados 20/20. O fluxo E2E e a publicação da branch permanecem pendentes no modo supervisionado; detalhe/resolução não foram executados porque baixam artefatos e alteram o tenant. O arquivador oficial aplicou a janela 10/10, reparou 14 links anteriormente órfãos e o gate final confirmou zero links quebrados.

- **2026-09-25 — REQ-058 / BATCH-060 (FEAT-014):** skill `c2f-documentation` criada e copiada de forma cirúrgica (só a pasta) para 19 pontos da Matriz e os 5 kits dos 4 satélites; `ai:sync` do Core passou a 37 skills. `sync-all-repos.ps1` foi evitado de propósito: os instaladores também migram estrutura SDD dos satélites. `lumix` recebeu os arquivos sem commit. Na Matriz, `.cursor/skills` da raiz é gitignored.

- **2026-09-02 — REQ-048 a REQ-050 / BATCH-050 a BATCH-052:** entregues em sequencia no mesmo turno. (1) Novo comando `c2f ai:archive-sdd` no Core aplica a Regra dos 10 Ativos e reescreve links; faxina nos 5 repositorios arquivou 295 arquivos, reescreveu 321 links e derrubou os orfaos de 218 para 7. (2) Extensao passou a persistir escopo, projeto alvo, topologia e autonomia em `settings.json`, com o prompt do executor refletindo a topologia ativa. (3) Core ganhou `SshRemoteTransport`, `assets:publish --project` com rsync para a VM e `css:rebuild` remoto. Validacao: extensao 98/98, PHPUnit 1113/1113, Vitest 408/408, `ai:sync` 36/36. Nenhum commit, push, deploy, release ou comando remoto.

- **2026-09-02 — REQ-047 / BATCH-049:** gardening modernizado para bloqueio abaixo de 50 KB / 200 linhas, alerta nesse patamar, poda obrigatoria em 75 KB / 300 linhas e alvo de ~25 KB com 20 a 25 itens recentes. Propagacao oficial dos kits locais concluida; paridade SHA-256 confirmada entre cinco repositorios. Extensao: 84/84 testes; Core `ai:sync`: 36/36 skills. Nenhuma memoria foi podada, commit, push ou deploy executado.
- **2026-08-31 — BATCH-044:** implementado HubTaskWatcher na extensão, timeline de sessão compartilhada em `sdd/sessions/`, feedback visual de loading e botão 'Salvar e Executar Release'. Homologado com 53/53 testes.
- **2026-08-31 — REQ-043 / BATCH-045:** reorganização ergonômica da árvore no VS Code com emojis visuais coloridos, centralização de Controles Principais e ações de IA em SDD. Homologado com 54/54 testes em `review-045.md`.
- **2026-09-01 — REQ-044 / BATCH-046:** identificação obrigatória de repositório alvo nos prompts da extensão. Novo módulo puro `agentPromptPolicy.ts`, `AgentBridgeManager` com `{repo, root, sddRoot, currentPath, reqPath}` e link `[{request}]({currentPath})`. 66/66 testes verdes; `ready-for-review`.
- **2026-09-01 — REQ-045 / BATCH-047:** preflight de release do instalador corrigido com fontes de versão ordenadas (`PRODUCT_VERSION_SOURCES` / `resolveProductVersion` em `releasePolicy.ts`); scripts de versão do Core migrados para `InstallerGuard::VERSION`; Regra Anti-Deadlock de Sonda HTTP e contrato `CommandInterface` formalizados nas skills. 76/76 testes verdes; `ready-for-review`.
- **2026-09-01 — REQ-046 / BATCH-048:** tooltips ricos foram centralizados em `treeTooltipPolicy.ts` e `localizationCatalog.ts`; providers que importam `vscode` permanecem cobertos por teste de fonte, enquanto a lista pura de chaves é testada sobre `out/`. `Conn2FlowTreeItem` usa `MarkdownString` não confiável. `docs.marketplace` e `agents.selectMode` saíram de `docsConfig`; Manual Dev Tools v2 atualizado em PT-BR e EN. O gerador NLS preserva tooltips e templates `agents.*`. 79/79 testes verdes e VSIX com 69 arquivos; `ready-for-review`.

## Decisões operacionais vigentes

- O Intake Gate continua obrigatório: itens de `sdd/backlog/` não são executáveis até promoção humana para uma requisição e associação a um batch.
- **Diretriz de Comunicação Multi-Repositório**: Ao gerar instruções prontas para o Humano-no-Loop colar no prompt dos executores ou revisores, SEMPRE incluir explicitamente o identificador do projeto e o caminho absoluto da raiz do repositório alvo (ex: `conn2flow-ai-workspace` em `c:\Users\otavi\OneDrive\Documentos\GIT\conn2flow-ai-workspace`) para evitar ambiguidades com múltiplos repositórios abertos simultaneamente.

## Particularidades do ambiente

- **O vocabulario dos artefatos SDD e o dos tipos internos divergem, e isso quebra parser em silencio.** `CURRENT.md` e os `req-XXX.md` escrevem `` `dupla` ``; o tipo TypeScript da extensao e `'duplo' | 'triade'`. Ate a REQ-049 o `ModesManager` so aceitava a forma interna, entao TODA leitura de topologia caia no padrao `triade` e a selecao do painel era ignorada mesmo dentro da mesma sessao. Ao normalizar valor vindo de documento humano, aceite aliases e escreva de volta no vocabulario do documento.
- **`CURRENT.md` nao e um ponteiro em todos os repositorios.** No Core ele carrega uma lista de 79 intakes ativos/planejados. Qualquer heuristica que trate "referenciado no CURRENT.md" como "protegido" torna a pasta inteira inarquivavel; a leitura util e so das linhas de ponteiro (`Ponteiro Ativo`, `Lote Relacionado`, `Lote Anterior`).
- **Arquivar SDD a mao deixa rastro de link quebrado.** Havia 218 links relativos orfaos somados nos 5 repositorios, quase todos de arquivos movidos para `archive/` sem ajustar o caminho. Use `c2f ai:archive-sdd --repair-links`; ele reancora por irmao em `archive/`, por pasta ancestral e removendo `../` sobrando, e reporta o que nao conseguiu resolver em vez de adivinhar.
- **A etapa 8/8 do `project:update-all` rodava sem o id do projeto.** Ela lia o `PUBLIC_PATH` do `.env` do CORE e publicaria o `dist/` de um projeto no DocumentRoot de outro site. Corrigido na REQ-050; ao adicionar etapa ao pipeline, confira se o alvo e declarado explicitamente — repassar o `$input` do comando pai faz a opcao cair no default.
- **Existe biblioteca de transporte SSH endurecida em `ai-workspace/en/scripts/lib/project-transport.sh`.** A contraparte PHP e `cli/src/Support/SshRemoteTransport.php`. Ambas recusam caminho remoto relativo ou `/`, citam o comando remoto argumento a argumento e usam BatchMode. Nao escreva `ssh`/`rsync` a mao em comando novo.

- **A versão canônica do `gestor-instalador` vive em `gestor-instalador/src/InstallerGuard.php` (`const VERSION`).** O `index.php` apenas referencia `InstallerGuard::VERSION` e carrega a versão num comentário; qualquer leitor ou bump que procure literal no `index.php` falha silenciosamente. O literal só existe em instaladores v1, mantido como fallback.
- **`php cli/c2f.php ai:sync` valida contratos, não copia arquivos.** A propagação de skills entre os kits (`.claude`, `.cursor`, `.gemini`, `.github`, `.codex`, templates) é cópia de arquivo; o `ai:sync` só audita depois. No Core, `.claude/skills/*` é gitignored e não aparece no diff mesmo quando atualizado.
- **Testes da extensão não conseguem exigir (`require`) providers que importam `vscode`.** O padrão consolidado é extrair a lógica para um módulo puro em `vscode-extension/src/*Policy.ts` (testado sobre `out/`) e cobrir o provider por asserção de regex no fonte `.ts`, como em `hubTaskWatcher.test.cjs`.
- **`package.nls.json` / `package.nls.pt-br.json` são catálogos de manifesto**, não de runtime: só chaves referenciadas como `%chave%` no `package.json` têm efeito no VS Code. Strings de runtime vivem em `src/localizationCatalog.ts`. A partir da REQ-044, os dois templates de prompt de agente estão espelhados nos três arquivos, com teste de sincronismo byte a byte.

## Pendência imediata

- BATCH-050 a BATCH-052 `ready-for-review`. Faltam do lado humano: homologação visual da persistência em `settings.json` (janela aberta, recarregar, conferir), preenchimento de `ssh_public_path` nos projetos `deploy_mode: "ssh"` e decisão sobre os 7 links órfãos que apontam para arquivos que nunca existiram.
- A Regra dos 10 Ativos já está aplicada nas raízes de `human-requests/` e `implementation/` dos 5 repositórios. `VALIDATION-CHECKLIST.md` e `BATCH-INDEX.md` seguem com histórico consolidado por tabela.






## 17/12/2026 · REQ-116 / BATCH-118 · Arquiteto de Execução

Doutrina FEAT-030 aplicada na skill `c2f-persona-execution-architect` (PT, EN e 8 satélites). Recibo no [BATCH-118](implementation/infra-agentes/batch-118.md).

- **Preflight:** pastas longas do `transformamp` passam de 260 caracteres e dão código 2. Apontar a raiz com o prefixo `\\?\`, sem omiti-la.
- **Eval:** o que só ancora títulos não detecta inversão da regra. Testar com mutações semânticas, não só remoção de seção.
- **Índice:** `generate-skills-index.cjs` grava por padrão e não tem `--help`. Para conferir, usar `--check`.
- **Auditoria do sync:** passar o nome da skill (`node scripts/skills/sync-skills.cjs <skill>`) só enquanto houver nomes antigos e novos coexistindo nos satélites. Após o Adendo 1 a auditoria global fecha limpa.
- **Antes de `--apply --all`:** conferir `memory/sync-customizations.json` de cada satélite. Auditoria PASS não revela customização sobrescrita, porque a cópia fica igual à matriz.
- **`--all` x nomes explícitos:** `--all` cria kits ausentes; nomes explícitos atualizam só os existentes.
- **Skill nova:** precisa do título `# ⚡ Gatilho Obrigatório` por causa do `ai:sync`.
- Revisão independente em duas partes achou lacunas que o eval verde não via. Corrigir, repropagar e conferir por hash.

## 17/12/2026 · REQ-117 / BATCH-119

- Commit seletivo com arquivos misturados se faz por blob parcial no índice (`git hash-object -w` + `git update-index --cacheinfo`) e se testa na árvore exportada, não na de trabalho.
- `git commit --pathspec-from-file` não leva stage alheio.
- Diff enorme pode ser só blob antigo em CRLF: conferir com `git ls-files --eol`.
- Antes de atribuir um arquivo a um lote, conferir a origem no recibo.
