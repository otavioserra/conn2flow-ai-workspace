# Interface V2 CRUD Module and Security Standards

## 1. CRUD V2 Scaffold Architecture
- Every administrative module lives in `gestor/modulos/<module>/`.
- The module consists of the controller `<module>.php`, the configuration `<module>.json`, and templates in `resources/<language>/templates/<module>/`.

## 2. Mandatory `variables.json` File
- Hardcoding visible strings in PHP or HTML code is strictly forbidden.
- All messages, field labels, titles and tooltips must be declared in the module's `variables.json` and referenced through `gestor_variaveis()`.

## 3. CSRF Protection and AJAX Calls
- Gestor forms are `multipart/form-data` and require these hidden fields:
  * `_gestor-atualizar`: Signals a valid submission;
  * `_gestor-registro-id`: Identifies the target record;
  * `ajax`: `sim` for asynchronous requests;
  * `_gestor-token`: CSRF token required for server-side validation.

## 4. Access Control and Permissions
- Check permissions in every operation with `gestor_acesso(<module>, <operation>)`.

## 5. Two-Level `HTML_SANITIZE` Rule
- **Public Level**: Strict sanitization against XSS for submissions from unauthenticated users.
- **Administrative Level / Live Editor / Agents**: 100% bypass for authenticated admin users, preserving widget markers (`<!-- widget:id -->`), authorized scripts and intact Tailwind markup.
