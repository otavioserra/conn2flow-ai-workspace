---
id: "BATCH-156"
title: "Sanitização de caminhos em skills, templates, mcp-hub, scripts e mdd doctor (FEAT-038)"
status: "ready-for-review"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "REQ-154 executada: nenhum arquivo rastreado traz o nome de usuário e o verificador não tem exceções. Revisão favorável. CIs verdes. Faltam a conferência dos clientes MCP e a homologação."
request: "REQ-154"
---

# BATCH-156 · Sanitização de caminhos (`FEAT-038`)

[REQ-154](../../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/req-154.md) · [Guia da Onda 11](../../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/README.md).

## Live Todo List

- [x] Confirmar integração da Etapa 1 (`REQ-151`, `REQ-152` e `REQ-153`) antes de iniciar: base `48b3abb`.
- [x] Sanitizar as skills canônicas PT-BR/EN, atualizar `scripts/skills/translated.json`, rodar `sync-skills.cjs` apenas na matriz e validar `OVER: 0` + `mdd eval`.
- [x] Sanitizar `AGENTS.md`/`GEMINI.md` nos templates PT-BR/EN e validar `check-agent-rules.cjs`.
- [x] Neutralizar caminhos fixos em `mcp-hub/src/` (recompilando `mcp-hub/dist/`) e corrigir `mdd doctor` em `tools/mdd-client/src/` + scripts remanescentes.
- [x] Remover exceções legadas de `scripts/tests/check-public-paths.cjs`, atualizar testes e aprovar `check-public-paths.cjs --user $env:USERNAME`.
- [x] Revisão independente favorável na rodada 2.
- [x] Commits `93abebb` (133 arquivos) e `f54fa3b` (5 configurações MCP), no mesmo push.
- [x] CIs verdes em `f54fa3b`: [Node CI 51809604726](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51809604726) e [MDD Python 51809604820](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51809604820).
- [ ] Conferência dos clientes MCP (Otávio).
- [ ] Homologação humana (Otávio).

## Execução, 25/12/2026

Antes havia 109 arquivos com o nome, todos em exceção: 21 de skills, 74 de templates, 2 do `mcp-hub`, 6 de configuração e 6 scripts. Agora não há nenhum, e as 20 entradas de exceção saíram.

### Decisões

| Área | O que ficou |
| --- | --- |
| Skills | Eram 4 skills em 5 arquivos, não 5 skills. Entrou também a `c2f-infra-health-check`, que explica o comando de reparo do `doctor`. |
| Trava do Lab | `mkdir ~/OneDrive/Documentos/GIT/.c2f-lab-lock`, sem aspas. O caminho resolvido é o mesmo de antes no Git Bash, no Windows PowerShell 5.1 e no PowerShell 7.7.1. Os satélites com a skill antiga continuam disputando a mesma trava. |
| Tradução EN | Corrigida só nas linhas tocadas. |
| `AGENTS.md`/`GEMINI.md` dos kits | `%USERPROFILE%`, como nos arquivos da raiz, e "50 skills" no lugar de 49. |
| `mcp-hub` | Procura o Core ao lado do workspace que contém o Hub. `C2F_CORE_ROOT` escolhe outra pasta; se estiver errada, dá erro e não usa outro Core. |
| `mdd doctor` | O comando de reparo usa caminhos relativos e roda na raiz do projeto. O `--fix` grava o Hub com caminho relativo em `.gemini/mcp_config.json`. A conferência aceita relativo e absoluto. |
| Verificador | A lista de exceções está vazia. Nome ausente é aprovado, com o motivo na saída, só quando é o da pasta pessoal desta máquina e fora da CI. O da conta não basta: se for diferente, a mensagem indica o da pasta. Outro nome continua exigindo `--allow-absent`. |

### Configurações MCP (commit próprio)

