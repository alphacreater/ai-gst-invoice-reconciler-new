const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const PDFDocument = require('pdfkit');
const app = require('../server');
const store = require('../src/store');
const { parsePdfInvoice } = require('../src/services/pdfInvoiceParser');

async function login(role = 'demo') {
  const creds = { demo: ['demo@reconciler.in', 'demo1234'], ca: ['ca@reconciler.in', 'ca1234'], admin: ['admin@reconciler.in', 'admin1234'] }[role];
  const res = await request(app).post('/api/auth/login').send({ email: creds[0], password: creds[1] });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body.token;
}

test('health reports store mode without leaking secrets', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.ok(!JSON.stringify(res.body).includes('GEMINI'));
});

test('auth: wrong password is 401, protected routes need a token, demo login works', async () => {
  assert.equal((await request(app).post('/api/auth/login').send({ email: 'demo@reconciler.in', password: 'wrong' })).status, 401);
  assert.equal((await request(app).get('/api/invoices')).status, 401);
  const token = await login();
  const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
  assert.equal(me.body.user.role, 'Trader');
});

test('seed invoices load (12) and reconcile returns the known demo numbers', async () => {
  await store.resetToSeed();
  const token = await login('ca');
  const inv = await request(app).get('/api/invoices').set('Authorization', `Bearer ${token}`);
  assert.equal(inv.body.invoices.length, 12);
  const rec = await request(app).post('/api/reconcile/run').set('Authorization', `Bearer ${token}`);
  assert.equal(rec.status, 200);
  assert.equal(rec.body.summary.totalItcLoss, 10260);
  assert.equal(rec.body.summary.matched, 8);
  assert.ok(rec.body.results.every((r) => typeof r.confidence === 'number' && Array.isArray(r.auditTrail)));
});

test('validation: bad GSTIN is rejected with 400; Trader cannot run reconcile (403)', async () => {
  const token = await login('demo');
  const bad = await request(app).post('/api/invoices').set('Authorization', `Bearer ${token}`).send({
    invoiceNo: 'INV-999', sellerName: 'Bad', sellerGstin: 'NOTAGSTIN', invoiceDate: '2026-10-01', taxableValue: 100, totalAmount: 118, itcEligible: 18,
  });
  assert.equal(bad.status, 400);
  assert.equal((await request(app).post('/api/reconcile/run').set('Authorization', `Bearer ${token}`)).status, 403);
});

test('CSV upload adds invoices; CSV export contains the verdicts; AI summary works without a key', async () => {
  await store.resetToSeed();
  const token = await login('ca');
  const csv = 'invoiceNo,sellerName,sellerGstin,invoiceDate,taxableValue,gstRate,totalAmount,itcEligible\nINV-200,New Traders,27AAKCN1111A1Z1,2026-10-03,10000,18,11800,1800\n';
  const up = await request(app).post('/api/invoices/upload').set('Authorization', `Bearer ${token}`).attach('file', Buffer.from(csv), 'extra.csv');
  assert.equal(up.status, 201); assert.equal(up.body.added, 1);
  const exp = await request(app).get('/api/reconcile/export.csv').set('Authorization', `Bearer ${token}`);
  assert.equal(exp.status, 200); assert.match(exp.text, /MISSING_IN_2B/);
  const ai = await request(app).get('/api/reconcile/ai-summary').set('Authorization', `Bearer ${token}`);
  assert.equal(ai.body.source, 'rule-based');
  assert.match(ai.body.text, /12,060/);
  await store.resetToSeed();
});

test('PDF parser extracts GSTIN, invoice no, date and total from a real PDF', async () => {
  const buf = await new Promise((resolve, reject) => {
    const doc = new PDFDocument();
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.text('TAX INVOICE\nInvoice No: INV-777\nDate: 2026-10-05\nSeller GSTIN: 27AAKCS1234F1Z5\nGrand Total: 11800.00');
    doc.end();
  });
  const parsed = await parsePdfInvoice(buf, 'test.pdf');
  assert.equal(parsed.invoiceNo, 'INV-777');
  assert.equal(parsed.sellerGstin, '27AAKCS1234F1Z5');
  assert.equal(parsed.invoiceDate, '2026-10-05');
  assert.equal(parsed.totalAmount, 11800);
  await assert.rejects(() => parsePdfInvoice(Buffer.from('not a pdf at all, just text that is long enough to pass the length check but has no fields'), 'bad.pdf'));
});
