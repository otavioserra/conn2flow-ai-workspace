# Index — onda-11-trava-fonte-unica-inbox-sanitizacao

| ID | Title | Executive summary | Relative link | Status |
| --- | --- | --- | --- | --- |
| REQ-151 | Fechar 3 fugas PowerShell da trava PreToolUse e entregar FEAT-047 (instaladores pwsh 7 e presença da trava) | Cobrir 3 fugas PowerShell na trava PreToolUse, corrigir instaladores .ps1 sob PowerShell 7 e exigir presença da trava no check-installers-memory.cjs. | [source](<req-151.md>) | APPROVED |
| REQ-152 | Fonte única para contagens, versões e kits privados PT-BR na matriz (FEAT-044) | Completar as 9 skills faltantes nos kits privados PT-BR, criar verificação/geração por fonte única de contagens e versões e alinhar docs/ e README*. | [source](<req-152.md>) | APPROVED |
| REQ-153 | Blindagem contra leitura truncada (pela metade) do índice da inbox em mdd-client e mdd-hub (FEAT-045) | Garantir escrita atômica (temp + os.replace) e validação estrutural na leitura do índice da inbox em tools/mdd-client e tools/mdd-hub. | [source](<req-153.md>) | APPROVED |
| REQ-154 | Sanitização de caminhos em skills, templates, mcp-hub, scripts e mdd doctor (FEAT-038) | Eliminar as 105 exceções restantes da REQ-135 (skills, templates, mcp-hub, scripts e mdd doctor) e zerar as exceções legadas em check-public-paths.cjs. | [source](<req-154.md>) | APPROVED |
