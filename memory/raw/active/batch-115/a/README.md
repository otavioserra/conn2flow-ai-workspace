# BATCH-115 · Frente A · evidências do verificador

Saídas reais de `scripts/tests/check-agent-rules.cjs` (REQ-113 A), gravadas em 14/12/2026 pelo Subagente A.

| Arquivo | Conteúdo |
| --- | --- |
| [00-antes.txt](00-antes.txt) | Versão anterior: raiz do Core/Site exit 0 sem examinar regras; pastas explícitas exit 1; inexistente com stack trace. |
| [01-script-anterior-casos-novos.txt](01-script-anterior-casos-novos.txt) | Versão anterior (reconstruída, o arquivo não é rastreado) nos casos novos: kit legado, raiz vazia e misto retornam 0. |
| [02-comparacao-rodada-1.txt](02-comparacao-rodada-1.txt) | Raiz x `.gemini/rules`+`.claude/rules` x todas as fontes explícitas, Core e Site, rodada 1. |
| [03-comparacao-rodada-2.txt](03-comparacao-rodada-2.txt) | Mesma comparação, rodada 2 (idêntica à 1 exceto o cabeçalho). |
| [04-auto-teste-modo-padrao.txt](04-auto-teste-modo-padrao.txt) | Modo padrão: 24 casos de auto-teste OK e regras da matriz/kits conformes, exit 0. |

Rodada 1: as fixtures `private-kits/` (Frente B) ainda não existiam; ficaram pendentes.

## Fase 2 · 14/12/2026

| Arquivo | Conteúdo |
| --- | --- |
| [05-antes-fase2-kits-privados.txt](05-antes-fase2-kits-privados.txt) | Verificador da fase 1 nos kits private-project e nas fixtures `private-kits/`: kits Claude com exit 2 "alvo vazio" falso. |
| [06-fase2-kits-privados.txt](06-fase2-kits-privados.txt) | Após a fase 2: os 4 kits private-project PT/EN dão exit 0; as fixtures dão o resultado esperado pelo README de B; `*-missing-file` com `AUSENTE`, exit 1. |
| [07-fase2-comparacao-rodada-1.txt](07-fase2-comparacao-rodada-1.txt) | Core/Site, raiz x pastas x todas as fontes explícitas, incluindo CLAUDE.md e `.github/instructions`. |
| [08-fase2-comparacao-rodada-2.txt](08-fase2-comparacao-rodada-2.txt) | Rodada 2, idêntica à 1 exceto o cabeçalho. |
| [09-fase2-auto-teste-modo-padrao.txt](09-fase2-auto-teste-modo-padrao.txt) | Modo padrão: 32 casos OK, exit 0. |

## Rodada 3 · revisão independente (I-1, M-1..M-5, R-4) · 14/12/2026

| Arquivo | Conteúdo |
| --- | --- |
| [10-rodada3-antes-casos-rev115.txt](10-rodada3-antes-casos-rev115.txt) | Casos do revisor com o verificador da fase 2: a1, a2, a3.json e a5 com exit 0 (falso sucesso); fp com falso positivo `mdd-boilerplate`. |
| [11-rodada3-depois-casos-rev115.txt](11-rodada3-depois-casos-rev115.txt) | Depois: a1 e a3.json → 2; a2, a4 e a5 → 1; fp só acusa `mdd-implementer`, porque `fp/.claude/agents` está vazio. A junction de a8 já não existia no scratch; o caso equivalente está no auto-teste. |
| [12-rodada3-comparacao-rodada-1.txt](12-rodada3-comparacao-rodada-1.txt) | Core/Site raiz x pastas, rodada 1. |
| [13-rodada3-comparacao-rodada-2.txt](13-rodada3-comparacao-rodada-2.txt) | Rodada 2, idêntica. Achados iguais aos da fase 2; só o texto "skills/prompts/agentes" mudou. |
| [14-rodada3-modo-padrao.txt](14-rodada3-modo-padrao.txt) | Modo padrão: 46 casos OK + raízes dos 6 kits Claude/private-project, exit 0. |

Core raiz: de 10 para 16 examinados, 5 divergentes antes e depois. Site raiz: de 7 para 13 examinados, 3 divergentes antes e depois. Arquivos novos (CLAUDE.md, `.claude/rules/specs-sdd.md`, `.github/instructions/*`) passam: nenhuma divergência nova.

## Rodada 4 · R-a e R-b · 14/12/2026

[15-rodada4.txt](15-rodada4.txt): `node --check` exit 0; modo padrão com 47 OK, exit 0; rev115/fn com exit 1 (linhas 2 e 3); Core raiz 16/5/16 e Site raiz 13/3/6, exit 1, sem mudança.
