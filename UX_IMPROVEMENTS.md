# UX improvements log

Every day of the build, the app is walked through as a small trader / CA
would use it — upload, matching, ITC loss, errors, mobile view — and the
top gaps are listed here with the fix made (or left open).

## 2026-11-07 (Day 1 — backend + matching engine, frontend dashboard)
Walked through: log in as demo Trader → dashboard → upload CSV → re-run
reconcile → read ITC loss → open a mismatch → export the report.

| # | Issue found | Fix made |
|---|---|---|
| 1 | **Export CSV / PDF links were plain `<a href>` links — they do not send the JWT from localStorage, so a logged-in user would get 401.** | Fixed same day: exports now download via `fetch` with the `Authorization` header and a blob download (`frontend/src/api/client.js` `exportFile`, buttons in `App.jsx`). |
| 2 | Login button gave no feedback while logging in — a slow network looks like nothing happened. | Fixed same day: button shows “Logging in…” and is disabled while the request runs. |
| 3 | Dashboard did not say where the demo data came from, or what to do next. | Fixed same day: hint line under the toolbar — “Demo data loaded: 12 sample purchase invoices… Upload your own CSV or a text PDF…”. |
| 4 | GSTR-2B upload is only in the API (CA/Admin) — the UI has no way to upload 2B data. | Open, not fixed Day 1: add a second upload control on the dashboard for CA/Admin users. |
| 5 | A wrong GSTIN in an uploaded invoice fails with a 400, but the error text only appears at the top of the page. | Open, small: show upload errors next to the upload button as well. |
| 6 | On a phone the table is wide — it scrolls sideways (works, but not ideal). | Open: a card view for small screens would be better; table scroll is the Day 1 fallback. |

## 2026-11-07 (Day 2 — Week 2 frontend polish)
Walked through: log in as demo Trader → check no GSTR-2B control → log in
as CA → upload GSTR-2B CSV → upload a wrong file type → upload a new
invoice → check the numbers update → view at under 700px (CSS check only,
no real phone in this environment).

| # | Issue found | Fix made |
|---|---|---|
| 4 | GSTR-2B upload was API-only (Day 1, Open). | Fixed: “Upload GSTR-2B CSV” button on the dashboard, only for CA/Admin (`App.jsx`, `api.uploadGstr2b` in `client.js`). Trader never sees it; the API also returns 403 for a Trader. Verified live: CA upload of sample-data/gstr2b.csv → 201, added 11 rows; Trader upload → 403. |
| 5 | Upload errors only appeared at the top of the page (Day 1, Open). | Fixed: invoice and GSTR-2B errors now show inline next to their upload button (`role="alert"`) as well as at the top, rewritten into simple English by `friendlyError()` in `App.jsx`. |
| 6 | Phone view scrolled the table sideways (Day 1, Open). | Fixed: under 700px the table is hidden and each row is a card (invoice no, seller, GSTIN, status, ITC loss, Why button); desktop table unchanged. Verified in the production build (card markup + CSS present); not checked on a real phone — see Open item 11. |
| 7 | **New, found Day 2:** uploading a wrong file type (e.g. .txt) returned a vague 500 “Something went wrong on the server” — the multer file-type error had no status, so the inline error was useless. | Fixed, small backend touch (3 lines in `middleware/errorHandler.js`, not the matching engine): multer file-type rejections and oversize files now return 400 with the plain message, e.g. “Only .csv files are allowed for GSTR-2B.” Verified live for both upload endpoints. |
| 8 | **New, found Day 2, most important:** “Re-run reconcile” did not re-run anything — it called GET /latest, which returns the last saved result. After an upload the dashboard kept showing stale numbers. Proved live: seed 12 invoices / ₹10,260 loss; after adding 1 unmatched invoice, /latest still showed 12 / ₹10,260 until POST /run showed 13 / ₹12,060. The upload notice even promised “Run Reconcile to see the new result”. | Fixed in the frontend: uploads and the Re-run button now call POST /api/reconcile/run for CA/Admin (it was already in `client.js`, unused), then reload. A Trader cannot run it (API 403, by design) — the button explains that and the upload notice tells them to ask their CA/Admin. |
| 9 | **New, small:** a CA uploading GSTR-2B had no hint about the CSV columns. | Fixed: column list shown under the GSTR-2B button, matching sample-data/gstr2b.csv. |
| 10 | Trader uploads an invoice but cannot see fresh results until a CA/Admin re-runs Reconcile — correct by the API role rule, but the Trader gets no nudge when it happens. | Open: later, add a “Reconcile requested” note or let a Trader trigger a re-run of only their own uploads. |
| 11 | Mobile card view was verified from the built CSS/JS only, not on a real phone or in a real browser. | Open: check on a real phone (or the laptop browser at 360px wide) before Week 3 sign-off. |

