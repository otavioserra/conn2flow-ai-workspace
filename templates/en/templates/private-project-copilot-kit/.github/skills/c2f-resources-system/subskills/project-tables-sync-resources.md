# Synchronize project tables through the Resource System

## New Core or module table

Create the schema through a migration and register the block below in `tables_config.json` under `tabelas.minha_tabela` or as `tabela` in the module manifest. Use the real column names and the fields supported by the schema. This example sets `resources_dir`, so its metadata file is `resources/<lang>/minha_tabela/minha_tabela.json` under the owner's resource root.

```json
{
  "nome": "minha_tabela",
  "id": "id",
  "id_numerico": "id_minha_tabela",
  "config": {
    "strategy": "natural_key",
    "natural_key_columns": [
      "language",
      "id"
    ],
    "sync_resources": true,
    "resources_dir": "minha_tabela",
    "metadata_file": "minha_tabela.json",
    "field_types": {
      "html": "file:html",
      "css": "file:css",
      "conteudo": "file:md",
      "config": "json"
    }
  }
}
```

`field_types` accepts `json` for serializing objects and arrays and `file:<ext>` for reading files such as HTML, CSS and Markdown. Put physical files under `<resources_dir>/<id>/<id>.<ext>` in the language directory. Compilation generates `[PascalCase]Data.json`, for example `MinhaTabelaData.json`.

## Core module tables seeded by a project

1. Register the five portal tables in `gestor/resources/project_tables_config.json`. Adapt the selection to the project and check the module migrations and manifests.
2. Create each `metadata_file` as a JSON array of records in `gestor/resources/<lang>/`. Use the logical IDs and actual schema of each table. With global scope and no explicit `resources_dir`, the JSON file sits directly under the language directory. For `file:html`, put the HTML in `resources/<lang>/<table>/<id>/<id>.html`. For `publisher_pages`, use the `page_id` for the directory and file stem. The same path with a `.css` extension applies to `file:css`. Use `json` for structured fields such as `fields_schema` and `fields_values`.
3. Compile and apply the data through the authorized pipeline (`c2f project:deploy <id>`), as described in Rule #6 of `c2f-project-pipeline-and-tasks`. The pipeline calls the resource compiler with `--project-path`, which selects `project_tables_config.json`. Inspect the five generated `*Data.json` files and their keys by language.

```json
{
  "tabelas": {
    "menus": {
      "nome": "menus",
      "id": "id",
      "id_numerico": "id_menus",
      "config": {
        "strategy": "natural_key",
        "natural_key_columns": [
          "language",
          "id"
        ],
        "sync_resources": true,
        "scope": "global",
        "metadata_file": "menus.json",
        "field_types": {
          "html": "file:html",
          "css": "file:css",
          "fields_schema": "json"
        },
        "preserve_on_user_modified": [],
        "insert_only": false
      }
    },
    "publisher": {
      "nome": "publisher",
      "id": "id",
      "id_numerico": "id_publisher",
      "config": {
        "strategy": "natural_key",
        "natural_key_columns": [
          "language",
          "id"
        ],
        "sync_resources": true,
        "scope": "global",
        "metadata_file": "publisher.json",
        "field_types": {
          "fields_schema": "json"
        },
        "preserve_on_user_modified": [],
        "insert_only": false
      }
    },
    "publisher_pages": {
      "nome": "publisher_pages",
      "id": "page_id",
      "id_numerico": "id_publisher_pages",
      "config": {
        "strategy": "natural_key",
        "natural_key_columns": [
          "language",
          "page_id"
        ],
        "sync_resources": true,
        "scope": "global",
        "metadata_file": "publisher-pages.json",
        "field_types": {
          "fields_values": "json",
          "html_template": "file:html"
        },
        "preserve_on_user_modified": [],
        "insert_only": false
      }
    },
    "publisher_highlights": {
      "nome": "publisher_highlights",
      "id": "id",
      "id_numerico": "id_publisher_highlights",
      "config": {
        "strategy": "natural_key",
        "natural_key_columns": [
          "language",
          "id"
        ],
        "sync_resources": true,
        "scope": "global",
        "metadata_file": "publisher-highlights.json",
        "field_types": {
          "html": "file:html",
          "css": "file:css",
          "fields_schema": "json"
        },
        "preserve_on_user_modified": [],
        "insert_only": false
      }
    },
    "publisher_index": {
      "nome": "publisher_index",
      "id": "id",
      "id_numerico": "id_publisher_index",
      "config": {
        "strategy": "natural_key",
        "natural_key_columns": [
          "language",
          "id"
        ],
        "sync_resources": true,
        "scope": "global",
        "metadata_file": "publisher-index.json",
        "field_types": {
          "html": "file:html",
          "css": "file:css",
          "fields_schema": "json"
        },
        "preserve_on_user_modified": [],
        "insert_only": false
      }
    }
  }
}
```

## Publications

Add the page to `resources/<lang>/pages.json` with `publisher_id` pointing to the `id` of a publisher already seeded in the same language. Its own HTML goes in `resources/<lang>/pages/<id>/<id>.html`. Example from `conn2flow-site/gestor/resources/pt-br/pages.json` with generated metadata omitted:

```json
[
  {
    "name": "Como escrever e publicar a documentação",
    "id": "docs-guides-documentation",
    "layout": "layout-conn2flow-site",
    "path": "docs/guides/documentation/",
    "type": "page",
    "framework_css": "tailwindcss",
    "without_permission": true,
    "module": "documentation",
    "publisher_id": "docs-guides",
    "version": "1.16"
  }
]
```

In `publisher-pages.json`, set `page_id` to the same `id` as in `pages.json` and keep `publisher_id` consistent. Use the publisher's declared field IDs and include all required values. Short example:

```json
[
  {
    "page_id": "docs-guides-documentation",
    "publisher_id": "docs-guides",
    "fields_values": [
      {
        "id": "titulo",
        "value": "Como escrever e publicar a documentação"
      }
    ]
  }
]
```

New publications seeded through `pages.json` get the deployment date. For highlights and indexes, use `rule: manual` and list the IDs in `selected_items` in editorial order. Example `fields_schema`:

```json
{
  "rule": "manual",
  "selected_items": [
    "artigo-01",
    "artigo-02"
  ]
}
```

Local references: `conn2flow-site/gestor/resources/` (publishers, menus, publications and indexes), `website-conn2flow/gestor/resources/` (highlights and manual curation) and `conn2flow/gestor/controladores/agents/arquitetura/atualizacao-dados-recursos.php` (`coletarConfigsTabelas`, `lerMetadadosDinamicos` and `processarRegistroDinamico`).
