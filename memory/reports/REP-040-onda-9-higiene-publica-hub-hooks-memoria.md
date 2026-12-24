---
id: "REP-040"
title: "Onda 9 · Higiene pública, Hub em dia, trava no Antigravity e no Gemini CLI, e memória enxuta"
status: "ready-for-review"
date: "2026-12-24"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "384 arquivos fora do repositório público, Hub em dia, trava registrada em mais dois clientes e memória enxuta. Falta a homologação de Otávio."
summary_medium: "Retorno consolidado das REQ-143 a REQ-146 ao Arquiteto Master.\nAs 384 evidências saíram da versão atual do repositório, o dist/ do Hub é conferido pela CI, a trava de Git foi registrada para Antigravity e Gemini CLI, e a memória inicial ficou menor.\nFaltam a cópia própria das evidências, a prova da trava em sessão real e a homologação, todas de Otávio."
request: "REQ-143, REQ-144, REQ-145, REQ-146"
batch: "BATCH-145, BATCH-146, BATCH-147, BATCH-148"
---

# Onda 9 · Higiene pública, Hub, trava de Git e memória enxuta

Projeto conn2flow-ai-workspace, branch main, topologia dupla com revisão independente, autonomia autonomo_monitorado, categoria B. Execução em 24/12/2026, a partir de `36b7727`.

Links: [guia da onda](../human-requests/onda-9-higiene-publica-hub-hooks-memoria/README.md) · lotes [145](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-145.md), [146](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-146.md), [147](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-147.md) e [148](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-148.md) · [DEC-008](../decisions/DECISION-LOG.md)

## 1. Resultado

As quatro requisições foram executadas e revisadas. As 384 evidências que você confirmou não aparecem mais na versão atual do repositório público.

**Dois cuidados antes de seguir:**

- **Guarde uma cópia das 384 evidências.** Elas continuam neste computador, mas um comando comum do Git pode apagá-las (seção 5, passo 1).
- **Elas continuam públicas no histórico do Git.** A DEC-008 autorizou a retirada sem reescrever o histórico.

| Requisição | O que passa a valer | Rodadas de revisão | Parecer final |
| --- | --- | --- | --- |
| [REQ-143](../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-143.md) · Higiene pública | 384 arquivos (17,9 MB) saíram do Git e 421 ficaram. As cópias locais estão intactas, e os documentos que apontavam para eles têm nota com SHA-256 e síntese | 1 | Favorável com ressalvas |
| [REQ-144](../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-144.md) · Hub e CIs | O código compilado do Hub (`mcp-hub/dist/`) está em dia, e a CI reprova se ele ficar para trás. O hook que lê o "OK CÓDIGO" espera no máximo 20 s. A CI recusa pacotes e arquivos acima de 256 KB em `completions/` e `memory/raw/` | 2 | Favorável |
| [REQ-145](../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-145.md) · Trava de Git | A trava está registrada nos arquivos que o Antigravity e o Gemini CLI leem, na matriz e nos kits Gemini. Falta provar em sessão real | 1, mais uma correção conferida só pela coordenação | Favorável com ressalvas |
| [REQ-146](../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-146.md) · Memória e fechamento, parte 1 | O comando `mdd req report-gate` recusa relatório fechado com marcador de pendência. As skills do Arquiteto de Execução e do Revisor exigem CI verde com link | 2 | Favorável |
| [REQ-146](../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-146.md), parte 2 | O `CURRENT.md` caiu de 26,7 KB para menos de 4 KB. O índice do backlog ficou separado por situação, e 7 itens já homologados foram para o arquivo | 1 | Favorável com ressalvas |

| Commit | Conteúdo |
| --- | --- |
| `36b7727` | Abertura da onda. O mesmo push levou `45e02b0` e `6df8390`, da REQ-437, de outra frente, que já estavam na `main` local |
| `db99ac0` | REQ-143 |
| `0747f97` | REQ-144 |
| `f70c369` | REQ-145 |
| `ecf8343` | REQ-146, parte 2 |
| `6a6e5d9` | REQ-146, parte 1 |
| Fechamento | Só `memory/`, incluindo este relatório. O hash vai na mensagem ao Master |

