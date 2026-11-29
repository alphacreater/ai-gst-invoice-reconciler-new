# AI GST Invoice Reconciler

**For small traders and CA firms in India:** match your purchase bills with
GSTR-2B in minutes, and see exactly how much input tax credit (ITC) you may
lose — before you file.

A CA firm spends hours matching bills by hand. A missed bill, a wrong GSTIN,
or a lower amount in GSTR-2B means ITC is lost. This app finds those problems
automatically and explains each one in simple English.

> This is a reconciliation aid, not tax advice. A CA should review mismatches
> before filing.

## Demo in 2 minutes

```bash
# 1. Backend (terminal 1)
cd backend && npm install && npm run dev     # http://localhost:5000

# 2. Frontend (terminal 2)
cd frontend && npm install && npm run dev    # http://localhost:5173
```

Log in with the demo Trader account:

| Role | Email | Password |
|---|---|---|
| Trader (demo) | demo@reconciler.in | demo1234 |
| CA | ca@reconciler.in | ca1234 |
| Admin | admin@reconciler.in | admin1234 |

The dashboard already has **12 sample purchase invoices** loaded. Click
**Re-run reconcile** and you will see:

- Total ITC eligible: **Rs 69,840** · ITC at risk: **Rs 10,260** · ITC safe: Rs 59,580
- 8 matched, 1 missing in 2B (INV-009, loss Rs 5,400), 1 amount mismatch
  (INV-010, loss Rs 900), 1 wrong GSTIN (INV-011, loss Rs 3,960),
  1 date mismatch (INV-012, loss Rs 0)
- Click **Why?** on any row to see the audit trail — the exact checks that
  passed or failed.

Try it yourself: upload `backend/sample-data/purchase_invoices.csv` or a
text PDF invoice, upload `backend/sample-data/gstr2b.csv` as GSTR-2B
(CA/Admin only, via the API for now), then re-run.

## Architecture

```
                ┌────────────────────────────┐
                │  React + Vite dashboard    │
                │  login · upload · table    │
                │  ITC cards · charts        │
                └────────────┬───────────────┘
                             │ REST + JWT
                ┌────────────▼───────────────┐
                │  Express API (Node.js)     │
                │  auth · validation · rate  │
                │  limiting · helmet · logs  │
                ├────────────────────────────┤
                │  Matching engine (rules)   │
                │  GSTIN + invoice no. +     │
                │  date (3-day) + amount     │
                │  (Rs 1) tolerances,        │
                │  confidence + audit trail  │
                ├────────────────────────────┤
                │  AI summary: Gemini if a   │
                │  key is set, else rule-    │
                │  based (never crashes)     │
                └────────────┬───────────────┘
                             │
                ┌────────────▼───────────────┐
                │  MongoDB (Mongoose)        │
                │  or in-memory store when   │
                │  MONGO_URI is not set      │
                └────────────────────────────┘
```

## API endpoints

All `/api/*` routes except login/register need `Authorization: Bearer <token>`.

| Method | Endpoint | Role | What it does |
|---|---|---|---|
| POST | `/api/auth/register` | — | Create a Trader/CA account |
| POST | `/api/auth/login` | — | Log in, get a JWT |
| GET | `/api/auth/me` | any | Who is logged in |
| GET | `/api/health` | — | Server + store status |
| GET | `/api/invoices` | any | List purchase invoices |
| POST | `/api/invoices` | Admin/CA/Trader | Add one invoice (validated) |
| POST | `/api/invoices/upload` | Admin/CA/Trader | Upload CSV (many) or PDF (one invoice) |
| POST | `/api/invoices/reset-seed` | Admin | Restore the 12 sample invoices |
| GET | `/api/gstr2b` | any | List GSTR-2B rows |
| POST | `/api/gstr2b/upload` | Admin/CA | Upload GSTR-2B CSV |
| POST | `/api/reconcile/run` | Admin/CA | Run the matching engine |
| GET | `/api/reconcile/latest` | any | Latest reconciliation result |
| GET | `/api/reconcile/export.csv` | Admin/CA | Download the report as CSV |
| GET | `/api/reconcile/export.pdf` | Admin/CA | Download a PDF summary |
| GET | `/api/reconcile/ai-summary` | any | AI summary (Gemini or rule-based) |

