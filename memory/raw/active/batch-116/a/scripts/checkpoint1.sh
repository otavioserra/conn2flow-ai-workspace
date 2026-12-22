#!/usr/bin/env bash
# BATCH-116 A · checkpoint 1: proves the memory contract with one installer in disposable targets.
# Usage: bash checkpoint1.sh <workspace-root> <scratch-root> [installer-name] [language]
# Prints one line per check: PASS|FAIL <scenario> <detail>. Exit 0 only when every check passes.
set -u
WS="$1"
SCR="$2"
KIT="${3:-private-project-claude-kit}"
LANG_="${4:-pt-br}"
INST="$WS/scripts/install-$KIT.sh"
BASE="$SCR/cp1-$KIT-$LANG_"
rm -rf "$BASE"
mkdir -p "$BASE/logs"
fails=0
pass() { printf 'PASS %s %s\n' "$1" "$2"; }
fail() { printf 'FAIL %s %s\n' "$1" "$2"; fails=$((fails + 1)); }
check() { # scenario description condition-result(0/1)
    if [[ "$3" -eq 0 ]]; then pass "$1" "$2"; else fail "$1" "$2"; fi
}
run() { # scenario dir args... -> sets RC
    local sc="$1" d="$2"
    shift 2
    bash "$INST" "$d" --language "$LANG_" "$@" > "$BASE/logs/$sc.log" 2>&1
    RC=$?
}
# Hash of the full tree (files, dirs and content). Optional 2nd arg excludes .mdd-migration.
treehash() {
    local d="$1" ex="${2:-}"
    (
        cd "$d" || exit 1
        if [[ -n "$ex" ]]; then
            { find . -path ./.mdd-migration -prune -o -type d -print | LC_ALL=C sort | sed 's/^/D /'
              find . -path ./.mdd-migration -prune -o -type f -print0 | LC_ALL=C sort -z | xargs -0 -r sha256sum; }
        else
            { find . -type d | LC_ALL=C sort | sed 's/^/D /'
              find . -type f -print0 | LC_ALL=C sort -z | xargs -0 -r sha256sum; }
        fi
    ) | sha256sum | cut -c1-16
}
# Counts CR bytes (grep with $'\r' is unreliable in Git Bash: it matched every line of an LF file).
crcount() { tr -cd '\r' < "$1" | wc -c | tr -d ' '; }
memhash() { (cd "$1/memory" && find . -type f -print0 | LC_ALL=C sort -z | xargs -0 -r sha256sum) | sha256sum | cut -c1-16; }

seed_sdd() { # dir: legacy sdd/ with hidden, binary, spaces, accents, CRLF, links in CURRENT/REQ
    local d="$1"
    mkdir -p "$d/sdd/human-requests" "$d/sdd/implementation" "$d/sdd/decisions" "$d/sdd/scripts/hooks" "$d/sdd/archive vazio" "$d/sdd/raw"
    printf '# Legacy SDD\r\nSENTINELA-SDD README\r\n' > "$d/sdd/README.md"
    printf '# CURRENT\n\n- Ativo: [req-001](req-001.md)\n- Lote: [BATCH-001](../implementation/batch-001.md)\n- Quebrado antes: [x](nao-existe.md)\n' > "$d/sdd/human-requests/CURRENT.md"
    printf -- '---\nid: "REQ-001"\n---\n# REQ-001\n\nVer [decisao](../decisions/DEC-001.md) e [lote](../implementation/batch-001.md).\n' > "$d/sdd/human-requests/req-001.md"
    printf -- '---\nid: "BATCH-001"\n---\n# BATCH-001\n\n[REQ](../human-requests/req-001.md)\n' > "$d/sdd/implementation/batch-001.md"
    printf -- '---\nid: "DEC-001"\n---\n# DEC-001\n' > "$d/sdd/decisions/DEC-001.md"
    printf 'SENTINELA-SDD oculto\n' > "$d/sdd/.oculto"
    printf '\x00\x01\x02\xff\xfe binario\r\n' > "$d/sdd/raw/dados.bin"
    printf 'com espaco\n' > "$d/sdd/raw/nome com espaço.md"
    printf 'acentuado\n' > "$d/sdd/raw/decisão-ação.md"
    printf '#!/usr/bin/env bash\necho legacy\n' > "$d/sdd/scripts/hooks/sdd-session-start.sh"
    printf 'SENTINELA-SDD 04\n' > "$d/sdd/04-memory-engineering-execution.md"
}
seed_entry() { # dir: pre-existing entry point referencing sdd/ (CRLF)
    local d="$1"
    printf '# Projeto\r\nLeia `sdd/README.md` e (sdd/human-requests/CURRENT.md); use start-sdd-slice e /continue-sdd-batch.\r\nSDD em prosa fica. Caminho ./sdd/decisions/ e "sdd/x". Nao mexer: project/sdd/keep.\r\n' > "$d/CLAUDE.md"
}

# ---------------------------------------------------------------- 1. none
D="$BASE/nova com espaço"
run nova "$D"
check nova "exit 0 (rc=$RC)" $([[ $RC -eq 0 ]]; echo $?)
check nova "memory/ criada e sdd/ ausente" $([[ -d "$D/memory" && ! -e "$D/sdd" ]]; echo $?)
check nova "CURRENT e req-000 presentes" $([[ -f "$D/memory/human-requests/CURRENT.md" && -f "$D/memory/human-requests/req-000.md" ]]; echo $?)
check nova "memory/ igual ao mdd-boilerplate (hash)" $(diff -r -q "$WS/templates/$LANG_/mdd-boilerplate/memory" "$D/memory" >/dev/null; echo $?)
check nova "sem .mdd-migration" $([[ ! -e "$D/.mdd-migration" ]]; echo $?)
h1="$(memhash "$D")"
run nova-repeticao "$D"
check nova-repeticao "exit 0 e memory/ inalterada" $([[ $RC -eq 0 && "$(memhash "$D")" == "$h1" ]]; echo $?)

