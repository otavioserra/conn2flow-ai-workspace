# 01 Workflow

Este arquivo descreve o fluxo de transição dos artefatos MDD para o desenvolvimento seguro do repositório `conn2flow-ai-workspace`.

---

## Ondas de execução · orientação permanente de Otávio em 22/12/2026

Cada bloco começa em conversa nova com um Arquiteto de Execução. Preferir três ou quatro REQs, admitir cinco ou até seis quando coesas. Separar blocos maiores e antecipar a divisão se houver contratos, repositórios ou riscos distintos. Entregar ao Master o estado persistido e encerrar a conversa ao fim do bloco. A próxima conversa retoma pelos documentos, sem depender do histórico do chat. O Master mantém a continuidade até a próxima transferência.

Até quatro subagentes diretos simultâneos, inclusive um revisor independente e um responsável pelo Git. Sem redelegação. Opus 5.6 Medium como padrão, Sonnet 5.6 Medium para tarefas simples conforme disponibilidade verificada. A coordenação responde pela integração e ordem das operações. Por determinação expressa de Otávio, o subagente Git executa os comandos autorizados sob essa coordenação. Nenhum outro agente altera o índice Git ou a branch.

### Abertura e fechamento de cada onda

1. Antes de novas escritas, verificar raiz, branch, destino, HEAD local e remoto, CI, stage, diferenças e não rastreados. Classificar pendências por origem, revisão e REQ. Registrar a contagem inicial. Não esperar a árvore acumular arquivos para conferir.
2. Na abertura, consolidar as entregas anteriores revisadas e ainda locais. Ao fechar, consolidar as entregas do bloco após revisão independente. Dividir por escopo e conferir o diff preparado. Usar caminhos explícitos. Preservar trabalho alheio, exclusões sem confirmação, dados privados, filas, recibos operacionais, travas e material sem origem comprovada. Evidências publicáveis exigem conferência de conteúdo. Não limpar a árvore por conveniência.
3. Antes de alterar stage ou HEAD, identificar sessões afetadas e avisar autor, papel, projeto, branch, base, lote e operação. Até prova do MCP, coordenar manualmente. Com conversa encerrada e transferência registrada, usar o recibo de encerramento. Com sessão ativa, exigir prontidão explícita. Sem resposta de sessão afetada ou com divergência, suspender a operação conflitante. Revalidar a base imediatamente antes de publicar. Nunca forçar push.
4. Commit e push seletivos estão autorizados na abertura e no fechamento das ondas da matriz na main para o remoto origin. Em outro projeto, observar o destino e a autorização do bloco. Verificar o hash remoto e a CI, comunicar o novo HEAD e exigir releitura da base por quem continua. Informar commits, resultado, pendências e contagem final. Se não houver conteúdo elegível, registrar o motivo. Não criar commit vazio.
5. Parecer técnico favorável permite avançar com homologação humana pendente pelo uso. Somente Otávio homologa. Preservar falhas e ressalvas. Não arquivar pendentes, publicar releases ou executar deploy por força desta autorização.

### Estratégia aprovada por Otávio em 22/12/2026

As doze decisões abaixo orientam a fila. Cada projeto conserva seu escopo, evidências e pré-requisitos. A onda da matriz já acionável abrange somente REQs 130 a 132 e a consolidação Git.

1. Corrigir o indexador PHP da inbox no Core em lote próprio.
2. Priorizar a preservação do modo manual de release no Windows no Core.
3. Após validar os kits, distribuir regras nos seis satélites com divergência, um projeto por vez.
4. Ignorar travas temporárias de sessão no Git, com regra restrita ao padrão de trava.
5. Listar e preservar arquivos exclusivos dos satélites no sync reverso, sem incorporação automática.
6. Ensaiar a retenção em cópia. Manter arquivamento real suspenso conforme REP-033.
7. Preparar o provisionamento do Gestor no Home e respeitar as provas de prontidão antes da instalação real.
8. Compartilhar serviços entre Home e VS Code.
9. Integrar o Kanban real em leitura após o protótipo.
10. Coordenar commit e push seletivos na abertura e no encerramento das ondas.
11. Planejar e provar privadamente a comunicação entre dois servidores MCP conforme ARCH-024.
12. Adiar exposição pública até concluir a arquitetura de segurança e deliberar sobre abertura.

