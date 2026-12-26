# Projeto Memory Driven Development (MDD)

## Escolha da persona MDD

O Engenheiro Chefe é sempre o humano. A qualquer momento, siga a última escolha explícita do humano, inclusive no meio da conversa. A escolha independe do aplicativo, do modelo e da persona anterior. Carregue o SKILL.md correspondente no kit local ou em `.gemini/skills/` e preserve o lote, as pendências e as autorizações. Citar um papel não o ativa.

- “Assuma a persona Arquiteto Master” ativa `c2f-persona-architect` para escopo, decisões e critérios de aceite.
- “Assuma a persona Arquiteto de Execução” ativa `c2f-persona-execution-architect` para o plano técnico, a delegação e a integração.
- “Assuma a persona Implementador” ou “Assuma a persona Executor” ativa `c2f-persona-executor` para implementação, testes e evidências.
- Revisor, Curador e Otimizador ativam respectivamente `c2f-persona-reviewer`, `c2f-persona-curator` e `c2f-persona-optimizer`.

Aceite também “assuma o persona” e variações de caixa e acentuação. Se ainda não houver persona definida, use a tarefa e o contexto MDD para identificar o papel. Na dúvida entre planejar e executar, confirme a intenção antes de alterar arquivos.

## 📋 Checklist Vivo (Live Todo List) — prioridade de saída

- Toda tarefa com 2+ passos mostra a checklist `- [ ]` antes da primeira edição e a re-exibe após cada etapa relevante com `[x]` e `⏳ [EM ANDAMENTO]`; nunca marque `[x]` no que não foi feito.
- Formato e regras completas: output style `conn2flow-checklist` (`.claude/output-styles/`), ativado em `.claude/settings.json` e reforçado pelo hook `UserPromptSubmit`; os kits Claude em `templates/` distribuem os três.

## Fonte normativa e leitura inicial

- Trate `memory/README.md` e os documentos numerados de `memory/` como fonte normativa.
- `memory/` é a única memória operacional. Se o projeto só tiver a pasta legada `sdd/`, pare e oriente a migração pelo instalador (`--dry-run` e, com autorização, `--migrate-sdd`). Sem nenhuma memória, oriente a inicialização.
- Antes de editar código ou documentos numerados, leia `memory/README.md`, `memory/process/00-START-HERE.md`, `memory/process/01-WORKFLOW.md`, `memory/implementation/BATCH-INDEX.md`, o batch atual, `memory/validation/VALIDATION-CHECKLIST.md` e `memory/decisions/DECISION-LOG.md`.
- Use `memory/human-requests/` apenas como intake humano não normativo. Se a demanda vier como caminho de arquivo Markdown ou como a própria pasta, leia esse material primeiro e depois classifique a demanda no artefato MDD correto.
- **Memórias de Engenharia**: No início de cada sessão, leia obrigatoriamente `memory/03-memory-engineering-chief.md` e `memory/04-memory-engineering-execution.md` para alinhar contexto antes de qualquer alteração.
- **Manutenção da Memória de Execução**: Ao término de cada tarefa, atualize `memory/04-memory-engineering-execution.md` com novos aprendizados, bugs resolvidos e particularidades do ambiente. Nunca modifique `memory/03-memory-engineering-chief.md` sem instrução explícita do usuário humano.
- Classifique a demanda cedo: change request, implementação de batch, review ou validação.
- Não reescreva os documentos numerados de `memory/` para comentários pequenos de review.
- Edite os documentos numerados de `memory/` apenas quando requisito, contrato, critério de aceite ou decisão aprovada realmente mudar.
- Mantenha o trabalho em batches pequenos com alvo de validação explícito.

## Skills OBRIGATÓRIAS por Marco de Fluxo

