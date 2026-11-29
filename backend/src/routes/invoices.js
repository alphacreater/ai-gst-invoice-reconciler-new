const express = require('express');
const multer = require('multer');
const config = require('../config/env');
const { authRequired, requireRole } = require('../middleware/auth');
const { validateBody } = require('../middleware/errorHandler');
const { invoiceSchema } = require('./validation');
const store = require('../store');
const { parseCsv } = require('../services/csvParser');
const { parsePdfInvoice } = require('../services/pdfInvoiceParser');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxFileBytes },
  fileFilter: (req, file, cb) => {
    const ok = /\.(csv|pdf)$/i.test(file.originalname) || ['text/csv', 'application/pdf'].includes(file.mimetype);
    cb(ok ? null : new Error('Only .csv and .pdf files are allowed.'), ok);
  },
});

router.use(authRequired);

router.get('/', async (req, res, next) => {
  try { res.json({ invoices: await store.getInvoices(), store: store.storeMode() }); } catch (e) { next(e); }
});

router.post('/', requireRole('Admin', 'CA', 'Trader'), validateBody(invoiceSchema), async (req, res, next) => {
  try {
    const rows = await store.addInvoices([{ ...req.body, source: 'manual', ownerEmail: req.user.email }]);
    res.status(201).json({ added: 1, total: rows.length });
  } catch (e) { next(e); }
});

// Upload CSV (many invoices) or a single PDF invoice.
router.post('/upload', requireRole('Admin', 'CA', 'Trader'), upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) { const e = new Error('No file uploaded. Send a .csv or .pdf file as field "file".'); e.status = 400; throw e; }
    if (/\.pdf$/i.test(req.file.originalname)) {
      const row = await parsePdfInvoice(req.file.buffer, req.file.originalname);
      const rows = await store.addInvoices([{ ...row, ownerEmail: req.user.email }]);
      return res.status(201).json({ added: 1, total: rows.length, rows: [row], warnings: row.warnings || [] });
    }
    const { rows, errors } = parseCsv(req.file.buffer.toString('utf8'));
    if (!rows.length) { const e = new Error(errors[0] || 'No valid invoice rows found in the CSV.'); e.status = 400; e.details = errors; throw e; }
    const withSource = rows.map((r) => ({ ...r, source: 'csv', ownerEmail: req.user.email }));
    const all = await store.addInvoices(withSource);
    res.status(201).json({ added: rows.length, total: all.length, errors });
  } catch (e) { next(e); }
});

router.post('/reset-seed', requireRole('Admin'), async (req, res, next) => {
  try { const s = await store.resetToSeed(); res.json({ message: 'Seed data restored.', invoices: s.invoices.length, gstr2b: s.gstr2b.length }); } catch (e) { next(e); }
});

module.exports = router;
