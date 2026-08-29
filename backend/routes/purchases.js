const express = require('express');
const Purchase = require('../models/Purchase');
const requireAuth = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

// List purchases, optionally filtered by ?farmer=&chickenType=&from=&to=
router.get('/', async (req, res) => {
  try {
    const filter = { owner: req.userId };
    if (req.query.farmer) filter.farmer = req.query.farmer;
    if (req.query.chickenType) filter.chickenType = req.query.chickenType;
    if (req.query.from || req.query.to) {
      filter.date = {};
      if (req.query.from) filter.date.$gte = new Date(req.query.from);
      if (req.query.to) filter.date.$lte = new Date(req.query.to);
    }
    const purchases = await Purchase.find(filter)
      .populate('farmer', 'name phone')
      .sort({ date: -1, createdAt: -1 })
      .lean();
    res.json(purchases);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { date, farmer, chickenType, quantityKg, ratePerKg } = req.body;
    if (!farmer || !chickenType || quantityKg == null || ratePerKg == null) {
      return res.status(400).json({ error: 'farmer, chickenType, quantityKg and ratePerKg are required' });
    }
    if (!Purchase.CHICKEN_TYPES.includes(chickenType)) {
      return res.status(400).json({ error: `chickenType must be one of: ${Purchase.CHICKEN_TYPES.join(', ')}` });
    }
    const purchase = await Purchase.create({
      owner: req.userId,
      date: date ? new Date(date) : new Date(),
      farmer,
      chickenType,
      quantityKg,
      ratePerKg
    });
    res.status(201).json(purchase);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const purchase = await Purchase.findOneAndDelete({ _id: req.params.id, owner: req.userId });
    if (!purchase) return res.status(404).json({ error: 'Purchase not found' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