# dry-run on a target that does not exist yet
D="$BASE/inexistente"
run nova-dry "$D" --dry-run
check nova-dry "exit 0 e alvo nao criado" $([[ $RC -eq 0 && ! -e "$D" ]]; echo $?)

# ---------------------------------------------------------------- 2. memory only
D="$BASE/so-memory"
mkdir -p "$D/memory/human-requests"
printf 'SENTINELA-MDD README\n' > "$D/memory/README.md"
printf 'SENTINELA-MDD CURRENT\n' > "$D/memory/human-requests/CURRENT.md"
h1="$(memhash "$D")"
run so-memory "$D"
check so-memory "exit 0, memory/ intacta, sem sdd/" $([[ $RC -eq 0 && "$(memhash "$D")" == "$h1" && ! -e "$D/sdd" ]]; echo $?)
D="$BASE/so-memory-vazia"
mkdir -p "$D/memory"
run so-memory-vazia "$D"
check so-memory-vazia "exit 0, memory/ continua vazia, aviso de incompleta" $([[ $RC -eq 0 && -z "$(ls -A "$D/memory")" ]] && grep -q 'Warning: incomplete MDD memory' "$BASE/logs/so-memory-vazia.log"; echo $?)

# ---------------------------------------------------------------- 3. sdd only: dry-run, refusal, migration
D="$BASE/so-sdd"
seed_sdd "$D"; seed_entry "$D"
h0="$(treehash "$D")"
run so-sdd-dry "$D" --dry-run
check so-sdd-dry "exit 0 e arvore identica (hash $h0)" $([[ $RC -eq 0 && "$(treehash "$D")" == "$h0" ]]; echo $?)
run so-sdd-dry-migrate "$D" --dry-run --migrate-sdd
check so-sdd-dry-migrate "exit 0 e arvore identica" $([[ $RC -eq 0 && "$(treehash "$D")" == "$h0" ]]; echo $?)
run so-sdd-recusa "$D"
check so-sdd-recusa "exit 3 e arvore identica" $([[ $RC -eq 3 && "$(treehash "$D")" == "$h0" ]]; echo $?)
run so-sdd-recusa-force "$D" --force
check so-sdd-recusa-force "--force nao autoriza: exit 3 e arvore identica" $([[ $RC -eq 3 && "$(treehash "$D")" == "$h0" ]]; echo $?)
(cd "$D/sdd" && find . -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum | sed 's#  \./#  #') > "$BASE/so-sdd.inventario"
run so-sdd-migra "$D" --migrate-sdd
check so-sdd-migra "exit 0 (rc=$RC)" $([[ $RC -eq 0 ]]; echo $?)
check so-sdd-migra "sdd/ ausente na raiz" $([[ ! -e "$D/sdd" ]]; echo $?)
check so-sdd-migra "cada arquivo do sdd/ em memory/ com o mesmo hash" $((cd "$D/memory" && sha256sum -c --quiet "$BASE/so-sdd.inventario") >/dev/null 2>&1; echo $?)
R="$(ls -d "$D"/.mdd-migration/*/ | head -1)"; R="${R%/}"
check so-sdd-migra "state completed" $([[ "$(cat "$R/state")" == "completed" ]]; echo $?)
check so-sdd-migra "recuperacao com sdd/, manifestos e entrypoints" $([[ -d "$R/sdd" && -f "$R/manifest-before.tsv" && -f "$R/manifest-after.tsv" && -f "$R/entrypoints.tsv" && -f "$R/entrypoints-before/CLAUDE.md" ]]; echo $?)
check so-sdd-migra "cabecalho do manifesto" $([[ "$(head -1 "$R/manifest-before.tsv")" == "$(printf 'sha256\tsize\torigin\trel_path\tdest_rel_path')" ]]; echo $?)
check so-sdd-migra "manifesto sem CR e ordenado por dest (C)" $([[ "$(crcount "$R/manifest-before.tsv")" == 0 && "$(crcount "$R/manifest-after.tsv")" == 0 ]] && tail -n +2 "$R/manifest-before.tsv" | cut -f5 | LC_ALL=C sort -c; echo $?)
check so-sdd-migra "CLAUDE.md: token trocado, nomes e prosa preservados" $(grep -q 'Leia `memory/README.md` e (memory/human-requests/CURRENT.md); use start-sdd-slice e /continue-sdd-batch' "$D/CLAUDE.md" && grep -q './memory/decisions/ e "memory/x"' "$D/CLAUDE.md" && grep -q 'project/sdd/keep' "$D/CLAUDE.md" && grep -q 'SDD em prosa' "$D/CLAUDE.md"; echo $?)
check so-sdd-migra "CLAUDE.md manteve CRLF" $([[ "$(crcount "$D/CLAUDE.md")" == "3" && "$(crcount "$R/entrypoints-before/CLAUDE.md")" == "3" ]]; echo $?)
check so-sdd-migra "README.md CRLF e binario intactos" $(cmp -s "$D/memory/README.md" "$R/sdd/README.md" && cmp -s "$D/memory/raw/dados.bin" "$R/sdd/raw/dados.bin"; echo $?)
check so-sdd-migra "oculto, espaco, acento e pasta vazia migrados" $([[ -f "$D/memory/.oculto" && -f "$D/memory/raw/nome com espaço.md" && -f "$D/memory/raw/decisão-ação.md" && -d "$D/memory/archive vazio" ]]; echo $?)
check so-sdd-migra "hooks do kit instalados nao dependem de sdd/" $(! grep -rEq '(^|[[:space:]"(`])(\./|/)?sdd/' "$D/.claude/settings.json"; echo $?)
h1="$(memhash "$D")"; e1="$(sha256sum < "$D/CLAUDE.md")"
run so-sdd-repeticao "$D" --migrate-sdd
check so-sdd-repeticao "exit 0, memory/ e CLAUDE.md inalterados, sem sdd/" $([[ $RC -eq 0 && "$(memhash "$D")" == "$h1" && "$(sha256sum < "$D/CLAUDE.md")" == "$e1" && ! -e "$D/sdd" ]]; echo $?)
check so-sdd-repeticao "sem nova recuperacao" $([[ "$(ls "$D/.mdd-migration" | wc -l)" -eq 1 ]]; echo $?)

