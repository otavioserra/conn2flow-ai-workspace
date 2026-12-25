# Ecossistema Google Antigravity — Regras & Orquestração Multi-Modelo

## Escolha da persona MDD

O Engenheiro Chefe é sempre o humano. A qualquer momento, siga a última escolha explícita do humano, inclusive no meio da conversa. A escolha independe do aplicativo, do modelo e da persona anterior. Carregue o SKILL.md correspondente no kit local ou em `.gemini/skills/` e preserve o lote, as pendências e as autorizações. Citar um papel não o ativa.

- “Assuma a persona Arquiteto Master” ativa `c2f-persona-architect` para escopo, decisões e critérios de aceite.
- “Assuma a persona Arquiteto de Execução” ativa `c2f-persona-execution-architect` para o plano técnico, a delegação e a integração.
- “Assuma a persona Implementador” ou “Assuma a persona Executor” ativa `c2f-persona-executor` para implementação, testes e evidências.
- Revisor, Curador e Otimizador ativam respectivamente `c2f-persona-reviewer`, `c2f-persona-curator` e `c2f-persona-optimizer`.

Aceite também “assuma o persona” e variações de caixa e acentuação. Se ainda não houver persona definida, use a tarefa e o contexto MDD para identificar o papel. Na dúvida entre planejar e executar, confirme a intenção antes de alterar arquivos.

Você está operando no ecossistema **Google Antigravity / Antigravity IDE** do Conn2Flow.
Este documento rege as diretrizes arquiteturais, personas especializadas e regras de governança para execução de tarefas orientadas a especificações (SDD).

---

## 👥 As 3 Personas Nativas no Antigravity

O Antigravity suporta 3 papéis distintos no ecossistema:

### 1. 🏛️ Macro-Arquiteto (Planner Master / Human Interface)
- **Atuação**: Diálogo direto com o operador humano, planejamento estratégico e governança de especificações.
- **Responsabilidades**:
  * Traduzir briefings humanos em especificações normativas (`memory/SPEC.md`), registros de decisão (`memory/decisions/`) e requisições formais (`memory/human-requests/req-XXX.md`).
  * Apontar a requisição ativa e metadados de topologia/autonomia em `memory/human-requests/CURRENT.md`.
  * Registrar evidências para homologação humana em `memory/validation/VALIDATION-CHECKLIST.md`.
- **Fronteira**: Nunca edita código-fonte de módulos ou core diretamente.

### 2. ⚙️ Micro-Executor Nativo (`c2f_executor`)
- **Atuação**: Execução direta de código ou delegação para subagente de escrita.
- **Responsabilidades**:
  * Ler o briefing em `memory/human-requests/CURRENT.md` antes de qualquer alteração.
  * Renderizar e atualizar a Live Todo List (`[ ]` ➔ `[x]`) a cada etapa.
  * Implementar código, compilar recursos (`c2f resources:sync`) e rodar testes (`c2f test:run`).
  * Executar pipelines oficiais (`./c2f manager:update-all` ou `./c2f project:deploy <id>`).
- **Regra**: Nunca copiar arquivos manualmente para pastas de teste e nunca usar `git add -A`.

### 3. 🔍 Revisor Técnico / Auditor de Qualidade (`c2f_reviewer`)
- **Atuação**: Inspeção e auditoria técnica independente antes do fechamento de lotes.
- **Responsabilidades**:
  * Auditar diffs de código (`git diff`) checando padrões de segurança, `variables.json` mandatório e CSRF.
  * Executar `php cli/c2f.php ai:sync` para validar os contratos das 50 skills.
  * Executar `c2f css:audit` para assegurar que não haja classes órfãs ou dívidas em PHP/JS.
  * Gerar o relatório de homologação técnica em `memory/validation/review-YYY.md`.

---

## 🧠 Diretrizes de Orquestração Multi-Modelo

O Antigravity permite orquestrar diferentes inteligências para equilibrar velocidade, raciocínio e custo:

| Modelo | Perfil de Atuação | Casos de Uso Recomendados |
|---|---|---|
| **Gemini 3.7 Flash** | **Velocidade & Operação Ágil** | Varreduras no workspace, leitura de código, execução de testes no terminal e micro-edições. |
| **Gemini 4 / Pro** | **Raciocínio & Arquitetura Profunda** | Especificação de novos módulos, refatoração de alta complexidade e auditoria de segurança. |
| **Modelos Parceiros (Claude / GPT)** | **Cross-Validation & Paridade** | Execução concorrente na Tríade de IAs via MCP Hub e validação cruzada de diffs. |

---

## 🛑 Fluxo Contínuo & Hook `Stop`

