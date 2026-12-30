const express = require('express');
const mongoose = require('mongoose');
const ExpenditureType = require('../models/ExpenditureType');
const Expenditure = require('../models/Expenditure');
const requireAuth = require('../middleware/auth');
const { resolveRange } = require('../utils/dateRange');

const router = express.Router();
router.use(requireAuth);

// ---------- expenditure types ----------

// List all expenditure types with entry count + total spent, per type and per subcategory
router.get('/types', async (req, res) => {
  try {
    const types = await ExpenditureType.find({ owner: req.userId }).sort({ name: 1 }).lean();
    const totals = await Expenditure.aggregate([
      { $match: { owner: new mongoose.Types.ObjectId(req.userId) } },
      {
        $group: {
          _id: { type: '$type', subcategory: { $ifNull: ['$subcategory', null] } },
          total: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      }
    ]);
    const withStats = types.map((t) => {
      const rows = totals.filter((r) => String(r._id.type) === String(t._id));
      const subcategories = (t.subcategories || []).map((s) => {
        const row = rows.find((r) => String(r._id.subcategory) === String(s._id));
        return { ...s, total: row?.total || 0, count: row?.count || 0 };
      });
      return {
        ...t,
        subcategories,
        total: rows.reduce((sum, r) => sum + r.total, 0),
        count: rows.reduce((sum, r) => sum + r.count, 0)
      };
    });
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

// ---------- subcategories of a type ----------

router.post('/types/:id/subcategories', async (req, res) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!name) return res.status(400).json({ error: 'Subcategory name is required' });
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Expenditure type not found' });
    }

    // The duplicate check is part of the update itself, so a double click
    // can't add the same name twice.
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const type = await ExpenditureType.findOneAndUpdate(
      {
        _id: req.params.id,
        owner: req.userId,
        'subcategories.name': { $not: new RegExp(`^${escaped}$`, 'i') }
      },
      { $push: { subcategories: { name } } },
      { new: true, runValidators: true }
    );
    if (!type) {
      const existing = await ExpenditureType.findOne({ _id: req.params.id, owner: req.userId });
      if (!existing) return res.status(404).json({ error: 'Expenditure type not found' });
      return res.status(400).json({ error: `${existing.name} already has "${name}"` });
    }
    res.status(201).json(type);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Deleting a subcategory keeps its entries: they stay under the type with no subcategory
router.delete('/types/:id/subcategories/:subId', async (req, res) => {
  try {
    const { id, subId } = req.params;
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(subId)) {
      return res.status(404).json({ error: 'Subcategory not found' });
    }
    const type = await ExpenditureType.findOneAndUpdate(
      { _id: id, owner: req.userId, 'subcategories._id': subId },
      { $pull: { subcategories: { _id: subId } } },
      { new: true }
    );
    if (!type) return res.status(404).json({ error: 'Subcategory not found' });
    await Expenditure.updateMany(
      { owner: req.userId, type: id, subcategory: subId },
      { $set: { subcategory: null } }
    );
    res.json(type);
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
    const { date, type, subcategory, amount, notes } = req.body;
    if (!type || amount == null) {
      return res.status(400).json({ error: 'type and amount are required' });
    }
    const expenditureType = await ExpenditureType.findOne({ _id: type, owner: req.userId });
    if (!expenditureType) return res.status(400).json({ error: 'Expenditure type not found' });
    if (subcategory && !expenditureType.subcategories.some((s) => String(s._id) === String(subcategory))) {
      return res.status(400).json({ error: `Subcategory not found under ${expenditureType.name}` });
    }

    const expenditure = await Expenditure.create({
      owner: req.userId,
      date: date ? new Date(date) : new Date(),
      type,
      subcategory: subcategory || null,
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
