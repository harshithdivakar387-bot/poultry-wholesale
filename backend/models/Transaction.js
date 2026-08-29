const mongoose = require('mongoose');

const CHICKEN_TYPES = ['Broiler', 'Farm', 'Nati', 'Feed'];

// Two kinds of entries on a customer's ledger:
//  - 'sale'    : chicken given to the customer (increases balance owed)
//  - 'payment' : money received from the customer (decreases balance owed)
const transactionSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
  date: { type: Date, required: true, default: Date.now },
  type: { type: String, enum: ['sale', 'payment'], required: true },

  // sale fields
  chickenType: { type: String, enum: CHICKEN_TYPES },
  weightKg: { type: Number, min: 0 },
  ratePerKg: { type: Number, min: 0 },
  subtotal: { type: Number, min: 0 }, // weightKg * ratePerKg, before discount
  discountValue: { type: Number, min: 0, default: 0 }, // raw number entered (₹ or %)
  discountType: { type: String, enum: ['amount', 'percent'], default: 'amount' },
  discountAmount: { type: Number, min: 0, default: 0 }, // resolved ₹ amount deducted
  billAmount: { type: Number, min: 0 }, // subtotal - discountAmount, floored at 0

  // payment fields
  amountPaid: { type: Number, min: 0 },

  notes: { type: String, trim: true }
}, { timestamps: true });

transactionSchema.index({ customer: 1, date: -1 });
transactionSchema.statics.CHICKEN_TYPES = CHICKEN_TYPES;

module.exports = mongoose.model('Transaction', transactionSchema);
