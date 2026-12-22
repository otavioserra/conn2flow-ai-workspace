"""Fixture descartável da FEAT-020/028, sem gateway nem dinheiro real.

Parte 1: um teste de fachada (busca no código-fonte) aprova a implementação com bug; o teste
comportamental a recusa (NEGATIVOS) e aprova a implementação correta (CONTROLE POSITIVO).
Parte 2: a regra de composição de blocos aplicada a 4, 8 e 9 itens e a um bloco financeiro pequeno.
"""
import hashlib
import inspect
from decimal import ROUND_HALF_UP, Decimal


# ---------- Parte 1: implementações sob teste ----------
class Store:
    def __init__(self, installation):
        self.installation = installation
        self.subscription = {"plan": "pro", "period_end": "2026-12-31", "status": "active"}
        self.coupons = {"BEMVINDO10": {"status": "active", "percent": 10, "uses": 0}}
        self.events, self.notifications, self.charges = set(), [], []


def buggy_webhook(store, event):
    # renewal / coupon handled (texto que o teste de fachada procura)
    if event["type"] == "subscription.renewed":
        store.subscription["plan"] = event["price_plan"]  # BUG: renovação troca o plano
        store.subscription["period_end"] = event["period_end"]
    store.notifications.append(event["id"])  # BUG: sem idempotência


def buggy_charge(store, amount, currency, coupon=None):
    # coupon cancelled check (texto que o teste de fachada procura)
    if coupon:
        amount = amount * (100 - store.coupons[coupon]["percent"]) / 100  # BUG: ignora status
    store.charges.append((amount, currency))
    return amount


def good_webhook(store, event):
    if event["id"] in store.events:
        return  # repetição: um único efeito
    store.events.add(event["id"])
    if event["type"] == "subscription.renewed":
        store.subscription["period_end"] = event["period_end"]  # só o período avança
    elif event["type"] == "subscription.plan_changed":
        store.subscription["plan"] = event["new_plan"]
    store.notifications.append(event["id"])


MINOR = {"BRL": 2, "USD": 2, "JPY": 0}


def good_charge(store, amount, currency, coupon=None):
    value = Decimal(str(amount))
    if coupon and store.coupons[coupon]["status"] == "active":
        value = value * (100 - store.coupons[coupon]["percent"]) / 100
        store.coupons[coupon]["uses"] += 1
    minor = int((value * (10 ** MINOR[currency])).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    store.charges.append((minor, currency))
    return minor


def idempotency_key(store, reference, gateway, account, amount, currency):
    raw = f"{store.installation}|{gateway}|{account}|{reference}|{amount}|{currency}"
    return "sub-" + hashlib.sha256(raw.encode()).hexdigest()[:16]


# ---------- testes ----------
def facade_test(webhook, charge):
    """Teste de fachada: só procura trechos no código-fonte."""
    source = inspect.getsource(webhook) + inspect.getsource(charge)
    return all(term in source for term in ("renewal", "coupon", "cancelled")) or "renewed" in source


def behavioral_tests(webhook, charge):
    results = {}
    s = Store("https://central.local/")
    renewal = {"id": "evt_1", "type": "subscription.renewed", "price_plan": "basic", "period_end": "2027-01-31"}
    webhook(s, renewal)
    results["renovação mantém o plano"] = s.subscription == {"plan": "pro", "period_end": "2027-01-31", "status": "active"}
    webhook(s, renewal)
    results["repetição de webhook: um efeito"] = s.notifications == ["evt_1"]
    s.coupons["BEMVINDO10"]["status"] = "cancelled"
    charged = charge(s, 100, "BRL", "BEMVINDO10")
    results["cupom cancelado sem desconto"] = charged in (10000, 100)  # menor unidade ou valor cheio
    return results


def positive_only_tests():
    s, t = Store("https://central.local/"), Store("https://tenant.local/")
    args = ("SUB-1:primary", "stripe", "acct_sandbox", 10, "BRL")
    a, b, b2 = idempotency_key(s, *args), idempotency_key(t, *args), idempotency_key(t, *args)
    s.coupons["BEMVINDO10"]["status"] = "active"
    paid = good_charge(s, "10.005", "BRL")
    yen = good_charge(s, 1500, "JPY", "BEMVINDO10")
    return {
        "isolamento por instalação": a != b and b == b2,
        "arredondamento BRL meio centavo → 1001": paid == 1001,
        "JPY sem casas e cupom consumido uma vez": yen == 1350 and s.coupons["BEMVINDO10"]["uses"] == 1,
    }


def verdict(name, webhook, charge, extra=None):
    facade = facade_test(webhook, charge)
    behavior = behavioral_tests(webhook, charge)
    behavior.update(extra or {})
    ok = all(behavior.values())
    print(f"{name}: fachada={'PASS' if facade else 'FAIL'}; comportamento:")
    for check, passed in behavior.items():
        print(f"    {'PASS' if passed else 'FAIL'}  {check}")
    print(f"  parecer financeiro: {'APROVADO (controle positivo)' if ok else 'RECOMMEND-REVISION'}")
    return facade, ok


# ---------- Parte 2: composição de blocos ----------
def plan_blocks(items):
    """items: lista de (repo, nome, financeiro). Referência 6–8 sem mínimo; >8 avisa e quebra; financeiro isolado."""
    out = {}
    for repo in sorted({r for r, _, _ in items}):
        mine = [(n, f) for r, n, f in items if r == repo]
        financial = [n for n, f in mine if f]
        common = [n for n, f in mine if not f]
        warning = len(mine) > 8
        blocks = [common[i:i + 5] for i in range(0, len(common), 5)] if len(common) > 8 else ([common] if common else [])
        if financial:
            blocks.append(financial)
        out[repo] = {"itens": len(mine), "aviso_acima_de_8": warning, "blocos": [len(b) for b in blocks],
                     "bloco_financeiro_separado": bool(financial)}
    return out


if __name__ == "__main__":
    print("== FEAT-020: revisão financeira ==")
    f_bug, ok_bug = verdict("IMPLEMENTAÇÃO COM BUG (renovação troca plano; cupom cancelado aplicado)", buggy_webhook, buggy_charge)
    f_ok, ok_ok = verdict("IMPLEMENTAÇÃO CORRETA", good_webhook, good_charge, positive_only_tests())
    assert f_bug and not ok_bug, "o negativo deve passar na fachada e falhar no comportamento"
    assert ok_ok, "o controle positivo deve passar"
    print("\n== FEAT-028: composição de blocos ==")
    cases = {
        "4 itens": [("site", f"i{i}", False) for i in range(4)],
        "8 itens": [("site", f"i{i}", False) for i in range(8)],
        "9 itens": [("site", f"i{i}", False) for i in range(9)],
        "3 itens, 1 de cupom": [("site", "i0", False), ("site", "i1", False), ("site", "cupom", True)],
    }
    expected = {"4 itens": (False, [4]), "8 itens": (False, [8]), "9 itens": (True, [5, 4]),
                "3 itens, 1 de cupom": (False, [2, 1])}
    for label, items in cases.items():
        plan = plan_blocks(items)["site"]
        assert (plan["aviso_acima_de_8"], plan["blocos"]) == expected[label], (label, plan)
        print(f"  {label}: {plan}")
    print("\nTODAS AS ASSERÇÕES CONFERIDAS")
