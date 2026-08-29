const express = require('express');
const FarmerPayment = require('../models/FarmerPayment');
const requireAuth = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

// List farmer payments, optionally filtered by ?farmer=&from=&to=
router.get('/', async (req, res) => {
  try {
    const filter = { owner: req.userId };
    if (req.query.farmer) filter.farmer = req.query.farmer;
    if (req.query.from || req.query.to) {
      filter.date = {};
      if (req.query.from) filter.date.$gte = new Date(req.query.from);
      if (req.query.to) filter.date.$lte = new Date(req.query.to);
    }
    const payments = await FarmerPayment.find(filter)
      .populate('farmer', 'name phone')
      .sort({ date: -1, createdAt: -1 })
      .lean();
    res.json(payments);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create a farmer payment: money paid to a farmer (decreases what we owe them)
router.post('/', async (req, res) => {
  try {
    const { farmer, date, amount, notes } = req.body;
    if (!farmer || amount == null) {
      return res.status(400).json({ error: 'farmer and amount are required' });
    }
    const payment = await FarmerPayment.create({
      owner: req.userId,
      farmer,
      date: date ? new Date(date) : new Date(),
      amount,
      notes
    });
    res.status(201).json(payment);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update a farmer payment
router.put('/:id', async (req, res) => {
  try {
    const { date, amount, notes } = req.body;
    const update = { notes };
    if (date) update.date = new Date(date);
    if (amount != null) update.amount = amount;
    const payment = await FarmerPayment.findOneAndUpdate(
      { _id: req.params.id, owner: req.userId },
      update,
      { new: true, runValidators: true }
    );
    if (!payment) return res.status(404).json({ error: 'Payment not found' });
    res.json(payment);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const payment = await FarmerPayment.findOneAndDelete({ _id: req.params.id, owner: req.userId });
    if (!payment) return res.status(404).json({ error: 'Payment not found' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