Preservar a evolução contínua das skills e a portabilidade entre agentes e fornecedores. No bloco seguinte da matriz, priorizar as confirmações de destino remoto no painel e a preservação de anotações concorrentes no Client. Seguem a identificação estruturada de autor e data da homologação, a política da matriz e os boilerplates. Os dois falsos positivos do verificador ficam para depois. Ver [REP-033](../reports/REP-033-onda-2212-r3-painel-recibos-retencao-e-kits.md).

## 1. Fluxo de Estados

```
[Intake Humano] ➔ [req-XXX.md] ➔ [Change Request / Batch] ➔ [Handoff ao Executor] ➔ [Código & Validação] ➔ [Review & Aceite]
```

---

## 2. Regras de Edição de Arquivos (Fronteiras)
Para manter o modelo de Agente Duplo operando de forma resiliente:

*   **Normativo (Arquiteto gerencia, Executor lê)**:
    - `memory/SPEC.md`
    - `memory/00-baseline-architecture.md`
    - `memory/decisions/DECISION-LOG.md`
    - O executor **não** edita estes arquivos diretamente para evitar desvio arquitetural.
*   **Operacional (Executor atualiza, Arquiteto monitora)**:
    - `memory/implementation/BATCH-INDEX.md` e lotes associados.
    - `memory/validation/VALIDATION-CHECKLIST.md`.
    - O executor edita estes arquivos para marcar tarefas concluídas e colar relatórios de execução de testes locais.

---

## 3. Fluxo de Mudança de Código
1. O Arquiteto atualiza os planos na pasta `memory/` e atualiza `memory/human-requests/CURRENT.md` apontando para o arquivo `req-XXX.md` correspondente.
2. O usuário roda o Executor.
3. O Executor lê a demanda ativa e modifica os códigos dos scripts ou arquivos de templates.
4. O Executor executa os testes de instalação locais.
5. O Executor atualiza o status de progresso das tarefas no lote e adiciona a evidência do resultado dos testes em `memory/validation/VALIDATION-CHECKLIST.md`.
6. O Executor avisa o usuário sobre a conclusão das modificações locais de baixo nível.
7. O usuário inspeciona o Git Diff e faz o commit dos arquivos no repositório.

---

## 4. Caminhos locais em documentos publicados

Arquivo rastreado não leva o nome de usuário da máquina (REQ-135):

- **Texto e exemplos:** `%USERPROFILE%/OneDrive/Documentos/GIT/<projeto>`. Em PowerShell, `$env:USERPROFILE`.
- **Links:** caminho relativo ao documento. `%USERPROFILE%` não resolve em link Markdown nem em `file:///`.
- **Handoff no chat:** continua levando a raiz absoluta real, como pede o `AGENTS.md`. Ao gravar o handoff em arquivo, usar a forma acima.
- **Prompt pronto:** Ao copiar um prompt pronto para o chat (por exemplo, de STARTER-PROMPTS.md), substitua %USERPROFILE% pelo caminho real: as ferramentas de leitura não expandem a variável.

Check local obrigatório antes de commit que altere documentos, a partir da raiz:

```bash
node scripts/tests/check-public-paths.cjs --user "$USERNAME"        # Git Bash
node scripts/tests/check-public-paths.cjs --user $env:USERNAME      # PowerShell
node --test scripts/tests/check-public-paths.test.cjs               # ao alterar o verificador
```

O nome é o da pasta em `Users`, que pode diferir de `USERNAME`; nesse caso, informe o da pasta. Saída 0 aprova, 1 aponta ocorrências e 2 significa que nada foi comprovado. `--list` mostra também as exceções, por classe; cada uma tem o motivo no próprio script e sai da lista quando a origem for migrada. O script examina o disco e o que está preparado no índice, e reprova se qualquer das versões tiver ocorrência. Arquivo novo só entra depois do `git add`.

`--allow-absent` fica fora do comando padrão: aceita um nome que não aparece nem nas exceções e só serve depois de conferir que o nome está certo.

A Node CI executa só a outra parte do verificador, `--archives-and-size-only`: recusa pacotes, binários e arquivos acima de 256 KB versionados em `completions/` e `memory/raw/`. Ela não procura caminhos com nome de usuário, porque não conhece o nome. CI verde não comprova ausência de caminhos locais, e o check local acima continua obrigatório antes do commit.
