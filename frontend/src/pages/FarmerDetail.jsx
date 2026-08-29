import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../api/client';
import { money } from '../utils/whatsapp';
import { CHICKEN_TYPES } from '../constants';

const todayStr = () => new Date().toISOString().slice(0, 10);

const RANGE_OPTIONS = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: 'custom', label: 'Custom' }
];

function fmtDate(d) {
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatWindow(start, end) {
  if (!start || !end) return '';
  const opts = { day: 'numeric', month: 'short' };
  const s = new Date(start).toLocaleDateString('en-IN', opts);
  const e = new Date(end).toLocaleDateString('en-IN', opts);
  return s === e ? s : `${s} – ${e}`;
}

const emptyPurchaseForm = () => ({
  date: todayStr(), chickenType: CHICKEN_TYPES[0], quantityKg: '', ratePerKg: ''
});

function FarmerSidebar({ activeId }) {
  const [farmers, setFarmers] = useState([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.getFarmers().then(setFarmers).catch(() => {});
  }, [activeId]);

  const filtered = farmers
    .filter((f) => f.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="customer-sidebar">
      <h3>Farmers</h3>
      <input
        className="customer-sidebar-search"
        placeholder="Search farmers…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="customer-sidebar-list">
        {filtered.length === 0 && <p className="muted" style={{ fontSize: 13 }}>No matches.</p>}
        {filtered.map((f) => (
          <Link
            key={f._id}
            to={`/purchases/${f._id}`}
            className={`customer-sidebar-item ${f._id === activeId ? 'active' : ''}`}
          >
            <span className="sidebar-item-name">{f.name}</span>
            <span className={`sidebar-item-balance ${f.balance > 0 ? 'amount-due' : 'amount-clear'}`}>
              {money(f.balance)}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function FarmerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [farmer, setFarmer] = useState(null);
  const [error, setError] = useState('');
  const [entryType, setEntryType] = useState('purchase');
  const [purchaseForm, setPurchaseForm] = useState(emptyPurchaseForm());
  const [paymentForm, setPaymentForm] = useState({ date: todayStr(), amount: '', notes: '' });
  const [range, setRange] = useState('today');
  const [customFrom, setCustomFrom] = useState(todayStr());
  const [customTo, setCustomTo] = useState(todayStr());

  function load() {
    if (range === 'custom' && customFrom > customTo) return;
    const params = range === 'custom' ? { range, from: customFrom, to: customTo } : { range };
    api.getFarmer(id, params).then(setFarmer).catch((err) => setError(err.message));
  }

  useEffect(load, [id, range, customFrom, customTo]);
  useEffect(() => {
    setPurchaseForm((prev) => ({ ...emptyPurchaseForm(), date: prev.date }));
  }, [id]);

  async function handleAddPurchase(e) {
    e.preventDefault();
    setError('');
    try {
      await api.createPurchase({
        farmer: id,
        date: purchaseForm.date,
        chickenType: purchaseForm.chickenType,
        quantityKg: Number(purchaseForm.quantityKg),
        ratePerKg: Number(purchaseForm.ratePerKg)
      });
      setPurchaseForm({ ...purchaseForm, quantityKg: '', ratePerKg: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddPayment(e) {
    e.preventDefault();
    setError('');
    try {
      await api.createFarmerPayment({
        farmer: id,
        date: paymentForm.date,
        amount: Number(paymentForm.amount),
        notes: paymentForm.notes
      });
      setPaymentForm({ ...paymentForm, amount: '', notes: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeletePurchase(purchaseId) {
    if (!window.confirm('Delete this purchase entry?')) return;
    try {
      await api.deletePurchase(purchaseId);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteFarmerPayment(paymentId) {
    if (!window.confirm('Delete this payment entry?')) return;
    try {
      await api.deleteFarmerPayment(paymentId);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteFarmer() {
    if (!window.confirm(`Delete ${farmer.name} and their full history? This cannot be undone.`)) return;
    try {
      await api.deleteFarmer(id);
      navigate('/purchases');
    } catch (err) {
      setError(err.message);
    }
  }

  if (error) return <div className="form-error">{error}</div>;
  if (!farmer) return <p className="muted">Loading…</p>;

  const ledgerRows = [
    ...(farmer.rangePurchases || []).map((p) => ({ ...p, entry: 'purchase' })),
    ...(farmer.rangeFarmerPayments || []).map((p) => ({ ...p, entry: 'payment' }))
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  return (
    <div className="detail-layout">
      <FarmerSidebar activeId={id} />
      <div className="detail-main">
        <div className="page-head">
          <div>
            <h1>{farmer.name}</h1>
            <span className="eyebrow">{farmer.phone || 'No phone on file'} · {farmer.address || 'No address on file'}</span>
          </div>
          <div className="header-actions">
            <button className="btn-ghost danger" onClick={handleDeleteFarmer}>Delete farmer</button>
          </div>
        </div>

        <div className="stat-grid three">
          <div className="stat-card">
            <span className="stat-label">Total quantity</span>
            <span className="stat-value">{Number(farmer.totalQty || 0).toLocaleString('en-IN')} kg</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Total purchases</span>
            <span className="stat-value">{money(farmer.totalPurchaseAmount)}</span>
          </div>
          <div className={`stat-card ${farmer.balance > 0 ? 'highlight' : ''}`}>
            <span className="stat-label">Balance to pay</span>
            <span className="stat-value">{money(farmer.balance)}</span>
          </div>
        </div>
        <p className="muted" style={{ fontSize: 12, marginTop: -14, marginBottom: 14 }}>
          Opening balance {money(farmer.openingBalance)} + purchases {money(farmer.totalPurchaseAmount)} − paid {money(farmer.totalPaid)} = balance {money(farmer.balance)}
        </p>

        <div className="panel">
          <div className="panel-head">
            <h2>Activity overview</h2>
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
          {range === 'custom' && customFrom > customTo && (
            <div className="form-error">Start date must be before end date.</div>
          )}
          <span className="eyebrow window-label">{formatWindow(farmer.rangeStart, farmer.rangeEnd)}</span>
          <div className="stat-grid three">
            <div className="stat-card">
              <span className="stat-label">Chicken purchased</span>
              <span className="stat-value">{Number(farmer.rangeQuantityKg || 0).toLocaleString('en-IN')} kg</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Amount</span>
              <span className="stat-value">{money(farmer.rangeAmount)}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Purchases</span>
              <span className="stat-value">{farmer.rangePurchaseCount}</span>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head">
            <h2>Add entry</h2>
            <div className="toggle">
              <button
                className={entryType === 'purchase' ? 'toggle-btn active' : 'toggle-btn'}
                onClick={() => setEntryType('purchase')}
              >
                Purchase
              </button>
              <button
                className={entryType === 'payment' ? 'toggle-btn active' : 'toggle-btn'}
                onClick={() => setEntryType('payment')}
              >
                Payment made
              </button>
            </div>
          </div>

          {entryType === 'purchase' ? (
            <form className="inline-form" onSubmit={handleAddPurchase}>
              <input
                type="date"
                value={purchaseForm.date}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, date: e.target.value })}
                required
              />
              <select
                className="retail-select"
                value={purchaseForm.chickenType}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, chickenType: e.target.value })}
              >
                {CHICKEN_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Quantity (kg)"
                value={purchaseForm.quantityKg}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, quantityKg: e.target.value })}
                required
              />
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Rate / kg"
                value={purchaseForm.ratePerKg}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, ratePerKg: e.target.value })}
                required
              />
              <button className="btn-primary" type="submit">Add purchase</button>
            </form>
          ) : (
            <form className="inline-form" onSubmit={handleAddPayment}>
              <input
                type="date"
                value={paymentForm.date}
                onChange={(e) => setPaymentForm({ ...paymentForm, date: e.target.value })}
                required
              />
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Amount paid"
                value={paymentForm.amount}
                onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                required
              />
              <input
                placeholder="Notes (optional)"
                value={paymentForm.notes}
                onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
              />
              <button className="btn-primary" type="submit">Add payment</button>
            </form>
          )}
        </div>

        <div className="panel">
          <div className="panel-head">
            <h2>Ledger</h2>
            <span className="eyebrow">{formatWindow(farmer.rangeStart, farmer.rangeEnd)}</span>
          </div>
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Entry</th>
                <th>Type</th>
                <th>Quantity</th>
                <th>Rate</th>
                <th>Amount</th>
                <th>Paid</th>
                <th>Notes</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {ledgerRows.length === 0 && (
                <tr><td colSpan="9" className="muted">No entries in this window.</td></tr>
              )}
              {ledgerRows.map((r) => r.entry === 'purchase' ? (
                <tr key={r._id}>
                  <td>{fmtDate(r.date)}</td>
                  <td><span className="tag tag-sale">Purchase</span></td>
                  <td>{r.chickenType}</td>
                  <td>{Number(r.quantityKg).toLocaleString('en-IN')} kg</td>
                  <td>{money(r.ratePerKg)}</td>
                  <td>{money(r.quantityKg * r.ratePerKg)}</td>
                  <td>—</td>
                  <td className="muted">—</td>
                  <td>
                    <button className="btn-ghost small danger" onClick={() => handleDeletePurchase(r._id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ) : (
                <tr key={r._id}>
                  <td>{fmtDate(r.date)}</td>
                  <td><span className="tag tag-payment">Payment</span></td>
                  <td>—</td>
                  <td>—</td>
                  <td>—</td>
                  <td>—</td>
                  <td>{money(r.amount)}</td>
                  <td className="muted">{r.notes || '—'}</td>
                  <td>
                    <button className="btn-ghost small danger" onClick={() => handleDeleteFarmerPayment(r._id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
