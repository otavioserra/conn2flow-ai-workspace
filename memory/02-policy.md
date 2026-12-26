# MDD Policy — Governance, Folders & Agent SLAs

Vigência: 2026-10-09, REQ-067 / BATCH-069. Nomes novos de pastas e arquivos estruturais em inglês; conteúdo pode ser multilíngue. IDs, contratos e nomes históricos preservam rastreabilidade.

> [!IMPORTANT]
> **MDD (Memory Driven Development) é a evolução direta do SDD (Spec-Driven Development)**: preserva integralmente toda a disciplina de especificações normativas, contratos, requisições atômicas e validação que os modelos de IA já dominam no SDD, ampliando-a com memória persistente em 4 camadas, indexação hierárquica (`index.md`), compactação dual (`compacted`/`original`) e retroalimentação contínua de aprendizados. Referências operacionais usam MDD e `memory/`; `sdd/` permanece apenas como fallback de projetos legados e em nomes históricos de comandos do Core.

## Pastas canônicas

| Pasta | Finalidade e regra |
| --- | --- |
| backlog/ | Ideias e épicos; não executáveis até promoção humana |
| change-requests/ | Alterações de contrato, impacto e autorização |
| decisions/ | Decisões normativas datadas; até 10 itens ativos |
| handoffs/ | Transferência com projeto, raiz absoluta, REQ, BATCH, estado e próximo passo |
| human-requests/ | Intake aprovado e CURRENT.md; até 10 requisições ativas |
| human-reviews/ | Inbox de homologação humana; até 10 rev-XXX.md ativos, com parecer independente e assinatura humana |
| implementation/ | Live Todo, entregas e evidências; até 10 lotes ativos |
| reports/ | Auditorias, spikes e diagnósticos; até 10 relatórios ativos |
| proxies/ | Referências de contexto externo com origem e autoridade explícitas |
| sessions/ | Resumos de sessão e pendências rastreáveis |
| validation/ | Checklist técnico, resultados e pareceres; janela de 10 lotes correntes |
| process/ | Runbooks e entrada da Tríade |
| raw/ | Artefatos intermediários; active/ e archive/, sem autoridade normativa |

Cada pasta ativa e nó de arquivo possui index.md com ID, Título, Resumo Executivo em uma linha, Link Relativo e Status. archive/compacted/ mantém sínteses; archive/original/ preserva conteúdo integral. Particione em archive-1/, archive-2/ quando centenas de itens dificultarem a navegação, mantendo índices em cada nó. Não mova arquivos antigos sem autorização e reparo de referências.

## Regra dos 10 e limites

human-requests/, human-reviews/, implementation/, decisions/ e reports/ mantêm até 10 itens ativos; índices, README e ponteiros são infraestrutura, não itens. DECISION-LOG, BATCH-INDEX e VALIDATION-CHECKLIST mostram até 10 itens correntes, com história acessível por índice. Arquive o excedente mais antigo preservando documentos e links. Em human-reviews/, arquive fichas homologadas antigas em archive/original/ com síntese em archive/compacted/; não descarte revisões ainda pendentes para satisfazer o teto.

Documentos ativos têm teto preventivo de 50 KB (50 × 1024 bytes); o router 00-baseline-architecture.md fica abaixo de 30 KB. Ao atingir o teto, preserve original e destile ou divida o documento em nós indexados antes de ampliar. Memória de execução também alerta em 200 linhas. Nunca reduza documento saudável por fim de sessão nem altere memória de Chefia sem autorização explícita.

## SLAs da Tríade MDD

| Papel | Entrega e momento | Restrição |
| --- | --- | --- |
| Arquiteto | Antes da execução: contrato, aprovação, escopo, aceite e autonomia; depois do parecer: homologação | Não implementa nem commita código de core/módulos |
| Executor | Na abertura: lê CURRENT e mostra Live Todo; a cada etapa: progresso; antes da entrega: testes, checklist, lote e recibo | Não inventa homologação, altera contrato fora do briefing nem executa produção sem autorização |
| Revisor | Antes da consolidação: findings por gravidade, evidências e parecer independente | Não atribui PASS a verificações não executadas |

