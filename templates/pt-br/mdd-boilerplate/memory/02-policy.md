# MDD Policy

> [!IMPORTANT]
> **MDD (Memory Driven Development) é a evolução direta do SDD (Spec-Driven Development)**: preserva integralmente toda a disciplina de especificações normativas, contratos, requisições atômicas e validação que os modelos de IA já dominam no SDD, ampliando-a com memória persistente em 4 camadas, indexação hierárquica (`index.md`), compactação dual (`compacted`/`original`) e retroalimentação contínua de aprendizados. Referências operacionais usam MDD e `memory/`, a única memória operacional. Projeto que só tem a pasta legada `sdd`: pare e peça autorização para migrar pelo instalador do kit (`--dry-run` antes, `--migrate-sdd` depois de autorizado); até lá, nenhum agente lê nem grava a memória legada.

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

A memória de execução tem teto preventivo de 50 KiB e alerta crítico em 75 KiB. Planeje manutenção em 50 KiB; nunca pode memória saudável apenas para fechar sessão. Quando a manutenção autorizada for necessária, preserve o original integral em [raw/archive/original/](raw/archive/original/index.md) e uma síntese rastreável em [raw/archive/compacted/](raw/archive/compacted/index.md) antes de reduzir o ativo a cerca de 25 KiB, com os 20–25 registros mais recentes e todas as pendências. Repare links e atualize os índices hierárquicos na mesma operação.
Liste caminhos explícitos no staging Git. Preserve diretrizes da Chefia; executores não podem reescrevê-las sem autorização explícita.

## REQ-103 — Pastas temáticas e evidências

É permitido criar livremente pastas temáticas sob `memory/` e subpastas de domínio. Cada pasta criada tem `index.md` ou `README.md` com finalidade e entrada no Catálogo de Pastas Temáticas em `memory/index.md`; regenere com `mdd index`.
A Regra dos 10 Ativos vale recursivamente para todas as pastas canônicas e temáticas. Arquive somente excedentes homologados/elegíveis, sem esconder pendências: `archive/original/` preserva o original e `archive/compacted/` a síntese, com reparo determinístico de links. Use `ai:archive-memory` v2 (Core REQ-341); confirme suporte no `--help`. Core anterior não comprova retenção recursiva dual.
`memory/raw/active/` recebe scratchpads, logs, dumps e evidências pesadas; registre apenas observações e sínteses compartilháveis de decisões, nunca raciocínio privado ou segredos. No fechamento/homologação, preserve rastro de conclusões em `memory/raw/archive/compacted/` e original recuperável em `memory/raw/archive/original/` antes de limpar binários/temporários autorizados (DEC-136). Sem autorização de retirada, preserve e reporte.
`memory/validation/` contém exclusivamente checklists, resultados objetivos e pareceres leves Markdown, janela de dez lotes. Screenshots e dumps pertencem a `raw/active/`. Isto não autoriza podar a memória de execução saudável.
