---
id: "INTAKE-CORE-RELEASE-2212"
title: "Encaminhamento ao Master do Core · preservar o modo manual no Windows"
status: "DRAFT"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow"
summary_short: "O CLI direto pode perder o modo manual com mensagem multilinha. Isolar correção no Core antes de releases."
summary_medium: "Achado do REP-031, fora da autorização da segunda onda da matriz.\nSolicitar ao Master do Core REQ e BATCH próprios e prova sem publicação."
---

# Encaminhamento independente · prioridade alta

Projeto conn2flow em C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow. Origem conn2flow-ai-workspace em C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace, [REQ-120](../onda-2212/req-120.md) / [BATCH-122](../../implementation/onda-2212/batch-122.md) e [REP-031](../../reports/REP-031-onda-2212-clonagem-hub-docker-e-skills.md). Master do Core deve conferir branch e frentes em curso, evitar duplicata, atribuir REQ/BATCH locais e confirmar topologia e autonomia. Sugestão de dupla supervisionada. Sem despacho, escrita ou reserva de número no Core por esta ficha.

Avaliar cli/src/Commands/ManagerReleaseCommand.php e InstallerReleaseCommand.php. A revisão reproduziu perda de modo no Manager. Instalador verificado apenas por leitura. Prioridade máxima para impedir que manual seja interpretado como automatic. Preservar argumentos e modo explicitamente informado ou recusar antes de criar processo. Cobrir multilinha LF/CRLF, aspas, Unicode, %, !, barras, valores vazios e modo inválido. Confirmar que omissão legítima segue contrato documentado, sem aceitar perdas por truncamento. Usar consumidor falso que registre argumentos em sandbox, sem rodar scripts de release verdadeiros, rede, tag, Git remoto, deploy ou publicação. Retornar provas dos dois caminhos e limites de plataforma. Até lá evitar release direto multilinha no Windows.
