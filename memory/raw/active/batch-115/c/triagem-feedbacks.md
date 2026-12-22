# C2 · Triagem de feedbacks (Tribunal de 4 Filtros) · REQ-113 / BATCH-115 · Frente C

Data: 14/12/2026. Persona de apoio: `c2f-persona-curator`, escopo global. **Nenhum status, veredito ou regra foi alterado**; as recomendações abaixo são propostas ao Arquiteto/Master. Nenhum `mdd feedback triage` foi executado. Regras financeiras não foram tocadas. Quarentena existente preservada.

Estado atual dos sete arquivos (frontmatter): todos `status: READY`, `verdict: PENDING`. FB-012 mostra no `git diff` que estava `QUARANTINE` e foi promovido por outra frente (`promoted_by: FB-019`, recorrência de `(c2f-project-pipeline-and-tasks, gap)`); FB-016 traz `promoted_by: FB-020` (mesmo par `(c2f-tailwind-css-architecture, gap)`). Esses dois diffs são de outros agentes/lotes e foram preservados.

Budget das skills-alvo (`.gemini/skills/index.md`): executor 153/200 linhas, payment-gateways 211/300, pipeline 216/300, shell-traps 202/300, tailwind-css 133/300. Todas `OK`, nenhuma perto do teto; shell-traps e pipeline já têm `subskills/` para receitas longas.

## Resumo

| FB | Skill | Sev. | Recorr. | Evidência verificada | Recomendação | Destino sugerido |
| --- | --- | --- | --- | --- | --- | --- |
| 010 | c2f-persona-executor | medium | 2 | Sim (parcial: BATCH-353 §Achado e §Atritos) | **Aceitar**, em duas guardas curtas | executor (1 linha) + subskill `concurrent-main`/release; allowlist é do Core |
| 012 | c2f-project-pipeline-and-tasks / shell-traps | medium | 1 (+FB-019) | Sim, por relato dos lotes; não reproduzível localmente | **Fundir com FB-019** e aceitar a parte do cURL; template-load **adiar** | `c2f-shell-and-windows-traps/subskills/cli-e-ssh.md` + referência no pipeline |
| 015 | c2f-shell-and-windows-traps | low | 4 | Sim, relato de 4 ocorrências; sem teste | **Aceitar** (recorrência ≥2) | `c2f-shell-and-windows-traps/subskills/cli-e-ssh.md` |
| 016 | c2f-tailwind-css-architecture | medium | 1 (+FB-020) | **Sim, verificada no código** | **Aceitar** como nota temporária de contorno; correção é do Core | skill tailwind (3 linhas) + Core |
| 018 | c2f-payment-gateways | high | 1 | **Sim, verificada** (teste e rodadas 3/4); identificador literal **não** comprovado | **Fundir/fechar como já absorvido** (linha da matriz já existe); manter evidência sem o identificador | já em `c2f-payment-gateways` §9 (BATCH-114) |
| 019 | c2f-project-pipeline-and-tasks | medium | 2 | Sim, log do Site; sem reprodução do `type -a 7z` | **Aceitar** | pipeline, subskill `deployment-verification.md` |
| 020 | c2f-tailwind-css-architecture | medium | 2 | **Sim, verificada no código** (`gestor.php`) | **Aceitar** | skill tailwind (nota curta) |

## FB-010 · tag/release prévia e restauração de derivados antes do allowlist do Demo

- Filtro 1 (evidência): `conn2flow/memory/implementation/BATCH-353.md` linha 23 (`gestor-v3.1.5` já existia como Latest de 08/12) e linhas 101-103 (lacunas nas skills; solução validada: restaurar derivados à `HEAD`, allowlist só com arquivos do commit). Linha 81: `release.sh` exigiu árvore limpa. Evidência é de lote real do Core e confere. O comando citado (`git ls-remote --tags origin` / `gh release list`) é padrão.
- Cobertura atual: `grep` em `.gemini/skills` por `ls-remote --tags`, `gh release list` e `demo-wasm.allowlist` não acha nada; o executor e a `start-mdd-slice` só tratam reserva de numeração de REQ (via `git ls-remote --heads`), não de tag de release. Lacuna real.
- Filtro 2: severidade medium, recorrência 2 → sai da quarentena (2 ocorrências registradas no próprio FB).
- Filtro 3 (budget): executor está em 153/200, cabe 1 linha. A guarda do allowlist é específica do Core (`demo-wasm.allowlist`), nome de arquivo de produto: pode ir só na skill local do Core, não na matriz global. Advogado do diabo: só a guarda 1 é universal (checar tag/release antes de aceitar número da REQ); a 2 é regra de projeto Core e tende a `LOCAL_ONLY`.
- Recomendação: **aceitar a guarda 1** no executor (ou em `subskills/concurrent-main.md`, que já cobre integração com main concorrente) e **encaminhar a guarda 2 como `LOCAL_ONLY`** ao Core. Dependência: tradução EN + hash em `translated.json`.

