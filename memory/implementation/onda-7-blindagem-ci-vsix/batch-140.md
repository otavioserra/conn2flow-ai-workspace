---
id: "BATCH-140"
title: "Empacotamento do VSIX v1.2.5 da extensão VS Code"
status: "ready-for-review"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Atualizar extensão VS Code para 1.2.5, gerar conn2flow-tools-1.2.5.vsix e auditar conteúdo e testes."
summary_medium: "Atualizar extensão VS Code para 1.2.5, gerar conn2flow-tools-1.2.5.vsix e auditar conteúdo e testes.\nPacote gerado e auditado, com parecer favorável com ressalvas; falta instalar."
request: "REQ-138"
---

# BATCH-140 · Empacotamento do VSIX `v1.2.5`

[REQ-138](../../human-requests/onda-7-blindagem-ci-vsix/req-138.md) · [Guia da Onda 7](../../human-requests/onda-7-blindagem-ci-vsix/README.md). Executado em 23/12/2026 pelo Executor C, a partir de `46a2ec3`, e revisado. Commit `59f9b88`. Faltam a instalação e a homologação por Otávio.

- [x] Confirmar a base `46a2ec3`. O preflight ficou com a coordenação.
- [x] Atualizar versão para `1.2.5`, compilar `out/`, rodar suíte sob `processGuard.cjs` e gerar `conn2flow-tools-1.2.5.vsix`.
- [x] Auditar conteúdo do `.vsix` e registrar comando de instalação manual.
- [x] Revisão independente de D: favorável com ressalvas.
- [ ] Instalação e homologação por Otávio.

## O que mudou

| Arquivo em `vscode-extension/` | Mudança |
| --- | --- |
| `package.json` e `package-lock.json` | Versão `1.2.4` → `1.2.5`, nas duas posições da raiz do lock |
| `CHANGELOG.md` | "Unreleased" virou "1.2.5 — 2026-12-23". Nenhum item saiu. Entraram os nomes `project:update-all`, `project:sync-core` e `project:sync-files` e um item sobre `processGuard.cjs`, descrito como trava só de desenvolvimento |
| `out/` | Sem diferença: já correspondia ao `src/` |
| `conn2flow-tools-1.2.5.vsix` | Pacote novo. O `.gitignore` da extensão ignora `*.vsix`, então ele existe só neste computador |

`test/releasePolicy.test.cjs` cita `1.2.4` como resultado de `bumpSemver('1.2.3', 'patch')`. Não depende da versão da extensão e não foi alterado.

## Testes

`npm test` (compila e roda sob a trava): **416 testes, 414 aprovados, 0 falhas, 2 pulados**, nenhum processo recusado de forma indevida. São os mesmos números da REQ-133. Os dois pulados já existiam: a cadeia completa com o CLI do Core e o `quoteShellArg` em shells reais, que a suíte não executa.

Um build limpo do `src/`, em pasta temporária, saiu idêntico ao `out/`.

## Pacote e auditoria

Gerado com `npx @vscode/vsce@3.9.2 package --no-dependencies`, sem o `npm run package`, que subiria a versão de novo. O `vsce` não entrou nas dependências. Nada foi publicado no Marketplace nem instalado.

- **Tamanho:** 294.271 bytes, 114 arquivos.
- **SHA-256:** `cdaa9594c8776b1524189fcac5ffde422639c1a955fd189d47f3c9557ea010c1`

| Conferência | Resultado |
| --- | --- |
| Comparação com o 1.2.4 (102 arquivos) | Nenhum arquivo saiu. Entraram 12: `.js` e `.js.map` de `executableLocator`, `gitClone`, `memoryScopePolicy`, `terminalTextPolicy`, `providers/coreCli` e `providers/skillDistribution` |
| Conteúdo igual ao do repositório | `out/`, `package.json`, os dois `package.nls`, `resources/`, README, LICENSE e CHANGELOG |
| Versão | `1.2.5` no `package.json` e no manifesto do VSIX |
| Referências | `main`, ícones, as 118 chaves de tradução nos dois idiomas e os `require` internos existem. O único módulo externo é `vscode` |
| `src/`, `test/`, `scripts/`, `node_modules`, logs e temporários | Ausentes |
| Nome de usuário, pasta pessoal e padrões de segredo | Nenhum, em UTF-8, Latin-1 e UTF-16, inclusive nos 52 `.js.map` |
| Controle da auditoria | Numa cópia com nome de usuário em UTF-16, um log e um módulo a menos, os três foram detectados |
| Pacotes 1.1.7, 1.2.3 e 1.2.4 | Mesmo SHA-256 antes e depois |

## Instalação manual (Otávio)

No PowerShell:

```powershell
$ext = "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace\vscode-extension"
code --install-extension "$ext\conn2flow-tools-1.2.5.vsix" --force
code --list-extensions --show-versions | Select-String conn2flow-tools
```

Esperado: `conn2flow.conn2flow-tools@1.2.5`. Depois, em cada janela aberta do VS Code, `Ctrl+Shift+P` → **Developer: Reload Window** (Desenvolvedor: Recarregar Janela).

Para voltar à versão anterior, use a mesma variável `$ext` e recarregue as janelas:

```powershell
code --install-extension "$ext\conn2flow-tools-1.2.4.vsix" --force
```

## Riscos e pendências

- **O painel em uso continua na 1.2.4** até a instalação: nela, atualizar projeto e sincronizar o Core ainda começam com um clique.
- O pacote não foi aberto numa janela real do VS Code. Nem a instalação nem a volta ao 1.2.4 foram ensaiadas.
- Se `src/`, `package.json`, traduções, README ou CHANGELOG da extensão mudarem, o pacote precisa ser gerado e auditado de novo, com outro SHA-256.
- `README.md` e `README-PT-BR.md` da raiz ainda citam a 1.2.4, nas linhas 11 e 46 de cada um. Estão fora do escopo desta requisição.

## Revisão independente · Revisor D · 23/12/2026

**Parecer: favorável com ressalvas.** O pacote está correto e pode ser instalado. As ressalvas estão fora dele.

**Conferido pelo revisor:** 416 testes, 414 aprovados, 0 falhas e 2 pulados; build limpo idêntico ao `out/`; proteções da REQ-133 exercitadas no pacote extraído; pacotes antigos intactos.

| Achado | Efeito | Encaminhamento |
| --- | --- | --- |
| **Médio:** `tools/devtools-catalog` está preso à 1.2.4 (`test/generator.test.js:50`, `rules/classification.v1.json:3` e `src/build.js:79`) | A suíte do catálogo tinha 2 falhas com a 1.2.4 e tem 4 com a 1.2.5. `npm run check` passa de 15 para 0 ações disponíveis. Nenhuma CI cobre isso | Não corrigido nesta onda. Propor requisição própria ao Master, incluindo as 2 falhas antigas |
| **Baixo:** `README.md` e `README-PT-BR.md` da raiz citam a 1.2.4 nas linhas 11 e 46 | A linha 46 manda instalar o pacote antigo | Fora do escopo; decisão do Master |

**Por que o catálogo não foi corrigido:** o campo `reviewedFor` atesta que uma pessoa revisou a classificação dos comandos, e trocar o número sem essa revisão seria falso. A pasta também está fora do escopo. **Até a requisição própria, não regenerar o catálogo.**

O `.vsix` é ignorado pelo Git e só existe no computador de Otávio.
