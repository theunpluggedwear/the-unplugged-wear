# 0014 — 40% target margin floor for Qikink pricing

Status: Accepted

## Context

Qikink base costs were refreshed from the new price list in December 2026, and the listing now carries per-size costs (`sizePrices`) for rows whose sizes are priced differently. Selling prices are separate from cost: the importer only derives a draft retail price at first import, after which staff set prices. A margin report over 2,794 variants showed that, with an assumed ₹80 DTF print cost, 8 variants sit under 20% and 566 under 40%, and print rates are still unconfirmed.

## Decision

Use **40%** as the target margin floor when computing suggested prices.

- Suggested price = `(blank cost + ₹80 DTF) / (1 − 0.40)`, rounded up to a price ending in 99, minimum ₹299.
- 40% is a planning floor for the report, not an automatic repricing action. Changing a selling price stays a staff decision in admin.
- The report always shows the blank-only, ₹80 and ₹140 scenarios so a decision never rests on one assumed print cost.

## Consequences

- Suggested prices are comparable across products and leave room for print, COD (₹40.12 per COD order) and returns.
- Print costs are unconfirmed: if the real print charge is higher, a suggested price may not actually reach 40%.
- Under the ₹140 worst case, 10 variants are negative even before COD, so the suggestion is a floor, not a guarantee.
- The floor must be revisited once Qikink confirms DTG/DTF/pocket rates.

## Alternatives

- Blank-only margins: ignore print costs and overstate every margin.
- 30% floor: leaves too little room for print, COD and returns.
- Automatically applying suggested prices: rejected; price changes are a business decision and need explicit approval.

## Related code

- `scripts/qikink-margin-report.mjs` (generates the report)
- `out/qikink-margin/report.md`, `report.csv` (generated, gitignored)
- `packages/heart/src/modules/catalog/planner.ts` (`sizePrices` per-size costs)
