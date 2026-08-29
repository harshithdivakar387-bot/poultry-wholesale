const mongoose = require('mongoose');

const retailProductSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true },
  unit: { type: String, required: true, trim: true }, // e.g. 'kg', 'tray (30 pcs)', 'packet'
  rate: { type: Number, required: true, min: 0 } // default rate, editable per bill line
}, { timestamps: true });

module.exports = mongoose.model('RetailProduct', retailProductSchema);
