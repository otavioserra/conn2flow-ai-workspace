#!/usr/bin/env bash
# shellcheck shell=bash
#
# Shared memory selection and sdd/ -> memory/ migration for the seven kit installers.
# Contract: memory/raw/active/batch-116/contrato-comum.md (REQ-114, CR-002 R2).
# Sourced by scripts/install-*.sh. Requires only bash, coreutils (sha256sum or
# shasum, sort, join, comm, cut, tr, paste, wc, date, mktemp), find, sed, grep, cp, mv, rm.
#
# Public entry point:
#   mdd_memory_prepare <target> <mdd-boilerplate-memory-dir> <dry_run:true|false> <migrate_sdd:true|false>
# Return codes: 0 ok (or viable dry run), 2 unsafe destination, 3 sdd/ without
# --migrate-sdd, 4 conflict, 5 migration failure (destination restored).
# Call it before any write of the kit; the installer stops on non-zero and,
# in a dry run, stops after a zero return without writing the kit.
#
# Test-only: MDD_MIGRATION_FAIL_AT=<state> aborts right after that state is
# recorded, without cleaning up, so that the next run proves the recovery.

_mdd_tmp=""
_MDD_TAB=$'\t'
# Path token sdd/ (contract section 8, P4): at line start or after whitespace, quote,
# '(', backtick, '=' or './'. Names such as start-sdd-slice and project/sdd/ are not matched.
_MDD_TOKEN_RE="(^|[[:space:]\"'(\`=])(\\./)?sdd/"
_MDD_HOOKS_RE="(^|[[:space:]\"'(\`=])(\\./)?sdd/scripts/hooks/"
_MDD_SHA=""
_MDD_GNU_FIND="no"
_MDD_SED_BIN=""
_MDD_LOCK=""          # lock folder held by this run (contract section 9, M3)
_MDD_RESTORED="no"    # "yes" after a pending migration was restored in this run
_MDD_TRAPS=""         # INT/TERM/HUP traps of the installer, restored on release

_mdd_out() { printf '%s\n' "$*"; }
_mdd_err() { printf '%s\n' "$*" >&2; }

_mdd_init_tools() {
    if command -v sha256sum >/dev/null 2>&1; then
        _MDD_SHA="sha256sum"
    elif command -v shasum >/dev/null 2>&1; then
        _MDD_SHA="shasum -a 256"
    else
        _mdd_err "Missing dependency: sha256sum or shasum is required."
        return 1
    fi
    if find . -maxdepth 0 -printf '' >/dev/null 2>&1; then
        _MDD_GNU_FIND="yes"
    fi
    # Git for Windows sed opens files in text mode and turns CRLF into LF unless
    # -b is given; GNU sed accepts -b everywhere, BSD sed does not need it.
    _MDD_SED_BIN=""
    if printf 'x\n' | sed -b -n p >/dev/null 2>&1; then
        _MDD_SED_BIN="-b"
    fi
}

_mdd_word() { if [[ -f "$1" ]]; then tr -d '\r\n ' < "$1"; fi; return 0; } # one-word file (state, had-memory); empty when missing

_mdd_count() { if [[ -f "$1" ]]; then wc -l < "$1" | tr -d ' '; else echo 0; fi; }

# SHA-256 of one file (lowercase hex).
_mdd_sha1() { $_MDD_SHA < "$1" | cut -c1-64; }

# Inventory of a directory: "rel<TAB>sha256<TAB>size", sorted by rel (bytes).
_mdd_hash_tree() {
    local dir="$1" out="$2" w
    w="$(mktemp "$_mdd_tmp/ht.XXXXXX")" || return 1
    : > "$out" || return 1
    (cd "$dir" && find . -type f -print0) > "$w.list" || return 1
    if [[ ! -s "$w.list" ]]; then
        rm -f "$w" "$w.list"
        return 0
    fi
    (cd "$dir" && xargs -0 $_MDD_SHA < "$w.list") > "$w.sha" || return 1
    sed -E "s/^\\\\?([0-9a-f]{64}) [ *]\\.\\/(.*)\$/\\2${_MDD_TAB}\\1/" "$w.sha" | LC_ALL=C sort -t"$_MDD_TAB" -k1,1 > "$w.h" || return 1
    if [[ "$_MDD_GNU_FIND" == "yes" ]]; then
        (cd "$dir" && find . -type f -printf '%P\t%s\n') | LC_ALL=C sort -t"$_MDD_TAB" -k1,1 > "$w.s" || return 1
    else
        (cd "$dir" && while IFS= read -r -d '' f; do printf '%s\t%s\n' "${f#./}" "$(wc -c < "$f" | tr -d ' ')"; done < "$w.list") \
            | LC_ALL=C sort -t"$_MDD_TAB" -k1,1 > "$w.s" || return 1
    fi
    LC_ALL=C join -t"$_MDD_TAB" "$w.h" "$w.s" > "$out" || return 1
    if [[ "$(_mdd_count "$out")" != "$(tr -cd '\0' < "$w.list" | wc -c | tr -d ' ')" ]]; then
        _mdd_err "Inventory mismatch while hashing $dir."
        return 1
    fi
    rm -f "$w" "$w.list" "$w.sha" "$w.h" "$w.s"
}

# ---------------------------------------------------------------- safety (2)

_mdd_check_path_safe() { # <path> <label>; prints problems, returns 1 if unsafe
    local p="$1" label="$2" found x bad=0
    if [[ -L "$p" ]]; then
        _mdd_err "Unsafe destination: $label is a symbolic link or junction: $p"
        return 1
    fi
    [[ -e "$p" ]] || return 0
    if [[ ! -d "$p" ]]; then
        _mdd_err "Unsafe destination: $label exists and is not a directory: $p"
        return 1
    fi
    [[ "$label" == ".mdd-migration" ]] && return 0
    found="$(find "$p" -type l -print 2>/dev/null)"
    if [[ -n "$found" ]]; then
        while IFS= read -r x; do _mdd_err "Unsafe destination: symbolic link or junction inside $label/: $x"; done <<< "$found"
        bad=1
    fi
    found="$(find "$p" ! -type f ! -type d ! -type l -print 2>/dev/null)"
    if [[ -n "$found" ]]; then
        while IFS= read -r x; do _mdd_err "Unsafe destination: special file inside $label/: $x"; done <<< "$found"
        bad=1
    fi
    found="$(find "$p" \( -name "*${_MDD_TAB}*" -o -name $'*\n*' -o -name '*\\*' \) -print 2>/dev/null)"
    if [[ -n "$found" ]]; then
        while IFS= read -r x; do _mdd_err "Unsafe destination: file name with tab, newline or backslash inside $label/: $x"; done <<< "$found"
        bad=1
    fi
    return $bad
}

