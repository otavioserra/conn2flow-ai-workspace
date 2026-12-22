# ARCH-011: MDD Hub & Documentation Watcher (Python) — Motor Central de Auto-Evolução e Scraping de Modelos de IA

- **Tipo**: Servidor / Hub / Auto-Evolução
- **Status**: `PROMOTED`
- **Entrega**: REQ-069 / BATCH-071, monitor local em operação supervisionada
- **Origem**: Humano-no-Loop (Engenheiro Chefe)
- **Data de Criação**: 2026-10-09

---

## 🎯 Contexto & Motivação

As ferramentas de inteligência artificial agêntica (Gemini, Antigravity, Claude Code, OpenAI Codex, Kimi, Cursor) evoluem semanalmente, lançando novos formatos de comandos, flags de CLI e parâmetros de contexto. 

O repositório central (`conn2flow-ai-workspace`) precisa de um motor de auto-evolução contínua que receba relatórios de clientes distribuídos e rastreie novidades externas da indústria sem intervenção humana manual.

---

## 📋 Escopo do Hub

1. **Linguagem & Execução**:
   - Desenvolvido em **Python**, rodando na máquina de desenvolvimento como CLI/serviço local, com capacidade de submeter PRs ou commits atômicos no repositório.
2. **Recepção e Processamento de Reports**:
   - Ingerir relatórios gerados pelos MDD Clients locais distribuídos (como o relatório `BL-028` do site), consolidando padrões recorrentes e gerando propostas de novas skills ou armadilhas.
3. **Documentation Watcher (Scraper de Conhecimento)**:
   - Monitorar documentações oficiais, changelogs e repositórios de SDKs dos modelos e clientes de IA suportados.
   - Extrair novas diretrizes e flags de ambiente automaticamente.
4. **Três Níveis de Autonomia de Evolução**:
   - `totalmente_autonomo` (`headless`): integra melhorias de documentação e novas flags sem travas em branches dedicadas.
   - `autonomo_com_report` (`monitored`): executa a melhoria e gera relatório executivo imediato em `memory/reports/`.
   - `supervisionado` (`reviewer`): coloca as propostas em uma fila de homologação para o Engenheiro Chefe.

## Operação local em 12/12/2026

Otávio aprovou o segundo parecer em 12/12/2026 e a continuidade da coleta local e da análise supervisionada. A próxima validação operacional cobre recuperação após indisponibilidade do WSL e da rede. Integração ao Home e migração à VPS permanecem etapas futuras. A aprovação do monitor não autoriza aplicar automaticamente recomendações extraídas das fontes.

O monitor da [REQ-069](../human-requests/archive/original/req-069.md) roda no modo `reviewer`. A análise compara mudanças das fontes com os arquivos locais e subsidia o [ARCH-016](ARCH-016-mcp-hub-dual-dispatch-channels-headless.md). O resultado é uma recomendação. Qualquer implementação passa pelo fluxo de aprovação do projeto.

- No Ubuntu do WSL, o workflow n8n `jJgn3Id2SPNU8Asm` grava um sinal em `~/conn2flow-stack/automation/backups/ai-watch/tick.json` às 03h15, 09h15, 15h15 e 21h15 de São Paulo. O conteúdo do sinal nunca é executado. A execução 1430 confirmou a escrita.
- As unidades de usuário `~/.config/systemd/user/c2f-docs.path` e `c2f-docs.service` acionam `mdd-hub watch --once --mode reviewer --sources memory/raw/active/ai-watch/sources.yml` na matriz pelo WSL Interop. A coleta confirmou sete fontes. O perfil local usa Markdown para Gemini e Atom para Codex e MCP Python. O feed do Codex cobre o repositório e pode omitir novidades exclusivas da extensão.
- A última coleta válida de cada fonte fica em `memory/raw/archive/watcher-state/`. As diferenças vão para `memory/raw/inbox/`. Na próxima coleta após uma interrupção, o monitor compara o estado corrente ao último salvo. Mudanças intermediárias já removidas do feed podem se perder.
- O passo local `%LOCALAPPDATA%/Conn2Flow/AIWatch/revisar.ps1` solicita ao Codex uma análise somente leitura na primeira rodada, em dias com alterações ou após sete dias sem parecer. O limite é um parecer bem-sucedido por dia. Saída em `memory/raw/active/ai-watch/parecer-*.md`. Preservar o perfil de fontes durante a curadoria de arquivos temporários.
- Verificar o resultado do serviço com `journalctl --user -u c2f-docs.service -n 12` e a data do parecer. O sucesso do n8n comprova apenas o sinal. Para pausar a agenda, desativar o workflow. Para repetir a coleta, usar `systemctl --user start c2f-docs.service`.

### Verificação de 12/12/2026

O primeiro parecer às 15h21 foi inconclusivo por falha na aprovação automática de leitura. O passo revisado entrega ao modelo trechos selecionados pela entrada padrão. A análise das 15h22 cobriu sete fontes e a repetição das 15h23 não gerou outra análise. O prefixo `parecer-validado-` indica apenas verificação de formato e presença de referência local. Conferir fatos nas fontes antes de abrir uma implementação. Não houve teste de reinicialização do WSL nem de desconexão prolongada.

### Integração futura

Expor na central de robôs do [ARCH-HOME-019](../../../conn2flow-home/memory/backlog/ARCH-HOME-019-home-master-navegacao-e-central-robos.md) a última coleta válida por fonte, falhas, fila e parecer. Para operação com a estação desligada, mover coleta e fila para a VPS, preservando a revisão local do repositório ao reconectar. Deduplicar por fonte e digest e manter um único agendador ativo.
