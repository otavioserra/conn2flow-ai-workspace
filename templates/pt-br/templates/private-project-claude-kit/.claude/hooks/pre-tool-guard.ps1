param([string]$Client = '')
# Trava PreToolUse: git add/commit indiscriminado e copia manual para o espelho local.
# Par de pre-tool-guard.sh: toda regra muda nos dois. Manter so ASCII: o PowerShell 5.1 le
# .ps1 sem BOM como ANSI, por isso os acentos das mensagens usam \u.
# Saida do bloqueio: Claude Code e Codex = exit 2 + stderr + JSON; Antigravity (toolCall) e
# Gemini CLI, os dois registrados com o argumento "antigravity" = exit 0 + {"decision":"deny"}.
# No Antigravity, qualquer codigo diferente de zero e falha de execucao e libera o comando.
# Sintaxe: PowerShell na ferramenta PowerShell e no run_shell_command (Gemini CLI) do Windows.
# Erro interno ou payload invalido: exit 0, para nao travar o agente.

$utf8 = New-Object System.Text.UTF8Encoding $false
function Write-Bytes($stream, [string]$text) { $b = $utf8.GetBytes($text + "`n"); $stream.Write($b, 0, $b.Length); $stream.Flush() }
# Sem bloqueio: silencio, ou {} no Antigravity, que espera sempre um JSON.
function Complete-Allow { if ($script:Client -ceq 'antigravity') { Write-Bytes ([Console]::OpenStandardOutput()) '{}' }; exit 0 }
trap { exit 0 }
$ErrorActionPreference = 'Stop'

