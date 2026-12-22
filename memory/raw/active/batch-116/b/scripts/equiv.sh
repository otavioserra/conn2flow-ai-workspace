#!/usr/bin/env bash
# Equivalence sh (A) x ps1 (B): same fixtures, same kit; compares exit codes and recovery TSVs byte by byte.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
WS="/c/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace"
KIT="${1:-spec-driven-codex-kit}"
LANG_="${2:-pt-br}"
BASE="$HERE/equiv com espacos/$KIT-$LANG_"
OUT="$HERE/equiv-$KIT-$LANG_.tsv"
rm -rf "$BASE"; mkdir -p "$BASE"
printf 'case\tsh_rc\tps1_rc\trc_equal\tmanifest_before\tmanifest_after\tentrypoints\n' > "$OUT"

fixture() { # <dir> <kind>
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$HERE/make-fixture.ps1")" -Path "$(cygpath -w "$1")" -Kind "$2" > /dev/null
}
run_sh() { # <dir> args...
    local d="$1"; shift
    bash "$WS/scripts/install-$KIT.sh" "$d" --language "$LANG_" "$@" > "$d.sh.log" 2>&1; echo $?
}
run_ps() {
    local d="$1"; shift
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$WS/scripts/install-$KIT.ps1")" "$(cygpath -w "$d")" -Language "$LANG_" "$@" > "$d.ps1.log" 2>&1; echo $?
}
cmpf() { # <file a> <file b>
    if [[ ! -e "$1" && ! -e "$2" ]]; then echo "-"; elif cmp -s "$1" "$2"; then echo "equal"; else echo "DIFF"; fi
}
rec() { ls -d "$1"/.mdd-migration/*/ 2>/dev/null | tail -1; }

case_run() { # <case> <kind> <env> <sh args> -- <ps args>
    local name="$1" kind="$2" envv="$3"; shift 3
    local sh_args=() ps_args=()
    while [[ $# -gt 0 && "$1" != "--" ]]; do sh_args+=("$1"); shift; done
    shift
    ps_args=("$@")
    local a="$BASE/$name-sh" b="$BASE/$name-ps1"
    if [[ "$kind" != "absent" ]]; then fixture "$a" "$kind"; fixture "$b" "$kind"; fi
    local rs rp
    if [[ -n "$envv" ]]; then
        rs=$(env "$envv" bash -c "$(declare -f run_sh); WS='$WS' KIT='$KIT' LANG_='$LANG_' run_sh \"\$@\"" _ "$a" "${sh_args[@]}")
        rp=$(env "$envv" bash -c "$(declare -f run_ps); WS='$WS' KIT='$KIT' LANG_='$LANG_' run_ps \"\$@\"" _ "$b" "${ps_args[@]}")
    else
        rs=$(run_sh "$a" "${sh_args[@]}"); rp=$(run_ps "$b" "${ps_args[@]}")
    fi
    local ra rb; ra="$(rec "$a")"; rb="$(rec "$b")"
    printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$name" "$rs" "$rp" "$([[ "$rs" == "$rp" ]] && echo yes || echo NO)" \
        "$(cmpf "${ra}manifest-before.tsv" "${rb}manifest-before.tsv")" \
        "$(cmpf "${ra}manifest-after.tsv" "${rb}manifest-after.tsv")" \
        "$(cmpf "${ra}entrypoints.tsv" "${rb}entrypoints.tsv")" >> "$OUT"
}

if [[ "${QUICK:-}" == "1" ]]; then
    case_run none absent "" --
    case_run memory memory "" --
    case_run sdd-dry sdd "" --dry-run -- -DryRun
    case_run sdd-refuse sdd "" --
    case_run both-migrate both "" --migrate-sdd -- -MigrateSdd
    case_run conflict-current conflict-current "" --migrate-sdd -- -MigrateSdd
    case_run unsafe-junction junction "" --migrate-sdd -- -MigrateSdd
    case_run fail-merged both "MDD_MIGRATION_FAIL_AT=merged" --migrate-sdd -- -MigrateSdd
    for name in both-migrate fail-merged; do
        a="$BASE/$name-sh"; b="$BASE/$name-ps1"
        rs=$(run_sh "$a" --migrate-sdd); rp=$(run_ps "$b" -MigrateSdd)
        printf '%s\t%s\t%s\t%s\t-\t-\t-\n' "$name-rerun" "$rs" "$rp" "$([[ "$rs" == "$rp" ]] && echo yes || echo NO)" >> "$OUT"
    done
    for c in none memory both-migrate fail-merged; do
        ta=$( (cd "$BASE/$c-sh" && find . -path ./.mdd-migration -prune -o -type f -print0 | sort -z | xargs -0 sha256sum) | sha256sum | cut -c1-16)
        tb=$( (cd "$BASE/$c-ps1" && find . -path ./.mdd-migration -prune -o -type f -print0 | sort -z | xargs -0 sha256sum) | sha256sum | cut -c1-16)
        printf 'tree-%s\t-\t-\t%s\t%s\t%s\t-\n' "$c" "$([[ "$ta" == "$tb" ]] && echo yes || echo NO)" "$ta" "$tb" >> "$OUT"
    done
    cat "$OUT"; exit 0
fi
case_run none-dry absent "" --dry-run -- -DryRun
case_run none absent "" --
case_run memory memory "" --
case_run memory-empty memempty "" --
case_run sdd-dry sdd "" --dry-run -- -DryRun
case_run sdd-refuse sdd "" --
case_run sdd-refuse-force sdd "" --force -- -Force
case_run sdd-migrate sdd "" --migrate-sdd -- -MigrateSdd
case_run both-migrate both "" --migrate-sdd -- -MigrateSdd
for k in conflict-content conflict-case conflict-id conflict-current; do case_run "$k" "$k" "" --migrate-sdd --force -- -MigrateSdd -Force; done
for k in junction memfile migfile; do case_run "unsafe-$k" "$k" "" --migrate-sdd -- -MigrateSdd; done
case_run link-already-broken brokenlink "" --migrate-sdd -- -MigrateSdd
case_run proof-fail sddlink "" --migrate-sdd -- -MigrateSdd
for s in planned backed-up merged verified retired completed; do
    case_run "fail-$s" both "MDD_MIGRATION_FAIL_AT=$s" --migrate-sdd -- -MigrateSdd
done
case_run usage absent "" --language fr -- -Language fr

# Second runs on the migrated twins: idempotence and resume after induced failure.
for name in sdd-migrate both-migrate fail-planned fail-merged fail-retired fail-completed; do
    a="$BASE/$name-sh"; b="$BASE/$name-ps1"
    rs=$(run_sh "$a" --migrate-sdd); rp=$(run_ps "$b" -MigrateSdd)
    ra="$(rec "$a")"; rb="$(rec "$b")"
    sa=$(for f in "$a"/.mdd-migration/*/state; do tr -d '\r\n' < "$f"; echo -n ,; done)
    sb=$(for f in "$b"/.mdd-migration/*/state; do tr -d '\r\n' < "$f"; echo -n ,; done)
    printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$name-rerun" "$rs" "$rp" "$([[ "$rs" == "$rp" ]] && echo yes || echo NO)" \
        "$(cmpf "${ra}manifest-before.tsv" "${rb}manifest-before.tsv")" \
        "$(cmpf "${ra}manifest-after.tsv" "${rb}manifest-after.tsv")" "states sh=$sa ps1=$sb" >> "$OUT"
done
cat "$OUT"
