---
id: "REP-038"
title: "Inventário de completions/ e memory/raw/ para decisão de Otávio"
status: "ready-for-review"
date: "2026-12-23"
author: "executor"
target_repo: "conn2flow-ai-workspace"
summary_short: "805 arquivos inventariados em blocos para confirmação nominal: recomenda-se retirar 384 do índice e manter 421. Nada foi removido."
summary_medium: "Inventário dos 179 arquivos de completions/ e dos 626 de memory/raw/, separados em blocos para confirmação nominal (DEC-136).\nRecomenda retirar 384 do índice do Git, com síntese onde houver link, e manter 421.\nNada foi removido; a decisão é de Otávio."
request: "REQ-141"
batch: "BATCH-143"
---

# Inventário de `completions/` e `memory/raw/` para decisão

Projeto conn2flow-ai-workspace, commit examinado `81618d5`, 23/12/2026. Links: [REQ-141](../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/req-141.md) · [lote 143](../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-143.md) · [FEAT-042](../backlog/FEAT-042-evidencias-pesadas-completions-repo-publico.md) · [FEAT-039](../backlog/FEAT-039-limpeza-desrastreamento-memory-raw-git.md)

## 1. Decisão pedida a Otávio

**Quais blocos podem sair do repositório público?** Recomendo retirar A1, A2, A3, A4a, B1, B2a, B3a e B3c (384 arquivos, 17,9 MB) e manter os demais (421 arquivos, 2,1 MB). Nada foi removido até aqui: pela DEC-136, só sai o bloco que você confirmar pelo nome.

**Os arquivos seguem públicos até a decisão ser executada e, depois dela, continuam acessíveis no histórico do Git.**

Para aceitar a recomendação inteira, basta responder: **"Confirmo a retirada dos blocos A1, A2, A3, A4a, B1, B2a, B3a e B3c do REP-038."** Para aceitar parte, cite só os blocos desejados.

| Bloco | O que é | Arquivos | Bytes | Recomendação |
| --- | --- | ---: | ---: | --- |
| **A1** | `completions/BATCH-079-worktree-audit.json` | 1 | 10.776.592 | **DESRASTREAR COM SÍNTESE** |
| **A2** | `completions/BATCH-078-css-audit.json` | 1 | 1.934.012 | **DESRASTREAR COM SÍNTESE** |
| **A3** | Outros dumps de `completions/` que descrevem projetos privados | 12 | 715.395 | **DESRASTREAR COM SÍNTESE** |
| **A4a** | Recibos e planos com commits, branches, worktrees ou documentos internos de projetos privados | 19 | 217.385 | **DESRASTREAR COM SÍNTESE** |
| **A4b** | Recibos e auditorias que só citam o nome de projetos privados ou das skills deles | 30 | 407.563 | MANTER PÚBLICO |
| **A4c** | Resultados de teste com o nome da máquina | 17 | 187.280 | MANTER PÚBLICO, aceitando o risco |
| **A5** | Restante de `completions/` | 99 | 917.862 | MANTER PÚBLICO |
| **B1** | Dois manifestos de hashes de `memory/raw/`, acima de 256 KB | 2 | 1.006.497 | **DESRASTREAR COM SÍNTESE** |
| **B2a** | Logs e dados brutos com o nome de usuário da máquina | 280 | 3.548.376 | **DESRASTREAR COM SÍNTESE** |
| **B2b** | Três pareceres e um README com o nome de usuário | 4 | 58.461 | MANTER PÚBLICO, trocando só o caminho |
| **B3a** | Logs e dados brutos sem o nome de usuário, mas com nome ou caminho de projeto privado | 67 | 559.251 | **DESRASTREAR COM SÍNTESE** |
| **B3b** | Um README que cita caminhos dos kits privados | 1 | 34.761 | MANTER PÚBLICO |
| **B3c** | Dois documentos com informação interna de projetos privados | 2 | 30.688 | **DESRASTREAR COM SÍNTESE** |
| **B4** | Restante de `memory/raw/` | 270 | 615.430 | MANTER PÚBLICO |

Neste relatório, KB são 1.024 bytes e MB são 1.048.576 bytes.

Dois blocos que ficam pedem uma resposta à parte:

- **A4c, nome da máquina:** recomendo aceitar o risco. O nome não identifica pessoa nem dá acesso. A alternativa é trocar o nome nos 17 arquivos, o que altera evidências de teste e os hashes delas. Um arquivo do A4a, `BATCH-076-test-summary.json`, também o traz.
- **B2b, nome de usuário:** recomendo autorizar a troca do caminho por `%USERPROFILE%` nos 4 documentos.

Resposta pronta: **"Aceito manter o A4c como está e autorizo trocar o caminho nos 4 documentos do B2b."** Sem resposta, nada muda nesses dois blocos.

### O que a confirmação faz e o que não faz

- **Os arquivos continuam no seu computador.** A retirada usa `git rm --cached`. Em outro clone, porém, o próximo `git pull` apaga a cópia de lá.
- **O histórico continua público.** Apagar do histórico exige reescrevê-lo com push forçado, com autorização própria; não é o que se pede aqui.
- **Links quebram no GitHub.** Os documentos que apontam para um arquivo retirado recebem uma nota com o SHA-256, como foi feito com o zip do BATCH-078.
- **A execução fica para a Onda 9**, em requisição própria. Ela também precisa ignorar esses arquivos no Git e retirar as exceções A1, A2 e B1 do verificador.

## 2. Por que cada bloco

**A1.** Lista o estado de 17 worktrees, 6 delas de um projeto privado: arquivos alterados, ignorados e diferenças. Cita 4.717 caminhos que só existem em repositórios privados. O resumo atual, `BATCH-079-cleanup-summary.json`, está em A3; se os dois saírem, a síntese vai para o lote 079. Dois scripts de um lote encerrado geram ou leem o arquivo no disco: `audit-req077-worktrees.py` e `req077-finalize.py`.

**A2.** Reproduz o manifesto de CSS do `conn2flow-site`, com páginas e fontes de cada uma. A conclusão está no lote 078.

**A3.** Doze arquivos entre 2 KB e 154 KB com listas de caminhos, branches, commits, títulos de requisições ou documentos internos de projetos privados. Dez têm link em documentos de `memory/`. Os nomes estão no Anexo A.

**A4a.** Dezenove arquivos pequenos com o estado interno de projetos privados: commits, branches, worktrees, arquivos alterados ou listas de documentos. Os nomes estão no Anexo A. Treze têm link, em 25 documentos, e há duas formas de tratar:

- **Retirar com síntese (recomendo):** o mesmo tratamento do A3. Custo: uma nota em cada um dos 25 documentos, parte deles originais arquivados.
- **Trocar só os trechos:** substituir commits, branches e nomes internos por marcadores nos 19 arquivos. Os links continuam funcionando, mas os recibos deixam de ser os originais e a troca precisa de conferência arquivo a arquivo.

