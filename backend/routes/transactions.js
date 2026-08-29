const express = require('express');
const Transaction = require('../models/Transaction');
const requireAuth = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

function computeSaleAmounts({ weightKg, ratePerKg, discountValue, discountType }) {
  const subtotal = weightKg * ratePerKg;
  const dValue = discountValue != null ? Number(discountValue) : 0;
  const dType = discountType === 'percent' ? 'percent' : 'amount';
  const discountAmount = dType === 'percent' ? subtotal * (dValue / 100) : dValue;
  const billAmount = Math.max(0, subtotal - discountAmount);
  return { subtotal, discountValue: dValue, discountType: dType, discountAmount, billAmount };
}

// List transactions, optionally filtered by ?customer=<id> and/or ?from=&to= dates
router.get('/', async (req, res) => {
  try {
    const filter = { owner: req.userId };
    if (req.query.customer) filter.customer = req.query.customer;
    if (req.query.from || req.query.to) {
      filter.date = {};
      if (req.query.from) filter.date.$gte = new Date(req.query.from);
      if (req.query.to) filter.date.$lte = new Date(req.query.to);
    }

    const transactions = await Transaction.find(filter)
      .populate('customer', 'name phone')
      .sort({ date: -1, createdAt: -1 })
      .lean();
    res.json(transactions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create a transaction: a sale (chicken given) or a payment (money received)
router.post('/', async (req, res) => {
  try {
    const {
      customer, date, type, chickenType, weightKg, ratePerKg,
      discountValue, discountType, amountPaid, notes
    } = req.body;

    if (!customer || !type) {
      return res.status(400).json({ error: 'customer and type are required' });
    }
    if (!['sale', 'payment'].includes(type)) {
      return res.status(400).json({ error: 'type must be sale or payment' });
    }

    const doc = {
      owner: req.userId,
      customer,
      date: date ? new Date(date) : new Date(),
      type,
      notes
    };

    if (type === 'sale') {
      if (weightKg == null || ratePerKg == null) {
        return res.status(400).json({ error: 'weightKg and ratePerKg are required for a sale' });
      }
      if (!chickenType) {
        return res.status(400).json({ error: 'chickenType is required for a sale' });
      }
      Object.assign(doc, computeSaleAmounts({ weightKg, ratePerKg, discountValue, discountType }));
      doc.chickenType = chickenType;
      doc.weightKg = weightKg;
      doc.ratePerKg = ratePerKg;
    } else {
      if (amountPaid == null) {
        return res.status(400).json({ error: 'amountPaid is required for a payment' });
      }
      doc.amountPaid = amountPaid;
    }

    const transaction = await Transaction.create(doc);
    res.status(201).json(transaction);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update a transaction
router.put('/:id', async (req, res) => {
  try {
    const { date, chickenType, weightKg, ratePerKg, discountValue, discountType, amountPaid, notes } = req.body;
    const existing = await Transaction.findOne({ _id: req.params.id, owner: req.userId });
    if (!existing) return res.status(404).json({ error: 'Transaction not found' });

    const update = { notes };
    if (date) update.date = new Date(date);

    if (existing.type === 'sale') {
      const nextWeight = weightKg != null ? weightKg : existing.weightKg;
      const nextRate = ratePerKg != null ? ratePerKg : existing.ratePerKg;
      const nextDiscountValue = discountValue != null ? discountValue : existing.discountValue;
      const nextDiscountType = discountType != null ? discountType : existing.discountType;
      Object.assign(
        update,
        computeSaleAmounts({
          weightKg: nextWeight,
          ratePerKg: nextRate,
          discountValue: nextDiscountValue,
          discountType: nextDiscountType
        })
      );
      update.weightKg = nextWeight;
      update.ratePerKg = nextRate;
      update.chickenType = chickenType != null ? chickenType : existing.chickenType;
    } else if (amountPaid != null) {
      update.amountPaid = amountPaid;
    }

    const transaction = await Transaction.findOneAndUpdate(
      { _id: req.params.id, owner: req.userId },
      update,
      { new: true, runValidators: true }
    );
    res.json(transaction);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete a transaction
router.delete('/:id', async (req, res) => {
  try {
    const transaction = await Transaction.findOneAndDelete({ _id: req.params.id, owner: req.userId });
    if (!transaction) return res.status(404).json({ error: 'Transaction not found' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
