# Projeto privado Conn2Flow

- Trate este repositório privado como a camada do projeto que sobrepõe o núcleo aberto em `conn2flow`.
- Antes de alterar algo do sistema, verifique primeiro se a mudança pode ser feita somente no repositório privado.
- Quando um arquivo existir tanto no privado quanto no core, priorize a leitura e a alteração do arquivo privado.
- Se um arquivo ainda não existir no privado e a funcionalidade for específica do projeto, crie-o no privado em vez de editar o core.
- Edite `conn2flow` apenas quando a correção ou funcionalidade for genérica, reutilizável e útil para outros projetos.
- Ao tocar em código do `gestor`, preserve os padrões do Conn2Flow e evite refatorações amplas sem necessidade.
- Ao usar exemplos ou snippets de `gestor`, `db`, `javascript/ajax` ou `models`, confirme sintaxe e correspondência de campo; evite copiar erro estrutural de snippet para o código final.
- Se a demanda cair em `project/<frente>/` e essa frente tiver `00-START-HERE.md`, `01-WORKFLOW.md`, batches e validation checklist, trate isso como SDD local.
- Trate `project/<frente>/human-requests/` apenas como intake humano não normativo; leia esse material antes e depois classifique a demanda no artefato SDD correto.

## Skills principais

- Use `/private-project-kickoff` para nova demanda ou quando o split entre privado e core ainda estiver nebuloso.
- Use `/continue-private-work` quando a tarefa já estiver em andamento e houver delta operacional novo.
- Use `/review-private-work` para review findings-first.

## Skills automáticas

- `private-project-context`: decidir entre repositório privado, `conn2flow` ou split.
- `project-sdd-context`: operar frentes locais dentro de `project/` que já usam SDD.
- `gestor-module-integration`: evitar módulo do gestor estruturalmente incompleto.
- `local-validation`: usar quando a tarefa exigir Docker, logs, JWT, Phinx, DB ou ambiente.
- `local-tests`: usar quando a tarefa exigir testes locais no ecossistema Conn2Flow após implementar módulos, páginas ou funcionalidades.

## Docs humanas

- `docs/claude-workflow-projeto-privado.md`
- `docs/claude-casos-de-uso-operacionais.md`
- `docs/claude-continuidade-e-interrupcoes.md`
- `docs/claude-hooks-e-skills.md`

## Regra final

- Use `CLAUDE.md` para regras sempre ativas, `.claude/rules/` para regras por path, `.claude/skills/` para workflows e runbooks sob demanda, `.claude/agents/` para subagentes especializados, e `.claude/settings.json` para linguagem, permissões e hooks pequenos.

## Intake Gate do backlog

- Memória do repositório: `memory/` (MDD) quando existir. Projeto legado que ainda mantém a pasta `sdd` (migração MDD pendente): rode o instalador com `--migrate-sdd` (`-MigrateSdd`); antes disso, nenhum agente opera sobre a memória legada. Nunca mantenha as duas memórias ativas nem renomeie ou sobrescreva a existente sem pedido humano (DEC-136); não crie `sdd` em projeto novo.
- `memory/backlog/` é uma incubadora de rascunhos administrada pelo Usuário e pelo Arquiteto IA.
- O Executor pode ler itens para contexto, mas é estritamente proibido de implementá-los, abrir batch de execução ou alterar código diretamente a partir deles.
- Um item, inclusive `READY`, só se torna executável após promoção humana explícita para `memory/human-requests/req-XXX.md`, atualização de `CURRENT.md` e associação a um batch.


## 📋 Protocolo de Transparência & Checklist Vivo (Live Todo List)

- Ao iniciar qualquer requisição ou lote, renderize imediatamente a lista completa de tarefas (`Todo List`) com caixas de seleção `[ ]`.
- A cada término de etapa/comando relevante, atualize e re-exiba a lista marcando `[x]` nas etapas concluídas e destacando a etapa atual (`⏳ [EM ANDAMENTO]`).
- Nunca execute sequências longas de comandos sem atualizar o status visual para o usuário.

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
     * **DEPLOY EXCLUSIVAMENTE EM AMBIENTE DE TESTE LOCAL** (`./c2f project:deploy <id>` no projeto; `c2f manager:update-all` só para o Core; ou Docker local).
     * ⛔ **REGRA INVIOLÁVEL DE SEGURANÇA: NUNCA REALIZAR DEPLOY AUTOMÁTICO EM AMBIENTE DE PRODUÇÃO OU SERVIDORES REMOTOS.**
     * Commit semântico e push na branch de trabalho.
     * Relatório final com logs de execução e evidências de validação.

3. **Nível 3: AUTÔNOMO HEADLESS (Background Silencioso / Black-Box)**:
   - Ativado quando a requisição contiver `modo: autonomo_headless`.
   - O agente executa toda a esteira em segundo plano isolado via MCP Hub / Git Worktrees, emitindo notificação e relatório consolidado apenas ao término.

## 🔒 Regras Mandatórias de Concorrência Multi-Agente

1. **Proibição Absoluta de `git add -A` e `git commit -a`**:
   - O agente DEVE executar `git add <caminho-1> <caminho-2>` listando estritamente os arquivos tocados no seu lote aprovado, prevenindo que commits arrastem código concorrente ou arquivos de outros agentes.
2. **Reserva e Releitura Atômica de Numeração de `req-XXX.md`**:
   - O agente deve reler o diretório `memory/human-requests/` imediatamente antes de criar arquivos para evitar colisão e sobrescrita de números de requisição.

## REQ-077 — Pipeline, worktrees e preservação (DEC-136)

- Projeto: `./c2f project:deploy <id>` é o padrão (95% dos casos). Core: `./c2f manager:update-all` (com `--skip-css` na Categoria A). `./c2f project:update-all <id>` é proibido na rotina pura de projeto; permitido quando o lote altera o Core e precisa sincronizá-lo/validá-lo no Lab de um projeto `local: true` (lote misto Core + projeto ou lote só de Core validado contra Lab de projeto, com `--skip-css` na Categoria A).
- Antes de deploy, confira `git branch --show-current` e `git status --short` na origem; não publique trabalho alheio/inacabado. Confira o destino e sua autorização. Categoria B (skills/documentação/testes/memória): somente checks locais, sem deploy. Execução sequencial, foreground, logs e locks continuam obrigatórios.
- Worktrees por conveniência são proibidas. Só criar com concorrência multi-agente comprovada no mesmo repositório; em dúvida, consultar o humano antes. Registre raiz original, caminho temporário e concorrência na requisição e lote. Ao concluir/homologar, audite trabalho único, integração na main e junctions, então `git worktree remove <caminho>` e `git worktree prune`. Nunca use força para destruir trabalho não integrado; preserve e reporte impedimentos.
- DEC-136: manter por padrão; nada é removido (arquivo, `status='D'`, `DELETE`) sem confirmação explícita do operador humano. Retirada vira choque pendente; `--confirmar-retirada` só quando pedido pelo operador. Fonte incompleta não autoriza retirada.
