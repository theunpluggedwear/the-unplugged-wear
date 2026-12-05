# Layout Shift Cause Catalog — The Unplugged Wear

How each shift usually shows up, why it happens, and the fix that addresses the **cause**. Look the report's moving element up here; if it isn't here, write down why. File paths are where the cause lives in this repo today — verify before quoting them.

---

## 1. Fonts

### Storefront — Outfit swaps over a system fallback
- **Shows up as:** whole text blocks re-wrapping 200–800ms after first paint. Headings change width, cards reflow, buttons move down a row.
- **Why:** `tuw-website/src/app/layout.tsx` loads Outfit with `next/font/local` (`display: 'swap'`, fallback `['ui-sans-serif', 'system-ui', 'sans-serif']`). `next/font/local` does **not** generate metric-adjusted fallbacks the way `next/font/google` does, so the system fallback renders, then Outfit takes over with different metrics — everything re-lays out.
- **Fix (cause):** give the fallback matched metrics — a local fallback `@font-face` with `size-adjust` / `ascent-override` / `descent-override` tuned to Outfit, or `next/font` `adjustFontFallback`-style overrides. `font-display: optional` also removes the shift but risks invisible text on slow connections — prefer matched metrics. `preload: true` is already set; keep it.

### Admin — Urbanist arrives from a Google Fonts stylesheet
- **Shows up as:** every table row, badge and KPI number re-wrapping once Urbanist lands; on Slow 4G the first paint may wait on `fonts.googleapis.com` first (a delay, then the shift).
- **Why:** `tuw-admin/src/app/layout.tsx` links Urbanist with `display=swap` from Google's origin and nothing self-hosts it.
- **Fix (cause):** self-host Urbanist with `next/font/local` using the same vendored-font pattern the storefront already has (`tuw-website/src/app/fonts/`, OFL licensed), plus a metric-matched fallback. Removes the extra origin, the blocking stylesheet, and the swap reflow.

---

## 2. Images and media

