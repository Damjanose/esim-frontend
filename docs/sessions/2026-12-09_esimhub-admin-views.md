# eSIMHub admin views

Date: 2026-12-09 · Branch: feat/esimhub-admin-views

## What changed
- `/xpricing` body moved to `src/app/xpricing/PricingTable.tsx` (prop `provider`). `/xpricing` = airalo, new `/xhubpricy` = esimhub (noindex layout, AdminNav, seo.ts).
- List BFF now forwards the query string; bulk-markup/bulk-discount/reset bodies carry `provider`.
- eSIMHub page: Cost (USD), For sale columns, read-only shared default markup, no refresh-base action.
- `/xloginy`: Supplier select (reads initial `?provider=`), `provider-filter.ts`.
- `/xsuppliery`: "eSIMHub orders" card, `hub-orders-model.ts` (attention sorting).

## Notes
- lifecycleStatus (ready/active/expired) never says failed or preparing; attention uses payment status and missing ICCID.
- The purchases tab still runs the Airalo usage check per row, including eSIMHub rows.
- Needs backend `provider` support on pricing list/bulk/reset (parallel backend PR).
