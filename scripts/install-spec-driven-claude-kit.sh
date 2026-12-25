#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
    echo "Usage: install-spec-driven-claude-kit.sh <target-repo-path> [--force] [--agent-prefix <prefix>] [--language <pt-br|en>] [--dry-run] [--migrate-sdd]" >&2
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
            if [[ $# -lt 2 ]]; then
                echo "Missing value for --agent-prefix" >&2
                exit 1
            fi
            agent_prefix="$2"
            shift
            ;;
        --language)
            if [[ $# -lt 2 ]]; then
                echo "Missing value for --language" >&2
                exit 1
            fi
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

script_dir="$(cd "$(dirname "$0")" && pwd)"
language_root="$(cd "$script_dir/../templates/$language" && pwd)"
template_root="$(cd "$language_root/templates/spec-driven-project-claude-kit" && pwd)"
memory_boilerplate_root="$(cd "$language_root/mdd-boilerplate/memory" && pwd)"

# Single memory (REQ-114, CR-002 R2): select or migrate memory/ before any write.
# shellcheck source=lib/mdd-memory.sh
source "$script_dir/lib/mdd-memory.sh"
memory_rc=0
mdd_memory_prepare "$target_root" "$memory_boilerplate_root" "$dry_run" "$migrate_sdd" "$template_root" CLAUDE.md .worktreeinclude .claude gestor/modulos/CLAUDE.md resources/CLAUDE.md cli/CLAUDE.md || memory_rc=$?
if [[ "$memory_rc" -ne 0 ]]; then
    exit "$memory_rc"
fi
if [[ "$dry_run" == "true" ]]; then
    echo "Dry run finished: nothing was written (neither kit files nor memory)."
    exit 0
fi

mkdir -p "$target_root"
target_root="$(cd "$target_root" && pwd)"

# Agent profiles: 'mdd' is the current family, 'sdd' the legacy one.
agent_roles=("coordinator" "implementer" "reviewer")
current_agent_family="mdd"
legacy_agent_family="sdd"

get_kit_agent_family() {
    local agents_source_dir="$1"
    local family role complete
    for family in "$current_agent_family" "$legacy_agent_family"; do
        complete="true"
        for role in "${agent_roles[@]}"; do
            if [[ ! -f "$agents_source_dir/$family-$role.md" ]]; then
                complete="false"
                break
            fi
        done
        if [[ "$complete" == "true" ]]; then
            printf '%s\n' "$family"
            return 0
        fi
    done
    printf '\n'
}

kit_agent_family="$(get_kit_agent_family "$template_root/.claude/agents")"

rename_agent_file() {
    local agents_dir="$1"
    local old_name="$2"
    local new_name="$3"
    local old_path="$agents_dir/$old_name.md"
    local new_path="$agents_dir/$new_name.md"

    [[ -f "$old_path" ]] || return 0

    if [[ -e "$new_path" ]]; then
        echo "Warning: agent kept for human review, both files exist and nothing was removed: $old_path and $new_path" >&2
        return 0
    fi

    mv "$old_path" "$new_path"
    sed -i.bak -E "s/^name:[[:blank:]]*$old_name([[:blank:][:cntrl:]]*)$/name: $new_name\1/" "$new_path"
    rm -f "$new_path.bak"
    echo "Renamed agent (local content preserved): $old_path -> $new_path"
    renamed_agent_path="$new_path"
}

update_text_file() {
    local file="$1" pattern="$2" replacement="$3"
    if grep -Eq "$pattern" "$file"; then
        sed -i.bak -E "s/$pattern/$replacement/g" "$file"
        rm -f "$file.bak"
        echo "Updated legacy agent reference: $file"
    fi
}

# After a legacy migration, references to sdd-<role> (with or without prefix)
# point to mdd-<role>, and migrated profiles list mdd-workflow when the kit ships it.
update_legacy_agent_references() {
    local repo_root="$1"
    shift
    local role_pattern="(^|[^A-Za-z0-9_])$legacy_agent_family-(coordinator|implementer|reviewer)([^A-Za-z0-9_-]|$)"
    local role_replacement="\\1$current_agent_family-\\2\\3"
    local file

    if [[ -f "$repo_root/CLAUDE.md" ]]; then
        update_text_file "$repo_root/CLAUDE.md" "$role_pattern" "$role_replacement"
    fi
    if [[ -d "$repo_root/.claude" ]]; then
        while IFS= read -r -d '' file; do
            update_text_file "$file" "$role_pattern" "$role_replacement"
        done < <(find "$repo_root/.claude" -type f -print0)
    fi

    if [[ -d "$template_root/.claude/skills/mdd-workflow" ]]; then
        for file in "$@"; do
            update_text_file "$file" "(^|[^A-Za-z0-9_-])sdd-workflow([^A-Za-z0-9_-]|$)" "\\1mdd-workflow\\2"
        done
    fi
}

migrate_agent_names() {
    local repo_root="$1"
    local kit_family="$2"
    local prefix="$3"
    local agents_dir="$repo_root/.claude/agents"
    local name_prefix role

    [[ -n "$kit_family" ]] || return 0
    [[ -d "$agents_dir" ]] || return 0

    local name_prefixes=("")
    [[ -n "$prefix" ]] && name_prefixes+=("$prefix-")

    # Legacy sdd-* profiles become mdd-* only when the kit ships mdd-*.
    if [[ "$kit_family" == "$current_agent_family" ]]; then
        local migrated_files=()
        for name_prefix in "${name_prefixes[@]}"; do
            for role in "${agent_roles[@]}"; do
                renamed_agent_path=""
                rename_agent_file "$agents_dir" "$name_prefix$legacy_agent_family-$role" "$name_prefix$kit_family-$role"
                if [[ -n "$renamed_agent_path" ]]; then
                    migrated_files+=("$renamed_agent_path")
                fi
            done
        done
        if [[ ${#migrated_files[@]} -gt 0 ]]; then
            update_legacy_agent_references "$repo_root" "${migrated_files[@]}"
        fi
    fi

    # An unprefixed install receiving a prefix keeps its local content.
    if [[ -n "$prefix" ]]; then
        for role in "${agent_roles[@]}"; do
            rename_agent_file "$agents_dir" "$kit_family-$role" "$prefix-$kit_family-$role"
        done
    fi
}

# Destination file name for a kit file, honouring the agent prefix.
agent_target_name() {
    local relative_path="$1"
    local role
    if [[ -n "$agent_prefix" && -n "$kit_agent_family" ]]; then
        for role in "${agent_roles[@]}"; do
            if [[ "$relative_path" == "agents/$kit_agent_family-$role.md" ]]; then
                printf '%s\n' "agents/$agent_prefix-$kit_agent_family-$role.md"
                return 0
            fi
        done
    fi
    printf '%s\n' "$relative_path"
}

copy_dir() {
    local source_rel="$1"
    local destination_rel="$2"
    local source_path="$template_root/$source_rel"
    local destination_path="$target_root/$destination_rel"

    mkdir -p "$destination_path"

    while IFS= read -r -d '' entry; do
        local relative_path="${entry#$source_path/}"
        local target_path="$destination_path/$relative_path"

        if [[ -d "$entry" ]]; then
            mkdir -p "$target_path"
            continue
        fi

        mkdir -p "$(dirname "$target_path")"

        if [[ -e "$target_path" && "$force" != "true" ]]; then
            echo "Skipping existing file: $target_path"
            continue
        fi

        cp "$entry" "$target_path"
        echo "Installed: $target_path"
    done < <(find "$source_path" -mindepth 1 -print0)
}

# An existing settings.json is never overwritten, not even with --force (REQ-159): it holds permissions.deny
# and hooks of the project. Only the guard registration is inserted, as text.
# merge_hook_json is a copy of the function in install-spec-driven-gemini-kit.sh; a test keeps them equal except for
# PIECE["c"]: without "hooks" in the project, only the guard goes in, not the other hooks of the Claude kit.
# Exit: 0 merged (stdout), 10 registered, 11 registered with another command, 12 not safe to edit.
merge_hook_json() { # <kit json> <user json> <container> <event> <any container: 0|1>
    { tr -d '\r' < "$1"; printf '\n\001\n'; cat "$2"; printf '\001'; } |
        MDD_C="$3" MDD_E="$4" MDD_ANY="$5" LC_ALL=C awk -v BINMODE=3 '
function token() {
    while (P <= N && index(" \t\r\n", substr(S, P, 1))) P++
    TS = P
    if (P > N) { T = "eof"; return }
    T = substr(S, P, 1)
    if (index("{}[]:,", T)) { P++; return }
    if (match(substr(S, P), STR)) T = "s"
    else if (match(substr(S, P), NUM) || match(substr(S, P), /^(true|false|null)/)) T = "v"
    else { T = "bad"; BAD = 1; return }
    P += RLENGTH
}
# id: r = root, c = container, e = event array. Records where each one starts, ends and accepts members.
function value(depth, id, key,   open, shut, child, name, start) {
    if (T == "s" || T == "v") {
        if (T == "s" && key == "\"command\"" && K[2] == E && (ANY || K[1] == C)) {
            name = substr(S, TS, P - TS)
            if (index(name, "pre-tool-guard.")) { FOUND++; if (name == KITCMD) SAME = 1; CMD = name }
        }
        return
    }
    if ((T != "{" && T != "[") || depth > 60) { BAD = 1; return }
    open = T; shut = (open == "{" ? "}" : "]")
    if (id != "") { TYPE[id] = open; OPEN[id] = P }
    token()
    if (T == shut) return
    while (!BAD) {
        child = ""; name = ""; start = TS
        if (open == "{") {
            if (T != "s") { BAD = 1; return }
            name = substr(S, TS, P - TS)
            if (depth <= 1 && index(name, "\\")) { BAD = 1; return }
            token(); if (T != ":") { BAD = 1; return }
            token()
            if (depth == 0 && name == C) child = "c"; else if (id == "c" && name == E) child = "e"
        }
        if (depth < 2) K[depth + 1] = name
        if (child != "") { if (child in START) { BAD = 1; return } START[child] = start }
        value(depth + 1, child, name)
        if (BAD) return
        if (child != "") END_[child] = P
        if (id != "") LAST[id] = P
        if (id == "e" && !("i" in START)) { START["i"] = start; END_["i"] = P }
        token()
        if (T == shut) return
        if (T != ",") { BAD = 1; return }
        token()
    }
}
function scan(text,   x) {
    for (x in START) delete START[x]
    for (x in LAST) delete LAST[x]
    for (x in TYPE) delete TYPE[x]
    S = text; N = length(S); P = 1; BAD = FOUND = SAME = 0; K[1] = K[2] = ""
    if (substr(S, 1, 3) == "\357\273\277") P = 4
    token(); if (T != "{") return 0
    value(0, "r", ""); if (BAD) return 0
    token()
    if (BAD || T != "eof") return 0
    return !((("c" in START) && TYPE["c"] != "{") || (("e" in START) && TYPE["e"] != "["))
}
{ ALL = (NR > 1 ? ALL "\n" : "") $0 }
END {
    STR = "^\"([^\"\\\\\001-\037]|\\\\([\"\\\\/bfnrt]|u[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F]))*\""
    NUM = "^-?(0|[1-9][0-9]*)([.][0-9]+)?([eE][-+]?[0-9]+)?"
    C = "\"" ENVIRON["MDD_C"] "\""; E = "\"" ENVIRON["MDD_E"] "\""; ANY = ENVIRON["MDD_ANY"] + 0
    cut = index(ALL, "\001")
    kit = substr(ALL, 1, cut - 1); user = substr(ALL, cut + 2, length(ALL) - cut - 2)
    if (!scan(kit) || !FOUND) exit 12
    KITCMD = CMD
    PIECE["e"] = substr(S, START["e"], END_["e"] - START["e"])
    PIECE["c"] = C ": {\n    " PIECE["e"] "\n  }"
    PIECE["i"] = substr(S, START["i"], END_["i"] - START["i"])
    if (!scan(user)) exit 12
    if (FOUND) exit (SAME ? 10 : 11)
    # Deepest level that already exists: r gets the container, c gets the event, e gets the item.
    at = "r"; piece = "c"; indent = ""
    if ("e" in START) { at = "e"; piece = "i"; indent = "    " } else if ("c" in START) { at = "c"; piece = "e"; indent = "  " }
    block = "\n" indent "  " PIECE[piece]
    if (at in LAST) { pos = LAST[at]; block = "," block } else { pos = OPEN[at]; block = block "\n" indent }
    if (index(user, "\r\n")) gsub(/\n/, "\r\n", block)
    merged = substr(user, 1, pos - 1) block substr(user, pos)
    if (!scan(merged) || !SAME) exit 12
    ORS = ""; print merged
}'
}
merge_claude_settings() { # <kit json> <user json>
    local source_path="$1" destination_path="$2" merged rc=0
    merged="$(mktemp)"
    # A NUL byte is never JSON, and some awks would stop reading at it.
    if [[ ! -f "$destination_path" || "$(tr -d '\000' < "$destination_path" | wc -c)" -ne "$(wc -c < "$destination_path")" ]]; then
        rc=12
    else
        merge_hook_json "$source_path" "$destination_path" hooks PreToolUse 0 > "$merged" || rc=$?
    fi
    case "$rc" in
        0) cat "$merged" > "$destination_path"; echo "Merged governance hook into: $destination_path. The existing file was kept: only the guard was added, and the other settings of the kit were not applied. To replace a guard of an older kit version, run scripts/install-pre-tool-guard.ps1 -UpdateGuard." ;;
        10) echo "Governance hook already registered: $destination_path" ;;
        11) echo "Warning: $destination_path registers the governance hook with a command different from the kit. The file was kept; compare it with $source_path or, for an older kit version, run scripts/install-pre-tool-guard.ps1 -UpdateGuard" ;;
        *) echo "Warning: $destination_path was kept unchanged: it is not plain JSON (comments, syntax error) or its hooks have an unexpected format. Add the hook block by hand from $source_path" ;;
    esac
    rm -f "$merged"
}

copy_merged_tree() {
    local source_root="$1"
    local destination_root="$2"
    local apply_agent_names="${3:-false}"

    mkdir -p "$destination_root"

    while IFS= read -r -d '' entry; do
        local relative_path="${entry#$source_root/}"
        if [[ "$apply_agent_names" == "true" ]]; then
            relative_path="$(agent_target_name "$relative_path")"
        fi
        local target_path="$destination_root/$relative_path"

        if [[ -d "$entry" ]]; then
            mkdir -p "$target_path"
            continue
        fi

        mkdir -p "$(dirname "$target_path")"

        if [[ "$relative_path" == "settings.json" && -e "$target_path" ]]; then
            merge_claude_settings "$entry" "$target_path"
            continue
        fi

        if [[ -e "$target_path" && "$force" != "true" ]]; then
            echo "Skipping existing file: $target_path"
            continue
        fi

        cp "$entry" "$target_path"
        echo "Installed: $target_path"
    done < <(find "$source_root" -mindepth 1 -print0)
}

copy_file() {
    local source_rel="$1"
    local destination_rel="$2"
    local source_path="$template_root/$source_rel"
    local destination_path="$target_root/$destination_rel"

    mkdir -p "$(dirname "$destination_path")"

    if [[ -e "$destination_path" && "$force" != "true" ]]; then
        echo "Skipping existing file: $destination_path"
        return 0
    fi

    cp "$source_path" "$destination_path"
    echo "Installed: $destination_path"
}

copy_file "CLAUDE.md" "CLAUDE.md"
if [[ -f "$template_root/.worktreeinclude" ]]; then
    copy_file ".worktreeinclude" ".worktreeinclude"
fi
migrate_agent_names "$target_root" "$kit_agent_family" "$agent_prefix"
copy_merged_tree "$template_root/.claude" "$target_root/.claude" "true"

for nf in "gestor/modulos/CLAUDE.md" "resources/CLAUDE.md" "cli/CLAUDE.md"; do
    if [[ -f "$template_root/$nf" && -d "$target_root/$(dirname "$nf")" ]]; then
        copy_file "$nf" "$nf"
    fi
done

rebind_agent_prefix() {
    local repo_root="$1"
    local prefix="$2"
    local kit_family="$3"

    if [[ -z "$prefix" || -z "$kit_family" ]]; then
        return 0
    fi

    # Agent files were already renamed before the copy (migrate_agent_names and
    # agent_target_name). Only references are rebound here, idempotently: a name
    # preceded by a letter, digit, '_' or '-' is already prefixed and is skipped.
    local old_agents=()
    local new_agents=()
    local role
    for role in "${agent_roles[@]}"; do
        old_agents+=("$kit_family-$role")
        new_agents+=("$prefix-$kit_family-$role")
    done

    rebind_file() {
        local file="$1"
        local index
        for index in "${!old_agents[@]}"; do
            if grep -Eq "(^|[^A-Za-z0-9_-])${old_agents[$index]}" "$file"; then
                sed -i.bak -E "s/(^|[^A-Za-z0-9_-])${old_agents[$index]}/\1${new_agents[$index]}/g" "$file"
                rm -f "$file.bak"
            fi
        done
    }

    local claude_path="$repo_root/CLAUDE.md"
    if [[ -f "$claude_path" ]]; then
        rebind_file "$claude_path"
    fi

    if [[ -d "$repo_root/.claude" ]]; then
        while IFS= read -r -d '' file; do
            rebind_file "$file"
        done < <(find "$repo_root/.claude" -type f -print0)
    fi
}

# A legacy project/<name>/ SDD front is preserved and reported; it is no longer
# moved to sdd/ (REQ-114: sdd/ is never created). Merge it into memory/ manually.
report_legacy_project_front() {
    local repo_root="$1"
    local project_dir="$repo_root/project"
    local sub_dir marker

    [[ -d "$project_dir" ]] || return 0
    for sub_dir in "$project_dir"/*/; do
        [[ -d "$sub_dir" ]] || continue
        for marker in "00-START-HERE.md" "README.md" "SPEC.md"; do
            if [[ -f "$sub_dir$marker" ]]; then
                echo "Legacy SDD structure detected and preserved (not migrated): $sub_dir"
                return 0
            fi
        done
    done
}

report_legacy_project_front "$target_root"
rebind_agent_prefix "$target_root" "$agent_prefix" "$kit_agent_family"
mdd_final_check "$target_root"
mdd_check_hook_targets "$target_root" "$target_root/.claude/settings.json" || true

echo "Spec-Driven Claude Kit installation finished."