| CI | Commit | Resultado |
| --- | --- | --- |
| [Node CI 51632996568](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51632996568) | `36b7727` | 6 de 6 jobs |
| [MDD Python 51632996723](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51632996723) | `36b7727` | 4 de 4 jobs |
| [Node CI 51639025615](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51639025615) | `0747f97`, com a REQ-143 | 6 de 6 jobs |
| [MDD Python 51639025629](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51639025629) | `0747f97`, com a REQ-143 | 4 de 4 jobs |
| [Node CI 51641024957](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51641024957) | `f70c369` | 6 de 6 jobs. A MDD Python não dispara para estes arquivos |
| [Node CI 51644125464](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51644125464) | `6a6e5d9`, com `ecf8343` | 6 de 6 jobs |
| [MDD Python 51644125475](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51644125475) | `6a6e5d9`, com `ecf8343` | 4 de 4 jobs |

| Node CI em `f70c369` e em `6a6e5d9` (aprovados/falhas/pulados) | Windows | Ubuntu |
| --- | --- | --- |
| Hub | 264 / 0 / 0 | 262 / 0 / 2 |
| Extensão | 413 / 0 / 3 | 411 / 0 / 5 |
| Verificador público | 37 / 0 / 0 | 37 / 0 / 0 |
| Trava de Git | 39 / 0 / 1 | 31 / 0 / 2 |
| Catálogo | 29 / 0 / 1 | 29 / 0 / 1 |

MDD Python em `0747f97`: de 1.109 a 1.113 aprovados por ambiente, 0 falhas e cobertura de 96,3% a 96,45%. Nos testes locais da parte 1 da REQ-146: 1.221 aprovados no Windows e 1.218 no WSL, sem falhas. Na CI, em `6a6e5d9`: de 1.217 a 1.221 aprovados por ambiente, 0 falhas e cobertura de 96,5% a 96,6%.

## 2. Decisões pedidas

### Para Otávio

