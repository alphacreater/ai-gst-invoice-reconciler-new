// Environment config — validated once at startup. Never hard-code secrets.
// All values come from process.env / .env. Missing optional values get safe
// dev defaults; missing required production values fail loudly in production.
const Joi = require('joi');

const schema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().port().default(5000),
  MONGO_URI: Joi.string().uri().optional().allow(''),
  JWT_SECRET: Joi.string().min(16).default('dev-secret-change-me-in-production'),
  JWT_EXPIRES_IN: Joi.string().default('8h'),
  GEMINI_API_KEY: Joi.string().optional().allow(''),
  CORS_ORIGIN: Joi.string().default('http://localhost:5173'),
  RATE_LIMIT_MAX: Joi.number().default(300),
  MAX_FILE_MB: Joi.number().default(5),
}).unknown(true);

const { value, error } = schema.validate(process.env, { abortEarly: false });
if (error && process.env.NODE_ENV === 'production') {
  throw new Error(`Invalid environment config: ${error.message}`);
}
if (error) console.warn('[config] Env warnings (dev defaults in use):', error.message);

module.exports = {
  env: value.NODE_ENV,
  port: value.PORT,
  mongoUri: value.MONGO_URI || '',
  jwtSecret: value.JWT_SECRET,
  jwtExpiresIn: value.JWT_EXPIRES_IN,
  geminiApiKey: value.GEMINI_API_KEY || '',
  corsOrigin: value.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean),
  rateLimitMax: value.RATE_LIMIT_MAX,
  maxFileBytes: value.MAX_FILE_MB * 1024 * 1024,
  isProduction: value.NODE_ENV === 'production',
  isTest: value.NODE_ENV === 'test',
};
