const mongoose = require('mongoose');

const invoiceSchema = new mongoose.Schema({
  invoiceNo: { type: String, required: true, trim: true },
  sellerName: { type: String, required: true },
  sellerGstin: { type: String, required: true, uppercase: true, trim: true, match: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/ },
  invoiceDate: { type: String, required: true },
  taxableValue: { type: Number, required: true, min: 0 },
  gstRate: { type: Number, default: 18 },
  totalAmount: { type: Number, required: true, min: 0 },
  itcEligible: { type: Number, required: true, min: 0 },
  source: { type: String, enum: ['seed', 'csv', 'pdf', 'manual'], default: 'manual' },
  ownerEmail: { type: String, lowercase: true, trim: true },
}, { timestamps: true });
invoiceSchema.index({ invoiceNo: 1, sellerGstin: 1 });

const gstr2bSchema = new mongoose.Schema({
  invoiceNo: { type: String, required: true, trim: true },
  sellerName: { type: String, required: true },
  sellerGstin: { type: String, required: true, uppercase: true, trim: true },
  invoiceDate: { type: String, required: true },
  taxableValue: { type: Number, required: true, min: 0 },
  gstRate: { type: Number, default: 18 },
  totalAmount: { type: Number, required: true, min: 0 },
  itcEligible: { type: Number, required: true, min: 0 },
}, { timestamps: true });
gstr2bSchema.index({ invoiceNo: 1, sellerGstin: 1 });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['Admin', 'CA', 'Trader'], default: 'Trader' },
}, { timestamps: true });

const runSchema = new mongoose.Schema({
  runAt: { type: Date, default: Date.now },
  runBy: { type: String },
  summary: { type: Object, required: true },
  results: { type: Array, required: true },
}, { timestamps: true });

module.exports = {
  Invoice: mongoose.model('Invoice', invoiceSchema),
  Gstr2bEntry: mongoose.model('Gstr2bEntry', gstr2bSchema),
  User: mongoose.model('User', userSchema),
  ReconciliationRun: mongoose.model('ReconciliationRun', runSchema),
};