function New-Set([string]$list) { $h = New-Object 'System.Collections.Generic.HashSet[string]'; foreach ($x in $list.Split(' ')) { [void]$h.Add($x) }; , $h }
$reserved = New-Set '! if then elif else do while until time { }'
$copyNames = New-Set 'cp copy copy-item cpi xcopy robocopy'
$shells = New-Set 'sh bash zsh dash ksh'
$gitArg = New-Set '-C -c --git-dir --work-tree --namespace --super-prefix --config-env --attr-source'
$commitArg = New-Set '--message --file --author --date --reuse-message --reedit-message --template --fixup --squash --trailer --cleanup --pathspec-from-file'
$psArg = New-Set '-executionpolicy -ep -ex -version -v -windowstyle -w -outputformat -inputformat -workingdirectory -wd -configurationname'
$wrap = @{
    sudo = New-Set '-u -g -h -p -C -D -R -T'; doas = New-Set '-u'; env = New-Set '-u -C'; nice = New-Set '-n'; ionice = New-Set '-c -n'
    exec = New-Set '-a'; timeout = New-Set '-s -k'; stdbuf = New-Set '-i -o -e'; xargs = New-Set '-I -n -P -L -d -a -s -E'
    wsl = New-Set '-d --distribution -u --user --cd'; command = New-Set ' '; builtin = New-Set ' '; nohup = New-Set ' '
    time = New-Set ' '; setsid = New-Set ' '; winpty = New-Set ' '
}
$plain = [regex]'\G[A-Za-z0-9_./:=,+%~^!*?-]+'
# Atalho para sequencias de palavras simples: sem ele, comandos grandes levam segundos.
$words = [regex]'\G(?:(?:(?<w>[A-Za-z0-9_./:=,+%~^!*?-]+)|"(?<w>[^"$`\\]*)"|''(?<w>[^'']*)'')[ \t]+)+'
# O mesmo atalho no modo ps, com a virgula depois do texto citado.
$psWords = [regex]'\G(?:(?:(?<w>[A-Za-z0-9_./:=,+%~^!*?-]+)|"(?<w>[^"$`\\]*)",?|''(?<w>[^'']*)'',?)[ \t]+)+'
$hereOpen = [regex]'\G@["''][ \t\r]*\n'
$hereEnd = [regex]'\n''@'
$hereStop = [regex]'\n"@|\$\(|`'
# Marcas do modo ps, que separam a sintaxe do texto citado: virgula e @ de @(...) fora de aspas.
# Sao de uso privado porque o pwsh ignora caracteres de controle ao comparar textos.
$comma = [char]0xE001; $at = [char]0xE002; $quotes = [char[]](34, 39); $blank = [char[]](9, 32)
# $x=, $x+=, $x.y= e [tipo]$x=, no inicio da palavra.
$assign = [regex]'^(\[[^$=]*\])?\$[^=(]*='
# Textos e variaveis de uma lista @(...). Para no primeiro item calculado (operador, chamada, comando).
$item = '(?:"(?<w>(?>[^"`]+|`[\s\S]|"")*)"|''(?<w>(?>[^'']+|'''')*)''|(?<w>\$[^ \t\r\n,;()\[\].+*/=<>|&"''`-]+))'
$note = '(?>#[^\n]*)'
$gap = '(?>(?:\s+|' + $note + ')*)'; $sep = '(?>(?:[\s;]+|' + $note + ')*)'
$array = [regex]('^\uE002\(' + $sep + '(?:(?>(?:,' + $gap + ')?' + $item + '(?:[ \t\r]*,' + $gap + $item + ')*)[ \t\r]*' + $note + '?(?=[;\n)])' + $sep + ')*')
# Lista @(...) so de textos: nada executa dentro dela, e ela e copiada de uma vez.
$literals = [regex]'\G@(?<w>\((?>(?:[\s,;]+|(?<=[\s,;(])#[^\n]*|"(?>[^"$`]+|\$(?!\())*"|''[^'']*'')*)\))'
# Argumentos do git add que podem abranger tudo, na linha unida por virgulas. Os demais nem sao vistos.
$hot = [regex]'(?<![^\uE001])(?:[-:$(`\uE002][^\uE001]*|[.*/\\]+(?![^\uE001]))'
$maxLength = 100000
$ord = [StringComparison]::Ordinal
$script:R = ''; $script:Open = $false; $script:Level = 0
$script:S = ''; $script:P = 0; $script:N = 0; $script:M = 'sh'; $script:Docs = $null

# Quadro de um comando: palavras prontas, palavra atual, se existe, se teve aspas, e o que fazer
# com ela (0 = palavra, 1 = alvo de redirecionamento, 2 = delimitador de heredoc).
function New-Frame { @{ W = New-Object 'System.Collections.Generic.List[string]'; B = ''; H = $false; Q = $false; K = 0 } }
function Get-Char([int]$i) { if ($i -lt $script:N) { [string]$script:S[$i] } else { '' } }
function Add-Text($f, [string]$t) { $f.B += $t; $f.H = $true }
function Complete-Word($f) {
    if (-not $f.H) { return }
    $w = $f.B; $k = $f.K; $q = $f.Q
    $f.B = ''; $f.H = $false; $f.Q = $false; $f.K = 0
    if ($k -eq 2) { $script:Docs.Add($w) }
    elseif ($k -eq 0) {
        if ($script:M -ceq 'sh' -and -not $q -and ($w -ceq '{' -or $w -ceq '}')) { Complete-Command $f }
        else { $f.W.Add($w) }
    }
}
function Complete-Command($f) {
    Complete-Word $f
    if ($f.W.Count -gt 0 -and -not $script:R) { Test-Command $f.W.ToArray() }
    $f.W.Clear(); $f.K = 0
}
# Consome o corpo dos heredocs abertos na linha que acabou.
function Skip-Heredocs {
    foreach ($end in $script:Docs) {
        while ($script:P -lt $script:N) {
            $e = $script:S.IndexOf("`n", $script:P, $ord)
            if ($e -lt 0) { $e = $script:N }
            $line = $script:S.Substring($script:P, $e - $script:P); $script:P = $e + 1
            if (($line -creplace '\r$', '' -creplace '^\t+', '') -ceq $end) { break }
        }
    }
    $script:Docs.Clear()
}
# Substituicao $(...), (...) ou crase: analisa por dentro e devolve o texto cru a palavra externa.
function Read-Nested($f, [string]$open, [string]$term) {
    $script:P += $open.Length; $st = $script:P
    Read-Commands $term
    $e = [Math]::Min($script:P, $script:N)
    Add-Text $f ($open + $script:S.Substring($st, $e - $st))
}
function Read-Quoted($f) {
    $script:P++; $f.H = $true; $f.Q = $true
    $stop = if ($script:M -ceq 'sh') { [char[]]'"$`\' } else { [char[]]'"$`' }
    while ($script:P -lt $script:N) {
        $e = $script:S.IndexOfAny($stop, $script:P)
        while ($e -ge 0 -and $script:S[$e] -ceq [char]36 -and (Get-Char ($e + 1)) -cne '(') { $e = $script:S.IndexOfAny($stop, $e + 1) }
        if ($e -lt 0) { $e = $script:N }
        Add-Text $f $script:S.Substring($script:P, $e - $script:P); $script:P = $e
        if ($e -ge $script:N) { break }
        $c = Get-Char $e; $n = Get-Char ($e + 1)
        if ($c -ceq '"') { $script:P++; return }
        if ($c -ceq '$') { Read-Nested $f '$(' ')' }
        elseif ($c -ceq '`' -and $script:M -ceq 'sh') { Read-Nested $f '`' '`' }
        elseif ($c -ceq '`') { Add-Text $f $n; $script:P += 2 }
        elseif ($n -ne '' -and '"\$`'.Contains($n)) { Add-Text $f $n; $script:P += 2 }
        elseif ($n -ceq "`n") { $script:P += 2 }
        else { Add-Text $f $c; $script:P++ }
    }
    $script:Open = $true
}
# Here-string do PowerShell; P esta na quebra de linha da abertura. @'...'@ e literal; em @"..."@
# o $(...) executa e a crase escapa. O corpo vira texto da palavra, para bash -c, iex e afins.
function Read-HereString($f, [string]$quote) {
    # Trechos copiados de uma vez: linha a linha, um corpo grande passaria do timeout do hook.
    $f.H = $true; $f.Q = $true; $first = $script:P + 1
    $stop = if ($quote -ceq '"') { $hereStop } else { $hereEnd }
    $text = New-Object System.Text.StringBuilder
    while ($script:P -lt $script:N) {
        $m = $stop.Match($script:S, $script:P)
        $e = if ($m.Success) { $m.Index } else { $script:N }
        $st = [Math]::Max($script:P, $first)
        if ($e -gt $st) { [void]$text.Append($script:S, $st, $e - $st) }
        $script:P = $e
        if (-not $m.Success) { break }
        if ($m.Length -eq 3) { $script:P += 3; Add-Text $f $text.ToString(); return }
        if ($m.Length -eq 2) { $inner = New-Frame; Read-Nested $inner '$(' ')'; [void]$text.Append($inner.B) }
        else { [void]$text.Append((Get-Char ($e + 1))); $script:P += 2 }
    }
    $script:Open = $true; Add-Text $f $text.ToString()
}
function Complete-Redirect($f) { if ($f.B -cmatch '^[0-9*]$') { $f.B = ''; $f.H = $false } else { Complete-Word $f } }
# No PowerShell, a linha que termina em virgula continua na seguinte.
function Test-Continue($f) {
    $w = if ($f.H) { $f.B } elseif ($f.W.Count) { $f.W[$f.W.Count - 1] } else { '' }
    $w.Length -and $w[$w.Length - 1] -ceq $comma
}
function Read-Commands([string]$term) {
    $f = New-Frame; $ps = $script:M -ceq 'ps'
    while ($script:P -lt $script:N -and -not $script:R) {
        $i = $script:P; $c = Get-Char $i
        if ($term -ne '' -and $c -ceq $term) { $script:P++; break }
        if (-not $f.H -and $f.K -eq 0) {
            $m = $(if ($ps) { $psWords } else { $words }).Match($script:S, $i)
            if ($m.Success) {
                if ($ps -and $m.Value.IndexOfAny($quotes) -lt 0) { $f.W.AddRange($m.Value.Replace([char]44, $comma).Split($blank, [StringSplitOptions]::RemoveEmptyEntries)) }
                elseif ($ps -and $m.Value.Contains(',')) {
                    foreach ($x in $m.Groups['w'].Captures) {
                        $e = $x.Index + $x.Length
                        if (-not $x.Index -or $script:S[$x.Index - 1] -cnotin $quotes) { $f.W.Add($x.Value.Replace([char]44, $comma)) }
                        elseif ($script:S[$e + 1] -ceq [char]44) { $f.W.Add($x.Value + $comma) } else { $f.W.Add($x.Value) }
                    }
                } else { foreach ($x in $m.Groups['w'].Captures) { $f.W.Add($x.Value) } }
                $script:P += $m.Length; continue
            }
        }
        $m = $plain.Match($script:S, $i)
        if ($m.Success) { Add-Text $f $(if ($ps) { $m.Value.Replace([char]44, $comma) } else { $m.Value }); $script:P += $m.Length; continue }
        $n = Get-Char ($i + 1)
        if ($c -ceq ' ' -or $c -ceq "`t" -or $c -ceq "`r") { Complete-Word $f; $script:P++ }
        elseif ($c -ceq "`n" -and $ps -and (Test-Continue $f)) { Complete-Word $f; $script:P++ }
        elseif ($c -ceq "`n") { Complete-Command $f; $script:P++; if ($script:Docs.Count) { Skip-Heredocs } }
        elseif ($c -ceq '\' -and -not $ps) {
            if ($n -ceq "`n") { $script:P += 2 }
            elseif ($n -ceq "`r") { $script:P += 3 }
            elseif ($n -ne '' -and " `t`"'\`$``;&|<>()#*{}!".Contains($n)) { Add-Text $f $n; $f.Q = $true; $script:P += 2 }
            else { Add-Text $f $c; $script:P++ }
        }
        elseif ($c -ceq '`') {
            if (-not $ps) { Read-Nested $f $c $c }
            elseif ($n -ceq "`n") { $script:P += 2 }
            elseif ($n -ceq "`r") { $script:P += 3 }
            else { Add-Text $f $n; $script:P += 2 }
        }
        elseif ($ps -and $c -ceq '@' -and ($h = $hereOpen.Match($script:S, $i)).Success) {
            $script:P += $h.Length - 1; Read-HereString $f $n
        }
        elseif ($ps -and $c -ceq '@' -and $n -ceq '(') {
            $m = $literals.Match($script:S, $i)
            if ($m.Success) { Add-Text $f ($at + $m.Groups['w'].Value); $script:P += $m.Length } else { Add-Text $f $at; $script:P++ }
        }
        elseif ($c -ceq "'") {
            $f.H = $true; $f.Q = $true; $e = $script:S.IndexOf("'", $i + 1, $ord)
            if ($e -ge 0) { Add-Text $f $script:S.Substring($i + 1, $e - $i - 1); $script:P = $e + 1 } else { $script:Open = $true; $script:P = $script:N }
        }
        elseif ($c -ceq '"') { Read-Quoted $f }
        elseif ($c -ceq '$' -and $n -ceq "'" -and -not $ps) {
            $e = $i + 2; $f.Q = $true
            while ($e -lt $script:N -and $script:S[$e] -cne [char]39) { if ($script:S[$e] -ceq [char]92) { $e += 2 } else { $e++ } }
            $e = [Math]::Min($e, $script:N); Add-Text $f $script:S.Substring($i + 2, $e - $i - 2); $script:P = $e + 1
        }
        elseif ($c -ceq '$' -and $n -ceq '(' -and (Get-Char ($i + 2)) -ceq '(' -and ($e = $script:S.IndexOf('))', $i, $ord)) -ge 0) { Add-Text $f '$(())'; $script:P = $e + 2 }
        elseif ($c -ceq '$' -and $n -ceq '(') { Read-Nested $f '$(' ')' }
        elseif ($c -ceq '$' -and $n -ceq '{' -and ($e = $script:S.IndexOf('}', $i, $ord)) -ge 0) { Add-Text $f $script:S.Substring($i, $e - $i + 1); $script:P = $e + 1 }
        elseif ($c -ceq '#' -and -not $f.H) { $e = $script:S.IndexOf("`n", $i, $ord); $script:P = if ($e -ge 0) { $e } else { $script:N } }
        elseif ($ps -and $c -ceq '<' -and $n -ceq '#') { $e = $script:S.IndexOf('#>', $i, $ord); $script:P = if ($e -ge 0) { $e + 2 } else { $script:N } }
        elseif ($c -ceq '(') { Read-Nested $f $c ')' }
        elseif (');|'.Contains($c) -or ($ps -and '{}'.Contains($c))) { Complete-Command $f; $script:P++ }
        elseif ($c -ceq '&') { if ($n -ceq '>') { Complete-Word $f } else { Complete-Command $f }; $script:P++ }
        elseif ($c -ceq '>') {
            Complete-Redirect $f; $script:P++
            while ($script:P -lt $script:N -and '>&|'.Contains((Get-Char $script:P))) { $script:P++ }
            if ((Get-Char $script:P) -cne '(') { $f.K = 1 }
        }
        elseif ($c -ceq '<') {
            Complete-Redirect $f
            if ($n -ceq '<' -and (Get-Char ($i + 2)) -ceq '<') { $script:P += 3; $f.K = 1 }
            elseif ($n -ceq '<' -and -not $ps) { $script:P += 2; if ((Get-Char $script:P) -ceq '-') { $script:P++ }; $f.K = 2 }
            else { $script:P++; if ($n -cne '(' -and -not $ps) { $f.K = 1 } }
        }
        else { Add-Text $f $c; $script:P++ }
    }
    Complete-Command $f
}
function Test-Text([string]$text, [string]$mode) {
    if ($script:Level -gt 6 -or $script:R) { return }
    $saved = $script:S, $script:P, $script:N, $script:M, $script:Docs
    $script:Level++
    $text = $text.Replace($comma, [char]44).Replace($at, [char]64)
    $script:S = $text; $script:P = 0; $script:N = $text.Length; $script:M = $mode
    $script:Docs = New-Object 'System.Collections.Generic.List[string]'
    Read-Commands ''
    $script:S, $script:P, $script:N, $script:M, $script:Docs = $saved
    $script:Level--
}
function Get-Base([string]$w) { ($w.Replace('\', '/') -creplace '^(?s:.*)/', '').ToLowerInvariant() -creplace '\.(exe|cmd)$', '' }
# Junta as palavras restantes, repondo aspas onde a separacao dependia delas.
function Join-Rest([string[]]$w, [int]$i) {
    if ($i -eq $w.Length - 1) { return $w[$i] }
    $out = foreach ($x in $w[$i..($w.Length - 1)]) { if (($x -eq '' -or $x -cmatch '[ \t\n;&|<>()#'']') -and -not $x.Contains('"')) { "`"$x`"" } else { $x } }
    $out -join ' '
}
function Test-Command([string[]]$w) {
    $n = $w.Length; $i = 0; $b = ''
    while ($i -lt $n) {
        $x = $w[$i]
        if ($x -cmatch '^[A-Za-z_][A-Za-z0-9_]*\+?=' -or $reserved.Contains($x)) { $i++; continue }
        if ($script:M -ceq 'ps' -and $x -and '$['.IndexOf($x[0]) -ge 0) {
            # $x=git, $x= git, $x =git e $x = git: o comando e o que vem depois do sinal.
            $j = $i; if ($i + 1 -lt $n -and $w[$i + 1] -cmatch '^(\?\?|[-+*/%])?=') { $j++; $x += $w[$j] }
            $m = $assign.Match($x)
            if ($m.Success) { $i = $j; if ($m.Length -lt $x.Length) { $w[$i] = $x.Substring($m.Length) } else { $i++ }; continue }
            $x = $w[$i]
        }
        if ($x.StartsWith('$') -and $i + 1 -lt $n -and $w[$i + 1] -ceq '=') { $i += 2; continue }
        $b = Get-Base $x
        if (-not $wrap.ContainsKey($b)) { break }
        $i++
        while ($i -lt $n -and $w[$i].StartsWith('-')) { $x = $w[$i++]; if ($x -ceq '--') { break }; if ($wrap[$b].Contains($x)) { $i++ } }
        if ($b -ceq 'timeout') { $i++ }
    }
    if ($i -ge $n) { return }
    if ($copyNames.Contains($b)) { for ($j = $i + 1; $j -lt $n; $j++) { if (Test-Mirror $w[$j]) { $script:R = 'copy'; return } }; return }
    if ($b -ceq 'git') { Test-Git $w ($i + 1); return }
    if ($shells.Contains($b)) {
        for ($j = $i + 1; $j -lt $n; $j++) {
            $x = $w[$j]
            if ($x -cnotmatch '^[-+]') { return }
            if ($x -cmatch '^-[A-Za-z]*c[A-Za-z]*$') { $j++; while ($j -lt $n -and $w[$j].StartsWith('-')) { $j++ }; if ($j -lt $n) { Test-Text $w[$j] 'sh' }; return }
            if ($x -cmatch '^[-+][oO]$') { $j++ }
        }
        return
    }
    if ($b -ceq 'powershell' -or $b -ceq 'pwsh') {
        for ($j = $i + 1; $j -lt $n; $j++) {
            $x = $w[$j].ToLowerInvariant()
            if ($x -ceq '-f' -or $x -ceq '-file' -or $x -cmatch '^-e(nc|c$)') { return }
            if ($x.Length -gt 1 -and '-command'.StartsWith($x, $ord)) { if ($j + 1 -lt $n) { Test-Text (Join-Rest $w ($j + 1)) 'ps' }; return }
            if ($psArg.Contains($x)) { $j++ }
            elseif (-not $x.StartsWith('-')) { Test-Text (Join-Rest $w $j) 'ps'; return }
        }
        return
    }
    if ($b -ceq 'cmd') { for ($j = $i + 1; $j -lt $n; $j++) { if ($w[$j] -match '^/+[ck]$') { if ($j + 1 -lt $n) { Test-Text (Join-Rest $w ($j + 1)) 'ps' }; return } }; return }
    if (($b -ceq 'eval' -or $b -ceq 'iex' -or $b -ceq 'invoke-expression') -and $i + 1 -lt $n) { Test-Text (Join-Rest $w ($i + 1)) $script:M }
}
# Espelho local: dev-environment/.../sites, data/sites relativo ou sites/<host local>.
function Test-Mirror([string]$w) {
    if ($w -notmatch 'sites') { return $false }
    $w = $w.ToLowerInvariant().Replace('\', '/') -creplace '/(\.?/)+', '/'
    $w -cmatch '(^|[^a-z0-9_.-])dev-environment/([^ ]*/)?sites([^a-z0-9_.-]|$)' -or $w -cmatch '^(\./)?data/sites(/|$)' -or
        $w -cmatch '(^|[^a-z0-9_.-])sites/([^/ ]*\.)?(localhost|local|test)([^a-z0-9_.-]|$)'
}
# No PowerShell, um argumento pode ser uma lista: a, b ou @("a", "b").
function Get-HotArgs([string]$line) {
    foreach ($m in $hot.Matches($line)) {
        if ($m.Value[0] -cne $at) { $m.Value; continue }
        $m.Value.Substring(1)
        Get-HotArgs ([string]::Join([string]$comma, [object[]]@($array.Match($m.Value).Groups['w'].Captures)))
    }
}
function Test-Git([string[]]$w, [int]$i) {
    $n = $w.Length
    while ($i -lt $n -and $w[$i].StartsWith('-')) { if ($gitArg.Contains($w[$i++])) { $i++ } }
    if ($i -ge $n) { return }
    $sub = $w[$i++]
    if ($sub -ceq 'add' -or $sub -ceq 'stage') {
        $ops = $false
        foreach ($x in (Get-HotArgs ([string]::Join([string]$comma, $w, $i, $n - $i)))) {
            if (-not $ops -and $x -ceq '--') { $ops = $true; continue }
            if (-not $ops -and $x.StartsWith('--')) { $hit = $x -ceq '--no-ignore-removal' -or '--all'.StartsWith($x, $ord) -or '--update'.StartsWith($x, $ord) }
            elseif (-not $ops -and $x -cmatch '^-[A-Za-z]+$') { $hit = $x -cmatch '[Au]' }
            else { $hit = Test-Everything $x }
            if ($hit) { $script:R = 'add'; return }
        }
        return
    }
    if ($sub -cne 'commit') { return }
    for (; $i -lt $n; $i++) {
        $x = $w[$i]
        if ($x -ceq '--') { return }
        if ($x -ceq '--all') { $script:R = 'commit'; return }
        if ($commitArg.Contains($x)) { $i++; continue }
        if ($x -cnotmatch '^-[A-Za-z]') { continue }
        for ($k = 1; $k -lt $x.Length; $k++) {
            $c = [string]$x[$k]
            if ($c -ceq 'a') { $script:R = 'commit'; return }
            if ('mFCct'.Contains($c)) {
                if ($k -eq $x.Length - 1) { $i++ }
                elseif ($c -ceq 'm' -and $x.Substring($k + 1) -ceq 'a') { $script:R = 'commit'; return }
                break
            }
            if ($c -ceq 'S' -or $c -ceq 'u') { break }
        }
    }
}
# Pathspec que abrange a pasta inteira: . ./ .. * :/ :(top), $PWD, pwd e raiz do repositorio.
function Test-Everything([string]$w) {
    if ($w -cnotmatch '^[.*/\\:$(`]') { return $false }
    if ($w -match '^([$]\{?pwd\}?|[$]?\((pwd|get-location|git rev-parse --show-toplevel)\)(\.path)?|`(pwd|git rev-parse --show-toplevel)`)[/\\]?\.?$') { return $true }
    ($w -creplace '^:(\([a-z,]*\)|/)?', '') -cmatch '^[.*/\\]*$'
}

$reader = New-Object System.IO.StreamReader ([Console]::OpenStandardInput()), $utf8
$raw = $reader.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($raw)) { Complete-Allow }
try { $payload = $raw | ConvertFrom-Json } catch { Complete-Allow }
if ($payload -isnot [System.Management.Automation.PSCustomObject]) { Complete-Allow }

$call = $payload.toolCall
if ($call) { $Client = 'antigravity' }
$command = @($payload.tool_input.command, $payload.tool_input.CommandLine, $call.args.CommandLine, $call.args.command) |
    Where-Object { $_ -is [string] -and $_ } | Select-Object -First 1
if (-not $command -or $command -notmatch 'git|cp|copy') { Complete-Allow }

if ($command.Length -gt $maxLength) {
    Write-Bytes ([Console]::OpenStandardError()) 'pre-tool-guard: comando grande demais; nao verificado.'
    Complete-Allow
}

# No Windows o run_command do Antigravity usa cmd e o run_shell_command do Gemini CLI usa PowerShell:
# \ e literal. Nos demais sistemas os dois usam sh/bash. A barra do sistema vale mesmo sem $env:OS,
# que o cliente pode filtrar do ambiente do hook.
$windows = $env:OS -ceq 'Windows_NT' -or [System.IO.Path]::DirectorySeparatorChar -eq [char]92
$mode = if ($payload.tool_name -ceq 'PowerShell' -or ($payload.tool_name -ceq 'run_shell_command' -and $windows) -or
    ($call -and $env:OS -ceq 'Windows_NT')) { 'ps' } else { 'sh' }
Test-Text $command $mode
# Aspas abertas em modo sh costumam ser PowerShell ("C:\pasta\"): tenta de novo como ps.
if (-not $script:R -and $script:Open -and $mode -ceq 'sh') { Test-Text $command 'ps' }

$msg = switch ($script:R) {
    'copy' { 'Bloqueado por Governan\u00e7a: \u00c9 proibido sincronizar por c\u00f3pia manual. Utilize ''c2f manager:update-all'' (sistema) ou ''c2f project:deploy <id>'' (projeto).' }
    'add' { 'Bloqueado por Governan\u00e7a: \u00c9 proibido ''git add -A'', ''git add .'' ou equivalente. Utilize ''git add <caminhos-especificos>''.' }
    'commit' { 'Bloqueado por Governan\u00e7a: \u00c9 proibido ''git commit -a'' ou equivalente. Utilize ''git add <caminhos-especificos>'' e depois ''git commit''.' }
}
if (-not $msg) { Complete-Allow }
$msg = [regex]::Unescape($msg)
Write-Bytes ([Console]::OpenStandardError()) $msg
if ($Client -ceq 'antigravity') {
    Write-Bytes ([Console]::OpenStandardOutput()) "{`"decision`":`"deny`",`"reason`":`"$msg`"}"
    exit 0
}
Write-Bytes ([Console]::OpenStandardOutput()) "{`"hookSpecificOutput`":{`"hookEventName`":`"PreToolUse`",`"permissionDecision`":`"deny`",`"permissionDecisionReason`":`"$msg`"}}"
exit 2
