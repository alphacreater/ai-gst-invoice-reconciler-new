// Seed data: 12 purchase invoices + GSTR-2B rows.
// 8 match cleanly, 3 have deliberate problems, 1 has a date warning.
// Expected demo result: matched 8, ITC eligible Rs 69,840, ITC loss Rs 10,260.
//   INV-009 MISSING_IN_2B        loss Rs 5,400
//   INV-010 MISMATCHED_AMOUNT    loss Rs   900  (ITC 9,000 vs 2B 8,100)
//   INV-011 WRONG_GSTIN          loss Rs 3,960
//   INV-012 DATE_MISMATCH        loss Rs     0
// GST rate is 18% on all rows, so ITC = taxable value x 0.18.

const invoices = [
  { invoiceNo: 'INV-001', sellerName: 'Sharma Traders', sellerGstin: '27AAKCS1234F1Z5', invoiceDate: '2026-10-02', taxableValue: 25000, gstRate: 18, totalAmount: 29500, itcEligible: 4500 },
  { invoiceNo: 'INV-002', sellerName: 'Patel Electronics', sellerGstin: '27AAKCP5678G1Z6', invoiceDate: '2026-10-05', taxableValue: 40000, gstRate: 18, totalAmount: 47200, itcEligible: 7200 },
  { invoiceNo: 'INV-003', sellerName: 'Gupta Textiles', sellerGstin: '27AAKCG9012H1Z7', invoiceDate: '2026-10-07', taxableValue: 15000, gstRate: 18, totalAmount: 17700, itcEligible: 2700 },
  { invoiceNo: 'INV-004', sellerName: 'Mehta Foods', sellerGstin: '27AAKCM3456J1Z8', invoiceDate: '2026-10-10', taxableValue: 60000, gstRate: 18, totalAmount: 70800, itcEligible: 10800 },
  { invoiceNo: 'INV-005', sellerName: 'Verma Hardware', sellerGstin: '27AAKCV7890K1Z9', invoiceDate: '2026-10-12', taxableValue: 20000, gstRate: 18, totalAmount: 23600, itcEligible: 3600 },
  { invoiceNo: 'INV-006', sellerName: 'Singh Auto Parts', sellerGstin: '27AAKCS1122L1Z1', invoiceDate: '2026-10-15', taxableValue: 35000, gstRate: 18, totalAmount: 41300, itcEligible: 6300 },
  { invoiceNo: 'INV-007', sellerName: 'Khan Traders', sellerGstin: '27AAKCK3344M1Z2', invoiceDate: '2026-10-18', taxableValue: 28000, gstRate: 18, totalAmount: 33040, itcEligible: 5040 },
  { invoiceNo: 'INV-008', sellerName: 'Joshi Pharma', sellerGstin: '27AAKCJ5566N1Z3', invoiceDate: '2026-10-20', taxableValue: 45000, gstRate: 18, totalAmount: 53100, itcEligible: 8100 },
  { invoiceNo: 'INV-009', sellerName: 'Yadav Stationery', sellerGstin: '27AAKCY7788P1Z4', invoiceDate: '2026-10-22', taxableValue: 30000, gstRate: 18, totalAmount: 35400, itcEligible: 5400 },
  { invoiceNo: 'INV-010', sellerName: 'Nair Electricals', sellerGstin: '27AAKCN9900Q1Z5', invoiceDate: '2026-10-25', taxableValue: 50000, gstRate: 18, totalAmount: 59000, itcEligible: 9000 },
  { invoiceNo: 'INV-011', sellerName: 'Das Furniture', sellerGstin: '27AAKCD1234R1Z6', invoiceDate: '2026-10-27', taxableValue: 22000, gstRate: 18, totalAmount: 25960, itcEligible: 3960 },
  { invoiceNo: 'INV-012', sellerName: 'Iyer Plastics', sellerGstin: '27AAKCI5678S1Z7', invoiceDate: '2026-10-28', taxableValue: 18000, gstRate: 18, totalAmount: 21240, itcEligible: 3240 },
];

// GSTR-2B: same as the bills, except the 3 deliberate problems.
const gstr2b = invoices.slice(0, 8).map((inv) => ({
  invoiceNo: inv.invoiceNo, sellerName: inv.sellerName, sellerGstin: inv.sellerGstin,
  invoiceDate: inv.invoiceDate, taxableValue: inv.taxableValue, gstRate: 18,
  totalAmount: inv.totalAmount, itcEligible: inv.itcEligible,
}));
// INV-009 is missing from 2B on purpose — no row is added for it.
// INV-010: 2B shows a lower amount (taxable 45,000 instead of 50,000).
gstr2b.push({ invoiceNo: 'INV-010', sellerName: 'Nair Electricals', sellerGstin: '27AAKCN9900Q1Z5', invoiceDate: '2026-10-25', taxableValue: 45000, gstRate: 18, totalAmount: 53100, itcEligible: 8100 });
// INV-011: 2B has a wrong GSTIN (last character 7 instead of 6).
gstr2b.push({ invoiceNo: 'INV-011', sellerName: 'Das Furniture', sellerGstin: '27AAKCD1234R1Z7', invoiceDate: '2026-10-27', taxableValue: 22000, gstRate: 18, totalAmount: 25960, itcEligible: 3960 });
// INV-012: 2B date is 12 days later than the bill.
gstr2b.push({ invoiceNo: 'INV-012', sellerName: 'Iyer Plastics', sellerGstin: '27AAKCI5678S1Z7', invoiceDate: '2026-11-09', taxableValue: 18000, gstRate: 18, totalAmount: 21240, itcEligible: 3240 });

module.exports = { invoices, gstr2b };
