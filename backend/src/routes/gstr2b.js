const express = require('express');
const multer = require('multer');
const config = require('../config/env');
const { authRequired, requireRole } = require('../middleware/auth');
const store = require('../store');
const { parseCsv } = require('../services/csvParser');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxFileBytes },
  fileFilter: (req, file, cb) => {
    const ok = /\.csv$/i.test(file.originalname) || file.mimetype === 'text/csv';
    cb(ok ? null : new Error('Only .csv files are allowed for GSTR-2B.'), ok);
  },
});

router.use(authRequired);

router.get('/', async (req, res, next) => {
  try { res.json({ gstr2b: await store.getGstr2b(), store: store.storeMode() }); } catch (e) { next(e); }
});

router.post('/upload', requireRole('Admin', 'CA'), upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) { const e = new Error('No file uploaded. Send a .csv file as field "file".'); e.status = 400; throw e; }
    const { rows, errors } = parseCsv(req.file.buffer.toString('utf8'));
    if (!rows.length) { const e = new Error(errors[0] || 'No valid GSTR-2B rows found in the CSV.'); e.status = 400; e.details = errors; throw e; }
    const all = await store.addGstr2b(rows);
    res.status(201).json({ added: rows.length, total: all.length, errors });
  } catch (e) { next(e); }
});

module.exports = router;