| Arquivo | Forma nova | Base |
| --- | --- | --- |
| `.mcp.json` | `${USERPROFILE}/OneDrive/Documentos/GIT/conn2flow-ai-workspace/…` | Documentação do Claude Code |
| `.vscode/mcp.json` | `${workspaceFolder}/…` | Documentação do VS Code |
| `.cursor/mcp.json` | `${workspaceFolder}/…` | [Documentação do Cursor](https://cursor.com/docs/mcp.md): a pasta que contém `.cursor/mcp.json` |
| `.codex/config.toml` | `.gemini/cd4a.config.json` e `.` | **Relativo não documentado**; só vale aberto na raiz de projeto confiável |
| `.gemini/mcp_config.json` | `mcp-hub/dist/index.js`, `.gemini/cd4a.config.json` e `.` | O Antigravity documenta outros dois arquivos, não este; quem o lê com certeza é o `mdd doctor` |

**Para reverter:** `git revert f54fa3b`. Se for só um cliente, `git checkout 48b3abb -- <arquivo>`. À mão, troque o começo do caminho pelo valor antigo, com o nome real no lugar de `<usuário>`:

| Arquivo | Troque | Por |
| --- | --- | --- |
| `.mcp.json`, caminhos do Hub, do canal e da fila | `${USERPROFILE}/OneDrive` | `C:/Users/<usuário>/OneDrive` |
| `.mcp.json`, `--config` e `--filesystemRoot` | `${USERPROFILE}/OneDrive` | `C:\\Users\\<usuário>\\OneDrive`, com `\\` no resto |
| `.vscode/mcp.json` e `.cursor/mcp.json` | `${workspaceFolder}` | `C:\\Users\\<usuário>\\OneDrive\\Documentos\\GIT\\conn2flow-ai-workspace` |
| `.codex/config.toml` | `--config=.gemini/…` e `--filesystemRoot=.` | A mesma raiz com `\\` antes de `.gemini`, e a raiz sozinha |
| `.gemini/mcp_config.json` | `mcp-hub/…`, `--config=.gemini/…` e `--filesystemRoot=.` | A mesma raiz com `\\` antes de cada caminho, e a raiz sozinha |

Quem reverter volta a ter o nome no arquivo: o verificador reprova até a entrada ser posta em `EXCEPTIONS`, com motivo.

**Ordem dos commits:** prepare os dois grupos juntos, rode o verificador e só então faça cada commit com `git commit -- <caminhos>`. Com só um grupo preparado, o outro ainda tem o nome no índice e o verificador reprova.

### Evidências

Node 22.24.0 e Python 3.12, numa cópia com os 137 arquivos preparados e sem CRLF.

| Verificação | Windows | Ubuntu (WSL) |
| --- | --- | --- |
| `check-public-paths.cjs --user <nome>` | Saída 0: 3.591 arquivos, nenhuma ocorrência | Saída 2 (outra conta), 0 com `--allow-absent` |
| `check-public-paths.test.cjs` | 37 aprovados, 1 pulado | 38 aprovados |
| `mcp-hub`: `npm ci`, build do zero e testes | `dist/` sem diferença; 288 aprovados | `dist/` sem diferença; 286 aprovados, 2 pulados |
| Extensão do VS Code | 429 aprovados, 4 pulados | 427 aprovados, 6 pulados |
| Trava `check-pre-tool-guard.test.cjs` | 48 aprovados, 1 pulado | 32 aprovados, 4 pulados |
| Instaladores, grupo matriz | 56 de 56 (`sh`) e 56 de 56 (`ps1`) | 56 de 56 (`sh`) |
| `check-agent-rules`, `check-public-facts`, `validate-public-docs`, catálogo | Aprovados | Aprovados |
| `ruff` e `verify_mdd.py` | Saída 0 | Saída 0 |
| `pytest` da CI | 1361 aprovados, cobertura 96,73% | 1358 aprovados, 3 pulados, cobertura 96,59% |

Nenhuma falha em nenhuma suíte.

- **Skills na matriz:** `sync-skills.cjs --repos conn2flow-ai-workspace` em checagem deu PASS, 0 divergência; `OVER: 0`; `mdd eval` 29 de 29. Na cópia, o mesmo comando acusa só o kit `.cursor`, que o Git ignora quase todo.
- **Busca pelo nome** como palavra em todos os arquivos rastreados, inclusive separado de `Users`: 0.
- **Mutações na cópia:** 25 de 25 detectadas (9 no verificador, 5 no `mcp-hub`, 11 no `doctor`).
- **Utilitários do logotipo:** os 4, rodados numa cópia, geraram a mesma saída de antes.
- **Servidores MCP:** `conn2flow-hub` (12 ferramentas) e `chrome-devtools` (33) responderam com os argumentos novos dos 5 arquivos, a partir da raiz.
- **`mdd doctor --refresh`**, sem `--fix`: `ok`, sem pendência e sem o nome no estado.
- **Satélites:** todos os arquivos dos kits (`.gemini`, `.claude`, `.codex`, `.cursor`, `.github`) iguais antes e depois. O `git status` só mudou no `transformamp`, por outro agente (REQ-024 dele), em `gestor/`, `memory/` e `tests/`.

### Limites

- Os clientes MCP não foram abertos. Os servidores subiram com a expansão feita por um script de teste, não pelo Claude Code, VS Code, Cursor, Codex ou Antigravity. O `conn2flow-channel` não foi iniciado, para não disputar com o canal em uso; só a existência dos caminhos foi conferida.
- O Claude Code pode pedir nova aprovação dos servidores depois da mudança do `.mcp.json`.
- `mdd doctor` com o projeto fora da pasta pessoal e a matriz dentro dela: o comando de reparo usa `~`, mas o `--fix` ainda grava o caminho absoluto do Hub, porque os clientes não expandem `~`. O mesmo vale para outra unidade de disco.
- O `repair_command` só funciona na raiz do projeto. Com espaço no caminho do Python, falha no PowerShell, que exige `&` antes das aspas. No Git Bash, as barras invertidas somem. Os dois casos já existiam.
- O verificador procura só `Users/<nome>`. O nome em outra forma não é pego, e agora a saída nesse caso é 0. Nesta entrega, ele foi conferido à parte, por busca de palavra.
- `mcp-hub/test/boardQuery.test.cjs:335` cita `/home/otavio`, usuário do Linux, num teste de privacidade. Não é o nome procurado e ficou como estava.

### Pendências

- **Para Otávio:** abrir cada cliente MCP na matriz e conferir se `conn2flow-hub` e `chrome-devtools` sobem.
- **Para o Master, antes da Onda 12:** decidir se o `doctor --fix` deve gravar o caminho relativo do Hub em `.gemini/mcp_config.json`. Ele só vale se o cliente iniciar na raiz do projeto, e não achamos cliente que leia esse arquivo.
- **Para o Master:**
  - `scripts/setup-mcp-connectors.ps1`, `.sh` e `scripts/inject-mcp-connector.cjs` não foram alterados. Rodá-los regrava o caminho com o nome em `.cursor/mcp.json` e `.vscode/mcp.json`, e cria no arquivo do VS Code uma chave que o teste da extensão proíbe. O verificador barra o commit.
  - Faltam 4 skills nos kits privados EN (já registrado no BATCH-154).
  - A versão EN dos `AGENTS.md`/`GEMINI.md` dos kits está em português.
  - A receita de `scripts-e-caminhos-msys.md` sobre barras em heredoc parece desatualizada: no Git Bash atual, `<<'EOF'` preservou as barras e o exemplo com `printf` gerou quatro em vez de duas.
- **Onda 12:** os satélites ainda têm as skills antigas.

## Revisão independente, rodada 1, 25/12/2026

Favorável com ressalvas, sem bloqueante, informada pela coordenação. Corrigida na rodada 2.

## Rodada 2, 25/12/2026

| Ressalva | Correção |
| --- | --- |
| O verificador aprovava a ausência do nome da conta, mesmo com o nome da pasta vazado | Só o nome da pasta pessoal é aceito. Com o da conta, a saída é 2 e a mensagem indica o nome da pasta |
| O `doctor` quebrava sem pasta pessoal definida no ambiente | Segue sem a regra do `~` e volta a informar o estado |
| Quatro mutações passavam nos testes | Testes novos: Python do venv por link, `node` sem caminho e `~` na raiz e no Core |
| Lote | Documentação do Cursor, limites e decisão para o Master corrigidos acima |

| Verificação | Windows | Ubuntu (WSL) |
| --- | --- | --- |
| `check-public-paths.cjs --user <nome>`, 138 arquivos preparados | Saída 0 | Saída 2, porque a pasta pessoal lá é outra |
| `check-public-paths.test.cjs` | 37 aprovados, 1 pulado | 38 aprovados |
| `test_infra.py` | 17 aprovados, 1 pulado (link simbólico) | 18 aprovados |
| `ruff` e `validate-public-docs.cjs` | Saída 0 | Saída 0 |
| `pytest` da CI | 1362 aprovados, 1 pulado, cobertura 96,73% | 1360 aprovados, 3 pulados, cobertura 96,59% |

11 de 11 mutações novas detectadas no Ubuntu, incluídas as quatro da revisão. A do link do venv só é pega onde há links simbólicos, como no Ubuntu. As demais suítes da rodada 1 não foram repetidas: o código que elas cobrem não mudou.

### Parecer da rodada 2

**Favorável**, informado pela coordenação. Dois achados menores foram aceitos por ela como limites:

- Quando a conta e a pasta pessoal têm nomes diferentes, a mensagem do verificador mostra o nome da pasta, embora o cabeçalho do script prometa ocultá-lo.
- Sem `USERPROFILE` e `HOME` no ambiente, o `mdd doctor` ainda pode gravar caminho absoluto no estado, e `--matrix "~/x"` termina em traceback.

## CI publicada · 25/12/2026

[Node CI 51809604726](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51809604726) (11 de 11 jobs) e [MDD Python 51809604820](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51809604820) (4 de 4 jobs) verdes em `f54fa3b`, que contém `93abebb`, na primeira execução.

| Verificação na CI (aprovados / falhas / pulados) | Windows | Ubuntu |
| --- | --- | --- |
| Verificador de caminhos | 38 / 0 / 0 | 38 / 0 / 0 |
| `mcp-hub` | 288 / 0 / 0 | 286 / 0 / 2 |
| Python 3.11 | 1362 / 0 / 1 | 1359 / 0 / 4 |
| Python 3.12 | 1363 / 0 / 0 | 1360 / 0 / 3 |
| Cobertura Python | 96,73% | 96,59% |

Com os dois commits publicados, `check-public-paths.cjs --user $env:USERNAME` deu saída 0 no Windows: 3.591 arquivos rastreados, nenhuma ocorrência.

Retorno: [REP-042](../../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md).
