const express = require('express');
const mongoose = require('mongoose');
const Customer = require('../models/Customer');
const Transaction = require('../models/Transaction');
const Purchase = require('../models/Purchase');
const Expenditure = require('../models/Expenditure');
const requireAuth = require('../middleware/auth');
const { resolveRange } = require('../utils/dateRange');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  try {
    const { range, from, to } = req.query;
    const { start, end, label } = resolveRange(range, from, to);
    const ownerId = new mongoose.Types.ObjectId(req.userId);

    const [totalCustomers, openingBalanceAgg, rangeAgg, overallAgg, rangePurchases, rangeExpenditures] = await Promise.all([
      Customer.countDocuments({ owner: ownerId }),
      Customer.aggregate([
        { $match: { owner: ownerId } },
        { $group: { _id: null, totalOpeningBalance: { $sum: '$openingBalance' } } }
      ]),
      Transaction.aggregate([
        { $match: { owner: ownerId, date: { $gte: start, $lte: end } } },
        {
          $group: {
            _id: null,
            rangeSales: { $sum: { $cond: [{ $eq: ['$type', 'sale'] }, '$billAmount', 0] } },
            rangeWeightKg: { $sum: { $cond: [{ $eq: ['$type', 'sale'] }, '$weightKg', 0] } },
            rangePayments: { $sum: { $cond: [{ $eq: ['$type', 'payment'] }, '$amountPaid', 0] } }
          }
        }
      ]),
      Transaction.aggregate([
        { $match: { owner: ownerId } },
        {
          $group: {
            _id: null,
            totalBilled: { $sum: { $cond: [{ $eq: ['$type', 'sale'] }, '$billAmount', 0] } },
            totalPaid: { $sum: { $cond: [{ $eq: ['$type', 'payment'] }, '$amountPaid', 0] } }
          }
        }
      ]),
      Purchase.find({ owner: ownerId, date: { $gte: start, $lte: end } }).lean(),
      Expenditure.find({ owner: ownerId, date: { $gte: start, $lte: end } }).populate('type').lean()
    ]);

    // Purchases within range (chicken bought in from farmers)
    const rangePurchaseQty = rangePurchases.reduce((s, p) => s + Number(p.quantityKg || 0), 0);
    const rangePurchaseAmount = rangePurchases.reduce((s, p) => s + Number(p.quantityKg || 0) * Number(p.ratePerKg || 0), 0);

    const rangeStats = rangeAgg[0] || { rangeSales: 0, rangeWeightKg: 0, rangePayments: 0 };
    const overall = overallAgg[0] || { totalBilled: 0, totalPaid: 0 };
    const totalOpeningBalance = openingBalanceAgg[0]?.totalOpeningBalance || 0;

    const rangeProfitableExp = rangeExpenditures
      .filter((e) => e.type?.category === 'profitable')
      .reduce((s, e) => s + (e.amount || 0), 0);
    const rangeNonProfitableExp = rangeExpenditures
      .filter((e) => e.type?.category === 'non-profitable')
      .reduce((s, e) => s + (e.amount || 0), 0);

    res.json({
      totalCustomers,
      range: label,
      rangeStart: start,
      rangeEnd: end,
      rangeSales: rangeStats.rangeSales || 0,
      rangeWeightKg: rangeStats.rangeWeightKg || 0,
      rangePayments: rangeStats.rangePayments || 0,
      totalOutstanding: totalOpeningBalance + (overall.totalBilled || 0) - (overall.totalPaid || 0),
      rangePurchaseQty,
      rangePurchaseAmount,
      rangePurchaseCount: rangePurchases.length,
      rangeProfitableExpenditure: rangeProfitableExp,
      rangeNonProfitableExpenditure: rangeNonProfitableExp,
      rangeTotalExpenditure: rangeProfitableExp + rangeNonProfitableExp
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
