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

export default function Dashboard() {
  const [range, setRange] = useState('today');
  const [customFrom, setCustomFrom] = useState(todayStr());
  const [customTo, setCustomTo] = useState(todayStr());
  const [stats, setStats] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Don't fetch mid-edit of a custom range until both dates make sense.
    if (range === 'custom' && customFrom > customTo) return;

    setLoading(true);
    const params = range === 'custom' ? { range, from: customFrom, to: customTo } : { range };

    Promise.all([api.getDashboard(params), api.getCustomers()])
      .then(([s, c]) => {
        setStats(s);
        setCustomers(c);
        setError('');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [range, customFrom, customTo]);

  const topOwed = [...customers].sort((a, b) => b.balance - a.balance).slice(0, 5);

  return (
    <div>
      <div className="page-head">
        <h1>Reports</h1>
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

      {loading && !stats ? (
        <p className="muted">Loading…</p>
      ) : stats ? (
        <>
          <span className="eyebrow window-label">{formatWindow(stats.rangeStart, stats.rangeEnd)}</span>

          <div className="stat-grid">
            <div className="stat-card">
              <span className="stat-label">Chicken sold</span>
              <span className="stat-value">{Number(stats.rangeWeightKg || 0).toLocaleString('en-IN')} kg</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Billed</span>
              <span className="stat-value">{money(stats.rangeSales)}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Collected</span>
              <span className="stat-value">{money(stats.rangePayments)}</span>
            </div>
            <div className="stat-card highlight">
              <span className="stat-label">Total outstanding</span>
              <span className="stat-value">{money(stats.totalOutstanding)}</span>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head"><h2>Purchases</h2></div>
            <div className="stat-grid three">
              <div className="stat-card">
                <span className="stat-label">Chicken purchased</span>
                <span className="stat-value">{Number(stats.rangePurchaseQty || 0).toLocaleString('en-IN')} kg</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Purchase cost</span>
                <span className="stat-value">{money(stats.rangePurchaseAmount)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Purchases logged</span>
                <span className="stat-value">{stats.rangePurchaseCount}</span>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <h2>Expenditure</h2>
              <Link className="link" to="/expenditure">View all expenditure →</Link>
            </div>
            <div className="stat-grid three">
              <div className="stat-card">
                <span className="stat-label">Profitable</span>
                <span className="stat-value">{money(stats.rangeProfitableExpenditure)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Non-profitable</span>
                <span className="stat-value">{money(stats.rangeNonProfitableExpenditure)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Total</span>
                <span className="stat-value">{money(stats.rangeTotalExpenditure)}</span>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <h2>Customers who owe the most</h2>
              <Link className="link" to="/customers">View all customers →</Link>
            </div>
            {topOwed.length === 0 ? (
              <p className="muted">No customers yet. Add one to start the register.</p>
            ) : (
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {topOwed.map((c) => (
                    <tr key={c._id}>
                      <td><Link className="link" to={`/customers/${c._id}`}>{c.name}</Link></td>
                      <td className={c.balance > 0 ? 'amount-due' : 'amount-clear'}>{money(c.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
