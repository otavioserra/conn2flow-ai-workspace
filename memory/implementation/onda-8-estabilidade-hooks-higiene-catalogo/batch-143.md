---
id: "BATCH-143"
title: "Inventário DEC-136 de completions/ e memory/raw/ e guarda de tamanho/pacotes no verificador público"
status: "ready-for-review"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Inventário REP-038 e guarda contra arquivos pesados prontos. Nada retirado do Git; faltam a decisão e a homologação."
summary_medium: "REQ-141 implementada: inventário REP-038 com 179 e 626 arquivos em blocos, nota do zip e guarda no verificador público.\nNenhum arquivo saiu do Git (DEC-136).\nAs rodadas 2 e 3 atendem os achados da revisão.\nA revisão da rodada 3 foi favorável; falta a homologação."
request: "REQ-141"
---

# BATCH-143 · Inventário `DEC-136` e guarda pública de arquivos pesados

[REQ-141](../../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/req-141.md) · [Guia da Onda 8](../../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/README.md).

## Live Todo List

- [x] Confirmar base da Onda 8 após commit de abertura (Fase 0).
- [x] Gerar `memory/reports/REP-038-inventario-completions-e-memory-raw.md` (179 arquivos de `completions/` e 626 de `memory/raw/`) sem expor caminhos locais nem remover arquivos (`DEC-136`).
- [x] Registrar nota factual sobre `BATCH-078-site-css-preimage.zip` (`030299b`) em `memory/implementation/batch-078.md` e `memory/human-reviews/rev-078.md`.
- [x] Corrigir achado `B2` e adicionar bloqueio de pacotes compactados e arquivos `> 256 KB` em `scripts/tests/check-public-paths.cjs` + testes em `scripts/tests/check-public-paths.test.cjs`.
- [x] Revisão independente favorável.
- [x] Node CI 6/6 verde em `0bb1b9b`, com os testes do verificador: [Node CI 51443531996](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51443531996).
- [ ] Homologação humana (Otávio).

## Rodada 1 (Executor C, 23/12/2026)

Base `81618d5`. Nenhum `git rm`, commit ou stage. `completions/` e `memory/raw/` foram só lidos.

### O que mudou

- **[REP-038](../../reports/REP-038-inventario-completions-e-memory-raw.md)** (novo): decisão pedida, blocos, critérios, listas e script. As contagens de 179 e 626 conferem. A recomendação desta rodada mudou na rodada 2.
- **`batch-078.md` e `rev-078.md`**: só a nota junto ao link do zip. O SHA-256 da cópia local confere com o da requisição, e `030299b` é o commit que retirou o arquivo.
- **`check-public-paths.cjs`**: correção do B2 e guarda de evidências. A linha de comando e os códigos de saída são os mesmos; a saída ganhou a linha `EVIDÊNCIAS`.
- **`check-public-paths.test.cjs`**: 7 testes novos; os 18 anteriores não mudaram.

### Decisões

- **Exceção legada:** quatro arquivos acima de 256 KB, cada um preso ao caminho e ao blob do Git. Alterado, movido ou copiado, o arquivo é recusado. Nenhum pacote ou binário da lista estava rastreado.
- **CRLF:** no índice vale o tamanho exato do blob. No disco, quando difere do índice, CRLF conta como LF; o checkout do Windows não reprova.
- **Não rastreados:** pacote, binário ou arquivo pesado gera só um aviso com a quantidade. Depois do `git add`, reprova. Hoje há 4 na árvore.
- **B2:** todos os nomes informados são lidos antes de qualquer mensagem. No caminho exibido, o nome some em qualquer pasta. O texto fixo não passa pela troca, para não repetir a regressão corrigida em `c223fc6`.

### Evidências

| Prova | Windows, Node 24.21.0 | Linux (WSL), Node 22.24.0 |
| --- | --- | --- |
| `node --test scripts/tests/check-public-paths.test.cjs` | 25 de 25 | 25 de 25 |
| Mutações em cópia, com controle verde | 33 de 33 detectadas | 33 de 33 detectadas |
| Clone limpo de `81618d5` | saída 0 | saída 0 |