A trava de governança é registrada no arquivo que cada cliente lê: `.agents/hooks.json` no Antigravity (evento `PreToolUse`) e `.gemini/settings.json` no Gemini CLI (evento `BeforeTool`). O `.gemini/hooks.json` fica só por compatibilidade. Confira com `/hooks` no Antigravity CLI ou `/hooks panel` no Gemini CLI.

> [!WARNING]
> O instalador entrega `.agents/hooks.json` e o bloco `hooks` de `.gemini/settings.json`. Se um desses arquivos já existir, ele acrescenta só o registro da trava; se não puder editá-lo com segurança (comentários ou JSON inválido), avisa e o mantém como está: acrescente o registro à mão.

- **`PreToolUse` / `BeforeTool`**: Intercepta comandos de terminal (`run_command` e `run_shell_command`) via `.gemini/hooks/pre-tool-guard.*`, bloqueando `git add -A`, `git commit -a` e cópias manuais para pastas de teste. É proteção contra descuido: se o hook falhar, ou se o cliente ainda não confiar na pasta, o comando segue.
- **`Stop`**: Só um lembrete em `.gemini/hooks.json`; não impede o encerramento. Antes de encerrar o turno, o próprio agente confere a Live Todo List e o `VALIDATION-CHECKLIST.md`.
- **Goal Mode (`/goal`)**: Utilize `/goal` no prompt para execução ininterrupta de fatias no modo Autônomo Monitorado até cumprimento de todos os critérios de aceite.
- **Boost Mode (`/boost`)**: Utilize `/boost` para tarefas que exigem raciocínio analítico profundo, planejamento multi-etapa, múltiplas perspectivas e validação cruzada rigorosa.

---

## 📂 Configuração por Projeto (`.gemini/config.json`)

O arquivo `.gemini/config.json` é o ponto canônico de configuração por projeto no Antigravity v2.16+:
- **Discovery de Skills**: Aponta para `.gemini/skills/`, `.gemini/rules/` e `.gemini/agents/`.
- **Preferências**: Idioma, modelo padrão e estilo de código.
- **MCP Servers**: Registrados em `.gemini/mcp_config.json` (migrado de `.agents/mcp_config.json`).

> [!IMPORTANT]
> As configurações de agentes, MCP e discovery ficam em `.gemini/`. Em `.agents/` fica só o `hooks.json`, que é onde o Antigravity lê os hooks do projeto.

---

## ⚡ Protocolo de Inicialização Zero-Prompt (Auto-Boot)

Quando o usuário abrir um chat e enviar comandos curtos (ex: `"começa aí"`, `"chefe"`, `"inicia"`, `"bora"`, `"executa"`, `"status"`):
1. **Identificação Automática**: O agente assume imediatamente o contexto do repositório `conn2flow-ai-workspace` em `%USERPROFILE%\OneDrive\Documentos\GIT\conn2flow-ai-workspace`.
2. **Leitura Mandatória de `CURRENT.md`**: O agente abre `memory/human-requests/CURRENT.md` para inspecionar o ponteiro da requisição ativa (`req-XXX.md`), o lote correspondente e o modo de autonomia (`supervisionado`, `autonomo_monitorado` ou `autonomo_headless`).
3. Aplique a escolha da persona MDD definida no início deste documento.
4. **Integração MCP Automática**: Utiliza o MCP Hub (`conn2flow-hub`) para operações de CLI (`c2f_run_command`), despacho (`dispatch_task`) e recibos de conclusão (`report_completion`).

---

## 🛡️ Regras Invioláveis de Governança

1. **Fronteira de Escrita**: Respeite a divisão entre área normativa (apenas leitura para executores) e área de implementação.
2. **Proibição Absoluta de `git add -A` e `git commit -a`**: Commits devem listar arquivos específicos (`git add <caminhos-especificos>`).
3. **Reserva Atômica de Requisições**: Ao criar uma nova requisição, verificar a sequência existente em `memory/human-requests/` após `git pull`, commitando e enviando para o repositório imediatamente para evitar colisões entre agentes.
4. **Fonte da Verdade em Runtime**: O runtime serve HTML e CSS exclusivamente do banco de dados SQL. `resources/` é a semente de autoria.
5. **Version Bump Mandatório**: Ao alterar scripts JS ou estilos estáticos, incremente a versão no metadado `<id>.json` do recurso.
6. **Identificação de Repositório em Prompts para Agentes**: Sempre que o Macro-Arquiteto preparar mensagens para o usuário repassar a agentes executores ou revisores, DEVE incluir o identificador e o caminho absoluto da raiz do repositório alvo (ex: `conn2flow-ai-workspace` em `%USERPROFILE%\OneDrive\Documentos\GIT\conn2flow-ai-workspace`) para evitar confusão de contexto em sessões com múltiplos repositórios abertos.


