---
verified_at: fb46fe7
verified_in: BATCH-094
sources:
  - ../../memory/backlog/archive/original/ARCH-018-autonomous-skills-evolution-personas-and-learnings.md
  - ../../vscode-extension/src/providers/mddHubManager.ts
  - ../../vscode-extension/package.json
  - ../../vscode-extension/src/providers/conn2flowTreeProvider.ts
  - ../../vscode-extension/src/providers/sddScopeManager.ts
  - ../../vscode-extension/src/providers/projectConflictsManager.ts
  - ../../vscode-extension/src/providers/commandRunner.ts
  - ../../vscode-extension/src/providers/hubTaskWatcher.ts
  - ../../vscode-extension/src/providers/releaseManager.ts
---


# Painel Conn2Flow Tools

[English](../en/VSCODE-DEV-TOOLS-PANEL-GUIDE.md) · [Índice da documentação](README.md)

## Versão e estado da entrega

O [manifesto](../../vscode-extension/package.json) informa a versão. Instale o VSIX empacotado localmente e abra **MDD Hub & Skills Control** pela barra de atividades do Conn2Flow.

## Como usar

1. Instale um VSIX compilado e abra o repositório no VS Code. Selecione o escopo do repositório e o projeto alvo nos Controles Principais.
2. Escolha idioma, topologia e autonomia. Abra CURRENT, sua requisição aprovada, SPEC e validação antes de iniciar trabalho.
3. Use Copiar Prompt do Executor ou Iniciar Claude Code (/goal) para o slice aprovado; acompanhe saída das tarefas, verificações e recibos. Preparar Revisão do Arquiteto abre o handoff e o Source Control sem commit ou push.

A execução de comandos depende de Workspace Trust quando exigido. Resolva contexto de repositório ausente ou alvo de projeto não configurado antes de operações contextuais.

## Árvore do painel

| Seção | Conteúdo |
| --- | --- |
| Controles Principais | Escopo do repositório, alvo, idioma, topologia, autonomia, HubTaskWatcher |
| MDD & Planejamento | Ponte de agentes, CURRENT, SPEC, verificações, requisições, lotes, backlog, decisões, handoffs e gardening |
| Core & Releases | Pipelines Core e preparação/execução protegidas de releases |
| Projetos & Ambiente de Testes | Alvos de projeto, atualizações, scaffolding e choques de entrega |
| Ambiente & Diagnóstico | Docker, logs, CSS e sincronização de skills |
| Documentação & Configurações | Guias e configuração |

A árvore usa progressive disclosure e persiste expansão. Tooltips nativos explicam finalidade e impacto. Controles Principais inicia expandido; as demais seções iniciam recolhidas.

## Escopo do repositório, idioma e autonomia

O painel lê e grava somente em `memory/`, na raiz do escopo selecionado. Se a raiz só tiver `sdd/`, ele orienta a migração (`--migrate-sdd`); se não tiver nenhuma das duas, orienta a usar **Inicializar MDD neste Projeto**. Nos dois casos nada é lido de `sdd/` nem criado. Um documento ausente não cai silenciosamente na governança de outro repositório. Documentos suportam prévia, fonte ou exibição lado a lado. A navegação do backlog lê BACKLOG-INDEX e relata divergência índice/arquivo; promoção prepara contexto sem autorizar execução.

conn2flow.language suporta auto, pt-BR e en. Rótulos da interface atualizam imediatamente; os da paleta podem exigir Reload Window. O painel suporta topologia solo/dupla/tríade e escolha de workflow supervisionado/monitorado/headless. São distintos dos modos de evolução do Hub Python.

## Choques de entrega

Selecione um projeto configurado e abra seus choques de entrega. Com mais de um Core possível, ou com a lista de projetos de outro Core, o painel recusa antes de consultar. O painel lista registros de choque do CLI, abre o diff entre versão no ar/recebida quando ambos os arquivos existem e oferece somente ações retornadas pelo CLI: sobrescrever, manter ou mesclar.

