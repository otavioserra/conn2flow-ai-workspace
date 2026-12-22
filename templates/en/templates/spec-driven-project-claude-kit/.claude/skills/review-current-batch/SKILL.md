---
name: review-current-batch
description: "READ BEFORE submitting a batch for human approval or opening a pull request. Requires review of functional defects, regressions, specification drift and missing validation."
user-invocable: true
---

# Current batch review

# ⚡ MANDATORY TRIGGER
- **TRIGGER**: Perform rigorous findings-first review of the code batch implemented before final validation or delivery to the User.
- **SKIP ONLY IF**: During the initial draft phase while the code is still actively entering.
- **CONSEQUENCE OF IGNORING**: Submission of lots with obvious bugs, violation of style conventions and accumulation of technical debt.

---

Review the current batch in endings-first mode.

## Default focus

1. functional bug
2. regression
3. spec drift
4. batch drift
5. validation missing

## Expected format

1. findings first, from the most severe to the least severe
2. Questions or premises below
3. summary only last

## Financial review (FEAT-020)

Mandatory before the commit when the batch touches payment, coupon, subscription, renewal, refund or webhook. The reviewer is independent from the implementer; record the result in the review form.

- [ ] Tests execute the behavior with simulated inputs and assert amounts, final state and side effects; rerun them.
- [ ] A webhook replay produces a single effect.
- [ ] Per-installation isolation: the idempotency key includes the installation and the account/gateway (FB-018).
- [ ] Renewal keeps the plan; only an explicit upgrade/downgrade switches the plan.
- [ ] Cancellation persists and a late webhook neither reactivates nor charges.
- [ ] Coupon: single consumption on confirmed payment, no discount from a cancelled coupon, refund according to the rule.
- [ ] Currency and rounding: minor unit per currency and a total equal to the amount sent to the gateway.
- [ ] No real payment, refund or webhook; only doubles or an authorized sandbox.

Calibration cases:

- **NEGATIVE**: text-only test (`strpos`/`substr_count` over the webhook code), even when green → `RECOMMEND-REVISION`.
- **NEGATIVE**: a renewal that switches the customer's plan (Pro becomes Basic on the renewal webhook) → `RECOMMEND-REVISION`.
- **NEGATIVE**: a cancelled coupon still applied to the charge → `RECOMMEND-REVISION`.
- **POSITIVE (control)**: the gateway double executes the route, delivers the same event twice and asserts plan, period, amount in the minor unit, coupon usage and a single effect → financial section approved; the other sections still apply.

## Additional focus of this round

$ARGUMENTS
