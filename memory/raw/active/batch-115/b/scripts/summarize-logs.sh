#!/usr/bin/env bash
# Resume cada log de instalador: contagens e as linhas de preservação/erro (sem o caminho do scratchpad).
SCR="$1"
for f in "$SCR"/logs/*.log; do
  n="$(basename "$f" .log)"
  i=$(grep -c '^Installed' "$f"); s=$(grep -c '^Skipping' "$f"); p=$(grep -c 'Preserving' "$f")
  e=$(grep -ci 'error\|exception\|cannot\|denied' "$f")
  printf '%s\tinstalled=%s\tskipped=%s\tpreserving=%s\terros=%s\n' "$n" "$i" "$s" "$p" "$e"
  grep -i 'Preserving\|error\|exception\|finished' "$f" | sed -e "s#$SCR#<scratch>#g" -e 's#C:\\Users\\[^\\]*\\AppData\\Local\\Temp\\claude\\s\\[0-9]*\\scratchpad\\batch-115-b#<scratch>#g' | sed 's/^/    /' | head -5
done
