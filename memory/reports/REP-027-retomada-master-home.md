---
id: "REP-027"
title: "Retomada do Arquiteto Master — Home e AI Workspace"
status: "ready-for-review"
date: "2026-12-14"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Painel R2 aceito para piloto, planejador 2B aceito e próximo passo F3 em leitura."
summary_medium: "Transição manual do Master. Otávio homologa. Não há autorização para provisionamento, instalação ou publicação."
---

# Retomada · 14/12/2026

Leia primeiro este resumo e os dois CURRENT. Os documentos de cada frente prevalecem sobre este retrato quando forem mais recentes. Evitar carregar todo o histórico. Não é preciso solicitar de novo os relatórios das duas rodadas.

## Mandato e localização

Otávio é o Engenheiro Chefe. Persona c2f-persona-architect, Arquiteto Master. Responsável por arquitetura, planejamento, decisões, revisão estática, backlogs, requisições, pareceres, índices e consolidação MDD. Implementação, builds e testes são do Executor. Homologação exclusivamente humana. Topologia dupla, autonomia supervisionada, main. Mudanças paralelas e arquivos não versionados devem ser preservados. Nenhum commit, push, deploy, worktree, ação no Hub ou modificação de serviços por iniciativa do Master.

- Matriz conn2flow-ai-workspace em C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace. [CURRENT](../human-requests/CURRENT.md).
- Produto conn2flow-home em C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-home. [CURRENT](../../../conn2flow-home/memory/human-requests/CURRENT.md).
- Core conn2flow em C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow. Outro arquiteto conduz o Core. A pasta inicial do Codex pode ser o Core. Conferir raiz antes de escrever.

Otávio quer respostas curtas e memória detalhada com decisões, alternativas e resultados. Ele aciona Opus manualmente em nova conversa por lote ou rodada, arquiva o chat e devolve o relatório. Fornecer blocos autossuficientes com projeto, caminho absoluto, REQ/BATCH e fronteira. Paralelizar apenas escopos independentes. Não confundir autorização de avanço, recibo ou parecer com homologação. Manter por padrão conforme DEC-136.

## Revisões concluídas em 14/12

1. [REQ-033](../../../conn2flow-home/memory/human-requests/desktop/req-033.md) / [BATCH-031](../../../conn2flow-home/memory/implementation/desktop/batch-031.md) R2 em ready-for-review. Parecer favorável para piloto experimental. Tauri 2.13.1, Rust e WebView2 filha na mesma janela. Navegador externo opcional. Painel estático em home.conn2flow.local sem comandos nativos. Fechar a filha ao voltar ganha memória sem destruir o diagnóstico. Medição de cinco ciclos após 5 segundos caiu de 313–344 para 254–259 MB. Reabertura em 271–367 ms. Retenção variável na GPU. Executor informou 42/42 Rust experimental, 34/34 convencional e 9 recusas de comandos em cada geração. Hash completo conferido no lote. Executável em %LOCALAPPDATA%/c2f-home-desktop/target-painel-r2/release/conn2flow-home-desktop.exe. Evidências em memory/raw/active/batch-031/rodada2 do Home.
   - Otávio aprovou apenas a navegação geral da R1. Para R2, conferir F6 e Alt+Home com foco no conteúdo e eventual quadro escuro. A volta perde rolagem e formulários. Rever antes de integrar o Gestor. Piloto desligado por padrão. Nenhuma rodada 3 solicitada.
2. [REQ-025](../../../conn2flow-home/memory/human-requests/desktop/req-025.md) / [BATCH-023](../../../conn2flow-home/memory/implementation/desktop/batch-023.md) fase 2B R2 aceita. Lote global in-progress. Em tools/home-provision-plan/ o resumo avalia distro, TLS, resposta HTTP, login e identidade com banco e esquema nessa ordem. Só há pronto com cinco provas. Relatados 66/66, 30 cenários, 243 combinações e 14 mutações detectadas. Os quatro gates do cenário manual continuam fechados. Autorização simulada sem proteção persistente contra reuso entre documentos. Sem coletor real ou instalação. Retenção só aponta candidatos. Descarte exige confirmação específica.

## Continuidade do Master II · 14/12/2026

**Atualização após o envio dos dois blocos por Otávio.** F3 iniciado, retorno pendente. [K0.12](../../../conn2flow-home/memory/implementation/desktop/batch-025.md) favorável ao estudo. Blocos abaixo preservados como histórico. Não reenviar. Nas próximas rodadas, entregar diretamente no chat uma caixa Markdown text copiável por agente conforme c2f-persona-architect §6. Incluir ponto de partida e objetivo breve. Detalhes e aceite ficam na requisição.

Os dois CURRENT confirmam a fila manual. Pareceres R2 preservados. Nenhum despacho. BL-080 a BL-083 continuam em discussão no índice do Core. Nenhum deles impede F3 ou o estudo offline. Otávio pode avaliar o piloto R2 em paralelo. O Master consolida os controles comuns após os retornos manuais.

### Bloco 1 · F3 prioritário

O [contrato v1](../../../conn2flow-home/tools/home-provision-plan/contrato/home-provision-input-contract.json) prevê observado_em e coletor, sem mapa de validade por fato. Manter a proveniência na matriz de evidências separada. A validade do certificado não define a idade admissível da coleta.

