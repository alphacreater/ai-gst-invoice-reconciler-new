// Tiny API client. Base URL comes from VITE_API_URL, defaulting to the Vite
// dev proxy (/api -> http://localhost:5000). The JWT is kept in localStorage.
const BASE = import.meta.env.VITE_API_URL || '';

function authHeaders() {
  const token = localStorage.getItem('gst_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...authHeaders(), ...(opts.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Keep the HTTP status on the error so the UI can tell an expired
    // session (401) from any other failure.
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  login: (email, password) => req('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: () => req('/api/auth/me'),
  invoices: () => req('/api/invoices'),
  reconcileRun: () => req('/api/reconcile/run', { method: 'POST', body: '{}' }),
  reconcileLatest: () => req('/api/reconcile/latest'),
  aiSummary: () => req('/api/reconcile/ai-summary'),
  uploadInvoices: async (file) => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch(`${BASE}/api/invoices/upload`, { method: 'POST', headers: authHeaders(), body: fd });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(data.error || `Upload failed (${res.status})`); err.status = res.status; throw err; }
    return data;
  },
  uploadGstr2b: async (file) => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch(`${BASE}/api/gstr2b/upload`, { method: 'POST', headers: authHeaders(), body: fd });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(data.error || `Upload failed (${res.status})`); err.status = res.status; throw err; }
    return data;
  },
  // Exports need the JWT, which lives in localStorage — a plain <a href>
  // would not send it and would get 401. Download via fetch + blob instead.
  exportFile: async (kind) => {
    const res = await fetch(`${BASE}/api/reconcile/export.${kind}`, { headers: authHeaders() });
    if (!res.ok) { const d = await res.json().catch(() => ({})); const err = new Error(d.error || `Export failed (${res.status})`); err.status = res.status; throw err; }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = kind === 'csv' ? 'reconciliation-report.csv' : 'reconciliation-summary.pdf';
    a.click(); URL.revokeObjectURL(url);
  },
};
