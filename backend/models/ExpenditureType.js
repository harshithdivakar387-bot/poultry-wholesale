const mongoose = require('mongoose');

const CATEGORIES = ['profitable', 'non-profitable'];

const expenditureTypeSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true },
  category: { type: String, enum: CATEGORIES, required: true, default: 'profitable' }
}, { timestamps: true });

expenditureTypeSchema.statics.CATEGORIES = CATEGORIES;

module.exports = mongoose.model('ExpenditureType', expenditureTypeSchema);
