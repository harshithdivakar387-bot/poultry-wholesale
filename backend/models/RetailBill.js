const mongoose = require('mongoose');

const retailBillItemSchema = new mongoose.Schema({
  productName: { type: String, required: true },
  unit: { type: String, required: true },
  qty: { type: Number, required: true, min: 0 },
  rate: { type: Number, required: true, min: 0 },
  lineTotal: { type: Number, required: true, min: 0 }
}, { _id: false });

const retailBillSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  date: { type: Date, required: true, default: Date.now },
  customerName: { type: String, trim: true },
  customerPhone: { type: String, trim: true },
  items: { type: [retailBillItemSchema], required: true, validate: (v) => v.length > 0 },
  subtotal: { type: Number, required: true, min: 0 },
  discountValue: { type: Number, min: 0, default: 0 },
  discountType: { type: String, enum: ['amount', 'percent'], default: 'amount' },
  discountAmount: { type: Number, min: 0, default: 0 },
  total: { type: Number, required: true, min: 0 }
}, { timestamps: true });

retailBillSchema.index({ date: -1 });

module.exports = mongoose.model('RetailBill', retailBillSchema);