**A4b e A5.** São a prova pública dos lotes: recibos, testes, cobertura e auditorias das skills. O A4b só cita nomes de repositórios privados, de skills deles ou de arquivos de memória isolados. Esses nomes de repositório já aparecem em centenas de documentos daqui. Dois arquivos passam de 100 KB e podem ficar: `BATCH-077-skills-apply.json` (104.722 bytes, A4b) e `BATCH-105-coverage.json` (105.839 bytes, A5).

**A4c.** Quinze XML e dois resumos JSON, sem nenhuma informação de projeto privado.

**B1.** Hashes de todos os arquivos da árvore em duas ondas já encerradas, inclusive de 39 caminhos que só existem em projetos privados. Oito documentos têm link para eles.

**B2a.** É a exposição do nome de usuário que ainda resta em `memory/raw/`. Nove desses arquivos têm link, em sete documentos.

**B2b.** Os pareceres sustentam o REP-029, que aponta para eles. Trocar o caminho por `%USERPROFILE%` resolve sem perder o documento. Isso altera evidência bruta e também depende do seu aceite.

**B3a.** Saídas de verificação dos kits nos projetos satélites. Têm pouco valor público, e dois arquivos têm link.

**B3b e B4.** Documentos, índices e logs sem o nome de usuário. O B4 também não cita projeto privado.

**B3c.** `inventario-distribuicao.md` e `triagem-feedbacks.md`, do lote 115, trazem estado de repositórios e informação operacional interna de projetos privados. O lote 115 e o REP-028 têm link para os dois. Parte dessa informação também está em documentos de `memory/` fora das duas pastas deste inventário: retirar o B3c não os altera, e tratá-los exige um item próprio.

**Segredos.** A busca por chaves privadas, tokens de serviços conhecidos, credenciais em URL e atribuições de senha ou token não encontrou nenhum. É busca por padrão: reduz o risco, mas não prova ausência.

## 3. Conferência das contagens

As contagens da requisição batem com o commit: **179** arquivos em `completions/` e **626** em `memory/raw/`. Os subtotais somam os totais.

| Tamanho | Arquivos em `completions/` | Bytes | Arquivos em `memory/raw/` | Bytes |
| --- | ---: | ---: | ---: | ---: |
| até 10 KB | 111 | 308.532 | 493 | 961.356 |
| mais de 10 até 100 KB | 62 | 1.648.222 | 128 | 3.539.887 |
| mais de 100 até 256 KB | 4 | 488.731 | 3 | 345.724 |
| mais de 256 KB | 2 | 12.710.604 | 2 | 1.006.497 |
| **Total** | 179 | 15.156.089 | 626 | 5.853.464 |

Os seis arquivos de `completions/` acima de 100 KB são os de A1 e A2, `BATCH-078-checkout-endings.json` e `BATCH-078-worktree-inventory.json` (A3), e os dois citados em A4b e A5.

| Tipo em `completions/` | A1 | A2 | A3 | A4a | A4b | A4c | A5 | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Recibo | 0 | 0 | 1 | 10 | 13 | 2 | 40 | 66 |
| Auditoria, plano ou dump | 1 | 1 | 11 | 8 | 17 | 0 | 36 | 74 |
| Testes e cobertura | 0 | 0 | 0 | 0 | 0 | 15 | 20 | 35 |
| Script | 0 | 0 | 0 | 1 | 0 | 0 | 2 | 3 |
| Imagem | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 |

### 228 ou 284 arquivos com o nome de usuário

Os dois números estão certos e continuam atuais. Medem o mesmo padrão (`Users`, uma ou mais barras, nome) com leituras diferentes:

| Critério | Arquivos |
| --- | ---: |
| `git grep -l -E`, que lê o conteúdo como UTF-8 | 228 |
| Logs do PowerShell em UTF-16, com bytes nulos, que o `git grep` não reconhece | 56 |
| **Verificador `check-public-paths.cjs`, que lê os dois** | **284** |

Os 284 são o bloco B2: 280 em B2a e 4 em B2b. O FEAT-039 descreve a busca dos 228 como "literal", mas ela aceita qualquer barra: só com `C:/Users/<usuário>` são 64. Em `completions/` o padrão não aparece, porque a Onda 6 já o trocou.

## 4. Critérios e limites

Cada arquivo cai no primeiro bloco em que se encaixa.

- **A1 e A2:** acima de 256 KB em `completions/`.
- **A3:** 40 ou mais caminhos exclusivos de repositórios privados, ou, por leitura, lista extensa de branches, commits ou documentos internos deles.
- **A4a:** ao menos um destes sinais de repositório privado: commit, branch exclusiva, worktree, título de documento ou assunto de commit, ou cinco caminhos exclusivos que não sejam de skills e kits.
- **A4b:** só o nome do repositório ou caminhos isolados. **A4c:** o nome da máquina. **A5:** o resto.
- **B1:** acima de 256 KB. **B2:** padrão do nome de usuário. **B3:** nome de repositório privado ou caminho exclusivo. **B4:** o resto. Em B2 e B3, os documentos `.md` ficam em `b`; os que têm os sinais do A4a, em `B3c`.
- **Exclusivo:** existe em um repositório privado e não existe nos públicos. Públicos: `conn2flow`, `conn2flow-nexus` e este. Tratados como privados: `conn2flow-site`, outros quatro repositórios privados e um sem remoto no GitHub. Visibilidade conferida em 23/12/2026.
- **Varredura:** os sinais foram procurados nos 805 arquivos, contra 4.325 títulos e assuntos e todos os commits, branches e caminhos ainda presentes nos repositórios locais. Em A5, B2, B3a, B3b e B4 não apareceu nenhum.
- **Limite do critério:** nomes genéricos, como `req-001.md` em fixtures, podem coincidir e pesam para o lado da cautela. Branches já apagadas e sem registro local, ou texto parafraseado, podem escapar.
- **Fora do inventário:** arquivos não rastreados de `memory/raw/`, que nunca foram públicos, e o conteúdo do histórico.
- Já há links para logs não rastreados da onda `onda-2212-r3`, quebrados no GitHub antes deste inventário.

### Como conferir que a lista não mudou

SHA-256 da lista de caminhos de cada bloco, em ordem de bytes, um por linha, com LF no final:

