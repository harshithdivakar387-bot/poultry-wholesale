const express = require('express');
const mongoose = require('mongoose');
const Customer = require('../models/Customer');
const Transaction = require('../models/Transaction');
const requireAuth = require('../middleware/auth');
const { resolveRange } = require('../utils/dateRange');

const router = express.Router();
router.use(requireAuth);
router.use((req, res, next) => {
  req.ownerObjectId = new mongoose.Types.ObjectId(req.userId);
  next();
});

// Compute a customer's balance: opening balance + total billed on sales minus total paid.
// Positive balance = customer owes money.
async function getBalance(ownerId, customerId, openingBalance = 0) {
  const result = await Transaction.aggregate([
    { $match: { owner: ownerId, customer: customerId } },
    {
      $group: {
        _id: null,
        totalBilled: { $sum: { $cond: [{ $eq: ['$type', 'sale'] }, '$billAmount', 0] } },
        totalPaid: { $sum: { $cond: [{ $eq: ['$type', 'payment'] }, '$amountPaid', 0] } }
      }
    }
  ]);
  const totals = result[0] || { totalBilled: 0, totalPaid: 0 };
  const opening = Number(openingBalance || 0);
  return {
    openingBalance: opening,
    totalBilled: totals.totalBilled || 0,
    totalPaid: totals.totalPaid || 0,
    balance: opening + (totals.totalBilled || 0) - (totals.totalPaid || 0)
  };
}

// List all customers with their current balance — scoped to the signed-in user
router.get('/', async (req, res) => {
  try {
    const customers = await Customer.find({ owner: req.userId }).sort({ name: 1 }).lean();
    const withBalances = await Promise.all(
      customers.map(async (c) => ({ ...c, ...(await getBalance(req.ownerObjectId, c._id, c.openingBalance)) }))
    );
    res.json(withBalances);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create a customer
router.post('/', async (req, res) => {
  try {
    const { name, phone, address, notes, openingBalance } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Customer name is required' });
    }
    const customer = await Customer.create({
      owner: req.userId,
      name: name.trim(),
      phone,
      address,
      notes,
      openingBalance: Number(openingBalance) || 0
    });
    res.status(201).json(customer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get one customer with balance + full transaction history
router.get('/:id', async (req, res) => {
  try {
    const customer = await Customer.findOne({ _id: req.params.id, owner: req.userId }).lean();
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const transactions = await Transaction.find({ customer: customer._id, owner: req.userId })
      .sort({ date: -1, createdAt: -1 })
      .lean();
    const balance = await getBalance(req.ownerObjectId, customer._id, customer.openingBalance);

    const { range, from, to } = req.query;
    const { start, end, label } = resolveRange(range, from, to);
    const inRange = transactions.filter((t) => t.date >= start && t.date <= end);
    const rangeWeightKg = inRange
      .filter((t) => t.type === 'sale')
      .reduce((sum, t) => sum + (t.weightKg || 0), 0);
    const rangeSales = inRange
      .filter((t) => t.type === 'sale')
      .reduce((sum, t) => sum + (t.billAmount || 0), 0);
    const rangePayments = inRange
      .filter((t) => t.type === 'payment')
      .reduce((sum, t) => sum + (t.amountPaid || 0), 0);

    res.json({
      ...customer,
      ...balance,
      transactions,
      range: label,
      rangeStart: start,
      rangeEnd: end,
      rangeWeightKg,
      rangeSales,
      rangePayments,
      rangeTransactions: inRange
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update a customer
router.put('/:id', async (req, res) => {
  try {
    const { name, phone, address, notes, openingBalance } = req.body;
    const update = { name, phone, address, notes };
    if (openingBalance !== undefined) update.openingBalance = Number(openingBalance) || 0;
    const customer = await Customer.findOneAndUpdate(
      { _id: req.params.id, owner: req.userId },
      update,
      { new: true, runValidators: true }
    );
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    res.json(customer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete a customer (and their transactions)
router.delete('/:id', async (req, res) => {
  try {
    const customer = await Customer.findOneAndDelete({ _id: req.params.id, owner: req.userId });
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    await Transaction.deleteMany({ customer: customer._id, owner: req.userId });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