## FB-012 · cURL nativo do Windows em HTTP 000/erro 43; espera por `template-load`

- Evidência: apontada para `lumix/memory/implementation/BATCH-335.md` §Rodada 2 e `conn2flow-site/memory/implementation/BATCH-187.md` §Beta e Dev. Não foi reaberta nesta triagem; é relato de lote e não houve reprodução local (o cURL do Git Bash de outra máquina não é verificável). Sem comando de reprodução, só relato → Filtro 1 parcial.
- Cobertura atual: `grep` por `curl.exe`/`System32`/`erro 43`/`HTTP 000` e por `template-load` em todas as skills = 0 resultados. `c2f-project-pipeline-and-tasks` trata de `project:deploy`, 404 de `dist/`, não de falha de transporte do cURL.
- Fundir: o FB-019 (empacotamento do `project:deploy` no Windows, 7z fora do PATH do Git Bash) e este têm a mesma causa de classe: ferramenta do Windows fora do PATH do Git Bash. Ambos devem virar um único item “preflight/diagnóstico do deploy no Windows”.
- Divisão: (a) cURL nativo = shell-traps `subskills/cli-e-ssh.md`; (b) `template-load` em iframe distribuído = `c2f-agent-visual-inspection` (skill de inspeção visual com Playwright), não `shell-traps`; **adiar (b)** até haver 2ª ocorrência, pois só tem 1 (conn2flow-site/lumix) e é micro-atrito.
- Recomendação: **fundir com FB-019 e aceitar (a)**; **adiar (b)**. O item atual deixou de estar em `QUARANTINE` por promoção; se o Master preferir manter a regra de 2 ocorrências por `(skill, kind)` sem somar skills diferentes, devolver à quarentena (FB-012 está em `c2f-project-pipeline-and-tasks` e FB-019 na mesma skill, então a promoção é coerente).

## FB-015 · PowerShell SSH remove aspas internas

- Evidência: `REQ-345 BATCH-354` (`conn2flow/memory/implementation/`); comando `ssh prod "SELECT DATABASE()"` falhou no parser bash e o payload base64 passou. Recorrência declarada = 4, severidade low → passa pelo Filtro 2 por recorrência ≥2.
- Cobertura atual: `c2f-shell-and-windows-traps` tem `subskills/cli-e-ssh.md` (92 linhas) com rsync/SSH, `sudo -u`, `npx`; **nenhuma menção** a base64, aspas internas nem `-EncodedCommand` (`grep` = 0). Lacuna real, e o assunto cabe na subskill existente.
- Cuidado: não registrar credenciais nem o host `prod`. Proposta já diz “sem interpolar credenciais e com propagação do exit code”.
- Recomendação: **aceitar**, 4 a 6 linhas na subskill `cli-e-ssh.md` (payload por arquivo protegido ou base64, exit code propagado). Sem custo de budget da skill-mãe (202/300). Tradução EN + hash da subskill (a tradução cobre subskills).

## FB-016 · `css:audit --url` documentado, mas `CssAuditCommand` não repassa

- Evidência verificada: `conn2flow/cli/src/Commands/CssAuditCommand.php`. A linha 92 monta `$cmd = [PHP_BINARY, $scriptPath, '--gestor=…']`; as linhas 94-100 só acrescentam `--env`, `--limite`, `--json`; o argv SSH (linhas 160-163) só passa `--gestor=.`, `--limite`, `--json`. `grep -n url` no arquivo = 0 resultados (nenhuma opção `url` declarada). O controlador `gestor/controladores/agents/arquitetura/css-auditoria.php` aceita `--url` (linhas 45, 126-163, modo composição). Arquivos limpos no Core (último commit `60d8547fb`). A skill tailwind (linha 59 `### c2f css:audit --url=<rota>`) e `.claude/rules/03-resources-tailwind.md` (§5) documentam a opção. Confere: documentação divergente do código.
- Pelo Princípio da Autoridade do Código, a skill **não deve ser mudada para esconder a falha**; a correção é do Core (encaminhar `--url` nos dois ramos e teste de argumentos).
- Recomendação: **aceitar** com duas saídas: (1) lote do Core corrige o comando e o teste; (2) até lá, nota de 2-3 linhas na skill tailwind “se `--url` não surtir efeito, invoque `gestor/controladores/agents/arquitetura/css-auditoria.php --url=<rota>` diretamente”, removida quando o Core corrigir. Sem aumento relevante de budget (133/300). Fora do alcance da matriz: o conserto do Core.

