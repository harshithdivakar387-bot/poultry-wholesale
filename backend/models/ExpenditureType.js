const mongoose = require('mongoose');

const CATEGORIES = ['profitable', 'non-profitable'];

// Optional second level under a type, e.g. Labour -> Labour 1, Labour 2.
// A subcategory has no category of its own: it always follows its type.
const subcategorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true }
});

const expenditureTypeSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true },
  category: { type: String, enum: CATEGORIES, required: true, default: 'profitable' },
  subcategories: { type: [subcategorySchema], default: [] }
}, { timestamps: true });

expenditureTypeSchema.statics.CATEGORIES = CATEGORIES;

module.exports = mongoose.model('ExpenditureType', expenditureTypeSchema);
