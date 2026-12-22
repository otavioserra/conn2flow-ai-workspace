#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
    echo "Usage: install-spec-driven-cursor-kit.sh <target-repo-path> [--force] [--agent-prefix <prefix>] [--language <pt-br|en>] [--dry-run] [--migrate-sdd]" >&2
    exit 1
fi

target_root="$1"
shift
force="false"
agent_prefix=""
language="pt-br"
dry_run="false"
migrate_sdd="false"

while [[ $# -gt 0 ]]; do
    case "$1" in
        --force)
            force="true"
            ;;
        --dry-run)
            dry_run="true"
            ;;
        --migrate-sdd)
            migrate_sdd="true"
            ;;
        --agent-prefix)
            [[ $# -ge 2 ]] || { echo "Missing value for --agent-prefix" >&2; exit 1; }
            agent_prefix="$2"
            shift
            ;;
        --language)
            [[ $# -ge 2 ]] || { echo "Missing value for --language" >&2; exit 1; }
            language="$2"
            shift
            ;;
        *)
            echo "Unknown argument: $1" >&2
            exit 1
            ;;
    esac
    shift
done

if [[ "$language" != "pt-br" && "$language" != "en" ]]; then
    echo "Invalid language: $language. Use pt-br or en." >&2
    exit 1
fi

if [[ -n "$agent_prefix" && ! "$agent_prefix" =~ ^[A-Za-z0-9._-]+$ ]]; then
    echo "Invalid agent prefix. Use letters, numbers, dots, underscores, or hyphens." >&2
    exit 1
fi

script_dir="$(cd "$(dirname "$0")" && pwd)"
language_root="$(cd "$script_dir/../templates/$language" && pwd)"
template_root="$(cd "$language_root/templates/spec-driven-project-cursor-kit" && pwd)"
memory_boilerplate_root="$(cd "$language_root/mdd-boilerplate/memory" && pwd)"

# Single memory (REQ-114, CR-002 R2): select or migrate memory/ before any write.
# shellcheck source=lib/mdd-memory.sh
source "$script_dir/lib/mdd-memory.sh"
memory_rc=0
mdd_memory_prepare "$target_root" "$memory_boilerplate_root" "$dry_run" "$migrate_sdd" "$template_root" .cursorrules .cursor || memory_rc=$?
if [[ "$memory_rc" -ne 0 ]]; then
    exit "$memory_rc"
fi
if [[ "$dry_run" == "true" ]]; then
    echo "Dry run finished: nothing was written (neither kit files nor memory)."
    exit 0
fi

mkdir -p "$target_root"
target_root="$(cd "$target_root" && pwd)"
installed_files=()

copy_cursor_file() {
    local source_path="$1"
    local destination_path="$2"
    mkdir -p "$(dirname "$destination_path")"

    if [[ -e "$destination_path" && "$force" != "true" ]]; then
        echo "Skipping existing file: $destination_path"
        return 0
    fi

    cp "$source_path" "$destination_path"
    installed_files+=("$destination_path")
    echo "Installed: $destination_path"
}

copy_cursor_tree() {
    local source_root="$1"
    local destination_root="$2"
    mkdir -p "$destination_root"

    while IFS= read -r -d '' entry; do
        local relative_path="${entry#$source_root/}"
        local target_path="$destination_root/$relative_path"
        if [[ -d "$entry" ]]; then
            mkdir -p "$target_path"
        else
            copy_cursor_file "$entry" "$target_path"
        fi
    done < <(find "$source_root" -mindepth 1 -print0)
}

set_agent_identity() {
    local agent_name="sdd-executor"
    [[ -z "$agent_prefix" ]] || agent_name="$agent_prefix-sdd-executor"
    for file in "${installed_files[@]}"; do
        sed -i.bak "s/{{AGENT_NAME}}/$agent_name/g" "$file"
        rm -f "$file.bak"
    done
}

copy_cursor_file "$template_root/.cursorrules" "$target_root/.cursorrules"
copy_cursor_tree "$template_root/.cursor" "$target_root/.cursor"
set_agent_identity
mdd_final_check "$target_root"

echo "Spec-Driven Cursor Kit installation finished."