# ---------------------------------------------------------------- 4. both: conflicts
for kind in conteudo current caixa id id-crlf; do
    D="$BASE/ambas-conflito-$kind"
    seed_sdd "$D"
    mkdir -p "$D/memory/human-requests" "$D/memory/raw"
    printf 'SENTINELA-MDD README\n' > "$D/memory/README.md"
    cp "$D/sdd/human-requests/CURRENT.md" "$D/memory/human-requests/CURRENT.md"
    case "$kind" in
        conteudo) printf 'outro conteudo\n' > "$D/memory/raw/dados.bin" ;;
        current) printf '# CURRENT outro\n' > "$D/memory/human-requests/CURRENT.md" ;;
        caixa) printf 'x\n' > "$D/memory/raw/Nome com espaço.md" ;;
        id) printf -- '---\nid: "REQ-001"\n---\n# outra\n' > "$D/memory/human-requests/req-001-outra.md" ;;
        id-crlf) printf -- '---\r\nid: REQ-001  \r\n---\r\n# outra\r\n' > "$D/memory/human-requests/req-001-outra.md" ;;
    esac
    [[ "$kind" == conteudo ]] || cp "$D/sdd/README.md" "$D/memory/README.md"
    h0="$(treehash "$D")"
    run "ambas-$kind-dry" "$D" --dry-run
    check "ambas-$kind-dry" "exit 4 e arvore identica" $([[ $RC -eq 4 && "$(treehash "$D")" == "$h0" ]]; echo $?)
    run "ambas-$kind" "$D" --migrate-sdd
    check "ambas-$kind" "exit 4 e arvore identica" $([[ $RC -eq 4 && "$(treehash "$D")" == "$h0" ]]; echo $?)
    case "$kind" in
        conteudo) pat='Conflict (content): raw/dados.bin' ;;
        current) pat='Conflict (CURRENT)' ;;
        caixa) pat='Conflict (case)' ;;
        id|id-crlf) pat='Conflict (id): id "REQ-001"' ;;
    esac
    check "ambas-$kind" "mensagem: $pat" $(grep -qF "$pat" "$BASE/logs/ambas-$kind.log"; echo $?)
done

# ---------------------------------------------------------------- 5. both without conflict
D="$BASE/ambas-ok"
seed_sdd "$D"; seed_entry "$D"
mkdir -p "$D/memory/human-requests" "$D/memory/learnings"
cp "$D/sdd/README.md" "$D/memory/README.md"
cp "$D/sdd/human-requests/CURRENT.md" "$D/memory/human-requests/CURRENT.md"
printf 'SENTINELA-MDD exclusivo\n' > "$D/memory/learnings/LRN-001.md"
h0="$(treehash "$D")"
run ambas-ok-recusa "$D"
check ambas-ok-recusa "exit 3 e arvore identica" $([[ $RC -eq 3 && "$(treehash "$D")" == "$h0" ]]; echo $?)
run ambas-ok "$D" --migrate-sdd
R="$(ls -d "$D"/.mdd-migration/*/ | head -1)"; R="${R%/}"
check ambas-ok "exit 0, sdd/ ausente, exclusivo de memory preservado" $([[ $RC -eq 0 && ! -e "$D/sdd" && -f "$D/memory/learnings/LRN-001.md" ]]; echo $?)
check ambas-ok "duplicata registrada como sdd+memory" $(grep -qF "$(printf '\tsdd+memory\tREADME.md\tmemory/README.md')" "$R/manifest-before.tsv"; echo $?)
check ambas-ok "memory-before preservado na recuperacao" $([[ -f "$R/memory-before/learnings/LRN-001.md" ]]; echo $?)

# ---------------------------------------------------------------- 6. induced failure + recovery
for st in planned backed-up merged verified retired; do
    D="$BASE/falha-$st"
    seed_sdd "$D"; seed_entry "$D"
    mkdir -p "$D/memory/learnings"
    printf 'SENTINELA-MDD exclusivo\n' > "$D/memory/learnings/LRN-001.md"
    h0="$(treehash "$D")"
    MDD_MIGRATION_FAIL_AT="$st" run "falha-$st" "$D" --migrate-sdd
    rc1=$RC
    R="$(ls -d "$D"/.mdd-migration/*/ | head -1)"; R="${R%/}"
    check "falha-$st" "exit 5 e state $st gravado" $([[ $rc1 -eq 5 && "$(cat "$R/state")" == "$st" ]]; echo $?)
    run "falha-$st-recupera" "$D"
    check "falha-$st-recupera" "restaura e cai na recusa (exit 3): arvore igual a antes (sem .mdd-migration)" $([[ $RC -eq 3 && "$(treehash "$D" x)" == "$h0" ]]; echo $?)
    check "falha-$st-recupera" "state restored e mensagem" $([[ "$(cat "$R/state")" == "restored" ]] && grep -q 'Interrupted MDD migration found' "$BASE/logs/falha-$st-recupera.log"; echo $?)
    run "falha-$st-retoma" "$D" --migrate-sdd
    check "falha-$st-retoma" "nova migracao conclui (exit 0, sdd/ ausente)" $([[ $RC -eq 0 && ! -e "$D/sdd" && -f "$D/memory/learnings/LRN-001.md" && -f "$D/memory/.oculto" ]]; echo $?)
