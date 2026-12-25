#!/usr/bin/env bash
# Trava PreToolUse: git add/commit indiscriminado e cópia manual para o espelho local.
# Par de pre-tool-guard.ps1: toda regra muda nos dois. Manter em LF e compatível com bash 3.2.
# Saída do bloqueio: Claude Code e Codex = exit 2 + stderr + JSON; Antigravity (toolCall) e
# Gemini CLI, os dois registrados com o argumento "antigravity" = exit 0 + {"decision":"deny"}.
# No Antigravity, qualquer código diferente de zero é falha de execução e libera o comando.
# Sintaxe: PowerShell na ferramenta PowerShell e no run_shell_command (Gemini CLI) do Windows.
# Erro interno, payload inválido ou falta de leitor JSON: exit 0, para não travar o agente.
# Checkout em CRLF: sem isto o erro de sintaxe do bash sairia com 2 e bloquearia tudo.
[ -n "${BASH_EXECUTION_STRING:-}" ] || ! grep -q $'\r' "$0" 2>/dev/null || exec bash -c "$(tr -d '\r' < "$0")" "$0" "$@" #
client="${1:-}"
# Sem bloqueio: silêncio, ou {} no Antigravity, que espera sempre um JSON.
allow() { [ "$client" != "antigravity" ] || echo '{}'; exit 0; }

payload="$(cat 2>/dev/null)"
[ -n "$payload" ] || allow

# Todo leitor imprime: linha 1 = std|ag, linha 2 = ferramenta, demais = comando.
read_payload() {
    local out reader found=""
    for reader in jq python3 php node; do
        command -v "$reader" >/dev/null 2>&1 || continue
        found=1
        case "$reader" in
        jq) out="$(printf '%s' "$payload" | jq -r '
            (.toolCall.args // {}) as $a | (.tool_input // {}) as $t
            | (if .toolCall then "ag" else "std" end),
              ((.tool_name // .toolCall.name // "") | tostring | gsub("\\s"; "")),
              ([$t.command?, $t.CommandLine?, $a.CommandLine?, $a.command?]
                | map(select(type == "string" and . != "")) | first // "")' 2>/dev/null)" ;;
        python3) out="$(printf '%s' "$payload" | python3 -c '
import sys, json
d = json.loads(sys.stdin.buffer.read().decode("utf-8-sig"))
c = d.get("toolCall") or {}
a = c.get("args") or {}
t = d.get("tool_input") or {}
v = [x for x in (t.get("command"), t.get("CommandLine"), a.get("CommandLine"), a.get("command")) if isinstance(x, str) and x]
n = "".join(str(d.get("tool_name") or c.get("name") or "").split())
sys.stdout.buffer.write("\n".join(["ag" if c else "std", n, v[0] if v else ""]).encode("utf-8", "replace"))' 2>/dev/null)" ;;
        php) out="$(printf '%s' "$payload" | php -r '
$d = json_decode(file_get_contents("php://stdin"), true);
if (!is_array($d)) exit(0);
$c = $d["toolCall"] ?? []; $a = $c["args"] ?? []; $t = $d["tool_input"] ?? []; $v = "";
foreach ([$t["command"] ?? "", $t["CommandLine"] ?? "", $a["CommandLine"] ?? "", $a["command"] ?? ""] as $x)
    if ($v === "" && is_string($x)) $v = $x;
echo $c ? "ag" : "std", "\n", preg_replace("/\\s+/", "", (string)($d["tool_name"] ?? $c["name"] ?? "")), "\n", $v;' 2>/dev/null)" ;;
        node) out="$(printf '%s' "$payload" | node -e '
const d = JSON.parse(require("fs").readFileSync(0, "utf8").replace(/^\uFEFF/, ""));
const c = d.toolCall || {}, a = c.args || {}, t = d.tool_input || {};
const v = [t.command, t.CommandLine, a.CommandLine, a.command].find(x => typeof x === "string" && x) || "";
process.stdout.write([d.toolCall ? "ag" : "std", String(d.tool_name || c.name || "").replace(/\s/g, ""), v].join("\n"));' 2>/dev/null)" ;;
        esac
        case "$out" in std*|ag*) printf '%s' "$out"; return 0 ;; esac
    done
    [ -n "$found" ] || echo "pre-tool-guard: sem jq, python3, php ou node; comando não verificado." >&2
    return 1
}

