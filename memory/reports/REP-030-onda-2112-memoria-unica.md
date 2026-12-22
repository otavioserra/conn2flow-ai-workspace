---
id: "REP-030"
title: "Onda de 21/12/2026 · Memória única no Hub, na extensão e no sync reverso"
status: "ready-for-review"
date: "2026-12-21"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "REQ-115, REQ-118 e REQ-119 concluídas: Hub, extensão e sync reverso usam só memory/. Três pareceres favoráveis com ressalvas."
summary_medium: "Retorno único do Arquiteto de Execução ao Master sobre REQ-115, REQ-118 e REQ-119.\nSem commit, push, deploy ou escrita em satélites. Homologação de Otávio."
request: "REQ-115, REQ-118, REQ-119"
batch: "BATCH-117, BATCH-120, BATCH-121"
---

# REP-030 · Retorno da onda de 21/12/2026 ao Arquiteto Master

[Guia da onda](../human-requests/infra-agentes/README.md) · [BATCH-117](../implementation/infra-agentes/batch-117.md) · [BATCH-120](../implementation/infra-agentes/batch-120.md) · [BATCH-121](../implementation/infra-agentes/batch-121.md) · onda anterior: [REP-029](REP-029-batch116-memoria-unica-instaladores.md)

conn2flow-ai-workspace, `main`, dupla supervisionada, categoria B. Otávio aprovou as três requisições em 21/12/2026. Os três preflights saíram com código 0. Os detalhes ficam nos lotes.

## 1. Resultado e decisões

O Hub, a extensão do VS Code e o sync reverso deixaram de ler ou gravar em `sdd/`. Com isso saem três dependências listadas no REP-029: itens 1, 2 e 4.

| Requisição | Entrega | Parecer de D |
| --- | --- | --- |
| REQ-115 · Hub | Concluída, 2 rodadas | Favorável com ressalvas |
| REQ-118 · Extensão | Concluída, 2 rodadas | Favorável com ressalvas |
| REQ-119 · Sync reverso | Concluída, 2 rodadas | Favorável com ressalvas |

O Master precisa decidir:

1. **Alcance do sync reverso (REQ-119).** Arquivo que só existe no satélite é listado e não é copiado. A seção 3 da [SPEC](../SPEC.md) diz que o sync "puxa modificações de prompts, agentes e skills". O coordenador entendeu "modificações" como mudanças em arquivos que o template já tem. Confirma essa leitura?
2. **Raiz do Hub no Docker.** A ferramenta de sessões deve recusar gravação no contêiner. Corrigir a raiz ou manter como limite?
3. **Defeitos pré-existentes (seção 4).** Quais entram na próxima onda? O de maior impacto é a clonagem de repositórios pelo PowerShell.

## 2. Por requisição

### REQ-115 · Sessões do Hub

**Entregue.** `log_session_event` grava só em `memory/sessions/`. Com só `sdd/`, pede migração; sem nenhuma das duas, pede inicialização. Nos dois casos nada é escrito. Links e junções dentro da raiz são recusados, e sessões migradas são continuadas sem alterar o histórico. O esquema de entrada não mudou.

| Evidência | Antes | Depois |
| --- | --- | --- |
| Raiz temporária com `memory/` | criava `sdd/sessions/` | grava em `memory/sessions/` |
| Teste focado da versão final | 1 de 13 aprovado | 13/13 |
| Suíte do Hub | 119 testes, 116 aprovados, 3 pulados | 131 testes, 128 aprovados, 3 pulados |

Os hashes das sessões, filas e recibos reais não mudaram durante os testes. D confirmou o `dist` idêntico à compilação e 24 processos simultâneos sem perda.

**Ressalvas.**

- No Docker, a raiz calculada é `/`, e não o workspace montado. A conclusão vem da leitura da configuração; o contêiner não foi executado.
- Hubs já abertos usam o código antigo até serem reiniciados.
- Link simbólico de arquivo não foi testado, por falta de privilégio no Windows.

### REQ-118 · Extensão VS Code

**Entregue.** Escopo, atalhos, prompts, handoffs e manutenção usam só `memory/` da raiz selecionada, sem trocar de projeto em silêncio. Identificadores públicos e preferências foram mantidos. Versão 1.2.4 e nenhum VSIX gerado.

| Evidência | Antes | Depois |
| --- | --- | --- |
| Teste focado, rodada 1 | 21 testes, 18 falhas | 21/21 |
| Teste focado, rodada 2 | 28 testes, 6 falhas no código da rodada 1 | 28/28 |
| Suíte da extensão | 172/172 | 199/199 |

D repetiu a prova de injeção com 68 comandos em PowerShell 5.1 e Git Bash reais, e nenhum payload executou.

