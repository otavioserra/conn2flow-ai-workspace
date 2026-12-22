# 📦 Templates & AI Toolkits Hub — Conn2Flow AI Workspace

Este diretório armazena os moldes canônicos de kits de inteligência artificial e os boilerplates do framework **Spec-Driven Development (SDD)**, organizados por idioma.

---

## 🗂️ Estrutura de Diretórios

```text
templates/
├── pt-br/                                      <-- 🇧🇷 Moldes e Boilerplates em Português
│   ├── sdd-boilerplate/sdd/                    <-- Estrutura inicial do SDD para novos projetos
│   └── templates/
│       ├── spec-driven-project-claude-kit/     <-- Kit Claude Code (CLAUDE.md, 33 Skills, regras)
│       ├── spec-driven-project-cursor-kit/     <-- Kit Cursor IDE (.cursorrules, .cursor/rules, skills)
│       ├── spec-driven-project-copilot-kit/    <-- Kit GitHub Copilot (copilot-instructions, skills)
│       ├── spec-driven-project-gemini-kit/     <-- Kit Gemini Antigravity (GEMINI.md, skills)
│       ├── private-project-claude-kit/         <-- Kit Claude para projetos privados
│       └── private-project-copilot-kit/        <-- Kit Copilot para projetos privados
└── en/                                         <-- 🇺🇸 English Templates & Boilerplates
    ├── sdd-boilerplate/sdd/                    <-- Standard initial SDD scaffold
    └── templates/
        ├── spec-driven-project-claude-kit/
        ├── spec-driven-project-cursor-kit/
        ├── spec-driven-project-copilot-kit/
        ├── spec-driven-project-gemini-kit/
        ├── private-project-claude-kit/
        └── private-project-copilot-kit/
```

---

## 🚀 Como Injetar os Templates nos Projetos:
Use os scripts automatizados na pasta `scripts/`:
```powershell
# Exemplo para injetar o kit Claude em um projeto:
.\scripts\install-spec-driven-claude-kit.ps1 -TargetRepoPath "C:\caminho\meu-projeto" -Language "pt-br" -Force
```

Memória: os instaladores criam somente `memory/` (a partir de `mdd-boilerplate/memory/`). Com uma pasta `sdd` legada, rode primeiro `-DryRun` (Shell: `--dry-run`) para ver o plano; sem `-MigrateSdd` (`--migrate-sdd`) o instalador sai com código 3 sem escrever. Os códigos de saída 0 a 5 e a recuperação em `.mdd-migration/` estão descritos no README de cada kit.

## Canonical MDD scaffolds (REQ-071)

Both languages provide `mdd-boilerplate/memory/` with the five root documents 00–04, hierarchical indexes, backlog, decisions, human-requests, implementation, reports, validation and raw/active plus raw/archive. The `sdd-boilerplate/sdd/` scaffold is kept for history and the transition; the installers copy only `mdd-boilerplate/memory/`, and `memory/` is the single operational memory. `mdd init` creates the five documents directly without overwriting existing content.
