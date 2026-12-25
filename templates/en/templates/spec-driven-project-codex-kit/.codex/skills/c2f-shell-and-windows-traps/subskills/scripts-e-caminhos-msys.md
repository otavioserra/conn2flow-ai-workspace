# Scripts and paths in Git Bash (MSYS2) — recipes (Traps 3, 4, 10, 11 and 12)

Subskill of `c2f-shell-and-windows-traps`. Read it before generating or transforming files with a script, writing backslashes in a heredoc, searching a repository recursively on Windows or rewriting a PHP module JSON. The critical rules are also in the parent skill.

## 3. Python heredocs and escape sequences

**Problem**: When generating files with HTML/CSS/JS content using regular triple-quoted strings in Python, `\b` (word boundary in regex) becomes the backspace control byte (`0x08`). `\s` (whitespace) is not a valid escape: it stays literal and raises a `SyntaxWarning`.

**Mandatory solution**: Use raw strings (`r"""..."""`) or build characters with `chr(92)` (backslash):
```python
# ❌ WRONG — \b becomes byte 0x08
content = """
  const re = /\bfoo\s/;
"""

# ✅ RIGHT — a raw string preserves literals
content = r"""
  const re = /\bfoo\s/;
"""
```

## 4. Asserts that fail silently in intermediate scripts

**Problem**: Asserts in transformation scripts (Python, Node) that fail silently leave output files corrupted in half. The script continues to run after the assert fails, generating partial data.

**Mandatory solution**:
1. Use `set -e` in Bash scripts (exit on first error).
2. In Python, use `assert` with descriptive messages and check the result BEFORE saving to disk.
3. Validate output file after generation (size > 0, valid JSON/HTML structure).

```python
# ✅ Validar ANTES de gravar
result = transform(input_data)
assert result is not None, f"Transform failed for {input_file}"
assert len(result) > 100, f"Result suspiciously small: {len(result)} bytes"

with open(output_file, 'w') as f:
    f.write(result)
```

## 10. Double backslash reduced to one in Git Bash (MSYS2)

**Problem**: `\\` can reach the file as `\`, without an error, and corrupt Windows paths, regular expressions and PHP code. The cause is not the heredoc with a quoted delimiter, which writes every byte as is. Measured with `od -An -c` in Git Bash 5.2 on Windows 11:

| How the command reaches Bash | `\\` becomes | Note |
| --- | --- | --- |
| `<<'EOF'` in a `.sh` file or in a script sent through standard input | `\\` | Single, double and end-of-line backslashes stay intact |
| `<<EOF` without quotes | `\` | `\` at the end of a line joins the next line; `$` and backticks are expanded |
| Double-quoted `bash -c "..."` typed in a POSIX shell | `\` | The double quotes reduce it before the heredoc |
| `bash.exe -c <command>` started by a Windows program (Node, Python, PowerShell) | `\` | The reduction happens while passing the argument and affects even `<<'EOF'` and `printf` |

The agent's terminal tool can fall into any of these rows, depending on the client and version. Test it before relying on it:

```bash
cat <<'EOF' | od -An -c
a\\b
EOF
# a \ \ b → preserved; a \ b → the layer that sent the command reduced it
```

**Mandatory solution**:
1. **Content with backslashes**: write the file with the client's file-writing tool and then execute it.
2. **If it must go through the shell**: use `<<'EOF'`, with a quoted delimiter, after the test above. From a Windows program, send the script through the standard input of `bash`, not through `-c`.
3. **Code immune to both situations**: `DIRECTORY_SEPARATOR` in PHP and `chr(92)` in Python:
```php
// ✅ RIGHT — no backslash in the source code
$caminho = 'C:' . DIRECTORY_SEPARATOR . 'Users' . DIRECTORY_SEPARATOR . 'usuario';
```
4. **Check the written bytes** with `od -An -c file`.

> [!WARNING]
> Do not double the backslashes to compensate, not even with `printf` or `sed`: `printf '%s\n' 'C:\\\\Users'` writes four backslashes where there is no reduction and two where there is. The result then depends on who sent the command.

## 11. `grep -rn` timeouts and hangs at the repository root on Windows

**Problem**: Running `grep -rn` (recursive search) from the root of a repository in Windows/Git Bash can cause:
- **Timeout** by `node_modules/`, `.git/`, `vendor/` and other heavy directories.
- Terminal **Lock complete** when file volume exceeds MSYS2 I/O limits.
- **Excessive memory consumption** with undrained output buffers.

**Mandatory solution**:
1. **Always delete heavy directories** with `--exclude-dir`:
```bash
# ✅ CORRETO — exclui diretórios que causam timeout
grep -rn 'padrão' --exclude-dir={node_modules,.git,vendor,dist,build} .
```

2. **Limit depth and scope**:
```bash
# ✅ CORRETO — buscar em diretório específico
grep -rn 'padrão' src/
grep -rn 'padrão' modulos/meu-modulo/
```

3. **Use optimized alternatives** when available:
```bash
# ✅ ripgrep (rg) respeita .gitignore automaticamente
rg 'padrão' .

# ✅ findstr no PowerShell (nativo Windows)
Get-ChildItem -Recurse -Include *.php | Select-String 'padrão'
```

4. **Defensive Timeout** for automated scripts:
```bash
# ✅ Limitar tempo de execução
timeout 30 grep -rn 'padrão' --exclude-dir={node_modules,.git,vendor} .
```

> [!CAUTION]
> NEVER run `grep -rn` at the root of repositories with large `node_modules` or `.git`. On Windows, MSYS2 does not have auto kill per timeout — the process can stop indefinitely.

## 12. Python `json.dumps()` drops the `\/` escapes of PHP module JSON

**Problem**: PHP serializes JSON modules with escaping by default (`"products\/add\/"`). The `json.dumps()` of Python **does not produce** escaping bar (`"products/add/"`), causing massive noises in Git diff — all lines with paths appear as changed, even without semantic modification.

**Mandatory solution**:
1. **Detect** if the original file contains `\/` before rewrite.
2. **Restore** or escaping after `json.dumps()`:
```python
import json

with open(json_path, 'r', encoding='utf-8') as f:
    original = f.read()
    data = json.loads(original)

# Após modificações...
output = json.dumps(data, indent=4, ensure_ascii=False)

# Restaurar escape de barra nativo do PHP
if '\\/' in original:
    output = output.replace('/', '\\/')

with open(json_path, 'w', encoding='utf-8', newline='') as f:
    f.write(output)
```

3. **Always use `ensure_ascii=False`** to preserve accents and UTF-8 characters.
4. **Preserve native line endings** (LF vs CRLF) from the original file.

> [!WARNING]
> The impact is **aesthetic but destructive for the workflow**: hundreds of lines changed in diff make it difficult to review the Quality Auditor and hide real changes in noise.
