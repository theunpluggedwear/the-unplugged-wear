# State-machine inventory — audit 2026-12-10

Dependency-free verification: `exploreMachine` (BFS + reachability + deadlock +
bottom-SCC livelock + invariant traces) lives in
`tuw-admin/tests/state-machine-explorer.test.mjs`,
`tuw-website/tests/state-machine-explorer.test.mjs` and
`packages/heart/src/platform/test/explore.ts` (identical algorithm; apps may
not import each other). No TLA+ files are committed; transient drafts, if any,
live in `docs/tla/` and are deleted before commit. Canonical DB relations are
documented in `DOC/backend/26-State-Machines.md`.

## Machines

| # | Machine | Location | States / events | Terminals | Existing tests |
|---|---|---|---|---|---|
| M1 | Order status (canonical) | heart `platform/status/index.ts` | 8 statuses, table-driven | delivered, cancelled, refunded | `relations.test.ts`, `machine-check.test.ts` |
| M2 | Order payment status (canonical) | same | paid/pending/failed/refunded | failed, refunded | same |
| M3 | Refund status (canonical) | same | processing/completed/rejected | completed | same |
| M4 | Return status (canonical) | same | 10 statuses, table-driven | completed, rejected, cancelled | same |
| M5 | Fulfillment statuses | same (list only, no transition table) | 11 statuses; transitions defined by provider sync code | — | `adapters.test.ts` (mapping) |
| M6 | Provider payment mapping | `paymentStatusForProvider` | authorized/captured→paid, else identity | — | covered via M2 composition check |
| M7 | Payments intent lifecycle + webhooks | heart `modules/payments` | DB-driven (pending order → provider → webhook/callback confirm) | — | `state-machine.test.ts`, `razorpay-qa.int.test.ts`, `claim-race.int.test.ts` |
| M8 | Checkout placement | website `lib/checkout-machine.ts` + `app/checkout/usePlaceOrder.ts` | idle/creating/awaiting_gateway/retryable/failed/placed × START/GATEWAY/RETRYABLE/FAIL/PLACED/RESET | placed | `checkout-machine.test.mjs`, `state-machine-properties.test.mjs` |
| M9 | Personalization preview | website `plugins/personalization/personalization-machine.ts` | inactive/editing/previewing/adding/approved/error | inactive (resting) | `state-machine-properties.test.mjs` |
| M10 | Purchase (buy box) | website `lib/purchase-machine.ts` | idle/added/buying/error | idle (resting) | `state-machine-properties.test.mjs` |
| M11 | Nav menu (×2 copies) | website `lib/nav-menu-machine.ts`, admin `lib/nav-menu-machine.ts` | closed/open/closing × 9 events | closed (resting) | `state-machine-properties.test.mjs` (both apps) |
| M12 | Tooltip | admin `lib/tooltip-machine.ts` | hidden/scheduled/visible × 7 events | hidden (resting) | `state-machine-properties.test.mjs` |
| M13 | Products editor (×3) | admin `products/_components/editor/{editor,async,import}Machine.ts` | editor: closed/opening/create/edit; async: idle/busy+pending ids; import: idle/preview/importing | closed/idle | `editor-machines.test.mjs`, `state-machine-properties.test.mjs` |
| M14 | Generic async request | website `lib/async-state.ts` | idle/pending/success/error (bag load, contact, auth forms, notify-me, payment simulation) | idle (resting) | `async-state.test.mjs` |
| M15 | Jobs claim lifecycle | heart `platform/jobs` | pending→claimed→done/failed (+retry) | done/failed | `jobs.test.ts`, `integration.test.ts` |
| M16 | Idempotency claim lease | heart `platform/idempotency` | in_progress (live/expired lease)/completed/failed | completed | `idempotency.int.test.ts` |
| M17 | Qikink status mirror | heart `integrations/fulfillment/adapters.ts` `mapQikinkStatus` | unknown word → on_hold | — | `adapters.test.ts` |
| M18 | Catalog import job | heart `modules/catalog/import.ts` (`import_jobs.status`) | set at terminal write (line 258) | — | catalog int tests |
| M19 | Gift-card lifecycle | heart `modules/gift-cards` | active/redeemed/expired/reversed (DB) | — | `reversal.test.ts` + int tests |

## Implicit machines inside components (no reducer module)

