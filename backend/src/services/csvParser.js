// Minimal CSV parser — no extra dependency, easy to explain.
// Expected header (case-insensitive, spaces allowed):
//   invoiceNo,sellerName,sellerGstin,invoiceDate,taxableValue,gstRate,totalAmount,itcEligible
// Example row:
//   INV-001,Sharma Traders,27AAKCS1234F1Z5,2026-10-02,25000,18,29500,4500
// Handles quoted fields that contain commas. Numbers are parsed as numbers;
// if itcEligible is missing it is computed as taxableValue * gstRate / 100.

function splitCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim()); cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out.map((v) => v.replace(/^"|"$/g, ''));
}

function parseCsv(text) {
  const lines = String(text || '').split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length < 2) return { rows: [], errors: ['CSV needs a header row and at least one data row.'] };
  const header = splitCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const required = ['invoiceno', 'sellername', 'sellergstin', 'invoicedate', 'taxablevalue', 'totalamount'];
  const missing = required.filter((r) => !header.includes(r));
  if (missing.length) return { rows: [], errors: [`Missing columns: ${missing.join(', ')}`] };
  const rows = [];
  const errors = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = splitCsvLine(lines[i]);
    const obj = {};
    header.forEach((h, j) => { obj[h] = vals[j] ?? ''; });
    const taxable = Number(obj.taxablevalue);
    const rate = Number(obj.gstrate || 18);
    const total = Number(obj.totalamount);
    if (!obj.invoiceno || !obj.sellergstin || !Number.isFinite(total)) {
      errors.push(`Row ${i + 1}: needs invoiceNo, sellerGstin and a numeric totalAmount.`);
      continue;
    }
    rows.push({
      invoiceNo: obj.invoiceno,
      sellerName: obj.sellername || 'Unknown seller',
      sellerGstin: String(obj.sellergstin).toUpperCase(),
      invoiceDate: obj.invoicedate,
      taxableValue: Number.isFinite(taxable) ? taxable : 0,
      gstRate: Number.isFinite(rate) ? rate : 18,
      totalAmount: total,
      itcEligible: obj.itceligible !== '' && obj.itceligible !== undefined
        ? Number(obj.itceligible)
        : Math.round((Number.isFinite(taxable) ? taxable : 0) * (Number.isFinite(rate) ? rate : 18) / 100),
    });
  }
  return { rows, errors };
}

module.exports = { parseCsv };
