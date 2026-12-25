# Scripts e caminhos no Git Bash (MSYS2) — receitas (Armadilhas 3, 4, 10, 11 e 12)

Subskill de `c2f-shell-and-windows-traps`. Leia antes de gerar ou transformar arquivos por script, escrever barras invertidas num heredoc, buscar recursivamente num repositório no Windows ou reescrever o JSON de um módulo PHP. As regras críticas também estão na skill-mãe.

## 3. Python Heredocs e Sequências de Escape

**Problema**: Ao gerar arquivos com conteúdo HTML/CSS/JS usando strings comuns de aspas triplas em Python, `\b` (word boundary em regex) vira o byte de controle backspace (`0x08`). `\s` (whitespace) não é escape válido: fica literal e gera `SyntaxWarning`.

**Solução Obrigatória**: Usar raw strings (`r"""..."""`) ou construir caracteres com `chr(92)` (backslash):
```python
# ❌ ERRADO — \b vira o byte 0x08
content = """
  const re = /\bfoo\s/;
"""

# ✅ CORRETO — raw string preserva literais
content = r"""
  const re = /\bfoo\s/;
"""
```

## 4. Asserts com Falha Silenciosa em Scripts Intermediários

**Problema**: Asserts em scripts de transformação (Python, Node) que falham silenciosamente deixam arquivos de saída corrompidos pela metade. O script continua executando após o assert falhar, gerando dados parciais.

**Solução Obrigatória**:
1. Usar `set -e` em scripts Bash (exit on first error).
2. Em Python, usar `assert` com mensagens descritivas e verificar o resultado ANTES de gravar no disco.
3. Validar o arquivo de saída após a geração (tamanho > 0, estrutura JSON/HTML válida).

```python
# ✅ Validar ANTES de gravar
result = transform(input_data)
assert result is not None, f"Transform failed for {input_file}"
assert len(result) > 100, f"Result suspiciously small: {len(result)} bytes"

with open(output_file, 'w') as f:
    f.write(result)
```

## 10. Barra invertida dupla reduzida a uma no Git Bash (MSYS2)

**Problema**: `\\` pode chegar ao arquivo como `\`, sem erro, e corromper caminhos Windows, expressões regulares e código PHP. A causa não é o heredoc com delimitador entre aspas, que grava cada byte como está. Medido com `od -An -c` no Git Bash 5.2 do Windows 11:

| Como o comando chega ao Bash | `\\` vira | Observação |
| --- | --- | --- |
| `<<'EOF'` num arquivo `.sh` ou num script enviado pela entrada padrão | `\\` | Barra simples, dupla e no fim da linha ficam intactas |
| `<<EOF` sem aspas | `\` | `\` no fim da linha emenda a linha seguinte; `$` e crase são expandidos |
| `bash -c "..."` entre aspas duplas, digitado num shell POSIX | `\` | As aspas duplas reduzem antes do heredoc |
| `bash.exe -c <comando>` iniciado por programa Windows (Node, Python, PowerShell) | `\` | A redução ocorre na passagem do argumento e atinge até `<<'EOF'` e `printf` |

A ferramenta de terminal do agente pode cair em qualquer uma dessas linhas, conforme o cliente e a versão. Teste antes de depender dela:

```bash
cat <<'EOF' | od -An -c
a\\b
EOF
# a \ \ b → preserva; a \ b → a camada que enviou o comando reduziu
```

**Solução Obrigatória**:
1. **Conteúdo com barra invertida**: grave o arquivo pela ferramenta de escrita do cliente e depois execute-o.
2. **Se precisar ser pelo shell**: use `<<'EOF'`, com aspas no delimitador, depois do teste acima. Num programa Windows, envie o script pela entrada padrão do `bash`, não por `-c`.
3. **Código imune às duas situações**: `DIRECTORY_SEPARATOR` em PHP e `chr(92)` em Python:
```php
// ✅ CORRETO — nenhuma barra invertida no código-fonte
$caminho = 'C:' . DIRECTORY_SEPARATOR . 'Users' . DIRECTORY_SEPARATOR . 'usuario';
```
4. **Confira os bytes gravados** com `od -An -c arquivo`.

> [!WARNING]
> Não dobre as barras para compensar, nem com `printf` ou `sed`: `printf '%s\n' 'C:\\\\Users'` grava quatro barras onde não há redução e duas onde há. O resultado passa a depender de quem enviou o comando.

## 11. Timeout e Travamento de `grep -rn` na Raiz de Repositórios no Windows

**Problema**: Executar `grep -rn` (busca recursiva) a partir da raiz de um repositório no Windows/Git Bash pode causar:
- **Timeout** por varredura de `node_modules/`, `.git/`, `vendor/` e outros diretórios pesados.
- **Travamento completo** do terminal quando o volume de arquivos excede limites de I/O do MSYS2.
- **Consumo excessivo de memória** com buffers de saída não drenados.

**Solução Obrigatória**:
1. **Sempre excluir diretórios pesados** com `--exclude-dir`:
```bash
# ✅ CORRETO — exclui diretórios que causam timeout
grep -rn 'padrão' --exclude-dir={node_modules,.git,vendor,dist,build} .
```

2. **Limitar a profundidade e escopo**:
```bash
# ✅ CORRETO — buscar em diretório específico
grep -rn 'padrão' src/
grep -rn 'padrão' modulos/meu-modulo/
```

3. **Usar alternativas otimizadas** quando disponíveis:
```bash
# ✅ ripgrep (rg) respeita .gitignore automaticamente
rg 'padrão' .

# ✅ findstr no PowerShell (nativo Windows)
Get-ChildItem -Recurse -Include *.php | Select-String 'padrão'
```

4. **Timeout defensivo** para scripts automatizados:
```bash
# ✅ Limitar tempo de execução
timeout 30 grep -rn 'padrão' --exclude-dir={node_modules,.git,vendor} .
```

> [!CAUTION]
> NUNCA execute `grep -rn` na raiz de repositórios com `node_modules` ou `.git` grandes. No Windows, o MSYS2 não tem kill automático por timeout — o processo pode travar indefinidamente.

## 12. Python `json.dumps()` Remove Escapes de Barra (`\/`) de JSON de Módulos PHP

**Problema**: O PHP serializa JSON de módulos com escape de barra por padrão (`"products\/add\/"`). O `json.dumps()` do Python **não produz** escape de barra (`"products/add/"`), causando ruídos massivos no Git diff — todas as linhas com caminhos aparecem como alteradas, mesmo sem modificação semântica.

**Solução Obrigatória**:
1. **Detectar** se o arquivo original contém `\/` antes de reescrever.
2. **Restaurar** o escape após `json.dumps()`:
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

3. **Sempre usar `ensure_ascii=False`** para preservar acentos e caracteres UTF-8.
4. **Preservar line endings nativas** (LF vs CRLF) do arquivo original.

> [!WARNING]
> O impacto é **estético mas destrutivo para o workflow**: centenas de linhas alteradas no diff dificultam a revisão do Auditor de Qualidade e escondem mudanças reais em meio ao ruído.
