# BATCH-115 · Frente A · evidências do verificador

Saídas reais de `scripts/tests/check-agent-rules.cjs` (REQ-113 A), gravadas em 14/12/2026 pelo Subagente A.

| Arquivo | Conteúdo |
| --- | --- |
| [00-antes.txt](00-antes.txt) | Versão anterior: raiz do Core/Site exit 0 sem examinar regras; pastas explícitas exit 1; inexistente com stack trace. |
| [01-script-anterior-casos-novos.txt](01-script-anterior-casos-novos.txt) | Versão anterior (reconstruída, o arquivo não é rastreado) nos casos novos: kit legado, raiz vazia e misto retornam 0. |
| [02-comparacao-rodada-1.txt](02-comparacao-rodada-1.txt) | Raiz x `.gemini/rules`+`.claude/rules` x todas as fontes explícitas, Core e Site, rodada 1. |
| [03-comparacao-rodada-2.txt](03-comparacao-rodada-2.txt) | Mesma comparação, rodada 2 (idêntica à 1 exceto o cabeçalho). |
| [04-auto-teste-modo-padrao.txt](04-auto-teste-modo-padrao.txt) | Modo padrão: 24 casos de auto-teste OK e regras da matriz/kits conformes, exit 0. |

> Nota de 24/12/2026 (REQ-143): 4 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/batch-115/a/00-antes.txt`, SHA-256 `5d07146b658fcc3a99710a3e39bb02488e1caec0385d9c3aebf7a8ff8fcc305a`. O que provava: a versão anterior saía com 0 na raiz do projeto sem examinar regras.
> - `memory/raw/active/batch-115/a/01-script-anterior-casos-novos.txt`, SHA-256 `ccb9cf5f376912f226573530f1244656a99fff50b2dbbb5b0123fd9454a89de9`. O que provava: a versão anterior saía com 0 em kit legado, raiz vazia e caso misto.
> - `memory/raw/active/batch-115/a/02-comparacao-rodada-1.txt`, SHA-256 `370e43b959e5eab6cdc7c691ea1b188fdf0f07cccdc3cca76aa29715f4e124de`. O que provava: raiz, pastas e fontes explícitas comparadas em dois projetos, rodada 1.
> - `memory/raw/active/batch-115/a/03-comparacao-rodada-2.txt`, SHA-256 `0a1b3d2a24e89dd6c57398b7c7436f95fedbbb6ded4b298466491fdca08c1862`. O que provava: repetição da comparação, com o mesmo resultado.

Rodada 1: as fixtures `private-kits/` (Frente B) ainda não existiam; ficaram pendentes.

## Fase 2 · 14/12/2026

| Arquivo | Conteúdo |
| --- | --- |
| [05-antes-fase2-kits-privados.txt](05-antes-fase2-kits-privados.txt) | Verificador da fase 1 nos kits private-project e nas fixtures `private-kits/`: kits Claude com exit 2 "alvo vazio" falso. |
| [06-fase2-kits-privados.txt](06-fase2-kits-privados.txt) | Após a fase 2: os 4 kits private-project PT/EN dão exit 0; as fixtures dão o resultado esperado pelo README de B; `*-missing-file` com `AUSENTE`, exit 1. |
| [07-fase2-comparacao-rodada-1.txt](07-fase2-comparacao-rodada-1.txt) | Core/Site, raiz x pastas x todas as fontes explícitas, incluindo CLAUDE.md e `.github/instructions`. |
| [08-fase2-comparacao-rodada-2.txt](08-fase2-comparacao-rodada-2.txt) | Rodada 2, idêntica à 1 exceto o cabeçalho. |
| [09-fase2-auto-teste-modo-padrao.txt](09-fase2-auto-teste-modo-padrao.txt) | Modo padrão: 32 casos OK, exit 0. |

> Nota de 24/12/2026 (REQ-143): 3 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/batch-115/a/06-fase2-kits-privados.txt`, SHA-256 `82bec4f08bc699a89ba3c14ec93904feaa128910c3722e0d5bcd6d98eb52e1f1`. O que provava: 4 kits `private-project` aprovados e fixtures com o resultado esperado.
> - `memory/raw/active/batch-115/a/07-fase2-comparacao-rodada-1.txt`, SHA-256 `8072f610e9e5dcf82699d9c00f4b341b62a05b7ff828c2c33616c96d8d81a7d6`. O que provava: comparação da fase 2 em dois projetos, rodada 1.
> - `memory/raw/active/batch-115/a/08-fase2-comparacao-rodada-2.txt`, SHA-256 `f1821c662950b4659aa0ff5e2dfc46e719bdcd56176263856ffa1918c0e9c493`. O que provava: repetição da fase 2, com o mesmo resultado.

