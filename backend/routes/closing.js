const express = require('express');
const Purchase = require('../models/Purchase');
const Transaction = require('../models/Transaction');
const ClosingEntry = require('../models/ClosingEntry');
const requireAuth = require('../middleware/auth');
const { resolveRange } = require('../utils/dateRange');
const { computeClosingSeries, toDateKey } = require('../utils/closingSeries');

const router = express.Router();
router.use(requireAuth);

// GET /api/closing?chickenType=Broiler&range=week&from=&to=
// Returns the full computed series (carry-forward stock math needs full
// history from the first purchase, so we compute everything, then trim to
// the requested display window).
router.get('/', async (req, res) => {
  try {
    const { chickenType, range, from, to } = req.query;
    if (!chickenType) {
      return res.status(400).json({ error: 'chickenType is required' });
    }
    if (!Purchase.CHICKEN_TYPES.includes(chickenType)) {
      return res.status(400).json({ error: `chickenType must be one of: ${Purchase.CHICKEN_TYPES.join(', ')}` });
    }

    const [purchases, sales, closingEntries] = await Promise.all([
      Purchase.find({ owner: req.userId, chickenType }).lean(),
      Transaction.find({ owner: req.userId, type: 'sale', chickenType }).lean(),
      ClosingEntry.find({ owner: req.userId, chickenType }).lean()
    ]);

    const fullSeries = computeClosingSeries(
      purchases.map((p) => ({ date: p.date, quantityKg: p.quantityKg, ratePerKg: p.ratePerKg })),
      sales.map((s) => ({ date: s.date, weightKg: s.weightKg, billAmount: s.billAmount })),
      closingEntries.map((e) => ({ date: e.date, actualClosingKg: e.actualClosingKg, rate: e.rate }))
    );

    const { start, end } = resolveRange(range, from, to);
    const startKey = toDateKey(start);
    const endKey = toDateKey(end);
    const windowed = fullSeries.filter((row) => row.date >= startKey && row.date <= endKey);

    res.json({ chickenType, rangeStart: start, rangeEnd: end, rows: windowed });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Upsert the actual closing + rate for one (owner, date, chickenType)
router.post('/', async (req, res) => {
  try {
    const { date, chickenType, actualClosingKg, rate } = req.body;
    if (!date || !chickenType || actualClosingKg == null) {
      return res.status(400).json({ error: 'date, chickenType and actualClosingKg are required' });
    }
    if (!Purchase.CHICKEN_TYPES.includes(chickenType)) {
      return res.status(400).json({ error: `chickenType must be one of: ${Purchase.CHICKEN_TYPES.join(', ')}` });
    }

    const entry = await ClosingEntry.findOneAndUpdate(
      { owner: req.userId, date: new Date(date), chickenType },
      { owner: req.userId, date: new Date(date), chickenType, actualClosingKg, rate },
      { new: true, upsert: true, runValidators: true }
    );
    res.status(201).json(entry);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
