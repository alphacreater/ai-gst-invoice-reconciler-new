const test = require('node:test');
const assert = require('node:assert/strict');
const { reconcile, matchOne } = require('../src/services/matcher');
const seed = require('../src/seed/seedData');
const { parseCsv } = require('../src/services/csvParser');

const inv = (o) => ({ invoiceNo: 'INV-100', sellerName: 'Test Traders', sellerGstin: '27AAKCS1234F1Z5', invoiceDate: '2026-10-02', taxableValue: 10000, gstRate: 18, totalAmount: 11800, itcEligible: 1800, ...o });
const row = (o) => ({ invoiceNo: 'INV-100', sellerName: 'Test Traders', sellerGstin: '27AAKCS1234F1Z5', invoiceDate: '2026-10-02', taxableValue: 10000, gstRate: 18, totalAmount: 11800, itcEligible: 1800, ...o });

test('seed demo: 12 invoices, 8 matched, ITC eligible 69,840, ITC loss 10,260', () => {
  const { summary } = reconcile(seed.invoices, seed.gstr2b);
  assert.equal(summary.totalInvoices, 12);
  assert.equal(summary.matched, 8);
  assert.equal(summary.missing, 1);
  assert.equal(summary.mismatchedAmount, 1);
  assert.equal(summary.wrongGstin, 1);
  assert.equal(summary.dateMismatch, 1);
  assert.equal(summary.totalItcEligible, 69840);
  assert.equal(summary.totalItcLoss, 10260);
  assert.equal(summary.totalItcSafe, 59580);
});

test('seed deliberate problems have the right loss each', () => {
  const { results } = reconcile(seed.invoices, seed.gstr2b);
  const byNo = Object.fromEntries(results.map((r) => [r.invoiceNo, r]));
  assert.equal(byNo['INV-009'].status, 'MISSING_IN_2B'); assert.equal(byNo['INV-009'].itcLoss, 5400);
  assert.equal(byNo['INV-010'].status, 'MISMATCHED_AMOUNT'); assert.equal(byNo['INV-010'].itcLoss, 900);
  assert.equal(byNo['INV-011'].status, 'WRONG_GSTIN'); assert.equal(byNo['INV-011'].itcLoss, 3960);
  assert.equal(byNo['INV-012'].status, 'DATE_MISMATCH'); assert.equal(byNo['INV-012'].itcLoss, 0);
});

test('exact match: confidence 100, audit trail all passed', () => {
  const r = matchOne(inv(), [row()]);
  assert.equal(r.status, 'MATCHED'); assert.equal(r.confidence, 100); assert.equal(r.itcLoss, 0);
  assert.ok(r.auditTrail.every((a) => a.passed));
});

test('Rs 1 amount difference is within tolerance; Rs 100 is a mismatch', () => {
  assert.equal(matchOne(inv(), [row({ totalAmount: 11801 })]).status, 'MATCHED');
  const r = matchOne(inv(), [row({ totalAmount: 11900, itcEligible: 1800 })]);
  assert.equal(r.status, 'MISMATCHED_AMOUNT');
});

test('date within 3 days still matches; 12 days is a date mismatch', () => {
  assert.equal(matchOne(inv(), [row({ invoiceDate: '2026-10-04' })]).status, 'MATCHED');
  assert.equal(matchOne(inv(), [row({ invoiceDate: '2026-10-14' })]).status, 'DATE_MISMATCH');
});

test('invoice number is case/space-insensitive; wrong GSTIN is flagged, not matched', () => {
  assert.equal(matchOne(inv({ invoiceNo: ' inv-100 ' }), [row()]).status, 'MATCHED');
  const r = matchOne(inv(), [row({ sellerGstin: '27AAKCS1234F1Z6' })]);
  assert.equal(r.status, 'WRONG_GSTIN'); assert.equal(r.itcLoss, 1800); assert.equal(r.confidence, 55);
});

test('missing in 2B loses full ITC with confidence 0', () => {
  const r = matchOne(inv(), []);
  assert.equal(r.status, 'MISSING_IN_2B'); assert.equal(r.itcLoss, 1800); assert.equal(r.confidence, 0);
});

test('CSV parser reads the sample files and computes ITC when missing', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const csv = fs.readFileSync(path.join(__dirname, '..', 'sample-data', 'purchase_invoices.csv'), 'utf8');
  const { rows, errors } = parseCsv(csv);
  assert.equal(errors.length, 0); assert.equal(rows.length, 12); assert.equal(rows[0].itcEligible, 4500);
  const bad = parseCsv('invoiceNo,sellerName\nINV-1,X');
  assert.equal(bad.rows.length, 0); assert.ok(bad.errors.length > 0);
});