## 2026-11-07 (Day 2 follow-up — Trader reconcile nudge)
Walked through again as a Trader: upload a CSV, then refresh — the old numbers stayed with no marker that they were stale.

| # | Issue found | Fix made |
|---|---|---|
| 10 | Trader upload notice disappeared on refresh, and nothing marked the shown numbers as stale. | Fixed: a Trader upload now stores a "Reconcile requested" flag in localStorage and shows an amber banner — "The numbers below are from before your upload. Please ask your CA or Admin to run Reconcile." — until a fresh reconciliation shows more invoices than at upload time, when it clears itself. Verified: frontend build passes (banner text in the built bundle), backend tests still 14/14. |
| 11 | Mobile card view still not checked on a real phone. | Open: needs Anoop's phone (or laptop browser at 360px) before Week 3 sign-off. |

## 2026-11-08 (Day 3 — daily UX analysis)
Walked through again as a Trader/CA: dashboard → summary panel → mobile cards (code + built bundle, no real phone here).

| # | Issue found | Fix made |
|---|---|---|
| 12 | **New, most important:** the panel was headed "AI summary" even when no AI ran — with no Gemini key the backend returns `source: 'rule-based'`, but the frontend discarded `ai.source` and showed only `ai.text`. A trader would believe AI wrote it. | Fixed: frontend now stores `ai.source`; heading is "AI summary" only when source is `gemini`, otherwise "Summary" with a note — "Written from your numbers by the built-in rules, not by AI — add a Gemini key for AI wording." Proved live: GET /api/reconcile/ai-summary returns `source: "rule-based"` (no key set). |
| 13 | **New:** phone cards showed seller, GSTIN and ITC loss only — no invoice date or total, unlike the desktop table's 9 columns. A trader on a phone could not tell which bill a card was. | Fixed: cards now also show invoice date and total amount (`{date} · Total ₹…`). |
| 11 | Mobile card view still not checked on a real phone. | Open: needs Anoop's phone (or laptop browser at 360px) before Week 3 sign-off. |

## 2026-11-09 (Day 4 — daily UX analysis)
Walked through again as a Trader/CA: dashboard → invoice upload → Export CSV / PDF (code + built bundle + live smoke test, no real phone here).

| # | Issue found | Fix made |
|---|---|---|
| 14 | **New:** invoice upload had no "Uploading…" state — unlike GSTR-2B (Day 2), a trader uploading a large PDF saw nothing happen and could pick a second file mid-upload. | Fixed: the file input is disabled while uploading and an "Uploading…" hint shows next to the button, mirroring the GSTR-2B pattern (`App.jsx`, `uploading` state). Verified: string present in the built bundle. |
| 15 | **New:** Export CSV / PDF gave no feedback while generating, and a double-click downloaded the report twice. | Fixed: both export buttons are disabled while an export runs, and the clicked one reads "Preparing…" until the download starts (`App.jsx`, `exporting` state). Verified: string present in the built bundle. |
| 11 | Mobile card view still not checked on a real phone. | Open: needs Anoop's phone (or laptop browser at 360px) before Week 3 sign-off. |

## 2026-11-10 (Day 5 — daily UX analysis)
Walked through again as a Trader/CA: first load after login → filters/search → "Problems by type" chart → mismatch ("Why?") modal (code + built bundle + live smoke test, no real phone here).

| # | Issue found | Fix made |
|---|---|---|
| 16 | **New:** after login the dashboard showed a blank page under the header while the reconciliation loaded — no spinner or text, so a slow connection looked broken. The "Re-run reconcile" button says "Working…" but the first load had no such signal. | Fixed: a "Loading your reconciliation…" line (role="status") shows until the first result arrives — only when there is nothing on screen yet, so refreshes keep the old numbers visible. Verified: string present in the built bundle. |
| 17 | **New:** the "Problems by type" bars were labelled "Missing", "Amount", "GSTIN", "Date" — a trader could not tell "Amount" meant amount mismatches or "GSTIN" meant wrong GSTINs. | Fixed: bars now read "Missing in 2B", "Amount mismatch", "Wrong GSTIN", "Date mismatch"; the label column widened 80px → 140px so they fit on one line. Verified: strings present in the built bundle. |
| 11 | Mobile card view still not checked on a real phone. | Open: needs Anoop's phone (or laptop browser at 360px) before Week 3 sign-off. |

