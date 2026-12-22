#!/usr/bin/env bash
H="$(cd "$(dirname "$0")" && pwd)"
bash "$H/equiv.sh" spec-driven-codex-kit pt-br > /dev/null 2>&1
cp "$H/equiv-spec-driven-codex-kit-pt-br.tsv" "$H/equiv-full-codex-pt-br.tsv"
for k in private-project-claude-kit private-project-copilot-kit spec-driven-claude-kit spec-driven-copilot-kit spec-driven-codex-kit spec-driven-cursor-kit spec-driven-gemini-kit; do
  for l in pt-br en; do QUICK=1 bash "$H/equiv.sh" "$k" "$l" > /dev/null 2>&1; done
done
cd /c/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace
rm -rf "$H/c-harness ps1"
node scripts/tests/check-installers-memory.cjs --shell ps1 --jobs 2 --work-dir "$(cygpath -w "$H/c-harness ps1")" --out "$(cygpath -w "$H/c-harness-ps1.txt")" > /dev/null 2>&1
echo "harness exit $?"
