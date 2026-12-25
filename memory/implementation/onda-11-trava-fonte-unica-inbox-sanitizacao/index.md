# Index — onda-11-trava-fonte-unica-inbox-sanitizacao

| ID | Title | Executive summary | Relative link | Status |
| --- | --- | --- | --- | --- |
| BATCH-153 | Fechar 3 fugas PowerShell da trava PreToolUse e entregar FEAT-047 (instaladores pwsh 7 e presença da trava) | Três fugas PowerShell fechadas, instaladores .ps1 funcionam a partir do pwsh 7 e verificador exige a trava. Revisão favorável e CI verde; falta a homologação. | [source](<batch-153.md>) | ready-for-review |
| BATCH-154 | Fonte única para contagens, versões e kits privados PT-BR na matriz (FEAT-044) | REQ-152 executada: kits privados PT-BR com 50 skills, fonte única em scripts/docs/ e guias na 1.2.6. Revisão favorável e CIs verdes; falta a homologação. Os kits privados EN seguem com 46. | [source](<batch-154.md>) | ready-for-review |
| BATCH-155 | Blindagem contra leitura truncada (pela metade) do índice da inbox em mdd-client e mdd-hub (FEAT-045) | REQ-153 executada: índice da inbox gravado sob a mesma trava por mdd-client e mdd-hub, e leitura pela metade detectada. Revisão favorável e CIs verdes; falta a homologação. | [source](<batch-155.md>) | ready-for-review |
| BATCH-156 | Sanitização de caminhos em skills, templates, mcp-hub, scripts e mdd doctor (FEAT-038) | REQ-154 executada: nenhum arquivo rastreado traz o nome de usuário e o verificador não tem exceções. Revisão favorável. CIs verdes. Faltam a conferência dos clientes MCP e a homologação. | [source](<batch-156.md>) | ready-for-review |