done
# Induced failure, then recovery in the same --migrate-sdd run.
D="$BASE/falha-merged-direto"
seed_sdd "$D"; seed_entry "$D"
MDD_MIGRATION_FAIL_AT=merged run falha-merged-direto "$D" --migrate-sdd
run falha-merged-direto-retoma "$D" --migrate-sdd
check falha-merged-direto "recupera e conclui na mesma execucao (exit 0)" $([[ $RC -eq 0 && ! -e "$D/sdd" ]] && grep -q 'Restored the destination' "$BASE/logs/falha-merged-direto-retoma.log"; echo $?)

# ---------------------------------------------------------------- 6b. contract section 8: P2 entry points, skills, P4 token
D="$BASE/pontos-p2-p4"
seed_sdd "$D"
mkdir -p "$D/.codex/skills/local" "$D/.gemini" "$D/.github/hooks" "$D/.claude/skills/minha"
printf 'Leia sdd/README.md\r\nMEMORIA=sdd/x e /sdd/abs e project/sdd/k\r\n' > "$D/CODEX.md"
printf 'Use ./sdd/process/\n' > "$D/.cursorrules"
printf '{"cmd":"echo leia ./sdd/README.md"}\n' > "$D/.codex/hooks.json"
printf '{"cmd":"x sdd/y"}\n' > "$D/.gemini/hooks.json"
printf '{"windows":"powershell -File ./sdd/scripts/hooks/sdd-session-start.ps1"}\n' > "$D/.github/hooks/legado.json"
printf 'Skill local: leia sdd/README.md\n' > "$D/.claude/skills/minha/SKILL.md"
printf 'Skill codex: sdd/x\n' > "$D/.codex/skills/local/SKILL.md"
sk1="$(sha256sum < "$D/.claude/skills/minha/SKILL.md")"; sk2="$(sha256sum < "$D/.codex/skills/local/SKILL.md")"
run pontos-p2-p4 "$D" --migrate-sdd
check pontos-p2-p4 "exit 0 e sdd/ ausente" $([[ $RC -eq 0 && ! -e "$D/sdd" ]]; echo $?)
check pontos-p2-p4 "CODEX.md: sdd/ e =sdd/ trocados; /sdd/ e project/sdd/ mantidos; CRLF mantido" $(grep -q 'Leia memory/README.md' "$D/CODEX.md" && grep -q 'MEMORIA=memory/x e /sdd/abs e project/sdd/k' "$D/CODEX.md" && [[ "$(crcount "$D/CODEX.md")" == 2 ]]; echo $?)
check pontos-p2-p4 ".cursorrules, .codex/hooks.json e .gemini/hooks.json reescritos" $(grep -q 'Use ./memory/process/' "$D/.cursorrules" && grep -q 'echo leia ./memory/README.md' "$D/.codex/hooks.json" && grep -q 'x memory/y' "$D/.gemini/hooks.json"; echo $?)
check pontos-p2-p4 ".github/hooks/*.json realocado para .github/hooks/scripts/" $(grep -q -- '-File ./.github/hooks/scripts/sdd-session-start.ps1' "$D/.github/hooks/legado.json"; echo $?)
check pontos-p2-p4 "skills intactas e avisadas em stdout" $([[ "$(sha256sum < "$D/.claude/skills/minha/SKILL.md")" == "$sk1" && "$(sha256sum < "$D/.codex/skills/local/SKILL.md")" == "$sk2" ]] && grep -q 'Warning: skill keeps the sdd/ path token (skills are not rewritten): .claude/skills/minha/SKILL.md' "$BASE/logs/pontos-p2-p4.log" && grep -q 'skills are not rewritten): .codex/skills/local/SKILL.md' "$BASE/logs/pontos-p2-p4.log"; echo $?)
R="$(ls -d "$D"/.mdd-migration/*/ | head -1)"; R="${R%/}"
check pontos-p2-p4 "entrypoints.tsv lista os 5 arquivos" $([[ "$(tail -n +2 "$R/entrypoints.tsv" | cut -f1 | LC_ALL=C sort | tr '\n' ' ')" == ".codex/hooks.json .cursorrules .gemini/hooks.json .github/hooks/legado.json CODEX.md " ]]; echo $?)

# ---------------------------------------------------------------- 7. unsafe destinations
D="$BASE/inseguro-arquivo"; mkdir -p "$D"; printf 'x' > "$D/memory"
h0="$(treehash "$D")"; run inseguro-arquivo "$D" --migrate-sdd
check inseguro-arquivo "memory como arquivo: exit 2 e arvore identica" $([[ $RC -eq 2 && "$(treehash "$D")" == "$h0" ]]; echo $?)
D="$BASE/inseguro-juncao"; seed_sdd "$D"; mkdir -p "$BASE/fora"
MSYS_NO_PATHCONV=1 cmd /c mklink /J "$(cygpath -w "$D/sdd/link-fora")" "$(cygpath -w "$BASE/fora")" > /dev/null 2>&1
check inseguro-juncao "juncao criada (pre-condicao)" $([[ -L "$D/sdd/link-fora" ]]; echo $?)
h0="$(treehash "$D")"; run inseguro-juncao "$D" --migrate-sdd
check inseguro-juncao "juncao dentro de sdd/: exit 2 e arvore identica" $([[ $RC -eq 2 && "$(treehash "$D")" == "$h0" ]]; echo $?)
run inseguro-juncao-dry "$D" --dry-run
check inseguro-juncao-dry "dry-run tambem exit 2" $([[ $RC -eq 2 ]]; echo $?)
D="$BASE/inseguro-mig"; seed_sdd "$D"; printf 'x' > "$D/.mdd-migration"
h0="$(treehash "$D")"; run inseguro-mig "$D" --migrate-sdd
check inseguro-mig ".mdd-migration como arquivo: exit 2" $([[ $RC -eq 2 && "$(treehash "$D")" == "$h0" ]]; echo $?)