## FB-018 · namespace de idempotência por instalação (gateway; **severidade high**)

- Prova de isolamento (Site BATCH-199, `conn2flow-site/memory/implementation/BATCH-199.md`):
  - Rodada 3 (linha 51-53): teste Chromium real expôs colisão na primeira execução distribuída, com mesmos IDs de fixture, valor, gateway e conta sandbox retornando o mesmo PaymentIntent entre os dois sites. Correção: chave inclui a raiz canônica da instalação (fallback URL local) além de referência, gateway, valor, moeda, modalidade e tentativa anterior. Teste `testDifferentInstallationsNeverShareAnIdempotencyKey` (`tests/Unit/PHP/SubscriptionsIdempotencyReq212Test.php:66-77`): duas origens (`central.local`, `tenant.local`) com a mesma referência dão chaves diferentes e a repetição na mesma origem dá a mesma chave. “Sete testes… 61 asserções passaram” (relato do lote, não reexecutado aqui: PHP do Windows quebra por `openssl.cnf`).
  - Rodada 4 (linha 55-57): recarga e troca Stripe → Mercado Pago → Stripe nos dois Labs com PaymentIntents **distintos por instalação**. Evidência em `memory/raw/active/req212-browser/idempotency.json`: dois hosts (`conn2flow.local`, `distribuido-conn2flow.local`), `pass: true`, `errors: []`, IDs distintos por host (conferido; 8 ocorrências com prefixo comum `pi_3Ulah…` e sufixos distintos). Código: commit `f3e291ff` do Site, árvore limpa nesses arquivos.
- Identificador citado no FB: **o identificador citado no FB-018 não foi encontrado** em `memory/` e `tests/` do Site (`grep -rn` = 0), nem em `batch-114.md` além da própria nota do Master. O JSON de rodada 4 contém só IDs do pós-correção (prefixo `pi_3Ulah`). **O identificador da colisão pré-correção não está preservado em artefato do repositório**; por isso **este relatório não o reproduz** e recomenda corrigir a evidência do FB-018 para citar o arquivo e o teste, sem o ID.
- Cobertura atual: `.gemini/skills/c2f-payment-gateways/SKILL.md:205` (BATCH-114, frente B) já contém a linha “Isolamento por instalação … a chave inclui a instalação canônica e a conta/gateway (FB-018, conn2flow-site BATCH-199 Rodada 3)” na matriz de 6 casos. O item já foi absorvido na skill.
- Filtro 2: severidade high (idempotência, risco de cobrança) entra na 1ª ocorrência; recorrência 1 não é problema. Filtro 4: não tocar regras financeiras nesta frente; não há mudança nova de regra.
- Recomendação: **fundir/fechar como absorvido** na linha existente de §9 (não abrir lote novo); **registrar apenas a correção da evidência** (arquivo + teste + `idempotency.json`, sem o identificador citado no FB-018). Se o Master quiser prova reproduzível além do relato, pedir execução do PHPUnit no “ssh lab” antes de marcar `ACCEPT`. Nota: verificar se `FEAT-020` (revisão financeira independente, backlog) continua dono do teste comportamental completo; este FB não deve virar implementação direta por ser backlog.

## FB-019 · preflight do deploy no Windows: 7z no PATH do Git Bash

