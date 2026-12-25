# Index — human-requests

| ID | Title | Executive summary | Relative link | Status |
| --- | --- | --- | --- | --- |
| REQ-077 | Restrição Canônica de Worktrees, Pipeline Padrão project:deploy, Banimento de project:update-all na Rotina e Incorporação das Lições de Atualizador/Choques (DEC-136 / REP-002) | Regra restritiva de worktrees condicionada a paralelismo/consulta humana, project:deploy como padrão absoluto de projeto, banimento de project:update-all em rotinas simples e incorporação das lições do REP-002 (DEC-136). | [source](<req-077.md>) | APPROVED |
| REQ-078 | REQ-078 — Internacionalização Completa das 45 Skills, Nova Skill de Governança Multilíngue e Sistema de Detecção de Drift de Tradução (Hash Tracking) | Durante inspeção manual dos templates bilíngues em &#91;`templates/en/`&#93;(../../templates/en/) pelo Operador Humano, const... | [source](<req-078.md>) | APPROVED |
| REQ-079 | Motor de Banco de Dados MDD (SQLite3 + FTS5 Local e Multi-Driver SQL) no mdd-client | Evoluir o cliente Python do ecossistema MDD (`tools/mdd-client/` no `conn2flow-ai-workspace`) para incorporar um **Mo... | [source](<req-079.md>) | APPROVED |
| REQ-097 | Ajuste nas Skills c2f-project-pipeline-and-tasks e c2f-persona-executor sobre public_html/dist/ em Destinos Lab/SSH vs HTTP-Only (project:deploy) e Evolução REQ-306 do Core | Diferencia dist/, css:rebuild e assets:publish em destinos Lab/SSH vs HTTP-only nas skills c2f-project-pipeline-and-tasks e c2f-persona-executor (PT-BR + EN), evita falso bloqueio por 404 em dist/.manifest.json, adiciona EVAL-017, mantém Regra dos 10 Ativos e propaga aos satélites. | [source](<req-097.md>) | HOMOLOGATED |
| REQ-098 | Saneamento de Links Quebrados em memory/validation/archive/ (validation-095 + 20 links em archive/original) + Cenário EVAL-018 para c2f-persona-executor | Corrige os 4 links relativos em memory/validation/archive/validation-095.md, saneia os 20 links relativos quebrados em memory/validation/archive/original/VALIDATION-CHECKLIST-*.md para zerar o exit 1 do ai:archive-memory e cria EVAL-018 cobrindo c2f-persona-executor (18/18 EVAL-PASS). | [source](<req-098.md>) | HOMOLOGATED |
| REQ-099 | Checklist Inviolável de Ativação de Novos Idiomas nas Skills c2f-multilingual-system, c2f-environment-configuration e c2f-persona-executor | Incorpora nas skills c2f-multilingual-system, c2f-environment-configuration e c2f-persona-executor (PT-BR + EN) o checklist inviolável de ativação de qualquer novo idioma (LANGUAGES no .env, resources.map.php, language-label-&lt;codigo&gt;, varredura de listas hardcoded e E2E real no seletor do painel e /admin-environment/), cria EVAL-019 e propaga aos satélites. | [source](<req-099.md>) | HOMOLOGATED |
| REQ-100 | Adoção Empírica do Chrome DevTools MCP v1.14+ (FB-009), Subskill Bilíngue, Curadoria DEC-136 e Versionamento da FEAT-015 | Adota os achados validados do FB-009 (cd4a.config.json, mcp_config.json ^1.14.0 com --filesystemRoot e performanceCrux:false, subskill chrome-devtools-mcp.md PT-BR/EN + EVAL-020), consolida configs chrome-devtools nos satélites, executa higiene DEC-136 autorizada, versiona FEAT-015 no backlog e aplica Regra dos 10 Ativos. | [source](<req-100.md>) | HOMOLOGATED |
| REQ-101 | Implementação da FEAT-015 — Receita de Dados de Módulo via sync_resources (1..N), Exceção Controlada e Armadilhas BATCH-003 | Incorpora a FEAT-015 nas skills canônicas (PT-BR + EN, OVER: 0): receita completa de project_tables_config.json + sync_resources, diretriz humana de Sistema de Recursos dinâmico 1..N com exceção controlada de PHP/SQL mediante aviso/justificativa obrigatória, 4 armadilhas do BATCH-003, EVAL-021 e rollout nos satélites. | [source](<req-101.md>) | HOMOLOGATED |
| REQ-102 | Remoção do Vício de Docker (Alinhamento Core REQ-314) e Endurecimento Comportamental do Arquiteto (Proatividade + Caixinha Enxuta) | Elimina a dependência rígida de Docker (conn2flow-app) nas skills canônicas alinhando ao modelo de transporte do Core REQ-314 (SSH -&gt; Docker legado opcional -&gt; API Remota -&gt; --build-only) e endurece c2f-persona-architect com proatividade obrigatória (REQ imediata, Backlog automático) e Gate Final de caixinha copiável enxuta. | [source](<req-102.md>) | HOMOLOGATED |
| REQ-103 | Infraestrutura Dinâmica nos Satélites: Nova Skill c2f-infra-health-check (Checklist Persistente), Governança de Pastas Temáticas + raw/ e 2ª Rodada Optimizer | Cria a 49ª skill canônica c2f-infra-health-check (com estado persistente zero-custo para auto-diagnóstico/reparo de CLI mdd, MCP conn2flow-hub, learnings e skills nos satélites), formaliza a governança de pastas temáticas + índice temático em memory/index.md + política memory/raw/ vs validation/, ativa o loop real ARCH-018 nos satélites (com triagem de LRN-001..003) e executa a 2ª rodada do Optimizer nas 4 skills em NEAR. | [source](<req-103.md>) | HOMOLOGATED |
| REQ-104 | Hotfix CI MDD Python: Corrigir 4 Erros de Lint Ruff em infra.py e test_infra.py (Run 48590572797) | Corrige os 4 erros auto-corrigíveis do `ruff check tools` introduzidos na REQ-103 (`infra.py` e `test_infra.py`) que falharam o workflow `MDD Python` no commit `fda3671`. | [source](<req-104.md>) | HOMOLOGATED |
| REQ-105 | Piloto MDD supervisionado entre Codex e Claude Code pelo Hub MCP | Piloto supervisionado do Hub MCP com Codex, Fable 5.2 no planejamento e Opus 5.5 Medium na execução. Registrar separadamente os repasses manuais. | [source](<req-105.md>) | HOMOLOGATED |
| REQ-106 | Recebimento do Hub em sessão ociosa e aviso móvel supervisionado | Testar o envio de um sinal do Codex ao Claude Code, distinguir consulta de entrega espontânea e verificar a resposta pelo celular. | [source](<req-106.md>) | HOMOLOGATED |
| REQ-107 | Comunicação supervisionada pelo Hub com confirmação de leitura confiável | Reservar a resposta móvel ao hook e a confirmação do Codex à ponte, mantendo o início manual e o recibo MCP. | [source](<req-107.md>) | HOMOLOGATED |
| REQ-108 | Acionamento do Opus pelo Master e levantamento dos estados do Kanban MDD | Medir o acionamento assistido via Claude Code e MCP durante uma análise documental do ARCH-020. | [source](<req-108.md>) | HOMOLOGATED |

