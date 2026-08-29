const mongoose = require('mongoose');

const CHICKEN_TYPES = ['Broiler', 'Farm', 'Nati', 'Feed'];

const purchaseSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  date: { type: Date, required: true, default: Date.now },
  farmer: { type: mongoose.Schema.Types.ObjectId, ref: 'Farmer', required: true, index: true },
  chickenType: { type: String, enum: CHICKEN_TYPES, required: true },
  quantityKg: { type: Number, required: true, min: 0 },
  ratePerKg: { type: Number, required: true, min: 0 }
}, { timestamps: true });

purchaseSchema.index({ date: -1 });
purchaseSchema.index({ farmer: 1, date: -1 });
purchaseSchema.statics.CHICKEN_TYPES = CHICKEN_TYPES;

module.exports = mongoose.model('Purchase', purchaseSchema);
