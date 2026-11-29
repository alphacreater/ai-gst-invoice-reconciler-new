// Joi validation schemas for every write endpoint.
const Joi = require('joi');

const GSTIN = Joi.string().pattern(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/).messages({
  'string.pattern.base': 'sellerGstin must be a valid 15-character GSTIN (e.g. 27AAKCS1234F1Z5).',
});

const invoiceSchema = Joi.object({
  invoiceNo: Joi.string().trim().min(1).max(40).required(),
  sellerName: Joi.string().trim().min(1).max(120).required(),
  sellerGstin: GSTIN.required(),
  invoiceDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required().messages({ 'string.pattern.base': 'invoiceDate must be YYYY-MM-DD.' }),
  taxableValue: Joi.number().min(0).required(),
  gstRate: Joi.number().valid(0, 5, 12, 18, 28).default(18),
  totalAmount: Joi.number().min(0).required(),
  itcEligible: Joi.number().min(0).required(),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(1).required(),
});

const registerSchema = Joi.object({
  name: Joi.string().trim().min(2).max(80).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(8).max(72).required(),
  role: Joi.string().valid('CA', 'Trader').default('Trader'),
});

module.exports = { invoiceSchema, loginSchema, registerSchema };