## Directories

- [archive](<archive/index.md>)
- [coordenacao-mcp](<coordenacao-mcp/index.md>)
- [devtools](<devtools/index.md>)
- [infra-agentes](<infra-agentes/index.md>)
- [kanban](<kanban/index.md>)
- [melhorias-p0](<melhorias-p0/index.md>)
- [onda-10-painel-hub-hooks-windows-ci](<onda-10-painel-hub-hooks-windows-ci/index.md>)
- [onda-11-trava-fonte-unica-inbox-sanitizacao](<onda-11-trava-fonte-unica-inbox-sanitizacao/index.md>)
- [onda-12-rollout-satelites-feat050-kits-en](<onda-12-rollout-satelites-feat050-kits-en/index.md>)
- [onda-2212](<onda-2212/index.md>)
- [onda-2212-r2](<onda-2212-r2/index.md>)
- [onda-2212-r3](<onda-2212-r3/index.md>)
- [onda-6-sanitizacao](<onda-6-sanitizacao/index.md>)
- [onda-7-blindagem-ci-vsix](<onda-7-blindagem-ci-vsix/index.md>)
- [onda-8-estabilidade-hooks-higiene-catalogo](<onda-8-estabilidade-hooks-higiene-catalogo/index.md>)
- [onda-9-higiene-publica-hub-hooks-memoria](<onda-9-higiene-publica-hub-hooks-memoria/index.md>)
