---
id: "BATCH-120"
title: "Extensão VS Code e a memória ativa"
status: "ready-for-review"
date: "2026-12-21"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Unificar descoberta de escopo, atalhos e prompts da extensão em memory/ sem fallback operacional legado."
summary_medium: "Unificar descoberta de escopo, atalhos e prompts da extensão em memory/ sem fallback operacional legado.\nOnda conjunta de 21/12, revisão individual e retorno consolidado."
request: "REQ-118"
branch: "main"
category: "B"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-120 · Extensão VS Code e a memória ativa

**Parecer do Master em 22/12/2026.** Favorável com ressalvas. Repeti memoryScope, 28/28. Sem janela real ou instalação de VSIX. A [REQ-120](../../human-requests/onda-2212/req-120.md) trata clonagem, release e dois guias desatualizados. Manter em fila a seleção de bloco ativo no CURRENT, tamanho dos prompts e caminhos recusados pela política do terminal. A instalação antiga pode exigir atualização além de reinício. Homologação humana pendente.

[REQ-118](../../human-requests/infra-agentes/req-118.md) · [Onda de 21/12](../../human-requests/infra-agentes/README.md). Aprovado por Otávio em 21/12/2026. Implementado por B em 21/12/2026. Parecer de D: favorável com ressalvas. Retorno único em [REP-030](../../reports/REP-030-onda-2112-memoria-unica.md). Aguarda a homologação de Otávio.

- [x] Registrar autorização, preflight, responsável, modelo e estado inicial.
- [x] Comprovar o comportamento antes e depois em cenários isolados.
- [x] Registrar comandos, resultados, limitações e diff da frente.
- [x] Revisar, repetir testes após correções e integrar o parecer no retorno único.

## Registro inicial · 21/12/2026

- Autorização: Otávio aprovou expressamente REQ-115, REQ-118 e REQ-119 em 21/12/2026, em uma única onda. Sem commit, push, deploy ou escrita em satélites. Homologação humana.
- Preflight: `mdd req preflight` da REQ-118, saída 0, 5 links encontrados, 0 erros, 0 avisos. A ferramenta conferiu só os links; os arquivos de código citados na REQ sem crase foram conferidos à parte e existem.
- Responsável: B, Opus 5.6. Revisão independente: D, Opus 5.6.
- Canal nativo (subagente direto do Arquiteto de Execução), esforço medium solicitado. Modelo efetivo registrado por B na rodada 1.
- Estado inicial: branch main em `b33b93d`, stage vazio. `vscode-extension/` sem alterações prévias.

## Rodada 1 · B · 21/12/2026

Modelo efetivo: Opus 5.6 (`claude-opus-5-6`), informado pelo ambiente do subagente. O esforço medium foi solicitado e não é verificável por dentro. Edições iniciadas após o `BASELINE-OK` do revisor.

### Comportamento entregue

| Situação da raiz selecionada | Resultado |
| --- | --- |
| `memory/`, com ou sem `sdd/` | Só `memory/` é lida e gravada |
| Só `sdd/` | Aviso com a raiz e `--migrate-sdd`, sem leitura nem escrita. Vale também para "Inicializar MDD neste Projeto" |
| Nenhuma | Aviso para usar "Inicializar MDD neste Projeto", sem escrita |
| Projeto escolhido fora do workspace | Aviso de escopo indisponível, preferência preservada, nenhum outro projeto assumido |

- A raiz é escolhida primeiro e o estado é avaliado depois (`src/memoryScopePolicy.ts`, novo). Projetos sem `memory/` continuam na lista de escopos.
- Escopo apenas inferido cede lugar à pasta aberta. Antes, um projeto aberto sozinho caía no Core vizinho.
- Pastas abertas fora do `environment.json` viram escopo `folder:<nome>`, valor novo e aditivo em `conn2flow.sdd.scopeId`. Sem ele, quem gravou `core` em um workspace sem Core ficaria sem saída.
- A requisição ativa vem do destino do link, com subpasta, `%20`, `file:///` e `<...>`. Links antigos para `sdd/` do próprio projeto são lidos em `memory/`. Ponteiro ausente, quebrado, externo, só em histórico ou homônimo sem pasta usa o próprio `CURRENT.md`.
- Com várias REQs no primeiro bloco que contém requisições, prompt e barra citam todas e nenhuma é escolhida (decisão do coordenador).
- Sem `CURRENT.md`, o prompt e o início do agente param e informam o caminho esperado. A mensagem antiga exibia `{currentPath}` sem interpolar.
- Navegadores listam pastas temáticas, sem `archive/`.
- Gardening numera considerando subpastas e arquivo, usa a skill `mdd-memory-gardening`, não cria pasta com memória saudável e acrescenta o ponteiro no topo sem alterar o texto do `CURRENT.md`.
- O MDD Client não assume mais a matriz quando o escopo não tem `memory/`.

