import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { money } from '../utils/whatsapp';

const todayStr = () => new Date().toISOString().slice(0, 10);

export default function Purchases() {
  const [farmers, setFarmers] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', address: '', openingBalance: '' });
  const [search, setSearch] = useState('');

  function load() {
    Promise.all([api.getFarmers(), api.getPurchases()])
      .then(([farmerList, purchaseList]) => {
        setFarmers(farmerList);
        setPurchases(purchaseList);
      })
      .catch((err) => setError(err.message));
  }

  useEffect(load, []);

  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    try {
      await api.createFarmer({ ...form, openingBalance: Number(form.openingBalance) || 0 });
      setForm({ name: '', phone: '', address: '', openingBalance: '' });
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const filtered = farmers.filter((f) =>
    f.name.toLowerCase().includes(search.toLowerCase())
  );

  const todayTotal = purchases
    .filter((p) => new Date(p.date).toISOString().slice(0, 10) === todayStr())
    .reduce((s, p) => s + Number(p.quantityKg), 0);

  return (
    <div>
      <div className="page-head">
        <h1>Purchases</h1>
        <button className="btn-primary" onClick={() => setShowForm((s) => !s)}>
          {showForm ? 'Cancel' : '+ Add farmer'}
        </button>
      </div>

      <div className="stat-grid three">
        <div className="stat-card">
          <span className="stat-label">Purchased today</span>
          <span className="stat-value">{todayTotal.toLocaleString('en-IN')} kg</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Purchases logged</span>
          <span className="stat-value">{purchases.length}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Farmers</span>
          <span className="stat-value">{farmers.length}</span>
        </div>
      </div>

      {showForm && (
        <form className="inline-form" onSubmit={handleAdd}>
          <input
            placeholder="Farmer name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <input
            placeholder="Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <input
            placeholder="Address / village"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
          <input
            type="number"
            step="0.01"
            placeholder="Opening balance"
            value={form.openingBalance}
            onChange={(e) => setForm({ ...form, openingBalance: e.target.value })}
            style={{ maxWidth: 140 }}
          />
          <button className="btn-primary" type="submit">Save</button>
        </form>
      )}

      {error && <div className="form-error">{error}</div>}

      <input
        className="search-box"
        placeholder="Search farmers…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <table className="ledger-table">
        <thead>
          <tr>
            <th>Farmer</th>
            <th>Phone</th>
            <th>Purchases</th>
            <th>Total quantity</th>
            <th>Total amount</th>
            <th>Balance</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((f) => (
            <tr key={f._id}>
              <td><Link className="link" to={`/purchases/${f._id}`}>{f.name}</Link></td>
              <td className="muted">{f.phone || '—'}</td>
              <td>{f.purchaseCount}</td>
              <td>{Number(f.totalQty || 0).toLocaleString('en-IN')} kg</td>
              <td>{money(f.totalAmount)}</td>
              <td className={f.balance > 0 ? 'amount-due' : 'amount-clear'}>{money(f.balance)}</td>
            </tr>
          ))}
          {filtered.length === 0 && (
            <tr>
              <td colSpan="6" className="muted">No farmers found.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