# ---------------------------------------------------------------- 9. contract section 9 (round 4)
seed_both() { # dir: sdd/ plus memory/ with an exclusive file
    seed_sdd "$1"
    mkdir -p "$1/memory/learnings"
    printf 'SENTINELA-MDD exclusivo\n' > "$1/memory/learnings/LRN-001.md"
}
mkjunction() { # link target
    MSYS_NO_PATHCONV=1 cmd /c mklink /J "$(cygpath -w "$1")" "$(cygpath -w "$2")" > /dev/null 2>&1
}
stamp() { # dir name state had-memory|"" -> creates a recovery folder by hand
    mkdir -p "$1/.mdd-migration/$2"
    [[ "$3" == "-" ]] || printf '%s' "$3" > "$1/.mdd-migration/$2/state"
    [[ -z "$4" ]] || printf '%s\n' "$4" > "$1/.mdd-migration/$2/had-memory"
}

# I1 · D reproduction: cp fails only for manifest-before.tsv (state both).
D="$BASE/r4-i1-manifesto"
seed_both "$D"; m0="$(memhash "$D")"
cp() { case "$*" in *manifest-before.tsv*) return 1 ;; esac; command cp "$@"; }
export -f cp
run r4-i1-manifesto "$D" --migrate-sdd
unset -f cp
R="$(ls -d "$D"/.mdd-migration/*/ 2>/dev/null | head -1)"; R="${R%/}"
check r4-i1-manifesto "exit 5, memory/ do usuario intacta na raiz, nada em memory-failed" $([[ $RC -eq 5 && -d "$D/memory" && "$(memhash "$D")" == "$m0" && -d "$D/sdd" && ! -e "$R/memory-failed" ]]; echo $?)
check r4-i1-manifesto "carimbo com had-memory=yes e state restored" $([[ "$(cat "$R/had-memory" 2>/dev/null)" == "yes" && "$(cat "$R/state")" == "restored" ]]; echo $?)
# I1 · stamp without state, and with an empty state: nothing is moved, stamp marked restored.
for v in sem-state state-vazio; do
    D="$BASE/r4-i1-$v"
    seed_both "$D"; m0="$(memhash "$D")"
    if [[ "$v" == sem-state ]]; then stamp "$D" 20200101T000000Z - ""; else stamp "$D" 20200101T000000Z "" ""; fi
    run "r4-i1-$v" "$D"
    check "r4-i1-$v" "exit 3, memory/ intacta, state restored" $([[ $RC -eq 3 && "$(memhash "$D")" == "$m0" && "$(cat "$D/.mdd-migration/20200101T000000Z/state" 2>/dev/null)" == "restored" ]]; echo $?)
    check "r4-i1-$v" "fecho do exit 3: restored pending migration; nothing else was written" $(grep -q 'restored pending migration; nothing else was written' "$BASE/logs/r4-i1-$v.log"; echo $?)
done
# I1 · had-memory=yes without memory-before: memory/ stays in place.
D="$BASE/r4-i1-had-memory"
seed_both "$D"; m0="$(memhash "$D")"
stamp "$D" 20200101T000000Z backed-up yes
run r4-i1-had-memory "$D"
check r4-i1-had-memory "exit 3, memory/ mantida e mensagem Kept memory/ in place" $([[ $RC -eq 3 && "$(memhash "$D")" == "$m0" ]] && grep -q 'Kept memory/ in place' "$BASE/logs/r4-i1-had-memory.log"; echo $?)

# I2 · step 5 list widened: .github/prompts, .claude/agents etc. are rewritten by the migration.
D="$BASE/r4-i2-lista"
seed_sdd "$D"
mkdir -p "$D/.github/prompts" "$D/.claude/agents" "$D/.gemini/agents" "$D/.cursor/agents" "$D/.github/agents"
printf 'Leia sdd/README.md\n' > "$D/.github/prompts/p.prompt.md"
printf 'Leia sdd/README.md\n' > "$D/.claude/agents/revisor-local.md"
printf 'Leia sdd/README.md\n' > "$D/.gemini/styleguide.md"
printf '{"x":"sdd/y"}\n' > "$D/.gemini/agents/a.json"
printf 'Leia sdd/README.md\n' > "$D/.cursor/agents/a.md"
printf 'Leia sdd/README.md\n' > "$D/.github/agents/a.md"
run r4-i2-lista "$D" --migrate-sdd
check r4-i2-lista "exit 0 e os 6 caminhos novos sem o token" $([[ $RC -eq 0 ]] && ! grep -lE '(^|[[:space:]"(`=])(\./)?sdd/' "$D/.github/prompts/p.prompt.md" "$D/.claude/agents/revisor-local.md" "$D/.gemini/styleguide.md" "$D/.gemini/agents/a.json" "$D/.cursor/agents/a.md" "$D/.github/agents/a.md" >/dev/null; echo $?)
check r4-i2-lista "prova nao afirma o estado final e a verificacao final roda" $(grep -q 'no existing entry point references sdd/ (installed kit files are checked after the copy)' "$BASE/logs/r4-i2-lista.log" && grep -qE 'Final check: no entry point references sdd/|Warning: entry point still references the sdd/ path after the kit copy' "$BASE/logs/r4-i2-lista.log"; echo $?)
# I2 · final check after the kit copy: a file left with the token is a warning, exit unchanged.
D="$BASE/r4-i2-final"
mkdir -p "$D/memory/human-requests" "$D/.claude/agents"
printf 'x\n' > "$D/memory/README.md"; printf 'x\n' > "$D/memory/human-requests/CURRENT.md"
printf 'Leia sdd/README.md\n' > "$D/.claude/agents/local-sdd.md"
run r4-i2-final "$D"
check r4-i2-final "exit 0 e aviso com o caminho" $([[ $RC -eq 0 ]] && grep -q 'Warning: entry point still references the sdd/ path after the kit copy: .claude/agents/local-sdd.md' "$BASE/logs/r4-i2-final.log"; echo $?)

