# Build progress — daily log

Target: complete in 2–3 weeks, by Sat 28 Nov 2026. Work in daily increments;
each day's work is visible in this folder. Token budget: at most 40% of the
free weekly allowance (usage was 2% on 7 Nov 2026, reset Nov 14). If more is
needed, ask Anoop first — never exceed the cap on your own.

## Plan
- **Week 1 (7–13 Nov): backend + matching engine.** Auth + roles, validation,
  CSV + PDF upload, deterministic matching with confidence + audit trail,
  ITC calculation, seed data, unit + API tests. ✅ Done Day 1 (7 Nov).
- **Week 2 (14–20 Nov): frontend + AI summary.** Polished responsive
  dashboard, upload, filters, mismatch detail, charts, Gemini-ready summary
  with rule-based fallback. ⏳ Frontend dashboard built Day 1 (7 Nov);
  polish + GSTR-2B upload UI remain for Week 2.
- **Week 3 (21–28 Nov): tests + Docker + CI + docs + final push.**
  Docker + docker-compose, GitHub Actions CI, README/docs, final full test
  run, then push to GitHub repo `alphacreater/ai-gst-invoice-reconciler`
  (created manually by Anoop, empty so far — do NOT push before the final
  check). ⏳ Docker, CI and docs drafted Day 1 (7 Nov); final verification
  and the push itself are Week 3 work.

## Day 1 — Fri 7 Nov 2026 (done)
- Backend: Express + Mongoose (in-memory fallback), JWT auth with roles
  Admin / CA / Trader, Joi validation, helmet + CORS + rate limiting,
  Winston logging with secret redaction, central error handling.
- Matching engine: GSTIN + invoice no. + date tolerance (3 days) + amount
  tolerance (Rs 1), confidence scores, full audit trail per row, ITC loss.
- Files: CSV upload + real PDF parsing (pdfjs-dist — pdf-parse could not
  read pdfkit PDFs, “bad XRef entry”, so it was replaced), GSTR-2B CSV import.
- Reports: reconciliation CSV export + PDF summary export; AI summary
  (Gemini-ready, rule-based fallback when no key is set).
- Seed data: 12 invoices, 8 matched, ITC eligible Rs 69,840, ITC loss Rs 10,260.
- Frontend: Vite + React dashboard — login, ITC cards, donut + bar charts,
  filters + search, mismatch detail modal with audit trail, CSV/PDF upload,
  exports (fixed to send the JWT — see UX_IMPROVEMENTS.md).
- DevOps/docs: Dockerfiles, docker-compose (app + MongoDB), GitHub Actions CI,
  .env.example, LICENSE, CONTRIBUTING, README, UX log.
- Tests Day 1: backend 14/14 pass; frontend build passes; live smoke test
  (health + login) passes. See README “Test results”.

## Day 2 — Sat 7 Nov 2026 (Week 2 frontend polish — done)
- GSTR-2B upload UI: dashboard button visible only to CA/Admin, calls POST
  /api/gstr2b/upload with the JWT; Trader never sees it (API also 403s).
  Verified live: CA upload of sample-data/gstr2b.csv → 201, added 11 rows.
- Upload errors inline: invoice + GSTR-2B errors show next to their button
  as well as at the top, rewritten into simple English (`friendlyError`).
- Mobile card view: under 700px the table is replaced by cards (invoice no,
  seller + GSTIN, status, ITC loss, Why button); desktop table unchanged.
- Two Day 2 review fixes: (a) wrong file type used to return a vague 500 —
  multer rejections now return 400 with a plain message (3-line change in
  errorHandler.js); (b) “Re-run reconcile” did not re-run — uploads and the
  button now call POST /run for CA/Admin (proved live: stale 12 / ₹10,260
  → fresh 13 / ₹12,060 after 1 new unmatched invoice); Trader is told to
  ask their CA/Admin. Also added a GSTR-2B CSV column hint under the button.