Os SLAs são eventos do ciclo, sem duração numérica inventada. Dúvidas de contrato voltam ao Arquiteto; evidências faltantes ficam explícitas. Comunicação contínua e dados verificáveis sustentam monitored.

| Modo MDD | Alias atual | Operação |
| --- | --- | --- |
| supervised | supervisionado | Humano aprova consolidação; execução e testes no escopo aprovado |
| monitored | autonomo_monitorado | Executor progride com Live Todo visível, valida e registra resultados |
| headless | autonomo_headless | Execução assíncrona autorizada, com recibos e condições de parada |

Modo de autonomia não amplia o escopo nem autoriza produção. git add exige caminhos específicos; skills só são propagadas pelo scripts/skills/sync-skills.cjs. Pipelines de recursos executam sequencialmente, com locks e logs. Skills privadas dos satélites são preservadas integralmente.

## Cinco documentos raiz canônicos

| Arquivo | Finalidade |
| --- | --- |
| [00-baseline-architecture.md](00-baseline-architecture.md) | Arquitetura e roteamento de contexto |
| [01-general-memory.md](01-general-memory.md) | Mecânica e ciclo de vida da memória |
| [02-policy.md](02-policy.md) | Governança e política dos agentes |
| [03-memory-engineering-chief.md](03-memory-engineering-chief.md) | Diretrizes e diário estratégico da Chefia |
| [04-memory-engineering-execution.md](04-memory-engineering-execution.md) | Sessões de execução e aprendizados técnicos datados |

A numeração padroniza os nomes; o histórico pode permanecer multilíngue. SPEC.md e index.md são infraestrutura de apoio.

## Observações raw e arquivo da execução

Use [raw/active/](raw/active/index.md) para scratchpads temporários, logs observáveis e sínteses compartilháveis de decisões, sem segredos ou transcrições de raciocínio privado. Observações raw não têm autoridade normativa.

A memória de execução tem teto preventivo de 50 KiB e alerta crítico em 75 KiB. Planeje manutenção em 50 KiB; nunca pode memória saudável apenas para fechar sessão. Quando a manutenção autorizada for necessária, preserve o original integral em [raw/archive/original/](raw/archive/original/index.md) e uma síntese rastreável em [raw/archive/compacted/](raw/archive/compacted/index.md) antes de reduzir o ativo a cerca de 25 KiB, com os 20–25 registros mais recentes e todas as pendências. Repare links e atualize os índices hierárquicos na mesma operação. Este lote somente renomeia os históricos existentes, sem poda.

## Trava Tripla e handoffs — ARCH-015 / REQ-072, 2026-10-09

