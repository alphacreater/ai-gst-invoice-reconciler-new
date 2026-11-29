import { useEffect, useMemo, useState } from 'react';
import { api } from './api/client.js';

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const STATUS_LABEL = {
  MATCHED: 'Matched', MISSING_IN_2B: 'Missing in 2B', MISMATCHED_AMOUNT: 'Amount mismatch',
  WRONG_GSTIN: 'Wrong GSTIN', DATE_MISMATCH: 'Date mismatch',
};

function Donut({ matched, problems }) {
  const total = matched + problems || 1;
  const pct = Math.round((matched / total) * 100);
  const r = 52; const c = 2 * Math.PI * r;
  return (
    <div className="donut-wrap">
      <svg width="140" height="140" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r={r} fill="none" stroke="#e5e7eb" strokeWidth="16" />
        <circle cx="70" cy="70" r={r} fill="none" stroke="#16a34a" strokeWidth="16"
          strokeDasharray={`${(pct / 100) * c} ${c}`} strokeLinecap="round" transform="rotate(-90 70 70)" />
        <text x="70" y="66" textAnchor="middle" className="donut-pct">{pct}%</text>
        <text x="70" y="86" textAnchor="middle" className="donut-sub">matched</text>
      </svg>
      <p>{matched} of {total} invoices match GSTR-2B.</p>
    </div>
  );
}

function BarChart({ summary }) {
  // "Problems by type" — only the problem rows. The Matched bar used to sit
  // here too, and at 8 it dwarfed the real problems (1–2 each) into slivers.
  const items = [
    ['Missing in 2B', summary.missing, '#dc2626'],
    ['Amount mismatch', summary.mismatchedAmount, '#d97706'],
    ['Wrong GSTIN', summary.wrongGstin, '#7c3aed'],
    ['Date mismatch', summary.dateMismatch, '#0284c7'],
  ];
  const max = Math.max(1, ...items.map((i) => i[1]));
  return (
    <div className="bars">
      {items.map(([label, value, color]) => (
        <div key={label} className="bar-row">
          <span>{label}</span>
          <div className="bar-track"><div className="bar-fill" style={{ width: `${(value / max) * 100}%`, background: color }} /></div>
          <b>{value}</b>
        </div>
      ))}
    </div>
  );
}

