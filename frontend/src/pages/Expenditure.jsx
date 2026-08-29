import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { money } from '../utils/whatsapp';
import { EXPENDITURE_CATEGORIES } from '../constants';

const todayStr = () => new Date().toISOString().slice(0, 10);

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

const RANGE_OPTIONS = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: 'custom', label: 'Custom' }
];

function TypeDetailModal({ type, onClose }) {
  const [range, setRange] = useState('today');
  const [customFrom, setCustomFrom] = useState(todayStr());
  const [customTo, setCustomTo] = useState(todayStr());
  const [summary, setSummary] = useState(null);
  const [entries, setEntries] = useState([]);
  const [error, setError] = useState('');

  function load() {
    if (range === 'custom' && customFrom > customTo) return;
    const params = range === 'custom'
      ? { range, from: customFrom, to: customTo, type: type._id }
      : { range, type: type._id };
    Promise.all([api.getExpenditureSummary(params), api.getExpenditures(params)])
      .then(([s, e]) => {
        setSummary(s);
        setEntries(e);
      })
      .catch((err) => setError(err.message));
  }

  useEffect(load, [type._id, range, customFrom, customTo]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2>{type.name}</h2>
            <span className={`tag ${type.category === 'profitable' ? 'tag-profitable' : 'tag-nonprofitable'}`}>
              {type.category === 'profitable' ? 'Profitable' : 'Non-profitable'}
            </span>
          </div>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="range-picker" style={{ margin: '14px 0 4px' }}>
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

        {error && <div className="form-error">{error}</div>}
        {range === 'custom' && customFrom > customTo && (
          <div className="form-error">Start date must be before end date.</div>
        )}

        {summary && (
          <>
            <span className="eyebrow window-label">{formatWindow(summary.rangeStart, summary.rangeEnd)}</span>
            <div className="stat-grid three">
              <div className="stat-card highlight">
                <span className="stat-label">Total spent</span>
                <span className="stat-value">{money(summary.total)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Entries</span>
                <span className="stat-value">{summary.count}</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Avg per entry</span>
                <span className="stat-value">
                  {money(summary.count ? summary.total / summary.count : 0)}
                </span>
              </div>
            </div>
          </>
        )}

        <table className="ledger-table">
          <thead>
            <tr><th>Date</th><th>Amount</th><th>Notes</th></tr>
          </thead>
          <tbody>
            {entries.length === 0 && (
              <tr><td colSpan="3" className="muted">No entries in this window.</td></tr>
            )}
            {entries.map((e) => (
              <tr key={e._id}>
                <td>{fmtDate(e.date)}</td>
                <td>{money(e.amount)}</td>
                <td className="muted">{e.notes || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Expenditure() {
  const [types, setTypes] = useState([]);
  const [expenditures, setExpenditures] = useState([]);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  const [showTypeForm, setShowTypeForm] = useState(false);
  const [typeForm, setTypeForm] = useState({ name: '', category: 'profitable' });

  const [expForm, setExpForm] = useState({ date: todayStr(), type: '', amount: '', notes: '' });

  const [range, setRange] = useState('month');
  const [customFrom, setCustomFrom] = useState(todayStr());
  const [customTo, setCustomTo] = useState(todayStr());

  const [openType, setOpenType] = useState(null);

  function loadTypes() {
    api.getExpenditureTypes().then(setTypes).catch((err) => setError(err.message));
  }

  function loadEntries() {
    if (range === 'custom' && customFrom > customTo) return;
    const params = range === 'custom' ? { range, from: customFrom, to: customTo } : { range };
    Promise.all([api.getExpenditures(params), api.getExpenditureSummary(params)])
      .then(([e, s]) => {
        setExpenditures(e);
        setSummary(s);
      })
      .catch((err) => setError(err.message));
  }

  useEffect(loadTypes, []);
  useEffect(loadEntries, [range, customFrom, customTo]);

  useEffect(() => {
    if (!expForm.type && types.length > 0) {
      setExpForm((f) => ({ ...f, type: types[0]._id }));
    }
  }, [types]);

  async function handleAddType(e) {
    e.preventDefault();
    setError('');
    try {
      await api.createExpenditureType(typeForm);
      setTypeForm({ name: '', category: 'profitable' });
      setShowTypeForm(false);
      loadTypes();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteType(id) {
    if (!window.confirm('Delete this expenditure type and all its expenditure entries?')) return;
    try {
      await api.deleteExpenditureType(id);
      loadTypes();
      loadEntries();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddExpenditure(e) {
    e.preventDefault();
    setError('');
    try {
      await api.createExpenditure({
        date: expForm.date,
        type: expForm.type,
        amount: Number(expForm.amount),
        notes: expForm.notes
      });
      setExpForm({ ...expForm, amount: '', notes: '' });
      loadEntries();
      loadTypes();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteExpenditure(id) {
    if (!window.confirm('Delete this expenditure entry?')) return;
    try {
      await api.deleteExpenditure(id);
      loadEntries();
      loadTypes();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="page-head">
        <h1>Expenditure</h1>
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

      {summary && (
        <>
          <span className="eyebrow window-label">{formatWindow(summary.rangeStart, summary.rangeEnd)}</span>
          <div className="stat-grid three">
            <div className="stat-card">
              <span className="stat-label">Profitable expenditure</span>
              <span className="stat-value">{money(summary.profitableTotal)}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Non-profitable expenditure</span>
              <span className="stat-value">{money(summary.nonProfitableTotal)}</span>
            </div>
            <div className="stat-card highlight">
              <span className="stat-label">Total expenditure</span>
              <span className="stat-value">{money(summary.total)}</span>
            </div>
          </div>
        </>
      )}

      <div className="panel">
        <div className="panel-head">
          <h2>Expenditure types</h2>
          <button className="btn-primary" onClick={() => setShowTypeForm((s) => !s)}>
            {showTypeForm ? 'Cancel' : '+ Add expenditure type'}
          </button>
        </div>

        {showTypeForm && (
          <form className="inline-form" onSubmit={handleAddType}>
            <input
              placeholder="Type name (e.g. Transport)"
              value={typeForm.name}
              onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })}
              required
            />
            <select
              className="retail-select"
              value={typeForm.category}
              onChange={(e) => setTypeForm({ ...typeForm, category: e.target.value })}
            >
              {EXPENDITURE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
            <button className="btn-primary" type="submit">Save</button>
          </form>
        )}

        <table className="ledger-table">
          <thead>
            <tr><th>Type</th><th>Category</th><th>Entries</th><th>Total spent</th><th></th></tr>
          </thead>
          <tbody>
            {types.length === 0 && (
              <tr><td colSpan="5" className="muted">No expenditure types yet.</td></tr>
            )}
            {types.map((t) => (
              <tr key={t._id}>
                <td>
                  <button className="type-row-btn" onClick={() => setOpenType(t)}>{t.name}</button>
                </td>
                <td>
                  <span className={`tag ${t.category === 'profitable' ? 'tag-profitable' : 'tag-nonprofitable'}`}>
                    {t.category === 'profitable' ? 'Profitable' : 'Non-profitable'}
                  </span>
                </td>
                <td>{t.count}</td>
                <td>{money(t.total)}</td>
                <td>
                  <button className="btn-ghost small" onClick={() => setOpenType(t)}>View</button>
                  <button className="btn-ghost small danger" onClick={() => handleDeleteType(t._id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="panel">
        <div className="panel-head"><h2>Add expenditure</h2></div>
        {types.length === 0 ? (
          <p className="muted">Add an expenditure type first.</p>
        ) : (
          <form className="inline-form" onSubmit={handleAddExpenditure}>
            <input
              type="date"
              value={expForm.date}
              onChange={(e) => setExpForm({ ...expForm, date: e.target.value })}
              required
            />
            <select
              className="retail-select"
              value={expForm.type}
              onChange={(e) => setExpForm({ ...expForm, type: e.target.value })}
            >
              {types.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.name} ({t.category === 'profitable' ? 'Profitable' : 'Non-profitable'})
                </option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="Amount"
              value={expForm.amount}
              onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
              required
            />
            <input
              placeholder="Notes (optional)"
              value={expForm.notes}
              onChange={(e) => setExpForm({ ...expForm, notes: e.target.value })}
            />
            <button className="btn-primary" type="submit">Add expenditure</button>
          </form>
        )}
      </div>

      <div className="panel">
        <div className="panel-head"><h2>Expenditure ledger</h2></div>
        <table className="ledger-table">
          <thead>
            <tr><th>Date</th><th>Type</th><th>Category</th><th>Amount</th><th>Notes</th><th></th></tr>
          </thead>
          <tbody>
            {expenditures.length === 0 && (
              <tr><td colSpan="6" className="muted">No expenditure entries in this window.</td></tr>
            )}
            {expenditures.map((e) => (
              <tr key={e._id}>
                <td>{fmtDate(e.date)}</td>
                <td>{e.type?.name || '—'}</td>
                <td>
                  {e.type ? (
                    <span className={`tag ${e.type.category === 'profitable' ? 'tag-profitable' : 'tag-nonprofitable'}`}>
                      {e.type.category === 'profitable' ? 'Profitable' : 'Non-profitable'}
                    </span>
                  ) : '—'}
                </td>
                <td>{money(e.amount)}</td>
                <td className="muted">{e.notes || '—'}</td>
                <td>
                  <button className="btn-ghost small danger" onClick={() => handleDeleteExpenditure(e._id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {openType && <TypeDetailModal type={openType} onClose={() => setOpenType(null)} />}
    </div>
  );
}
