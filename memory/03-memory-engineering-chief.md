# Engineering Memory - Chief

> **Propósito**: Este diário de bordo é reservado ao **Engenheiro Chefe Humano**. Registre aqui suas preferências de design, convenções de código, restrições técnicas e regras de negócio que devem ser respeitadas em todas as sessões de trabalho.
>
> **Permissão**: Somente leitura para agentes executores IA. Apenas o Engenheiro Chefe Humano pode criar, editar ou remover anotações neste arquivo (ou autorizar expressamente o Arquiteto Master no chat).

---

## 🏛️ Diretrizes Fundamentais de Arquitetura e Governança

1. **O Arquiteto como Guardião da Documentação Viva (Mandatório)**:
   - O Arquiteto Master assume a responsabilidade de manter a documentação de alto nível (`README.md`, `README-PT-BR.md`, `CHANGELOG.md` e a pasta `docs/`) sempre sincronizada ao encerrar cada onda ou preparar releases.
   - **Inspeção de Diff em Alto Nível**: Ao auditar o trabalho do Executor, o Arquiteto realiza checagem executiva (resumo de arquivos alterados, novos componentes, migrações e evidências de teste), preservando foco estratégico e agilidade.

2. **Modelo Multi-Agente MDD e Ondas Curtas (`DEC-005`)**:
   - **Arquiteto Master (`c2f-persona-architect`)**: Focado no macro, especificações (`memory/SPEC.md`), decisões (`memory/decisions/DECISION-LOG.md`), backlog (`memory/backlog/BACKLOG-INDEX.md`) e requisições atômicas (`memory/human-requests/`). Nunca edita código-fonte diretamente sem autorização nominal.
   - **Arquiteto de Execução (`c2f-persona-execution-architect`)**: Uma conversa nova por onda (3 a 6 REQs coesas), coordenando até 4 subagentes diretos simultâneos sem redelegação — `Opus 5.6 Medium` (padrão para coordenação, execução e revisão independente) e `Sonnet 5.6 Medium` (tarefas operacionais simples e Git).
   - **Memória Única (`CR-002`)**: `memory/` é a única memória operacional vigente; `sdd/` permanece apenas como legado histórico/migração controlada.

3. **Padrão Canônico de Módulos CRUD**:
   - Todo novo módulo deve seguir a arquitetura viva e consolidada de `gestor/modulos/modulos-grupos/` (via skill `c2f-module-crud-scaffolding`), com separação clara entre controller (`.php`), schema (`.json`), frontend (`.js`) e recursos (`resources/<lang>/pages|variables/`).

4. **Monitoramento Proativo de Memory Gardening & Retenção Segura (`CR-003` / `DEC-136`)**:
   - **Teto Ativo de 10 Itens**: `DECISION-LOG.md`, `BATCH-INDEX.md`, `VALIDATION-CHECKLIST.md`, `memory/human-requests/`, `memory/implementation/` e `memory/reports/` mantêm janela enxuta de 10 ativos; excedentes **somente homologados** vão para `archive/original/` e `archive/compacted/` com reparo determinístico de links (`ai:archive-memory` / `mdd compact`).
   - **Preservação (`DEC-136`)**: Nenhum arquivo rastreado ou item pendente é removido/arquivado sem confirmação explícita do Engenheiro Chefe Humano.
   - **Higiene de Repo Público (`DEC-005`)**: Nunca publicar `memory/raw/` bruto, arquivos pesados/privados ou caminhos com nome de usuário da máquina (`check-public-paths.cjs` obrigatório antes de todo commit).
   - **Teto de Memória de Execução**: `04-memory-engineering-execution.md` permanece intacta abaixo de 50 KB / 200 linhas, entra em alerta preventivo nesse patamar e só exige poda ao atingir 75 KB / 300 linhas; o alvo pós-poda é ~25 KB, preservando 20 a 25 tarefas e aprendizados recentes.

5. **Proibição de Código Solto e Strings Hardcoded**:
   - **HTML/CSS/MD**: Obrigatório o uso do Sistema de Recursos (`resources/`) compilado em `*Data.json`. Proibido HTML solto em controllers.
   - **Textos, Alertas e Erros**: Obrigatório o uso do Sistema de Variáveis (`resources/<lang>/variables.json` ou `<modulo>.json`) e consumo via `gestor_variaveis()`.
   - **Credenciais e Ambiente**: Obrigatório o cadastro prévio em `gestor/autenticacoes.exemplo/dominio/.env`, mapeamento em `gestor/config.php` e consumo via `$_CONFIG`.

---

## 📋 Preferências de Design & Estilo

* Nomes de arquivos e pastas em minúsculo e kebab-case (`meu-modulo-exemplo`).
* Código limpo, modular e autossuficiente.
* Uso de chaves naturais (`strategy: "natural_key"`) para sincronização determinística de tabelas SQL.

---

## ⚙️ Convenções de Código

* PHP moderno (strict types, tratamento de exceções, escape de SQL com `banco_escape_field()`).
* Validação de formulários via `interface_validacao_campos_obrigatorios()`.
* Histórico de edições com `banco_select_campos_antes_iniciar()` e `interface_historico_incluir()`.

---

## 🔒 Restrições Técnicas

* Paridade estrita das **50 skills canônicas** (6 personas `c2f-persona-*`, 34 de core/infra e 10 de governança MDD) em todos os kits (`.claude/skills/`, `.cursor/skills/`, `.github/skills/`, `.gemini/skills/`, `.codex/skills/`) com pareamento SHA-256 PT-BR/EN.
* Não criar pastas soltas fora do padrão estabelecido; pastas temáticas sob `memory/` são permitidas com `README.md`/`index.md` e registro no catálogo de `memory/index.md`.

---

## 📌 Fila de Pendências Ativas do Engenheiro Chefe (Humano-no-Loop)

Atualizado em 2026-12-23 com autorização expressa de Otávio:

- **Fila unificada de homologações e decisões (janeiro/2027)**: mantida em [PENDENCIAS-HUMANAS.md](PENDENCIAS-HUMANAS.md) — **não bloqueia o avanço das ondas técnicas**.
- **Extensão VS Code vigente**: pacote `vscode-extension/conn2flow-tools-1.2.5.vsix` (substitui as avaliações históricas da `1.1.3`/`1.1.4`, consolidando memória única `memory/`, execução direta de PHP sem shell, clonagem real e confirmações obrigatórias para alvos remotos SSH). Roteiro de instalação e validação rápida em [REP-037](reports/REP-037-onda-7-blindagem-ci-vsix.md) §5.
- **Homologação exclusiva**: parecer técnico favorável libera consolidação e avanço entre ondas, mas somente o Engenheiro Chefe Humano assina homologação final.
