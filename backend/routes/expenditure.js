const express = require('express');
const mongoose = require('mongoose');
const ExpenditureType = require('../models/ExpenditureType');
const Expenditure = require('../models/Expenditure');
const requireAuth = require('../middleware/auth');
const { resolveRange } = require('../utils/dateRange');

const router = express.Router();
router.use(requireAuth);

// ---------- expenditure types ----------

// List all expenditure types with entry count + total spent per type
router.get('/types', async (req, res) => {
  try {
    const types = await ExpenditureType.find({ owner: req.userId }).sort({ name: 1 }).lean();
    const totals = await Expenditure.aggregate([
      { $match: { owner: new mongoose.Types.ObjectId(req.userId) } },
      { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } }
    ]);
    const totalsById = Object.fromEntries(totals.map((t) => [String(t._id), t]));
    const withStats = types.map((t) => ({
      ...t,
      total: totalsById[String(t._id)]?.total || 0,
      count: totalsById[String(t._id)]?.count || 0
    }));
    res.json(withStats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/types', async (req, res) => {
  try {
    const { name, category } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Expenditure type name is required' });
    }
    if (!ExpenditureType.CATEGORIES.includes(category)) {
      return res.status(400).json({ error: `category must be one of: ${ExpenditureType.CATEGORIES.join(', ')}` });
    }
    const type = await ExpenditureType.create({ owner: req.userId, name: name.trim(), category });
    res.status(201).json(type);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.delete('/types/:id', async (req, res) => {
  try {
    const type = await ExpenditureType.findOneAndDelete({ _id: req.params.id, owner: req.userId });
    if (!type) return res.status(404).json({ error: 'Expenditure type not found' });
    await Expenditure.deleteMany({ type: type._id, owner: req.userId });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------- expenditure entries ----------

// List expenditures, optionally filtered by ?range=&from=&to=
router.get('/', async (req, res) => {
  try {
    const { range, from, to, type } = req.query;
    const filter = { owner: req.userId };
    if (range) {
      const { start, end } = resolveRange(range, from, to);
      filter.date = { $gte: start, $lte: end };
    }
    if (type) filter.type = type;
    const expenditures = await Expenditure.find(filter)
      .populate('type')
      .sort({ date: -1, createdAt: -1 })
      .lean();
    res.json(expenditures);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Totals for a range, split by profitable / non-profitable
router.get('/summary', async (req, res) => {
  try {
    const { range, from, to, type } = req.query;
    const { start, end, label } = resolveRange(range, from, to);

    const dateFilter = { owner: req.userId, date: { $gte: start, $lte: end } };
    if (type) dateFilter.type = type;

    const rows = await Expenditure.find(dateFilter)
      .populate('type')
      .lean();

    const profitableTotal = rows
      .filter((e) => e.type?.category === 'profitable')
      .reduce((s, e) => s + (e.amount || 0), 0);
    const nonProfitableTotal = rows
      .filter((e) => e.type?.category === 'non-profitable')
      .reduce((s, e) => s + (e.amount || 0), 0);

    res.json({
      range: label,
      rangeStart: start,
      rangeEnd: end,
      profitableTotal,
      nonProfitableTotal,
      total: profitableTotal + nonProfitableTotal,
      count: rows.length
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { date, type, amount, notes } = req.body;
    if (!type || amount == null) {
      return res.status(400).json({ error: 'type and amount are required' });
    }
    const expenditureType = await ExpenditureType.findOne({ _id: type, owner: req.userId });
    if (!expenditureType) return res.status(400).json({ error: 'Expenditure type not found' });

    const expenditure = await Expenditure.create({
      owner: req.userId,
      date: date ? new Date(date) : new Date(),
      type,
      amount,
      notes
    });
    const populated = await expenditure.populate('type');
    res.status(201).json(populated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const expenditure = await Expenditure.findOneAndDelete({ _id: req.params.id, owner: req.userId });
    if (!expenditure) return res.status(404).json({ error: 'Expenditure not found' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
