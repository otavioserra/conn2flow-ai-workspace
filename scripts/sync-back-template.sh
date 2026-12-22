#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
    echo "Usage: sync-back-template.sh <target-repo-path> [--language <pt-br|en>] [--kit <kit-name>] [--agent-prefix <prefix>]" >&2
    exit 1
fi

target_root="$1"
shift

language="pt-br"
kit_name=""
agent_prefix=""

while [[ $# -gt 0 ]]; do
    case "$1" in
        --language)
            if [[ $# -lt 2 ]]; then
                echo "Missing value for --language" >&2
                exit 1
            fi
            language="$2"
            shift
            ;;
        --kit)
            if [[ $# -lt 2 ]]; then
                echo "Missing value for --kit" >&2
                exit 1
            fi
            kit_name="$2"
            shift
            ;;
        --agent-prefix)
            if [[ $# -lt 2 ]]; then
                echo "Missing value for --agent-prefix" >&2
                exit 1
            fi
            agent_prefix="$2"
            shift
            ;;
        *)
            echo "Unknown argument: $1" >&2
            exit 1
            ;;
    esac

    shift
done

case "$language" in
    pt-br|en)
        ;;
    *)
        echo "Invalid language: $language. Use pt-br or en." >&2
        exit 1
        ;;
esac

case "$kit_name" in
    ""|private-project-claude-kit|private-project-copilot-kit|spec-driven-project-claude-kit|spec-driven-project-copilot-kit)
        ;;
    *)
        echo "Invalid kit name: $kit_name" >&2
        exit 1
        ;;
esac

if [[ ! -e "$target_root" ]]; then
    echo "Target repo path does not exist: $target_root" >&2
    exit 1
fi

script_dir="$(cd "$(dirname "$0")" && pwd)"
workspace_root="$(cd "$script_dir/.." && pwd)"
language_root="$(cd "$workspace_root/templates/$language" && pwd)"
target_root="$(cd "$target_root" && pwd)"

is_text_file() {
    case "$1" in
        *.md|*.json|*.ps1|*.sh)
            return 0
            ;;
        *)
            return 1
            ;;
    esac
}

