#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
    echo "Usage: install-spec-driven-gemini-kit.sh <target-repo-path> [--force] [--agent-prefix <prefix>] [--language <pt-br|en>] [--dry-run] [--migrate-sdd]" >&2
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
        --force) force="true" ;;
        --dry-run) dry_run="true" ;;
        --migrate-sdd) migrate_sdd="true" ;;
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
        *) echo "Unknown argument: $1" >&2; exit 1 ;;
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
template_root="$(cd "$language_root/templates/spec-driven-project-gemini-kit" && pwd)"
memory_boilerplate_root="$(cd "$language_root/mdd-boilerplate/memory" && pwd)"

# Single memory (REQ-114, CR-002 R2): select or migrate memory/ before any write.
# shellcheck source=lib/mdd-memory.sh
source "$script_dir/lib/mdd-memory.sh"
memory_rc=0
mdd_memory_prepare "$target_root" "$memory_boilerplate_root" "$dry_run" "$migrate_sdd" "$template_root" GEMINI.md .geminiignore .aiexclude .gemini .agents || memory_rc=$?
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

copy_gemini_file() {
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

# Hook registration (REQ-149): an existing JSON is never overwritten, not even with --force. The kit
# block is inserted as text, so every byte of the user stays. Same scanner and rules as the .ps1 pair.
# Needs only awk, which mdd-memory.sh already uses. Exit: 0 merged (stdout), 10 registered,
# 11 registered with another command, 12 not safe to edit.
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
    PIECE["c"] = substr(S, START["c"], END_["c"] - START["c"])
    PIECE["e"] = substr(S, START["e"], END_["e"] - START["e"])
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
install_hook_registration() { # <relative path> <container> <event> <any container: 0|1>
    local source_path="$template_root/$1" destination_path="$target_root/$1" merged rc=0
    if [[ ! -e "$destination_path" ]]; then
        copy_gemini_file "$source_path" "$destination_path"
        return 0
    fi
    merged="$(mktemp)"
    # A NUL byte is never JSON, and some awks would stop reading at it.
    if [[ ! -f "$destination_path" || "$(tr -d '\000' < "$destination_path" | wc -c)" -ne "$(wc -c < "$destination_path")" ]]; then
        rc=12
    else
        merge_hook_json "$source_path" "$destination_path" "$2" "$3" "$4" > "$merged" || rc=$?
    fi
    case "$rc" in
        0) cat "$merged" > "$destination_path"; echo "Merged governance hook into: $destination_path" ;;
        10) echo "Governance hook already registered: $destination_path" ;;
        11) echo "Warning: $destination_path registers the governance hook with a command different from the kit. The file was kept; compare it with $source_path" ;;
        *) echo "Warning: $destination_path was kept unchanged: it is not plain JSON (comments, syntax error) or its hooks have an unexpected format. Add the hook block by hand from $source_path" ;;
    esac
    rm -f "$merged"
}

copy_gemini_tree() {
    local source_root="$1"
    local destination_root="$2"
    mkdir -p "$destination_root"
    while IFS= read -r -d '' entry; do
        local relative_path="${entry#$source_root/}"
        local target_path="$destination_root/$relative_path"
        if [[ -d "$entry" ]]; then
            mkdir -p "$target_path"
        elif [[ "$entry" != "$template_root/.gemini/settings.json" ]]; then
            copy_gemini_file "$entry" "$target_path"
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

for filename in GEMINI.md .geminiignore .aiexclude; do
    copy_gemini_file "$template_root/$filename" "$target_root/$filename"
done
copy_gemini_tree "$template_root/.gemini" "$target_root/.gemini"
# Gemini CLI reads .gemini/settings.json; Antigravity reads .agents/hooks.json, where any named group counts.
install_hook_registration .gemini/settings.json hooks BeforeTool 0
install_hook_registration .agents/hooks.json governance-guard PreToolUse 1
set_agent_identity
mdd_final_check "$target_root"
mdd_check_hook_targets "$target_root" "$target_root/.gemini/hooks.json" "$target_root/.agents/hooks.json" || true

echo "Spec-Driven Gemini Kit installation finished."
