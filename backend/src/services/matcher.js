// AI GST Invoice Reconciler — matching engine (deterministic, rule-based)
//
// Matches a purchase invoice against GSTR-2B rows by GSTIN + invoice number
// + date + amount, with tolerances:
//   amount tolerance : Rs 1   (a Re 1 rounding difference is not a mismatch)
//   date tolerance   : 3 days (a bill filed 1-3 days late is a warning, not a
//                              mismatch — it still matches, with lower confidence)
//
// Statuses, in priority order:
//   MATCHED            — everything agrees, ITC is safe
//   DATE_MISMATCH      — amount + GSTIN agree, dates differ by > 3 days; no ITC loss
//   MISMATCHED_AMOUNT  — 2B amount / ITC is lower than the bill; only the difference is lost
//   WRONG_GSTIN        — same invoice no. + amount, but GSTIN differs; ITC cannot be claimed
//   MISSING_IN_2B      — no 2B row for this invoice at all; full ITC is at risk
//
// Every result carries:
//   confidence  — 0-100, how sure the engine is about this verdict
//   auditTrail  — one entry per check (invoiceNo, gstin, amount, date), each with
//                 passed true/false and a plain-English detail, so a CA can see
//                 exactly WHY a row matched or failed (the audit trail).
//   itcLoss     — rupees at risk (see rules below)
//
// ITC loss (rupees):
//   MISSING_IN_2B / WRONG_GSTIN : full itcEligible of the purchase invoice
//   MISMATCHED_AMOUNT           : max(0, invoice ITC - 2B ITC)
//   DATE_MISMATCH / MATCHED     : 0

const AMOUNT_TOLERANCE_RS = 1;
const DATE_TOLERANCE_DAYS = 3;

