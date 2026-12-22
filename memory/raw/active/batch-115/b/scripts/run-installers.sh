#!/usr/bin/env bash
# BATCH-115 frente B2: instala cada kit em diretórios descartáveis e mede o que foi criado/preservado.
# Uso: bash run-installers.sh <workspace-root> <scratch-root> [sh|ps1|all]
set -u
WS="$1"
SCR="$2"
MODE="${3:-all}"
LOG="$SCR/logs"
mkdir -p "$LOG"
RESULTS="$SCR/results.tsv"
[[ -f "$RESULTS" ]] || printf 'instalador\tshell\tcenario\texit\tsdd_criado\tmemory_criado\tdirs_raiz\tfm_md(memoria instalada)\tsentinelas\n' > "$RESULTS"

INSTALLERS="private-project-claude-kit private-project-copilot-kit spec-driven-claude-kit spec-driven-codex-kit spec-driven-copilot-kit spec-driven-cursor-kit spec-driven-gemini-kit"

seed() { # $1 dir, $2 cenario
  local d="$1"
  rm -rf "$d"; mkdir -p "$d"
  case "$2" in
    mdd)
      mkdir -p "$d/memory/human-requests"
      printf 'SENTINELA-MDD README\n' > "$d/memory/README.md"
      printf 'SENTINELA-MDD SPEC\n' > "$d/memory/SPEC.md"
      printf 'SENTINELA-MDD index\n' > "$d/memory/index.md"
      printf 'SENTINELA-MDD CURRENT\n' > "$d/memory/human-requests/CURRENT.md"
      printf 'SENTINELA-MDD 04\n' > "$d/memory/04-memory-engineering-execution.md" ;;
    sdd)
      mkdir -p "$d/sdd/human-requests"
      printf 'SENTINELA-SDD README\n' > "$d/sdd/README.md"
      printf 'SENTINELA-SDD CURRENT\n' > "$d/sdd/human-requests/CURRENT.md"
      printf 'SENTINELA-SDD 04\n' > "$d/sdd/04-memory-engineering-execution.md" ;;
  esac
  (cd "$d" && find . -type f -path './*' \( -path './memory/*' -o -path './sdd/*' \) -exec md5sum {} + 2>/dev/null | sort) > "$d.sentinelas.md5"
}

run_one() { # $1 installer, $2 shell, $3 dir
  local name="$1" sh="$2" d="$3" logf="$4"
  if [[ "$sh" == sh ]]; then
    bash "$WS/scripts/install-$name.sh" "$d" > "$logf" 2>&1
  else
    local wd; wd="$(cygpath -w "$d")"
    powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$(cygpath -w "$WS/scripts/install-$name.ps1")" -TargetRepoPath "$wd" > "$logf" 2>&1
  fi
}

measure() { # $1 installer $2 shell $3 cenario $4 exit $5 dir
  local d="$5" sddc="nao" memc="nao" fm="-" sent="-"
  [[ -d "$d/sdd" ]] && sddc="sim"
  [[ -d "$d/memory" ]] && memc="sim"
  # o cenário prévio já tinha a pasta: marca "preexistente"
  [[ "$3" == sdd* && -d "$d/sdd" ]] && sddc="preexistente"
  [[ "$3" == mdd* && -d "$d/memory" ]] && memc="preexistente"
  local dirs; dirs="$(cd "$d" && ls -A | tr '\n' ' ')"
  local mem=""
  [[ "$sddc" == sim ]] && mem="$d/sdd"
  if [[ -n "$mem" ]]; then
    local t n; t=$(find "$mem" -name '*.md' | wc -l); n=0
    while IFS= read -r f; do head -1 "$f" | grep -q '^---' && n=$((n+1)); done < <(find "$mem" -name '*.md')
    fm="$n/$t"
  fi
  if [[ -s "$d.sentinelas.md5" ]]; then
    if (cd "$d" && md5sum -c --quiet "$d.sentinelas.md5" >/dev/null 2>&1); then sent="intactas"; else sent="ALTERADAS"; fi
  fi
  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$1" "$2" "$3" "$4" "$sddc" "$memc" "$dirs" "$fm" "$sent" >> "$RESULTS"
}

for name in $INSTALLERS; do
  for sh in sh ps1; do
    [[ "$MODE" != all && "$MODE" != "$sh" ]] && continue
    for cen in nova mdd sdd; do
      d="$SCR/alvos/$name-$sh-$cen"
      seed "$d" "$cen"
      run_one "$name" "$sh" "$d" "$LOG/$name-$sh-$cen.log"; rc=$?
      measure "$name" "$sh" "$cen" "$rc" "$d"
    done
    # atualização: reexecutar sobre a instalação nova com memória e regra local alteradas (sem --force)
    d="$SCR/alvos/$name-$sh-nova"
    mem="$d/sdd"; [[ -d "$mem" ]] || mem="$d/memory"
    if [[ -d "$mem" ]]; then
      printf 'SENTINELA-UPDATE 04\n' >> "$mem/04-memory-engineering-execution.md" 2>/dev/null || true
      printf 'SENTINELA-UPDATE CURRENT\n' >> "$mem/human-requests/CURRENT.md" 2>/dev/null || true
    fi
    (cd "$d" && find . -type f \( -path './memory/*' -o -path './sdd/*' \) -exec md5sum {} + | sort) > "$d.sentinelas.md5"
    run_one "$name" "$sh" "$d" "$LOG/$name-$sh-atualizacao.log"; rc=$?
    measure "$name" "$sh" "atualizacao" "$rc" "$d"
  done
done
echo "ok: $RESULTS"
