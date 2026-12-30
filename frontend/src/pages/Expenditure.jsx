import { Fragment, useEffect, useRef, useState } from 'react';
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

// Looks up an entry's subcategory on its type; undefined when it has none
function findSub(type, subId) {
  return subId ? type?.subcategories?.find((s) => s._id === subId) : undefined;
}

// Splits a type's entries into one row per subcategory, plus the ones without any
function groupBySub(type, entries) {
  const rows = type.subcategories.map((s) => ({ key: s._id, name: s.name, count: 0, total: 0 }));
  const none = { key: 'none', name: 'No subcategory', count: 0, total: 0 };
  entries.forEach((e) => {
    const row = rows.find((r) => r.key === e.subcategory) || none;
    row.count += 1;
    row.total += e.amount || 0;
  });
  return none.count ? [...rows, none] : rows;
}

function SubcategoryForm({ type, focusRequest, onAdded }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (focusRequest) inputRef.current?.focus();
  }, [focusRequest]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving || !name.trim()) return;
    setSaving(true);
    setError('');
    try {
      await api.createExpenditureSubcategory(type._id, name.trim());
      setName('');
      onAdded();
      inputRef.current?.focus();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="sub-form" onSubmit={handleSubmit}>
      <input
        ref={inputRef}
        aria-label={`New subcategory for ${type.name}`}
        placeholder={type.subcategories.length ? 'Add another subcategory' : 'Subcategory name'}
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />
      <button className="btn-primary" type="submit" disabled={saving}>Add subcategory</button>
      {error && <span className="sub-error" role="alert">{error}</span>}
    </form>
  );
}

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

  const hasSubs = type.subcategories.length > 0;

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

        {hasSubs && (
          <>
            <h3>By subcategory</h3>
            <div className="table-scroll">
              <table className="ledger-table">
                <thead>
                  <tr><th>Subcategory</th><th>Entries</th><th>Total spent</th></tr>
                </thead>
                <tbody>
                  {groupBySub(type, entries).map((g) => (
                    <tr key={g.key}>
                      <td>{g.name}</td>
                      <td>{g.count}</td>
                      <td>{money(g.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <h3>Entries</h3>
          </>
        )}

        <div className="table-scroll">
          <table className="ledger-table">
            <thead>
              <tr><th>Date</th>{hasSubs && <th>Subcategory</th>}<th>Amount</th><th>Notes</th></tr>
            </thead>
            <tbody>
              {entries.length === 0 && (
                <tr><td colSpan={hasSubs ? 4 : 3} className="muted">No entries in this window.</td></tr>
              )}
              {entries.map((e) => (
                <tr key={e._id}>
                  <td>{fmtDate(e.date)}</td>
                  {hasSubs && <td>{findSub(type, e.subcategory)?.name || '—'}</td>}
                  <td>{money(e.amount)}</td>
                  <td className="muted">{e.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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

  const [expForm, setExpForm] = useState({ date: todayStr(), type: '', subcategory: '', amount: '', notes: '' });

  const [range, setRange] = useState('month');
  const [customFrom, setCustomFrom] = useState(todayStr());
  const [customTo, setCustomTo] = useState(todayStr());

  const [openType, setOpenType] = useState(null);

  const [expanded, setExpanded] = useState([]);
  const [focusSub, setFocusSub] = useState({ typeId: null, n: 0 });

  // What the add form is really pointing at. Falls back when the chosen type
  // or subcategory no longer exists (e.g. it was just deleted).
  const selectedType = types.find((t) => t._id === expForm.type) || types[0];
  const selectedSub = findSub(selectedType, expForm.subcategory);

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

  function toggleExpanded(id) {
    setExpanded((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  function openSubForm(id) {
    setExpanded((ids) => (ids.includes(id) ? ids : [...ids, id]));
    setFocusSub((f) => ({ typeId: id, n: f.n + 1 }));
  }

  async function handleAddType(e) {
    e.preventDefault();
    setError('');
    try {
      const created = await api.createExpenditureType(typeForm);
      setTypeForm({ name: '', category: 'profitable' });
      setShowTypeForm(false);
      loadTypes();
      openSubForm(created._id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteType(id) {
    if (!window.confirm('Delete this expenditure type, its subcategories and all its expenditure entries?')) return;
    try {
      await api.deleteExpenditureType(id);
      loadTypes();
      loadEntries();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteSub(type, sub) {
    const note = sub.count
      ? ` Its ${sub.count} ${sub.count === 1 ? 'entry stays' : 'entries stay'} under ${type.name} with no subcategory.`
      : '';
    if (!window.confirm(`Delete "${sub.name}"?${note}`)) return;
    setError('');
    try {
      await api.deleteExpenditureSubcategory(type._id, sub._id);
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
        type: selectedType._id,
        subcategory: selectedSub?._id || null,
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

        <div className="table-scroll">
          <table className="ledger-table">
            <thead>
              <tr><th>Type</th><th>Category</th><th>Entries</th><th>Total spent</th><th></th></tr>
            </thead>
            <tbody>
              {types.length === 0 && (
                <tr><td colSpan="5" className="muted">No expenditure types yet.</td></tr>
              )}
              {types.map((t) => {
                const isOpen = expanded.includes(t._id);
                const subs = t.subcategories;
                const looseCount = t.count - subs.reduce((n, x) => n + x.count, 0);
                const looseTotal = t.total - subs.reduce((n, x) => n + x.total, 0);
                return (
                  <Fragment key={t._id}>
                    <tr>
                      <td>
                        <div className="type-cell">
                          <button
                            className="expand-btn"
                            aria-expanded={isOpen}
                            aria-label={`Subcategories of ${t.name}`}
                            onClick={() => toggleExpanded(t._id)}
                          >
                            <span>▶</span>
                          </button>
                          <button className="type-row-btn" onClick={() => setOpenType(t)}>{t.name}</button>
                          {subs.length > 0 && <span className="sub-count">{subs.length} sub</span>}
                        </div>
                      </td>
                      <td>
                        <span className={`tag ${t.category === 'profitable' ? 'tag-profitable' : 'tag-nonprofitable'}`}>
                          {t.category === 'profitable' ? 'Profitable' : 'Non-profitable'}
                        </span>
                      </td>
                      <td>{t.count}</td>
                      <td>{money(t.total)}</td>
                      <td className="row-actions">
                        <button className="btn-ghost small" onClick={() => openSubForm(t._id)}>+ Sub</button>{' '}
                        <button className="btn-ghost small" onClick={() => setOpenType(t)}>View</button>{' '}
                        <button className="btn-ghost small danger" onClick={() => handleDeleteType(t._id)}>Delete</button>
                      </td>
                    </tr>
                    {isOpen && subs.map((s) => (
                      <tr key={s._id} className="sub-row">
                        <td>{s.name}</td>
                        <td></td>
                        <td>{s.count}</td>
                        <td>{money(s.total)}</td>
                        <td>
                          <button
                            className="btn-ghost small danger"
                            aria-label={`Delete ${s.name}`}
                            onClick={() => handleDeleteSub(t, s)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                    {isOpen && subs.length > 0 && looseCount > 0 && (
                      <tr className="sub-row">
                        <td className="muted">No subcategory</td>
                        <td></td>
                        <td>{looseCount}</td>
                        <td>{money(looseTotal)}</td>
                        <td></td>
                      </tr>
                    )}
                    {isOpen && (
                      <tr className="sub-row">
                        <td colSpan="5">
                          <SubcategoryForm
                            type={t}
                            focusRequest={focusSub.typeId === t._id ? focusSub.n : 0}
                            onAdded={loadTypes}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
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
              aria-label="Type"
              value={selectedType._id}
              onChange={(e) => setExpForm({ ...expForm, type: e.target.value, subcategory: '' })}
            >
              {types.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.name} ({t.category === 'profitable' ? 'Profitable' : 'Non-profitable'})
                </option>
              ))}
            </select>
            {selectedType.subcategories.length > 0 && (
              <select
                className="retail-select"
                aria-label="Subcategory"
                value={selectedSub?._id || ''}
                onChange={(e) => setExpForm({ ...expForm, type: selectedType._id, subcategory: e.target.value })}
              >
                <option value="">No subcategory</option>
                {selectedType.subcategories.map((s) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            )}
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
        <div className="table-scroll">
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
                  <td>
                    {e.type?.name || '—'}
                    {findSub(e.type, e.subcategory) && (
                      <span className="sub-name"> › {findSub(e.type, e.subcategory).name}</span>
                    )}
                  </td>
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
      </div>

      {openType && <TypeDetailModal type={openType} onClose={() => setOpenType(null)} />}
    </div>
  );
}