- Árvore real: `node scripts/tests/check-public-paths.cjs --user "$USERNAME"` saiu 0, com 4 exceções legadas e 284 arquivos no grupo histórico.
- Em clone descartável, um byte a mais em `BATCH-078-css-audit.json` reprovou no disco e no índice. Uma cópia de `BATCH-079-worktree-audit.json` em `memory/raw/` só avisou antes do `git add` e reprovou depois.

### Limitações

- **A CI não aplica a guarda ao repositório.** Ela roda só os testes do verificador, e um push que mude só `completions/` ou `memory/raw/` nem a dispara. A barreira é o comando local antes do commit.
- A lista de extensões é a da requisição. Outros formatos, como `.xz`, `.bz2` e `.sqlite3`, passam se tiverem até 256 KB.
- O nome só é ocultado como palavra inteira: colado a outras letras, como em `relatorioFulano`, continua visível.
- Se o nome da conta for uma palavra comum, ela também some dos caminhos exibidos.
- A classificação de dados privados do REP-038 usa caminhos e nomes; não é leitura integral dos 805 arquivos.

## Revisão independente da rodada 1

Parecer: **favorável com ressalvas**. O R1 bloqueia o commit do REP-038.

| Achado | Tratamento na rodada 2 |
| --- | --- |
| **R1, bloqueia:** o A4 dizia só citar nomes de repositórios privados, mas ao menos 14 arquivos trazem commits, branches ou worktrees. Dois documentos do B3b trazem informação interna | Corrigido: novos blocos A4a e B3c, após varredura nos 805 arquivos |
| **R2:** 15 XML com o nome da máquina, sem opção de decisão | Corrigido: bloco A4c, com alternativa e recomendação |
| **R3:** faltava dizer a Otávio que os arquivos seguem públicos | Corrigido: frase na seção 1 do REP-038 |
| **R4:** proteções que podiam sair sem reprovar teste | Corrigido: 5 testes novos, provados por mutação |
| **R5:** formatos e situações que contornam a guarda | Declarado abaixo |
| **R6:** resíduos do B2 | Declarado abaixo |
| **R7:** MB e KB em bases diferentes | Corrigido: 1 KB são 1.024 bytes e 1 MB são 1.048.576 bytes |

## Rodada 2 (Executor C, 23/12/2026)

### O que mudou

- **REP-038:** a recomendação passou de 363 para **384 arquivos a retirar (17,9 MB)** e **421 a manter (2,1 MB)**. Foram refeitos totais, bytes, hashes das listas, anexos, frase de decisão e resumos.
- **A4a, 19 arquivos:** os 14 da revisão e mais 5 achados na varredura: `BATCH-068-executor-receipt.json`, `BATCH-075-worktree-cleanup.json`, `BATCH-076-test-summary.json`, `BATCH-077-before-propagation.json` e `BATCH-078-maintenance.py`.
- **A4c, 17 arquivos:** 15 XML e 2 resumos JSON.
- **Varredura:** commits, branches, caminhos, títulos e assuntos de commit dos repositórios privados vizinhos, só leitura. Nenhum sinal em A5, B2, B3a, B3b e B4.
- **Fora do inventário:** parte da informação do B3c também está em documentos de `memory/` fora das duas pastas. O REP-038 avisa; o tratamento exige item próprio.
- **Verificador:** retirada a checagem `isFile` do aviso de não rastreados. Ela não mudava o resultado em pastas e escondia do aviso um link simbólico com nome de pacote, que é recusado depois do `git add`.
- **Testes novos:** nome composto ou decomposto (NFC e NFD) e fronteira inicial do nome; caixa da pasta; objeto do índice ausente; exceção legada em repositório SHA-256; arquivo ignorado e pasta com nome de pacote no aviso.

### Evidências

