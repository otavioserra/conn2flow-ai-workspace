#!/usr/bin/env bash
# BATCH-116 A · sample of the memory contract over the 7 Shell installers x 2 languages.
# Usage: bash amostra-kits.sh <workspace-root> <scratch-root> [kit...]
# Output: TSV "kit lang scenario result detail" on stdout; exit 0 only when every check passes.
set -u
WS="$1"
SCR="$2"
shift 2
KITS="${*:-private-project-claude-kit private-project-copilot-kit spec-driven-claude-kit spec-driven-codex-kit spec-driven-copilot-kit spec-driven-cursor-kit spec-driven-gemini-kit}"
BASE="$SCR/amostra"
mkdir -p "$BASE/logs"
fails=0
# Contract section 8, P4.
TOKEN_RE="(^|[[:space:]\"'(\`=])(\\./)?sdd/"

out() { printf '%s\t%s\t%s\t%s\t%s\n' "$KIT" "$L" "$1" "$2" "$3"; }
ok() { if [[ "$2" -eq 0 ]]; then out "$1" PASS "$3"; else out "$1" FAIL "$3"; fails=$((fails + 1)); fi; }
run() { local sc="$1" d="$2"; shift 2; bash "$WS/scripts/install-$KIT.sh" "$d" --language "$L" "$@" > "$BASE/logs/$KIT-$L-$sc.log" 2>&1; RC=$?; }
treehash() { (cd "$1" && { find . -type d | LC_ALL=C sort; find . -type f -print0 | LC_ALL=C sort -z | xargs -0 -r sha256sum; }) | sha256sum | cut -c1-16; }
seed_sdd() {
    mkdir -p "$1/sdd/human-requests" "$1/sdd/raw"
    printf '# Legacy\r\nSENTINELA\r\n' > "$1/sdd/README.md"
    printf '# CURRENT\n[req](req-001.md)\n' > "$1/sdd/human-requests/CURRENT.md"
    printf -- '---\nid: "REQ-001"\n---\n# REQ-001\n' > "$1/sdd/human-requests/req-001.md"
    printf '\x00\xff bin\n' > "$1/sdd/raw/b.bin"
    printf 'oculto\n' > "$1/sdd/.oculto"
}
# Every hook command path in the kit's hook config must exist, stay outside memory/ and sdd/,
# and hook scripts must not use sdd/ as memory path. P5 (section 8): when hooks exist, at least
# one of them (script or command embedded in settings.json/hooks.json) cites memory/.
hooks_ok() {
    local d="$1" f p bad=0 cfgs=0 mentions=0
    for f in "$d"/.claude/settings.json "$d"/.github/hooks/*.json "$d"/.codex/hooks.json "$d"/.gemini/hooks.json; do
        [[ -f "$f" ]] || continue
        cfgs=$((cfgs + 1))
        grep -q 'memory/' "$f" && mentions=$((mentions + 1))
        while IFS= read -r p; do
            p="${p#./}"
            case "$p" in memory/*|sdd/*) echo "hook dentro de memory/sdd: $f -> $p"; bad=1; continue ;; esac
            [[ -f "$d/$p" ]] || { echo "hook sem arquivo: $f -> $p"; bad=1; continue; }
            if grep -Eq "$TOKEN_RE" "$d/$p"; then echo "script de hook usa sdd/: $p"; bad=1; fi
            grep -q 'memory/' "$d/$p" && mentions=$((mentions + 1))
        done < <(grep -oE '(\./)?[A-Za-z0-9._/-]+\.(ps1|sh)' "$f" | LC_ALL=C sort -u)
        if grep -Eq "$TOKEN_RE" "$f"; then echo "config de hook usa sdd/: $f"; bad=1; fi
    done
    if [[ $cfgs -gt 0 && $mentions -eq 0 ]]; then echo "nenhum hook cita memory/"; bad=1; fi
    return $bad
}

for KIT in $KITS; do
    for L in pt-br en; do
        K="$BASE/$KIT-$L"
        rm -rf "$K"; mkdir -p "$K"

        D="$K/nova"
        run nova "$D"
        ok nova $([[ $RC -eq 0 && -f "$D/memory/human-requests/CURRENT.md" && -f "$D/memory/human-requests/req-000.md" && ! -e "$D/sdd" ]]; echo $?) "exit $RC; memory/ do mdd-boilerplate, sem sdd/"
        ok nova-boilerplate $(diff -r -q "$WS/templates/$L/mdd-boilerplate/memory" "$D/memory" >/dev/null; echo $?) "memory/ identica ao mdd-boilerplate/$L"
        msg="$(hooks_ok "$D")"; ok nova-hooks $? "hooks existentes, fora de memory/ e sdd/ ${msg//$'\n'/; }"
        # Section 9, I2: the final check runs after the kit copy; remaining tokens are only warnings (templates are C's).
        lg="$BASE/logs/$KIT-$L-nova.log"
        avisos="$(grep -c 'Warning: entry point still references the sdd/ path after the kit copy' "$lg")"
        ok nova-verificacao-final $(grep -qE 'Final check: no entry point references sdd/|Warning: entry point still references the sdd/ path after the kit copy' "$lg"; echo $?) "verificacao final executada; avisos de token: $avisos $(grep -o 'after the kit copy: .*' "$lg" | sed 's/after the kit copy: //' | tr '\n' ' ')"
        h="$(treehash "$D")"
        run nova-repeticao "$D"
        ok nova-repeticao $([[ $RC -eq 0 && "$(treehash "$D")" == "$h" ]]; echo $?) "exit $RC; arvore identica"

        D="$K/so-memory"; mkdir -p "$D/memory"; printf 'SENTINELA\n' > "$D/memory/README.md"
        run so-memory "$D"
        ok so-memory $([[ $RC -eq 0 && "$(ls -A "$D/memory")" == "README.md" && ! -e "$D/sdd" ]]; echo $?) "exit $RC; memory/ intacta (sem 03/04 acrescentados), sem sdd/"

        D="$K/so-sdd"; seed_sdd "$D"; h="$(treehash "$D")"
        run so-sdd-dry "$D" --dry-run
        ok so-sdd-dry $([[ $RC -eq 0 && "$(treehash "$D")" == "$h" ]]; echo $?) "exit $RC; sem mutacao"
        run so-sdd-recusa "$D" --force
        ok so-sdd-recusa $([[ $RC -eq 3 && "$(treehash "$D")" == "$h" ]]; echo $?) "exit $RC (com --force); sem mutacao"
        run so-sdd-migra "$D" --migrate-sdd
        R="$(ls -d "$D"/.mdd-migration/*/ 2>/dev/null | head -1)"; R="${R%/}"
        ok so-sdd-migra $([[ $RC -eq 0 && ! -e "$D/sdd" && -f "$D/memory/.oculto" && "$(cat "$R/state" 2>/dev/null)" == completed ]] && cmp -s "$D/memory/raw/b.bin" "$R/sdd/raw/b.bin" && cmp -s "$D/memory/README.md" "$R/sdd/README.md"; echo $?) "exit $RC; sdd/ retirada, binario/CRLF/oculto iguais, state completed"
        msg="$(hooks_ok "$D")"; ok so-sdd-hooks $? "hooks apos migracao ${msg//$'\n'/; }"
        h="$(treehash "$D")"
        run so-sdd-repeticao "$D" --migrate-sdd
        ok so-sdd-repeticao $([[ $RC -eq 0 && "$(treehash "$D")" == "$h" ]]; echo $?) "exit $RC; repeticao no-op (arvore identica)"

        D="$K/ambas-conflito"; seed_sdd "$D"; mkdir -p "$D/memory/human-requests"; printf 'outro\n' > "$D/memory/human-requests/CURRENT.md"; h="$(treehash "$D")"
        run ambas-conflito "$D" --migrate-sdd
        ok ambas-conflito $([[ $RC -eq 4 && "$(treehash "$D")" == "$h" ]] && grep -q 'Conflict (CURRENT)' "$BASE/logs/$KIT-$L-ambas-conflito.log"; echo $?) "exit $RC; conflito de CURRENT sem escrita"

        D="$K/falha"; seed_sdd "$D"; mkdir -p "$D/memory/learnings"; printf 'x\n' > "$D/memory/learnings/LRN-001.md"
        MDD_MIGRATION_FAIL_AT=merged run falha "$D" --migrate-sdd; rc1=$RC
        run falha-retoma "$D" --migrate-sdd
        ok falha-recupera $([[ $rc1 -eq 5 && $RC -eq 0 && ! -e "$D/sdd" && -f "$D/memory/learnings/LRN-001.md" ]] && grep -q 'Restored the destination' "$BASE/logs/$KIT-$L-falha-retoma.log"; echo $?) "falha em merged exit $rc1; retomada exit $RC"
    done
done
printf 'TOTAL_FAILS\t%s\n' "$fails"
[[ $fails -eq 0 ]]