| Bloco | Arquivos | Bytes | SHA-256 da lista |
| --- | ---: | ---: | --- |
| A1 | 1 | 10.776.592 | `81107691fc6ab05f13304f38bd520b5b120321734944c9de99e4c47ae2dc9fa1` |
| A2 | 1 | 1.934.012 | `add70852aaa0f4838787c5f7e0f88623578dec692a1bf0ea3a79c232f38c1d64` |
| A3 | 12 | 715.395 | `bc7098f63ea640edec7ef7b48271f763eef604212c10799740e0596a4fe889a1` |
| A4a | 19 | 217.385 | `0ecceaaf76eb523614b7b251329618714f4953883ad0602401e6b80d6038a10d` |
| A4b | 30 | 407.563 | `91950acd99d958b595b7f090cf65f4a00fcd38bf27e52c85feb24b157e2405a0` |
| A4c | 17 | 187.280 | `0de9bd3486cf893472dd63a4fa335fa644b6162721bcbc766ec7a2c5e2e808e3` |
| A5 | 99 | 917.862 | `f7f331daec94cea64e670e91df5c2e5899d1f3f939fa841811efa5fca95da9cc` |
| B1 | 2 | 1.006.497 | `31a64b659965e53f367467e6d9b83895294b18eec6d6527cbc052325527127d8` |
| B2a | 280 | 3.548.376 | `78d4b69d36161fd6114fb3c39115bf3ed6af3f53fd6e15e601631c7cb0929697` |
| B2b | 4 | 58.461 | `6e64299a565fad27afa3479b6750a25db509a4aa0208351a4ddd419e4f32c8f4` |
| B3a | 67 | 559.251 | `0c6126f2a4acea57a8ca0724cbed3b33b4a9e878ab65c1e29e95b053bfa33913` |
| B3b | 1 | 34.761 | `7fc47e1ae7d24aa1938d8cfae8d07c264a5c190edae85052b28b5294a782967b` |
| B3c | 2 | 30.688 | `37c389daa513f77f4c044d86b2e9b6c9613d2946e008d6abf96cf1cabcf45a96` |
| B4 | 270 | 615.430 | `800eb85e05dd647fcc6acfb3e59f7a7d88977ae31c08891ccb7f821646c714ad` |

O B2a se refaz só com este repositório. Na raiz, em Git Bash, `nome` é a pasta em `Users`:

```bash
git ls-tree -r -l 81618d5 -- completions memory/raw     # caminhos, blobs e tamanhos
git grep -l -E "Users[\\\\/]+$nome" 81618d5 -- memory/raw | wc -l     # 228
node scripts/tests/check-public-paths.cjs --user "$nome" --list     # "histórico": 284
```

Os demais blocos dependem dos repositórios privados e estão listados pelo nome nos anexos. O script completo está no Anexo D.

## Anexo A. `completions/`, arquivo por arquivo

A última coluna indica os documentos de `memory/` com link para o arquivo, numerados no Anexo B. O ponto indica que não há link.

