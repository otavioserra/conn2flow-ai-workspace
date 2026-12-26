---
id: "ARCH-021"
title: "Aprendizado contínuo e skills locais dos projetos"
status: "APPROVED"
date: "2026-12-14"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Transformar erros comprovados em habilidades reutilizáveis no projeto e medir a recorrência em sessões novas."
summary_medium: "Transformar erros comprovados em habilidades reutilizáveis no projeto e medir a recorrência em sessões novas.\nDiretriz de Otávio para planejamento posterior, sem despacho ou autorização de implementação."
---

# ARCH-021 · Aprendizado contínuo e skills locais dos projetos

Prioridade estratégica 1 de Otávio. Complementa [ARCH-018](archive/original/ARCH-018-autonomous-skills-evolution-personas-and-learnings.md) e [ARCH-019](ARCH-019-framework-agnostic-mdd-universal-installer.md). A persona c2f-persona-curator já prevê escopo local e o domínio generic do bootstrap já habilita a skill inicial. Verificar a adoção real antes de acrescentar outra ferramenta.

## Ciclo proposto

1. No fechamento de lote, o agente registra o problema, reprodução, custo, solução testada e evidência mínima sanitizada. Distinguir fato isolado, aprendizado local e procedimento reutilizável.
2. A curadoria consulta as skills existentes. Para regra recorrente ou incidente de alto risco com reprodução, propor criar ou atualizar uma skill com prefixo do projeto, gatilho, limites, procedimento, teste positivo e contraexemplo. Vincular aprendizado, REQ e BATCH. Evitar uma skill por incidente.
3. Manter uma fonte local versionada, com descoberta nos clientes instalados e escopo restrito ao projeto. Proteger alterações locais no sync, detectar colisões e evitar instruções conflitantes. Avaliar e aprovar a ativação conforme autonomia do projeto. Nenhum relato bruto ganha autoridade automática. Registrar versão anterior para reversão.
4. Encaminhar à matriz somente uma regra reutilizável entre projetos, sem dados do cliente. Curadoria global avalia a evidência antes de incorporar. Nunca publicar ou enviar automaticamente material privado.

## Prova de valor

Reproduzir um erro em projeto de teste. Em nova sessão com outro agente, comprovar descoberta da skill, resolução sem repetir o erro e ausência de acionamento no contraexemplo ou em outro projeto. Conferir que duas sincronizações preservam a skill e uma segunda ocorrência atualiza a existente. Medir tempo até resolução, reincidência por tarefa comparável, ativações indevidas e custo de contexto. Começar por propostas supervisionadas e só automatizar o que tiver avaliação repetível, autorização e reversão.
