#!/usr/bin/env bash
# Reinstalação com --force sobre as instalações "nova" (memória já alterada com sentinelas) e instalação EN dos kits privados.
set -u
WS="$1"; SCR="$2"
OUT="$SCR/force.tsv"
printf 'instalador\tshell\tcenario\texit\tmemoria\tsentinelas\tregra_local_sobrescrita\n' > "$OUT"
for name in private-project-claude-kit private-project-copilot-kit spec-driven-claude-kit spec-driven-codex-kit spec-driven-copilot-kit spec-driven-cursor-kit spec-driven-gemini-kit; do
  for sh in sh ps1; do
    d="$SCR/alvos/$name-$sh-nova"
    mem="$d/sdd"
    (cd "$d" && find . -type f -path './sdd/*' -exec md5sum {} + | sort) > "$d.force.md5"
    rule=""
    for r in CLAUDE.md .github/copilot-instructions.md AGENTS.md GEMINI.md .cursorrules; do [[ -f "$d/$r" ]] && { rule="$d/$r"; break; }; done
    [[ -n "$rule" ]] && printf '\nCUSTOMIZACAO-LOCAL\n' >> "$rule"
    if [[ "$sh" == sh ]]; then
      bash "$WS/scripts/install-$name.sh" "$d" --force > "$SCR/logs/$name-$sh-force.log" 2>&1; rc=$?
    else
      powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$(cygpath -w "$WS/scripts/install-$name.ps1")" -TargetRepoPath "$(cygpath -w "$d")" -Force > "$SCR/logs/$name-$sh-force.log" 2>&1; rc=$?
    fi
    if (cd "$d" && md5sum -c --quiet "$d.force.md5" >/dev/null 2>&1); then s=intactas; else s=ALTERADAS; fi
    if [[ -n "$rule" ]] && grep -q CUSTOMIZACAO-LOCAL "$rule"; then o="nao (customizacao mantida)"; else o="sim"; fi
    printf '%s\t%s\tforce\t%s\tsdd\t%s\t%s\n' "$name" "$sh" "$rc" "$s" "$o" >> "$OUT"
  done
done
for name in private-project-claude-kit private-project-copilot-kit; do
  d="$SCR/alvos/$name-sh-en"; rm -rf "$d"; mkdir -p "$d"
  bash "$WS/scripts/install-$name.sh" "$d" --language en > "$SCR/logs/$name-sh-en.log" 2>&1; rc=$?
  printf '%s\tsh\tnova-en\t%s\t%s\t-\t-\n' "$name" "$rc" "$(cd "$d" && ls -A | tr '\n' ' ')" >> "$OUT"
done
echo "ok: $OUT"