| Arquivo | Bytes | Tipo | Bloco | Links |
| --- | ---: | --- | --- | --- |
| `BATCH-039-receipt.json` | 414 | Recibo | A5 | · |
| `BATCH-040-receipt.json` | 414 | Recibo | A5 | · |
| `BATCH-041-receipt.json` | 414 | Recibo | A5 | · |
| `BATCH-043-executor-receipt.json` | 633 | Recibo | A5 | · |
| `BATCH-043-receipt.json` | 617 | Recibo | A5 | · |
| `BATCH-043-reviewer-receipt.json` | 617 | Recibo | A5 | · |
| `BATCH-044-executor-receipt.json` | 478 | Recibo | A5 | · |
| `BATCH-044-receipt.json` | 478 | Recibo | A5 | · |
| `BATCH-044-reviewer-receipt.json` | 962 | Recibo | A5 | · |
| `BATCH-045-executor-receipt.json` | 654 | Recibo | A5 | · |
| `BATCH-045-receipt.json` | 653 | Recibo | A5 | · |
| `BATCH-046-executor-receipt.json` | 1.143 | Recibo | A5 | · |
| `BATCH-046-receipt.json` | 1.143 | Recibo | A5 | · |
| `BATCH-047-executor-receipt.json` | 2.210 | Recibo | A5 | · |
| `BATCH-047-receipt.json` | 2.210 | Recibo | A5 | · |
| `BATCH-048-executor-receipt.json` | 1.264 | Recibo | A5 | · |
| `BATCH-048-receipt.json` | 1.264 | Recibo | A5 | · |
| `BATCH-049-executor-receipt.json` | 1.171 | Recibo | A4b | · |
| `BATCH-049-receipt.json` | 1.171 | Recibo | A4b | · |
| `BATCH-050-executor-receipt.json` | 1.496 | Recibo | A4b | · |
| `BATCH-051-executor-receipt.json` | 1.524 | Recibo | A5 | · |
| `BATCH-052-executor-receipt.json` | 1.662 | Recibo | A5 | · |
| `BATCH-053-executor-receipt.json` | 1.318 | Recibo | A4b | · |
| `BATCH-054-executor-receipt.json` | 1.383 | Recibo | A4b | · |
| `BATCH-055-executor-receipt.json` | 1.342 | Recibo | A5 | · |
| `BATCH-056-executor-receipt.json` | 1.838 | Recibo | A4b | · |
| `BATCH-057-executor-receipt.json` | 2.100 | Recibo | A5 | · |
| `BATCH-058-executor-receipt.json` | 2.392 | Recibo | A4b | · |
| `BATCH-059-executor-receipt.json` | 2.469 | Recibo | A4b | · |
| `BATCH-061-executor-receipt.json` | 4.176 | Recibo | A4b | · |
| `BATCH-062-executor-receipt.json` | 2.660 | Recibo | A4b | · |
| `BATCH-063-executor-receipt.json` | 1.860 | Recibo | A5 | · |
| `BATCH-065-executor-receipt.json` | 3.762 | Recibo | A5 | 1, 2 |
| `BATCH-065-launcher-smoke.json` | 443 | Recibo | A5 | 1, 2 |
| `BATCH-065-mcp-smoke.json` | 1.285 | Recibo | A5 | 1, 2 |
| `BATCH-065-md5-audit.json` | 17.411 | Auditoria, plano ou dump | A4b | 2 |
| `BATCH-065-sandbox-smoke.png` | 20.706 | Imagem | A5 | 1, 2 |
| `BATCH-066-skills-audit.json` | 2.998 | Auditoria, plano ou dump | A5 | 2 |
| `BATCH-067-executor-receipt.json` | 2.739 | Recibo | A5 | · |
| `BATCH-067-skills-audit.json` | 3.139 | Auditoria, plano ou dump | A5 | · |
| `BATCH-068-executor-receipt.json` | 1.785 | Recibo | A4a | · |
| `BATCH-069-executor-receipt.json` | 2.145 | Recibo | A5 | 2, 3, 4, 5, 6 |
| `BATCH-069-extension-scope-smoke.json` | 124 | Recibo | A5 | 2, 3, 4, 5, 6, 7 |
| `BATCH-069-extension-tests.json` | 179 | Testes e cobertura | A5 | 2, 3, 4, 5, 6, 7 |
| `BATCH-069-extension-tests.log` | 10.039 | Testes e cobertura | A5 | 7 |
| `BATCH-069-preservation-audit.json` | 12.554 | Auditoria, plano ou dump | A4b | 2, 3, 4, 5, 6, 7 |
| `BATCH-069-preservation-before.json` | 32.071 | Auditoria, plano ou dump | A4b | · |
| `BATCH-069-skills-apply.json` | 6.979 | Auditoria, plano ou dump | A4b | 7 |
| `BATCH-069-skills-audit.json` | 8.327 | Auditoria, plano ou dump | A4b | 2, 3, 4, 5, 6, 7, 8 |
| `BATCH-069-structure-audit.json` | 968 | Auditoria, plano ou dump | A5 | 2, 3, 4, 5, 6, 7 |
| `BATCH-071-docs-audit.json` | 1.953 | Auditoria, plano ou dump | A5 | 9 |
| `BATCH-071-executor-receipt.json` | 1.137 | Recibo | A5 | 2, 3, 4, 5, 6 |
| `BATCH-071-followup-pytest.xml` | 6.668 | Testes e cobertura | A4c | · |
| `BATCH-071-pytest.xml` | 6.445 | Testes e cobertura | A4c | 2, 3, 4, 5, 6, 9 |
| `BATCH-071-smoke.json` | 3.320 | Recibo | A5 | 2, 3, 4, 5, 6, 9 |
| `BATCH-071-test-summary.json` | 545 | Recibo | A5 | 2, 3, 4, 5, 6, 9 |
| `BATCH-072-docs-audit.json` | 1.953 | Auditoria, plano ou dump | A5 | 2, 3, 4, 5, 6, 10 |
| `BATCH-072-executor-receipt.json` | 2.629 | Recibo | A5 | 2, 3, 4, 5, 6, 10 |
| `BATCH-072-validator-negative-checks.json` | 1.176 | Auditoria, plano ou dump | A5 | 2, 3, 4, 5, 6, 10 |
| `BATCH-073-executor-receipt.json` | 12.830 | Recibo | A4a | 11 |
| `BATCH-073-memory-preservation.json` | 8.348 | Auditoria, plano ou dump | A4b | 11 |
| `BATCH-073-skills-audit.json` | 17.313 | Auditoria, plano ou dump | A4b | 11 |
| `BATCH-073-skills-baseline-proof.json` | 12.664 | Auditoria, plano ou dump | A4b | 11 |
| `BATCH-073-skills-before.json` | 16.632 | Auditoria, plano ou dump | A4b | · |
| `BATCH-073-validation.json` | 5.846 | Recibo | A4b | 11 |
| `BATCH-074-artifact-audit.json` | 5.476 | Auditoria, plano ou dump | A5 | 2, 3, 4, 5, 6, 12, 13 |
| `BATCH-074-pytest.xml` | 13.068 | Testes e cobertura | A4c | 2, 3, 4, 5, 6, 12, 13 |
| `BATCH-074-receipt.json` | 5.399 | Recibo | A5 | 2, 3, 4, 5, 6, 12, 13 |
| `BATCH-074-skills-audit.json` | 11.710 | Auditoria, plano ou dump | A5 | 2, 3, 4, 5, 6, 12, 13 |
| `BATCH-074-test-summary.json` | 1.356 | Recibo | A5 | 2, 3, 4, 5, 6, 12, 13 |
| `BATCH-075-artifact-audit.json` | 3.332 | Auditoria, plano ou dump | A5 | 14, 15 |
| `BATCH-075-extension.log` | 19.532 | Testes e cobertura | A5 | 14, 15 |
| `BATCH-075-pytest.xml` | 13.068 | Testes e cobertura | A4c | 14, 15 |
| `BATCH-075-receipt.json` | 1.641 | Recibo | A5 | 2, 3, 4, 5, 6, 15 |
| `BATCH-075-test-summary.json` | 2.304 | Recibo | A4c | 2, 3, 4, 5, 6, 14, 15 |
| `BATCH-075-worktree-audit.json` | 1.861 | Auditoria, plano ou dump | A4a | 15 |
| `BATCH-075-worktree-cleanup.json` | 1.961 | Auditoria, plano ou dump | A4a | 15 |
| `BATCH-076-client-coverage.json` | 41.864 | Testes e cobertura | A5 | · |
| `BATCH-076-client-pytest.xml` | 11.285 | Testes e cobertura | A4c | · |
| `BATCH-076-extension.log` | 10.806 | Testes e cobertura | A5 | 16 |
| `BATCH-076-final-coverage.json` | 71.407 | Testes e cobertura | A5 | 16 |
| `BATCH-076-final-pytest.xml` | 14.509 | Testes e cobertura | A4c | 16 |
| `BATCH-076-final-python.log` | 2.798 | Testes e cobertura | A5 | · |
| `BATCH-076-home-before.json` | 10.668 | Auditoria, plano ou dump | A3 | 16 |
| `BATCH-076-home-preservation.json` | 19.568 | Auditoria, plano ou dump | A3 | 16 |
| `BATCH-076-integration-pytest.xml` | 602 | Testes e cobertura | A4c | 16 |
| `BATCH-076-python-coverage.json` | 71.407 | Testes e cobertura | A5 | 16 |
| `BATCH-076-python-pytest.xml` | 14.193 | Testes e cobertura | A4c | 16 |
| `BATCH-076-python.log` | 2.807 | Testes e cobertura | A5 | · |
| `BATCH-076-receipt.json` | 1.157 | Recibo | A4b | 16 |
| `BATCH-076-test-summary.json` | 1.209 | Recibo | A4a | 2, 3, 4, 5, 16, 17, 18, 19, 20, 21 |
| `BATCH-077-before-propagation.json` | 14.976 | Auditoria, plano ou dump | A4a | · |
| `BATCH-077-extension.log` | 10.918 | Testes e cobertura | A5 | 22 |
| `BATCH-077-git-preflight.json` | 1.202 | Recibo | A4a | · |
| `BATCH-077-git-summary.json` | 1.491 | Recibo | A4a | 22, 23 |
| `BATCH-077-governance-audit.json` | 245 | Auditoria, plano ou dump | A4b | 2, 3, 4, 5, 17, 18, 19, 20, 21, 22 |
| `BATCH-077-home-whitespace.json` | 6.079 | Auditoria, plano ou dump | A5 | 2, 3, 4, 5, 17, 18, 19, 20, 21, 22, 23 |
| `BATCH-077-pytest.xml` | 15.316 | Testes e cobertura | A4c | 2, 3, 4, 5, 17, 18, 19, 20, 21, 22 |
| `BATCH-077-python-coverage.json` | 71.414 | Testes e cobertura | A5 | 22 |
| `BATCH-077-python.log` | 1.047 | Testes e cobertura | A5 | 22 |
| `BATCH-077-receipt.json` | 1.297 | Recibo | A5 | 22 |
| `BATCH-077-skills-apply.json` | 104.722 | Auditoria, plano ou dump | A4b | 22 |
| `BATCH-077-skills-audit.json` | 7.842 | Auditoria, plano ou dump | A5 | 2, 3, 4, 5, 17, 18, 19, 20, 21, 22 |
| `BATCH-077-skills-final-apply.json` | 18.850 | Auditoria, plano ou dump | A4b | · |
| `BATCH-077-stage-plan.json` | 61.460 | Auditoria, plano ou dump | A4a | 23 |
| `BATCH-077-test-summary.json` | 1.117 | Recibo | A4c | 2, 3, 4, 5, 17, 18, 19, 20, 21, 22 |
| `BATCH-078-branches.json` | 24.749 | Auditoria, plano ou dump | A3 | 24, 25 |
| `BATCH-078-checkout-endings.json` | 124.139 | Auditoria, plano ou dump | A3 | 24, 25 |
| `BATCH-078-compact-conn2flow-ai-workspace-applied.json` | 12.927 | Auditoria, plano ou dump | A5 | 25 |
| `BATCH-078-compact-conn2flow-ai-workspace-plan.json` | 12.440 | Auditoria, plano ou dump | A5 | · |
| `BATCH-078-compact-conn2flow-applied.json` | 24.599 | Auditoria, plano ou dump | A5 | 25 |
| `BATCH-078-compact-conn2flow-plan.json` | 26.595 | Auditoria, plano ou dump | A5 | 24, 25 |
| `BATCH-078-compact-conn2flow-site-applied.json` | 86.455 | Auditoria, plano ou dump | A3 | 25 |
| `BATCH-078-compact-conn2flow-site-plan.json` | 85.894 | Auditoria, plano ou dump | A3 | · |
| `BATCH-078-css-audit.json` | 1.934.012 | Auditoria, plano ou dump | A2 | 24, 25 |
| `BATCH-078-css-restored.json` | 98.125 | Auditoria, plano ou dump | A3 | 24, 25 |
| `BATCH-078-extension-tests.txt` | 10.795 | Testes e cobertura | A5 | 24, 25 |
| `BATCH-078-git-final.json` | 6.044 | Recibo | A4a | 24, 25 |
| `BATCH-078-maintenance.py` | 26.037 | Script | A4a | · |
| `BATCH-078-orphan-audit.json` | 2.457 | Auditoria, plano ou dump | A3 | 24, 25 |
| `BATCH-078-pending-integrity.json` | 227 | Recibo | A5 | 24, 25, 26 |
| `BATCH-078-pending-split.json` | 11.599 | Auditoria, plano ou dump | A3 | 24, 25 |
| `BATCH-078-pytest.xml` | 15.317 | Testes e cobertura | A4c | 3, 4, 5, 17, 18, 19, 20, 21, 24, 25 |
| `BATCH-078-receipt.json` | 2.641 | Recibo | A4a | 25, 26 |
| `BATCH-078-site-stat-refresh.json` | 86.799 | Auditoria, plano ou dump | A3 | · |
| `BATCH-078-skills-audit.json` | 7.842 | Auditoria, plano ou dump | A5 | 3, 4, 5, 17, 18, 19, 20, 21, 24, 25 |
| `BATCH-078-validation.json` | 12.110 | Recibo | A4a | 3, 4, 5, 17, 18, 19, 20, 21, 24, 25, 26 |
| `BATCH-078-worktree-inventory.json` | 154.031 | Auditoria, plano ou dump | A3 | 24, 25 |
| `BATCH-079-cleanup-result.json` | 924 | Recibo | A5 | 3, 4, 17, 18, 19, 20, 21, 27, 28 |
| `BATCH-079-cleanup-summary.json` | 10.911 | Recibo | A3 | 27, 28 |
| `BATCH-079-extension-tests.log` | 21.048 | Testes e cobertura | A5 | 27, 28 |
| `BATCH-079-preserved-ignored.json` | 734 | Auditoria, plano ou dump | A5 | 27, 28 |
| `BATCH-079-pytest.xml` | 15.316 | Testes e cobertura | A4c | 27, 28 |
| `BATCH-079-receipt.json` | 662 | Recibo | A5 | · |
| `BATCH-079-review-backups.py` | 935 | Script | A5 | 27 |
| `BATCH-079-review-skills-audit.json` | 7.842 | Auditoria, plano ou dump | A5 | 27 |
| `BATCH-079-skills-audit.json` | 16.675 | Auditoria, plano ou dump | A4b | 28 |
| `BATCH-079-worktree-audit.json` | 10.776.592 | Auditoria, plano ou dump | A1 | 28 |
| `BATCH-080-extension-tests.log` | 21.054 | Testes e cobertura | A5 | 29, 30 |
| `BATCH-080-memory-audit.json` | 314 | Auditoria, plano ou dump | A5 | · |
| `BATCH-080-pytest.xml` | 16.282 | Testes e cobertura | A4c | 3, 4, 17, 18, 19, 20, 21, 30 |
| `BATCH-080-python-tests.log` | 1.466 | Testes e cobertura | A5 | 29, 30 |
| `BATCH-080-receipt.json` | 1.055 | Recibo | A5 | · |
| `BATCH-080-review-drift.xml` | 1.216 | Testes e cobertura | A4c | 29, 30 |
| `BATCH-080-review-forward.json` | 331 | Auditoria, plano ou dump | A5 | 29, 30 |
| `BATCH-080-review-forward.py` | 3.670 | Script | A5 | 29 |
| `BATCH-080-review-skills-audit.json` | 8.058 | Auditoria, plano ou dump | A5 | 29, 30 |
| `BATCH-080-skills-audit.json` | 8.058 | Auditoria, plano ou dump | A5 | 3, 4, 17, 18, 19, 20, 21, 30 |
| `BATCH-080-translation-audit.json` | 10.956 | Auditoria, plano ou dump | A5 | 3, 4, 17, 18, 19, 20, 21, 30 |
| `BATCH-080-translation-install.log` | 35.862 | Testes e cobertura | A5 | · |
| `BATCH-080-translation-model.log` | 66 | Testes e cobertura | A5 | · |
| `BATCH-080-translation.log` | 7.932 | Testes e cobertura | A5 | · |
| `BATCH-081-pytest.xml` | 13.859 | Testes e cobertura | A4c | · |
| `BATCH-084-executor-receipt.json` | 12.163 | Recibo | A4a | 31, 32, 33, 34 |
| `BATCH-085-executor-receipt.json` | 24.349 | Recibo | A4a | 3, 4, 6, 35, 36 |
| `BATCH-090-governance-audit.json` | 150 | Auditoria, plano ou dump | A5 | 37 |
| `BATCH-090-skills-apply.json` | 37.404 | Auditoria, plano ou dump | A5 | 37 |
| `BATCH-090-skills-audit.json` | 8.896 | Auditoria, plano ou dump | A5 | 37 |
| `BATCH-091-governance-audit.json` | 150 | Auditoria, plano ou dump | A5 | 38 |
| `BATCH-091-skills-apply.json` | 17.039 | Auditoria, plano ou dump | A5 | 38 |
| `BATCH-105-conn2flow-final-sync.json` | 33.787 | Auditoria, plano ou dump | A5 | · |
| `BATCH-105-conn2flow-site-final-sync.json` | 45.273 | Auditoria, plano ou dump | A4b | · |
| `BATCH-105-coverage.json` | 105.839 | Testes e cobertura | A5 | 39 |
| `BATCH-105-evals.json` | 18.450 | Auditoria, plano ou dump | A5 | 39 |
| `BATCH-105-final-gates.json` | 4.305 | Recibo | A4b | 39, 40 |
| `BATCH-105-memory-links.json` | 268 | Auditoria, plano ou dump | A5 | 39 |
| `BATCH-105-public-docs.json` | 1.954 | Auditoria, plano ou dump | A5 | 39 |
| `BATCH-105-pytest.xml` | 26.715 | Testes e cobertura | A4c | 39 |
| `BATCH-105-retention.json` | 1.992 | Auditoria, plano ou dump | A5 | 39 |
| `BATCH-105-rollout-verification.json` | 2.680 | Auditoria, plano ou dump | A4b | 39 |
| `BATCH-105-rollout.json` | 9.112 | Auditoria, plano ou dump | A4b | · |
| `BATCH-105-site-sync.json` | 46.325 | Auditoria, plano ou dump | A4b | · |
| `BATCH-105-skills-audit.json` | 10.307 | Auditoria, plano ou dump | A5 | 39 |
| `BATCH-105-sync.json` | 11.317 | Auditoria, plano ou dump | A5 | · |
| `rollout-req097-dryrun.json` | 7.770 | Auditoria, plano ou dump | A4a | · |
| `rollout-req097.json` | 8.202 | Auditoria, plano ou dump | A4a | · |
| `rollout-req099-dryrun.json` | 9.431 | Auditoria, plano ou dump | A4a | 41 |
| `rollout-req099.json` | 9.863 | Auditoria, plano ou dump | A4a | 41 |
| `skills-audit.json` | 10.489 | Auditoria, plano ou dump | A5 | 3, 4, 6, 18, 20, 21, 34, 35, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54 |

