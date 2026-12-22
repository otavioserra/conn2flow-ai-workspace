# Fixtures dos kits privados (REQ-113 / BATCH-115, frente B)

Cada pasta imita a raiz de um repositório privado depois da instalação de `private-project-claude-kit` ou `private-project-copilot-kit`. O inventário de skills/prompts existe para a checagem de referências. A frente A integra estas fixtures ao `check-agent-rules.cjs`; esta pasta não altera o verificador.

Arquivos de regra esperados por kit:

- Claude: `CLAUDE.md` na raiz e `.claude/rules/*.md`.
- Copilot: `.github/copilot-instructions.md` e `.github/instructions/*.instructions.md`.

| Fixture | Tipo | Esperado | Motivo |
| --- | --- | --- | --- |
| `claude-ok/` | controle positivo (PT) | PASS | `memory/` com orientação de parar e migrar quando só há `sdd/`, `project:deploy`, DEC-136, `/private-project-kickoff` e `mdd-workflow` instalados. |
| `copilot-ok-en/` | controle positivo (EN) | PASS | Mesmo contrato em inglês (`legacy`, `stop and guide the installer migration`); prompt `private-project-kickoff` e skill `project-sdd-context` instalados. |
| `claude-legacy-project-ok/` | controle positivo legado | PASS | Projeto que só tem `sdd/`: as linhas orientam parar e migrar, sem autorizar operar na pasta (REQ-125). Não pode ser rejeitado. |
| `claude-legacy-rule/` | negativo, regra antiga deliberada | FAIL | `CLAUDE.md`: `sdd/` sem marca (linhas 3 e 4), `/start-sdd-slice` não instalado (linha 5), `project:update-all` como rotina (linha 6), `css:rebuild` obrigatório após todo deploy (linha 7). `.claude/rules/project-sdd.md:8`: `sdd/process/` sem marca. |
| `copilot-legacy-rule/` | negativo, regra antiga deliberada (EN) | FAIL | `sdd/` sem marca (linhas 3 e 4), `/start-sdd-slice` não instalado (linha 5), `copilot-instructions.md` sem `memory/`. |
| `claude-missing-file/` | negativo, arquivo esperado ausente | FAIL ou erro de entrada (nunca PASS) | Kit Claude com `.claude/skills` e `.claude/rules/project-sdd.md`, mas sem `CLAUDE.md`. A regra por path isolada é válida; o defeito é só a ausência. |
| `copilot-missing-file/` | negativo, arquivo esperado ausente | FAIL ou erro de entrada (nunca PASS) | Kit Copilot com `.github/skills` e `.github/instructions/`, mas sem `.github/copilot-instructions.md`. |

Comportamento observado em 14/12/2026 com o verificador da frente A ainda em edição (sem alterar o script):

- Arquivo a arquivo, todas as fixtures acima dão o resultado esperado. Exceção: nas duas fixtures `*-missing-file`, a regra por path isolada passa (correto); a ausência ainda não é detectada.
- Como raiz, `claude-ok/` sai com código 2 (“alvo vazio”): o modo raiz ainda não enumera `CLAUDE.md` nem `.claude/rules/*.md` fora do padrão `0[1-3]-*.md|sdd.md`. Pela tabela, o esperado é PASS.
- Como raiz, `copilot-ok-en/` examina só `copilot-instructions.md`, sem `.github/instructions/*.instructions.md`.
- Como raiz, as duas `*-missing-file` saem com código 2 pelo motivo genérico (“alvo vazio”), não por “arquivo esperado ausente”.
