// Data store.
// Primary store: MongoDB via Mongoose when connected (see config/db.js).
// Fallback store: plain in-memory arrays — used when MONGO_URI is missing or
// Mongo is not running. The API and the matching engine do not care which
// store is active, so tests and demos work anywhere.
const { isMongoConnected } = require('../config/db');
const { Invoice, Gstr2bEntry } = require('../models');
const seed = require('../seed/seedData');

let memory = {
  invoices: JSON.parse(JSON.stringify(seed.invoices)),
  gstr2b: JSON.parse(JSON.stringify(seed.gstr2b)),
  lastReconciliation: null,
};

function clean(row) {
  if (!row) return row;
  const out = { ...row };
  delete out._id; delete out.__v; delete out.createdAt; delete out.updatedAt;
  return out;
}

async function getInvoices() {
  if (isMongoConnected()) return (await Invoice.find().lean()).map(clean);
  return memory.invoices;
}
async function getGstr2b() {
  if (isMongoConnected()) return (await Gstr2bEntry.find().lean()).map(clean);
  return memory.gstr2b;
}
async function setInvoices(rows) {
  if (isMongoConnected()) {
    await Invoice.deleteMany({});
    if (rows.length) await Invoice.insertMany(rows);
  }
  memory.invoices = rows;
}
async function setGstr2b(rows) {
  if (isMongoConnected()) {
    await Gstr2bEntry.deleteMany({});
    if (rows.length) await Gstr2bEntry.insertMany(rows);
  }
  memory.gstr2b = rows;
}
async function addInvoices(rows) {
  const current = await getInvoices();
  const merged = [...current, ...rows];
  await setInvoices(merged);
  return merged;
}
async function addGstr2b(rows) {
  const current = await getGstr2b();
  const merged = [...current, ...rows];
  await setGstr2b(merged);
  return merged;
}
async function resetToSeed() {
  const inv = JSON.parse(JSON.stringify(seed.invoices));
  const g = JSON.parse(JSON.stringify(seed.gstr2b));
  await setInvoices(inv);
  await setGstr2b(g);
  memory.lastReconciliation = null;
  return { invoices: inv, gstr2b: g };
}
function setLastReconciliation(result) { memory.lastReconciliation = result; }
function getLastReconciliation() { return memory.lastReconciliation; }
function storeMode() { return isMongoConnected() ? 'mongodb' : 'memory'; }

module.exports = {
  getInvoices, getGstr2b, setInvoices, setGstr2b, addInvoices, addGstr2b,
  resetToSeed, setLastReconciliation, getLastReconciliation, storeMode,
};
