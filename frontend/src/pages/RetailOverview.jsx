import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';

function money(n) {
  return `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

const todayStr = () => new Date().toISOString().slice(0, 10);

const RANGE_OPTIONS = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: 'custom', label: 'Custom' }
];

function formatWindow(start, end) {
  if (!start || !end) return '';
  const opts = { day: 'numeric', month: 'short' };
  const s = new Date(start).toLocaleDateString('en-IN', opts);
  const e = new Date(end).toLocaleDateString('en-IN', opts);
  return s === e ? s : `${s} – ${e}`;
}

export default function RetailOverview() {
  const [range, setRange] = useState('today');
  const [customFrom, setCustomFrom] = useState(todayStr());
  const [customTo, setCustomTo] = useState(todayStr());
  const [overview, setOverview] = useState(null);
  const [bills, setBills] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (range === 'custom' && customFrom > customTo) return;
    const params = range === 'custom' ? { range, from: customFrom, to: customTo } : { range };

    Promise.all([api.getRetailOverview(params), api.getRetailBills(params)])
      .then(([o, b]) => {
        setOverview(o);
        setBills(b);
        setError('');
      })
      .catch((err) => setError(err.message));
  }, [range, customFrom, customTo]);

  return (
    <div>
      <div className="page-head">
        <h1>Retail overview</h1>
        <div className="range-picker">
          <div className="toggle">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                className={range === opt.key ? 'toggle-btn active' : 'toggle-btn'}
                onClick={() => setRange(opt.key)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {range === 'custom' && (
            <div className="date-range-inputs">
              <input type="date" value={customFrom} max={customTo} onChange={(e) => setCustomFrom(e.target.value)} />
              <span className="muted">to</span>
              <input type="date" value={customTo} min={customFrom} onChange={(e) => setCustomTo(e.target.value)} />
            </div>
          )}
        </div>
      </div>

      {error && <div className="form-error">{error}</div>}
      {range === 'custom' && customFrom > customTo && (
        <div className="form-error">Start date must be before end date.</div>
      )}

      {!overview ? (
        <p className="muted">Loading…</p>
      ) : (
        <>
          <span className="eyebrow window-label">{formatWindow(overview.rangeStart, overview.rangeEnd)}</span>

          <div className="stat-grid three">
            <div className="stat-card highlight">
              <span className="stat-label">Retail revenue</span>
              <span className="stat-value">{money(overview.revenue)}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Bills</span>
              <span className="stat-value">{overview.billCount}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Avg bill value</span>
              <span className="stat-value">{money(overview.avgBillValue)}</span>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head"><h2>By product</h2></div>
            {overview.productBreakdown.length === 0 ? (
              <p className="muted">No retail sales in this window.</p>
            ) : (
              <table className="ledger-table">
                <thead>
                  <tr><th>Product</th><th>Quantity sold</th><th>Revenue</th></tr>
                </thead>
                <tbody>
                  {overview.productBreakdown.map((p) => (
                    <tr key={p.productName}>
                      <td>{p.productName}</td>
                      <td>{Number(p.qty).toLocaleString('en-IN')} {p.unit}</td>
                      <td>{money(p.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="panel">
            <div className="panel-head">
              <h2>Bills in this window</h2>
              <Link className="link" to="/retail/new">+ New bill</Link>
            </div>
            {bills.length === 0 ? (
              <p className="muted">No bills in this window.</p>
            ) : (
              <table className="ledger-table">
                <thead>
                  <tr><th>Date</th><th>Customer</th><th>Items</th><th>Total</th></tr>
                </thead>
                <tbody>
                  {bills.map((b) => (
                    <tr key={b._id}>
                      <td>{new Date(b.date).toLocaleDateString('en-IN')}</td>
                      <td>{b.customerName || 'Walk-in'}</td>
                      <td className="muted">
                        {b.items.map((it) => `${it.productName} (${it.qty}${it.unit === 'kg' ? 'kg' : ' ' + it.unit})`).join(', ')}
                      </td>
                      <td>{money(b.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
