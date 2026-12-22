# Spec-Driven Project Copilot Kit

Este kit é um ponto de partida para repositórios que usam `memory/` (MDD, com SDD como fundamento conceitual) como fonte normativa.

## Pré-requisitos esperados no repo alvo

- `memory/README.md`
- sdd numerados com requisitos e contratos
- `memory/human-requests/` para intake humano não normativo
- `memory/process/`
- `memory/change-requests/`
- `memory/reviews/`
- `memory/implementation/`
- `memory/validation/`
- `memory/decisions/`

## O que entra no kit

- `.github/copilot-instructions.md`: regras sempre ativas para trabalho ancorado em sdd.
- `.github/instructions/*.instructions.md`: regras para sdd, código Python e testes.
- `.github/agents/*.agent.md`: coordenação, implementação de batch e review.
- `.github/prompts/*.prompt.md`: kickoff, continuidade, review e change request.
- `.github/skills/*/SKILL.md`: workflow SDD e validação local.
- `.github/hooks/*.json` e `.github/hooks/scripts/*`: lembrete leve de início de sessão.

## Instalação

1. A partir da raiz de `conn2flow-ai-workspace`, rode `scripts/install-spec-driven-copilot-kit.ps1 -TargetRepoPath <repo>` ou `scripts/install-spec-driven-copilot-kit.sh <repo>`.
2. Se preferir manualmente, copie `.github` e `.github/hooks/scripts` para a raiz do repositório alvo.
3. O instalador promove automaticamente os prompts genéricos para `mdd-coordinator` e `mdd-reviewer`; se copiar manualmente, ajuste esse binding nos prompts.
4. Ajuste nomes de agentes, comandos de validação e caminhos específicos do projeto.
5. Se o repo já tiver um setup SDD especializado, não reaplique este kit genérico com force; ajuste os arquivos especializados diretamente.
6. Valide carregamento no Chat Diagnostics.

## Intake humano

Use `memory/human-requests/` para briefs humanos, pedidos soltos, rascunhos de rodada e arquivos Markdown de entrada.

Regras:

- `memory/human-requests/` não é fonte normativa.
- requisitos aprovados continuam indo para `memory/change-requests/`, `memory/reviews/`, `memory/implementation/`, `memory/validation/` e `memory/decisions/`.
- os sdd numerados continuam sendo a fonte normativa.
- quando o usuário passar apenas a pasta `memory/human-requests/`, o fluxo deve escolher `CURRENT.md`, depois `README.md`, e por fim o `.md` mais recente da pasta.

## Memória do projeto e instalação

- `memory/` é a única memória operacional do projeto. SDD continua como fundamento conceitual do MDD, não como segundo destino de instalação.
- Destino sem memória: o instalador cria só `memory/` a partir do boilerplate MDD do idioma escolhido (`--language`) e confere `memory/human-requests/CURRENT.md` e a requisição de exemplo `req-000.md`. Nunca cria a pasta legada `sdd`.
- Destino que já tem `memory/`: ela é preservada como está, inclusive vazia ou parcial, com aviso se faltar `README.md` ou `human-requests/CURRENT.md`.
- Destino com a pasta legada `sdd` (sozinha ou junto de `memory/`): sem autorização o instalador imprime o plano e sai com código 3, sem escrever nada. Use `--dry-run` (PowerShell: `-DryRun`) para ver o plano sem escrita e `--migrate-sdd` (PowerShell: `-MigrateSdd`) para autorizar a incorporação em `memory/` e a retirada da pasta `sdd` da raiz, somente após prova por SHA-256 (DEC-136).
- `--force` (PowerShell: `-Force`) vale só para arquivos do kit. Nunca decide conflito de memória, nunca sobrescreve `memory/` e nunca autoriza a retirada da pasta legada.

| Código | Significado |
| --- | --- |
| 0 | Sucesso (ou `--dry-run` com plano viável) |
| 1 | Erro de uso ou argumento |
| 2 | Destino inseguro: `memory` ou `sdd` é arquivo, link simbólico ou junção, caminho que escapa da raiz, `.mdd-migration` ocupado por arquivo, trava `.mdd-migration/.lock` presente (outra migração em andamento ou trava órfã), caminho acima do limite de 260 caracteres do Windows PowerShell 5.1 (use um caminho curto ou `pwsh`) |
| 3 | Pasta legada `sdd` sem `--migrate-sdd`: plano impresso, nada escrito |
| 4 | Conflito (conteúdo, caixa do nome, identificador, `CURRENT.md` incompatível): nada escrito; mova ou renomeie um dos lados e rode de novo |
| 5 | Falha durante a migração: destino restaurado a partir da recuperação |

Recuperação: cada migração grava `.mdd-migration/<AAAAMMDDTHHMMSSZ>/` na raiz do destino, com cópia da pasta `sdd`, `memory-before/`, manifestos TSV com SHA-256 e o arquivo `state`. Se uma execução for interrompida (`state` que não seja `completed` nem `restored`), a próxima restaura o destino a partir dela, marca o carimbo antigo como `restored` e então segue o fluxo normal em um carimbo novo. Repetir a instalação depois do sucesso não altera a memória. Trava órfã: se o instalador sair com 2 citando `.mdd-migration/.lock`, confira que nenhum instalador está rodando, remova `.mdd-migration/.lock` e rode de novo (a trava guarda PID e hora de quem a criou). No Shell, `.mdd-migration/.lock` é uma pasta com o arquivo `owner` dentro, e no PowerShell é um arquivo: remova recursivamente (`rm -r .mdd-migration/.lock` ou `Remove-Item -Recurse .mdd-migration/.lock`). O PID gravado pelo Git Bash é o do MSYS e pode não aparecer no Gerenciador de Tarefas. Mantenha `.mdd-migration/` até conferir o resultado; removê-la é decisão humana. Recomenda-se pôr `.mdd-migration/` no `.gitignore` do projeto.