# I3 · kit folder as a junction to an outside folder: exit 2 before any write.
D="$BASE/r4-i3-kit"; F="$BASE/r4-fora-kit"
mkdir -p "$D" "$F"; printf 'SENTINELA-FORA\n' > "$F/sentinela.txt"
case "$KIT" in *copilot*) kd=.github ;; *codex*) kd=.codex ;; *cursor*) kd=.cursor ;; *gemini*) kd=.gemini ;; *) kd=.claude ;; esac
mkjunction "$D/$kd" "$F"
check r4-i3-kit "juncao $kd criada (pre-condicao)" $([[ -L "$D/$kd" ]]; echo $?)
hf="$(treehash "$F")"
run r4-i3-kit "$D"
check r4-i3-kit "exit 2, pasta externa intacta, memory/ nao criada" $([[ $RC -eq 2 && "$(treehash "$F")" == "$hf" && ! -e "$D/memory" ]] && grep -q 'Unsafe destination: symbolic link or junction on paths the installer writes:' "$BASE/logs/r4-i3-kit.log"; echo $?)
# I3 / N6 · recovery folder as a junction: exit 2 and the outside folder is untouched.
D="$BASE/r4-i3-carimbo"; F="$BASE/r4-fora-carimbo"
seed_both "$D"; mkdir -p "$F" "$D/.mdd-migration"; printf 'merged\n' > "$F/state"
mkjunction "$D/.mdd-migration/20200101T000000Z" "$F"
check r4-i3-carimbo "juncao do carimbo criada (pre-condicao)" $([[ -L "$D/.mdd-migration/20200101T000000Z" ]]; echo $?)
hf="$(treehash "$F")"; m0="$(memhash "$D")"
run r4-i3-carimbo "$D" --migrate-sdd
check r4-i3-carimbo "exit 2, carimbo externo intacto, memory/ intacta" $([[ $RC -eq 2 && "$(treehash "$F")" == "$hf" && "$(memhash "$D")" == "$m0" ]] && grep -q '20200101T000000Z (recovery folder)' "$BASE/logs/r4-i3-carimbo.log"; echo $?)

# M1 · case conflict outside ASCII, and a folder that differs only by case: exit 4, nothing written.
for v in acento pasta; do
    D="$BASE/r4-m1-$v"
    seed_sdd "$D"; mkdir -p "$D/memory/raw"
    if [[ "$v" == acento ]]; then
        printf 'sdd\n' > "$D/sdd/raw/Ação.md"; printf 'memory\n' > "$D/memory/raw/AÇÃO.md"
    else
        mkdir -p "$D/sdd/Pasta" "$D/memory/pasta"; printf 'a\n' > "$D/sdd/Pasta/a.md"; printf 'b\n' > "$D/memory/pasta/b.md"
    fi
    h0="$(treehash "$D")"
    run "r4-m1-$v" "$D" --migrate-sdd
    check "r4-m1-$v" "exit 4, arvore identica e Conflict (case)" $([[ $RC -eq 4 && "$(treehash "$D")" == "$h0" ]] && grep -q 'Conflict (case)' "$BASE/logs/r4-m1-$v.log"; echo $?)
done

# M2 · single frontmatter rule.
D="$BASE/r4-m2-archive"
seed_sdd "$D"; mkdir -p "$D/sdd/Archive" "$D/memory/decisions"
printf -- '---\nid: DEC-9\n---\nsdd antigo\n' > "$D/sdd/Archive/dec-9.md"
printf -- '---\nid: DEC-9\n---\nmemory\n' > "$D/memory/decisions/dec-9-outra.md"
run r4-m2-archive "$D" --dry-run
check r4-m2-archive "segmento Archive/ excluido sem diferenciar caixa: exit 0" $([[ $RC -eq 0 ]]; echo $?)
D="$BASE/r4-m2-chave"
seed_sdd "$D"; mkdir -p "$D/memory/decisions"
printf -- '---\nID: DEC-9\n---\nsdd\n' > "$D/sdd/decisions/dec-9.md"
printf -- '---\nID: DEC-9\n---\nmemory\n' > "$D/memory/decisions/dec-9-outra.md"
run r4-m2-chave "$D" --dry-run
check r4-m2-chave "chave ID: maiuscula nao conta: exit 0" $([[ $RC -eq 0 ]]; echo $?)
D="$BASE/r4-m2-bom-pontos-ext"
seed_sdd "$D"; mkdir -p "$D/memory/decisions"
printf '\xEF\xBB\xBF---\r\ntitle: x\r\n...\r\nid:  "DEC-8\x27  \r\n---\r\nsdd\r\n' > "$D/sdd/decisions/dec-8.mD"
printf -- '---\nid: DEC-8\n---\nmemory\n' > "$D/memory/decisions/dec-8-outra.md"
run r4-m2-bom-pontos-ext "$D" --dry-run
check r4-m2-bom-pontos-ext "BOM+CRLF, ... nao fecha, .mD e aspas nas pontas: Conflict (id), exit 4" $([[ $RC -eq 4 ]] && grep -q 'Conflict (id): id "DEC-8"' "$BASE/logs/r4-m2-bom-pontos-ext.log"; echo $?)

