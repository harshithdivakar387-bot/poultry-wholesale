import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../AuthContext.jsx';

function fmtDate(d) {
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

const emptyForm = () => ({ username: '', password: '' });

export default function Users() {
  const { username: currentUsername } = useAuth();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(emptyForm());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function load() {
    api.getUsers().then(setUsers).catch((err) => setError(err.message));
  }

  useEffect(load, []);

  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.createUser({ username: form.username.trim(), password: form.password });
      setForm(emptyForm());
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(user) {
    if (!window.confirm(`Remove login access for "${user.username}"?`)) return;
    setError('');
    try {
      await api.deleteUser(user._id);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Users</h1>
          <span className="eyebrow">Each person you add gets their own empty workspace — separate farmers, customers, purchases, sales, and everything else. Only you can add or remove logins.</span>
        </div>
      </div>

      {error && <div className="form-error">{error}</div>}

      <div className="panel">
        <div className="panel-head">
          <h2>Add a login</h2>
        </div>
        <form className="inline-form" onSubmit={handleAdd}>
          <input
            placeholder="Username"
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            required
          />
          <input
            type="password"
            placeholder="Password (min. 4 characters)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            minLength={4}
            required
          />
          <button className="btn-primary" type="submit" disabled={saving}>
            {saving ? 'Adding…' : 'Add user'}
          </button>
        </form>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>Who can sign in</h2>
        </div>
        <table className="ledger-table">
          <thead>
            <tr>
              <th>Username</th>
              <th>Added</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 && (
              <tr><td colSpan="3" className="muted">Loading…</td></tr>
            )}
            {users.map((u) => (
              <tr key={u._id}>
                <td>
                  {u.username}
                  {u.isAdmin ? ' (main user)' : ''}
                  {!u.isAdmin && u.username === currentUsername ? ' (you)' : ''}
                </td>
                <td className="muted">{fmtDate(u.createdAt)}</td>
                <td>
                  <button
                    className="btn-ghost small danger"
                    disabled={u.isAdmin || u.username === currentUsername}
                    title={u.isAdmin ? 'The main user cannot be removed' : undefined}
                    onClick={() => handleDelete(u)}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
