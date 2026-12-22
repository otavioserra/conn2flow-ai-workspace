---
id: "BATCH-117"
title: "MCP Hub · Registro de sessões em memory/"
status: "ready-for-review"
date: "2026-12-15"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Impedir que log_session_event recrie sdd/ e comprovar a continuidade das sessões na memória ativa."
summary_medium: "Correção isolada do caminho de escrita, descrição MCP e teste do artefato compilado.\nSem migração real, publicação ou mudança de roteamento entre projetos."
request: "REQ-115"
category: "B"
branch: "main"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-117 · Sessões do MCP Hub

**Parecer do Master em 22/12/2026.** Favorável com ressalvas ao escopo local. Repeti os 13 testes de sessionTimeline no compilado, todos passaram. O caminho relativo a /app/dist/tools resulta em / no Docker, mas o Compose monta a matriz em /workspace/conn2flow-ai-workspace. Diagnóstico por inspeção, sem executar contêiner. Corrigir na [REQ-121](../../human-requests/onda-2212/req-121.md). Registrar separadamente a intermitência de flow108c. Homologação humana pendente.

[REQ-115](../../human-requests/infra-agentes/req-115.md). Aprovado por Otávio em 21/12/2026. Implementação concluída, com parecer final favorável com ressalvas de D. Retorno único em [REP-030](../../reports/REP-030-onda-2112-memoria-unica.md). Aguarda a homologação de Otávio.

- [x] Registrar autorização, preflight, responsáveis, canal e estado inicial.
- [x] Demonstrar em raiz temporária a falha do compilado anterior.
- [x] Registrar provas de preservação, isolamento, contrato de retorno e raiz padrão.
- [x] Conferir build, testes focados, suíte completa, diff e revisão cruzada.
- [x] Devolver relatório único, pendências e eventuais limitações ao Master.

## Registro inicial · 21/12/2026

- Autorização: Otávio aprovou expressamente REQ-115, REQ-118 e REQ-119 em 21/12/2026, em uma única onda. Sem commit, push, deploy ou escrita em satélites. Homologação humana.
- Preflight: `mdd req preflight` da REQ-115, saída 0, 5 links encontrados, 0 erros, 0 avisos. A ferramenta conferiu só os links; os arquivos de código citados na REQ sem crase foram conferidos à parte e existem.
- Responsável: A, Opus 5.6. Revisão independente: D, Opus 5.6.
- Canal nativo (subagente direto do Arquiteto de Execução), esforço medium solicitado. Modelo informado pelo ambiente de A: `claude-opus-5-6`; o esforço efetivo não é verificável por A.
- Estado inicial: branch main em `b33b93d`, stage vazio. `mcp-hub/` já tinha 11 arquivos rastreados modificados (incluindo `src/server.ts` e `dist/`) e novos arquivos de outros trabalhos, a preservar. `logSessionEvent.ts` e `sessionTimeline.test.cjs` sem alteração prévia.

## Rodada 1 · implementação · 21/12/2026

**Alterados em `mcp-hub/`:** `src/tools/logSessionEvent.ts`, `src/server.ts` (só a descrição da tool), `README.md`, `test/sessionTimeline.test.cjs` e, pela compilação oficial, `dist/server.js`, `dist/tools/logSessionEvent.js` e `dist/tools/logSessionEvent.d.ts`.

**Comportamento**

| Estado da raiz | Antes | Depois |
| --- | --- | --- |
| `memory/` | criava `sdd/sessions/` | grava em `memory/sessions/` |
| `memory/` e `sdd/` | gravava em `sdd/` | grava só em `memory/`, `sdd/` intacta |
| só `sdd/` | gravava em `sdd/` | erro que pede migração, sem escrita |
| nenhuma | criava `sdd/` | erro que pede inicialização, sem escrita |

- Link simbólico, junção ou hard link em `memory/`, `sessions/` ou no arquivo da sessão é recusado, mesmo quando aponta para dentro da raiz (`memory/` ligada a `sdd/` reviveria a árvore legada).
- O arquivo é criado em modo exclusivo, com cabeçalho e evento juntos. Sessão migrada ou concorrente é continuada. Se o arquivo antigo não termina em quebra de linha, a separação é acrescentada sem mudar os bytes anteriores.
- Entradas, validações e campos do retorno não mudaram; só o valor de `sessionFile`.

**Verificações (Node 24.21.0, Windows)**

| Verificação | Resultado |
| --- | --- |
| Compilado anterior em raiz temporária com `memory/` | gravou `sdd/sessions/batch-901-stream.md` (falha reproduzida) |
| Testes novos contra o compilado anterior, em cópia isolada | 12 testes, 1 aprovado, 11 falhas |
| `npm run build` | saída 0 |
| `node --test test/sessionTimeline.test.cjs` | 12/12 |
| Repetição do teste focado (inclui 8 processos simultâneos) | 15 rodadas, 0 falhas, antes da troca do teste pulado por junção |
| Suíte completa antes (`node --test`, sem compilar) | 119 testes, 116 aprovados, 0 falhas, 3 pulados |
| Suíte completa depois (`npm test`) | 130 testes, 127 aprovados, 0 falhas, 3 pulados |

