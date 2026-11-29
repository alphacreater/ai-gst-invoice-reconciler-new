# Contributing

Thanks for helping with the AI GST Invoice Reconciler. Keep it simple — this
project is built for small traders and CA firms, and for students to explain.

## How to contribute
1. Fork the repo, create a branch from `main` (`feat/short-name` or `fix/short-name`).
2. Run the backend tests (`cd backend && npm test`) and the frontend build
   (`cd frontend && npm run build`) before opening a pull request.
3. Keep changes small and explainable: one feature per PR, simple English in
   comments and in the PR description.
4. Never commit secrets (`.env`, API keys, connection strings). Use
   `.env.example` for placeholders only.

## What to work on
- Better PDF extraction (more bill formats, CGST/SGST split).
- OCR for scanned-image PDFs.
- GSTR-2B upload for the Trader role with CA review.
- More UX fixes — see `UX_IMPROVEMENTS.md` for the open list.
