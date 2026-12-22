# Governança MDD (projeto em migração)

- Fonte normativa: `memory/`.
- Se o projeto só tiver a pasta legada `sdd/`, pare e oriente a migração pelo instalador (`--dry-run` e, com autorização, `--migrate-sdd`).
- Projeto: `./c2f project:deploy <id>` é o padrão. `./c2f project:update-all <id>` só em lote que altera Core e projeto simultaneamente.
- DEC-136: manter por padrão; nada é removido sem confirmação humana.
