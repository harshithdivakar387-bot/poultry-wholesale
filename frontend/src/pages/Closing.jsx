import { useEffect, useState } from 'react';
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

export default function Closing() {
  const [chickenType, setChickenType] = useState(CHICKEN_TYPES[0]);
  const [range, setRange] = useState('week');
  const [customFrom, setCustomFrom] = useState(todayStr());
  const [customTo, setCustomTo] = useState(todayStr());
  const [data, setData] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(null);

  function load() {
    if (range === 'custom' && customFrom > customTo) return;
    const params = range === 'custom'
      ? { chickenType, range, from: customFrom, to: customTo }
      : { chickenType, range };
    api.getClosing(params)
      .then((res) => {
        setData(res);
        setError('');
      })
      .catch((err) => setError(err.message));
  }

  useEffect(load, [chickenType, range, customFrom, customTo]);

  function updateDraft(date, field, value) {
    setDrafts((prev) => ({
      ...prev,
      [date]: { ...(prev[date] || {}), [field]: value }
    }));
  }

  async function handleSaveRow(row) {
    const draft = drafts[row.date] || {};
    const actualClosingKg = draft.actualClosingKg !== undefined && draft.actualClosingKg !== ''
      ? draft.actualClosingKg
      : row.actualClosing;
    const rate = draft.rate !== undefined && draft.rate !== '' ? draft.rate : row.rate;

    if (actualClosingKg == null || actualClosingKg === '') return;

    setSaving(row.date);
    setError('');
    try {
      await api.saveClosingEntry({
        date: row.date,
        chickenType,
        actualClosingKg: Number(actualClosingKg),
        rate: rate !== null && rate !== '' ? Number(rate) : undefined
      });
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[row.date];
        return next;
      });
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(null);
    }
  }

  const rowsDesc = data ? [...data.rows].sort((a, b) => b.date.localeCompare(a.date)) : [];

  return (
    <div>
      <div className="page-head">
        <h1>Closing stock</h1>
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

      <div className="toggle" style={{ marginBottom: 14 }}>
        {CHICKEN_TYPES.map((t) => (
          <button
            key={t}
            className={chickenType === t ? 'toggle-btn active' : 'toggle-btn'}
            onClick={() => setChickenType(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {error && <div className="form-error">{error}</div>}
      {range === 'custom' && customFrom > customTo && (
        <div className="form-error">Start date must be before end date.</div>
      )}

      {data && <span className="eyebrow window-label">{formatWindow(data.rangeStart, data.rangeEnd)}</span>}

      <div className="panel">
        <div className="panel-head"><h2>Daily closing</h2></div>
        <p className="muted" style={{ fontSize: 13, marginTop: -4, marginBottom: 14 }}>
          Closing qty = opening qty (previous day's actual closing) + that day's purchases − that day's chicken sold (wholesale).
          Weight loss = (closing qty − actual closing) ÷ (that day's purchase + opening qty).
          Profit = (sold amount + amount) − (purchased amount + (opening qty × previous day's rate)).
        </p>
        <table className="ledger-table">
          <thead>
            <tr>
              <th>Date</th><th>Opening qty</th><th>Purchased</th><th>Purchased amount</th>
              <th>Sold</th><th>Sold amount</th><th>Closing qty</th>
              <th>Actual closing</th><th>Rate</th><th>Amount</th><th>Weight loss</th><th>Profit</th><th></th>
            </tr>
          </thead>
          <tbody>
            {rowsDesc.length === 0 && (
              <tr><td colSpan="13" className="muted">No activity in this window.</td></tr>
            )}
            {rowsDesc.map((row) => {
              const draft = drafts[row.date] || {};
              const actualVal = draft.actualClosingKg !== undefined
                ? draft.actualClosingKg
                : (row.actualClosing != null ? row.actualClosing : '');
              const rateVal = draft.rate !== undefined
                ? draft.rate
                : (row.rate != null ? row.rate : '');

              return (
                <tr key={row.date}>
                  <td>{fmtDate(row.date)}</td>
                  <td>{row.openingQty.toLocaleString('en-IN')} kg</td>
                  <td>{row.purchaseQty.toLocaleString('en-IN')} kg</td>
                  <td>{money(row.purchasedAmount)}</td>
                  <td>{row.soldQty.toLocaleString('en-IN')} kg</td>
                  <td>{money(row.soldAmount)}</td>
                  <td>{row.closingQty.toLocaleString('en-IN')} kg</td>
                  <td>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={actualVal}
                      style={{ width: 90, padding: '6px 8px', border: '1px solid var(--line)', borderRadius: 6 }}
                      onChange={(e) => updateDraft(row.date, 'actualClosingKg', e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={rateVal}
                      style={{ width: 80, padding: '6px 8px', border: '1px solid var(--line)', borderRadius: 6 }}
                      onChange={(e) => updateDraft(row.date, 'rate', e.target.value)}
                    />
                  </td>
                  <td>{row.amount != null ? money(row.amount) : '—'}</td>
                  <td className={row.weightLoss != null && row.weightLoss > 0 ? 'amount-due' : 'muted'}>
                    {row.weightLoss != null ? `${(row.weightLoss * 100).toFixed(2)}%` : '—'}
                  </td>
                  <td>{row.profit != null ? money(row.profit) : '—'}</td>
                  <td>
                    <button
                      className="btn-ghost small"
                      disabled={saving === row.date}
                      onClick={() => handleSaveRow(row)}
                    >
                      Save
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
