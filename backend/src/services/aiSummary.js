// AI summary — Gemini-ready, with a safe rule-based fallback.
//
// If GEMINI_API_KEY is set in .env, this calls Google Gemini
// (generativelanguage.googleapis.com, model gemini-1.5-flash) to write a
// short summary in simple English from the reconciliation numbers.
// If no key is set, or the call fails, it NEVER crashes: it returns the
// rule-based summary built from the same numbers. That is what the demo
// and the tests use.
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';

function ruleBasedSummary(summary, results) {
  const problems = results.filter((r) => r.status !== 'MATCHED');
  const lines = [
    `You checked ${summary.totalInvoices} purchase invoices. ${summary.matched} match GSTR-2B, and ${problems.length} have a problem.`,
    `Total ITC you can claim is Rs ${summary.totalItcEligible.toLocaleString('en-IN')}. You may lose Rs ${summary.totalItcLoss.toLocaleString('en-IN')} if these are not fixed.`,
  ];
  if (summary.missing) lines.push(`${summary.missing} invoice(s) are missing in GSTR-2B — ask those sellers to file them.`);
  if (summary.mismatchedAmount) lines.push(`${summary.mismatchedAmount} invoice(s) have a different amount in GSTR-2B — check the bill total with the seller.`);
  if (summary.wrongGstin) lines.push(`${summary.wrongGstin} invoice(s) have a wrong GSTIN in GSTR-2B — the seller must correct it, or you cannot claim that ITC.`);
  if (summary.dateMismatch) lines.push(`${summary.dateMismatch} invoice(s) have a different date in GSTR-2B — confirm the correct date with the seller.`);
  if (problems.length === 0) lines.push('Everything matches. No action is needed this month.');
  return lines.join(' ');
}

async function geminiSummary(summary) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const prompt = `Write a 4-sentence summary in very simple English for a small Indian trader. ` +
    `Reconciliation: ${summary.totalInvoices} invoices, ${summary.matched} matched, ` +
    `${summary.missing} missing in GSTR-2B, ${summary.mismatchedAmount} amount mismatches, ` +
    `${summary.wrongGstin} wrong GSTIN, ${summary.dateMismatch} date mismatches. ` +
    `Total ITC Rs ${summary.totalItcEligible}, ITC at risk Rs ${summary.totalItcLoss}. ` +
    `Say what to do first. Do not invent numbers.`;
  try {
    const res = await fetch(`${GEMINI_URL}?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join(' ');
    return text ? String(text).trim() : null;
  } catch {
    return null;
  }
}

async function aiSummary(summary, results) {
  const rule = ruleBasedSummary(summary, results);
  const gemini = await geminiSummary(summary, results);
  if (gemini) return { source: 'gemini', text: gemini, fallback: rule };
  return { source: 'rule-based', text: rule, fallback: null };
}

module.exports = { aiSummary, ruleBasedSummary };
