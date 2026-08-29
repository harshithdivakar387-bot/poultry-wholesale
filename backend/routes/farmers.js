const express = require('express');
const mongoose = require('mongoose');
const Farmer = require('../models/Farmer');
const Purchase = require('../models/Purchase');
const FarmerPayment = require('../models/FarmerPayment');
const requireAuth = require('../middleware/auth');
const { resolveRange } = require('../utils/dateRange');

const router = express.Router();
router.use(requireAuth);
router.use((req, res, next) => {
  req.ownerObjectId = new mongoose.Types.ObjectId(req.userId);
  next();
});

// Purchase totals for one farmer: how much chicken we've bought from them, and for how much.
async function getPurchaseStats(ownerId, farmerId) {
  const result = await Purchase.aggregate([
    { $match: { owner: ownerId, farmer: farmerId } },
    {
      $group: {
        _id: null,
        totalQty: { $sum: '$quantityKg' },
        totalAmount: { $sum: { $multiply: ['$quantityKg', '$ratePerKg'] } },
        purchaseCount: { $sum: 1 }
      }
    }
  ]);
  const totals = result[0] || { totalQty: 0, totalAmount: 0, purchaseCount: 0 };
  return {
    totalQty: totals.totalQty || 0,
    totalAmount: totals.totalAmount || 0,
    purchaseCount: totals.purchaseCount || 0
  };
}

// What we owe the farmer: opening balance + purchases made, minus what we've paid them.
async function getBalance(ownerId, farmerId, openingBalance = 0) {
  const { totalAmount: totalPurchaseAmount } = await getPurchaseStats(ownerId, farmerId);
  const paidResult = await FarmerPayment.aggregate([
    { $match: { owner: ownerId, farmer: farmerId } },
    { $group: { _id: null, totalPaid: { $sum: '$amount' } } }
  ]);
  const totalPaid = paidResult[0]?.totalPaid || 0;
  const opening = Number(openingBalance || 0);
  return {
    openingBalance: opening,
    totalPurchaseAmount,
    totalPaid,
    balance: opening + totalPurchaseAmount - totalPaid
  };
}

// List all farmers with purchase stats + balance — scoped to the signed-in user
router.get('/', async (req, res) => {
  try {
    const farmers = await Farmer.find({ owner: req.userId }).sort({ name: 1 }).lean();
    const withStats = await Promise.all(
      farmers.map(async (f) => ({
        ...f,
        ...(await getPurchaseStats(req.ownerObjectId, f._id)),
        ...(await getBalance(req.ownerObjectId, f._id, f.openingBalance))
      }))
    );
    res.json(withStats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create a farmer
router.post('/', async (req, res) => {
  try {
    const { name, phone, address, notes, openingBalance } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Farmer name is required' });
    }
    const farmer = await Farmer.create({
      owner: req.userId,
      name: name.trim(),
      phone,
      address,
      notes,
      openingBalance: Number(openingBalance) || 0
    });
    res.status(201).json(farmer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get one farmer with balance + full purchase/payment ledger
router.get('/:id', async (req, res) => {
  try {
    const farmer = await Farmer.findOne({ _id: req.params.id, owner: req.userId }).lean();
    if (!farmer) return res.status(404).json({ error: 'Farmer not found' });

    const [purchases, farmerPayments, stats, balance] = await Promise.all([
      Purchase.find({ farmer: farmer._id, owner: req.userId }).sort({ date: -1, createdAt: -1 }).lean(),
      FarmerPayment.find({ farmer: farmer._id, owner: req.userId }).sort({ date: -1, createdAt: -1 }).lean(),
      getPurchaseStats(req.ownerObjectId, farmer._id),
      getBalance(req.ownerObjectId, farmer._id, farmer.openingBalance)
    ]);

    const { range, from, to } = req.query;
    const { start, end, label } = resolveRange(range, from, to);
    const inRangePurchases = purchases.filter((p) => p.date >= start && p.date <= end);
    const inRangeFarmerPayments = farmerPayments.filter((p) => p.date >= start && p.date <= end);
    const rangeQuantityKg = inRangePurchases.reduce((sum, p) => sum + (p.quantityKg || 0), 0);
    const rangeAmount = inRangePurchases.reduce((sum, p) => sum + (p.quantityKg || 0) * (p.ratePerKg || 0), 0);

    res.json({
      ...farmer,
      ...stats,
      ...balance,
      purchases,
      farmerPayments,
      range: label,
      rangeStart: start,
      rangeEnd: end,
      rangeQuantityKg,
      rangeAmount,
      rangePurchaseCount: inRangePurchases.length,
      rangePurchases: inRangePurchases,
      rangeFarmerPayments: inRangeFarmerPayments
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update a farmer
router.put('/:id', async (req, res) => {
  try {
    const { name, phone, address, notes, openingBalance } = req.body;
    const update = { name, phone, address, notes };
    if (openingBalance !== undefined) update.openingBalance = Number(openingBalance) || 0;
    const farmer = await Farmer.findOneAndUpdate(
      { _id: req.params.id, owner: req.userId },
      update,
      { new: true, runValidators: true }
    );
    if (!farmer) return res.status(404).json({ error: 'Farmer not found' });
    res.json(farmer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete a farmer (and their purchases + payments)
router.delete('/:id', async (req, res) => {
  try {
    const farmer = await Farmer.findOneAndDelete({ _id: req.params.id, owner: req.userId });
    if (!farmer) return res.status(404).json({ error: 'Farmer not found' });
    await Promise.all([
      Purchase.deleteMany({ farmer: farmer._id, owner: req.userId }),
      FarmerPayment.deleteMany({ farmer: farmer._id, owner: req.userId })
    ]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