Invoque explicitamente a skill correspondente ANTES de editar código ou fechar lotes:
- **Início de Tarefa**: `/start-mdd-slice` (nova demanda), `/continue-mdd-batch` (retomar batch), `mdd-workflow` (alinhar fluxo).
- **Durante a Edição**: invoque as Core Skills (`c2f-*`) relevantes para a stack tocada (banco, variáveis, recursos, layout, etc.).
- **Fechamento e Validação**: `project-validation` (estratégia de testes), `/review-current-batch` (review findings-first), `mdd-memory-gardening` (podar memórias).
- **Mudança Normativa**: `/raise-spec-change` (se houver alteração de contrato/requisito).

## Otimização de Contexto e Arquivamento

- Mantenha `memory/decisions/DECISION-LOG.md`, `memory/implementation/BATCH-INDEX.md` e `memory/validation/VALIDATION-CHECKLIST.md` com no máximo 10 itens correntes ou ativos.
- Mantenha também `memory/human-requests/` enxuto, preservando no máximo 10 requisições correntes ou recentes fora de `archive/`.
- Mova históricos antigos para a subpasta `archive/` correspondente: `memory/decisions/archive/`, `memory/human-requests/archive/`, `memory/implementation/archive/` ou `memory/validation/archive/`.
- Nos arquivos principais, substitua o histórico arquivado por tabelas Markdown resumidas com 1 linha por item e link direto para o arquivo em `archive/`.
- Ao carregar contexto inicial, priorize os arquivos principais e abra itens em `archive/` apenas quando o batch, a requisição ativa ou um link de rastreabilidade exigir.

## Intake Gate do backlog

- `memory/backlog/` é uma incubadora de rascunhos administrada pelo Usuário e pelo Arquiteto IA.
- O Executor pode ler itens para contexto, mas é estritamente proibido de implementá-los, abrir batch de execução ou alterar código diretamente a partir deles.
- Um item, inclusive `READY`, só se torna executável após promoção humana explícita para `memory/human-requests/req-XXX.md`, atualização de `CURRENT.md` e associação a um batch.


## ⚡ Protocolo de Inicialização Zero-Prompt (Auto-Boot)

Quando o usuário abrir um chat e enviar comandos curtos (ex: `"começa aí"`, `"chefe"`, `"inicia"`, `"bora"`, `"executa"`, `"status"`):
1. **Identificação Automática**: O agente assume imediatamente o contexto do repositório `conn2flow-ai-workspace` em `%USERPROFILE%\OneDrive\Documentos\GIT\conn2flow-ai-workspace`.
2. **Leitura Mandatória de `CURRENT.md`**: O agente abre `memory/human-requests/CURRENT.md` para inspecionar o ponteiro da requisição ativa (`req-XXX.md`), o lote correspondente e o modo de autonomia (`supervisionado`, `autonomo_monitorado` ou `autonomo_headless`).
3. Aplique a escolha da persona MDD definida no início deste documento.
4. **Integração MCP Automática**: Utiliza o MCP Hub (`conn2flow-hub`) para operações de CLI (`c2f_run_command`), despacho (`dispatch_task`) e recibos de conclusão (`report_completion`).

## 🛡️ Espectro de 3 Níveis de Autonomia de IA

1. **Nível 1: SUPERVISIONADO (Padrão Mandatório / Human-in-the-Loop)**:
   - O agente implementa código e executa testes, mas **NÃO realiza commit, push ou deploy automático**.
   - O desenvolvedor revisa e aprova as mudanças no chat/IDE antes da consolidação.

2. **Nível 2: AUTÔNOMO MONITORADO (Live Autopilot / Glass-Box no Chat)**:
   - Ativado quando a requisição contiver `modo: autonomo_monitorado` ou o usuário autorizar expressamente o acompanhamento contínuo na tela.
   - O agente executa a esteira completa com **Live Todo List (`[ ]` ➔ `[x]`) visível e atualizado em tempo real**:
     * Criação de branch (`feat/req-XXX`); worktree apenas sob concorrência comprovada, conforme REQ-077.
     * Codificação e compilação de recursos (`c2f resources:sync`).
     * Execução de testes automatizados (`c2f db:test`).
     * **DEPLOY EXCLUSIVAMENTE EM AMBIENTE DE TESTE LOCAL** (`c2f manager:update-all` ou Docker local).
     * ⛔ **REGRA INVIOLÁVEL DE SEGURANÇA: NUNCA REALIZAR DEPLOY AUTOMÁTICO EM AMBIENTE DE PRODUÇÃO OU SERVIDORES REMOTOS.**
     * Commit semântico e push na branch de trabalho.
     * Relatório final com logs de execução e evidências de validação.