## Anexo B. Documentos com link para `completions/`

1. `memory/implementation/archive/batch-065.md`
2. `memory/validation/archive/original/VALIDATION-CHECKLIST-5f08f316abcf.md`
3. `memory/validation/archive/original/VALIDATION-CHECKLIST-b3b8b81070b3.md`
4. `memory/validation/archive/original/VALIDATION-CHECKLIST-b3b8b81070b3.md.txt`
5. `memory/validation/archive/original/VALIDATION-CHECKLIST-c2ec2bf167a3.md`
6. `memory/validation/archive/validation-069-088.md`
7. `memory/implementation/archive/batch-069.md`
8. `memory/00-baseline-architecture.md`
9. `memory/implementation/archive/batch-071.md`
10. `memory/implementation/archive/batch-072.md`
11. `memory/implementation/archive/batch-073.md`
12. `memory/human-reviews/rev-074.md`
13. `memory/implementation/archive/batch-074.md`
14. `memory/human-reviews/rev-075.md`
15. `memory/implementation/archive/batch-075.md`
16. `memory/human-reviews/rev-076.md`
17. `memory/validation/VALIDATION-CHECKLIST.md`
18. `memory/validation/archive/original/VALIDATION-CHECKLIST-3bdd0b7f0cfa.md`
19. `memory/validation/archive/original/VALIDATION-CHECKLIST-4ebc09f79d5b.md`
20. `memory/validation/archive/original/VALIDATION-CHECKLIST-54faf9797fe8.md`
21. `memory/validation/archive/original/VALIDATION-CHECKLIST-cf29c4e725f7.md`
22. `memory/human-reviews/rev-077.md`
23. `memory/implementation/batch-077.md`
24. `memory/human-reviews/rev-078.md`
25. `memory/implementation/batch-078.md`
26. `memory/handoffs/batch-078-to-architect.md`
27. `memory/human-reviews/rev-079.md`
28. `memory/implementation/batch-079.md`
29. `memory/human-reviews/rev-080.md`
30. `memory/implementation/batch-080.md`
31. `memory/human-requests/archive/req-083.md`
32. `memory/human-requests/archive/req-086.md`
33. `memory/human-requests/archive/req-091.md`
34. `memory/implementation/archive/batch-084.md`
35. `memory/implementation/archive/batch-085.md`
36. `memory/reports/archive/original/REP-006-batch085-worktrees-and-php.md`
37. `memory/implementation/archive/batch-090.md`
38. `memory/implementation/archive/batch-091.md`
39. `memory/implementation/batch-105.md`
40. `memory/reports/REP-022-batch105-satellite-infra-and-optimizer.md`
41. `memory/implementation/batch-101.md`
42. `memory/implementation/archive/batch-086.md`
43. `memory/implementation/archive/batch-087.md`
44. `memory/implementation/archive/batch-088.md`
45. `memory/implementation/archive/batch-089.md`
46. `memory/implementation/archive/batch-094.md`
47. `memory/implementation/archive/original/batch-083.md`
48. `memory/reports/archive/REP-004-batch083-skills-learnings.md`
49. `memory/reports/archive/REP-005-batch084-rollout-and-eol.md`
50. `memory/reports/archive/REP-007-batch086-skills-and-memory-links.md`
51. `memory/reports/archive/REP-008-batch088-skills-rollout.md`
52. `memory/reports/archive/REP-009-batch089-phase0-skills-and-sdd-cleanup.md`
53. `memory/validation/archive/validation-094.md`
54. `memory/validation/archive/validation-095.md`

