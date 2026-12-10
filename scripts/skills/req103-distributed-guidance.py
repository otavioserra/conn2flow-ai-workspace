"""REQ-103: reviewed universal guidance and private satellite additions."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def append(path, text):
    old = path.read_bytes()
    eol = "\r\n" if b"\r\n" in old else "\n"
    content = old.decode("utf-8-sig").replace("\r\n", "\n")
    if text.splitlines()[0] not in content:
        path.write_bytes((content.rstrip() + "\n\n" + text + "\n").replace("\n", eol).encode("utf-8"))


PT_HOOK = """## AJAX de módulo empacotado chamado por tela do Core

O filtro `gestor.roteador.paginas` é registrado em `hooks.filters.gestor[\"roteador.paginas\"]`, com controlador em `hooks.controllers.gestor`. No Core, `gestor/gestor.php` chama `hook_apply_filters('gestor', 'roteador.paginas', $paginas)` antes do despacho, com autorização Central antes e depois do filtro.
Para ação AJAX de módulo empacotado originada numa tela do Core, filtre somente a requisição AJAX e a opção explicitamente pertencentes ao módulo; retorne `$paginas` intacto nos demais casos. Ajuste o destino no registro de página para o módulo responsável, preservando os campos e o envelope esperados pelo roteador. Não reescreva todas as páginas nem despache por `include` direto.
Não basta trocar o módulo no POST: o despacho usa a página resolvida. Preserve sessão, permissões e CSRF; no módulo use `interface_ajax_iniciar()`/`interface_ajax_finalizar()` e `$_GESTOR['ajax-json']`, conforme `c2f-javascript-ajax`. Em pacote distribuído, declare também as operações permitidas no catálogo privado. Valide resposta da ação e chamadas alheias sem alteração; um 403 sem token CSRF válido não testa autorização do módulo.
"""
EN_HOOK = """## Packaged-module AJAX called from a Core screen

Register the `gestor.roteador.paginas` filter in `hooks.filters.gestor[\"roteador.paginas\"]`, with its controller in `hooks.controllers.gestor`. In Core, `gestor/gestor.php` calls `hook_apply_filters('gestor', 'roteador.paginas', $paginas)` before dispatch, with Central authorization both before and after the filter.
For packaged-module AJAX originating on a Core screen, filter only the AJAX request and option explicitly owned by that module; return `$paginas` unchanged otherwise. Adjust the page record destination to its responsible module, preserving fields and the router's expected envelope. Never rewrite every page or dispatch through a direct `include`.
Changing the POST module alone is insufficient: dispatch uses the resolved page. Preserve session, permissions and CSRF; the module uses `interface_ajax_iniciar()`/`interface_ajax_finalizar()` and `$_GESTOR['ajax-json']`, per `c2f-javascript-ajax`. Distributed packages also declare allowed operations in their private catalog. Validate the actual action response and unchanged unrelated requests; a 403 without a valid CSRF token does not test module authorization.
"""
PT_AI = """## Modos em módulos e empacotamento

Declare `resources.<idioma>.ai_modes` no `<modulo>.json`, com `id`, `name`, `target` do módulo e `default` quando aplicável; o conteúdo editável vive em `resources/<idioma>/ai_modes/<id>/<id>.md`. Confira o esquema real do módulo e compile pelo Sistema de Recursos (não faça INSERT isolado).
Quando houver empacotador distribuído, inclua os IDs em `distributed.execution.ai_modes` e valide em cada idioma os metadados e arquivos `.md` na cópia de execução e no recurso compilado. O modo precisa existir no destino que executa a chamada; presença apenas no painel Central não prova propagação. As permissões e a segurança fixa dos oito pilares continuam no código. A receita específica do overlay pertence à skill privada do projeto.
"""
EN_AI = """## Module modes and packaging

