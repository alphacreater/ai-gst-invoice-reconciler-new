const express = require('express');
const { authRequired, requireRole } = require('../middleware/auth');
const store = require('../store');
const { reconcile } = require('../services/matcher');
const { aiSummary } = require('../services/aiSummary');
const { reconciliationCsv, reconciliationPdf } = require('../services/reportExport');

const router = express.Router();
router.use(authRequired);

async function runReconciliation(req) {
  const invoices = await store.getInvoices();
  const gstr2b = await store.getGstr2b();
  const result = reconcile(invoices, gstr2b);
  result.runBy = req.user.email;
  store.setLastReconciliation(result);
  return result;
}

router.post('/run', requireRole('Admin', 'CA'), async (req, res, next) => {
  try { res.json(await runReconciliation(req)); } catch (e) { next(e); }
});

router.get('/latest', async (req, res, next) => {
  try {
    const last = store.getLastReconciliation();
    if (last) return res.json(last);
    return res.json(await runReconciliation(req));
  } catch (e) { next(e); }
});

router.get('/export.csv', requireRole('Admin', 'CA'), async (req, res, next) => {
  try {
    const result = store.getLastReconciliation() || await runReconciliation(req);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="reconciliation-report.csv"');
    res.send(reconciliationCsv(result));
  } catch (e) { next(e); }
});

router.get('/export.pdf', requireRole('Admin', 'CA'), async (req, res, next) => {
  try {
    const result = store.getLastReconciliation() || await runReconciliation(req);
    const buf = await reconciliationPdf(result);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="reconciliation-summary.pdf"');
    res.send(buf);
  } catch (e) { next(e); }
});

router.get('/ai-summary', async (req, res, next) => {
  try {
    const result = store.getLastReconciliation() || await runReconciliation(req);
    const summary = await aiSummary(result.summary, result.results);
    res.json({ ...summary, sourceNote: summary.source === 'gemini' ? 'Written by Gemini.' : 'Rule-based summary (no Gemini key set).' });
  } catch (e) { next(e); }
});

module.exports = router;
