# Local catalog simplification implementation plan

User-authorized local implementation only. No deployment, remote migrations, catalog withdrawals, price writes or real purchases.

## Design

One main regional catalog per geographic family in discovery; retain narrower route bundles as distinct products and preserve legacy URLs. Choose with an auditable comparison of available capacities/durations, actual coverage and retail value. Broadest coverage alone does not make a plan cheapest; document the tradeoff and winner.

Replace category cards with allowance cards labelled “From N days”, then exact available duration buttons and optional mutually exclusive connectivity switches. Changing a selection must resolve an actual plan ID, its registered price and complete network/activation details. Alternative variants are replacement SKUs, not stackable purchases or fictitious surcharges. Never interpolate prices or synthesize 15-day SKUs. Show missing 15-day options in the audit and a clear unavailable state in the selector, preserving all real durations including long stays.

Identity: existing blue/orange, rounded cards, restrained copy, touch targets at least 44px, keyboard switches and visible focus. Existing purchase summary, currency conversion and AddToCart remain canonical; selection uses exact SKU IDs. Any unexpected old SKU link stays explicit rather than silently changing its coverage.

## Tasks

- [x] Read-only snapshot of published/provider catalog; compare region coverage, registered prices, capacities and durations. Save private evidence; publish only commercial CSV summary without credentials.
- [x] Tested pure selection model: exact allowance/day/mode resolution, default shortest actual duration, no stacked variants, unavailable choices, deep links.
- [x] Local-preview-only server gate; regional discovery policy; no production data changes.
- [x] Responsive bilingual selector and essential price/network summary, reusing existing checkout/cart.
- [x] Test real Japan/Asia/Europe combinations, 15-day gaps and variants; lint/type/build and browser mobile review.
- [x] Leave local URL and review report; list missing supplier combinations or commercial decisions before production approval.

Pending commercial review: regional coverage tradeoffs and supplier support for additional 15-day SKUs. Production publishing remains explicitly unauthorized for this change.
