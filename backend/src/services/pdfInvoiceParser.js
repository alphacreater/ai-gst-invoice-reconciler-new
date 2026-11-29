// Real PDF invoice parsing (pdfjs-dist, the maintained PDF.js engine).
// Extracts text from a PDF invoice, then looks for the fields a GST bill
// normally carries. This is a best-effort extractor for simple, text-based
// PDFs (the kind a shop prints from Tally / a billing app). Scanned-image
// PDFs have no text layer — those are rejected with a clear error telling
// the user to upload a text PDF or a CSV instead (OCR is a future step).
// Never crashes on a bad file: every failure returns a clear, named error.
const GSTIN_RE = /\b[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]\b/;
const DATE_RE = /\b(\d{4}-\d{2}-\d{2}|\d{2}[/.-]\d{2}[/.-]\d{4})\b/;
const INV_NO_RE = /(?:invoice\s*(?:no\.?|number|#)|inv\.?\s*no\.?)\s*[:#]?\s*([A-Za-z0-9][A-Za-z0-9\-_/]{2,30})/i;
const MONEY_RE = /(?:total|grand total|amount payable|invoice value)\s*[:₹]?\s*₹?\s*([\d,]+\.\d{2}|[\d,]+)/i;

function normaliseDate(raw) {
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parts = raw.split(/[/.-]/);
  if (parts.length === 3) {
    const [d, m, y] = parts.map((p) => p.padStart(2, '0'));
    return `${y}-${m}-${d}`;
  }
  return raw;
}

async function extractText(buffer) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await getDocument({ data: new Uint8Array(buffer), standardFontDataUrl: undefined }).promise;
  const parts = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    parts.push(content.items.map((i) => i.str).join(' '));
  }
  return parts.join('\n').trim();
}

async function parsePdfInvoice(buffer, filename = 'invoice.pdf') {
  if (!buffer || buffer.length === 0) {
    const err = new Error('The PDF file is empty.');
    err.status = 400; err.code = 'EMPTY_FILE';
    throw err;
  }
  let text;
  try {
    text = await extractText(buffer);
  } catch {
    const err = new Error('Could not read this PDF. It may be corrupted or password-protected.');
    err.status = 400; err.code = 'PDF_UNREADABLE';
    throw err;
  }
  if (text.length < 20) {
    const err = new Error('This PDF has no readable text (it may be a scanned image). Upload a text-based PDF, or use the CSV upload instead.');
    err.status = 422; err.code = 'PDF_NO_TEXT';
    throw err;
  }
  const gstin = (text.match(GSTIN_RE) || [])[0] || '';
  const invNo = ((text.match(INV_NO_RE) || [])[1] || '').trim();
  const dateRaw = (text.match(DATE_RE) || [])[0] || '';
  const totalMatch = text.match(MONEY_RE);
  const totalAmount = totalMatch ? Number(totalMatch[1].replace(/,/g, '')) : NaN;

  const missing = [];
  if (!gstin) missing.push('seller GSTIN');
  if (!invNo) missing.push('invoice number');
  if (!dateRaw) missing.push('invoice date');
  if (!Number.isFinite(totalAmount)) missing.push('total amount');
  if (missing.length) {
    const err = new Error(`PDF was read, but these fields could not be found: ${missing.join(', ')}. Check the PDF is a normal GST bill, or use the CSV upload instead.`);
    err.status = 422; err.code = 'PDF_FIELDS_MISSING'; err.details = missing;
    throw err;
  }
  const taxableValue = Math.round((totalAmount / 1.18) * 100) / 100;
  const itcEligible = Math.round((totalAmount - taxableValue) * 100) / 100;
  return {
    invoiceNo: invNo,
    sellerName: 'Seller (from PDF)',
    sellerGstin: gstin,
    invoiceDate: normaliseDate(dateRaw),
    taxableValue,
    gstRate: 18,
    totalAmount,
    itcEligible,
    source: 'pdf',
    sourceFile: filename,
    warnings: ['Seller name and GST split (CGST/SGST) are not extracted from PDFs yet — verify the row before reconciling.'],
  };
}

module.exports = { parsePdfInvoice };