**Ressalvas.**

- Falta testar em uma janela real do VS Code.
- Pastas com `&`, `'`, `$`, `#`, `+`, `,` ou `@` no caminho não iniciam o agente pelo terminal. Copiar o prompt continua funcionando.
- Dois limites vêm da forma dos `CURRENT.md`: bloco concluído no topo e arquivo grande demais (seção 4).

### REQ-119 · Sync reverso

**Entregue.** Shell e PowerShell reconhecem `mdd-workflow`, não dependem mais de `sdd/scripts/hooks` e diagnosticam legado isolado sem usá-lo como fonte. `.github/hooks` já cobria a subpasta `scripts`, sem regra nova.

| Evidência | Antes | Depois |
| --- | --- | --- |
| Teste do sync, rodada 1 | 346 verificações, 122 falhas (só PT) | 692 verificações, 0 falhas (PT e EN) |
| Teste do sync, rodada 2 | os 6 casos novos falham no código da rodada 1 (só PT) | 1000 verificações, 0 falhas (PT e EN) |
| Sincronizar o template com ele mesmo, kits de spec em PT | alterava 30 arquivos no Shell e 79 ou 84 no PowerShell | nenhum arquivo alterado |
| Regressão dos instaladores | não medida no lote | 112 de matriz e 436 complementares aprovados, nenhum pulado |

**Decisões do coordenador, para confirmação.**

- **Encoding e fim de linha.** A preservação de UTF-8, BOM e fim de linha entrou no escopo. Sem ela, o sync alterava arquivos sem nenhuma mudança real, como mostra a tabela.
- **Arquivos só do satélite.** São listados como `Skipped` e não copiados, para não importar personalizações e skills locais. A consequência é que um arquivo novo, inclusive uma subskill nova, precisa entrar antes no template. É a decisão 1 da seção 1.

Na rodada 1, os complementares somaram 188 porque o teste roda 3 kits por padrão. Com `--comp-kits all`, roda os 7 e chega aos 436 do REP-029.

D rodou 53 cenários próprios em 236 execuções, sem falha de paridade, idempotência ou preservação do satélite. Não repetiu a regressão dos instaladores nem a checagem de regras dos agentes; valem as execuções de C.

**Ressalvas.**

- PowerShell 7, Linux, macOS e link simbólico de arquivo não foram testados. Codex, Cursor e Gemini seguem sem suporte no sync reverso.
- Personalização feita em arquivo que o template já tem volta junto. Revisar o diff antes de aceitar continua necessário.
- O PowerShell 5.1 não vê caminhos acima de 260 caracteres. Se isso esconder os perfis do template, o sync para sem escrever. Qualquer outro arquivo nessa faixa é só omitido, com código 0.
- Sem `iconv`, o Shell grava um arquivo fora de UTF-8 que o PowerShell pula. Nenhum dos dois o corrompe.

## 3. Defeitos encontrados na revisão interna e corrigidos

- **REQ-118, rodada 1, médio, introduzido na onda.** Ponteiros do `CURRENT.md` chegavam ao comando `claude "..."` e podiam executar código no PowerShell e no Bash. Na rodada 2, o terminal passou a receber só textos validados por lista restrita. B também corrigiu envios semelhantes que já existiam.
- **REQ-118, rodada 1, baixos.** A barra mostrava caminhos inteiros de REQs externas, e o escopo de pasta podia passar para outra pasta com o mesmo nome.
- **REQ-115, rodada 1.** Evento novo entrava em LF numa sessão migrada com CRLF, deixando o arquivo misto. O histórico não era alterado. O código anterior à onda já gravava só em LF; a rodada 1 manteve o comportamento e a rodada 2 o corrigiu.

- **REQ-119, M1, médio, anterior à onda.** Com prefixos diferentes, um perfil antigo `sdd-*` sobrescrevia o `mdd-*` atual, com saída 0. Agora o perfil atual sempre vence.
- **REQ-119, M2, médio.** Com os perfis do template invisíveis, como em caminho de 262 caracteres, o sync tratava o template como legado e gravava errado com saída 0. Agora para sem escrever.
- **REQ-119, baixos.** Arquivo fora de UTF-8 podia sair corrompido pelo PowerShell, e o detector de hook legado diferenciava maiúsculas.

Não há regressão aberta conhecida nas três requisições.

## 4. Pré-existentes não corrigidos

