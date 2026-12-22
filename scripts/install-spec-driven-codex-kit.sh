#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
WORKSPACE_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

TARGET_REPO=""
FORCE=false
AGENT_PREFIX=""
LANGUAGE="pt-br"
DRY_RUN=false
MIGRATE_SDD=false

while [[ $# -gt 0 ]]; do
    case "$1" in
        --force) FORCE=true; shift ;;
        --dry-run) DRY_RUN=true; shift ;;
        --migrate-sdd) MIGRATE_SDD=true; shift ;;
        --agent-prefix) AGENT_PREFIX="$2"; shift 2 ;;
        --language) LANGUAGE="$2"; shift 2 ;;
        *) TARGET_REPO="$1"; shift ;;
    esac
done

if [[ -z "$TARGET_REPO" ]]; then
    echo "Usage: $0 <target-repo-path> [--force] [--agent-prefix <prefix>] [--language pt-br|en] [--dry-run] [--migrate-sdd]"
    exit 1
fi

if [[ "$LANGUAGE" != "pt-br" && "$LANGUAGE" != "en" ]]; then
    echo "Invalid language: $LANGUAGE. Use pt-br or en." >&2
    exit 1
fi

TEMPLATE_ROOT="$WORKSPACE_ROOT/templates/$LANGUAGE/templates/spec-driven-project-codex-kit"
MEMORY_BOILERPLATE_ROOT="$WORKSPACE_ROOT/templates/$LANGUAGE/mdd-boilerplate/memory"

# Single memory (REQ-114, CR-002 R2): select or migrate memory/ before any write.
# shellcheck source=lib/mdd-memory.sh
source "$SCRIPT_DIR/lib/mdd-memory.sh"
MEMORY_RC=0
mdd_memory_prepare "$TARGET_REPO" "$MEMORY_BOILERPLATE_ROOT" "$DRY_RUN" "$MIGRATE_SDD" "$TEMPLATE_ROOT" CODEX.md AGENTS.md .codex || MEMORY_RC=$?
if [[ "$MEMORY_RC" -ne 0 ]]; then
    exit "$MEMORY_RC"
fi
if [[ "$DRY_RUN" == "true" ]]; then
    echo "Dry run finished: nothing was written (neither kit files nor memory)."
    exit 0
fi

mkdir -p "$TARGET_REPO"
TARGET_ROOT="$(cd "$TARGET_REPO" && pwd)"

copy_file() {
    local src="$1" dst="$2"
    mkdir -p "$(dirname "$dst")"
    if [[ -f "$dst" ]] && [[ "$FORCE" != "true" ]]; then
        echo "Skipping existing file: $dst"
        return
    fi
    cp -f "$src" "$dst"
    echo "Installed: $dst"
}

copy_tree() {
    local src="$1" dst="$2"
    mkdir -p "$dst"
    find "$src" -type f | while read -r file; do
        local rel="${file#$src/}"
        copy_file "$file" "$dst/$rel"
    done
}

# Install CODEX.md and AGENTS.md
for filename in CODEX.md AGENTS.md; do
    copy_file "$TEMPLATE_ROOT/$filename" "$TARGET_ROOT/$filename"
done

# Install .codex/ directory (settings + skills)
copy_tree "$TEMPLATE_ROOT/.codex" "$TARGET_ROOT/.codex"

# Resolve {{AGENT_NAME}}
AGENT_NAME="sdd-executor"
[[ -n "$AGENT_PREFIX" ]] && AGENT_NAME="$AGENT_PREFIX-sdd-executor"
find "$TARGET_ROOT/.codex" "$TARGET_ROOT/CODEX.md" "$TARGET_ROOT/AGENTS.md" -type f 2>/dev/null | while read -r file; do
    if grep -q '{{AGENT_NAME}}' "$file" 2>/dev/null; then
        sed -i "s/{{AGENT_NAME}}/$AGENT_NAME/g" "$file"
    fi
done
mdd_final_check "$TARGET_ROOT"
mdd_check_hook_targets "$TARGET_ROOT" "$TARGET_ROOT/.codex/hooks.json" || true

echo "Spec-Driven Codex Kit installation finished."