detect_kits() {
    local repo_root="$1"
    local detected=()

    # Private kits also ship mdd-workflow: on the same platform the private marker wins.
    if [[ -f "$repo_root/.claude/skills/private-project-context/SKILL.md" ]]; then
        detected+=("private-project-claude-kit")
    elif [[ -f "$repo_root/.claude/skills/mdd-workflow/SKILL.md" ]]; then
        detected+=("spec-driven-project-claude-kit")
    fi
    if [[ -f "$repo_root/.github/skills/private-project-context/SKILL.md" ]]; then
        detected+=("private-project-copilot-kit")
    elif [[ -f "$repo_root/.github/skills/mdd-workflow/SKILL.md" ]]; then
        detected+=("spec-driven-project-copilot-kit")
    fi

    if [[ ${#detected[@]} -gt 0 ]]; then
        printf '%s\n' "${detected[@]}"
    fi
}

# The legacy sdd-workflow marker on its own never selects a kit nor feeds a template.
has_only_legacy_marker() {
    [[ -f "$target_root/$1/skills/sdd-workflow/SKILL.md" && ! -f "$target_root/$1/skills/mdd-workflow/SKILL.md" ]]
}

report_legacy_markers() {
    local platform
    for platform in .claude .github; do
        if has_only_legacy_marker "$platform"; then
            echo "Legacy marker without mdd-workflow: $platform/skills/sdd-workflow. It is not used as a source; migrate the repo to mdd-workflow." >&2
        fi
    done
}

resolve_kit() {
    if [[ -n "$kit_name" ]]; then
        printf '%s\n' "$kit_name"
        return 0
    fi

    mapfile -t detected_kits < <(detect_kits "$target_root")
    if [[ ${#detected_kits[@]} -eq 0 ]]; then
        echo "Could not detect a supported kit in the target repo. Use --kit explicitly." >&2
        exit 1
    fi

    if [[ ${#detected_kits[@]} -gt 1 ]]; then
        echo "Multiple supported kits were detected in the target repo (${detected_kits[*]}). Use --kit explicitly." >&2
        exit 1
    fi

    printf '%s\n' "${detected_kits[0]}"
}

# Spec-driven agent profiles: 'mdd' is the current family, 'sdd' the legacy one.
agent_roles=("coordinator" "implementer" "reviewer")

# Prints the agent directory and extension: "<dir>|<extension>".
get_agent_location() {
    case "$1" in
        private-project-claude-kit|spec-driven-project-claude-kit)
            printf '%s|%s\n' '.claude/agents' '.md'
            ;;
        private-project-copilot-kit|spec-driven-project-copilot-kit)
            printf '%s|%s\n' '.github/agents' '.agent.md'
            ;;
        *)
            printf '\n'
            ;;
    esac
}

get_template_agent_family() {
    local resolved_kit="$1"
    local location agents_rel extension role
    location="$(get_agent_location "$resolved_kit")"
    IFS='|' read -r agents_rel extension <<< "$location"
    local family complete
    for family in mdd sdd; do
        complete="true"
        for role in "${agent_roles[@]}"; do
            [[ -f "$template_root/$agents_rel/$family-$role$extension" ]] || complete="false"
        done
        if [[ "$complete" == "true" ]]; then
            printf '%s\n' "$family"
            return 0
        fi
    done
    echo "Agent profiles (mdd-* or sdd-*) not found in the template: $template_root/$agents_rel. Nothing was written." >&2
    exit 1
}

# Legacy sdd-* names are recognized only when the template ships mdd-*.
get_satellite_agent_families() {
    local template_family="$1"
    if [[ "$template_family" == "mdd" ]]; then
        printf '%s\n' "mdd" "sdd"
    else
        printf '%s\n' "$template_family"
    fi
}

# Prints one name set per line:
# "<base coordinator>|<base implementer>|<base reviewer>|<suffix coordinator>|<suffix implementer>|<suffix reviewer>".
get_agent_name_sets() {
    local resolved_kit="$1"
    local template_family="$2"
    local family
    case "$resolved_kit" in
        private-project-claude-kit|private-project-copilot-kit)
            printf '%s\n' 'private-project-coordinator|private-project-implementer|private-project-reviewer|-coordinator|-implementer|-reviewer'
            ;;
        spec-driven-project-claude-kit|spec-driven-project-copilot-kit)
            while IFS= read -r family; do
                printf '%s\n' "$family-coordinator|$family-implementer|$family-reviewer|-$family-coordinator|-$family-implementer|-$family-reviewer"
            done < <(get_satellite_agent_families "$template_family")
            ;;
    esac
}

resolve_agent_prefix() {
    local resolved_kit="$1"
    local explicit_prefix="$2"
    local template_family="$3"

    if [[ -n "$explicit_prefix" ]]; then
        printf '%s\n' "$explicit_prefix"
        return 0
    fi

    local location
    location="$(get_agent_location "$resolved_kit")"
    if [[ -z "$location" ]]; then
        printf '\n'
        return 0
    fi

    local agents_dir extension
    IFS='|' read -r agents_dir extension <<< "$location"

    agents_dir="$target_root/$agents_dir"
    if [[ ! -d "$agents_dir" ]]; then
        printf '\n'
        return 0
    fi

    local name_sets=()
    mapfile -t name_sets < <(get_agent_name_sets "$resolved_kit" "$template_family")

    local name_set base_coordinator base_implementer base_reviewer coordinator_suffix implementer_suffix reviewer_suffix
    # Name sets come current family first: a prefixed current install wins over
    # unprefixed legacy leftovers.
    for name_set in "${name_sets[@]}"; do
        IFS='|' read -r base_coordinator base_implementer base_reviewer coordinator_suffix implementer_suffix reviewer_suffix <<< "$name_set"
        if [[ -f "$agents_dir/$base_coordinator$extension" && -f "$agents_dir/$base_implementer$extension" && -f "$agents_dir/$base_reviewer$extension" ]]; then
            printf '\n'
            return 0
        fi

        local candidates=()
        while IFS= read -r -d '' entry; do
            local file_name
            file_name="$(basename "$entry")"
            [[ "$file_name" == *"$extension" ]] || continue

            local bare_name="${file_name%$extension}"
            [[ "$bare_name" == *"$coordinator_suffix" ]] || continue

            local candidate_prefix="${bare_name%$coordinator_suffix}"
            [[ -n "$candidate_prefix" ]] || continue

            if [[ -f "$agents_dir/$candidate_prefix$implementer_suffix$extension" && -f "$agents_dir/$candidate_prefix$reviewer_suffix$extension" ]]; then
                candidates+=("$candidate_prefix")
            fi
        done < <(find "$agents_dir" -maxdepth 1 -type f -print0)

        [[ ${#candidates[@]} -gt 0 ]] || continue

        mapfile -t candidates < <(printf '%s\n' "${candidates[@]}" | sort -u)
        if [[ ${#candidates[@]} -gt 1 ]]; then
            echo "Could not infer a single agent prefix for $resolved_kit. Use --agent-prefix explicitly." >&2
            exit 1
        fi

        printf '%s\n' "${candidates[0]}"
        return 0
    done

    printf '\n'
}

declare -a mapping_old=()
declare -a mapping_new=()

build_agent_mappings() {
    local resolved_kit="$1"
    local detected_prefix="$2"
    local template_family="$3"

    mapping_old=()
    mapping_new=()

    case "$resolved_kit" in
        private-project-claude-kit|private-project-copilot-kit)
            [[ -n "$detected_prefix" ]] || return 0
            mapping_old+=("$detected_prefix-coordinator" "$detected_prefix-implementer" "$detected_prefix-reviewer")
            mapping_new+=("private-project-coordinator" "private-project-implementer" "private-project-reviewer")
            ;;
        spec-driven-project-claude-kit|spec-driven-project-copilot-kit)
            # Satellite names (prefixed or legacy) return to the template names.
            # Prefixed names come first so the unprefixed legacy mapping never
            # rewrites part of an already mapped name.
            local families=() family role
            mapfile -t families < <(get_satellite_agent_families "$template_family")
            if [[ -n "$detected_prefix" ]]; then
                for family in "${families[@]}"; do
                    for role in "${agent_roles[@]}"; do
                        mapping_old+=("$detected_prefix-$family-$role")
                        mapping_new+=("$template_family-$role")
                    done
                done
            fi
            for family in "${families[@]}"; do
                [[ "$family" != "$template_family" ]] || continue
                for role in "${agent_roles[@]}"; do
                    mapping_old+=("$family-$role")
                    mapping_new+=("$template_family-$role")
                done
            done
            ;;
    esac
}

normalize_value() {
    local value="$1"
    local index
    for index in "${!mapping_old[@]}"; do
        value="${value//${mapping_old[$index]}/${mapping_new[$index]}}"
    done
    printf '%s' "$value"
}

# GNU sed on Windows rewrites CRLF as LF unless it runs in binary mode.
sed_binary=""
if sed -b -e '' /dev/null >/dev/null 2>&1; then
    sed_binary="-b"
fi

# True for a text file that is not valid UTF-8 and would need an alias rewritten.
is_unsafe_to_rewrite() {
    is_text_file "$1" || return 1
    command -v iconv >/dev/null 2>&1 || return 1
    ! iconv -f UTF-8 -t UTF-8 "$1" >/dev/null 2>&1 || return 1
    local old
    for old in ${mapping_old[@]+"${mapping_old[@]}"}; do
        ! grep -aqF -- "$old" "$1" || return 0
    done
    return 1
}

# True when a satellite agent profile is superseded by another one that feeds the
# same template file: any mdd-<role> beats sdd-<role>, and within one family the
# prefixed profile beats the unprefixed one.
get_superseding_agent() {
    local folder="$1" file_name="$2"
    local pattern='^(.*-)?(mdd|sdd)-(coordinator|implementer|reviewer)((\.agent)?\.md)$'
    [[ "$file_name" =~ $pattern ]] || return 0
    local prefix="${BASH_REMATCH[1]}" family="${BASH_REMATCH[2]}" tail="${BASH_REMATCH[3]}${BASH_REMATCH[4]}"

    if [[ "$family" == "sdd" ]]; then
        local other
        for other in "$folder/mdd-$tail" "$folder"/*-"mdd-$tail"; do
            if [[ -f "$other" ]]; then
                echo "legacy profile, the current mdd profile wins"
                return 0
            fi
        done
    fi

    if [[ -z "$prefix" && -n "$detected_prefix" && -f "$folder/$detected_prefix-$family-$tail" ]]; then
        echo "unprefixed profile, the prefixed profile wins"
    fi
}

references_legacy_sdd() {
    grep -Eqi '(^|[^A-Za-z0-9_-])sdd[/\\]' "$1"
}

# True when any segment of a satellite path is a symbolic link or junction.
is_linked_path() {
    local current="$target_root" part parts
    IFS='/' read -r -a parts <<< "$1"
    for part in "${parts[@]}"; do
        current="$current/$part"
        [[ ! -L "$current" ]] || return 0
    done
    return 1
}

# Prints why a satellite file must not feed the template (nothing when it may).
# Sync-back only updates what the template already ships.
get_skip_reason() {
    local source_rel="$1"
    local destination_rel="$2"
    local relative_path="$3"
    local normalized_path="$4"
    local entry="$5"
    local destination_path="$template_root/$destination_rel${normalized_path:+/$normalized_path}"

    if [[ "$source_rel" == */agents && "$template_agent_family" == "mdd" ]]; then
        local superseded
        superseded="$(get_superseding_agent "$(dirname "$entry")" "$(basename "$entry")")"
        if [[ -n "$superseded" ]]; then
            echo "$superseded"
            return 0
        fi
    fi

    if [[ ! -f "$destination_path" ]]; then
        echo "only in the satellite, not in the template"
        return 0
    fi

    if is_unsafe_to_rewrite "$entry"; then
        echo "not UTF-8 and has an agent alias to rewrite"
        return 0
    fi

    case "$source_rel" in
        .claude/settings.json|.claude/hooks|.github/hooks|scripts/hooks)
            if references_legacy_sdd "$entry"; then
                echo "hook still points to legacy sdd/"
            fi
            ;;
    esac
}

replace_file_content() {
    local source_path="$1"
    local target_path="$2"

    cp "$source_path" "$target_path"

    local index
    for index in "${!mapping_old[@]}"; do
        grep -qF -- "${mapping_old[$index]}" "$target_path" || continue
        local old_escaped new_escaped
        old_escaped="$(printf '%s' "${mapping_old[$index]}" | sed 's/[\/&]/\\&/g')"
        new_escaped="$(printf '%s' "${mapping_new[$index]}" | sed 's/[\/&]/\\&/g')"
        sed $sed_binary -i.bak "s/$old_escaped/$new_escaped/g" "$target_path"
        rm -f "$target_path.bak"
    done
}

sync_file() {
    local source_rel="$1"
    local destination_rel="$2"
    local relative_path="$3"
    local entry="$4"
    local normalized_path=""

    if [[ -n "$relative_path" ]]; then
        normalized_path="$(normalize_value "$relative_path")"
    fi

    local skip_reason
    skip_reason="$(get_skip_reason "$source_rel" "$destination_rel" "$relative_path" "$normalized_path" "$entry")"
    if [[ -n "$skip_reason" ]]; then
        echo "Skipped ($skip_reason): $entry"
        return 0
    fi

    local target_path="$template_root/$destination_rel${normalized_path:+/$normalized_path}"
    if is_text_file "$entry"; then
        replace_file_content "$entry" "$target_path"
    else
        cp "$entry" "$target_path"
    fi
    echo "Synced: $entry -> $target_path"
}

sync_item() {
    local source_rel="$1"
    local destination_rel="$2"
    local source_path="$target_root/$source_rel"

    if [[ ! -e "$source_path" ]]; then
        echo "Skipping missing source path: $source_path" >&2
        return 0
    fi

    if is_linked_path "$source_rel"; then
        echo "Skipped (link or junction, not followed): $source_path"
        return 0
    fi

    if [[ -f "$source_path" ]]; then
        sync_file "$source_rel" "$destination_rel" "" "$source_path"
        return 0
    fi

    local entry
    while IFS= read -r -d '' entry; do
        if [[ -L "$entry" ]]; then
            echo "Skipped (link or junction, not followed): $entry"
            continue
        fi
        [[ -f "$entry" ]] || continue
        sync_file "$source_rel" "$destination_rel" "${entry#$source_path/}" "$entry"
    done < <(find "$source_path" -mindepth 1 -print0)
}

report_legacy_markers
resolved_kit="$(resolve_kit)"
case "$resolved_kit" in
    spec-driven-project-claude-kit) legacy_platform=".claude" ;;
    spec-driven-project-copilot-kit) legacy_platform=".github" ;;
    *) legacy_platform="" ;;
esac
if [[ -n "$legacy_platform" ]] && has_only_legacy_marker "$legacy_platform"; then
    echo "Sync-back refused: $resolved_kit only has the legacy marker. Nothing was written." >&2
    exit 1
fi
template_root="$(cd "$language_root/templates/$resolved_kit" && pwd)"
template_agent_family=""
case "$resolved_kit" in
    spec-driven-project-claude-kit|spec-driven-project-copilot-kit)
        template_agent_family="$(get_template_agent_family "$resolved_kit")"
        ;;
esac
detected_prefix="$(resolve_agent_prefix "$resolved_kit" "$agent_prefix" "$template_agent_family")"
build_agent_mappings "$resolved_kit" "$detected_prefix" "$template_agent_family"

echo "Detected kit: $resolved_kit"
if [[ -n "$template_agent_family" ]]; then
    echo "Template agent family: $template_agent_family"
fi
if [[ -n "$detected_prefix" ]]; then
    echo "Detected agent prefix: $detected_prefix"
else
    echo "Detected agent prefix: <none>"
fi

case "$resolved_kit" in
    private-project-claude-kit)
        plan_items=(
            "CLAUDE.md|CLAUDE.md"
            ".claude/settings.json|.claude/settings.json"
            ".claude/rules|.claude/rules"
            ".claude/output-styles|.claude/output-styles"
            ".claude/hooks|.claude/hooks"
            ".claude/agents|.claude/agents"
            ".claude/skills|.claude/skills"
            "docs|docs"
        )
        ;;
    private-project-copilot-kit)
        plan_items=(
            ".github/copilot-instructions.md|.github/copilot-instructions.md"
            ".github/instructions|.github/instructions"
            ".github/agents|.github/agents"
            ".github/prompts|.github/prompts"
            ".github/skills|.github/skills"
            ".github/hooks|.github/hooks"
            "docs|docs"
            "scripts/hooks|scripts/hooks"
        )
        ;;
    spec-driven-project-claude-kit)
        plan_items=(
            "CLAUDE.md|CLAUDE.md"
            ".claude/settings.json|.claude/settings.json"
            ".claude/rules|.claude/rules"
            ".claude/output-styles|.claude/output-styles"
            ".claude/hooks|.claude/hooks"
            ".claude/agents|.claude/agents"
            ".claude/skills|.claude/skills"
        )
        ;;
    spec-driven-project-copilot-kit)
        plan_items=(
            ".github/copilot-instructions.md|.github/copilot-instructions.md"
            ".github/instructions|.github/instructions"
            ".github/agents|.github/agents"
            ".github/prompts|.github/prompts"
            ".github/skills|.github/skills"
            ".github/hooks|.github/hooks"
        )
        ;;
esac

if [[ "$resolved_kit" == "spec-driven-project-copilot-kit" && -d "$target_root/sdd/scripts/hooks" ]]; then
    echo "Skipped (legacy location, hooks now live in .github/hooks/scripts): $target_root/sdd/scripts/hooks"
fi

for item in "${plan_items[@]}"; do
    IFS='|' read -r source_rel destination_rel <<< "$item"
    sync_item "$source_rel" "$destination_rel"
done

echo "Template sync-back finished."