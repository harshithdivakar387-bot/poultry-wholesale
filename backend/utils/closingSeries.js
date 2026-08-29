// Computes the day-by-day book closing quantity for one chicken type,
// carrying actual closing (or book closing, if none was entered) forward
// as next day's opening stock.
//
// purchases: [{ date: Date, quantityKg, ratePerKg }]        — already filtered to one chickenType
// sales:     [{ date: Date, weightKg, billAmount }]          — already filtered to one chickenType
// closingEntries: [{ date: Date, actualClosingKg, rate }]    — already filtered to one chickenType
//
// Returns rows sorted ascending by date, starting from the earliest purchase
// date (stray sale-only dates before any purchase are ignored, since stock
// tracking has nothing to carry from before the first purchase).
function toDateKey(d) {
  return new Date(d).toISOString().slice(0, 10);
}

function computeClosingSeries(purchases, sales, closingEntries) {
  const purchaseByDate = {};
  const purchaseAmountByDate = {};
  purchases.forEach((p) => {
    const key = toDateKey(p.date);
    const qty = Number(p.quantityKg);
    const rate = Number(p.ratePerKg || 0);
    purchaseByDate[key] = (purchaseByDate[key] || 0) + qty;
    purchaseAmountByDate[key] = (purchaseAmountByDate[key] || 0) + qty * rate;
  });

  const soldByDate = {};
  const soldAmountByDate = {};
  sales.forEach((s) => {
    const key = toDateKey(s.date);
    soldByDate[key] = (soldByDate[key] || 0) + Number(s.weightKg || 0);
    soldAmountByDate[key] = (soldAmountByDate[key] || 0) + Number(s.billAmount || 0);
  });

  const entryByDate = {};
  closingEntries.forEach((e) => {
    entryByDate[toDateKey(e.date)] = e;
  });

  const allDates = new Set([
    ...Object.keys(purchaseByDate),
    ...Object.keys(soldByDate),
    ...Object.keys(entryByDate)
  ]);
  let sortedDates = [...allDates].sort();

  const purchaseDates = Object.keys(purchaseByDate).sort();
  if (purchaseDates.length > 0) {
    sortedDates = sortedDates.filter((d) => d >= purchaseDates[0]);
  }

  let carry = 0;
  let prevRate = null;
  const series = [];
  sortedDates.forEach((date) => {
    const openingQty = carry;
    const purchaseQty = purchaseByDate[date] || 0;
    const purchasedAmount = purchaseAmountByDate[date] || 0;
    const soldQty = soldByDate[date] || 0;
    const soldAmount = soldAmountByDate[date] || 0;
    const closingQty = openingQty + purchaseQty - soldQty;
    const entry = entryByDate[date];
    const actualClosing = entry ? Number(entry.actualClosingKg) : null;
    const rate = entry && entry.rate != null ? Number(entry.rate) : null;
    const amount = actualClosing != null && rate != null ? actualClosing * rate : null;
    const denom = purchaseQty + openingQty;
    const weightLoss = actualClosing != null && denom > 0 ? (closingQty - actualClosing) / denom : null;

    // profit = (sold amount + amount) - (purchased amount + (opening qty * previous day's rate))
    // Previous day's rate is the closing rate entered for the prior date in this
    // series; if there's no prior entry (e.g. the very first row), that term is 0.
    const openingValue = prevRate != null ? openingQty * prevRate : 0;
    const profit = amount != null ? (soldAmount + amount) - (purchasedAmount + openingValue) : null;

    series.push({
      date,
      openingQty,
      purchaseQty,
      purchasedAmount,
      soldQty,
      soldAmount,
      closingQty,
      actualClosing,
      rate,
      amount,
      weightLoss,
      profit
    });

    carry = actualClosing != null ? actualClosing : closingQty;
    if (rate != null) prevRate = rate;
  });

  return series;
}

module.exports = { computeClosingSeries, toDateKey };