## Anexo C. `memory/raw/` por subpasta, extensão e bloco

| Subpasta | Total | Bytes | log | json | jsonl | tsv | txt | md | sh | ps1 | py | B1 | B2 | B3 | B4 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `(raiz)` | 1 | 188 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| `active` | 1 | 112 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| `active/batch-114` | 4 | 12.449 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 2 | 0 | 0 | 0 | 4 |
| `active/batch-115` | 3 | 23.580 | 0 | 0 | 0 | 0 | 2 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 3 |
| `active/batch-115/a` | 17 | 131.902 | 0 | 0 | 0 | 0 | 16 | 1 | 0 | 0 | 0 | 0 | 9 | 2 | 6 |
| `active/batch-115/b` | 17 | 58.614 | 0 | 0 | 0 | 2 | 11 | 1 | 3 | 0 | 0 | 0 | 0 | 1 | 16 |
| `active/batch-115/c` | 8 | 360.261 | 0 | 6 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 6 | 2 | 0 |
| `active/batch-115/coordenador` | 16 | 74.487 | 0 | 0 | 0 | 0 | 16 | 0 | 0 | 0 | 0 | 0 | 0 | 8 | 8 |
| `active/batch-116` | 2 | 17.854 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 2 |
| `active/batch-116/a` | 21 | 192.277 | 0 | 0 | 0 | 5 | 13 | 1 | 2 | 0 | 0 | 0 | 4 | 2 | 15 |
| `active/batch-116/b` | 222 | 1.026.218 | 134 | 0 | 0 | 71 | 6 | 1 | 3 | 5 | 2 | 0 | 138 | 3 | 81 |
| `active/batch-116/c` | 16 | 132.331 | 0 | 0 | 0 | 0 | 15 | 1 | 0 | 0 | 0 | 0 | 11 | 1 | 4 |
| `active/batch-116/d` | 3 | 32.311 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 3 | 0 | 0 |
| `active/onda-2212-r2/batch-125` | 35 | 922.025 | 35 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 26 | 0 | 9 |
| `active/onda-2212-r2/batch-126` | 60 | 619.340 | 57 | 1 | 0 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 24 | 2 | 34 |
| `active/onda-2212-r2/batch-127` | 96 | 304.172 | 96 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 23 | 36 | 37 |
| `active/onda-2212-r2/coordenacao` | 13 | 588.327 | 3 | 0 | 0 | 0 | 10 | 0 | 0 | 0 | 0 | 1 | 3 | 4 | 5 |
| `active/onda-2212-r2/revisao` | 81 | 825.010 | 72 | 0 | 9 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 32 | 9 | 40 |
| `active/onda-2212-r3/coordenacao` | 6 | 529.599 | 5 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 5 | 0 | 0 |
| `archive` | 1 | 200 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| `archive/compacted` | 2 | 2.093 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 2 |
| `archive/original` | 1 | 114 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| **Total** | 626 | 5.853.464 | 402 | 7 | 9 | 78 | 91 | 22 | 8 | 5 | 4 | 2 | 284 | 70 | 270 |

