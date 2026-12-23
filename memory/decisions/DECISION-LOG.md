# Decision Log

Este arquivo registra as decisões arquiteturais e escolhas de design tomadas no desenvolvimento do `conn2flow-ai-workspace`.

---

## Histórico de Decisões

| Código | Status | Tópico | Contexto & Justificativa | Data |
| --- | --- | --- | --- | --- |
| **DEC-001** | APPROVED | Modelo de Agente Duplo | Adotada a divisão de papéis: Arquiteto gerencia a pasta `sdd/` em alto nível e Executor edita arquivos de código em baixo nível para evitar dispersão de contexto. | 2026-05-26 |
| **DEC-002** | APPROVED | Reorganização Bilingue | Separação física de templates por idioma em pastas raiz `/en` e `/pt-br` para simplificar a manutenção e suporte internacional. | 2026-05-26 |
| **DEC-003** | APPROVED | Cópia Condicional do Boilerplate | Os scripts copiam o boilerplate do SDD apenas se a pasta `sdd/` estiver ausente no destino, garantindo que atualizações de kits não corrompam a governança ativa do cliente. | 2026-05-26 |
| **DEC-004** | APPROVED | Memórias de Engenharia e Migrador nos Instaladores | Introdução do conceito de memórias persistentes bilingues nos boilerplates de SDD e automação da migração de pastas legadas (como `project/` para `sdd/`) diretamente nos instaladores. | 2026-06-03 |
| **DEC-005** | APPROVED | Ondas Curtas, Modelos 5.6 e Blindagem de `memory/raw/` em Repo Público | Decisões estratégicas de Otávio em 22–23/12/2026: (1) uma conversa nova de Arquiteto de Execução por onda (3–6 REQs), até 4 subagentes simultâneos sem redelegação, usando `Opus 5.6 Medium` (padrão) e `Sonnet 5.6 Medium` (tarefas simples) por escolha expressa do Chefe Humano; (2) commit/push seletivos em barreiras de abertura e fechamento; (3) proibição de publicar scratchpads/logs brutos de `memory/raw/active/`, `inbox/`, `watcher-state/` e paths locais (`C:\Users\<usuario>`) no repositório público; (4) prioridade P0 para confirmação de operações remotas SSH no painel VS Code, concorrência da inbox no `mdd-client` e `.gitignore` de travas temporárias (12 diretrizes detalhadas em `memory/process/01-WORKFLOW.md`). | 2026-12-23 |

