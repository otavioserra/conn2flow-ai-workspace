---
id: "CR-002"
title: "Memória única nos instaladores dos sete kits"
status: "APPROVED"
date: "2026-12-14"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "R2 · Usar somente memory/ e incorporar o conteúdo legado com prova de integridade antes de desativar sdd/."
summary_medium: "Contrato comum aos sete pares de instaladores Shell e PowerShell.\nTestes isolados nos dois idiomas, sem migração de projetos reais."
request: "REQ-114"
---

# CR-002 · R2 · Uma única memória operacional

Diretriz de Otávio em 14/12/2026 antes do despacho. R2 substitui a proposta de convivência e o bloco anterior. SDD permanece como origem conceitual do MDD na arquitetura. Não oferecer modo SDD, fallback operacional, sincronização dupla ou nova instalação legada. O nome antigo é permitido no leitor de migração, testes, documentação de transição e evidências históricas. A aprovação desta revisão substitui a seleção de destino das DEC-003 e DEC-004 e preserva sua intenção de proteger dados e idiomas.

Proposta do Master baseada no [REP-028](../reports/REP-028-batch115-verificador-distribuicao.md). [REQ-114](../human-requests/infra-agentes/req-114.md) · [BATCH-116](../implementation/infra-agentes/batch-116.md). Somente após aprovação explícita de Otávio esta CR funciona como adendo à [SPEC](../SPEC.md), prevalecendo na seleção de memória dos sete kits, inclusive sobre a criação automática de sdd/ na seção 2 e as referências correspondentes nas seções 1, 4, 7, 9 e 11. Preservar a DEC-004 quanto a bilinguismo e histórico. Sem alterar atribuições dos documentos 00–04. Consolidação normativa pelo Master após conferir a entrega.

| Estado inicial do destino | Comportamento obrigatório em Shell e PowerShell |
| --- | --- |
| Nenhuma das duas pastas | Criar somente memory/ a partir de mdd-boilerplate/memory do idioma escolhido. Conferir CURRENT e a requisição de exemplo. |
| Somente memory/ | Preservar, inclusive se parcial ou vazia. Não criar sdd/ nem substituir conteúdo. Avisar sobre estrutura incompleta. |
| Somente sdd/ | Incorporar integralmente em memory/ pelo procedimento abaixo. Não instalar por cima do histórico. |
| Ambas | Incorporar todo conteúdo único em memory/. Conferir duplicatas por conteúdo e conflitos de identidade antes de escrever. Não operar com duas fontes. |

## Contrato de transição

1. Inventariar antes de escrever, inclusive arquivos ocultos, binários, originais arquivados, personalizações e hooks. Simulação sem escrita no destino. Mapear caminho, tamanho e SHA-256 de cada origem ao destino. Rejeitar escapes, links inseguros e arquivos ocupando o lugar das pastas.
2. Unir caminhos exclusivos. Para o mesmo caminho e conteúdo idêntico preservar uma cópia e registrar as duas origens. Conflito de conteúdo, identificador ativo, caixa de nome ou ponteiro CURRENT incompatível interrompe antes de alterar o destino e informa como resolver. Preservar ambos até resolução explícita. Não escolher pelo mais recente nem deixar --force decidir.
3. Preparar recuperação íntegra e verificável fora das árvores ativas. Preservar os originais e a procedência. Ajustar referências operacionais, pontos de entrada, índices e hooks para memory/. Nenhuma reescrita em massa do histórico. Provar equivalência dos arquivos, documentar hashes antes/depois de transformações e validar links ativos, CURRENT, REQ e BATCH quando existentes.
4. Desativar a pasta sdd/ da raiz apenas após prova completa, com opção explícita de migração e retirada autorizada pelo operador conforme DEC-136. Sem essa opção, relatar o plano e interromper a instalação legada sem escrita. Garantir recuperação após interrupção e repetição idempotente. Instalação bem-sucedida termina com uma única árvore ativa. Manter hooks fora dela e preservar customizações.

O BATCH-116 demonstra a transição apenas em destinos isolados de teste. Não intervir em projetos reais. A retirada do boilerplate legado da matriz e de aliases operacionais exige primeiro mapear consumidores em bootstrap, sync reverso, clientes, kits, regras e CI, com substituição validada em lote específico. Não apagar evidência histórica.