# ---------------------------------------------------------------- helpers

# Single frontmatter rule (contract section 9, M2), applied in one awk pass over an
# inventory (no process per file):
# - active files only: extension .md in any case, outside any "archive" segment in any case;
# - first line "---" (BOM and CRLF accepted); key exactly "id:" in lower case;
#   only "---" closes; up to 200 lines after the first;
# - value trimmed, one leading and one trailing quote (" or ') removed, trimmed again.
# Input: inventory "rel<TAB>sha<TAB>size"; output: "id<TAB>rel<TAB>sha".
_mdd_fm_ids() { # <root> <inventory> <out>
    MDD_FM_ROOT="$1" LC_ALL=C awk -F'\t' '
    function trim(s) { sub(/^[[:space:]]+/, "", s); sub(/[[:space:]]+$/, "", s); return s }
    {
        rel = $1; sha = $2; low = tolower(rel)
        if (low !~ /\.md$/) next
        if (("/" low) ~ /\/archive\//) next
        f = ENVIRON["MDD_FM_ROOT"] "/" rel
        id = ""; n = 0
        if ((getline line < f) > 0) {
            sub(/\r$/, "", line); sub(/^\357\273\277/, "", line)
            if (line == "---") {
                while ((getline line < f) > 0) {
                    n++
                    if (n > 200) break
                    sub(/\r$/, "", line)
                    if (line == "---") break
                    if (substr(line, 1, 3) == "id:") {
                        v = trim(substr(line, 4))
                        if (v ~ /^["\047]/) v = substr(v, 2)
                        if (v ~ /["\047]$/) v = substr(v, 1, length(v) - 1)
                        id = trim(v)
                        break
                    }
                }
            }
        }
        close(f)
        if (id != "") printf "%s\t%s\t%s\n", id, rel, sha
    }' "$2" > "$3"
}

# Unicode simple lower case of each line (contract section 9, M1): ${x,,} under
# C.UTF-8; without that locale, ASCII lower case and a warning.
_mdd_lower_lines() { # <in> <out>
    local probe='Ç'
    if ( LC_ALL=C.UTF-8; [[ "${probe,,}" == 'ç' ]] ) 2>/dev/null; then
        ( LC_ALL=C.UTF-8; while IFS= read -r x; do printf '%s\n' "${x,,}"; done ) < "$1" > "$2"
    else
        _mdd_out "Warning: Unicode lower case is not available (C.UTF-8 locale missing); case conflicts are compared in ASCII only."
        tr 'A-Z' 'a-z' < "$1" > "$2"
    fi
}

_mdd_links_of() { # <file.md>: relative Markdown link targets, one per line
    local l
    grep -oE '\]\([^)]+\)' "$1" 2>/dev/null | sed -E 's/^\]\(//; s/\)$//' | while IFS= read -r l; do
        l="${l%$'\r'}"
        l="${l%% *}"
        l="${l#<}"; l="${l%>}"
        case "$l" in
            ''|'#'*|/*|*://*|mailto:*|tel:*|data:*|[A-Za-z]:*) continue ;;
        esac
        l="${l%%#*}"
        l="${l%%\?*}"
        [[ -n "$l" ]] || continue
        l="${l//%20/ }"
        printf '%s\n' "$l"
    done
}

_mdd_resolve() { # <base_dir> <link>: absolute path when the target exists
    local base="$1" link="$2" d b
    d="$(dirname -- "$link")"
    b="$(basename -- "$link")"
    (
        cd "$base" 2>/dev/null && cd "$d" 2>/dev/null || exit 0
        if [[ "$b" == "." ]]; then
            pwd
        elif [[ -e "$b" ]]; then
            printf '%s/%s\n' "$(pwd)" "$b"
        fi
    )
}

_mdd_is_req_or_batch() {
    local b
    b="$(basename -- "$1" | tr 'A-Z' 'a-z')"
    case "$b" in req-*.md|batch-*.md) return 0 ;; esac
    return 1
}

# Records links of <root>/<rel> that resolve now (before migration).
_mdd_links_before_file() { # <t> <root> <rel> <label>
    local t="$1" root="$2" rel="$3" label="$4" link r
    [[ -f "$root/$rel" ]] || return 0
    while IFS= read -r link; do
        r="$(_mdd_resolve "$(dirname -- "$root/$rel")" "$link")"
        if [[ -n "$r" ]]; then
            printf '%s\t%s\n' "$rel" "$link" >> "$_mdd_tmp/links.ok"
        else
            _mdd_out "Warning: link already unresolved before migration (kept as is): $label/$rel -> $link"
        fi
    done < <(_mdd_links_of "$root/$rel")
}

_mdd_plan_links() { # <t> : CURRENT.md and the REQ/BATCH files it points to
    local t="$1" root label link r rel
    : > "$_mdd_tmp/links.ok"
    if [[ -f "$t/sdd/human-requests/CURRENT.md" ]]; then
        root="$t/sdd"; label="sdd"
    elif [[ -f "$t/memory/human-requests/CURRENT.md" ]]; then
        root="$t/memory"; label="memory"
    else
        return 0
    fi
    _mdd_links_before_file "$t" "$root" "human-requests/CURRENT.md" "$label"
    while IFS= read -r link; do
        _mdd_is_req_or_batch "$link" || continue
        r="$(_mdd_resolve "$root/human-requests" "$link")"
        [[ -n "$r" ]] || continue
        case "$r" in
            "$t/sdd/"*) rel="${r#"$t/sdd/"}"; _mdd_links_before_file "$t" "$t/sdd" "$rel" "sdd" ;;
            "$t/memory/"*) rel="${r#"$t/memory/"}"; _mdd_links_before_file "$t" "$t/memory" "$rel" "memory" ;;
        esac
    done < <(_mdd_links_of "$root/human-requests/CURRENT.md")
    LC_ALL=C sort -u -o "$_mdd_tmp/links.ok" "$_mdd_tmp/links.ok"
}

# Entry points of the agents (contract section 4, step 5, extended by P2 and by
# section 9, I2), relative to <t>.
_MDD_ENTRY_FILES="CLAUDE.md AGENTS.md GEMINI.md .github/copilot-instructions.md .claude/settings.json .gemini/settings.json CODEX.md .cursorrules .codex/hooks.json .gemini/hooks.json .gemini/styleguide.md"
_MDD_ENTRY_DIRS=".claude/rules .cursor/rules .gemini/rules .github/instructions .github/hooks .github/prompts .github/agents .gemini/agents .claude/agents .cursor/agents"
_mdd_entrypoints() {
    local t="$1" f d
    {
        for f in $_MDD_ENTRY_FILES; do
            if [[ -f "$t/$f" && ! -L "$t/$f" ]]; then printf '%s\n' "$f"; fi
        done
        for d in $_MDD_ENTRY_DIRS; do
            if [[ -d "$t/$d" && ! -L "$t/$d" ]]; then (cd "$t" && find "$d" -type f -print); fi
        done
        if [[ -d "$t/.codex" && ! -L "$t/.codex" ]]; then
            (cd "$t" && find .codex -path .codex/skills -prune -o -type f -name '*.md' -print)
        fi
    } | LC_ALL=C sort -u
}

_mdd_entrypoints_with_token() { # <t> -> rel paths containing the sdd/ path token
    local t="$1" rel
    while IFS= read -r rel; do
        [[ -n "$rel" ]] || continue
        if grep -Eq "$_MDD_TOKEN_RE" "$t/$rel" 2>/dev/null; then printf '%s\n' "$rel"; fi
    done < <(_mdd_entrypoints "$t")
}

# Skills (*/skills/**) are never rewritten; files still carrying the token are only reported.
_mdd_skills_with_token() { # <t>
    local t="$1" d rel
    for d in .claude .github .codex .cursor .gemini .agents; do
        [[ -d "$t/$d/skills" && ! -L "$t/$d/skills" ]] || continue
        while IFS= read -r rel; do
            if grep -Eq "$_MDD_TOKEN_RE" "$t/$rel" 2>/dev/null; then printf '%s\n' "$rel"; fi
        done < <(cd "$t" && find "$d/skills" -type f -print)
    done | LC_ALL=C sort
}

_mdd_rewrite_entry() { # <t> <rel>
    local f="$1/$2"
    case "$2" in
        .github/hooks/*)
            sed $_MDD_SED_BIN -i.mddbak -E "s#${_MDD_HOOKS_RE}#\\1./.github/hooks/scripts/#g" "$f" || return 1
            rm -f "$f.mddbak"
            ;;
    esac
    sed $_MDD_SED_BIN -i.mddbak -E "s#${_MDD_TOKEN_RE}#\\1\\2memory/#g" "$f" || return 1
    rm -f "$f.mddbak"
}

_mdd_free_name() { # <base path> -> first free path: base, base.2, base.3 ...
    local p="$1" n=2
    while [[ -e "$p" ]]; do p="$1.$n"; n=$((n + 1)); done
    printf '%s\n' "$p"
}

_mdd_same_tree() { # <dirA> <dirB>: 0 when both inventories are identical
    _mdd_hash_tree "$1" "$_mdd_tmp/same.a" || return 1
    _mdd_hash_tree "$2" "$_mdd_tmp/same.b" || return 1
    cmp -s "$_mdd_tmp/same.a" "$_mdd_tmp/same.b"
}

# ---------------------------------------------------------------- recovery

# Restores <t> from the recovery folder <R> and sets its state to "restored".
# Nothing is deleted: whatever the failed attempt left in place is moved into <R>.
# A missing, empty or unknown state counts as "planned" (section 9, I1): nothing is moved.
# memory/ is only moved aside when the stamp records had-memory = no, or when
# memory-before/ exists to put back.
_mdd_restore() { # <t> <R>
    local t="$1" R="$2" state had rel aside
    state="$(_mdd_word "$R/state")"
    had="$(_mdd_word "$R/had-memory")"
    case "$state" in
        backed-up|merged|verified|retired) ;;
        *)
            printf 'restored\n' > "$R/state" || return 1
            _mdd_out "Restored the destination from $R (state was: ${state:-empty}; now: restored)."
            return 0
            ;;
    esac
    {
        if [[ -d "$R/memory-before" ]]; then
            if [[ -d "$t/memory" ]] && _mdd_same_tree "$t/memory" "$R/memory-before"; then
                :
            else
                if [[ -e "$t/memory" ]]; then
                    aside="$(_mdd_free_name "$R/memory-failed")"
                    mv "$t/memory" "$aside" || return 1
                    _mdd_out "Moved memory/ left by the failed attempt to: $aside"
                fi
                cp -pR "$R/memory-before" "$t/memory" || return 1
                _mdd_same_tree "$t/memory" "$R/memory-before" || return 1
            fi
        elif [[ -e "$t/memory" && "$had" == "no" ]]; then
            aside="$(_mdd_free_name "$R/memory-failed")"
            mv "$t/memory" "$aside" || return 1
            _mdd_out "Moved memory/ created by the failed attempt to: $aside"
        elif [[ -e "$t/memory" ]]; then
            _mdd_out "Kept memory/ in place: it existed before the migration and no memory-before copy was made."
        fi
        if [[ -d "$R/sdd" ]]; then
            if [[ -d "$t/sdd" ]] && _mdd_same_tree "$t/sdd" "$R/sdd"; then
                :
            else
                if [[ -e "$t/sdd" ]]; then
                    aside="$(_mdd_free_name "$R/sdd-failed")"
                    mv "$t/sdd" "$aside" || return 1
                fi
                cp -pR "$R/sdd" "$t/sdd" || return 1
                _mdd_same_tree "$t/sdd" "$R/sdd" || return 1
            fi
        fi
        if [[ -d "$R/entrypoints-before" ]]; then
            while IFS= read -r -d '' rel; do
                rel="${rel#./}"
                if ! cmp -s "$R/entrypoints-before/$rel" "$t/$rel"; then
                    mkdir -p "$(dirname -- "$t/$rel")" || return 1
                    cp -p "$R/entrypoints-before/$rel" "$t/$rel" || return 1
                fi
            done < <(cd "$R/entrypoints-before" && find . -type f -print0)
        fi
    }
    printf 'restored\n' > "$R/state" || return 1
    _mdd_out "Restored the destination from $R (state was: ${state:-unknown}; now: restored)."
}

# Stamps not yet completed or restored, newest first (section 9, M3).
_mdd_pending_stamps() { # <t>
    local d state
    [[ -d "$1/.mdd-migration" ]] || return 0
    for d in "$1/.mdd-migration"/*/; do
        [[ -d "$d" ]] || continue
        d="${d%/}"
        state="$(_mdd_word "$d/state")"
        case "$state" in completed|restored) continue ;; esac
        printf '%s\n' "$d"
    done | LC_ALL=C sort -r
}

_mdd_recover_pending() { # <t> <dry_run>; returns 5 at the first failed restore
    local t="$1" dry="$2" R state
    while IFS= read -r R; do
        [[ -n "$R" ]] || continue
        state="$(_mdd_word "$R/state")"
        if [[ "$dry" == "true" ]]; then
            _mdd_out "Interrupted MDD migration found: $R (state: ${state:-empty}). A real run restores it before planning; this dry run plans on the current tree."
            continue
        fi
        _mdd_out "Interrupted MDD migration found: $R (state: ${state:-empty}). Restoring the previous state..."
        if ! _mdd_restore "$t" "$R"; then
            _mdd_err "Restore from $R failed; older pending migrations were not touched. Inspect $R manually."
            return 5
        fi
        _MDD_RESTORED="yes"
    done < <(_mdd_pending_stamps "$t")
    return 0
}

# ---------------------------------------------------------------- lock (M3)


# The Shell lock is the folder .mdd-migration/.lock/ with an "owner" file
# ("pid=<PID>" and "time=<UTC ISO>"); a lock that is a file (PowerShell) is read directly.
_mdd_lock_message() { # <t>: refusal for an existing lock (never removed by the installer)
    local l="$1/.mdd-migration/.lock" f="" line pid="" time=""
    if [[ -f "$l" ]]; then f="$l"; elif [[ -f "$l/owner" ]]; then f="$l/owner"; fi
    if [[ -n "$f" ]]; then
        while IFS= read -r line || [[ -n "$line" ]]; do
            line="${line%$'\r'}"
            case "$line" in pid=*) pid="${line#pid=}" ;; time=*) time="${line#time=}" ;; esac
        done < "$f"
    fi
    _mdd_err "Migration lock present (pid=${pid:-unknown}, time=${time:-unknown}): another migration is running or the lock is orphaned. If no installer is running, remove .mdd-migration/.lock and run again. Nothing was written."
}

_mdd_lock_take() { # <t>: exclusive lock .mdd-migration/.lock; 2 if held, 5 if not creatable
    local t="$1"
    mkdir -p "$t/.mdd-migration" 2>/dev/null || { _mdd_err "Cannot create $t/.mdd-migration."; return 5; }
    if ! mkdir "$t/.mdd-migration/.lock" 2>/dev/null; then
        _mdd_lock_message "$t"
        return 2
    fi
    _MDD_LOCK="$t/.mdd-migration/.lock"
    printf 'pid=%s\ntime=%s\n' "$$" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$_MDD_LOCK/owner" 2>/dev/null
    _MDD_TRAPS="$(trap -p INT TERM HUP)"
    trap '_mdd_lock_release; exit 130' INT
    trap '_mdd_lock_release; exit 143' TERM
    trap '_mdd_lock_release; exit 129' HUP
}

_mdd_lock_release() { # only the lock taken by this run
    if [[ -n "$_MDD_LOCK" ]]; then
        rm -f "$_MDD_LOCK/owner"
        rmdir "$_MDD_LOCK" 2>/dev/null
        _MDD_LOCK=""
        trap - INT TERM HUP
        [[ -n "$_MDD_TRAPS" ]] && eval "$_MDD_TRAPS"
        _MDD_TRAPS=""
    fi
}

# ---------------------------------------------------------------- safety of components (I3)

_MDD_LINK_HITS=""   # one line per link or junction found: "  <abs> (for <rel>)"

_mdd_link_hit() { # <abs> <note>: records a hit once
    case $'\n'"$_MDD_LINK_HITS" in *$'\n'"  $1 "*) return 0 ;; esac
    _MDD_LINK_HITS="${_MDD_LINK_HITS}  $1 ($2)"$'\n'
}

_mdd_link_component() { # <t> <rel>: 1 when a component between <t> and <t>/<rel> is a link
    local t="$1" rel="$2" acc="$1" rest="$2" seg
    while [[ -n "$rest" ]]; do
        seg="${rest%%/*}"
        if [[ "$rest" == */* ]]; then rest="${rest#*/}"; else rest=""; fi
        [[ -n "$seg" && "$seg" != "." ]] || continue
        acc="$acc/$seg"
        if [[ -L "$acc" ]]; then
            _mdd_link_hit "$acc" "for $rel"
            return 1
        fi
        [[ -e "$acc" ]] || return 0
    done
    return 0
}

# Paths the installer writes (section 9, I3, narrowed by M-R1):
# - always: kit paths (from the template), memory, sdd, .mdd-migration and its stamps;
# - entry points of step 5 (every agent family) only when <entries> is "yes" (sdd/ to
#   migrate or a pending stamp to restore) and the entry point exists.
# Prints a single message with every hit; returns 1 if any.
_mdd_check_components() { # <t> <entries:yes|no> <template_root> <kit rel...>
    local t="$1" entries="$2" tpl="$3" rel kr d bad=0
    shift 3
    _MDD_LINK_HITS=""
    for rel in memory sdd .mdd-migration; do
        _mdd_link_component "$t" "$rel" || bad=1
    done
    if [[ "$entries" == "yes" ]]; then
        for rel in $_MDD_ENTRY_FILES $_MDD_ENTRY_DIRS .codex; do
            [[ -e "$t/$rel" || -L "$t/$rel" ]] || continue
            _mdd_link_component "$t" "$rel" || bad=1
        done
    fi
    if [[ -d "$t/.mdd-migration" && ! -L "$t/.mdd-migration" ]]; then
        for d in "$t/.mdd-migration"/* "$t/.mdd-migration"/.lock; do
            [[ -L "$d" ]] || continue
            _mdd_link_hit "$d" "recovery folder"
            bad=1
        done
    fi
    if [[ -n "$tpl" && -d "$tpl" ]]; then
        for kr in "$@"; do
            [[ -e "$tpl/$kr" ]] || continue
            _mdd_link_component "$t" "$kr" || { bad=1; continue; }
            [[ -d "$tpl/$kr" ]] || continue
            while IFS= read -r -d '' rel; do
                rel="${rel#./}"
                if [[ -L "$t/$kr/$rel" ]]; then
                    _mdd_link_hit "$t/$kr/$rel" "for $kr/$rel"
                    bad=1
                fi
            done < <(cd "$tpl/$kr" && find . -mindepth 1 -print0)
        done
    fi
    if [[ $bad -ne 0 ]]; then
        _mdd_err "Unsafe destination: symbolic link or junction on paths the installer writes:"
        _mdd_err "${_MDD_LINK_HITS%$'\n'}"
    fi
    return $bad
}


# ---------------------------------------------------------------- migration

_mdd_step() { # <R> <state>: records the state; induced failure for tests
    printf '%s\n' "$2" > "$1/state" || return 1
    if [[ -n "${MDD_MIGRATION_FAIL_AT:-}" && "${MDD_MIGRATION_FAIL_AT}" == "$2" ]]; then
        _mdd_err "Induced failure after state '$2' (MDD_MIGRATION_FAIL_AT). Nothing was cleaned up; the next run restores from $1."
        return 99
    fi
}

_mdd_fail() { # <t> <R> <message>
    _mdd_err "MDD migration failed: $3"
    if _mdd_restore "$1" "$2"; then
        _mdd_err "Destination restored to its previous state. Recovery kept at: $2"
    else
        _mdd_err "Automatic restore failed. Recovery kept at: $2"
    fi
    return 5
}

_mdd_run_step() { # <t> <R> <state>
    local rc=0
    _mdd_step "$2" "$3" || rc=$?
    if [[ $rc -eq 99 ]]; then return 5; fi
    if [[ $rc -ne 0 ]]; then _mdd_fail "$1" "$2" "could not record state $3"; return 5; fi
}

_mdd_migrate() { # <t> <has_mem>
    local t="$1" has_mem="$2" stamp R rel sha size before after d missing tries=0 had=no
    # 1. First write act (section 9, I1): a new stamp (never reused, created by an
    #    atomic mkdir), state = planned and had-memory; only then the manifest.
    while :; do
        stamp="$(date -u +%Y%m%dT%H%M%SZ)"
        R="$t/.mdd-migration/$stamp"
        if [[ ! -e "$R" ]] && mkdir "$R" 2>/dev/null; then break; fi
        tries=$((tries + 1))
        if [[ $tries -ge 5 ]]; then
            _mdd_err "MDD migration failed: cannot create a new recovery folder in $t/.mdd-migration. Nothing was written."
            return 5
        fi
        sleep 1
    done
    [[ "$has_mem" == "true" ]] && had=yes
    if ! printf 'planned\n' > "$R/state" || ! printf '%s\n' "$had" > "$R/had-memory"; then
        _mdd_fail "$t" "$R" "cannot record the planned state"
        return 5
    fi
    _mdd_out "Recovery folder: $R"
    if [[ -n "${MDD_MIGRATION_FAIL_AT:-}" && "${MDD_MIGRATION_FAIL_AT}" == "planned" ]]; then
        _mdd_err "Induced failure after state 'planned' (MDD_MIGRATION_FAIL_AT). Nothing was cleaned up; the next run restores from $R."
        return 5
    fi
    cp "$_mdd_tmp/manifest-before.tsv" "$R/manifest-before.tsv" || { _mdd_fail "$t" "$R" "cannot write manifest-before.tsv"; return 5; }

    # 3. Recovery copies, verified against the inventory.
    cp -pR "$t/sdd" "$R/sdd" || { _mdd_fail "$t" "$R" "cannot copy sdd/ to the recovery folder"; return 5; }
    _mdd_hash_tree "$R/sdd" "$_mdd_tmp/chk" && cmp -s "$_mdd_tmp/chk" "$_mdd_tmp/sdd.tsv" \
        || { _mdd_fail "$t" "$R" "recovery copy of sdd/ does not match the inventory"; return 5; }
    if [[ "$has_mem" == "true" ]]; then
        cp -pR "$t/memory" "$R/memory-before" || { _mdd_fail "$t" "$R" "cannot copy memory/ to the recovery folder"; return 5; }
        _mdd_hash_tree "$R/memory-before" "$_mdd_tmp/chk" && cmp -s "$_mdd_tmp/chk" "$_mdd_tmp/mem.tsv" \
            || { _mdd_fail "$t" "$R" "recovery copy of memory/ does not match the inventory"; return 5; }
    fi
    mkdir -p "$R/entrypoints-before" || { _mdd_fail "$t" "$R" "cannot create entrypoints-before"; return 5; }
    while IFS= read -r rel; do
        [[ -n "$rel" ]] || continue
        mkdir -p "$(dirname -- "$R/entrypoints-before/$rel")" && cp -p "$t/$rel" "$R/entrypoints-before/$rel" \
            || { _mdd_fail "$t" "$R" "cannot back up entry point $rel"; return 5; }
    done < "$_mdd_tmp/entry.plan"
    _mdd_run_step "$t" "$R" backed-up || return 5

    # 4. Union in memory-new, then swap by rename.
    mkdir -p "$R/memory-new" || { _mdd_fail "$t" "$R" "cannot create memory-new"; return 5; }
    if [[ "$has_mem" == "true" ]]; then
        cp -pR "$t/memory/." "$R/memory-new/" || { _mdd_fail "$t" "$R" "cannot copy memory/ into memory-new"; return 5; }
    fi
    (cd "$t/sdd" && find . -type d -print0) > "$_mdd_tmp/sdd.dirs" || { _mdd_fail "$t" "$R" "cannot list sdd/ folders"; return 5; }
    while IFS= read -r -d '' d; do
        mkdir -p "$R/memory-new/${d#./}" || { _mdd_fail "$t" "$R" "cannot create folder ${d#./}"; return 5; }
    done < "$_mdd_tmp/sdd.dirs"
    while IFS="$_MDD_TAB" read -r rel sha size; do
        cp -p "$t/sdd/$rel" "$R/memory-new/$rel" || { _mdd_fail "$t" "$R" "cannot copy sdd/$rel"; return 5; }
    done < "$_mdd_tmp/only_sdd"
    if [[ -e "$t/memory" ]]; then
        mv "$t/memory" "$R/memory-replaced" || { _mdd_fail "$t" "$R" "cannot move memory/ aside for the swap"; return 5; }
    fi
    mv "$R/memory-new" "$t/memory" || { _mdd_fail "$t" "$R" "cannot move memory-new into place"; return 5; }
    _mdd_run_step "$t" "$R" merged || return 5

    # 5. Operational references: path token sdd/ -> memory/ in the entry points.
    printf 'rel_path\tsha256_before\tsha256_after\n' > "$R/entrypoints.tsv"
    while IFS= read -r rel; do
        [[ -n "$rel" ]] || continue
        before="$(_mdd_sha1 "$t/$rel")"
        _mdd_rewrite_entry "$t" "$rel" || { _mdd_fail "$t" "$R" "cannot update entry point $rel"; return 5; }
        after="$(_mdd_sha1 "$t/$rel")"
        printf '%s\t%s\t%s\n' "$rel" "$before" "$after" >> "$R/entrypoints.tsv"
        _mdd_out "Updated path token sdd/ -> memory/: $rel"
    done < "$_mdd_tmp/entry.plan"

    # 6. Proof.
    _mdd_hash_tree "$t/memory" "$_mdd_tmp/after.tsv" || { _mdd_fail "$t" "$R" "cannot inventory the new memory/"; return 5; }
    {
        printf 'sha256\tsize\torigin\trel_path\tdest_rel_path\n'
        while IFS="$_MDD_TAB" read -r rel sha size; do
            printf '%s\t%s\tmemory\t%s\tmemory/%s\n' "$sha" "$size" "$rel" "$rel"
        done < "$_mdd_tmp/after.tsv" | LC_ALL=C sort -t"$_MDD_TAB" -k5,5
    } > "$R/manifest-after.tsv"
    tail -n +2 "$R/manifest-before.tsv" | cut -f1,5 | LC_ALL=C sort > "$_mdd_tmp/pairs.before"
    tail -n +2 "$R/manifest-after.tsv" | cut -f1,5 | LC_ALL=C sort > "$_mdd_tmp/pairs.after"
    missing="$(LC_ALL=C comm -23 "$_mdd_tmp/pairs.before" "$_mdd_tmp/pairs.after")"
    if [[ -n "$missing" ]]; then
        _mdd_err "Proof failed: inventory lines missing from memory/:"
        _mdd_err "$missing"
        _mdd_fail "$t" "$R" "proof of equivalence failed"
        return 5
    fi
    local link r broken=""
    while IFS="$_MDD_TAB" read -r rel link; do
        [[ -n "$rel" ]] || continue
        r="$(_mdd_resolve "$(dirname -- "$t/memory/$rel")" "$link")"
        case "$r" in
            ''|"$t/sdd"|"$t/sdd/"*) broken="${broken}memory/$rel -> $link"$'\n' ;;
        esac
    done < "$_mdd_tmp/links.ok"
    if [[ -n "$broken" ]]; then
        _mdd_err "Proof failed: links that resolved before no longer resolve in memory/:"
        _mdd_err "${broken%$'\n'}"
        _mdd_fail "$t" "$R" "link proof failed"
        return 5
    fi
    local left
    left="$(_mdd_entrypoints_with_token "$t")"
    if [[ -n "$left" ]]; then
        _mdd_err "Proof failed: entry points still reference the sdd/ path:"
        _mdd_err "$left"
        _mdd_fail "$t" "$R" "entry point proof failed"
        return 5
    fi
    _mdd_out "Proof passed: $(_mdd_count "$_mdd_tmp/pairs.before") inventory lines found in memory/ with identical SHA-256; $(_mdd_count "$_mdd_tmp/links.ok") active links resolve; no existing entry point references sdd/ (installed kit files are checked after the copy)."
    _mdd_run_step "$t" "$R" verified || return 5

    # 7. Retirement of sdd/ (the copy stays in the recovery folder).
    rm -rf "$t/sdd" || { _mdd_fail "$t" "$R" "cannot retire sdd/"; return 5; }
    if [[ -e "$t/sdd" ]]; then _mdd_fail "$t" "$R" "sdd/ still exists after retirement"; return 5; fi
    _mdd_run_step "$t" "$R" retired || return 5
    _mdd_run_step "$t" "$R" completed || return 5
    _mdd_out "Retired sdd/ after proof. Recovery copy: $R/sdd"
    _mdd_out "MDD migration completed: single active memory at $t/memory"
}

# ---------------------------------------------------------------- planning

_mdd_plan() { # <t> <has_mem>; writes plan files to $_mdd_tmp; returns 4 on conflict
    local t="$1" has_mem="$2" rel sha1 size1 sha2 size2 sha size id conflicts=0 low line
    _mdd_hash_tree "$t/sdd" "$_mdd_tmp/sdd.tsv" || return 1
    : > "$_mdd_tmp/mem.tsv"
    if [[ "$has_mem" == "true" ]]; then _mdd_hash_tree "$t/memory" "$_mdd_tmp/mem.tsv" || return 1; fi

    LC_ALL=C join -t"$_MDD_TAB" -v1 "$_mdd_tmp/sdd.tsv" "$_mdd_tmp/mem.tsv" > "$_mdd_tmp/only_sdd"
    LC_ALL=C join -t"$_MDD_TAB" -v2 "$_mdd_tmp/sdd.tsv" "$_mdd_tmp/mem.tsv" > "$_mdd_tmp/only_mem"
    LC_ALL=C join -t"$_MDD_TAB" "$_mdd_tmp/sdd.tsv" "$_mdd_tmp/mem.tsv" > "$_mdd_tmp/common"
    : > "$_mdd_tmp/dups"
    : > "$_mdd_tmp/conflicts"

    while IFS="$_MDD_TAB" read -r rel sha1 size1 sha2 size2; do
        if [[ "$sha1" == "$sha2" ]]; then
            printf '%s\t%s\t%s\n' "$rel" "$sha1" "$size1" >> "$_mdd_tmp/dups"
        elif [[ "$rel" == "human-requests/CURRENT.md" ]]; then
            printf 'Conflict (CURRENT): human-requests/CURRENT.md differs between sdd/ (%s) and memory/ (%s); the active request pointer is incompatible.\n' "$sha1" "$sha2" >> "$_mdd_tmp/conflicts"
        else
            printf 'Conflict (content): %s differs between sdd/ (%s) and memory/ (%s).\n' "$rel" "$sha1" "$sha2" >> "$_mdd_tmp/conflicts"
        fi
    done < "$_mdd_tmp/common"

    # Case-only differences between paths of the future single tree.
    # Folders count too: sdd/Foo/a.md and memory/foo/b.md would share a folder.
    cut -f1 "$_mdd_tmp/sdd.tsv" "$_mdd_tmp/mem.tsv" | while IFS= read -r rel; do
        printf '%s\n' "$rel"
        while [[ "$rel" == */* ]]; do rel="${rel%/*}"; printf '%s/\n' "$rel"; done
    done | LC_ALL=C sort -u > "$_mdd_tmp/union"
    _mdd_lower_lines "$_mdd_tmp/union" "$_mdd_tmp/union.lower"
    paste "$_mdd_tmp/union" "$_mdd_tmp/union.lower" > "$_mdd_tmp/union.low"
    cut -f2 "$_mdd_tmp/union.low" | LC_ALL=C sort | uniq -d > "$_mdd_tmp/case.dup"
    local orig lw
    while IFS= read -r low; do
        [[ -n "$low" ]] || continue
        line=""
        while IFS="$_MDD_TAB" read -r orig lw; do
            [[ "$lw" == "$low" ]] && line="$line$orig "
        done < "$_mdd_tmp/union.low"
        printf 'Conflict (case): paths differ only by letter case: %s\n' "${line% }" >> "$_mdd_tmp/conflicts"
    done < "$_mdd_tmp/case.dup"
    # The file system decides too: an sdd-only path that already resolves inside memory/.
    if [[ "$has_mem" == "true" ]]; then
        while IFS="$_MDD_TAB" read -r rel sha size; do
            if [[ -e "$t/memory/$rel" ]]; then
                printf 'Conflict (case): sdd/%s collides with an existing path in memory/ on this file system.\n' "$rel" >> "$_mdd_tmp/conflicts"
            fi
        done < "$_mdd_tmp/only_sdd"
    fi

    # Same frontmatter id in an sdd-only and a memory-only active file with different content.
    _mdd_fm_ids "$t/sdd" "$_mdd_tmp/only_sdd" "$_mdd_tmp/ids.sdd" || return 1
    _mdd_fm_ids "$t/memory" "$_mdd_tmp/only_mem" "$_mdd_tmp/ids.mem" || return 1
    LC_ALL=C sort -t"$_MDD_TAB" -k1,1 -o "$_mdd_tmp/ids.sdd" "$_mdd_tmp/ids.sdd"
    LC_ALL=C sort -t"$_MDD_TAB" -k1,1 -o "$_mdd_tmp/ids.mem" "$_mdd_tmp/ids.mem"
    local rel_mem
    while IFS="$_MDD_TAB" read -r id rel sha1 rel_mem sha2; do
        # join output: id rel_sdd sha_sdd rel_mem sha_mem
        if [[ "$sha1" != "$sha2" ]]; then
            printf 'Conflict (id): id "%s" is used by sdd/%s and memory/%s with different content.\n' "$id" "$rel" "$rel_mem" >> "$_mdd_tmp/conflicts"
        fi
    done < <(LC_ALL=C join -t"$_MDD_TAB" "$_mdd_tmp/ids.sdd" "$_mdd_tmp/ids.mem")

    # Manifest of the planned single tree (only meaningful without conflicts).
    {
        printf 'sha256\tsize\torigin\trel_path\tdest_rel_path\n'
        {
            while IFS="$_MDD_TAB" read -r rel sha size; do printf '%s\t%s\tsdd\t%s\tmemory/%s\n' "$sha" "$size" "$rel" "$rel"; done < "$_mdd_tmp/only_sdd"
            while IFS="$_MDD_TAB" read -r rel sha size; do printf '%s\t%s\tmemory\t%s\tmemory/%s\n' "$sha" "$size" "$rel" "$rel"; done < "$_mdd_tmp/only_mem"
            while IFS="$_MDD_TAB" read -r rel sha size; do printf '%s\t%s\tsdd+memory\t%s\tmemory/%s\n' "$sha" "$size" "$rel" "$rel"; done < "$_mdd_tmp/dups"
        } | LC_ALL=C sort -t"$_MDD_TAB" -k5,5 -k3,3
    } > "$_mdd_tmp/manifest-before.tsv"

    _mdd_entrypoints_with_token "$t" > "$_mdd_tmp/entry.plan"
    _mdd_skills_with_token "$t" > "$_mdd_tmp/skills.warn"
    _mdd_plan_links "$t"

    _mdd_out "MDD memory plan for $t"
    _mdd_out "  sdd/ files: $(_mdd_count "$_mdd_tmp/sdd.tsv"); memory/ files: $(_mdd_count "$_mdd_tmp/mem.tsv")"
    _mdd_out "  copy from sdd/ to memory/: $(_mdd_count "$_mdd_tmp/only_sdd")"
    _mdd_out "  identical in both, one copy kept (origin sdd+memory): $(_mdd_count "$_mdd_tmp/dups")"
    _mdd_out "  kept from memory/: $(_mdd_count "$_mdd_tmp/only_mem")"
    _mdd_out "  conflicts: $(_mdd_count "$_mdd_tmp/conflicts")"
    _mdd_out "  entry points to update (sdd/ -> memory/): $(_mdd_count "$_mdd_tmp/entry.plan")"
    while IFS= read -r line; do [[ -n "$line" ]] && _mdd_out "    $line"; done < "$_mdd_tmp/entry.plan"
    _mdd_out "  active links to prove: $(_mdd_count "$_mdd_tmp/links.ok")"
    while IFS= read -r line; do
        [[ -n "$line" ]] && _mdd_out "Warning: skill keeps the sdd/ path token (skills are not rewritten): $line"
    done < "$_mdd_tmp/skills.warn"

    conflicts="$(_mdd_count "$_mdd_tmp/conflicts")"
    if [[ "$conflicts" != "0" ]]; then
        while IFS= read -r line; do _mdd_err "$line"; done < "$_mdd_tmp/conflicts"
        _mdd_err "How to resolve: move or rename one of the sides and run again. Both versions are kept until you decide; neither the newest file nor --force decides."
        _mdd_nothing_written
        return 4
    fi
}