# M3 · lock.
D="$BASE/r4-m3-trava"
seed_sdd "$D"; mkdir -p "$D/.mdd-migration/.lock"
h0="$(treehash "$D")"
run r4-m3-trava "$D" --migrate-sdd
check r4-m3-trava "trava existente: exit 2, arvore identica, mensagem" $([[ $RC -eq 2 && "$(treehash "$D")" == "$h0" ]] && grep -q 'Migration lock present (pid=unknown, time=unknown): another migration is running or the lock is orphaned. If no installer is running, remove .mdd-migration/.lock and run again. Nothing was written.' "$BASE/logs/r4-m3-trava.log"; echo $?)
run r4-m3-trava-dry "$D" --dry-run
check r4-m3-trava-dry "dry-run com trava: exit 2" $([[ $RC -eq 2 ]]; echo $?)
check r4-m3-trava "migracao normal libera a trava (ambas-ok e so-sdd sem .lock)" $([[ ! -e "$BASE/ambas-ok/.mdd-migration/.lock" && ! -e "$BASE/so-sdd/.mdd-migration/.lock" && ! -e "$BASE/r4-i1-manifesto/.mdd-migration/.lock" ]]; echo $?)
# M3 · two pending stamps restored from the newest to the oldest.
D="$BASE/r4-m3-ordem"
mkdir -p "$D/memory"; printf 'ATUAL\n' > "$D/memory/v.txt"
stamp "$D" 20200101T000000Z backed-up yes; mkdir -p "$D/.mdd-migration/20200101T000000Z/memory-before"; printf 'ANTIGO\n' > "$D/.mdd-migration/20200101T000000Z/memory-before/v.txt"
stamp "$D" 20200102T000000Z backed-up yes; mkdir -p "$D/.mdd-migration/20200102T000000Z/memory-before"; printf 'NOVO\n' > "$D/.mdd-migration/20200102T000000Z/memory-before/v.txt"
run r4-m3-ordem "$D"
check r4-m3-ordem "exit 0; o mais antigo restaurado por ultimo (memory/v.txt = ANTIGO); sem trava" $([[ $RC -eq 0 && "$(cat "$D/memory/v.txt")" == "ANTIGO" && ! -e "$D/.mdd-migration/.lock" ]]; echo $?)
# M3 · stop at the first failed restore: the older stamp is not touched.
D="$BASE/r4-m3-para"
mkdir -p "$D/memory"; printf 'ATUAL\n' > "$D/memory/v.txt"
stamp "$D" 20200101T000000Z backed-up yes; mkdir -p "$D/.mdd-migration/20200101T000000Z/memory-before"; printf 'ANTIGO\n' > "$D/.mdd-migration/20200101T000000Z/memory-before/v.txt"
stamp "$D" 20200102T000000Z backed-up yes; mkdir -p "$D/.mdd-migration/20200102T000000Z/memory-before"; printf 'NOVO\n' > "$D/.mdd-migration/20200102T000000Z/memory-before/v.txt"
cp() { case "$*" in *20200102T000000Z/memory-before*) return 1 ;; esac; command cp "$@"; }
export -f cp
run r4-m3-para "$D"
unset -f cp
check r4-m3-para "exit 5, carimbo antigo intocado (backed-up), mensagem, sem trava" $([[ $RC -eq 5 && "$(cat "$D/.mdd-migration/20200101T000000Z/state")" == "backed-up" && ! -e "$D/.mdd-migration/.lock" ]] && grep -q 'older pending migrations were not touched' "$BASE/logs/r4-m3-para.log"; echo $?)