```text
Assuma c2f-persona-executor em conversa nova.
Projeto conn2flow-home
Raiz C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-home
main, dupla, supervisionado, categoria B. Otávio autoriza apenas a fase 2C da REQ-025 / BATCH-023 ao enviar este bloco.
Leia memory/human-requests/CURRENT.md, memory/human-requests/desktop/req-025.md e memory/implementation/desktop/batch-023.md, em especial o adendo de 14/12 e o parecer da fase 2B R2.
Confira branch e status. Preserve trabalho paralelo. Atualize a Live Todo da fase. Leia home-preflight/1 e evidências locais sanitizadas. Emita home-provision-observations/1. Mapeie 39 observações, exclua os cinco registros humanos e trate estado.<passo> conforme manifesto. Origem, instante e validade na matriz separada, sem estender o JSON. Não renove dados antigos. Sem prova, use desconhecido. Documente lacunas de validade.
Cubra todos os cenários do adendo. Demonstre consumo sem autorizações com registros simulados separados, fontes preservadas e nenhuma liberação real. Sem elevação, serviços externos ou worktree. Só Otávio homologa.
Implemente o adaptador F3 somente leitura em tools/home-facts-reader/, conforme o contrato do planejador. Preserve produtores e diagnóstico embutido. Teste a separação entre observações, decisões e autorização, e a compatibilidade com o planejador em simulação. Escreva só nessa pasta, na REQ e no BATCH. Sem A14 real, provisionamento, mudanças de infraestrutura, início de distro, credenciais, publicação, Hub ou arquivos de controle comuns. Mantenha in-progress e retorne relatório manual ao Master, com evidências, limitações e pendências.
```

### Bloco 2 · K0 opcional em paralelo

[REQ-027](../../../conn2flow-home/memory/human-requests/desktop/req-027.md) e [BATCH-025](../../../conn2flow-home/memory/implementation/desktop/batch-025.md) seguem DRAFT e planned. A proposta usa a amostra do BATCH-111 diretamente. Evita depender da ativação da consulta do BATCH-112 ou da instalação do Gestor. Aguardar envio explícito.

```text
Assuma c2f-persona-executor em conversa nova.
Projeto conn2flow-home
Raiz C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-home
main, dupla, supervisionado. Ao enviar este bloco Otávio autoriza apenas o estudo documental K0, categoria B, REQ-027 / BATCH-025. Sem promoção da implementação.
Confira branch e status. Leia memory/human-requests/CURRENT.md, memory/human-requests/desktop/req-027.md e memory/implementation/desktop/batch-025.md. Preserve trabalho paralelo.
Consulte em leitura conn2flow-ai-workspace em C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace, tools/mdd-client/contracts/board-v1/README.md, schema.json e example.json da REQ-109 / BATCH-111.
Escreva apenas na seção K0 do BATCH e na lista K0 da REQ. Desenhe o quadro em Markdown, mapeie campos, exemplos, acessibilidade, isolamento e exceções conforme adendo. Registre lacunas e critérios compartilháveis com o Site. Mantenha DRAFT e planned.
Sem código, testes de runtime, dados reais, edição da matriz ou Site, Hub, controles comuns, worktree, infraestrutura, commit, push ou deploy. Retorne por Otávio ao Master com referências, resultados documentais, pendências e próxima decisão. Só Otávio homologa.
```

## Produto, dependências e horizonte

- Home básico Windows funciona sem Python. Completo usa WSL. REQ-022, 023 e 024 têm parecer favorável. Python opcional após diagnóstico nativo. Preservar o painel e a recuperação independentes do Lab. O Lab usa HestiaCP e administra os próprios serviços. A stack Ubuntu existente mantém Caddy e outros sistemas.
- Destino recomendado sujeito à aprovação de Otávio: distro Conn2Flow-Home independente, Ubuntu 26.04.1 WSL, nginx, PHP 8.5 FPM, MariaDB por socket, Core oficial sem fork, HTTPS próprio em conn2flow-home.test:8453. Não há Gestor dedicado instalado. Não confundir com conn2flow.local do Lab. Portas, memória e desligamento global do WSL são compartilhados. Não relaxar TLS. Rever E1–E6, versão, PHP corrigido pela distribuição versus REQ-290, CA, destino, backup e restauração antes do A14 real. O inventário A1–A14 fica no lote.
- [Backlog do Core](../../../conn2flow/memory/backlog/BACKLOG-INDEX.md) BL-080 instalador fixável e perfil administrativo, BL-081 TLS estrito no deploy, BL-082 prontidão e identidade, BL-083 atualização offline. Em discussão na leitura de hoje. Confirmar evolução com evidência. Sem instalar o Gestor antes de C1, sem cadastro, token ou deploy autenticado antes de C2. Verificador local pode suprir C3. C4 é para atualização. BL-079 documentação adiada. Não duplicar itens.
- Home REQ-030/031/032 e matriz REQ-111 têm parecer favorável. Estação Developer em desktop/dev-console/ é demonstração offline com oito painéis. Catálogo de 101 ações, 15 elegíveis para leitura. Prévia de release sem autorização. REQ-032 R2 usa porta 4349 quando iniciada. Aplicativo e estação ainda separados.
- Matriz REQ-109/BATCH-111 e REQ-110/BATCH-112 tiveram parecer favorável. CLI mdd board e consulta query_mdd_board comparadas em 95 cards. Ferramenta não ativada no servidor padrão. ARCH-020 acompanha 15 registros históricos sem prova suficiente. Não inventar assinaturas. ARCH-014 acompanha avisos de recibos do Hub. Ver REP-024 a REP-026 para detalhes.
- [Plano Home](../../../conn2flow-home/memory/implementation/BATCH-INDEX.md) REQ-026 instalador, 027 Kanban em leitura, 028 sincronização seletiva Online e 029 alternativa sem WSL. Preservar ideias de estação local, APIs do Core, catálogo 3D, aceleração gráfica, realidade aumentada e WebAssembly para avaliação futura.
