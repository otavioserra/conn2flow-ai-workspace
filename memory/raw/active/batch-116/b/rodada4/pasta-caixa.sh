#!/usr/bin/env bash
# Decisao do coordenador (M1 por prefixo de pasta): pastas que so diferem na caixa = exit 4 sem escrita.
# Roda o .sh (A) e o .ps1 (B) atuais sobre fixtures identicas; uso: pasta-caixa.sh <pasta-base>
set -u
WS="/c/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace"
BASE="$1"; mkdir -p "$BASE"
OUT="$BASE/pasta-caixa.tsv"
printf 'caso\tshell\trc\tarvore_intacta\tmensagem_pasta\tok\n' > "$OUT"

seed() { # <t> <caso>
    local t="$1"
    mkdir -p "$t/memory/human-requests" "$t/sdd/human-requests"
    printf '# memoria\n' > "$t/memory/README.md"; printf '# memoria\n' > "$t/sdd/README.md"
    printf '# atual\n' > "$t/memory/human-requests/CURRENT.md"; printf '# atual\n' > "$t/sdd/human-requests/CURRENT.md"
    case "$2" in
        raiz) mkdir -p "$t/sdd/Archive" "$t/memory/archive"
              printf 'x\n' > "$t/sdd/Archive/x.md"; printf 'y\n' > "$t/memory/archive/y.md" ;;
        harness) mkdir -p "$t/sdd/decisions/archive" "$t/memory/decisions/Archive"
              printf -- '---\nid: DEC-904\n---\n# A\n' > "$t/sdd/decisions/archive/DEC-904.md"
              printf -- '---\nid: DEC-904\n---\n# B\n' > "$t/memory/decisions/Archive/DEC-904-outro.md" ;;
        acento) mkdir -p "$t/sdd/Ação" "$t/memory/AÇÃO"
              printf 'a\n' > "$t/sdd/Ação/a.md"; printf 'b\n' > "$t/memory/AÇÃO/b.md" ;;
        controle) mkdir -p "$t/sdd/decisions/archive" "$t/memory/decisions/archive"
              printf 'a\n' > "$t/sdd/decisions/archive/a.md"; printf 'b\n' > "$t/memory/decisions/archive/b.md" ;;
    esac
}
treehash() { (cd "$1" && find . -print0 | LC_ALL=C sort -z | xargs -0 -I{} sh -c 'if [ -f "{}" ]; then sha256sum "{}"; else echo "dir {}"; fi') | sha256sum | cut -c1-16; }

for caso in raiz harness acento controle; do
    want=4; [[ "$caso" == controle ]] && want=0
    for sh in sh ps1; do
        t="$BASE/$caso-$sh alvo"; seed "$t" "$caso"
        before="$(treehash "$t")"
        if [[ "$sh" == sh ]]; then
            bash "$WS/scripts/install-spec-driven-codex-kit.sh" "$t" --migrate-sdd > "$BASE/$caso-$sh.log" 2>&1; rc=$?
        else
            powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$WS/scripts/install-spec-driven-codex-kit.ps1")" "$(cygpath -w "$t")" -MigrateSdd > "$BASE/$caso-$sh.log" 2>&1; rc=$?
        fi
        after="$(treehash "$t")"
        intact=$([[ "$before" == "$after" ]] && echo sim || echo nao)
        msg=$(grep -a -o 'Conflict (case): paths differ only by letter case: [^/]*[^ ]*/ [^ ]*/' "$BASE/$caso-$sh.log" | head -1)
        if [[ "$want" == 4 ]]; then ok=$([[ $rc == 4 && $intact == sim && -n "$msg" ]] && echo sim || echo nao)
        else ok=$([[ $rc == 0 ]] && echo sim || echo nao); fi
        printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$caso" "$sh" "$rc" "$intact" "${msg:--}" "$ok" >> "$OUT"
    done
done
column -t -s $'\t' "$OUT"