Quando mesclar está disponível, abra e edite o arquivo mesclado, salve, confirme a continuação e escolha aplicação na entrega no ar ou no ambiente de teste local (--local). Choques de arquivo retirado podem mostrar somente o arquivo no ar; choques de registro de banco podem prosseguir sem arquivos. Se nenhuma ação estiver disponível, o painel alerta e não inventa resolução. JSON CLI inválido, arquivos ausentes e falhas do CLI são apresentados ao usuário.

## Clonagem de repositórios ausentes

**Clonar Repositórios Ausentes** exige workspace confiável e Git no PATH. A clonagem roda o Git diretamente, sem terminal, mostra o andamento em uma notificação e pode ser cancelada. No fim, o painel lista o que foi clonado, o que não foi e o motivo. Um destino que já existe nunca é alterado, e uma clonagem interrompida não deixa repositório pela metade. O Git não pede senha no terminal: repositórios privados dependem do gerenciador de credenciais. Sem nenhuma saída do Git por 5 minutos, a clonagem é encerrada.

## Comandos do Core

Os comandos do Core, o release e os choques de entrega chamam o PHP diretamente, com `cli/c2f.php` e argumentos separados, sem shell. O terminal ativo não importa: PowerShell, Git Bash, cmd ou nenhum. É preciso ter o PHP no PATH, como `.exe` ou `.com` no Windows. Em comandos do Core e releases, o painel também põe o Git Bash na frente do PATH, porque os scripts do Core usam `bash` e `ssh`.

O painel recusa o início e explica o motivo quando:

| Situação | O que fazer |
| --- | --- |
| Há mais de um Core possível | Abra na janela só a pasta `conn2flow` que deseja usar. A pasta aberta vence as vizinhas |
| O Core com `cli/c2f.php` não foi encontrado | Abra a pasta `conn2flow` ou mantenha-a ao lado do projeto |
| O projeto foi lido do `environment.json` de outro Core | Deixe na janela só um Core e os projetos dele |
| O PHP não está no PATH | Instale o PHP ou corrija o PATH e reinicie o VS Code |
| O identificador do projeto é inválido | Use letras, números, `.`, `_`, `-`, `:` e `=`, sem espaços e sem `-` no início |
| O workspace não é confiável | Confie no workspace. Só comandos de leitura dispensam isso |
| Outro comando exclusivo está em andamento | Espere o término |

### Confirmação antes de gravar

Estes comandos abrem um formulário com a origem, o destino, o transporte e o que será alterado. Eles só iniciam com a caixa marcada e o botão **Executar**. Cancelar ou fechar a aba não executa nada.

| Comando | O que observar no formulário |
| --- | --- |
| **Atualizar Projeto Alvo** e **Atualizar Outro Projeto** (`project:update-all`) | O site de destino fica em modo manutenção até o fim do comando |
| **Sincronizar Core → Projeto** (`project:sync-core`) | Arquivos que só existem em `db/data` do destino são apagados |
| **Sincronizar Arquivos** (`project:sync-files`) | Sobrescreve arquivos do destino, mesmo os mais novos |
| **Atualizar Sistema Core** (`manager:update-all`) | Quem escolhe o destino é o Core: SSH, Docker, API do site ou só a compilação local. O painel lista os possíveis, na ordem de tentativa, e não sabe qual será usado |
| **Reconstruir CSS** (`css:rebuild`) | Regrava o CSS derivado no banco definido pelo `.env` da pasta local do projeto, mesmo em projeto SSH. Sem `"local": true`, o Core recusa o comando |
| Deploy (`project:deploy`) | Mostra o endereço do site que será atualizado por HTTP |
| **Distribuir Skills para Repositórios** | Lista os repositórios. Se o script tiver um alvo que o painel não reconhece, o comando é recusado. Mudanças locais nos kits e nos arquivos de instrução dos agentes se perdem |
| **Sincronizar Skills Remotas (GitHub)** | Mostra o endereço da matriz e a pasta que será atualizada |