parsed="$(read_payload)" || allow
kind="${parsed%%$'\n'*}"
rest="${parsed#*$'\n'}"
tool="${rest%%$'\n'*}"
case "$kind" in ag*) client="antigravity" ;; esac
[ "$rest" != "$tool" ] || allow
command="${rest#*$'\n'}"
tool="${tool%$'\r'}"
[ -n "$command" ] || allow
case "$command" in *[gG][iI][tT]*|*[cC][pP]*|*[cC][oO][pP][yY]*) ;; *) allow ;; esac
if [ "${#command}" -gt 100000 ]; then
    echo "pre-tool-guard: comando grande demais; nao verificado." >&2
    allow
fi
command -v awk >/dev/null 2>&1 || { echo "pre-tool-guard: sem awk; comando não verificado." >&2; allow; }

mode="sh"
[ "$tool" != "PowerShell" ] || mode="ps"
# O Gemini CLI usa PowerShell no Windows (aqui, Git Bash ou Cygwin) e bash nos demais sistemas.
if [ "$tool" = "run_shell_command" ]; then
    case "${OS:-}:${OSTYPE:-}" in Windows_NT:*|*:msys*|*:cygwin*) mode="ps" ;; esac
fi

# Imprime add, commit, copy ou nada.
verdict="$(printf '%s' "$command" | LC_ALL=C awk -v mode="$mode" '
function set(name, list,   a, n, i) { n = split(list, a, " "); for (i = 1; i <= n; i++) T[name, a[i]] = 1 }
# Troca de caractere. O gsub do gawk do Git Bash leva segundos com milhares de trocas.
function swap(s, from, to,   a, n, i) { if (!index(s, from)) return s; n = split(s, a, from); s = a[1]; for (i = 2; i <= n; i++) s = s to a[i]; return s }
function put(d, s) { B[d] = B[d] s; H[d] = 1 }
function endw(d,   s) {
    if (!H[d]) return
    s = B[d]
    if (K[d] == 2) HD[++HN] = s
    else if (!K[d]) {
        if (M == "sh" && !Q[d] && (s == "{" || s == "}")) { B[d] = ""; H[d] = 0; flush(d); return }
        W[d, C[d]++] = s
    }
    K[d] = 0; B[d] = ""; H[d] = 0; Q[d] = 0
}
function flush(d) { endw(d); if (C[d] > 0 && R == "") check(d); C[d] = 0; K[d] = 0 }
# Posicao do caractere c a partir de i, ou N + 1. Nao usa index(substr()), que copia o resto do texto.
function seek(c, i) { while (i <= N && substr(S, i, 1) != c) i++; return i }
# Consome o corpo dos heredocs abertos na linha que acabou.
function heredocs(   i, e, t) {
    for (i = 1; i <= HN; i++)
        while (P <= N) {
            e = seek("\n", P); t = substr(S, P, e - P); P = e + 1
            sub(/\r$/, "", t); sub(/^\t+/, "", t)
            if (t == HD[i]) break
        }
    HN = 0
}
# Substituicao $(...), (...) ou crase: analisa por dentro e devolve o texto cru a palavra externa.
function nested(d, open, term,   st) { P += length(open); st = P; parse(term); put(d, open substr(S, st, P - st)) }
function quoted(d,   st, c, n, stop) {
    P++; H[d] = 1; Q[d] = 1; stop = "\"$`" (M == "sh" ? "\\" : "")
    while (P <= N) {
        st = P; while (P <= N && !index(stop, substr(S, P, 1))) P++
        put(d, substr(S, st, P - st))
        if (P > N) break
        c = substr(S, P, 1); n = substr(S, P + 1, 1)
        if (c == "\"") { P++; return }
        if (c == "$") { if (n == "(") nested(d, "$(", ")"); else { put(d, c); P++ } }
        else if (c == "`" && M == "sh") nested(d, "`", "`")
        else if (c == "`") { put(d, n); P += 2 }
        else if (n != "" && index("\"\\$`", n)) { put(d, n); P += 2 }
        else if (n == "\n") P += 2
        else { put(d, c); P++ }
    }
    UNT = 1
}
# Here-string do PowerShell; P esta na quebra de linha da abertura. @\047...\047@ e literal; em @"..."@
# o $(...) executa e a crase escapa. O corpo vira texto da palavra, para bash -c, iex e afins.
function herestring(d, quote,   st, c, two) {
    H[d] = 1; Q[d] = 1; st = P + 1; two = quote "@"
    while (P <= N) {
        c = substr(S, P, 1)
        if (c == "\n" && substr(S, P + 1, 2) == two) { put(d, substr(S, st, P - st)); P += 3; return }
        if (quote == "\"" && c == "$" && substr(S, P + 1, 1) == "(") { put(d, substr(S, st, P - st)); nested(d, "$(", ")"); st = P }
        else if (quote == "\"" && c == "`") { put(d, substr(S, st, P - st) substr(S, P + 1, 1)); P += 2; st = P }
        else P++
    }
    put(d, substr(S, st)); UNT = 1
}
function redirect(d) { if (B[d] ~ /^[0-9*]$/) { B[d] = ""; H[d] = 0 } else endw(d) }
function open_list(d,   w) { w = H[d] ? B[d] : C[d] ? W[d, C[d] - 1] : ""; return w != "" && substr(w, length(w)) == COMMA }
function parse(term,   d, c, n, e, st) {
    d = ++D; C[d] = 0; B[d] = ""; H[d] = 0; Q[d] = 0; K[d] = 0
    while (P <= N && R == "") {
        c = substr(S, P, 1); n = substr(S, P + 1, 1)
        if (c == term) { P++; break }
        if (c ~ PLAIN) {
            st = P; while (P <= N && substr(S, P, 1) ~ PLAIN) P++
            e = substr(S, st, P - st); if (M == "ps") e = swap(e, ",", COMMA)
            put(d, e)
        }
        else if (c == " " || c == "\t" || c == "\r") { endw(d); P++ }
        # No PowerShell, a linha que termina em virgula continua na seguinte.
        else if (c == "\n" && M == "ps" && open_list(d)) { endw(d); P++ }
        else if (c == "\n") { flush(d); P++; if (HN) heredocs() }
        else if (c == "\\" && M == "sh") {
            if (n == "\n") P += 2
            else if (n == "\r") P += 3
            else if (n != "" && index(" \t\"\047\\$`;&|<>()#*{}!", n)) { put(d, n); Q[d] = 1; P += 2 }
            else { put(d, c); P++ }
        }
        else if (c == "`") {
            if (M == "sh") nested(d, c, c)
            else if (n == "\n") P += 2
            else if (n == "\r") P += 3
            else { put(d, n); P += 2 }
        }
        else if (M == "ps" && c == "@" && n == "(") { put(d, AT); P++ }
        else if (M == "ps" && c == "@" && (n == "\"" || n == "\047") && match(substr(S, P), /^@["\047][ \t\r]*\n/)) {
            P += RLENGTH - 1; herestring(d, n)
        }
        else if (c == "\047") {
            e = seek(c, P + 1); Q[d] = 1
            if (e <= N) put(d, substr(S, P + 1, e - P - 1)); else { UNT = 1; put(d, "") }
            P = e + 1
        }
        else if (c == "\"") quoted(d)
        else if (c == "$" && n == "\047" && M == "sh") {
            P += 2; Q[d] = 1; st = P
            while (P <= N && (e = substr(S, P, 1)) != "\047") P += (e == "\\" ? 2 : 1)
            put(d, substr(S, st, P - st)); P++
        }
        else if (c == "$" && substr(S, P, 3) == "$((" && (e = index(substr(S, P), "))"))) { put(d, "$(())"); P += e + 1 }
        else if (c == "$" && n == "(") nested(d, "$(", ")")
        else if (c == "$" && n == "{" && (e = seek("}", P)) <= N) { put(d, substr(S, P, e - P + 1)); P = e + 1 }
        else if (c == "#" && !H[d]) { while (P <= N && substr(S, P, 1) != "\n") P++ }
        else if (c == "<" && n == "#" && M == "ps") { e = index(substr(S, P), "#>"); if (e) P += e + 1; else P = N + 1 }
        else if (c == "(") nested(d, c, ")")
        else if (c == ")" || c == ";" || c == "|") { flush(d); P++ }
        else if ((c == "{" || c == "}") && M == "ps") { flush(d); P++ }
        else if (c == "&") { if (n == ">") endw(d); else flush(d); P++ }
        else if (c == ">") {
            redirect(d); P++
            while (P <= N && index(">&|", substr(S, P, 1))) P++
            if (substr(S, P, 1) != "(") K[d] = 1
        }
        else if (c == "<") {
            redirect(d)
            if (substr(S, P, 3) == "<<<") { P += 3; K[d] = 1 }
            else if (n == "<" && M == "sh") { P += 2; if (substr(S, P, 1) == "-") P++; K[d] = 2 }
            else { P++; if (n != "(" && M == "sh") K[d] = 1 }
        }
        else { put(d, c); P++ }
    }
    flush(d)
}
function analyze(text, m,   s, p, n, om, hn) {
    if (LV > 6 || R != "") return
    s = S; p = P; n = N; om = M; hn = HN; LV++
    text = swap(swap(text, COMMA, ","), AT, "@")
    S = text; P = 1; N = length(S); M = m; HN = 0
    parse("")
    S = s; P = p; N = n; M = om; HN = hn; LV--
}
function base(w) { gsub(/\\/, "/", w); sub(/^.*\//, "", w); w = tolower(w); sub(/\.(exe|cmd)$/, "", w); return w }
# Junta as palavras restantes, repondo aspas onde a separacao dependia delas.
function join(d, i, n,   s, w) {
    if (i == n - 1) return W[d, i]
    for (; i < n; i++) { w = W[d, i]; if ((w == "" || w ~ /[ \t\n;&|<>()#\047]/) && w !~ /"/) w = "\"" w "\""; s = s " " w }
    return s
}
function check(d,   n, i, j, w, b, l, e) {
    n = C[d]; i = 0
    while (i < n) {
        w = W[d, i]
        if (w ~ /^[A-Za-z_][A-Za-z0-9_]*[+]?=/ || (("res", w) in T)) { i++; continue }
        if (M == "ps") {
            # $x=git, $x= git, $x =git e $x = git: o comando e o que vem depois do sinal.
            j = i; if (i + 1 < n && W[d, i + 1] ~ /^([?][?]|[-+*\/%])?=/) w = w W[d, ++j]
            # $x=, $x+=, $x.y= e [tipo]$x=, no inicio da palavra.
            if (match(w, /^(\[[^$=]*\])?[$][^=(]*=/)) { i = j; e = substr(w, RLENGTH + 1); if (e != "") W[d, i] = e; else i++; continue }
            w = W[d, i]
        }
        if (w ~ /^\$/ && i + 1 < n && W[d, i + 1] == "=") { i += 2; continue }
        b = base(w)
        if (!(("wrap", b) in T)) break
        i++
        while (i < n && W[d, i] ~ /^-/) { w = W[d, i++]; if (w == "--") break; if ((b, w) in T) i++ }
        if (b == "timeout") i++
    }
    if (i >= n) return
    if (("copy", b) in T) { for (j = i + 1; j < n; j++) if (mirror(W[d, j])) { R = "copy"; return }; return }
    if (b == "git") { git(d, i + 1, n); return }
    if (("shell", b) in T) {
        for (j = i + 1; j < n; j++) {
            w = W[d, j]
            if (w !~ /^[-+]/) return
            if (w ~ /^-[A-Za-z]*c[A-Za-z]*$/) { while (++j < n && W[d, j] ~ /^-/); if (j < n) analyze(W[d, j], "sh"); return }
            if (w ~ /^[-+][oO]$/) j++
        }
        return
    }
    if (b == "powershell" || b == "pwsh") {
        for (j = i + 1; j < n; j++) {
            l = tolower(W[d, j])
            if (l == "-f" || l == "-file" || l ~ /^-e(nc|c$)/) return
            if (length(l) > 1 && index("-command", l) == 1) { if (++j < n) analyze(join(d, j, n), "ps"); return }
            if (("psopt", l) in T) j++
            else if (l !~ /^-/) { analyze(join(d, j, n), "ps"); return }
        }
        return
    }
    if (b == "cmd") { for (j = i + 1; j < n; j++) if (tolower(W[d, j]) ~ /^\/+[ck]$/) { if (++j < n) analyze(join(d, j, n), "ps"); return }; return }
    if ((b == "eval" || b == "iex" || b == "invoke-expression") && i + 1 < n) analyze(join(d, i + 1, n), M)
}
# Espelho local: dev-environment/.../sites, data/sites relativo ou sites/<host local>.
function mirror(w) {
    w = tolower(w); gsub(/\\/, "/", w); gsub(/\/(\.?\/)+/, "/", w)
    return w ~ /(^|[^a-z0-9_.-])dev-environment\/([^ ]*\/)?sites([^a-z0-9_.-]|$)/ \
        || w ~ /^(\.\/)?data\/sites(\/|$)/ \
        || w ~ /(^|[^a-z0-9_.-])sites\/([^\/ ]*\.)?(localhost|local|test)([^a-z0-9_.-]|$)/
}
# Argumentos do PowerShell separados por virgula ou dentro de @(...). Grava em V e devolve o total.
function expand(w, t,   a, n, i) {
    n = split(w, a, COMMA)
    for (i = 1; i <= n; i++) {
        if (substr(a[i], 1, 1) != AT) V[++t] = a[i]
        else { V[++t] = substr(a[i], 2); t = items(a[i], t) }
    }
    return t
}
# Textos e variaveis de uma lista @(...). Para no primeiro item calculado (operador, chamada, comando).
# at guarda o estado: inicio da instrucao, depois de um item ou depois da virgula.
function items(s, t,   n, i, j, c, at, ok) {
    n = length(s); ok = t; at = 0
    for (i = 3; i <= n; ) {
        c = substr(s, i, 1)
        if (c == " " || c == "\t" || c == "\r") i++
        else if (c == "#") { while (i <= n && substr(s, i, 1) != "\n") i++ }
        else if (c == "\n" || c == ";" || c == ")") {
            if (at == 2 && c == "\n") { i++; continue }
            if (at == 2) return ok
            ok = t; at = 0; i++
            if (c == ")") return ok
        }
        else if (c == ",") { if (at == 2) return ok; at = 2; i++ }
        else if (at == 1) return ok
        else if (c == "\"" || c == "\047") {
            for (j = i + 1; j <= n; j++) {
                if (c == "\"" && substr(s, j, 1) == "`") j++
                else if (substr(s, j, 1) == c) { if (substr(s, j + 1, 1) != c) break; j++ }
            }
            if (j > n) return ok
            V[++t] = substr(s, i + 1, j - i - 1); at = 1; i = j + 1
        }
        else if (c == "$") {
            for (j = i + 1; j <= n && substr(s, j, 1) !~ /[] \t\r\n,;().+*\/=[<>|&"\047`-]/; j++);
            V[++t] = substr(s, i, j - i); at = 1; i = j
        }
        else return ok
    }
    return ok
}
function git(d, i, n,   w, s, c, k, ops, t) {
    while (i < n && W[d, i] ~ /^-/) { w = W[d, i++]; if (("git", w) in T) i++ }
    if (i >= n) return
    s = W[d, i++]
    if (s == "add" || s == "stage") {
        for (; i < n; i++) t = expand(W[d, i], t + 0)
        for (i = 1; i <= t; i++) {
            w = V[i]
            if (!ops && w == "--") { ops = 1; continue }
            if (!ops && w ~ /^--/) {
                if (w == "--no-ignore-removal" || (length(w) > 2 && (index("--all", w) == 1 || index("--update", w) == 1))) { R = "add"; return }
            }
            else if (!ops && w ~ /^-[A-Za-z]+$/) { if (w ~ /[Au]/) { R = "add"; return } }
            else if (everything(w)) { R = "add"; return }
        }
        return
    }
    if (s != "commit") return
    for (; i < n; i++) {
        w = W[d, i]
        if (w == "--") return
        if (w == "--all") { R = "commit"; return }
        if (("commit", w) in T) { i++; continue }
        if (w !~ /^-[A-Za-z]/) continue
        for (k = 2; k <= length(w); k++) {
            c = substr(w, k, 1)
            if (c == "a") { R = "commit"; return }
            if (index("mFCct", c)) {
                if (k == length(w)) i++
                else if (c == "m" && substr(w, k + 1) == "a") { R = "commit"; return }
                break
            }
            if (c == "S" || c == "u") break
        }
    }
}
# Pathspec que abrange a pasta inteira: . ./ .. * :/ :(top), $PWD, pwd e raiz do repositorio.
function everything(w) {
    if (w == "") return 0
    if (tolower(w) ~ /^([$][{]?pwd[}]?|[$]?[(](pwd|get-location|git rev-parse --show-toplevel)[)]([.]path)?|`(pwd|git rev-parse --show-toplevel)`)[\/\\]?[.]?$/) return 1
    sub(/^:(\([a-z,]*\)|\/)?/, "", w)
    return w ~ /^[.*\/\\]*$/
}
{ TXT = (NR > 1 ? TXT "\n" : "") $0 }
END {
    set("res", "! if then elif else do while until time { }")
    set("wrap", "sudo doas env command builtin exec nohup nice ionice time timeout stdbuf setsid xargs winpty wsl")
    set("copy", "cp copy copy-item cpi xcopy robocopy")
    set("shell", "sh bash zsh dash ksh")
    set("git", "-C -c --git-dir --work-tree --namespace --super-prefix --config-env --attr-source")
    set("commit", "--message --file --author --date --reuse-message --reedit-message --template --fixup --squash --trailer --cleanup --pathspec-from-file")
    set("psopt", "-executionpolicy -ep -ex -version -v -windowstyle -w -outputformat -inputformat -workingdirectory -wd -configurationname")
    T["sudo", "-u"]; T["sudo", "-g"]; T["sudo", "-h"]; T["sudo", "-p"]; T["sudo", "-C"]; T["sudo", "-D"]; T["sudo", "-R"]; T["sudo", "-T"]
    T["doas", "-u"]; T["env", "-u"]; T["env", "-C"]; T["nice", "-n"]; T["ionice", "-c"]; T["ionice", "-n"]; T["exec", "-a"]
    T["timeout", "-s"]; T["timeout", "-k"]; T["stdbuf", "-i"]; T["stdbuf", "-o"]; T["stdbuf", "-e"]
    T["xargs", "-I"]; T["xargs", "-n"]; T["xargs", "-P"]; T["xargs", "-L"]; T["xargs", "-d"]; T["xargs", "-a"]; T["xargs", "-s"]; T["xargs", "-E"]
    T["wsl", "-d"]; T["wsl", "--distribution"]; T["wsl", "-u"]; T["wsl", "--user"]; T["wsl", "--cd"]
    # Marcas do modo ps, que separam a sintaxe do texto citado: virgula e @ de @(...) fora de aspas.
    COMMA = "\001"; AT = "\002"
    PLAIN = "[A-Za-z0-9_./:=,+%~^!*?-]"
    analyze(TXT, mode)
    # Aspas abertas em modo sh costumam ser PowerShell ("C:\pasta\"): tenta de novo como ps.
    if (R == "" && UNT && mode == "sh") analyze(TXT, "ps")
    printf "%s", R
}' 2>/dev/null)" || verdict=""

case "$verdict" in
copy) msg="Bloqueado por Governança: É proibido sincronizar por cópia manual. Utilize 'c2f manager:update-all' (sistema) ou 'c2f project:deploy <id>' (projeto)." ;;
add) msg="Bloqueado por Governança: É proibido 'git add -A', 'git add .' ou equivalente. Utilize 'git add <caminhos-especificos>'." ;;
commit) msg="Bloqueado por Governança: É proibido 'git commit -a' ou equivalente. Utilize 'git add <caminhos-especificos>' e depois 'git commit'." ;;
*) allow ;;
esac

printf '%s\n' "$msg" >&2
if [ "$client" = "antigravity" ]; then
    printf '{"decision":"deny","reason":"%s"}\n' "$msg"
    exit 0
fi
printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"%s"}}\n' "$msg"
exit 2