Declare `resources.<language>.ai_modes` in `<module>.json`, with `id`, `name`, the module `target` and `default` where applicable; editable content lives in `resources/<language>/ai_modes/<id>/<id>.md`. Check the actual module schema and compile through the Resource System (never use an isolated INSERT).
For distributed packaging include IDs in `distributed.execution.ai_modes` and validate metadata and `.md` files in every language, both in the execution copy and compiled resources. The mode must exist at the destination executing the call; presence only in the Central panel does not prove propagation. Permissions and the eight pillars' fixed security remain in code. Project overlay recipes belong in the private project skill.
"""
for skill, pt, en in (("c2f-hooks-system", PT_HOOK, EN_HOOK), ("c2f-ai-features", PT_AI, EN_AI)):
    append(ROOT / ".gemini/skills" / skill / "SKILL.md", pt)
    for path in (ROOT / "templates/en/templates").glob(f"*/*/skills/{skill}/SKILL.md"):
        append(path, en)

PRIVATE = """## REQ-103 — Cinco gates de módulos distribuídos

1. **`ai_modes`**: declare metadados `resources.<idioma>.ai_modes` no JSON do módulo e o texto em `resources/<idioma>/ai_modes/<id>/<id>.md`; inclua IDs em `distributed.execution.ai_modes`. `devops/distributed/execution.py` inclui esse tipo em `RECURSOS_COM_PASTA` e transporta metadados e arquivos em cada idioma. Rode `build.py`, confira os `.md` e metadados em `gestor-distribuido/`, compile recursos pelo pipeline apropriado e confira o modo no destino executor. Não basta tê-lo no Central.
2. **AJAX de módulo empacotado a partir de tela do Core**: registre filtro `gestor.roteador.paginas` em `hooks.filters.gestor[\"roteador.paginas\"]`, com `hooks.controllers.gestor`. Reconheça somente AJAX e opções do módulo e ajuste o módulo do registro em `$paginas`, devolvendo as demais páginas intactas. O Core autoriza antes e depois do filtro; mantenha CSRF/permissões e envelope de `interface_ajax_iniciar()`/`interface_ajax_finalizar()`. Declare também `ajax`/`forms` em `devops/distributed/operations.json`, inclusive ação multiplexada. Trocar apenas o módulo no POST ou incluir PHP diretamente não resolve o despacho.
3. **Central sem iframe**: abra a rota administrativa real do módulo diretamente no Central com usuário autorizado, sem contexto de tenant. Execute leitura e escrita, verifique resposta AJAX/console e confirme no banco correto o efeito esperado; negue ação com token CSRF válido e perfil sem a permissão. Depois valide separadamente o mesmo fluxo pelo iframe de tenant, com registros reais e evidência de isolamento. Um iframe funcionando não valida o Central e lista vazia não prova acesso.
4. **Choques em cada overlay**: em toda execução do overlay no Lab e em toda atualização da frota, leia o recibo e detalhes de `choques` (incluindo preservados/retirados), identifique arquivos e donos e registre a decisão. Saída zero não prova aplicação integral. Preserve choques pendentes; nunca confirme retirada ou sobrescreva edição do tenant sem autorização DEC-136. Confira novamente após a correção e nova execução.
5. **Limite de `build.py`**: a detecção de recurso atrasado cobre HTML atrasado, não CSS de componente. `build.py --check` sozinho não prova CSS atual. Se alterar CSS de componente, confira a origem, compile explicitamente pelo pipeline do projeto adequado e valide CSS compilado/servido no Central e tenant; incremente o metadado de versão aplicável. Este lote de skills é Categoria B e não executa esses deploys.

Atualização da LRN-001: a entrega do overlay foi corrigida pela LRN-002; `project:deploy` leva `gestor/project/distributed-overlay.zip` após `build.py`. Preserve ambas como histórico, sem repetir a orientação antiga como regra vigente.
"""
site = ROOT.parent / "conn2flow-site"
source = site / ".claude/skills/conn2flow-site-modulo-distribuido/SKILL.md"
append(source, PRIVATE)
for kit in (".gemini", ".codex", ".cursor", ".github"):
    skills = site / kit / "skills"
    if skills.is_dir():
        destination = skills / "conn2flow-site-modulo-distribuido/SKILL.md"
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(source.read_bytes())
print("REQ-103 universal PT/EN and private guidance authored")