1. Artefatos novos têm frontmatter canônico com id, title, status, date, author, target_repo, summary_short e summary_medium. index.md é derivado, regenerável com fallback legado tolerante, e não fonte normativa. A [skill #45](../.gemini/skills/c2f-mdd-indexing-and-handoffs/SKILL.md) define o formato escalar e a API PHP/Python.
2. Handoffs são disparados por eventos verificáveis: testes concluídos, recibo emitido, parecer produzido. Todos incluem projeto, raiz absoluta, REQ, BATCH, topologia, autonomia, escopo, evidências, pendências e próximo comando.
3. O Revisor deposita rev-XXX.md em human-reviews/ com resumo executivo, auditoria de segurança/variáveis/regressão, testes, parecer RECOMMEND-APPROVAL ou RECOMMEND-REVISION e `[ ] Homologado por: _____`. Homologação é assinatura humana identificada; Executor e Revisor não a simulam.

| Topologia | Evento após implementação e validação |
| --- | --- |
| solo | Executor realiza auto-revisão contra checklist e entrega para revisão humana |
| dupla | Executor entrega resumo, lote e comando de continuidade diretamente ao Macro-Arquiteto |
| triade | Executor emite completions/<batch-id>-receipt.json e aciona Revisor Independente, que prepara a ficha em human-reviews/ |

| Autonomia | Aplicação a qualquer topologia |
| --- | --- |
| supervisionado | Aguarda input humano explícito antes de toda transição de papel; prepara prompt com próximo agente e raiz absoluta |
| autonomo_monitorado | Aciona o próximo papel autorizado, registra recibo/evidências e mantém Live Todo visível |
| autonomo_headless | Despacha pelo mecanismo disponível e persiste recibos; para diante de contrato ou autorização ausente |

Se o MCP Hub estiver indisponível, registre a limitação e use recibo persistente local, sem alegar despacho remoto. Os CLIs cooperam pelo lock memory/.mdd.lock e recusam caminhos externos ou links. Cada arquivo é substituído atomicamente; falha de índice restaura o documento. Crash entre substituições requer reconstrução do índice. Não remova lock de outro processo. Nenhuma combinação da matriz autoriza produção ou homologação fictícia.

## REQ-077 — Pipeline, worktrees e preservação (DEC-136)

- Projeto: `./c2f project:deploy <id>` é o padrão (95% dos casos). Core: `./c2f manager:update-all` (com `--skip-css` na Categoria A). `./c2f project:update-all <id>` é proibido na rotina pura de projeto; permitido quando o lote altera o Core e precisa sincronizá-lo/validá-lo no Lab de um projeto `local: true` (lote misto Core + projeto ou lote só de Core validado contra Lab de projeto, com `--skip-css` na Categoria A).
- Antes de deploy, confira `git branch --show-current` e `git status --short` na origem; não publique trabalho alheio/inacabado. Confira o destino e sua autorização. Categoria B (skills/documentação/testes/memória): somente checks locais, sem deploy. Execução sequencial, foreground, logs e locks continuam obrigatórios.
- Worktrees por conveniência são proibidas. Só criar com concorrência multi-agente comprovada no mesmo repositório; em dúvida, consultar o humano antes. Registre raiz original, caminho temporário e concorrência na requisição e lote. Ao concluir/homologar, audite trabalho único, integração na main e junctions, então `git worktree remove <caminho>` e `git worktree prune`. Nunca use força para destruir trabalho não integrado; preserve e reporte impedimentos.
- DEC-136: manter por padrão; nada é removido (arquivo, `status='D'`, `DELETE`) sem confirmação explícita do operador humano. Retirada vira choque pendente; `--confirmar-retirada` só quando pedido pelo operador. Fonte incompleta não autoriza retirada.

## REQ-103 — Pastas temáticas e evidências

É permitido criar livremente pastas temáticas sob `memory/` e subpastas de domínio. Cada pasta criada tem `index.md` ou `README.md` com finalidade e entrada no Catálogo de Pastas Temáticas em `memory/index.md`; regenere com `mdd index`.
A Regra dos 10 Ativos vale recursivamente para todas as pastas canônicas e temáticas. Arquive somente excedentes homologados/elegíveis, sem esconder pendências: `archive/original/` preserva o original e `archive/compacted/` a síntese, com reparo determinístico de links. Use `ai:archive-memory` v2 (Core REQ-341); confirme suporte no `--help`. Core anterior não comprova retenção recursiva dual.
`memory/raw/active/` recebe scratchpads, logs, dumps e evidências pesadas; registre apenas observações e sínteses compartilháveis de decisões, nunca raciocínio privado ou segredos. No fechamento/homologação, preserve rastro de conclusões em `memory/raw/archive/compacted/` e original recuperável em `memory/raw/archive/original/` antes de limpar binários/temporários autorizados (DEC-136). Sem autorização de retirada, preserve e reporte.
`memory/validation/` contém exclusivamente checklists, resultados objetivos e pareceres leves Markdown, janela de dez lotes. Screenshots e dumps pertencem a `raw/active/`. Isto não autoriza podar a memória de execução saudável.