| Prova | Windows, Node 24.21.0 | Linux (WSL), Node 22.24.0 |
| --- | --- | --- |
| `node --test scripts/tests/check-public-paths.test.cjs` | 30 de 30 | 30 de 30 |
| Mutações em cópia, com controle verde (33 da rodada 1 e 7 novas) | 40 de 40 detectadas | 40 de 40 detectadas |

As sete novas retiram, uma a uma: caixa da pasta, recusa de objeto ausente, NFC do texto, NFC do nome, fronteira inicial, SHA-256 e `--exclude-standard`. Na árvore real, o verificador saiu 0.

### Contornos que restam (R5 e R6)

A lista de extensões é a da REQ-141 e não foi ampliada. Até 256 KB, passam:

- extensões fora da lista: `.zip.txt`, `.zip.001`, `.tar.xz`, `.sqlite3` e `.sqlite-wal`;
- um zip renomeado para outra extensão, porque o conteúdo não é examinado.

Com `git update-index --assume-unchanged`, a alteração só no disco não é vista. O índice continua examinado, e é ele que se publica.

No B2, quando o nome tem espaço ou hífen, a saída local ainda mostra partes dele: com `fulano silva`, os argumentos `--fulano` e `--fulano-silva` aparecem como foram digitados. O mesmo vale para caminhos.

## Revisão independente da rodada 2

A revisão confirmou blocos, contagens e hashes e apontou quatro itens. O N1 bloqueia o commit.

| Achado | Tratamento na rodada 3 |
| --- | --- |
| **N1, bloqueia:** trechos que permitiam deduzir dado do ambiente, neste lote e no REP-038 | Corrigido: trechos retirados e limpeza neutra no script do Anexo D |
| **N2:** faltava resposta pronta para A4c e B2b | Corrigido na seção 1 do REP-038 |
| **N3:** submódulo nas pastas de evidência perdia a mensagem própria | Corrigido: entradas de modo 160000 não são medidas e voltam a ser recusadas pelo caminho |
| **N4:** faltava teste do aviso com link simbólico | Corrigido, com `skip` explícito no Windows quando falta privilégio |

## Rodada 3 (Executor C, 23/12/2026)

- O script do Anexo D foi executado de novo depois da mudança: os 14 blocos têm as mesmas contagens e os mesmos hashes. A decisão pedida não mudou.
- Os seis arquivos da frente foram relidos em busca de outros trechos como os do N1. Não restou nenhum.

| Prova | Windows, Node 24.21.0 | Linux (WSL), Node 22.24.0 |
| --- | --- | --- |
| `node --test scripts/tests/check-public-paths.test.cjs` | 31 aprovados, 1 pulado, 0 falhas | 32 aprovados, 0 falhas |
| Quatro mutações afetadas, com controle verde | 3 detectadas | 4 detectadas |

O teste pulado é o do link simbólico, porque o Windows negou a criação. Por isso a mutação que devolve `isFile` só é detectada no Linux. As outras três são: submódulo medido como blob, objeto ausente aceito e aviso retirado. As demais mutações da rodada 2 não foram repetidas. Na árvore real, o verificador saiu 0.

## Revisão independente da rodada 3

Revisor D, 23/12/2026. Parecer: **favorável, sem bloqueio**.

- Suíte: 31 aprovados e 1 pulado no Windows; 32 aprovados no WSL.
- Os 14 blocos tiveram contagens, bytes e hashes conferidos.
- Em aberto, cosmético: trocar `lstat` por `stat` no aviso de não rastreados não reprova teste.
- Não verificado: CI publicada e link simbólico real no Windows.
- A homologação humana segue aberta.

## CI publicada · 23/12/2026

[Node CI 51443531996](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51443531996), commit `0bb1b9b`, tentativa 1: 6 de 6 jobs verdes. Testes do verificador com 32 / 0 / 0 no Windows e no Ubuntu; o teste do link simbólico, pulado no computador local, rodou nos dois. A CI não examina o repositório com a guarda. Retorno: [REP-039](../../reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md).