- Evidência: `conn2flow-site/memory/raw/active/req212-deploy-central.log` (para no empacotamento) e relato de `type -a 7z` = not found com `C:/Program Files/7-Zip/7z.exe` criando pacote de 75 MiB. Existem os logs `req212-deploy-central*.log` (initial, retry, recovery, namespace, final) em `memory/raw/active/` do Site; não reabri o conteúdo linha a linha. Recorrência 2.
- Cobertura atual: `grep` por `7z|7-Zip` em todas as skills = 0. `c2f-project-pipeline-and-tasks` (216/300) tem `subskills/deployment-verification.md` que é o lugar de diagnóstico pós-deploy.
- Advogado do diabo: a proposta “não ocultar stderr de falha” duplica a regra 4 (sem supressão de warnings). Aceitar só a parte nova: preflight `type -a 7z` / `7z.exe` no PATH e “deploy que encerra sem mensagem = ler a saída do empacotador”. E: o certo é o `c2f project:deploy` falhar com mensagem clara (correção no Core CLI), a skill é só contorno.
- Recomendação: **aceitar** (curto, na subskill `deployment-verification.md`) e **fundir o FB-012(a)** num único item “Windows: ferramentas fora do PATH do Git Bash” no mesmo lote. Encaminhar ao Core o pedido de mensagem de erro do empacotador (fora da matriz).

## FB-020 · Página Tailwind em layout sem CSS perde padding/margem

- Evidência verificada: `conn2flow/gestor/bibliotecas/gestor.php`. `gestor_css_precompiled_ordenar` está na linha 702 (a evidência cita 694-756 incluindo o docblock). O docblock (linhas ~694-700) afirma que o layout precisa declarar `theme, base, components, utilities` antes de páginas/componentes que só emitam `utilities`, senão o Preflight sobrescreve utilities. A ordem hoje é layout → dependency → page → resource → other; **sem layout com `css_precompiled` não há quem declare as camadas** e o primeiro `@layer` visto é o do sidecar da página, como descrito. Existe o modo `tailwind-page-bundle` (linhas ~727-748) que descarta sidecars isolados, que é a correção aplicada em `conn2flow-site` BATCH-228 §1.1. Arquivo `gestor.php` limpo no Core (`fda07406`).
- Cobertura atual: `grep` por `layout-precompiled|page-precompiled|@layer theme` em `.gemini/skills` = 0 resultados; a skill tailwind (133/300) não menciona o caso.
- Recorrência 2, medium → sai da quarentena. Item de framework (Core), sem nome de cliente (a rota `/subscription/` e o host `distribuido-conn2flow.local` ficam fora do texto da skill).
- Recomendação: **aceitar**, 3 a 5 linhas na skill tailwind: sintoma (`.p-8` computado `0px` em layout sem CSS próprio), causa (sidecar da página vira a 1ª folha com só `utilities`) e correção (bundle canônico `tailwind-page-bundle`, ou layout abrindo com `@layer theme, base, components, utilities;`). Correção estrutural no Core fica como item de Core. Unificar com FB-016 no mesmo lote (mesma skill-alvo, `c2f-tailwind-css-architecture`).

## Proposta de lote de evolução (somente para decisão do Arquiteto/Master)

| Lote | Skill / arquivo | Itens | Impacto de budget |
| --- | --- | --- | --- |
| E1 | `c2f-shell-and-windows-traps/subskills/cli-e-ssh.md` | FB-015, FB-012(a) | subskill; skill-mãe inalterada |
| E2 | `c2f-project-pipeline-and-tasks/subskills/deployment-verification.md` | FB-019 (+ referência de FB-012(a)) | subskill |
| E3 | `c2f-tailwind-css-architecture` | FB-016 (nota temporária), FB-020 | +6 a 8 linhas (133 → ~141/300) |
| E4 | `c2f-persona-executor` | FB-010 guarda 1 | +1 linha (153 → 154/200) |
| — | `c2f-payment-gateways` | FB-018 já absorvido; só corrigir a evidência do FB (sem o identificador citado no FB-018) | 0 |
| Core | `CssAuditCommand`, empacotador do `project:deploy`, ordenação de camadas, guarda do allowlist | FB-016, FB-019, FB-020, FB-010 guarda 2 | fora da matriz |

Cada alteração de skill PT exige tradução EN e hash em `scripts/skills/translated.json` e `c2f-multilingual-skills-governance`; nenhuma foi feita aqui.

## Limitações

- Não reexecutei testes PHP nem comandos de Windows (cURL, 7z, SSH); verifiquei código e artefatos de lote. Itens FB-010, 012, 015 e 019 dependem de relato do lote, sem reprodução nesta triagem.
- A “aceitação” é recomendação; a triagem formal (`mdd feedback triage`) fica para o Arquiteto.
- As contagens de budget vêm de `.gemini/skills/index.md`, que está modificado por outro lote em andamento.