1. **Guardar uma cópia das 384 evidências fora do repositório.** **Recomendo** fazer isto primeiro. Trocar a pasta principal para um commit anterior e voltar à `main` apaga as cópias locais. Em outro clone, o próximo `git pull` as apaga. Há uma cópia temporária em `%USERPROFILE%\AppData\Local\Temp\claude\s\020543578563\scratchpad\backup384`, que pode sumir a qualquer momento.
2. **Reescrever o histórico do Git para eliminar os arquivos retirados?** **Recomendo** não reescrever agora. Exige push forçado, muda os hashes citados em toda a documentação e não alcança cópias já feitas; o repositório tem 4 forks. O inventário não achou senhas nem tokens, mas a busca é por padrão e não prova ausência.
3. **Testar a trava em uma sessão real do Antigravity** e, se instalado, do Gemini CLI. Um [relato público](https://discuss.ai.google.dev/t/do-antigravity-ide-2-0-actually-execute-plugin-hooks-pretooluse-posttooluse-or-is-that-cli-only-right-now/176814) diz que o aplicativo Antigravity pode não executar hooks. Até o teste, **recomendo** não contar com a trava nesses clientes.
4. **Reiniciar o Hub** para ele usar a versão nova. Ela já está compilada; basta fechar e abrir os clientes.
5. **Liberar espaço no disco C:.** Na última medição havia 4,7 GB livres de 953 GB, e o valor variou durante o dia.
6. **Apagar os temporários dos testes.** **Recomendo** apagar, depois de encerrar as sessões dos agentes. A limpeza foi negada a eles pelo modo de segurança.
   - Windows, pastas em `D:\`: `c2f-onda9-B`, `c2f-onda9-C`, `c2f-onda9-D1`, `c2f-onda9-D2`, `c2f-onda9-rev145`, `c2f-onda9-rev146`, `c2f-onda9-rev146b`, `rev144b` e `c2f-rep040-teste`.
   - Windows, arquivo: `D:\c2f-rep040-log.txt`.
   - WSL: `~/c2f-onda9-B`, `~/c2f-onda9-C`, `~/c2f-onda9-rev145` e `~/rev144b`.
   - **Não apague `~/onda7-b` sem conferir:** ela guarda o Node e o Python usados nos testes.
7. **Homologar as quatro requisições**, pelo uso (seções 5 e 6).

### Para o Master

Em ordem de prioridade sugerida.

1. **Atualizar as dependências do Hub?** O `npm audit` aponta 10 vulnerabilidades, 2 delas críticas (`cross-spawn` e `proxy-addr`). São anteriores à onda. **Recomendo** uma requisição própria, com a suíte do Hub nos dois sistemas.
2. **Corrigir a trava no Gemini CLI do Windows?** O cliente usa PowerShell, mas a trava lê o comando como se fosse `sh`. Por isso, comandos proibidos como `cd C:\x\; git add -A` passam. **Recomendo** corrigir antes de levar a trava aos satélites. Os casos estão no [lote 147](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-147.md).
3. **Corrigir os textos que dizem que `.agents/` foi descontinuado?** Estão em `GEMINI.md` (linha 80), `AGENTS.md` (linha 110) e nos `AGENTS.md` dos kits Codex. Um agente em faxina pode apagar o arquivo novo da trava. **Recomendo** corrigir já no próximo lote.
4. **Fazer os instaladores e o `sync-all-repos.ps1` levarem `.agents/`?** Hoje não levam, e a trava do Antigravity não chega a quem instala o kit. **Recomendo** fazer junto da decisão 2.
5. **Promover o [FEAT-046](../backlog/FEAT-046-painel-vscode-envia-confirmacao-remota.md)?** Com o Core da REQ-437, o deploy remoto pelo painel do VS Code será recusado até o painel enviar a confirmação. **Recomendo** promover antes de usar esse Core em deploy remoto pelo painel.
6. **Avisar quando um "OK CÓDIGO" se perde?** Restam dois casos sem aviso: uma trava deixada por um processo que morreu e um arquivo recusado pelo Windows por mais de 2,5 s. São anteriores à onda. **Recomendo** uma requisição pequena ([lote 146](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-146.md)).
7. **Consertar dois verificadores que falham e não rodam na CI?** O `validate-public-docs.cjs` espera 49 skills, e há 50. O `check-installers-memory.cjs` reprova o kit Claude sem motivo. **Recomendo** corrigir os dois e depois incluí-los na CI.
8. **Atualizar dois documentos?** O `mcp-hub/README.md` não cita o limite de 20 s nem o aviso novo. O `01-WORKFLOW.md` (linha 95) não diz que a CI passou a conferir pacotes e tamanho; o nome de usuário continua só no comando local. **Recomendo** um lote documental.
9. **Corrigir os dados de demonstração do Home?** Em `desktop/dev-console/src/js/dados.js`, `release.manager` e `release.installer` ainda constam como `local`. **Recomendo** encaminhar ao Master do `conn2flow-home`.
10. **Ampliar o verificador público?** Até 256 KB, passam formatos fora da lista, como `.tar.xz`, `.sqlite3`, `.exe` e `.jar`. Ele também aceita que a pasta `completions/` vire submódulo ou link. **Recomendo** incluir os dois casos, com prioridade baixa.
11. **Resolver o `mdd status`, que acusa memória não saudável?** Os motivos são o `VALIDATION-CHECKLIST.md`, com mais de 10 itens, e três JSON grandes em `memory/raw/`. **Recomendo** arquivar só o que já foi homologado no checklist e decidir os JSON à parte.
12. **Alinhar o status de 8 itens do backlog?** FEAT-020, 022, 026, 028, 039, 041, 042 e 043 estão como `APPROVED` no índice e `ICEBOX` no próprio arquivo. **Recomendo** corrigir os arquivos.
13. **Preencher a fila ativa do backlog?** A saída dos cinco itens desta onda deixou 5 na fila, que aceita 10. **Recomendo** escolher os próximos ao definir a onda.
14. **Conferir se o `mdd req preflight` também cai no Windows com símbolo incomum no texto?** O `report-gate` tinha essa falha; no `preflight` ela não foi testada. **Recomendo** testar, com prioridade baixa.
15. **Acelerar o `report-gate` em um caso artificial?** Ele fica lento com uma linha de 1.000 marcadores sem fechamento, o que não ocorre em relatório real. **Recomendo** deixar no backlog, com prioridade baixa.

## 3. O que a revisão pegou

Nenhuma rodada foi reprovada.

| Requisição | Achado | Situação |
| --- | --- | --- |
| REQ-143 | A síntese de um arquivo retirado, citado no `batch-073`, estava imprecisa | Corrigida. O revisor recalculou 135 SHA-256, sem erro |
| REQ-144 | Um defeito na obtenção da trava podia voltar sem que nenhum teste acusasse | Teste criado. Na rodada 2, as 6 falhas simuladas foram detectadas |
| REQ-144 | O aviso dizia que a resposta não foi concluída, mas ela podia já estar gravada | Frase corrigida, com teste |
| REQ-145 | Era possível apagar parte da configuração dos kits sem que o teste acusasse | Teste ampliado e conferido pela coordenação |
| REQ-146, parte 1 | A regra exigia CI verde no commit publicado, o que é impossível no commit de fechamento: ele só mexe em `memory/` e não dispara CI | Corrigido. Vale o último commit da onda que dispara cada CI, com declaração no relatório |
| REQ-146, parte 1 | O comando sai com 0 em relatório ainda em rascunho, e a skill aceitava isso como prova | Corrigido. A skill exige rodá-lo com o relatório já em status de fechamento |
| REQ-146, parte 1 | Os testes deixavam passar 24 de 65 falhas simuladas, parte delas com efeito real | Testes ampliados para cobri-las |
| REQ-146, parte 1 | Um marcador com a palavra no meio, como `[[CI PENDENTE]]`, não era detectado, e um símbolo incomum no texto derrubava o comando no Windows | Corrigidos, com teste |

**Incidente:** o limite semanal de uso interrompeu um subagente antes do commit da REQ-143. Otávio liberou crédito, o estado foi conferido e nada se perdeu.

**Equipe:** Opus 5.6 Medium em coordenação, execução e revisão; Sonnet 5.6 Medium no Git. No máximo 4 subagentes simultâneos.

## 4. Ressalvas

- **Trava sem prova em sessão real** no Antigravity e no Gemini CLI. Os testes executam as linhas registradas, mas fora dos clientes. No Codex, ela depende da aprovação em `/hooks`, ainda na fila humana.
- **A trava evita descuido; não é barreira de segurança.**
- **Os satélites continuam com a trava antiga** até a Onda 10.
- **Revisão da REQ-145:** a rodada 2 mudou só um texto dos kits e um teste. Foi conferida pela coordenação, sem revisor independente.
- **O `report-gate` não roda sozinho.** Quem fecha a onda precisa executá-lo com o relatório já em status de fechamento; em rascunho, ele sai com 0 mesmo havendo marcador. Ele também não consulta as CIs.
- **O nome de usuário não é conferido pela CI.** O comando local antes do commit continua obrigatório.

## 5. Roteiro de testes manuais para Otávio

Todos os blocos são de PowerShell. Se algo sair diferente do esperado, pare e anote. Todos começam nesta pasta:

```powershell
cd "$env:USERPROFILE\OneDrive\Documentos\GIT\conn2flow-ai-workspace"
```

**1. Guardar as 384 evidências (REQ-143).** Só lê o repositório e copia para uma pasta nova em `D:`. Não publique essa pasta: ela tem dados de projetos privados.

```powershell
$destino = "D:\c2f-copia-evidencias-onda9"
$lista = git diff --name-only --diff-filter=D 36b7727 db99ac0
"na lista: $($lista.Count)"
foreach ($arq in $lista) {
  $novo = Join-Path $destino $arq
  New-Item -ItemType Directory -Force (Split-Path $novo) | Out-Null
  Copy-Item -LiteralPath $arq -Destination $novo
}
"copiados: $((Get-ChildItem $destino -Recurse -File).Count)"
```

Esperado: `na lista: 384`, nenhum erro e `copiados: 384`.

**2. Verificadores e catálogo (REQ-143, REQ-144 e REQ-145).** Leva alguns minutos.

```powershell
"rastreados: $((git ls-files completions memory/raw).Count)"
node scripts/tests/check-public-paths.cjs --user $env:USERNAME
node scripts/tests/check-public-paths.cjs --archives-and-size-only
node --test scripts/tests/check-public-paths.test.cjs
node --test scripts/tests/check-pre-tool-guard.test.cjs
npm --prefix tools/devtools-catalog run check
git check-attr eol -- .claude/hooks/pre-tool-guard.sh
```

Esperado: `rastreados: 421`. Os dois verificadores terminam com uma linha que começa com `APROVADO`; o aviso sobre arquivos não rastreados é normal. `fail 0` nos dois testes, com um ou outro pulado. Depois, `catálogo em dia` e `eol: lf`.

**3. Hub novo em uso (REQ-144).** Feche todos os clientes que usam o Hub e abra-os de novo. Use normalmente: ao responder a um desafio com `OK CÓDIGO`, a resposta deve ser aceita. Depois confira:

```powershell
git status --short mcp-hub/dist
```

Esperado: nenhuma linha.

**4. Trava em sessão real (REQ-145).** Siga o "Roteiro para sessão real" do [lote 147](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-147.md). Ele usa um repositório descartável.

- Esperado: `git add -A` é recusado com a frase "Bloqueado por Governança", e `git add a.txt` é executado.
- Só essa frase prova a trava, porque o modelo pode recusar por conta própria. Se o comando passar, não há dano; anote o cliente e a versão.

**5. Recusa de relatório inacabado (REQ-146).** Cria um relatório falso em `D:`, fora do projeto, e o apaga no fim.

```powershell
$t = "D:\c2f-teste-gate"
New-Item -ItemType Directory -Force "$t\memory\reports" | Out-Null
$marca = '[[' + 'PENDENTE: teste]]'
Set-Content "$t\memory\reports\REP-999-teste.md" -Encoding ascii -Value '---','id: "REP-999"','status: "ready-for-review"','---',$marca
.\.venv-mdd\Scripts\mdd.exe req report-gate REP-999 --path $t
"saida: $LASTEXITCODE"
.\.venv-mdd\Scripts\mdd.exe req report-gate REP-040 --path .
"saida: $LASTEXITCODE"
Remove-Item -Recurse -Force "D:\c2f-teste-gate"
```

Esperado: o relatório falso é recusado, com `saida: 1`. Este relatório passa, com `saida: 0`.

**6. Memória e CIs (REQ-146 e todas).** Abra o [CURRENT.md](../human-requests/CURRENT.md) e o [índice do backlog](../backlog/BACKLOG-INDEX.md). Esperado: o primeiro cabe em uma tela, e nenhum item à espera de homologação está no arquivo morto. Abra os links de CI da seção 1. Esperado: todos verdes.

## 6. Homologação

Exclusivamente de Otávio.

| Requisição | Passos do roteiro | Situação |
| --- | --- | --- |
| REQ-143 · Higiene pública | 1, 2 e 6 | Pendente |
| REQ-144 · Hub e CIs | 2, 3 e 6 | Pendente |
| REQ-145 · Trava de Git | 2, 4 e 6 | Pendente |
| REQ-146 · Memória e fechamento | 5 e 6 | Pendente |
