require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const config = require('./src/config/env');
const { logger } = require('./src/config/logger');
const { connectDB } = require('./src/config/db');
const { errorHandler, notFound } = require('./src/middleware/errorHandler');
const { initUsers } = require('./src/store/users');
const store = require('./src/store');

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan('combined', { stream: { write: (m) => logger.info(m.trim()) } }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: config.rateLimitMax, standardHeaders: true, legacyHeaders: false }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 50, standardHeaders: true, legacyHeaders: false }), require('./src/routes/auth'));

app.get('/api/health', (req, res) => res.json({ ok: true, store: store.storeMode(), env: config.env, gemini: Boolean(config.geminiApiKey) }));
app.use('/api/invoices', require('./src/routes/invoices'));
app.use('/api/gstr2b', require('./src/routes/gstr2b'));
app.use('/api/reconcile', require('./src/routes/reconcile'));
app.use(notFound);
app.use(errorHandler);

async function start() {
  await connectDB();
  await initUsers();
  app.listen(config.port, () => logger.info(`AI GST Invoice Reconciler backend listening on port ${config.port} (store: ${store.storeMode()})`));
}

if (require.main === module) {
  start().catch((err) => { logger.error('Failed to start server', { message: err.message }); process.exit(1); });
}

module.exports = app;
