const mongoose = require('mongoose');

const CHICKEN_TYPES = ['Broiler', 'Farm', 'Nati', 'Feed'];

// One row per (owner, date, chickenType) — the manually measured actual
// closing stock and the rate used to value it. Book/computed figures
// (purchased, sold, book closing qty, weight loss) are derived live, not
// stored here.
const closingEntrySchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  date: { type: Date, required: true },
  chickenType: { type: String, enum: CHICKEN_TYPES, required: true },
  actualClosingKg: { type: Number, required: true, min: 0 },
  rate: { type: Number, min: 0 }
}, { timestamps: true });

closingEntrySchema.index({ owner: 1, date: 1, chickenType: 1 }, { unique: true });
closingEntrySchema.statics.CHICKEN_TYPES = CHICKEN_TYPES;

module.exports = mongoose.model('ClosingEntry', closingEntrySchema);
