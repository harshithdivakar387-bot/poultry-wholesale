import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../api/client';
import { sendWholesaleBillWhatsApp, money } from '../utils/whatsapp';
import { CHICKEN_TYPES } from '../constants';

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

const emptySaleForm = () => ({
  date: todayStr(), chickenType: CHICKEN_TYPES[0], weightKg: '', ratePerKg: '',
  discountValue: '', discountType: 'amount', notes: ''
});

function CustomerSidebar({ activeId }) {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.getCustomers().then(setCustomers).catch(() => {});
  }, [activeId]);

  const filtered = customers
    .filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="customer-sidebar">
      <h3>Sales</h3>
      <input
        className="customer-sidebar-search"
        placeholder="Search customers…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="customer-sidebar-list">
        {filtered.length === 0 && <p className="muted" style={{ fontSize: 13 }}>No matches.</p>}
        {filtered.map((c) => (
          <Link
            key={c._id}
            to={`/customers/${c._id}`}
            className={`customer-sidebar-item ${c._id === activeId ? 'active' : ''}`}
          >
            <span className="sidebar-item-name">{c.name}</span>
            <span className={`sidebar-item-balance ${c.balance > 0 ? 'amount-due' : 'amount-clear'}`}>
              {money(c.balance)}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function CustomerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [customer, setCustomer] = useState(null);
  const [error, setError] = useState('');
  const [entryType, setEntryType] = useState('sale');
  const [saleForm, setSaleForm] = useState(emptySaleForm());
  const [paymentForm, setPaymentForm] = useState({ date: todayStr(), amountPaid: '', notes: '' });
  const [range, setRange] = useState('today');
  const [customFrom, setCustomFrom] = useState(todayStr());
  const [customTo, setCustomTo] = useState(todayStr());

  function load() {
    if (range === 'custom' && customFrom > customTo) return;
    const params = range === 'custom' ? { range, from: customFrom, to: customTo } : { range };
    api.getCustomer(id, params).then(setCustomer).catch((err) => setError(err.message));
  }

  useEffect(load, [id, range, customFrom, customTo]);
  useEffect(() => {
    setSaleForm((prev) => ({ ...emptySaleForm(), date: prev.date }));
  }, [id]);

  async function handleAddSale(e) {
    e.preventDefault();
    setError('');
    try {
      await api.createTransaction({
        customer: id,
        type: 'sale',
        date: saleForm.date,
        chickenType: saleForm.chickenType,
        weightKg: Number(saleForm.weightKg),
        ratePerKg: Number(saleForm.ratePerKg),
        discountValue: Number(saleForm.discountValue) || 0,
        discountType: saleForm.discountType,
        notes: saleForm.notes
      });
      setSaleForm({ ...saleForm, weightKg: '', ratePerKg: '', discountValue: '', notes: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddPayment(e) {
    e.preventDefault();
    setError('');
    try {
      await api.createTransaction({
        customer: id,
        type: 'payment',
        date: paymentForm.date,
        amountPaid: Number(paymentForm.amountPaid),
        notes: paymentForm.notes
      });
      setPaymentForm({ ...paymentForm, amountPaid: '', notes: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteTransaction(txId) {
    if (!window.confirm('Delete this entry?')) return;
    try {
      await api.deleteTransaction(txId);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteCustomer() {
    if (!window.confirm(`Delete ${customer.name} and their full history? This cannot be undone.`)) return;
    try {
      await api.deleteCustomer(id);
      navigate('/customers');
    } catch (err) {
      setError(err.message);
    }
  }

  function handleSendWhatsApp() {
    const sent = sendWholesaleBillWhatsApp(customer);
    if (!sent) alert('No phone number on file for this customer. Add one first, then try again.');
  }

  if (error) return <div className="form-error">{error}</div>;
  if (!customer) return <p className="muted">Loading…</p>;

  const saleSubtotal = Number(saleForm.weightKg || 0) * Number(saleForm.ratePerKg || 0);
  const saleDiscountAmt = saleForm.discountType === 'percent'
    ? saleSubtotal * ((Number(saleForm.discountValue) || 0) / 100)
    : Number(saleForm.discountValue) || 0;
  const saleBill = Math.max(0, saleSubtotal - saleDiscountAmt);

  return (
    <div className="detail-layout">
      <CustomerSidebar activeId={id} />
      <div className="detail-main">
        <div className="page-head">
          <div>
            <h1>{customer.name}</h1>
            <span className="eyebrow">{customer.phone || 'No phone on file'} · {customer.address || 'No address on file'}</span>
          </div>
          <div className="header-actions">
            <button
              className="btn-whatsapp"
              disabled={!customer.phone}
              title={!customer.phone ? 'No phone on file' : undefined}
              onClick={handleSendWhatsApp}
            >
              Send bill via WhatsApp
            </button>
            <button className="btn-ghost danger" onClick={handleDeleteCustomer}>Delete customer</button>
          </div>
        </div>

        <div className="stat-grid three">
          <div className="stat-card">
            <span className="stat-label">Total billed</span>
            <span className="stat-value">{money(customer.totalBilled)}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Total paid</span>
            <span className="stat-value">{money(customer.totalPaid)}</span>
          </div>
          <div className={`stat-card ${customer.balance > 0 ? 'highlight' : ''}`}>
            <span className="stat-label">Balance due</span>
            <span className="stat-value">{money(customer.balance)}</span>
          </div>
        </div>
        <p className="muted" style={{ fontSize: 12, marginTop: -14, marginBottom: 14 }}>
          Opening balance {money(customer.openingBalance)} + billed {money(customer.totalBilled)} − paid {money(customer.totalPaid)} = balance {money(customer.balance)}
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
          <span className="eyebrow window-label">{formatWindow(customer.rangeStart, customer.rangeEnd)}</span>
          <div className="stat-grid three">
            <div className="stat-card">
              <span className="stat-label">Chicken sold</span>
              <span className="stat-value">{Number(customer.rangeWeightKg || 0).toLocaleString('en-IN')} kg</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Billed</span>
              <span className="stat-value">{money(customer.rangeSales)}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Collected</span>
              <span className="stat-value">{money(customer.rangePayments)}</span>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head">
            <h2>Add entry</h2>
            <div className="toggle">
              <button
                className={entryType === 'sale' ? 'toggle-btn active' : 'toggle-btn'}
                onClick={() => setEntryType('sale')}
              >
                Chicken given
              </button>
              <button
                className={entryType === 'payment' ? 'toggle-btn active' : 'toggle-btn'}
                onClick={() => setEntryType('payment')}
              >
                Payment received
              </button>
            </div>
          </div>

          {entryType === 'sale' ? (
            <form className="inline-form" onSubmit={handleAddSale}>
              <input
                type="date"
                value={saleForm.date}
                onChange={(e) => setSaleForm({ ...saleForm, date: e.target.value })}
                required
              />
              <select
                className="retail-select"
                value={saleForm.chickenType}
                onChange={(e) => setSaleForm({ ...saleForm, chickenType: e.target.value })}
              >
                {CHICKEN_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                placeholder="Weight (kg)"
                value={saleForm.weightKg}
                onChange={(e) => setSaleForm({ ...saleForm, weightKg: e.target.value })}
                required
              />
              <input
                type="number"
                step="0.01"
                placeholder="Rate / kg"
                value={saleForm.ratePerKg}
                onChange={(e) => setSaleForm({ ...saleForm, ratePerKg: e.target.value })}
                required
              />
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Discount"
                value={saleForm.discountValue}
                onChange={(e) => setSaleForm({ ...saleForm, discountValue: e.target.value })}
                style={{ maxWidth: 110 }}
              />
              <select
                className="retail-select"
                value={saleForm.discountType}
                onChange={(e) => setSaleForm({ ...saleForm, discountType: e.target.value })}
              >
                <option value="amount">₹</option>
                <option value="percent">%</option>
              </select>
              <input
                placeholder="Notes (optional)"
                value={saleForm.notes}
                onChange={(e) => setSaleForm({ ...saleForm, notes: e.target.value })}
              />
              <span className="computed-bill">
                Bill: {money(saleBill)}{saleDiscountAmt > 0 ? ` (−${money(saleDiscountAmt)})` : ''}
              </span>
              <button className="btn-primary" type="submit">Add sale</button>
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
                placeholder="Amount received"
                value={paymentForm.amountPaid}
                onChange={(e) => setPaymentForm({ ...paymentForm, amountPaid: e.target.value })}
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
            <span className="eyebrow">{formatWindow(customer.rangeStart, customer.rangeEnd)}</span>
          </div>
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Entry</th>
                <th>Type</th>
                <th>Weight</th>
                <th>Rate</th>
                <th>Discount</th>
                <th>Bill</th>
                <th>Paid</th>
                <th>Notes</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(customer.rangeTransactions || []).length === 0 && (
                <tr><td colSpan="10" className="muted">No entries in this window.</td></tr>
              )}
              {(customer.rangeTransactions || []).map((t) => (
                <tr key={t._id}>
                  <td>{new Date(t.date).toLocaleDateString('en-IN')}</td>
                  <td>
                    <span className={t.type === 'sale' ? 'tag tag-sale' : 'tag tag-payment'}>
                      {t.type === 'sale' ? 'Chicken given' : 'Payment'}
                    </span>
                  </td>
                  <td>{t.type === 'sale' ? t.chickenType : '—'}</td>
                  <td>{t.type === 'sale' ? `${t.weightKg} kg` : '—'}</td>
                  <td>{t.type === 'sale' ? money(t.ratePerKg) : '—'}</td>
                  <td>{t.type === 'sale' && t.discountAmount > 0 ? money(t.discountAmount) : '—'}</td>
                  <td>{t.type === 'sale' ? money(t.billAmount) : '—'}</td>
                  <td>{t.type === 'payment' ? money(t.amountPaid) : '—'}</td>
                  <td className="muted">{t.notes || '—'}</td>
                  <td>
                    <button className="btn-ghost small danger" onClick={() => handleDeleteTransaction(t._id)}>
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
