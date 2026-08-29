import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { sendWholesaleBillWhatsApp, money } from '../utils/whatsapp';

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', address: '', openingBalance: '' });
  const [search, setSearch] = useState('');
  const [sendingId, setSendingId] = useState(null);

  function load() {
    api.getCustomers().then(setCustomers).catch((err) => setError(err.message));
  }

  useEffect(load, []);

  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    try {
      await api.createCustomer({ ...form, openingBalance: Number(form.openingBalance) || 0 });
      setForm({ name: '', phone: '', address: '', openingBalance: '' });
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSendWhatsApp(customerId) {
    setSendingId(customerId);
    setError('');
    try {
      const full = await api.getCustomer(customerId, { range: 'today' });
      const sent = sendWholesaleBillWhatsApp(full);
      if (!sent) alert('No phone number on file for this customer. Add one first, then try again.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSendingId(null);
    }
  }

  const filtered = customers.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="page-head">
        <h1>Sales</h1>
        <button className="btn-primary" onClick={() => setShowForm((s) => !s)}>
          {showForm ? 'Cancel' : '+ Add customer'}
        </button>
      </div>

      {showForm && (
        <form className="inline-form" onSubmit={handleAdd}>
          <input
            placeholder="Name"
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
            placeholder="Address"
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
        placeholder="Search customers…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <table className="ledger-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Phone</th>
            <th>Opening balance</th>
            <th>Total billed</th>
            <th>Total paid</th>
            <th>Balance</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((c) => (
            <tr key={c._id}>
              <td><Link className="link" to={`/customers/${c._id}`}>{c.name}</Link></td>
              <td className="muted">{c.phone || '—'}</td>
              <td className="muted">{money(c.openingBalance)}</td>
              <td>{money(c.totalBilled)}</td>
              <td>{money(c.totalPaid)}</td>
              <td className={c.balance > 0 ? 'amount-due' : 'amount-clear'}>{money(c.balance)}</td>
              <td>
                <button
                  className="btn-whatsapp small"
                  disabled={!c.phone || sendingId === c._id}
                  title={!c.phone ? 'No phone on file' : undefined}
                  onClick={() => handleSendWhatsApp(c._id)}
                >
                  WhatsApp
                </button>
              </td>
            </tr>
          ))}
          {filtered.length === 0 && (
            <tr>
              <td colSpan="7" className="muted">No customers found.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