- Tests Day 2: backend 14/14 pass; frontend build passes (32 modules,
  154–155 kB JS). Live smoke tests: CA 2B upload 201, Trader 2B upload 403,
  wrong file type 400, stale-vs-fresh reconcile proven. See
  UX_IMPROVEMENTS.md “2026-11-07 (Day 2)” for the full log; Open items 10–11
  (Trader re-run nudge, real-phone check) remain for later days.
- Day 2 follow-up: item 10 fixed — Trader upload now shows a persistent
  amber "Reconcile requested" banner until a fresh reconciliation arrives;
  item 11 (real-phone check) still open, needs Anoop.

## Day 3 — Sun 8 Nov 2026 (daily UX analysis + fixes — done)
- Walked through again as a Trader/CA: dashboard → AI summary → mobile cards.
- Fix 12 (honesty): the panel was headed "AI summary" even with no Gemini key — the backend returns `source: 'rule-based'` but the frontend discarded it and only showed `ai.text`. Now the heading reads "Summary" with a note "Written from your numbers by the built-in rules, not by AI — add a Gemini key for AI wording" when rule-based, and "AI summary" only when `source` is `gemini`. Proved live: GET /api/reconcile/ai-summary returns `source: "rule-based"` (no key set).
- Fix 13 (mobile): phone cards showed only seller, GSTIN and ITC loss — no date or total, unlike the desktop table. Cards now also show invoice date and total amount.
- Tests Day 3: backend 14/14 pass; frontend build passes (32 modules, 156.73 kB JS); new label strings present in the built bundle.
- Open items: 11 (real-phone check of mobile cards, needs Anoop), real MongoDB test (no mongod/Docker in this environment — still pending), real Gemini key test (needs Anoop's key via secure form), Week 3 final test + push (needs his go-ahead).

## Day 4 — Mon 9 Nov 2026 (daily UX analysis + fixes — done)
- Walked through again as a Trader/CA: dashboard → invoice upload → exports.
- Fix 14 (upload feedback): the invoice upload had no "Uploading…" state — unlike GSTR-2B (Day 2), a trader uploading a large PDF saw nothing happen and could pick a second file mid-upload. Now the file input is disabled while uploading and a "Uploading…" hint shows next to the button, mirroring the GSTR-2B pattern.
- Fix 15 (exports): Export CSV / PDF gave no feedback while generating and a double-click downloaded twice. Both buttons are now disabled while an export runs, and the clicked one reads "Preparing…" until the download starts.
- Checked and NOT a bug: login errors already read "Wrong email or password." in plain English (backend/auth.js), so no friendlyError change was needed there.
- Tests Day 4: backend 14/14 pass; frontend build passes (32 modules, 157.01 kB JS); new strings "Uploading…" and "Preparing…" present in the built bundle. Live smoke: health ok (memory store, gemini false), CA login works, /latest and /ai-summary return the unchanged seed numbers (12 invoices, ITC Rs 69,840 / loss Rs 10,260, source rule-based).
- Open items: 11 (real-phone check of mobile cards, needs Anoop), real MongoDB test (no mongod/Docker in this environment — still pending), real Gemini key test (needs Anoop's key via secure form), Week 3 final test + push (needs his go-ahead).

## Day 5 — Tue 10 Nov 2026 (daily UX analysis + fixes — done)
- Walked through again as a Trader/CA: first load → filters/search → "Problems by type" chart → mismatch modal.
- Fix 16 (first load): after login the dashboard showed a blank page under the header while the reconciliation loaded — no spinner, no text, so a slow connection looked broken. Now a "Loading your reconciliation…" line shows until the first result arrives (only when there is nothing to show yet; refreshes keep the old numbers on screen).
- Fix 17 (chart labels): the "Problems by type" bars were labelled "Missing", "Amount", "GSTIN", "Date" — a trader could not tell "Amount" meant amount mismatches or "GSTIN" meant wrong GSTINs. Bars now read "Missing in 2B", "Amount mismatch", "Wrong GSTIN", "Date mismatch" (label column widened 80px → 140px so they fit on one line).
- Checked and NOT a bug: the mismatch ("Why?") modal already closes via its Close button and by clicking outside it, and shows the full audit trail plus the matched 2B row when there is one — no change needed there.
- Tests Day 5: backend 14/14 pass; frontend build passes (32 modules, 157.13 kB JS); new strings "Loading your reconciliation…", "Amount mismatch", "Missing in 2B", "Wrong GSTIN" present in the built bundle. Live smoke: health ok (memory store, gemini false), demo Trader login works, /latest and /ai-summary return the unchanged seed numbers (12 invoices, ITC Rs 69,840 / loss Rs 10,260, source rule-based).
- Open items: 11 (real-phone check of mobile cards, needs Anoop), real MongoDB test (no mongod/Docker in this environment — still pending), real Gemini key test (needs Anoop's key via secure form), Week 3 final test + push (needs his go-ahead).

## Day 6 — Wed 11 Nov 2026 (daily UX analysis + fixes — done)
- Walked through again as a Trader/CA: search + status filter → filtered results → mismatch modal (code + built bundle + live smoke test, no real phone here).
- Fix 18 (filtered view): filtering to e.g. "Wrong GSTIN" showed matching rows but never said how many — a trader could not tell whether 1 or 4 bills were affected, and after typing in search there was no one-click way back. The toolbar now shows "Showing X of Y invoices matching this search / filter." and a "Clear search & filter" button appears whenever a search or filter is active, resetting both.
- Fix 19 (modal): the mismatch ("Why?") modal already closed via its Close button and clicking outside, but not with the Escape key — the standard keyboard way out. Escape now closes it (keydown listener, cleaned up when the modal closes).
- Tests Day 6: backend 14/14 pass; frontend build passes (32 modules, 157.60 kB JS); new strings "Showing", "Clear search & filter" and "Escape" present in the built bundle. Live smoke: health ok (memory store, gemini false), demo Trader login works.
- Open items: 11 (real-phone check of mobile cards, needs Anoop), real MongoDB test (no mongod/Docker in this environment — still pending), real Gemini key test (needs Anoop's key via secure form), Week 3 final test + push (needs his go-ahead).

## Day 7 — Wed 11 Nov 2026 (daily UX analysis + fixes — done)
- Walked through again as a Trader/CA: invoice table → sorting → demo-data wording (code + built bundle + live smoke test, no real phone here).
- Fix 20 (sorting): the table listed invoices only in upload order — a trader hunting the biggest ITC risk had to scan every row. A "Sort" dropdown now sits next to the status filter: as uploaded (default, unchanged), biggest ITC loss first, newest date first, largest total first. It sorts the filtered rows for both the desktop table and the mobile cards. "Clear search & filter" now also resets the sort, so one tap restores the original view.
- Fix 21 (honesty): the hint and footer still said "Demo data loaded: 12 sample purchase invoices" even after the trader uploaded their own bills and the total grew past 12. Both now read from the live total — the demo wording only while the total is still the 12 seed invoices, otherwise "{n} purchase invoices on file."
- Tests Day 7: backend 14/14 pass; frontend build passes (32 modules, 158.45 kB JS); new strings "biggest ITC loss first", "Sort: as uploaded" and "purchase invoices on file" present in the built bundle. Live smoke: health ok (memory store, gemini false), demo Trader login works, /latest returns the unchanged seed numbers (12 invoices, ITC Rs 69,840 / loss Rs 10,260).
- Open items: 11 (real-phone check of mobile cards, needs Anoop), real MongoDB test (no mongod/Docker in this environment — still pending), real Gemini key test (needs Anoop's key via secure form), Week 3 final test + push (needs his go-ahead).

## Day 8 — Thu 12 Nov 2026 (daily UX analysis + fixes — done)
- Walked through again as a Trader/CA: search → Re-run reconcile as a Trader → dashboard.
- Fix 22 (Trader button): "Re-run reconcile" looked clickable for a Trader but only errored after the click. It is now disabled for a Trader, with a plain hint next to it — "Only a CA or Admin can run Reconcile — after you upload, ask yours to run it." CA/Admin path unchanged; API still 403s a Trader.
- Fix 23 (search): searching "missing" or "wrong GSTIN" found nothing — search only matched invoice no, seller and GSTIN. It now also matches the status label, and the placeholder reads "Search invoice, seller, GSTIN or status…". Proved with the same filter logic: "missing" now returns the Missing-in-2B invoice.
- Tests Day 8: backend 14/14 pass; frontend build passes (32 modules, 158.64 kB JS); new strings present in the built bundle. Live smoke: health ok (memory store, gemini false), demo Trader login works, /latest returns the unchanged seed numbers (12 invoices, ITC Rs 69,840 / loss Rs 10,260).
- Open items: 11 (real-phone check of mobile cards, needs Anoop), real MongoDB test (no mongod/Docker in this environment — still pending), real Gemini key test (needs Anoop's key via secure form), Week 3 final test + push (needs his go-ahead).

## Day 9 — Thu 12 Nov 2026 (daily UX analysis + fixes — done)
- Walked through again as a Trader/CA: status filter → filtered results → ITC at risk (code + built bundle + live smoke test, no real phone here).
- Fix 24 (Problems only): to see only the bills that need action a trader had to pick each problem status one by one — "Missing in 2B", then "Amount mismatch", and so on. The status filter now has a "Problems only" option that shows all non-matched invoices in one click. "Clear search & filter" resets it like any other filter.
- Fix 25 (filtered ITC loss): a filtered view said "Showing X of Y" but never said how much ITC was at risk in just those rows — a trader filtering to "Wrong GSTIN" could not tell whether that one bill was worth chasing first. The line now adds "· ITC at risk in this view: ₹…" whenever a search or filter is active (hidden on the unfiltered view, where the "ITC at risk" card already shows the same total).
- Tests Day 9: backend 14/14 pass; frontend build passes (32 modules, 158.83 kB JS); new strings "Problems only" and "ITC at risk in this view" present in the built bundle. Live smoke: health ok (memory store, gemini false), demo Trader login works, /latest returns the unchanged seed numbers (12 invoices, ITC Rs 69,840 / loss Rs 10,260); proved with the same filter logic — "Problems only" returns 4 rows totalling Rs 10,260 at risk, "Wrong GSTIN" returns 1 row at Rs 3,960.
- Open items: 11 (real-phone check of mobile cards, needs Anoop), real MongoDB test (no mongod/Docker in this environment — still pending), real Gemini key test (needs Anoop's key via secure form), Week 3 final test + push (needs his go-ahead).

## Day 10 — Fri 13 Nov 2026 (daily UX analysis + fixes — done)
- Walked through again as a Trader/CA: "Problems by type" chart → mismatch ("Why?") modal.
- Fix 26 (chart): the "Problems by type" chart included a Matched bar — at 8 matched vs 1 of each problem type, the problem bars were 12.5%-wide slivers. The Matched bar is removed from `BarChart`; the four problem bars now scale to the largest problem count. The donut still shows the matched share (8 of 12).
- Fix 27 (modal): opening "Why?" showed the reason and audit trail but never the money for that bill. The modal now shows "Total ₹… · ITC eligible ₹… · ITC loss ₹…" under the heading.
- Tests Day 10: backend 14/14 pass; frontend build passes (32 modules, 158.92 kB JS); new strings present in the built bundle. Live smoke: health ok (memory store, gemini false), demo Trader login works, /latest returns the unchanged seed numbers (12 invoices, ITC Rs 69,840 / loss Rs 10,260; matched 8, each problem type 1).
- Open items: 11 (real-phone check of mobile cards, needs Anoop), real MongoDB test (no mongod/Docker in this environment — still pending), real Gemini key test (needs Anoop's key via secure form), Week 3 final test + push (needs his go-ahead).

## Day 11 — Fri 14 Nov 2026 (daily UX analysis + fixes — done)
- Walked through again as a Trader/CA: session expiry → dashboard → exports → mobile cards (code + built bundle + live smoke test + real browser test, no real phone here).
- Fix 28 (session-expiry dead end, most important): the JWT expires after 8h, and the backend already returned 401 "Invalid or expired token. Please log in again." — but the frontend only showed that as an error banner and left the user "logged in" on a stale dashboard, with no way back except clicking Log out. Now every authed call tags its error with the HTTP status (`client.js`), and any 401 clears gst_token + gst_user from localStorage, returns to the login screen, and shows the plain line "Your session ended. Please log in again." (`App.jsx` sessionEnded; friendlyError maps the backend's expired-token message to the same line). Exports now go through friendlyError too instead of the raw message.
- Fix 29 (mobile cards): phone cards showed date, total and ITC loss but not ITC eligible, which the desktop table shows per row. Each card now shows "ITC ₹… · ITC loss: ₹…" (same money pattern as the Day 10 modal).
- Tests Day 11: backend 14/14 pass; frontend build passes (32 modules, 159.53 kB JS); new strings "Your session ended. Please log in again." and "ITC ₹" present in the built bundle. Live smoke: health ok (memory store, gemini false), demo Trader login works, /latest returns the unchanged seed numbers (12 invoices, ITC Rs 69,840 / loss Rs 10,260; matched 8). 401 proved at the API level (tampered token and a genuinely expired JWT both → 401 "Invalid or expired token. Please log in again.") and in a real headless browser (Playwright + Chromium, installed for this test in /tmp): after login, swapping in the expired token and reloading returns to the login screen with the session-ended line, token + user cleared from localStorage, dashboard gone, no raw error banner; the same holds for Export CSV with an expired token. Mobile card at 360px shows "ITC ₹4,500 · ITC loss: ₹0" on the first card. 12/12 browser checks passed.
- Open items: 11 (real-phone check of mobile cards, needs Anoop), real MongoDB test (no mongod/Docker in this environment — still pending), real Gemini key test (needs Anoop's key via secure form), Week 3 final test + push (needs his go-ahead).

## Day 8+ (planned, not yet done)
- Real MongoDB test (Atlas or docker-compose mongo) — so far only the
  in-memory store has been exercised end-to-end.
- Real Gemini key test (needs Anoop's key, via secure form — never in chat).
- Final full run + push to GitHub (Week 3, after Anoop's go-ahead).
- Open UX items: 11 (real-phone check) only — item 10 (Trader re-run nudge) was fixed in the Day 2 follow-up.

## Week 3 — Sun 23 Nov 2026 (final re-test + push prep — done, push NOT done)
- Final test re-run: backend 14/14 pass; frontend build passes (32 modules, 159.53 kB JS — same as Day 11/12). Seed numbers unchanged (12 invoices, 8 matched, ITC Rs 69,840 / loss Rs 10,260).
- Push prep done locally: `git init -b main` + remote `origin` set to https://github.com/alphacreater/ai-gst-invoice-reconciler.git. Verified .gitignore excludes backend/node_modules, frontend/node_modules and frontend/dist; no .env file exists in the repo, so nothing secret can be staged. Nothing committed, nothing pushed — commit + push still need Anoop's go-ahead.
- Not verified here: Docker build (no Docker in this environment) and real MongoDB / real Gemini key tests (need Anoop).
- Open items unchanged: real-phone check of mobile cards, real MongoDB test, real Gemini key test (via secure form), push go-ahead. Target: 28 Nov 2026.