### `ImageWithFallback` renders a raw `<img>` (both apps)
- **Shows up as:** a card, tile or gallery frame growing from near-zero height to full height when the image arrives; or shifting again if the image errors.
- **Why:** neither app uses `next/image`. Both apps use their own wrapper — `tuw-website/src/storefront/components/ui/ImageWithFallback.tsx` and `tuw-admin/src/components/ui/ImageWithFallback.tsx` — which render a plain `<img>` and swap it for a fixed "Image not available" box on error. The component does not reserve space: whatever the parent gives the `<img>` decides layout. The `opacity-0 → opacity-100` fade is **not** a shift (opacity doesn't move boxes) — the missing reserved box is.
- **Fix (cause):** every wrapper owns an explicit box (`aspect-[4/5] w-full` or fixed height matching the real asset) so the `<img>` never sizes the layout; keep the error fallback inside the same box so a failed image shifts nothing; identical dimensions when `src` changes.

### Media (hero video, intro)
- Same rule: an explicit `aspect-ratio` / fixed box on the frame, not the element.

---

## 3. Async data and Suspense boundaries

### Streaming fallbacks are plain blocks
- **Shows up as:** after the fallback, the page either grows or shrinks; a scrollbar appears or disappears; the header lands on a different content.
- **Where:** storefront `src/app/account/layout.tsx`, `src/app/contact/layout.tsx`, `src/app/checkout/layout.tsx`, `src/app/checkout/success/layout.tsx` all fall back to `<div className="min-h-screen" aria-busy />`; admin `src/components/forms/LoginPage.tsx` (and `SignUpPage.tsx`) fall back to `minHeight: '100vh'`; `src/app/accept-invite/page.tsx` likewise.
- **Why:** the fallback is a 100vh block whose height has nothing to do with the content that replaces it.
- **Fix (cause):** the fallback should be the content's box — a skeleton with the same dimensions, or enough reserved space for the route's real shape — and `min-h-dvh` where full height is meant (see §8).

### Cached vs. per-request reads
- Reads behind the cached tags (`settings`, `products`, `nav`) are part of the static shell and don't stream — keep them there. Anything read per-request inside a client boundary streams in late; reserve its slot with `use()` inside a Suspense boundary sized to the final content.

---

## 4. Skeletons

- **Shows up as:** a skeleton card grid that is shorter/taller than the loaded grid; "3 rows" skeleton for a table that returns 14 rows.
- **Why:** skeleton sized by eye, not by the content's metrics.
- **Fix (cause):** skeleton = exact content metrics (`min-h`, `aspect`, row height cloned from the real card/row) and a fixed item count, or a count you already know from the request.

---

## 5. Text, numbers and counters

- **Shows up as:** a price changing and the button next to it sliding; a count going 9 → 10 and the label re-centering; timers ticking and jittering by a pixel or two.
- **Why:** proportional digits have different widths, so text around a changing number re-wraps every update.
- **Fix (cause):** `font-variant-numeric: tabular-nums` (Tailwind `tabular-nums`) on price, quantity, countdown and relative-time text, and a fixed width (`ch`-based or `min-w`) on counters so 9 → 10 changes digits, not layout.
- Watch badges whose **text** changes state (stock, status pills): reserve width for the longest state or use a fixed-width slot.

---

## 6. Interaction states (the after-load shifts)

- **Shows up as:** "Save" → "Saving…" widening its button; "Copy" → "Copied!" shifting the button cluster; validation text appearing and pushing the submit button down; a row-selection banner appearing above a table; hover adding a 1px border that nudges everything.
- **Fix (cause):**
  - label-changing buttons get a `min-width` sized for the longest label (or a width-stable swap);
  - validation messages reserve their space before they're needed, or render in a fixed region below the field that does not push the CTA (a reserved error slot is the cause-fix — hiding the CTA is not);
  - hover/selection uses `outline` / `box-shadow`, never a border that changes size;
  - banners that appear above content reserve their height while they load.

---

## 7. Overlays and scrollbars

- **Shows up as:** opening a dialog, drawer or dropdown makes the whole page jump by ~15px; closing it jumps back.
- **Why:** the body scroll lock removes the classic scrollbar and the viewport width changes by the scrollbar's width.
- **Where:** admin `src/components/ui/DropdownMenu.tsx` and `SearchableSelect.tsx` (both size popovers with `calc(100vh - 32px)`), `src/components/notifications/NotificationPanel.tsx`, profile dropdown in `src/components/layout/Header.tsx`; storefront bag/wishlist popovers and any `role="dialog"`.
- **Fix (cause):** `scrollbar-gutter: stable` on the scroll container so the gutter is always reserved; overlay max-heights must stay inside the viewport so they never grow the document.
- **Also:** dismissing the brand intro overlay (`IntroGate` → `BrandIntro` in the storefront root layout) un-locks body scroll — the same scrollbar-return shift. Reserve the gutter regardless.

---

## 8. Viewport units

- **Shows up as:** on mobile, content sized to the full screen jumps when the URL bar collapses after scroll; admin auth screens with `h-screen` behave the same.
- **Why:** `min-h-screen` in Tailwind is `min-height: 100vh` — the *large* viewport, not the visible one. It's used pervasively: storefront page shells (`min-h-screen` across `src/app/**`), `storefront/components/layout/AuthShell.tsx` (`w-screen h-screen`), admin `DashboardShell`/`LoginPage`/`SignUpPage`.
- **Fix (cause):** `min-h-dvh` (or `min-h-svh`) wherever the shell must match the visible viewport. Switch it in the shared shell components, not page by page. (Admin Login/SignUp also flip to a 420px hero under 900px — that's a resize boundary, not a CLS event.)

---

## 9. Server rendering and hydration

- **Shows up as:** content arriving after hydration in a slightly different size than the server HTML (a client-only wrapper that adds padding/border, a provider that changes layout).
- **Why:** server and first client render disagree about size — the hydration commit moves boxes.
- **Where:** storefront `storefront/components/layout/AccountGate.tsx` (placeholder `min-h-screen` while `!ready`), providers in `src/app/providers.tsx`, admin `Providers`.
- **Fix (cause):** the first client render must produce the same box as the server HTML; gate rendering on readiness *before* the layout it affects, or make the placeholder identical in size. The intro cookie gate is deliberately server-side (`IntroGate` reads cookies in the layout) — keep it server-side; moving it to a pre-paint script reintroduces a flash shift.

---

## 10. Scroll position

- **Shows up as:** clicking a hash link (`#main-content` skip link, FAQ/policy anchors) lands short because content above the anchor settles later — or content the user is reading moves after a route change/load-more.
- **Why:** scroll restoration or anchor scrolling happens before the layout has finished settling; appended rows push content that already had focus or was under the cursor.
- **Fix (cause):** reserve space for appended content (infinite lists) and for late content above anchor targets; the repo's reduced-motion CSS sets `scroll-behavior: auto` inside `prefers-reduced-motion` only (`globals.css` in both apps) — keep it; never add `scroll-behavior: smooth` on shells with unsettled layout.

---

## 11. Third-party and embedded content

- **Shows up as:** a slot appearing with content taller than its box; an iframe payment button taking its own height.
- **Where:** Razorpay checkout button renders in an iframe with unknown height.
- **Fix (cause):** reserve the slot's height before the third party loads; the remainder (ad-like slots) is Part 3 of the report — reduce it, don't pretend it's fixed.

---

## 12. Quick wins on this repo, in order

1. Metric-matched fallback for Outfit; self-host Urbanist via `next/font/local` (both `layout.tsx` files).
2. Aspect boxes around every `ImageWithFallback` usage; same-height error fallback.
3. Streaming fallbacks (`min-h-screen` divs, admin `minHeight:'100vh'`) → sized skeletons + `min-h-dvh`.
4. `tabular-nums` on every price / quantity / timer / relative time.
5. `scrollbar-gutter: stable` on the scroll containers touched by overlays (kills the dialog/popover jump everywhere at once).
6. `min-h-dvh` for the shells that must match the visible viewport.
7. `min-width` on every label-changing button (Add to bag, Save → Saving…, Copy → Copied!).
8. `box-shadow`/`outline` instead of borders on hover and selection states.

Group before you fix: twelve shifted rows on six pages are usually one shared component — in this repo, `ImageWithFallback`, `DropdownMenu`, or a layout shell.