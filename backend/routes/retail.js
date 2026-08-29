const express = require('express');
const RetailProduct = require('../models/RetailProduct');
const RetailBill = require('../models/RetailBill');
const requireAuth = require('../middleware/auth');
const { resolveRange } = require('../utils/dateRange');

const router = express.Router();
router.use(requireAuth);

// ---- Products ----

router.get('/products', async (req, res) => {
  try {
    const products = await RetailProduct.find({ owner: req.userId }).sort({ name: 1 });
    res.json(products);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/products', async (req, res) => {
  try {
    const { name, unit, rate } = req.body;
    if (!name || !unit || rate == null) {
      return res.status(400).json({ error: 'name, unit and rate are required' });
    }
    const product = await RetailProduct.create({ owner: req.userId, name: name.trim(), unit: unit.trim(), rate });
    res.status(201).json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.put('/products/:id', async (req, res) => {
  try {
    const { name, unit, rate } = req.body;
    const product = await RetailProduct.findOneAndUpdate(
      { _id: req.params.id, owner: req.userId },
      { name, unit, rate },
      { new: true, runValidators: true }
    );
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.delete('/products/:id', async (req, res) => {
  try {
    const product = await RetailProduct.findOneAndDelete({ _id: req.params.id, owner: req.userId });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---- Bills ----

// List bills, optionally filtered by ?range=&from=&to=
router.get('/bills', async (req, res) => {
  try {
    const { range, from, to } = req.query;
    const filter = { owner: req.userId };
    if (range) {
      const { start, end } = resolveRange(range, from, to);
      filter.date = { $gte: start, $lte: end };
    }
    const bills = await RetailBill.find(filter).sort({ date: -1, createdAt: -1 });
    res.json(bills);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/bills', async (req, res) => {
  try {
    const { date, customerName, customerPhone, items, discountValue, discountType } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'At least one item is required' });
    }

    const cleanItems = items
      .filter((it) => it && Number(it.qty) > 0)
      .map((it) => {
        const qty = Number(it.qty);
        const rate = Number(it.rate) || 0;
        return {
          productName: it.productName,
          unit: it.unit,
          qty,
          rate,
          lineTotal: qty * rate
        };
      });

    if (cleanItems.length === 0) {
      return res.status(400).json({ error: 'At least one item with a quantity is required' });
    }

    const subtotal = cleanItems.reduce((sum, it) => sum + it.lineTotal, 0);
    const dValue = discountValue != null ? Number(discountValue) : 0;
    const dType = discountType === 'percent' ? 'percent' : 'amount';
    const discountAmount = dType === 'percent' ? subtotal * (dValue / 100) : dValue;
    const total = Math.max(0, subtotal - discountAmount);

    const bill = await RetailBill.create({
      owner: req.userId,
      date: date ? new Date(date) : new Date(),
      customerName,
      customerPhone,
      items: cleanItems,
      subtotal,
      discountValue: dValue,
      discountType: dType,
      discountAmount,
      total
    });

    res.status(201).json(bill);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.delete('/bills/:id', async (req, res) => {
  try {
    const bill = await RetailBill.findOneAndDelete({ _id: req.params.id, owner: req.userId });
    if (!bill) return res.status(404).json({ error: 'Bill not found' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---- Overview ----

router.get('/overview', async (req, res) => {
  try {
    const { range, from, to } = req.query;
    const { start, end, label } = resolveRange(range, from, to);

    const bills = await RetailBill.find({ owner: req.userId, date: { $gte: start, $lte: end } }).lean();

    const revenue = bills.reduce((sum, b) => sum + b.total, 0);
    const billCount = bills.length;

    const byProduct = {};
    bills.forEach((b) => {
      b.items.forEach((it) => {
        if (!byProduct[it.productName]) {
          byProduct[it.productName] = { unit: it.unit, qty: 0, revenue: 0 };
        }
        byProduct[it.productName].qty += it.qty;
        byProduct[it.productName].revenue += it.lineTotal;
      });
    });
    const productBreakdown = Object.entries(byProduct)
      .map(([productName, stats]) => ({ productName, ...stats }))
      .sort((a, b) => b.revenue - a.revenue);

    res.json({
      range: label,
      rangeStart: start,
      rangeEnd: end,
      revenue,
      billCount,
      avgBillValue: billCount ? revenue / billCount : 0,
      productBreakdown
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