**B1:** `active/onda-2212-r2/coordenacao/manifest-sha256.txt` (482.570 bytes) e `active/onda-2212-r3/coordenacao/manifest-sha256.txt` (523.927 bytes).

**B2b:** `active/batch-116/b/README.md`, `active/batch-116/d/parecer.md`, `active/batch-116/d/parecer-rodada2.md` e `active/batch-116/d/parecer-rodada3.md`.

**B3b:** `active/batch-116/a/README.md`.

**B3c:** `active/batch-115/c/inventario-distribuicao.md` e `active/batch-115/c/triagem-feedbacks.md`.

**B3a**, a partir de `memory/raw/active/`:

- `batch-115/a/06-fase2-kits-privados.txt`
- `batch-115/a/14-rodada3-modo-padrao.txt`
- `batch-115/b/verificador-fixtures.txt`
- `batch-115/coordenador/02-alvos.txt`
- `batch-115/coordenador/05-preflight.txt`
- `batch-115/coordenador/final/01-padrao.txt`
- `batch-115/coordenador/final/02-alvos.txt`
- `batch-115/coordenador/final/05-preflight.txt`
- `batch-115/coordenador/rodada2/01-padrao.txt`
- `batch-115/coordenador/rodada2/02-alvos.txt`
- `batch-115/coordenador/rodada2/05-preflight.txt`
- `batch-116/a/scripts/checkpoint1.sh`
- `batch-116/b/checkpoint1/manifest-after.tsv`
- `batch-116/b/checkpoint1/manifest-before.tsv`
- `batch-116/b/scripts/make-fixture.ps1`
- `batch-116/c/validacao-integrada.txt`
- `onda-2212-r2/batch-126/r1-t1-mdd-status.json`
- `onda-2212-r2/batch-126/r1-t1-simulacao-compact.log`
- `onda-2212-r2/batch-127/r1-t1-antes-default.log`
- `onda-2212-r2/batch-127/r1-t4-default.log`
- `onda-2212-r2/batch-127/r1-t4-satelite-conn2flow-app-antigo.log`
- `onda-2212-r2/batch-127/r1-t4-satelite-conn2flow-app-novo.log`
- `onda-2212-r2/batch-127/r1-t4-satelite-conn2flow-home-antigo.log`
- `onda-2212-r2/batch-127/r1-t4-satelite-conn2flow-home-novo.log`
- `onda-2212-r2/batch-127/r1-t4-satelite-conn2flow-mkt-antigo.log`
- `onda-2212-r2/batch-127/r1-t4-satelite-conn2flow-mkt-novo.log`
- `onda-2212-r2/batch-127/r1-t4-satelite-conn2flow-site-antigo.log`
- `onda-2212-r2/batch-127/r1-t4-satelite-conn2flow-site-novo.log`
- `onda-2212-r2/batch-127/r1-t4-satelite-lumix-antigo.log`
- `onda-2212-r2/batch-127/r1-t4-satelite-lumix-novo.log`
- `onda-2212-r2/batch-127/r1-t4-satelite-transformamp-antigo.log`
- `onda-2212-r2/batch-127/r1-t4-satelite-transformamp-novo.log`
- `onda-2212-r2/batch-127/r1-t5-default.log`
- `onda-2212-r2/batch-127/r1-t6-default.log`
- `onda-2212-r2/batch-127/r1-t6-satelite-conn2flow-app.log`
- `onda-2212-r2/batch-127/r1-t6-satelite-conn2flow-home.log`
- `onda-2212-r2/batch-127/r1-t6-satelite-conn2flow-mkt.log`
- `onda-2212-r2/batch-127/r1-t6-satelite-conn2flow-site.log`
- `onda-2212-r2/batch-127/r1-t6-satelite-lumix.log`
- `onda-2212-r2/batch-127/r1-t6-satelite-transformamp.log`
- `onda-2212-r2/batch-127/r2-t1-default.log`
- `onda-2212-r2/batch-127/r2-t1-satelite-conn2flow-app.log`
- `onda-2212-r2/batch-127/r2-t1-satelite-conn2flow-home.log`
- `onda-2212-r2/batch-127/r2-t1-satelite-conn2flow-mkt.log`
- `onda-2212-r2/batch-127/r2-t1-satelite-conn2flow-site.log`
- `onda-2212-r2/batch-127/r2-t1-satelite-lumix.log`
- `onda-2212-r2/batch-127/r2-t1-satelite-transformamp.log`
- `onda-2212-r2/batch-127/r2-t2-default.log`
- `onda-2212-r2/batch-127/r2-t3-default.log`
- `onda-2212-r2/batch-127/r3-fechamento-satelites.log`
- `onda-2212-r2/batch-127/r3-fechamento-t1-default.log`
- `onda-2212-r2/batch-127/r3-fechamento-t2-default.log`
- `onda-2212-r2/batch-127/r3-t1-default.log`
- `onda-2212-r2/batch-127/r3-t2-default.log`
- `onda-2212-r2/coordenacao/diff-stat.txt`
- `onda-2212-r2/coordenacao/inbox-sha256.txt`
- `onda-2212-r2/coordenacao/modificados-30min.txt`
- `onda-2212-r2/coordenacao/status-porcelain.txt`
- `onda-2212-r2/revisao/final-integridade.log`
- `onda-2212-r2/revisao/r0-t1-regras-padrao-copia.log`
- `onda-2212-r2/revisao/r1-t1-r124-compact.log`
- `onda-2212-r2/revisao/r1-t1-r124-links.log`
- `onda-2212-r2/revisao/r1-t1-r125-satelites-antes-depois.log`
- `onda-2212-r2/revisao/r1-t1-regras-padrao-entregaC.log`
- `onda-2212-r2/revisao/r1-t2-r124-compact.log`
- `onda-2212-r2/revisao/r2-t1-r125-padrao.log`
- `onda-2212-r2/revisao/r3-t1-r125-padrao.log`