function normInvoiceNo(v) {
  return String(v || '').toUpperCase().replace(/[\s\-_/]/g, '');
}
function normGstin(v) {
  return String(v || '').toUpperCase().replace(/\s/g, '');
}
function toNumber(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
function parseDate(v) {
  const d = new Date(String(v || '').slice(0, 10));
  return Number.isNaN(d.getTime()) ? null : d;
}
function dateDiffDays(a, b) {
  const da = parseDate(a);
  const db = parseDate(b);
  if (!da || !db) return null;
  return Math.round(Math.abs(da - db) / (1000 * 60 * 60 * 24));
}

const CONFIDENCE = { MATCHED: 100, DATE_MISMATCH: 85, MISMATCHED_AMOUNT: 70, WRONG_GSTIN: 55, MISSING_IN_2B: 0 };

function base(invoice, status, matchedGstr2b, itcLoss, reason, auditTrail) {
  return {
    invoiceNo: invoice.invoiceNo, seller: invoice.sellerName, sellerGstin: invoice.sellerGstin,
    invoiceDate: invoice.invoiceDate, totalAmount: toNumber(invoice.totalAmount),
    itcEligible: toNumber(invoice.itcEligible), status, matchedGstr2b,
    itcLoss, reason, confidence: CONFIDENCE[status], auditTrail,
  };
}

function matchOne(invoice, gstr2bRows) {
  const invNo = normInvoiceNo(invoice.invoiceNo);
  const gstin = normGstin(invoice.sellerGstin);
  const amount = toNumber(invoice.totalAmount);
  const itc = toNumber(invoice.itcEligible);

  const byNo = gstr2bRows.filter((r) => normInvoiceNo(r.invoiceNo) === invNo);
  if (byNo.length === 0) {
    return base(invoice, 'MISSING_IN_2B', null, itc,
      'No matching row in GSTR-2B. The seller has not reported this invoice yet, so the full ITC is at risk.',
      [
        { check: 'invoiceNo', passed: false, detail: `No GSTR-2B row with invoice number ${invoice.invoiceNo}.` },
        { check: 'gstin', passed: false, detail: 'Not checked — no candidate row to compare.' },
        { check: 'amount', passed: false, detail: 'Not checked — no candidate row to compare.' },
        { check: 'date', passed: false, detail: 'Not checked — no candidate row to compare.' },
      ]);
  }

  const byNoGstin = byNo.filter((r) => normGstin(r.sellerGstin) === gstin);
  if (byNoGstin.length === 0) {
    const r = byNo[0];
    return base(invoice, 'WRONG_GSTIN', r, itc,
      `GSTR-2B shows GSTIN ${r.sellerGstin} for this invoice number, but the bill shows ${invoice.sellerGstin}. Ask the seller to correct the GSTIN.`,
      [
        { check: 'invoiceNo', passed: true, detail: `Invoice number ${invoice.invoiceNo} found in GSTR-2B.` },
        { check: 'gstin', passed: false, detail: `Bill GSTIN ${invoice.sellerGstin} != 2B GSTIN ${r.sellerGstin}.` },
        { check: 'amount', passed: Math.abs(amount - toNumber(r.totalAmount)) <= AMOUNT_TOLERANCE_RS, detail: `Bill Rs ${amount} vs 2B Rs ${toNumber(r.totalAmount)}.` },
        { check: 'date', passed: dateDiffDays(invoice.invoiceDate, r.invoiceDate) === 0, detail: `Bill ${String(invoice.invoiceDate).slice(0, 10)} vs 2B ${String(r.invoiceDate).slice(0, 10)}.` },
      ]);
  }

  const row = byNoGstin[0];
  const rowAmount = toNumber(row.totalAmount);
  const rowItc = toNumber(row.itcEligible);
  const amountDiff = Math.abs(amount - rowAmount);
  const dayDiff = dateDiffDays(invoice.invoiceDate, row.invoiceDate);
  const audit = [
    { check: 'invoiceNo', passed: true, detail: `Invoice number ${invoice.invoiceNo} found in GSTR-2B.` },
    { check: 'gstin', passed: true, detail: `GSTIN ${invoice.sellerGstin} matches GSTR-2B.` },
    { check: 'amount', passed: amountDiff <= AMOUNT_TOLERANCE_RS, detail: `Bill Rs ${amount} vs 2B Rs ${rowAmount} (difference Rs ${amountDiff}, tolerance Rs ${AMOUNT_TOLERANCE_RS}).` },
    { check: 'date', passed: dayDiff !== null && dayDiff <= DATE_TOLERANCE_DAYS, detail: `Bill ${String(invoice.invoiceDate).slice(0, 10)} vs 2B ${String(row.invoiceDate).slice(0, 10)} (difference ${dayDiff === null ? 'unknown' : `${dayDiff} day(s)`}, tolerance ${DATE_TOLERANCE_DAYS} days).` },
  ];

  if (amountDiff > AMOUNT_TOLERANCE_RS) {
    const loss = Math.max(0, itc - rowItc);
    return base(invoice, 'MISMATCHED_AMOUNT', row, loss,
      `Bill total is Rs ${amount}, but GSTR-2B shows Rs ${rowAmount}. ITC loss is Rs ${loss} (the difference).`, audit);
  }
  if (dayDiff !== null && dayDiff > DATE_TOLERANCE_DAYS) {
    return base(invoice, 'DATE_MISMATCH', row, 0,
      `Amount and GSTIN match, but the bill date (${String(invoice.invoiceDate).slice(0, 10)}) and GSTR-2B date (${String(row.invoiceDate).slice(0, 10)}) differ by ${dayDiff} days.`, audit);
  }
  // Small date difference (1-3 days) still matches, with a note in the audit trail.
  const reason = dayDiff > 0
    ? `Invoice number, GSTIN and amount match GSTR-2B. Dates differ by ${dayDiff} day(s), within the ${DATE_TOLERANCE_DAYS}-day tolerance. ITC is safe.`
    : 'Invoice number, GSTIN, amount and date all match GSTR-2B. ITC is safe.';
  return base(invoice, 'MATCHED', row, 0, reason, audit);
}

function reconcile(invoices, gstr2bRows) {
  const results = invoices.map((inv) => matchOne(inv, gstr2bRows));
  const byStatus = (s) => results.filter((r) => r.status === s).length;
  const summary = {
    totalInvoices: invoices.length,
    totalItcEligible: results.reduce((s, r) => s + r.itcEligible, 0),
    totalItcLoss: results.reduce((s, r) => s + r.itcLoss, 0),
    matched: byStatus('MATCHED'),
    missing: byStatus('MISSING_IN_2B'),
    mismatchedAmount: byStatus('MISMATCHED_AMOUNT'),
    wrongGstin: byStatus('WRONG_GSTIN'),
    dateMismatch: byStatus('DATE_MISMATCH'),
  };
  summary.totalItcSafe = summary.totalItcEligible - summary.totalItcLoss;
  return { results, summary, runAt: new Date().toISOString(), tolerances: { amountRs: AMOUNT_TOLERANCE_RS, dateDays: DATE_TOLERANCE_DAYS } };
}

module.exports = { reconcile, matchOne, normInvoiceNo, normGstin, AMOUNT_TOLERANCE_RS, DATE_TOLERANCE_DAYS };