## 2026-11-11 (Day 6 — daily UX analysis)
Walked through again as a Trader/CA: search + status filter → filtered results → mismatch ("Why?") modal (code + built bundle + live smoke test, no real phone here).

| # | Issue found | Fix made |
|---|---|---|
| 18 | **New:** filtering to e.g. "Wrong GSTIN" showed the matching rows but never said how many, and after typing a search there was no one-click way back — the trader had to clear the text box and reset the dropdown by hand. | Fixed: a "Showing X of Y invoices matching this search / filter." line under the toolbar, plus a "Clear search & filter" button that appears only while a search or filter is active and resets both. Verified: strings present in the built bundle. |
| 19 | **New:** the mismatch modal closed via its Close button and by clicking outside, but not with the Escape key — the standard keyboard way out. | Fixed: an Escape keydown listener closes the modal (removed when the modal closes). Verified: "Escape" present in the built bundle. |
| 11 | Mobile card view still not checked on a real phone. | Open: needs Anoop's phone (or laptop browser at 360px) before Week 3 sign-off. |

## 2026-11-11 (Day 7 — daily UX analysis)
Walked through again as a Trader/CA: invoice table → sorting → demo-data wording (code + built bundle + live smoke test, no real phone here).

| # | Issue found | Fix made |
|---|---|---|
| 20 | **New:** the table listed invoices only in upload order — a trader hunting the biggest ITC risk had to scan every row to find it. No way to sort by ITC loss, date or total. | Fixed: a "Sort" dropdown next to the status filter — as uploaded (default), biggest ITC loss first, newest date first, largest total first. Sorts the filtered rows for the desktop table and the mobile cards alike. "Clear search & filter" now also resets the sort, so one tap restores the original view. Verified: strings present in the built bundle. |
| 21 | **New, honesty:** the hint and footer still said "Demo data loaded: 12 sample purchase invoices" even after the trader uploaded their own bills and the total grew past 12 — the same class of stale wording as the "AI summary" fix on Day 3. | Fixed: both now read the live total — the demo wording only while the total is still the 12 seed invoices, otherwise "{n} purchase invoices on file." Verified: string present in the built bundle. |
| 11 | Mobile card view still not checked on a real phone. | Open: needs Anoop's phone (or laptop browser at 360px) before Week 3 sign-off. |

## 2026-11-12 (Day 8 — daily UX analysis)
Walked through again as a Trader/CA: search → Re-run reconcile as a Trader → dashboard (code + built bundle + live smoke test, no real phone here).

| # | Issue found | Fix made |
|---|---|---|
| 22 | **New:** as a Trader, the "Re-run reconcile" button looked clickable, but clicking it only produced an error at the top of the page ("Only a CA or Admin can run Reconcile") — the role rule was enforced only after the click. A Trader on a phone would never see the hover tooltip explaining why. | Fixed: the button is now disabled for a Trader (`disabled` while loading or when the role cannot run it), and a plain hint sits next to it — "Only a CA or Admin can run Reconcile — after you upload, ask yours to run it." The CA/Admin path is unchanged, and the API still returns 403 for a Trader. Verified: string present in the built bundle. |
| 23 | **New:** searching "missing" or "wrong GSTIN" found nothing — the search only matched invoice number, seller and GSTIN, not the status a trader actually sees on the row. | Fixed: the search now also matches the status label ("Missing in 2B", "Amount mismatch", "Wrong GSTIN", "Date mismatch"), and the placeholder now reads "Search invoice, seller, GSTIN or status…". Proved with the same filter logic: searching "missing" now returns the Missing-in-2B invoice. Verified: strings present in the built bundle. |
| 11 | Mobile card view still not checked on a real phone. | Open: needs Anoop's phone (or laptop browser at 360px) before Week 3 sign-off. |
## 2026-11-12 (Day 9 — daily UX analysis)

