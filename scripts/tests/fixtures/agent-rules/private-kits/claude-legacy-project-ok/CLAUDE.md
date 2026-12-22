# Projeto privado Conn2Flow legado (fixture positiva)

- Projeto legado (migração MDD pendente): Se o projeto só tiver a pasta legada `sdd/`, pare e oriente a migração pelo instalador (`--dry-run` e, com autorização, `--migrate-sdd`).
- Projeto legado: não execute nada de `sdd/backlog/`; a migração leva o conteúdo para `memory/backlog/`.
- Use `/private-project-kickoff` para nova demanda.

## REQ-077 — Pipeline e preservação (DEC-136)

- Projeto: `./c2f project:deploy <id>` é o padrão.
- DEC-136: manter por padrão; nada é removido sem confirmação explícita do operador humano.