## How the matching works

1. **Invoice number** (case/space-insensitive) links a bill to its 2B row.
   No row → `MISSING_IN_2B`, full ITC at risk.
2. **GSTIN** must match exactly. Same invoice number, different GSTIN →
   `WRONG_GSTIN`, full ITC at risk until the seller corrects it.
3. **Amount** must agree within Rs 1. Bigger difference →
   `MISMATCHED_AMOUNT`, loss = invoice ITC − 2B ITC.
4. **Date** must agree within 3 days. Bigger difference →
   `DATE_MISMATCH`, no ITC loss, but flagged for the CA.
5. Every result has a **confidence score** (100 matched → 0 missing) and an
   **audit trail** — one passed/failed entry per check, so the verdict can
   be explained to a client or a judge.

## AI summary — adding a real Gemini key

No key is needed to run the app: without one, the summary is built from the
reconciliation numbers by rules. To use real Gemini:

1. Get a free key at https://aistudio.google.com/app/apikey
2. In `backend/.env`, set `GEMINI_API_KEY=your-key-here`
3. Restart the backend. `/api/reconcile/ai-summary` will then say
   `"source": "gemini"`. If the call fails, it falls back to the rule-based
   summary automatically. **Never commit the key, and never send it in chat**
   — give it through a secure form.

## Run with Docker (no local MongoDB needed)

```bash
docker compose up --build
# backend http://localhost:5000 · frontend http://localhost:5173 · MongoDB on 27017
docker compose down
```

## Configuration

Copy the examples and fill in your own values:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

| Variable | Default | Notes |
|---|---|---|
| `PORT` | 5000 | Backend port |
| `MONGO_URI` | *(empty)* | Empty = in-memory demo store; set an Atlas URI for real use |
| `JWT_SECRET` | dev default | Change to a long random string in production |
| `GEMINI_API_KEY` | *(empty)* | Empty = rule-based summary |
| `CORS_ORIGIN` | http://localhost:5173 | Allowed frontend origin(s) |
| `RATE_LIMIT_MAX` | 300 | Requests per 15 minutes |
| `MAX_FILE_MB` | 5 | Max upload size |

## Test results (Day 1, 7 Nov 2026)

- **Backend: 14/14 tests pass** — `cd backend && npm test`
  - Matcher units (8 tests): seed totals (12 invoices, 8 matched, ITC
    69,840 / loss 10,260), each deliberate mismatch, Rs 1 / 3-day
    tolerances, GSTIN and case handling, CSV parsing.
  - API integration (6 tests): health, auth + roles (401/403), seed +
    reconcile numbers, Joi validation, CSV upload + CSV export + AI
    summary without a key, real PDF parsing (pdfjs-dist).
- **Frontend build: passes** — `cd frontend && npm run build`
  (32 modules, 151 kB JS, 3.4 kB CSS).
- **Live smoke test: passes** — backend `/api/health` returns
  `{"ok":true,"store":"memory"}` and demo login returns a JWT.
- CI (GitHub Actions) runs backend tests + frontend build on every push
  to `main`. Docker has not been run end-to-end here yet (no Docker daemon
  in this VM) — see “What remains”.

## What remains

- **Real Gemini key** — needs Anoop's key via secure form; the code path is
  ready and falls back safely without one.
- **Real Atlas URI** — needs Anoop's MongoDB Atlas connection string via
  secure form; the app runs on the in-memory store until then, and on the
  `mongo` service under docker-compose.
- **GSTR-2B upload UI** — the API exists (CA/Admin); the dashboard upload
  button currently covers purchase invoices only.
- **Mobile card view** for the reconciliation table (it scrolls sideways
  on phones today) and upload errors shown next to the upload button.
- **Scanned-image PDFs** — rejected with a clear message today; OCR is a
  future step.
- **Final push to GitHub** — repo `alphacreater/ai-gst-invoice-reconciler`
  exists (created manually by Anoop, empty). Push is Week 3 work, after the
  final full test run and Anoop's go-ahead. Vercel is deferred — no
  deployment work was done.

## Daily progress & UX log

- `PROGRESS.md` — daily build log and the 3-week plan (target 28 Nov 2026).
- `UX_IMPROVEMENTS.md` — each day's UX review: gaps found and fixes made.