## Anexo D. Script do inventário

Somente leitura. Emite uma linha por arquivo, com o tamanho, os sinais da seção 4, os documentos que o citam e o blob. Os blocos aplicam os critérios da seção 4 a essa saída. Executado com Node 24.21.0.

```js
// Uso, na raiz do repositório: node inventario.cjs <commit> <nome-em-Users> <nome-da-máquina> <pasta>
// A pasta tem quatro listas de repositórios privados (priv) e quatro de públicos (pub), com um item por linha:
//   priv.txt, pub.txt        caminhos: git log --all --name-only --format=
//   shapriv.txt, shapub.txt  commits: git cat-file --batch-all-objects --batch-check, só os do tipo commit
//   refpriv.txt, refpub.txt  branches: git for-each-ref e nomes citados em git reflog --all
//   titpriv.txt, titpub.txt  títulos de documentos Markdown e assuntos de commits
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const [commit, user, host, dir] = process.argv.slice(2);
const git = (args, input) => spawnSync('git', args, { input, maxBuffer: 2 ** 30 }).stdout;
const only = (kind, keep) => {
  const read = (side) => fs.readFileSync(`${dir}/${kind}${side}.txt`, 'utf8').split('\n').filter(keep);
  const known = new Set(read('pub'));
  return new Set(read('priv').filter((x) => !known.has(x)));
};
const priv = only('', (x) => x.includes('/'));
const refs = only('ref', (x) => /[/-]/.test(x));
const titles = [...only('tit', (x) => x.length >= 22)];
// Commits citados por inteiro ou abreviados, a partir de 7 dígitos.
const shas = new Map([...only('sha', Boolean)].map((x) => [x.slice(0, 7), x]));
const REPOS = /conn2flow-(?:site|home|app|mkt)|lumix|transformamp|photon/i;
const tree = (...paths) => git(['ls-tree', '-r', '-l', '-z', commit, '--', ...paths]).toString().split('\0').filter(Boolean).map((e) => {
  const [meta, file] = e.split('\t');
  const [, , oid, size] = meta.split(/\s+/);
  return { file, oid, size: Number(size) };
});
function load(files) {
  const out = git(['cat-file', '--batch'], files.map((f) => f.oid).join('\n') + '\n');
  let at = 0;
  for (const f of files) { const eol = out.indexOf(10, at); f.data = out.subarray(eol + 1, eol + 1 + f.size); at = eol + f.size + 2; }
  return files;
}
const read = (b) => (b.includes(0) ? b.toString('latin1').replace(/\0/g, '') : b.toString('utf8'));
const name = user.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const files = load(tree('completions', 'memory/raw'));
for (const f of files) {
  const raw = read(f.data);
  // Dados do ambiente saem antes das buscas.
  const text = [user, host].reduce((t, v) => t.replaceAll(v, ''), raw);
  f.nul = f.data.includes(0);
  f.user = new RegExp(`Users[\\\\/]+${name}`, 'i').test(raw);
  f.host = raw.includes(host);
  f.repo = REPOS.test(text);
  const flat = text.replace(/\.jsonl?$/.test(f.file) ? /(?<!\\)\\[nrt]/g : /[\r\n]/g, ' ').replace(/\\+/g, '/');
  const found = new Set();
  for (const token of new Set(flat.match(/[\p{L}\p{N}_.@%~+-]+(?:\/+[\p{L}\p{N}_.@%~+-]+)+/gu) || [])) {
    const parts = token.split(/\/+/).slice(-25);
    for (let i = 0; i < parts.length - 1; i++) { const p = parts.slice(i).join('/'); if (priv.has(p)) { found.add(p); break; } }
  }
  f.paths = found.size;
  f.docsPriv = [...found].filter((x) => !/(^|\/)skills\/|^\.(claude|codex|cursor|gemini|github)\//.test(x)).length;
  f.trees = new RegExp(`worktrees[\\\\/]+(?:${REPOS.source})|(?:${REPOS.source})-req-?\\d+`, 'i').test(text);
  f.titles = titles.filter((x) => text.includes(x)).length;
  f.shas = new Set((text.match(/(?<![0-9a-f])[0-9a-f]{7,40}(?![0-9a-f])/gi) || []).filter((x) => shas.get(x.slice(0, 7))?.startsWith(x))).size;
  f.refs = [...refs].filter((x) => new RegExp(`(?<![\\w-])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`).test(flat)).length;
}
// Documentos fora das duas pastas que citam o arquivo pelo nome (completions) ou pelo caminho (memory/raw).
const docs = load(tree('.').filter((f) => /\.(md|json|cjs|js|py|yml|toml)$/.test(f.file) && !/^(completions|memory\/raw)\//.test(f.file)));
for (const d of docs) d.text = d.data.toString('utf8');
for (const f of files) {
  const key = f.file.startsWith('completions/') ? f.file.slice(12) : f.file.slice(7);
  const re = new RegExp(`(?<![\\w-])${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\w)`);
  f.docs = docs.filter((d) => re.test(d.text)).map((d) => d.file);
}
const cols = ['size', 'user', 'nul', 'host', 'repo', 'paths', 'docsPriv', 'shas', 'refs', 'trees', 'titles'];
console.log(['file', ...cols, 'docs', 'oid'].join('\t'));
for (const f of files) console.log([f.file, ...cols.map((c) => Number(f[c])), f.docs.join(' '), f.oid].join('\t'));
```