| # | Issue found | Fix made |
|---|---|---|
| 24 | **New:** to see only the bills needing action, a trader had to pick each problem status one by one in the filter — four separate views to answer "what needs fixing?". | Fixed: the status filter now has a "Problems only" option showing all non-matched invoices in one click. "Clear search & filter" resets it like any other filter. Verified: string present in the built bundle; live data proves it returns the 4 problem rows. |
| 25 | **New:** a filtered view said "Showing X of Y" but never said how much ITC was at risk in just those rows — filtering to "Wrong GSTIN" showed 1 bill with no sense of whether it was worth chasing first. | Fixed: the line now adds "· ITC at risk in this view: ₹…" whenever a search or filter is active (hidden on the unfiltered view, where the "ITC at risk" card already shows the same total). Verified: string present in the built bundle; proved live — "Wrong GSTIN" view totals ₹3,960, "Problems only" totals ₹10,260. |
| 11 | Mobile card view still not checked on a real phone. | Open: needs Anoop's phone (or laptop browser at 360px) before Week 3 sign-off. |

## 2026-11-13 (Day 10 — daily UX analysis)
Walked through again as a Trader/CA: "Problems by type" chart → mismatch ("Why?") modal (code + built bundle + live smoke test, no real phone here).

| # | Issue found | Fix made |
|---|---|---|
| 26 | **New:** the "Problems by type" chart included a Matched bar — and at 8 matched vs 1 of each problem type, the problems were squeezed into 12.5%-wide slivers. A chart titled "Problems" should only show problems. | Fixed: the Matched bar is removed from `BarChart` (`App.jsx`); the four problem bars now scale to the largest problem count (1 each in the seed data, so all four read full-width). The donut still shows the matched share (8 of 12). Verified: strings present in the built bundle; live data proves matched 8, each problem type 1. |
| 27 | **New:** opening "Why?" on a mismatch showed the reason and audit trail but never the money — no total, ITC eligible or ITC loss for that bill, so a trader could not tell at a glance what was at stake on it. | Fixed: the modal now shows a line under the heading — "Total ₹… · ITC eligible ₹… · ITC loss ₹…" — for the selected invoice. Verified: strings present in the built bundle. |
| 11 | Mobile card view still not checked on a real phone. | Open: needs Anoop's phone (or laptop browser at 360px) before Week 3 sign-off. |

## 2026-11-14 (Day 11 — daily UX analysis)
Walked through again as a Trader/CA: session expiry → dashboard → Export CSV/PDF → mobile cards (code + built bundle + live smoke test + real headless-browser test, no real phone here).

| # | Issue found | Fix made |
|---|---|---|
| 28 | **New, most important:** the JWT expires after 8h, and the backend already returned 401 "Invalid or expired token. Please log in again." — but the frontend only showed that as an error banner and left the user "logged in" on a stale dashboard, with no way back except clicking Log out by hand. A trader coming back the next morning would see old numbers and a dead page. | Fixed: every authed call now tags its error with the HTTP status (`client.js`), and any 401 clears `gst_token` + `gst_user` from localStorage, returns to the login screen, and shows the plain line "Your session ended. Please log in again." (`App.jsx` `sessionEnded`). `friendlyError` maps the backend's expired-token message to the same line, and export errors now go through `friendlyError` instead of the raw message. Verified in a real headless browser (Playwright + Chromium): after login, swapping in a genuinely expired JWT and reloading lands on the login screen with the session-ended line, token + user cleared, dashboard gone, no raw error banner; the same holds for Export CSV with an expired token. 12/12 browser checks passed. |
| 29 | **New:** phone cards showed date, total and ITC loss but not ITC eligible, which the desktop table shows per row — a trader on a phone could not see what ITC each bill was worth. | Fixed: each mobile card now shows "ITC ₹… · ITC loss: ₹…" (same money pattern as the Day 10 modal). Verified in the built bundle ("ITC ₹" present) and in a real 360px browser viewport: first card reads "ITC ₹4,500 · ITC loss: ₹0". |
| 11 | Mobile card view still not checked on a real phone. | Open: needs Anoop's phone (or laptop browser at 360px) before Week 3 sign-off. |
- Add one dated section per day of work.
- Fix the most important 1–2 gaps that day; leave the rest as “Open” so the
  next day starts from a real list, not from memory.