O aviso **ATENÇÃO: ALVO REMOTO** aparece no alto do formulário quando o destino é um servidor SSH, ou um site atualizado por HTTP, sem `"local": true` no `environment.json`. Para o painel, só o valor `true`, sem aspas, conta como local. Confira o servidor antes de marcar a caixa: pode ser produção. Nesse caso, o painel não envia `--confirmar-remoto`. Se `local` estiver ausente ou for `false`, em `project:update-all` o Core recusa as etapas de CSS e de assets depois de já ter gravado arquivos e banco. Em pasta deste computador, só a etapa de CSS é recusada. O formulário avisa nos dois casos. Com o texto `"true"`, entre aspas, o Core trata o projeto como local e executa essas etapas, inclusive no servidor, mesmo com o aviso de alvo remoto na tela.

O painel relê o destino depois da confirmação. Se ele estiver ausente ou inválido no `environment.json`, ou mudar enquanto o formulário estiver aberto, o comando é recusado.

Compilar recursos (`resources:sync`) não pede confirmação, porque só altera arquivos do Core neste computador. A atualização automática de skills remotas também não: com `conn2flow.autoSyncSkills` em `auto`, você já autorizou as atualizações ao ligar a opção. Ctrl+C no terminal da tarefa interrompe um comando em andamento, e o painel informa a falha. O que já foi alterado até ali não é desfeito.

**Validar Skills** (`ai:sync`) confere as skills e seus contratos nos kits da pasta `conn2flow` e mostra uma tabela. Apesar do nome do comando, ele não altera arquivos.

## Tarefas, watcher e releases

Tarefas dedicadas rodam em diretório explícito e só têm sucesso com exit code 0. Operações exclusivas são protegidas contra execução concorrente. Ações remotas/destrutivas mostram formulário de revisão; ações de projeto exigem alvo válido e a verificação de confiança aplicável.

HubTaskWatcher observa tasks/*.json e completions/*.json e exibe estado de despacho/recibo; não executa trabalho enfileirado nem raspa documentação. A preparação de release Core guarda rascunho, verifica permissão GitHub e preflight, e só então habilita a fase separada de execução. Com mais de um Core possível, a verificação de permissão, a preparação e a execução são recusadas antes de consultar o Git ou o GitHub. A execução só aceita o rascunho preparado no mesmo Core, e a confirmação final mostra a pasta dele. Um rascunho salvo por versão anterior do painel precisa ser preparado de novo. As mensagens da tag e do commit chegam íntegras ao CLI do Core, mas no Windows ele ainda troca aspas duplas, `%` e `!` por espaço antes de criar a tag e o commit. O painel recusa mensagem vazia, com mais de uma linha, com caracteres de controle ou iniciada por `-`, porque o modo escolhido se perderia.

## MDD Hub & Skills Control

1. Instale o MDD Client. Configure `conn2flow.mddExecutable` com o caminho absoluto do executável se o VS Code não encontrar `mdd` no PATH.
2. Na pasta `mcp-hub/`, rode `npm ci` e `npm run build`. A aba inicia o `conn2flow-hub` TypeScript do checkout da matriz e o gerencia junto com o daemon do MDD Client.
3. Expanda **Servidores** para conferir o status e usar **Iniciar**, **Parar** ou **Reiniciar**. Expanda **Feedback de Skills** para abrir itens da inbox, incluir issues do GitHub e triar itens elegíveis com uma justificativa.
4. Selecione **Abrir Quadro Kanban MDD** no alto da aba ou execute o comando de mesmo nome na Paleta de Comandos. O quadro mostra backlog, requisições e lotes em seis colunas. Selecione um card para abrir o documento dele ou use **Copiar Prompt** para copiar um prompt adequado ao estágio. O quadro é somente leitura: nunca muda um status nem registra homologação. Exige Workspace Trust e um MDD Client com o comando `mdd board`.

As operações de feedback usam o CLI do Client. O [guia de CLI e MCP](GUIA-RAPIDO-CLI-E-MCP.md) descreve os conectores e o [guia de empacotamento](GUIA-PUBLICACAO-VSCODE-MARKETPLACE.md) explica a instalação do VSIX local.