| # | Machine | Host | Shape |
|---|---|---|---|
| I1 | Bag load | website `storefront/lib/bag.ts` + `async-state.ts` | M14 instance; `dispatchLoad` FAIL/SUCCESS |
| I2 | Checklist save | website `app/checklist/page.tsx` | `hasUnsavedChanges` + `isSaving` + `revisionRef` + toast timers (CLN-WEB-012…016 race guards inline) |
| I3 | Settings draft/save | admin `settings/_components/SettingsView.tsx` + `draft.ts` | per-field draft vs saved values, save in flight |
| I4 | SearchableSelect | admin `components/ui/SearchableSelect.tsx` | open/highlighted/query/async options (562 ln post-D2-simplification) |
| I5 | Combobox/Listbox | website `components/ui/` | open/highlighted equivalents of I4 |
| I6 | ProductsView editor host | admin `products/_components/ProductsView.tsx` (709 ln post-D1) | composes M13 machines; dirty/save orchestration |
| I7 | Intro sequence | website `lib/intro.ts` (constants post-collapse) | timer phases only; verified not a reducer machine |

## Findings

- **F1 (M1):** order statuses `failed` and `refunded` are unreachable in the
  canonical relation (no incoming transitions) and no heart writer sets
  `orders.status` to either (inserts are `pending`; admin moves go through the
  relation). They persist in DB CHECKs, `ORDER_STATUSES`, and admin UI branches
  (`failed` → "Retry partner sync"). Removal needs a migration + UI change —
  separate decision, not done here. Pinned by `machine-check.test.ts`.
- **F2 (M1×M2):** the canonical tables alone permit incoherent pairs
  (e.g. delivered+refunded, cancelled+paid). Coherence is enforced by service
  coupling (cancel→refund flow, payment confirmation guards), not the
  relations. Characterized in `machine-check.test.ts`.
- **F3 (M5):** fulfillment statuses have no canonical transition table — the
  relation exists only implicitly in sync/submit code + provider mapping.
  Candidate: add `FULFILLMENT_TRANSITIONS` to `platform/status` (Phase 3
  decision, needs care: provider words arrive out of order by design).
  Verdict: not added — provider words arrive out of order by design, so an
  enforced table would need a dedicated sync-semantics decision first.
- **F4 (M13 editor):** `OPEN_EDIT_DONE`/`OPEN_EDIT_FAIL` guard on sequence/id
  but not on status, so a DONE carrying the current sequence transitions
  `closed → edit`. The host (ProductsView) only dispatches DONE/FAIL from its
  sequenced load flow, so this is unreachable in host traces; pinned as a
  characterization test in `tuw-admin/tests/machine-check.test.mjs`. The
  sequence-optional API is also pinned by `editor-machines.test.mjs`
  (DONE from `create`), so restricting it was judged an API change beyond
  dead-branch removal — kept, documented.
- **F5 (M13 async):** `asyncMachine`'s optional-id branches (START id
  derivation, FINISH clear-all) were dead in the host — the only dispatcher
  (`useSaveGuards`) always passes ids. Removed: `id` is now required in both
  events (−2 branches, −2 lines net after test updates). Host traces
  unchanged by construction.

## Verdicts

- Keep, already minimal (table/DU-shaped, checks green): M1–M4, M6, M8–M12,
  M14. Purchase machine's RESET-from-buying → preset error is host-reachable
  by design (VariantSelector timeout path), not dead.
- Simplified: M13 async (F5).
- Modelled and clean: M15 jobs (two-runner claim interleavings settle every
  row exactly once), M16 idempotency (completed absorbing; only the live
  lease owner can settle; takeover only from failed/expired).
- Intentional non-extractions: I2/I3/I4/I5 stay inline — their host tests and
  the M13/M14 checks cover the reachable behaviour, and extraction would move
  code without removing branches (checklist save guards CLN-WEB-012…016 are
  already lease-like revision checks, modelled implicitly by M16's pattern).
- Sensors added (Phase 4): `sonarjs/no-duplicated-branches` and
  `sonarjs/no-identical-expressions` enabled in all three workspace configs
  and ratcheted at 0. `@typescript-eslint/consistent-type-definitions` was
  measured (79 pre-existing violations vs `interface`) and rejected — mass
  churn for zero behavioural gain.
