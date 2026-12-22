# Projeto privado Conn2Flow (fixture positiva)

- Memória do repositório: `memory/` (MDD). Se o projeto só tiver a pasta legada `sdd/`, pare e oriente a migração pelo instalador (`--dry-run` e, com autorização, `--migrate-sdd`).
- `memory/backlog/` é incubadora; promoção humana para `memory/human-requests/req-XXX.md`.
- Use `/private-project-kickoff` para nova demanda e `mdd-workflow` para alinhar o fluxo.

## REQ-077 — Pipeline e preservação (DEC-136)

- Projeto: `./c2f project:deploy <id>` é o padrão. `./c2f project:update-all <id>` é proibido na rotina; somente em lote que altera Core e projeto.
- DEC-136: manter por padrão; nada é removido sem confirmação explícita do operador humano.