### Provas

| Comando em `vscode-extension/` | Antes | Depois |
| --- | --- | --- |
| `npm test` (compila com `tsc` e roda a suíte) | 172/172 | 192/192 |
| `node --test test/memoryScope.test.cjs` | 21 testes, 18 falhas | 21/21 |

O "antes" rodou os testes novos sobre o `out/` compilado do código anterior. Os três que já passavam são proteção contra regressão: ambas as árvores, link antigo para `sdd/` e gravação de modos. Um deles cobre a precedência de `memory/`, que já existia. Os testes executam os providers e os comandos registrados por `activate()`, com `vscode` simulado, processos bloqueados e pastas temporárias com espaço no nome, removidas ao final.

Leitura dos `CURRENT.md` reais, sem escrita: matriz indica REQ-115, REQ-118 e REQ-119; transformamp resolve um link `file:///` antigo de `sdd/` para `memory/`; Home e App resolvem uma requisição; Nexus não tem `CURRENT.md`.

Testes que travavam o legado, atualizados porque a CR-002 R2 retirou o fallback: `mddHubPolicy` (exigia `'sdd'` no gerenciador de escopo e agora proíbe caminhos `sdd/` em `extension.ts`, `agentPromptPolicy.ts` e providers), `repositoryLocator` (testava candidatos `sdd/`), `agentPromptPolicy` (fixture), `mddBacklog` (caso `sdd`, daí 172 + 21 - 1 = 192) e `mddConflictUi` (dublê do novo método).

### Referências a sdd que permanecem

| Tipo | Onde | Motivo |
| --- | --- | --- |
| Detecção, sem leitura de conteúdo | `memoryScopePolicy.ts`, `LEGACY_DIRECTORY` | Orientar migração e redirecionar links antigos para `memory/` |
| Prefixo lógico aceito | `memoryScopePolicy.ts`, `SCOPED_PREFIX` | `sdd/x` recebido resolve em `memory/x` |
| Identificadores públicos | comandos `conn2flow.sdd.*`, `conn2flow.docs.openSddGuide`, `conn2flow.sdd.scopeId`, chaves de `workspaceState`, seção `sdd` da árvore | Compatibilidade e preferências |
| Chaves de tradução e nomes internos | `sdd.*`, `{sddRoot}`, `SddScopeManager`, `SddBrowserManager`, `SddViewModeManager` | Nomes históricos, sem caminho |
| Texto de orientação e histórico | mensagens de migração, README, CHANGELOG | Transição |

Leituras ou escritas ativas em `sdd/`: nenhuma encontrada.

### Diff, limites e pendências

- `out/` é rastreado pelo git: foi recompilado por `npm test` e acompanha o diff. Quatro arquivos novos precisam entrar no commit futuro: `src/memoryScopePolicy.ts`, `out/memoryScopePolicy.js`, `out/memoryScopePolicy.js.map` e `test/memoryScope.test.cjs`.
- `package.json` sem alteração. Versão 1.2.4 mantida, nenhum VSIX gerado. O CHANGELOG recebeu a seção "Unreleased".
- Não exercitado: janela real do VS Code e pré-visualização do Markdown Preview Enhanced.
- Core, Site e Lumix listam dezenas de REQs no primeiro bloco do `CURRENT.md`. Neles a barra mostra as cinco primeiras e o total restante, e o prompt entrega o `CURRENT.md`. Um bloco curto no topo devolve o ponteiro único.
- "Bloco do topo" é o trecho entre títulos onde aparece a primeira REQ. Títulos e linhas com "histórico" ou "anterior" são ignorados. Um bloco concluído sem essas palavras ainda conta como ativo.
- Textos fixos em português que já existiam em `selectScope`, no template de gardening e nos rótulos de escopo não foram traduzidos, por estarem fora dos três itens.
- Fora do território de B e ainda descrevendo o fallback `sdd/`: linha 48 de `docs/pt-br/GUIA-PAINEL-DEV-TOOLS-VSCODE.md` e de `docs/en/VSCODE-DEV-TOOLS-PANEL-GUIDE.md`.

## Revisão de D · rodada 1 · 21/12/2026

Resultado: correção necessária. Sem perda de cobertura, `out/` igual à compilação, 479 chaves por idioma sem faltas. Suíte em cópia: 192 testes, 189 aprovados, 0 falhas e 3 pulados por dependerem de `.venv-mdd` e do Core.

