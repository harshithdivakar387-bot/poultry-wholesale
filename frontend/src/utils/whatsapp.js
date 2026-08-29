export function money(n) {
  return `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function fmtDate(d) {
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Normalizes an Indian phone number into the digits-only format wa.me expects.
// Assumes +91 when no country code is present.
export function normalizePhone(phone) {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length === 10) return '91' + digits;
  if (digits.length === 11 && digits.startsWith('0')) return '91' + digits.slice(1);
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  return digits;
}

function openWhatsApp(phone, message) {
  const normalized = normalizePhone(phone);
  const url = `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank');
}

// Builds a wholesale account-summary message: totals + last 5 ledger entries.
export function sendWholesaleBillWhatsApp(customer) {
  if (!customer.phone) return false;

  const recent = [...(customer.transactions || [])]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);

  const lines = [];
  lines.push(`Hello ${customer.name},`);
  lines.push('Here is your account summary from Sapthagiri Poultry:');
  lines.push('');
  lines.push(`Total billed: ${money(customer.totalBilled)}`);
  lines.push(`Total paid: ${money(customer.totalPaid)}`);
  lines.push(`Balance due: ${money(customer.balance)}`);
  lines.push('');
  if (recent.length) {
    lines.push('Recent entries:');
    recent.forEach((t) => {
      if (t.type === 'sale') {
        lines.push(`${fmtDate(t.date)} - ${t.weightKg}kg @ ${money(t.ratePerKg)}/kg = ${money(t.billAmount)}`);
      } else {
        lines.push(`${fmtDate(t.date)} - Payment received: ${money(t.amountPaid)}`);
      }
    });
    lines.push('');
  }
  lines.push('Thank you for your business.');

  openWhatsApp(customer.phone, lines.join('\n'));
  return true;
}

// Builds an itemized retail bill message.
export function sendRetailBillWhatsApp(bill) {
  if (!bill.customerPhone) return false;

  const lines = [];
  lines.push(`Hello${bill.customerName ? ' ' + bill.customerName : ''},`);
  lines.push('Your bill from Sapthagiri Poultry:');
  lines.push('');
  bill.items.forEach((it) => {
    lines.push(`${it.productName} - ${it.qty} ${it.unit} x ${money(it.rate)} = ${money(it.lineTotal)}`);
  });
  lines.push('');
  lines.push(`Subtotal: ${money(bill.subtotal)}`);
  if (bill.discountAmount > 0) lines.push(`Discount: −${money(bill.discountAmount)}`);
  lines.push(`Total: ${money(bill.total)}`);
  lines.push('');
  lines.push('Thank you for your business.');

  openWhatsApp(bill.customerPhone, lines.join('\n'));
  return true;
}
