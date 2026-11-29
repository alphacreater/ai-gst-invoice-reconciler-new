// Structured logging. Never log secrets: keys/tokens/passwords are redacted
// by the formatter before anything reaches the console.
const winston = require('winston');

const SECRET_KEYS = ['api_key', 'apikey', 'gemini', 'jwt_secret', 'password', 'token', 'authorization', 'mongo_uri'];
function redact(obj) {
  if (typeof obj !== 'object' || obj === null) return obj;
  const out = Array.isArray(obj) ? [...obj] : { ...obj };
  for (const k of Object.keys(out)) {
    if (SECRET_KEYS.some((s) => k.toLowerCase().includes(s))) out[k] = '[REDACTED]';
    else if (typeof out[k] === 'object') out[k] = redact(out[k]);
  }
  return out;
}

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.printf(({ timestamp, level, message, ...meta }) => {
      const m = Object.keys(meta).length ? ` ${JSON.stringify(redact(meta))}` : '';
      return `${timestamp} [${level}] ${message}${m}`;
    }),
  ),
  transports: [new winston.transports.Console()],
});

module.exports = { logger, redact };