| Item | Gravidade ou efeito |
| --- | --- |
| Clonar repositórios pelo PowerShell (`vscode-extension/src/providers/projectsManager.ts:640-646`) | Médio. Termina com código 0 sem chamar o git. No Git Bash o git é chamado, mas o comando termina com 1. |
| Apóstrofo tipográfico na mensagem de release (`vscode-extension/src/releasePolicy.ts:312-316`) | Baixo. Escapa das aspas no PowerShell. |
| Falha intermitente em `mcp-hub/test/flow108c.test.cjs:81` | Sob carga, 3 falhas em 190 no código inicial e 7 em 190 no atual. Já existia, e o teste não usa o código alterado. A amostra não descarta mudança de frequência. |
| Raiz do Hub no Docker | O cálculo da raiz já era esse. Antes, gravava em `/sdd` dentro do contêiner; agora deve recusar. |
| Bloco `COMPLETED` no topo do `CURRENT.md` | A extensão o trata como ativo. Caso real na Home. |
| `CURRENT.md` do Core com 82 KB | O primeiro bloco tem 208 REQs, e o prompt gerado leva o arquivo todo. |
| Linha 48 de [GUIA-PAINEL-DEV-TOOLS-VSCODE](../../docs/pt-br/GUIA-PAINEL-DEV-TOOLS-VSCODE.md) e de [VSCODE-DEV-TOOLS-PANEL-GUIDE](../../docs/en/VSCODE-DEV-TOOLS-PANEL-GUIDE.md) | Ficou incorreta com a REQ-118: ainda descreve o fallback para `sdd/`. Estava fora do território das frentes. |

## 5. Dificuldades e aprendizados

- **Suíte verde não bastou.** A injeção de comando passou por 192 testes aprovados e só apareceu na revisão independente. Texto vindo de arquivo e enviado ao terminal precisa de lista restrita e de prova em shell real.
- **Provar o "antes" deu valor aos testes.** As três frentes rodaram os testes novos contra o código anterior e viram as falhas esperadas.
- **Gravação concorrente.** Criar o arquivo em modo exclusivo não basta se o criador não usar também o modo de acréscimo: outro processo pode escrever no intervalo e ter o texto sobrescrito.
- **Encoding.** Ferramentas de shell mudam BOM e fim de linha sem avisar. Sincronizar um template com ele mesmo expõe o problema.
- **Limite do preflight.** O `mdd req preflight` conferiu só os links. Os caminhos de código citados sem crase precisaram de conferência manual.
- **Windows.** Junções permitem testar a recusa de links sem privilégio de administrador.

## 6. Recomendações para a próxima onda

1. Corrigir a clonagem pelo PowerShell e o apóstrofo do release em uma REQ curta da extensão, com prova em shell real.
2. Corrigir a linha 48 dos dois guias do painel.
3. Tratar as dependências restantes do REP-029: três skills canônicas e o agente `.gemini/agents/c2f_reviewer.json`, que ainda citam `sdd/`. O boilerplate legado fica por último, com autorização de retirada (DEC-136).
4. Enxugar o topo dos `CURRENT.md` do Core e da Home. É ajuste de conteúdo e depende da autorização de cada projeto.
5. Investigar a intermitência do fluxo 108C com uma amostra maior.
6. Definir a raiz do Hub no Docker, se o contêiner for usado.
7. Escrever caminhos de código entre crases nas próximas REQs e confirmar que o preflight os confere.

## 7. Fechamento

**Integridade conferida por D.** HEAD em `b33b93d` e stage vazio. Os 1.421 hashes de `templates/` são iguais aos do início. Nenhum arquivo foi removido, nenhuma `sdd/` nova surgiu e as 15 deleções anteriores à onda continuam como estavam.

**Ações de Otávio**

- Reiniciar o VS Code e os clientes com o Hub aberto. Até lá, uma chamada a `log_session_event` ainda pode recriar `sdd/`.
- Homologar ou devolver cada requisição.

**Commit futuro.** Nada foi commitado. Arquivos de código novos, fáceis de esquecer:

- em `vscode-extension/`: `src/memoryScopePolicy.ts`, `src/terminalTextPolicy.ts`, `out/memoryScopePolicy.js`, `out/memoryScopePolicy.js.map`, `out/terminalTextPolicy.js`, `out/terminalTextPolicy.js.map` e `test/memoryScope.test.cjs`;
- `scripts/tests/check-sync-back.cjs`.

Também estão fora do git este relatório, o guia da onda, as três REQs e os três lotes.

**Atenção aos hunks.** `mcp-hub/src/server.ts`, `mcp-hub/dist/server.js`, `mcp-hub/README.md` e os dois scripts de sync já tinham alterações de outros lotes antes da onda. O commit precisa separar os trechos ou seguir a ordem dos lotes.

**Coordenação.** A (REQ-115), B (REQ-118) e D (revisão) em Opus 5.6; C (REQ-119) em Sonnet 5.6. Subagentes nativos, sem recursão, com um responsável por arquivo. O esforço médio foi solicitado e não é verificável por dentro do subagente.