## Rodada 3 · revisão independente (I-1, M-1..M-5, R-4) · 14/12/2026

| Arquivo | Conteúdo |
| --- | --- |
| [10-rodada3-antes-casos-rev115.txt](10-rodada3-antes-casos-rev115.txt) | Casos do revisor com o verificador da fase 2: a1, a2, a3.json e a5 com exit 0 (falso sucesso); fp com falso positivo `mdd-boilerplate`. |
| [11-rodada3-depois-casos-rev115.txt](11-rodada3-depois-casos-rev115.txt) | Depois: a1 e a3.json → 2; a2, a4 e a5 → 1; fp só acusa `mdd-implementer`, porque `fp/.claude/agents` está vazio. A junction de a8 já não existia no scratch; o caso equivalente está no auto-teste. |
| [12-rodada3-comparacao-rodada-1.txt](12-rodada3-comparacao-rodada-1.txt) | Core/Site raiz x pastas, rodada 1. |
| [13-rodada3-comparacao-rodada-2.txt](13-rodada3-comparacao-rodada-2.txt) | Rodada 2, idêntica. Achados iguais aos da fase 2; só o texto "skills/prompts/agentes" mudou. |
| [14-rodada3-modo-padrao.txt](14-rodada3-modo-padrao.txt) | Modo padrão: 46 casos OK + raízes dos 6 kits Claude/private-project, exit 0. |

> Nota de 24/12/2026 (REQ-143): 3 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/batch-115/a/12-rodada3-comparacao-rodada-1.txt`, SHA-256 `b29108626c6324503ee95f05d6aea7911b6880ca45a00429b44e1788b3eef33c`. O que provava: comparação da rodada 3 em dois projetos.
> - `memory/raw/active/batch-115/a/13-rodada3-comparacao-rodada-2.txt`, SHA-256 `ca7af1618d7e5dcacaeab03c89f3b9a0f2d65b262aaa8c447df1645345501f06`. O que provava: repetição da rodada 3, com o mesmo resultado.
> - `memory/raw/active/batch-115/a/14-rodada3-modo-padrao.txt`, SHA-256 `eb7db5bf5b5a848adf2aa1c7c4a8e98afcde2eb0304d24a0330ee863e8f240be`. O que provava: modo padrão da rodada 3, saída 0.

Core raiz: de 10 para 16 examinados, 5 divergentes antes e depois. Site raiz: de 7 para 13 examinados, 3 divergentes antes e depois. Arquivos novos (CLAUDE.md, `.claude/rules/specs-sdd.md`, `.github/instructions/*`) passam: nenhuma divergência nova.

## Rodada 4 · R-a e R-b · 14/12/2026

[15-rodada4.txt](15-rodada4.txt): `node --check` exit 0; modo padrão com 47 OK, exit 0; rev115/fn com exit 1 (linhas 2 e 3); Core raiz 16/5/16 e Site raiz 13/3/6, exit 1, sem mudança.

> Nota de 24/12/2026 (REQ-143): `memory/raw/active/batch-115/a/15-rodada4.txt` saiu do versionamento público por confirmação de Otávio (DEC-008). O link acima não abre no GitHub: o arquivo permanece só na cópia local. SHA-256 do conteúdo guardado no Git (fim de linha LF): `5b748f3d865fa1276e78e5c4cf024fff0c2064fefc13ca0e59bc77ea3a28aecf`. O que provava: sintaxe e modo padrão com saída 0 na rodada 4; dois projetos ainda com divergências próprias.
