const mongoose = require('mongoose');

// Money paid out to a farmer (decreases what we owe them).
const farmerPaymentSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  farmer: { type: mongoose.Schema.Types.ObjectId, ref: 'Farmer', required: true, index: true },
  date: { type: Date, required: true, default: Date.now },
  amount: { type: Number, required: true, min: 0 },
  notes: { type: String, trim: true }
}, { timestamps: true });

farmerPaymentSchema.index({ farmer: 1, date: -1 });

module.exports = mongoose.model('FarmerPayment', farmerPaymentSchema);
