const mongoose = require('mongoose');

const expenditureSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  date: { type: Date, required: true, default: Date.now },
  type: { type: mongoose.Schema.Types.ObjectId, ref: 'ExpenditureType', required: true, index: true },
  amount: { type: Number, required: true, min: 0 },
  notes: { type: String, trim: true }
}, { timestamps: true });

expenditureSchema.index({ date: -1 });

module.exports = mongoose.model('Expenditure', expenditureSchema);