# ---------------------------------------------------------------- 10. round 5 (d/parecer-rodada2.md)
# M-R1 · a junction on a folder the kit does not write is not an obstacle without sdd/.
case "$KIT" in *claude*) od=.github ;; *) od=.claude ;; esac
D="$BASE/r5-mr1-fora-do-kit"; F="$BASE/r5-fora-mr1"
mkdir -p "$D/memory/human-requests" "$F/instructions"
printf 'x\n' > "$D/memory/README.md"; printf 'x\n' > "$D/memory/human-requests/CURRENT.md"
printf 'Leia sdd/README.md\n' > "$F/instructions/x.instructions.md"; cp "$F/instructions/x.instructions.md" "$F/instructions/rules.md"
mkdir -p "$F/rules"; cp "$F/instructions/x.instructions.md" "$F/rules/r.md"
mkjunction "$D/$od" "$F"
check r5-mr1-fora-do-kit "juncao $od criada (pre-condicao)" $([[ -L "$D/$od" ]]; echo $?)
hf="$(treehash "$F")"
run r5-mr1-fora-do-kit-dry "$D" --dry-run; rcd=$RC
run r5-mr1-fora-do-kit "$D"
check r5-mr1-fora-do-kit "so memory/ + juncao em $od fora do kit: exit 0 (dry-run $rcd, real $RC), pasta externa intacta" $([[ $rcd -eq 0 && $RC -eq 0 && "$(treehash "$F")" == "$hf" ]]; echo $?)
# M-R1 · with sdd/ to migrate and an existing entry point under the junction: exit 2.
D="$BASE/r5-mr1-com-sdd"; F="$BASE/r5-fora-mr1-sdd"
seed_sdd "$D"; mkdir -p "$F/instructions" "$F/rules"
printf 'Leia sdd/README.md\n' > "$F/instructions/x.instructions.md"; cp "$F/instructions/x.instructions.md" "$F/rules/r.md"
mkjunction "$D/$od" "$F"
hf="$(treehash "$F")"; h0="$(treehash "$D/sdd")"
run r5-mr1-com-sdd "$D" --migrate-sdd
check r5-mr1-com-sdd "sdd/ + ponto de entrada existente sob juncao: exit 2, pasta externa e sdd/ intactas" $([[ $RC -eq 2 && "$(treehash "$F")" == "$hf" && "$(treehash "$D/sdd")" == "$h0" && ! -e "$D/memory" ]]; echo $?)
# Nit · junction message once, with the list.
D="$BASE/r5-juncao-lista"; F1="$BASE/r5-fora-lista-1"; F2="$BASE/r5-fora-lista-2"
mkdir -p "$D" "$F1" "$F2"
mkjunction "$D/$kd" "$F1"; mkjunction "$D/memory" "$F2"
run r5-juncao-lista "$D"
check r5-juncao-lista "exit 2; cabecalho uma vez e uma linha por caminho ($kd e memory)" $([[ $RC -eq 2 && "$(grep -c 'Unsafe destination: symbolic link or junction on paths the installer writes:' "$BASE/logs/r5-juncao-lista.log")" == 1 ]] && grep -q "^  .*/$kd (for $kd)\$" "$BASE/logs/r5-juncao-lista.log" && grep -q '^  .*/memory (for memory)$' "$BASE/logs/r5-juncao-lista.log" && [[ "$(grep -c 'Nothing was written.' "$BASE/logs/r5-juncao-lista.log")" == 1 ]]; echo $?)
# M-R3 · lock with owner (Shell folder) and lock as a file (PowerShell): pid and time shown, lock kept.
D="$BASE/r5-mr3-trava-pasta"
seed_sdd "$D"; mkdir -p "$D/.mdd-migration/.lock"; printf 'pid=4242\ntime=2026-12-15T10:00:00Z\n' > "$D/.mdd-migration/.lock/owner"
h0="$(treehash "$D")"
run r5-mr3-trava-pasta "$D" --migrate-sdd
check r5-mr3-trava-pasta "exit 2, mensagem com pid e time, trava mantida, arvore identica" $([[ $RC -eq 2 && "$(treehash "$D")" == "$h0" && -f "$D/.mdd-migration/.lock/owner" ]] && grep -qF 'Migration lock present (pid=4242, time=2026-12-15T10:00:00Z): another migration is running or the lock is orphaned. If no installer is running, remove .mdd-migration/.lock and run again. Nothing was written.' "$BASE/logs/r5-mr3-trava-pasta.log"; echo $?)
D="$BASE/r5-mr3-trava-arquivo"
seed_sdd "$D"; mkdir -p "$D/.mdd-migration"; printf 'pid=777\r\ntime=2026-12-15T11:00:00Z\r\n' > "$D/.mdd-migration/.lock"
run r5-mr3-trava-arquivo "$D" --dry-run
check r5-mr3-trava-arquivo "trava em arquivo (PowerShell): exit 2 no dry-run, pid=777 lido, trava mantida" $([[ $RC -eq 2 && -f "$D/.mdd-migration/.lock" ]] && grep -qF '(pid=777, time=2026-12-15T11:00:00Z)' "$BASE/logs/r5-mr3-trava-arquivo.log"; echo $?)
# M-R3 · orphan lock after a real crash: refused until the operator removes it, then restored.
D="$BASE/r5-mr3-queda"
seed_both "$D"; m0="$(memhash "$D")"
stamp "$D" 20200101T000000Z planned yes
mkdir -p "$D/.mdd-migration/.lock"; printf 'pid=99999\ntime=2026-12-15T12:00:00Z\n' > "$D/.mdd-migration/.lock/owner"
run r5-mr3-queda "$D" --migrate-sdd; rc1=$RC
st1="$(cat "$D/.mdd-migration/20200101T000000Z/state")"
rm -rf "$D/.mdd-migration/.lock"   # the operator's action, as the message asks
run r5-mr3-queda-depois "$D"
check r5-mr3-queda "trava orfa: exit 2 e carimbo intocado; removida a trava, restaura (state restored) e cai na recusa (exit 3)" $([[ $rc1 -eq 2 && "$st1" == planned && $RC -eq 3 && "$(cat "$D/.mdd-migration/20200101T000000Z/state")" == restored && "$(memhash "$D")" == "$m0" && ! -e "$D/.mdd-migration/.lock" ]]; echo $?)
# M-R3 · the lock taken by a run records pid and time: a cp wrapper copies the owner file
# while the migration holds the lock; the run completes and releases the lock.
D="$BASE/r5-mr3-dono"
seed_sdd "$D"
export MDD_TEST_OWNER_COPY="$BASE/r5-mr3-dono.owner"
cp() { case "$*" in *manifest-before.tsv*) local dst="${*: -1}"; command cp "${dst%/*/*}/.lock/owner" "$MDD_TEST_OWNER_COPY" ;; esac; command cp "$@"; }
export -f cp
run r5-mr3-dono "$D" --migrate-sdd
unset -f cp
check r5-mr3-dono "trava propria com pid=<num> e time=<UTC ISO>; exit 0 e trava liberada" $([[ $RC -eq 0 && ! -e "$D/.mdd-migration/.lock" ]] && grep -qE '^pid=[0-9]+$' "$MDD_TEST_OWNER_COPY" && grep -qE '^time=[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$' "$MDD_TEST_OWNER_COPY"; echo $?)

# ---------------------------------------------------------------- 8. usage
run uso "$BASE/uso" --nao-existe
check uso "argumento desconhecido: exit 1 e nada criado" $([[ $RC -eq 1 && ! -e "$BASE/uso" ]]; echo $?)

echo "TOTAL_FAILS=$fails"
[[ $fails -eq 0 ]]
