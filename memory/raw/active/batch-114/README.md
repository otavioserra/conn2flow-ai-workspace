# BATCH-114 · Frente B · evidências executáveis (FEAT-020 / FEAT-028)

Evidência da REQ-112. Nenhum gateway, credencial ou dinheiro real é usado. Execute a partir da raiz da matriz.

## `financial_fixture.py`

Compara um teste de fachada (busca no código-fonte) com testes comportamentais e aplica a regra de composição de blocos.

```sh
python -I -X utf8 memory/raw/active/batch-114/financial_fixture.py
```

Saída esperada, com código 0:

- Implementação com bug (renovação troca o plano, cupom cancelado aplicado, sem idempotência): `fachada=PASS`, três `FAIL` comportamentais e `RECOMMEND-REVISION` (casos negativos).
- Implementação correta: seis `PASS`, entre eles isolamento por instalação, BRL meio centavo → 1001 e JPY com cupom consumido uma vez, e `APROVADO (controle positivo)`.
- Blocos: 4 itens → `[4]` sem aviso; 8 → `[8]` sem aviso; 9 → aviso e `[5, 4]`; 3 itens com um de cupom → `[2, 1]` com bloco financeiro separado.
- Última linha: `TODAS AS ASSERÇÕES CONFERIDAS`.

## `mutation_eval.py`

Copia as 7 skills, as traduções EN e os cenários EVAL-026/027 para uma pasta temporária, que é apagada ao final. Remove as regras ancoradas e confirma que o `mdd eval` passa a falhar.

```sh
PYTHONIOENCODING=utf-8 python memory/raw/active/batch-114/mutation_eval.py .
```

Saída esperada, com código 0:

- `CONTROLE (cópia intacta)`: `exit 0`, `EVAL-PASS` e as duas avaliações em `PASS`.
- `MUTADA (regras removidas)`: `exit 1`, `EVAL-FAIL`. EVAL-026 tem 3 falhas: o negativo do cupom, o teste textual aprovado e, numa cópia EN, a linha `| Cancellation |` da matriz. EVAL-027 tem 3 falhas.

Limite: o `mdd eval` só confere texto (âncoras PT/EN). A prova do comportamento está em `financial_fixture.py`.