// Turn a backend error into one short line of simple English. Anything
// unrecognised is passed through as-is so no detail is lost.
function friendlyError(msg) {
  const m = String(msg || 'Something went wrong.');
  if (/invalid or expired token|login required/i.test(m)) return 'Your session ended. Please log in again.';
  if (/only \.csv files are allowed for gstr-2b/i.test(m)) return 'Please upload a .csv file for GSTR-2B.';
  if (/only \.csv and \.pdf files are allowed/i.test(m)) return 'Please upload a .csv file or a PDF invoice.';
  if (/no file uploaded/i.test(m)) return 'Please choose a file first, then upload it.';
  if (/no valid (invoice|gstr-2b) rows/i.test(m)) return 'We could not read any rows from this file. Please check the file format and try again.';
  if (/csv needs a header row/i.test(m)) return 'This file needs a header row and at least one row of data.';
  if (/missing columns/i.test(m)) return `Some columns are missing: ${m.replace(/^.*?Missing columns:\s*/i, '')} Please use the sample file format.`;
  if (/file too large|limit/i.test(m)) return 'This file is too large. Please upload a smaller file.';
  if (/forbidden|403/i.test(m)) return 'Your account cannot do this. A CA or Admin can upload GSTR-2B data.';
  return m;
}

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('gst_user') || 'null'));
  const [email, setEmail] = useState('demo@reconciler.in');
  const [password, setPassword] = useState('demo1234');
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [summaryText, setSummaryText] = useState('');
  const [summarySource, setSummarySource] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('DEFAULT');
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [gstrError, setGstrError] = useState('');
  const [gstrUploading, setGstrUploading] = useState(false);
  const [exporting, setExporting] = useState(null); // 'csv' | 'pdf' | null
  // Trader uploads need a CA/Admin re-run before the numbers change. Keep
  // that request visible (localStorage, so it survives a refresh) until a
  // fresh reconciliation shows more invoices than were there at upload time.
  const [pendingReconcile, setPendingReconcile] = useState(() => {
    try { return JSON.parse(localStorage.getItem('gst_pending_reconcile') || 'null'); } catch { return null; }
  });

  // GSTR-2B upload is a CA/Admin job — a Trader never sees the control,
  // and the API enforces the same rule server-side.
  const canUpload2B = user?.role === 'CA' || user?.role === 'Admin';

  // A 401 means the JWT has expired (8h by default) or is no longer
  // valid. Nothing on the dashboard can work in that state, so sign the
  // user out and send them back to the login screen with one plain line —
  // instead of leaving them on a stale dashboard with an error banner.
  const isSessionExpired = (err) => err?.status === 401 || /invalid or expired token/i.test(err?.message || '');
  const sessionEnded = () => {
    localStorage.removeItem('gst_token');
    localStorage.removeItem('gst_user');
    setUser(null);
    setData(null);
    setError('Your session ended. Please log in again.');
  };

  const load = async () => {
    setLoading(true); setError('');
    try {
      const rec = await api.reconcileLatest();
      setData(rec);
      // A pending Trader request is done once the reconciled total grows
      // past the count at upload time — the fresh result has arrived.
      setPendingReconcile((prev) => {
        if (prev && rec.summary?.totalInvoices > prev.countAtUpload) {
          localStorage.removeItem('gst_pending_reconcile');
          return null;
        }
        return prev;
      });
      const ai = await api.aiSummary();
      setSummaryText(ai.text);
      setSummarySource(ai.source || '');
    } catch (e) { if (isSessionExpired(e)) sessionEnded(); else setError(e.message); } finally { setLoading(false); }
  };
  useEffect(() => { if (user) load(); }, [user]);

  // Escape closes the mismatch ("Why?") modal, like clicking outside it.
  useEffect(() => {
    if (!selected) return;
    const onKey = (e) => { if (e.key === 'Escape') setSelected(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  const login = async (e) => {
    e.preventDefault(); setError(''); setLoggingIn(true);
    try {
      const res = await api.login(email, password);
      localStorage.setItem('gst_token', res.token);
      localStorage.setItem('gst_user', JSON.stringify(res.user));
      setUser(res.user);
    } catch (err) { setError(err.message); } finally { setLoggingIn(false); }
  };
  const logout = () => { localStorage.removeItem('gst_token'); localStorage.removeItem('gst_user'); setUser(null); setData(null); };

  const rows = useMemo(() => {
    if (!data) return [];
    const filtered = data.results.filter((r) => (filter === 'ALL' || (filter === 'PROBLEMS' ? r.status !== 'MATCHED' : r.status === filter))
      && (!search || `${r.invoiceNo} ${r.seller} ${r.sellerGstin} ${STATUS_LABEL[r.status] || ''}`.toLowerCase().includes(search.toLowerCase())));
    // Default keeps the order the invoices arrived in. The other sorts put
    // the bills that matter most first — biggest ITC loss, newest, biggest total.
    const sorted = [...filtered];
    if (sort === 'LOSS') sorted.sort((a, b) => (b.itcLoss || 0) - (a.itcLoss || 0));
    if (sort === 'DATE') sorted.sort((a, b) => String(b.invoiceDate || '').localeCompare(String(a.invoiceDate || '')));
    if (sort === 'TOTAL') sorted.sort((a, b) => (b.totalAmount || 0) - (a.totalAmount || 0));
    return sorted;
  }, [data, filter, search, sort]);

  const onUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(''); setNotice(''); setUploadError(''); setUploading(true);
    try {
      const res = await api.uploadInvoices(file);
      await refreshAfterUpload();
      if (canRunReconcile) {
        setNotice(`Added ${res.added} invoice(s) from ${file.name}. Reconciled — the dashboard now shows the new result.`);
      } else {
        // Trader: the numbers on screen are still the old ones. Keep a
        // visible "reconcile requested" banner until a CA/Admin re-runs.
        const pending = { countAtUpload: data?.summary?.totalInvoices ?? 0, added: res.added, file: file.name };
        localStorage.setItem('gst_pending_reconcile', JSON.stringify(pending));
        setPendingReconcile(pending);
        setNotice(`Added ${res.added} invoice(s) from ${file.name}. Please ask your CA or Admin to run Reconcile to update the results.`);
      }
    } catch (err) {
      if (isSessionExpired(err)) sessionEnded();
      else { const msg = friendlyError(err.message); setUploadError(msg); setError(msg); }
    } finally { setUploading(false); }
    e.target.value = '';
  };

  const onGstrUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(''); setNotice(''); setGstrError(''); setGstrUploading(true);
    try {
      const res = await api.uploadGstr2b(file);
      await refreshAfterUpload();
      setNotice(`Added ${res.added} GSTR-2B row(s) from ${file.name}. Reconciled — the dashboard now shows the new result.`);
    } catch (err) {
      if (isSessionExpired(err)) sessionEnded();
      else { const msg = friendlyError(err.message); setGstrError(msg); setError(msg); }
    } finally { setGstrUploading(false); }
    e.target.value = '';
  };

  // Only a CA or Admin may run Reconcile (the API returns 403 for a Trader).
  const canRunReconcile = user?.role === 'CA' || user?.role === 'Admin';

  // After an upload the dashboard must show fresh numbers. GET /latest
  // returns the last saved reconciliation, so a CA/Admin re-runs the
  // matching here; a Trader cannot, and is told to ask their CA/Admin.
  const refreshAfterUpload = async () => {
    if (canRunReconcile) { try { await api.reconcileRun(); } catch (err) { if (isSessionExpired(err)) sessionEnded(); else setError(friendlyError(err.message)); } }
    await load();
  };

  const onReconcile = async () => {
    if (!canRunReconcile) {
      setError('Only a CA or Admin can run Reconcile. Please ask your CA or Admin to run it after you upload.');
      await load();
      return;
    }
    setLoading(true); setError('');
    try { await api.reconcileRun(); await load(); }
    catch (err) { if (isSessionExpired(err)) sessionEnded(); else setError(friendlyError(err.message)); }
    finally { setLoading(false); }
  };

  if (!user) {
    return (
      <div className="login-page">
        <div className="login-card">
          <h1>AI GST Invoice Reconciler</h1>
          <p>Match purchase bills with GSTR-2B. Find missing ITC before you file.</p>
          <form onSubmit={login}>
            <label>Email<input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required /></label>
            <label>Password<input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required /></label>
            {error && <p className="error">{error}</p>}
            <button type="submit" disabled={loggingIn}>{loggingIn ? 'Logging in…' : 'Log in'}</button>
          </form>
          <div className="demo-box">
            <b>Demo logins</b>
            <p>Trader: demo@reconciler.in / demo1234</p>
            <p>CA: ca@reconciler.in / ca1234</p>
            <p>Admin: admin@reconciler.in / admin1234</p>
          </div>
        </div>
      </div>
    );
  }

  const s = data?.summary;
  return (
    <div className="app">
      <header>
        <div><h1>AI GST Invoice Reconciler</h1><p>Purchase bills vs GSTR-2B · {user.name} ({user.role})</p></div>
        <button className="ghost" onClick={logout}>Log out</button>
      </header>

      {error && <p className="error">{error}</p>}
      {notice && <p className="notice">{notice}</p>}
      {pendingReconcile && !canRunReconcile && (
        <p className="notice warn" role="status">
          Reconcile requested — you uploaded {pendingReconcile.added} invoice(s) ({pendingReconcile.file}).
          The numbers below are from before your upload. Please ask your CA or Admin to run Reconcile.
        </p>
      )}

      {loading && !s && <p className="hint" role="status">Loading your reconciliation…</p>}

      {s && (
        <>
          <section className="cards">
            <div className="card"><span>Total ITC eligible</span><b>{inr(s.totalItcEligible)}</b></div>
            <div className="card danger"><span>ITC at risk</span><b>{inr(s.totalItcLoss)}</b></div>
            <div className="card ok"><span>ITC safe</span><b>{inr(s.totalItcSafe)}</b></div>
            <div className="card"><span>Invoices checked</span><b>{s.totalInvoices}</b></div>
          </section>

          <section className="panel">
            <div><h2>{summarySource === 'gemini' ? 'AI summary' : 'Summary'}</h2><p>{summaryText || 'Loading…'}</p>{summarySource === 'rule-based' && <p className="hint">Written from your numbers by the built-in rules, not by AI — add a Gemini key for AI wording.</p>}</div>
            <Donut matched={s.matched} problems={s.totalInvoices - s.matched} />
          </section>

          <section className="panel"><h2>Problems by type</h2><BarChart summary={s} /></section>

          <section className="toolbar">
            <input placeholder="Search invoice, seller, GSTIN or status…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search invoices" />
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="ALL">All statuses</option>
              <option value="PROBLEMS">Problems only</option>
              {Object.keys(STATUS_LABEL).map((k) => <option key={k} value={k}>{STATUS_LABEL[k]}</option>)}
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort invoices">
              <option value="DEFAULT">Sort: as uploaded</option>
              <option value="LOSS">Sort: biggest ITC loss first</option>
              <option value="DATE">Sort: newest date first</option>
              <option value="TOTAL">Sort: largest total first</option>
            </select>
            <div className="upload-group">
              <label className="upload-btn">Upload CSV / PDF<input type="file" accept=".csv,.pdf" onChange={onUpload} hidden disabled={uploading} /></label>
              {uploading && <p className="hint">Uploading…</p>}
              {uploadError && <p className="error inline-error" role="alert">{uploadError}</p>}
            </div>
            {canUpload2B && (
              <div className="upload-group">
                <label className="upload-btn secondary">Upload GSTR-2B CSV<input type="file" accept=".csv" onChange={onGstrUpload} hidden disabled={gstrUploading} /></label>
                <p className="hint">CSV columns: invoiceNo, sellerName, sellerGstin, invoiceDate, taxableValue, gstRate, totalAmount, itcEligible — same as sample-data/gstr2b.csv</p>
                {gstrUploading && <p className="hint">Uploading GSTR-2B…</p>}
                {gstrError && <p className="error inline-error" role="alert">{gstrError}</p>}
              </div>
            )}
            <button onClick={onReconcile} disabled={loading || !canRunReconcile} title={canRunReconcile ? 'Re-run the matching now' : 'Only a CA or Admin can run Reconcile'}>{loading ? 'Working…' : 'Re-run reconcile'}</button>
            {!canRunReconcile && <p className="hint">Only a CA or Admin can run Reconcile — after you upload, ask yours to run it.</p>}
            {(search || filter !== 'ALL' || sort !== 'DEFAULT') && (
              <button className="ghost" onClick={() => { setSearch(''); setFilter('ALL'); setSort('DEFAULT'); }}>Clear search &amp; filter</button>
            )}
            <button disabled={exporting !== null} onClick={async () => { setExporting('csv'); try { await api.exportFile('csv'); } catch (err) { if (isSessionExpired(err)) sessionEnded(); else setError(friendlyError(err.message)); } finally { setExporting(null); } }}>{exporting === 'csv' ? 'Preparing…' : 'Export CSV'}</button>
            <button disabled={exporting !== null} onClick={async () => { setExporting('pdf'); try { await api.exportFile('pdf'); } catch (err) { if (isSessionExpired(err)) sessionEnded(); else setError(friendlyError(err.message)); } finally { setExporting(null); } }}>{exporting === 'pdf' ? 'Preparing…' : 'Export PDF'}</button>
          </section>

          <p className="hint">{s.totalInvoices === 12 ? 'Demo data loaded: 12 sample purchase invoices (backend/sample-data).' : `${s.totalInvoices} purchase invoices on file.`} Upload your own CSV or a text PDF — for a CA or Admin the results update right away; a Trader's upload needs a CA or Admin to run Reconcile.</p>
          <p className="hint" role="status">Showing {rows.length} of {data.results.length} invoice{data.results.length === 1 ? '' : 's'}{filter !== 'ALL' || search ? ' matching this search / filter' : ''}{(filter !== 'ALL' || search) ? ` · ITC at risk in this view: ${inr(rows.reduce((sum, r) => sum + (r.itcLoss || 0), 0))}.` : ''}</p>
          <section className="table-wrap">
            <table>
              <thead><tr><th>Invoice</th><th>Seller</th><th>Date</th><th>Total</th><th>ITC</th><th>Status</th><th>Confidence</th><th>ITC loss</th><th></th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.invoiceNo}>
                    <td>{r.invoiceNo}</td><td>{r.seller}<br /><small>{r.sellerGstin}</small></td>
                    <td>{r.invoiceDate?.slice(0, 10)}</td><td>{inr(r.totalAmount)}</td><td>{inr(r.itcEligible)}</td>
                    <td><span className={`badge ${r.status}`}>{STATUS_LABEL[r.status]}</span></td>
                    <td>{r.confidence}%</td><td className={r.itcLoss ? 'loss' : ''}>{inr(r.itcLoss)}</td>
                    <td><button className="link" onClick={() => setSelected(r)}>Why?</button></td>
                  </tr>
                ))}
                {!rows.length && <tr><td colSpan="9">No invoices match this filter.</td></tr>}
              </tbody>
            </table>
          </section>

          {/* Mobile card view: shown instead of the table on narrow screens. */}
          <section className="cards-list" aria-label="Reconciliation results">
            {rows.map((r) => (
              <article key={r.invoiceNo} className="result-card">
                <div className="result-card-head">
                  <b>{r.invoiceNo}</b>
                  <span className={`badge ${r.status}`}>{STATUS_LABEL[r.status]}</span>
                </div>
                <p>{r.seller}<br /><small>{r.sellerGstin}</small></p>
                <p>{r.invoiceDate?.slice(0, 10)} · Total {inr(r.totalAmount)}</p>
                <p>ITC ₹{Number(r.itcEligible || 0).toLocaleString('en-IN')} · ITC loss: <span className={r.itcLoss ? 'loss' : ''}>{inr(r.itcLoss)}</span></p>
                <button className="link" onClick={() => setSelected(r)}>Why?</button>
              </article>
            ))}
            {!rows.length && <p>No invoices match this filter.</p>}
          </section>
        </>
      )}

      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{selected.invoiceNo} — {STATUS_LABEL[selected.status]}</h2>
            <p>Total {inr(selected.totalAmount)} · ITC eligible {inr(selected.itcEligible)} · ITC loss {inr(selected.itcLoss)}</p>
            <p>{selected.reason}</p>
            <h3>Audit trail — why this verdict</h3>
            <ul>{selected.auditTrail?.map((a) => (
              <li key={a.check}><b>{a.passed ? '✓' : '✗'} {a.check}:</b> {a.detail}</li>
            ))}</ul>
            {selected.matchedGstr2b && (
              <><h3>Matched GSTR-2B row</h3>
              <p>Invoice {selected.matchedGstr2b.invoiceNo} · {selected.matchedGstr2b.sellerGstin} · {selected.matchedGstr2b.invoiceDate?.slice(0, 10)} · {inr(selected.matchedGstr2b.totalAmount)}</p></>
            )}
            <button onClick={() => setSelected(null)}>Close</button>
          </div>
        </div>
      )}
      <footer>{data?.summary ? `${data.summary.totalInvoices} purchase invoices on file. ` : 'Demo data: 12 sample invoices. '}This is a reconciliation aid, not tax advice — a CA should review mismatches before filing.</footer>
    </div>
  );
}