# ---------------------------------------------------------------- entry point

_mdd_nothing_written() { # closing line of exits 2, 3 and 4 (section 9, nits)
    if [[ "$_MDD_RESTORED" == "yes" ]]; then
        _mdd_err "Restored pending migration; nothing else was written."
    else
        _mdd_err "Nothing was written."
    fi
}

_mdd_prepare_inner() {
    local t="$1" bp="$2" dry="$3" migrate="$4" tpl="${5:-}" has_mem="false" has_sdd="false" parent rc missing f
    shift 4
    if [[ $# -gt 0 ]]; then shift; fi

    if [[ -e "$t" && ! -d "$t" ]]; then
        _mdd_err "Unsafe destination: target exists and is not a directory: $t"
        return 2
    fi
    if [[ -d "$t" ]]; then
        t="$(cd "$t" && pwd)"
    else
        parent="$(dirname -- "$t")"
        if [[ -d "$parent" ]]; then t="$(cd "$parent" && pwd)/$(basename -- "$t")"; fi
    fi

    if [[ -d "$t" ]]; then
        # Safety first (section 9, I3 and M3): nothing, not even a restore, is
        # written while any written path crosses a link or another run holds the lock.
        # Entry points of step 5 are only written by a migration or a restore (M-R1).
        local entries="no" pending
        pending="$(_mdd_pending_stamps "$t")"
        if [[ -d "$t/sdd" || -L "$t/sdd" || -n "$pending" ]]; then entries="yes"; fi
        if ! _mdd_check_components "$t" "$entries" "$tpl" "$@"; then _mdd_nothing_written; return 2; fi
        rc=0
        _mdd_check_path_safe "$t/.mdd-migration" ".mdd-migration" || rc=2
        _mdd_check_path_safe "$t/memory" "memory" || rc=2
        _mdd_check_path_safe "$t/sdd" "sdd" || rc=2
        if [[ $rc -ne 0 ]]; then _mdd_nothing_written; return 2; fi
        if [[ -e "$t/.mdd-migration/.lock" ]]; then _mdd_lock_message "$t"; return 2; fi
        if [[ "$dry" != "true" && -n "$pending" ]]; then
            rc=0
            _mdd_lock_take "$t" || rc=$?
            if [[ $rc -ne 0 ]]; then return $rc; fi
        fi
        rc=0
        _mdd_recover_pending "$t" "$dry" || rc=$?
        [[ $rc -eq 0 ]] || return 5
        rc=0
        _mdd_check_path_safe "$t/memory" "memory" || rc=2
        _mdd_check_path_safe "$t/sdd" "sdd" || rc=2
        if [[ $rc -ne 0 ]]; then _mdd_nothing_written; return 2; fi
        [[ -d "$t/memory" ]] && has_mem="true"
        [[ -d "$t/sdd" ]] && has_sdd="true"
    fi

    if [[ "$has_sdd" == "false" && "$has_mem" == "false" ]]; then
        if [[ "$dry" == "true" ]]; then
            _mdd_out "MDD memory plan for $t"
            _mdd_out "  state: none; would create memory/ from $bp ($(find "$bp" -type f | wc -l | tr -d ' ') files). sdd/ is never created."
            return 0
        fi
        mkdir -p "$t/memory" || { _mdd_err "Cannot create $t/memory."; return 5; }
        if ! cp -pR "$bp/." "$t/memory/"; then
            rm -rf "$t/memory"
            _mdd_err "MDD memory installation failed while copying the boilerplate; memory/ was removed again."
            return 5
        fi
        for f in human-requests/CURRENT.md human-requests/req-000.md; do
            if [[ ! -f "$t/memory/$f" ]]; then
                rm -rf "$t/memory"
                _mdd_err "MDD memory installation failed: memory/$f is missing after the copy; memory/ was removed again."
                return 5
            fi
        done
        _mdd_out "Installed MDD memory: $t/memory"
        return 0
    fi

    if [[ "$has_sdd" == "false" ]]; then
        _mdd_out "Preserving existing MDD memory directory (not modified): $t/memory"
        missing=""
        for f in README.md human-requests/CURRENT.md; do
            [[ -f "$t/memory/$f" ]] || missing="$missing memory/$f"
        done
        if [[ -n "$missing" ]]; then
            _mdd_out "Warning: incomplete MDD memory, missing:$missing"
        fi
        return 0
    fi

    if [[ "$has_mem" == "true" ]]; then
        _mdd_out "State: both memory/ and sdd/ exist at $t"
    else
        _mdd_out "State: only sdd/ exists at $t"
    fi
    rc=0
    _mdd_plan "$t" "$has_mem" || rc=$?
    if [[ $rc -eq 4 ]]; then return 4; fi
    if [[ $rc -ne 0 ]]; then _mdd_err "Inventory failed."; _mdd_nothing_written; return 2; fi

    if [[ "$dry" == "true" ]]; then
        if [[ "$migrate" == "true" ]]; then
            _mdd_out "Dry run: the plan is viable; a real run with --migrate-sdd applies it."
        else
            _mdd_out "Dry run: the plan is viable; applying it requires --migrate-sdd."
        fi
        return 0
    fi
    if [[ "$migrate" != "true" ]]; then
        if [[ "$_MDD_RESTORED" == "yes" ]]; then
            _mdd_err "sdd/ found at $t/sdd. The legacy installation was interrupted; restored pending migration; nothing else was written."
        else
            _mdd_err "sdd/ found at $t/sdd. The legacy installation was interrupted and nothing was written."
        fi
        _mdd_err "Run again with --migrate-sdd to merge sdd/ into memory/ and retire sdd/ after proof (a recovery copy is kept in .mdd-migration/)."
        return 3
    fi
    rc=0
    if [[ -z "$_MDD_LOCK" ]]; then
        _mdd_lock_take "$t" || rc=$?
        if [[ $rc -ne 0 ]]; then return $rc; fi
    fi
    _mdd_migrate "$t" "$has_mem" || rc=$?
    return $rc
}

# mdd_memory_prepare <target> <boilerplate> <dry> <migrate> [<template_root> <kit rel>...]
# The optional template root and kit paths (files or folders, relative to both the
# template and the target) let the safety check cover every kit path (section 9, I3).
mdd_memory_prepare() {
    local rc=0
    _MDD_RESTORED="no"
    _mdd_init_tools || return 1
    _mdd_tmp="$(mktemp -d)" || { _mdd_err "Cannot create a temporary folder."; return 1; }
    _mdd_prepare_inner "$@" || rc=$?
    _mdd_lock_release
    rm -rf "$_mdd_tmp"
    _mdd_tmp=""
    return $rc
}

# Final check after the kit copy (section 9, I2): the same entry point list as
# step 5; a remaining sdd/ path token is a warning and never changes the exit code.
mdd_final_check() { # <t>
    local t="$1" rel found=0
    while IFS= read -r rel; do
        [[ -n "$rel" ]] || continue
        _mdd_out "Warning: entry point still references the sdd/ path after the kit copy: $rel"
        found=1
    done < <(_mdd_entrypoints_with_token "$t")
    [[ $found -eq 0 ]] && _mdd_out "Final check: no entry point references sdd/."
    return 0
}

# Warns about hook commands under <dir> (.github/hooks or similar JSON) that
# reference a script missing from <t>. Prints the missing paths; returns 1 if any.
mdd_check_hook_targets() { # <t> <json files...>
    local t="$1" f p bad=0
    shift
    for f in "$@"; do
        [[ -f "$f" ]] || continue
        while IFS= read -r p; do
            p="${p#./}"
            if [[ ! -f "$t/$p" ]]; then
                _mdd_out "Warning: hook in ${f#"$t/"} points to a missing file: $p (run again with --force to update kit hook files)"
                bad=1
            fi
        done < <(grep -oE '(\./)?[A-Za-z0-9._/-]+\.(ps1|sh)' "$f" | LC_ALL=C sort -u)
    done
    return $bad
}