1. Médio, regressão da rodada 1: ponteiros do `CURRENT.md` chegavam ao comando `claude "..."` e executavam código no PowerShell e no Bash.
2. Baixo: REQs de outro repositório apareciam na barra com o caminho inteiro.
3. Baixo: `folder:<nome>` podia passar para uma pasta homônima.

## Rodada 2 · B · 21/12/2026

1. **Comando do agente.** O terminal recebe só textos do catálogo, rótulos `REQ-n` ou nome de arquivo validado, `CURRENT.md` e caminhos aprovados por lista restrita (`src/terminalTextPolicy.ts`, novo). Ponteiro único fora da lista vira rótulo. Raiz fora da lista não inicia o agente e orienta a copiar o prompt. Não há escape por shell.
2. **Demais textos enviados ao terminal.**
   - Corrigidos, anteriores à REQ-118: subcomandos do `c2f` com identificador vindo do `environment.json`, caminho do script PowerShell e pasta do `git clone`.
   - Conferidos sem mudança: a conexão da VM já valida usuário, host, porta e caminho, e os logs do Docker são textos fixos. Ações personalizadas do `actions.json` são comandos do usuário por definição, com workspace confiável e confirmação.
   - Release: a mensagem digitada pelo operador passa por `quoteShellArg` (`src/releasePolicy.ts`), sem mudança neste lote. Ver a pendência pré-existente no parecer de D.
3. **Barra.** Mostra rótulos curtos, com `REQ-191 ×2` para homônimas. O prompt copiado mantém o caminho das externas e homônimas.
4. **Escopo de pasta.** O valor passou a `folder:<nome>#<hash do caminho>`, sem gravar o caminho da máquina. Pasta homônima em outro local fica indisponível até nova escolha.

| Comando em `vscode-extension/` | Código da rodada 1 | Rodada 2 |
| --- | --- | --- |
| `node --test test/memoryScope.test.cjs` | 28 testes, 6 falhas | 28/28 |
| `npm test` (compilação e suíte) | 192/192, sem os 7 testes novos | 199/199 |

Os testes cobrem `$()`, crase, aspas, `;`, `&`, `|`, `%` e quebra de linha, com uma ou várias REQs, em `claude` e `npx`, verificando o texto enviado. O sétimo teste novo já passava e garante que pastas com espaço e acento continuem identificadas.

Arquivos novos da entrega, agora sete: `src/memoryScopePolicy.ts`, `src/terminalTextPolicy.ts`, os quatro correspondentes em `out/` (`.js` e `.js.map`) e `test/memoryScope.test.cjs`. `package.json` e versão intactos, nenhum VSIX gerado.

Limitações:

- Um bloco `COMPLETED` no topo do `CURRENT.md` ainda conta como ativo. Caso real na Home.
- O `CURRENT.md` do Core tem 208 REQs no primeiro bloco e gera um prompt de 82 KB. A barra mostra cinco e o total restante.
- Pastas com caracteres fora da lista (`&`, `'`, `$`, `#`, `+`, `,`, `@` e outros) não iniciam o agente pelo terminal. A cópia do prompt continua disponível.
- B verificou os textos com terminal simulado. D repetiu a prova em PowerShell 5.1 e Git Bash reais. Falta o teste em uma janela real do VS Code.

## Parecer de D · rodada 2 · 21/12/2026

**Favorável com ressalvas.** Injeção corrigida, sem novo defeito da entrega.

- Injeção: 17 payloads em 4 formas, 68 comandos em PowerShell 5.1 e Git Bash reais, com eco no lugar de `claude`. Nenhum payload executou.
- Comandos `c2f`: 112 legítimos aceitos.
- `out/` igual à compilação e 481 chaves por idioma.
- Suíte em cópia: 199 testes, 196 aprovados, 0 falhas e 3 pulados, porque `.venv-mdd` e o Core não existem na cópia. Teste focado: 28/28.

Ressalvas:

- Bloco `COMPLETED` no topo do `CURRENT.md` conta como ativo.
- Prompt de 82 KB no Core.
- Pastas com `&`, `'`, `$`, `#`, `+`, `,` ou `@` não iniciam o agente pelo terminal.
- Sem teste em janela real do VS Code.
- Linha 48 dos dois guias do painel em `docs/` ainda sem responsável.

Pré-existentes, para decisão do Master, não corrigidos neste lote:

- Médio · `src/providers/projectsManager.ts:640-646`: clonar repositórios pelo PowerShell termina com código 0 sem chamar o git, porque o shell externo expande `$ErrorActionPreference`. No Git Bash o git é chamado, mas o comando termina com 1.
- Baixo · `src/releasePolicy.ts:312-316`: apóstrofo tipográfico na mensagem de release escapa das aspas no PowerShell.
