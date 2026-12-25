# 🧩 Specialized Context: Gestor Module Development (CRUD V2)

When working in the `gestor/modulos/` directory, you are handling Conn2Flow's administrative controller and business logic layer.

## ⛔ Inviolable Module Rules
1. **CRUD V2 Architecture (`interface.php`)**:
   - Every standard administrative module must follow the canonical V2 scaffold based on `modulos-grupos` (`c2f-module-crud-scaffolding`).
   - List, add and edit screens use the `interface.php` library (`interface_tabela()`, `interface_formulario()`).
2. **Strict Prohibition of Hardcoded Strings (`variables.json`)**:
   - **NEVER** insert text, error messages, warning alerts or labels directly in PHP, HTML or JavaScript (`c2f-variables-system`).
   - All text must be registered in the module's `variables.json` (or `gestor/resources/<language>/variaveis/`) and referenced through `gestor_variaveis()` or `__t()`.
3. **CSRF Protection and AJAX Requests**:
   - Forms use Gestor security tokens (`_gestor-atualizar`, `_gestor-registro-id`).
   - AJAX requests with Vanilla Fetch must include `ajax: 'sim'` in the payload to avoid the `403 Forbidden` error (`c2f-javascript-ajax`).
4. **Sanitization and Security**:
   - Validate data types, numeric parameters with `banco_escape_field()` and uploads with `c2f-javascript-ajax`.