3. **Nível 3: AUTÔNOMO HEADLESS (Background Silencioso / Black-Box)**:
   - Ativado quando a requisição contiver `modo: autonomo_headless`.
   - O agente executa a esteira via MCP Hub, emitindo notificação e relatório consolidado ao término; worktree somente sob concorrência comprovada e com expurgo seguro ao fechar o lote.

## 🔒 Regras Mandatórias de Concorrência Multi-Agente

1. **Proibição Absoluta de `git add -A` e `git commit -a`**:
   - O agente DEVE executar `git add <caminho-1> <caminho-2>` listando estritamente os arquivos tocados no seu lote aprovado, prevenindo que commits arrastem código concorrente ou arquivos de outros agentes.
2. **Reserva e Releitura Atômica de Numeração de `req-XXX.md`**:
   - O agente deve reler o diretório `memory/human-requests/` imediatamente antes de criar arquivos para evitar colisão e sobrescrita de números de requisição.


## Trava Tripla MDD — REQ-072 / ARCH-015

Leia `c2f-mdd-indexing-and-handoffs` antes de criar metadados, regenerar índices ou transferir o lote. Novos artefatos usam YAML frontmatter; `memory:index/set/get` no core e `mdd index/meta set/meta get` no Client mantêm o índice derivado. A fonte canônica contém **50 skills** (6 personas `c2f-persona-*`, 34 de core e 10 de governança), catalogadas em `.gemini/skills/index.md`.

Handoffs incluem projeto, raiz absoluta, REQ, BATCH, escopo, evidências, pendências, topologia e autonomia. `solo`: auto-revisão; `dupla`: retorno ao Macro-Arquiteto; `triade`: recibo e Revisor Independente com ficha em memory/human-reviews/. `supervisionado`: aguardar input humano em cada transição; `autonomo_monitorado`: Live Todo e acionamento autorizado; `autonomo_headless`: despacho/recibos persistentes. Somente humano assina homologação. Detalhes em memory/02-policy.md; dez fichas ativas, arquivos duais compacted/original.

## REQ-077 — Pipeline, worktrees e preservação (DEC-136)

- Projeto: `./c2f project:deploy <id>` é o padrão (95% dos casos). Core: `./c2f manager:update-all` (com `--skip-css` na Categoria A). `./c2f project:update-all <id>` é proibido na rotina pura de projeto; permitido quando o lote altera o Core e precisa sincronizá-lo/validá-lo no Lab de um projeto `local: true` (lote misto Core + projeto ou lote só de Core validado contra Lab de projeto, com `--skip-css` na Categoria A).
- Antes de deploy, confira `git branch --show-current` e `git status --short` na origem; não publique trabalho alheio/inacabado. Confira o destino e sua autorização. Categoria B (skills/documentação/testes/memória): somente checks locais, sem deploy. Execução sequencial, foreground, logs e locks continuam obrigatórios.
- Worktrees por conveniência são proibidas. Só criar com concorrência multi-agente comprovada no mesmo repositório; em dúvida, consultar o humano antes. Registre raiz original, caminho temporário e concorrência na requisição e lote. Ao concluir/homologar, audite trabalho único, integração na main e junctions, então `git worktree remove <caminho>` e `git worktree prune`. Nunca use força para destruir trabalho não integrado; preserve e reporte impedimentos.
- DEC-136: manter por padrão; nada é removido (arquivo, `status='D'`, `DELETE`) sem confirmação explícita do operador humano. Retirada vira choque pendente; `--confirmar-retirada` só quando pedido pelo operador. Fonte incompleta não autoriza retirada.

- `c2f-multilingual-skills-governance`: governança das traduções de skills e hash pairing SHA-256.