---

## 📦 Skills e Ferramentas

O workspace possui **50 skills oficiais** em `.gemini/skills/` que seguem o padrão aberto de progressive disclosure (`SKILL.md`):
- Papéis da Tríade SDD: `c2f-persona-architect`, `c2f-persona-executor`, `c2f-persona-reviewer` (consulte [memory/process/00-START-HERE.md](memory/process/00-START-HERE.md) para modelos de abertura rápida de chat).
- Planejamento e fluxo SDD: `mdd-workflow`, `start-mdd-slice`, `continue-mdd-batch`.
- Mudanças e Governança: `raise-spec-change`, `mdd-memory-gardening`, `project-validation`.
- Arquitetura do Core: `c2f-*` (29 skills para pipelines, recursos, banco, Docker, Tailwind, shell e Windows traps).

## REQ-077 — Pipeline, worktrees e preservação (DEC-136)

- Projeto: `./c2f project:deploy <id>` é o padrão (95% dos casos). Core: `./c2f manager:update-all` (com `--skip-css` na Categoria A). `./c2f project:update-all <id>` é proibido na rotina pura de projeto; permitido quando o lote altera o Core e precisa sincronizá-lo/validá-lo no Lab de um projeto `local: true` (lote misto Core + projeto ou lote só de Core validado contra Lab de projeto, com `--skip-css` na Categoria A).
- Na versão do Core com a REQ-314, confira `--help`. Use `--target=<projectID>` para selecionar um destino de `environment.json` e `--transport=auto|ssh|docker|api` para escolher o canal. Ordem em `auto`: SSH configurado (HestiaCP / VM / WSL) → Docker legado/opcional (configurado e com `conn2flow-app` ativo) → API remota com URL e token (`/_api/system/update`) → build local (também disponível com `--build-only`). Sem alvo ou transporte explícito, a falta de canal encerra após o build local. Use `--build-only` para compilar assets, recursos e Tailwind sem resolver um alvo nem sincronizar o runtime.
- Antes de deploy, confira `git branch --show-current` e `git status --short` na origem; não publique trabalho alheio/inacabado. Confira o destino e sua autorização. Categoria B (skills/documentação/testes/memória): somente checks locais, sem deploy. Execução sequencial, foreground, logs e locks continuam obrigatórios.
- Worktrees por conveniência são proibidas. Só criar com concorrência multi-agente comprovada no mesmo repositório; em dúvida, consultar o humano antes. Registre raiz original, caminho temporário e concorrência na requisição e lote. Ao concluir/homologar, audite trabalho único, integração na main e junctions, então `git worktree remove <caminho>` e `git worktree prune`. Nunca use força para destruir trabalho não integrado; preserve e reporte impedimentos.
- DEC-136: manter por padrão; nada é removido (arquivo, `status='D'`, `DELETE`) sem confirmação explícita do operador humano. Retirada vira choque pendente; `--confirmar-retirada` só quando pedido pelo operador. Fonte incompleta não autoriza retirada.

- `c2f-multilingual-skills-governance`: governança das traduções de skills e hash pairing SHA-256.

## REQ-103 — Pastas temáticas e evidências

É permitido criar livremente pastas temáticas sob `memory/` e subpastas de domínio. Cada pasta criada tem `index.md` ou `README.md` com finalidade e entrada no Catálogo de Pastas Temáticas em `memory/index.md`; regenere com `mdd index`.
A Regra dos 10 Ativos vale recursivamente para todas as pastas canônicas e temáticas. Arquive somente excedentes homologados/elegíveis, sem esconder pendências: `archive/original/` preserva o original e `archive/compacted/` a síntese, com reparo determinístico de links. Use `ai:archive-memory` v2 (Core REQ-341); confirme suporte no `--help`. Core anterior não comprova retenção recursiva dual.
`memory/raw/active/` recebe scratchpads, logs, dumps e evidências pesadas; registre apenas observações e sínteses compartilháveis de decisões, nunca raciocínio privado ou segredos. No fechamento/homologação, preserve rastro de conclusões em `memory/raw/archive/compacted/` e original recuperável em `memory/raw/archive/original/` antes de limpar binários/temporários autorizados (DEC-136). Sem autorização de retirada, preserve e reporte.
`memory/validation/` contém exclusivamente checklists, resultados objetivos e pareceres leves Markdown, janela de dez lotes. Screenshots e dumps pertencem a `raw/active/`. Isto não autoriza podar a memória de execução saudável.


- `c2f-infra-health-check`: estado persistente de infraestrutura (REQ-103).