- Os 3 pulados são os mesmos antes e depois (`boardQuery.realCli`, dependem de `C2F_BOARD_REAL_CLI=1`).
- O `dist` anterior era idêntico à compilação do `src` anterior. O delta do novo `dist` são só os três arquivos listados.
- SHA-256 de `memory/sessions`, `tasks/`, `completions/`, `mcp-hub/tasks`, `mcp-hub/completions` e da fila `batch-107-hub-queue` iguais antes e depois. Nenhuma pasta `sdd/` nova na matriz.

**Raiz padrão.** Resolve para o workspace que contém o Hub. O teste copia o `dist` para uma raiz descartável, chama o servidor stdio com outro `cwd` e confirma a gravação na raiz do Hub. No repositório, a raiz calculada é a própria matriz, igual à configurada em `.mcp.json`, `.vscode/mcp.json`, `.cursor/mcp.json` e no Codex.

**Limites e pendências**

- Docker: o Hub fica em `/app/dist`, a raiz calculada é `/` e diverge do workspace montado em `/workspace/conn2flow-ai-workspace`. Conclusão por cálculo do caminho e leitura do Dockerfile e do compose; o contêiner não foi executado. Antes gravava em `/sdd` dentro do contêiner; agora deve responder com o erro de inicialização. Documentado no README e devolvido ao Master, sem ampliar escopo.
- Instâncias do Hub já abertas mantêm o código antigo em memória e ainda podem criar `sdd/` até serem reiniciadas.
- A recusa de links não cobre troca maliciosa do caminho entre a checagem e a gravação.
- Testado só no Windows. Link simbólico de arquivo exige privilégio no Windows; o teste usa junção no mesmo ponto. O WSL não tem Node.
- Fim de linha: o evento novo entra em LF mesmo quando a sessão migrada usa CRLF. O histórico não muda, mas o arquivo fica misto. Resolvido na rodada 2.

**Documentação da ferramenta.** A pedido do Arquiteto de Execução, `memory/sessions/README.md` passou de `sdd/sessions/` para `memory/sessions/` no título, única ocorrência do caminho. O arquivo não tinha alteração prévia; BOM e fins de linha preservados.

## Parecer de D · rodada 1 · 21/12/2026

Transcrito do repasse do Arquiteto de Execução. **Favorável com ressalvas, nenhum defeito bloqueante.** Suíte: 130 testes, 127 aprovados, 0 falhas, 3 pulados. Concorrência com 24 processos sem perda de eventos. `dist` idêntico à compilação do fonte.

Ressalvas: raiz padrão no Docker, reinício dos Hubs abertos e link simbólico de arquivo não testado por falta de privilégio.

## Rodada 2 · fim de linha e raiz por junção · 21/12/2026

- O evento novo segue o fim de linha do arquivo existente. A primeira quebra de linha decide, inclusive em arquivo misto. Os bytes anteriores não mudam.
- Testes: seis históricos (LF e CRLF, com e sem quebra final, e dois mistos) comparados por conteúdo exato; raiz com espaço e acento alcançada por junção, que é aceita.
- Alterados: `mcp-hub/src/tools/logSessionEvent.ts`, `mcp-hub/test/sessionTimeline.test.cjs`, `mcp-hub/README.md` e, pela compilação, `mcp-hub/dist/tools/logSessionEvent.js`.

| Verificação | Resultado |
| --- | --- |
| Testes novos contra o `dist` da rodada 1 | 13 testes, 12 aprovados, 1 falha (fim de linha) |
| Testes novos contra o `dist` original | 13 testes, 1 aprovado, 12 falhas |
| `npm run build` | saída 0 |
| Teste focado | 13/13; 15 repetições sem falha |
| Suíte completa (`npm test`) | 131 testes, 128 aprovados, 0 falhas, os mesmos 3 pulados |
| `dist` | idêntico à compilação do fonte; delta da rodada só em `logSessionEvent.js` |
| Dados reais (sessões, filas e recibos) | SHA-256 iguais antes e depois da rodada; nenhuma `sdd/` nova |

- [x] Revisão de D da rodada 2.

## Parecer final de D · rodada 2 · 21/12/2026

Transcrito do repasse do Arquiteto de Execução. **Favorável com ressalvas, sem defeito da entrega.**

- Delta só nos quatro arquivos declarados e `dist` idêntico à compilação do fonte.
- 11 históricos com fins de linha variados preservados. Concorrência com 24 processos sem perda.
- Teste focado 13/13. Suíte completa em 9 execuções: 8 com 128 aprovados, 0 falhas e 3 pulados; a primeira teve 1 falha em `mcp-hub/test/flow108c.test.cjs:81`.

**Pendência do fluxo 108C, fora desta REQ.** Essa falha é intermitente e já ocorria no código inicial: sob carga, D mediu 3 falhas em 190 execuções no código inicial e 7 em 190 no atual. O teste não carrega `logSessionEvent`. Não foi corrigida aqui.

**Ressalvas mantidas**

- Docker: a raiz calculada é `/`, diferente do workspace montado.
- Hubs já abertos precisam ser reiniciados para usar o código novo.
- Link simbólico de arquivo não testado, por falta de privilégio no Windows.
