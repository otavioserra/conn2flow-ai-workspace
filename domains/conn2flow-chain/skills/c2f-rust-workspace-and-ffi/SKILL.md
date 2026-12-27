---
name: c2f-rust-workspace-and-ffi
description: "LEIA ANTES de criar ou alterar crates, Cargo.toml, tipos de valor, unsafe ou a fronteira FFI (UniFFI, Tauri, WASM) da Conn2Flow Chain. Se não ler: ponto flutuante em saldo, estouro silencioso, resultado diferente entre plataformas e núcleo preso ao servidor."
user-invocable: false
---

# Workspace Rust e fronteira FFI

# ⚡ Gatilho Obrigatório
- **TRIGGER**: Criar ou mover crate, mudar dependência, lint ou perfil, escrever aritmética de valor, ou expor função para desktop, mobile ou WASM.
- **SKIP APENAS SE**: Mudança só em documentação, sem código nem manifesto.
- **CONSEQUÊNCIA DE IGNORAR**: Saldos divergentes entre plataformas e recibos que outra implementação recusa.

---

## Workspace

- Um único workspace, com `resolver`, versão, edição e lints definidos na raiz. Cada crate declara `[lints] workspace = true`.
- Dependência em um só sentido: tipos e recibos ← livro ← regras de PoVF ← nó e linha de comando. O núcleo nunca depende de rede, banco, runtime assíncrono ou FFI.
- `Cargo.lock` é versionado, e build e testes usam `--locked`. Dependência nova exige justificativa no lote; criptografia só de crate consolidado, nunca implementação própria.
- Lints mínimos da raiz:

```toml
[workspace.lints.rust]
unsafe_code = "forbid"

[workspace.lints.clippy]
arithmetic_side_effects = "deny"
float_arithmetic = "deny"

[profile.release]
overflow-checks = true
```

## Valores e determinismo

- **Proibido `f32` e `f64`** em saldo, preço, taxa, emissão, rateio ou quórum, inclusive em passo intermediário, teste e desserialização.
- Valor é inteiro na menor unidade do ativo, com a escala no tipo ou no nome (`amount_cents`). Não some ativos diferentes.
- Use `checked_*` e devolva erro em estouro. `wrapping_*` e `saturating_*` são proibidos em valor. Percentual é razão de inteiros; multiplique antes de dividir, em tipo mais largo.
- Arredondamento é regra do protocolo: fixe a direção e o destino do resto, e teste que a soma das partes é igual ao total.
- O mesmo dado de entrada produz os mesmos bytes em qualquer plataforma. Não use ordem de `HashMap`, fuso, locale, `usize` serializado ou relógio como entrada implícita; horário e aleatoriedade chegam por parâmetro.
- Entrada externa inválida devolve `Result`. `unwrap`, `expect` e `panic!` só para invariante já validada, com o motivo em comentário.

## `no_std`, desktop e mobile

- Tipos, codificação e verificação não fazem I/O e devem compilar com `#![no_std]` + `alloc`. Se um crate do núcleo precisar de `std`, registre o motivo no lote.
- A FFI fica em crate próprio e fino, que só converte tipos e chama o núcleo. Regra de negócio na FFI é proibida.
- O código gerado pelo UniFFI contém `unsafe`. Só esse crate pode ficar sem `forbid`, com lints próprios; o núcleo continua proibindo.
- A fronteira expõe tipos simples e erros tipados. `panic` não atravessa a FFI.
- Inteiro de 64 bits que passa por JSON ou JavaScript (Tauri, WASM) viaja como string decimal.
- Chave privada não atravessa a FFI: o aparelho assina pelo armazenamento seguro da plataforma ou por handle opaco. O aplicativo verifica recibos sem carregar o nó.

## Como testar

```bash
cargo fmt --all -- --check
cargo clippy --locked --all-targets -- -D warnings
cargo test --locked
```

- Se o crate se declara `no_std`, compile-o para um alvo sem `std` (por exemplo, `cargo build -p <crate> --no-default-features --target thumbv7em-none-eabi`). Passar no host não prova nada.
- Se a FFI mudou, gere os bindings Kotlin e Swift e confira o mesmo vetor oficial pela fronteira. Sem o ambiente mobile, registre o alvo como não verificado.
- Procure `f32` e `f64` no diff: os lints não acusam o tipo quando não há operação aritmética.
- Mantenha `CARGO_TARGET_DIR` fora de pasta sincronizada com a nuvem.
