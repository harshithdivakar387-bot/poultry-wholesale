import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { sendRetailBillWhatsApp, money } from '../utils/whatsapp';

const todayStr = () => new Date().toISOString().slice(0, 10);

function emptyItem(products) {
  const first = products[0];
  return { key: Math.random().toString(36).slice(2), productId: first?._id || '', qty: '', rate: first?.rate || 0 };
}

export default function RetailBilling() {
  const [products, setProducts] = useState([]);
  const [items, setItems] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discountValue, setDiscountValue] = useState('');
  const [discountType, setDiscountType] = useState('amount');
  const [recentBills, setRecentBills] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.getRetailProducts()
      .then((p) => {
        setProducts(p);
        setItems([emptyItem(p)]);
      })
      .catch((err) => setError(err.message));
    loadRecent();
  }, []);

  function loadRecent() {
    api.getRetailBills({ range: 'week' })
      .then((bills) => setRecentBills(bills.slice(0, 10)))
      .catch(() => {});
  }

  function updateItem(key, field, value) {
    setItems((prev) =>
      prev.map((it) => {
        if (it.key !== key) return it;
        if (field === 'productId') {
          const product = products.find((p) => p._id === value);
          return { ...it, productId: value, rate: product ? product.rate : it.rate };
        }
        return { ...it, [field]: value };
      })
    );
  }

  function addItem() {
    setItems((prev) => [...prev, emptyItem(products)]);
  }

  function removeItem(key) {
    setItems((prev) => prev.filter((it) => it.key !== key));
  }

  function resetDraft() {
    setItems([emptyItem(products)]);
    setCustomerName('');
    setCustomerPhone('');
    setDiscountValue('');
    setDiscountType('amount');
  }

  function buildPayload() {
    const cleanItems = items
      .filter((it) => Number(it.qty) > 0)
      .map((it) => {
        const product = products.find((p) => p._id === it.productId);
        const qty = Number(it.qty);
        const rate = Number(it.rate) || 0;
        return { productName: product?.name || '', unit: product?.unit || '', qty, rate, lineTotal: qty * rate };
      });
    return {
      date: todayStr(),
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      items: cleanItems,
      discountValue: Number(discountValue) || 0,
      discountType
    };
  }

  const subtotal = items.reduce((sum, it) => sum + (Number(it.qty) || 0) * (Number(it.rate) || 0), 0);
  const discountAmt = discountType === 'percent' ? subtotal * ((Number(discountValue) || 0) / 100) : Number(discountValue) || 0;
  const total = Math.max(0, subtotal - discountAmt);
  const hasQty = items.some((it) => Number(it.qty) > 0);

  async function handleSave() {
    setError('');
    setSaving(true);
    try {
      await api.createRetailBill(buildPayload());
      resetDraft();
      loadRecent();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAndSend() {
    setError('');
    setSaving(true);
    try {
      const bill = await api.createRetailBill(buildPayload());
      sendRetailBillWhatsApp(bill);
      resetDraft();
      loadRecent();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="page-head">
        <h1>New retail bill</h1>
        <span className="eyebrow">Walk-in sales · broiler, farm chicken, eggs, masala packets, ready chicken</span>
      </div>

      {error && <div className="form-error">{error}</div>}

      <div className="panel">
        <div className="panel-head"><h2>New bill</h2></div>

        <table className="ledger-table" style={{ marginBottom: 12 }}>
          <thead>
            <tr><th>Product</th><th>Qty</th><th>Unit</th><th>Rate</th><th>Line total</th><th></th></tr>
          </thead>
          <tbody>
            {items.map((it) => {
              const product = products.find((p) => p._id === it.productId);
              const lineTotal = (Number(it.qty) || 0) * (Number(it.rate) || 0);
              return (
                <tr key={it.key}>
                  <td>
                    <select className="retail-select" value={it.productId} onChange={(e) => updateItem(it.key, 'productId', e.target.value)}>
                      {products.map((p) => (
                        <option key={p._id} value={p._id}>{p.name}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      className="retail-mini-input"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0"
                      value={it.qty}
                      onChange={(e) => updateItem(it.key, 'qty', e.target.value)}
                    />
                  </td>
                  <td className="muted">{product?.unit}</td>
                  <td>
                    <input
                      className="retail-mini-input rate"
                      type="number"
                      step="0.01"
                      min="0"
                      value={it.rate}
                      onChange={(e) => updateItem(it.key, 'rate', e.target.value)}
                    />
                  </td>
                  <td>{money(lineTotal)}</td>
                  <td>
                    {items.length > 1 && (
                      <button className="btn-ghost small danger" onClick={() => removeItem(it.key)}>Remove</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <button className="btn-ghost small" onClick={addItem}>+ Add product</button>

        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 10, margin: '16px 0 8px' }}>
          <label className="muted" style={{ fontSize: 13, fontWeight: 600 }}>Discount</label>
          <input
            className="retail-mini-input"
            type="number"
            step="0.01"
            min="0"
            placeholder="0"
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
          />
          <select className="retail-select" value={discountType} onChange={(e) => setDiscountType(e.target.value)}>
            <option value="amount">₹</option>
            <option value="percent">%</option>
          </select>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <div className="bill-summary">
            <div className="bill-summary-row"><span>Subtotal</span><span>{money(subtotal)}</span></div>
            {discountAmt > 0 && (
              <div className="bill-summary-row discount"><span>Discount</span><span>−{money(discountAmt)}</span></div>
            )}
            <div className="bill-summary-row total"><span>Total</span><span>{money(total)}</span></div>
          </div>
        </div>

        <div className="inline-form" style={{ margin: '16px 0 8px' }}>
          <input placeholder="Customer name (optional)" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
          <input placeholder="Phone (optional, for WhatsApp)" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
        </div>

        <div className="header-actions">
          <button className="btn-primary" disabled={!hasQty || saving} onClick={handleSave}>Save bill</button>
          <button
            className="btn-whatsapp"
            disabled={!hasQty || !customerPhone || saving}
            title={!customerPhone ? 'Add a quantity and phone number first' : undefined}
            onClick={handleSaveAndSend}
          >
            Save &amp; send via WhatsApp
          </button>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head"><h2>Recent retail bills</h2></div>
        {recentBills.length === 0 ? (
          <p className="muted">No retail bills yet.</p>
        ) : (
          <table className="ledger-table">
            <thead>
              <tr><th>Date</th><th>Customer</th><th>Items</th><th>Total</th></tr>
            </thead>
            <tbody>
              {recentBills.map((b) => (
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
    </div>
  );
}
