// One-time fix for data created before multi-user support existed.
//
// Every record (farmers, customers, purchases, sales, closing entries,
// expenditures, retail bills, etc.) now requires an `owner` field, so the
// app can keep each user's data private. Records created before that
// change don't have an owner yet, so they no longer show up for anyone —
// they were never deleted, just orphaned.
//
// This script assigns every such ownerless record to the main user
// (isAdmin: true), which restores exactly what that account could see
// before. Safe to run more than once — it only touches records that are
// still missing an owner.
//
// Run with: npm run migrate:ownership
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Farmer = require('../models/Farmer');
const Customer = require('../models/Customer');
const Purchase = require('../models/Purchase');
const Transaction = require('../models/Transaction');
const FarmerPayment = require('../models/FarmerPayment');
const ClosingEntry = require('../models/ClosingEntry');
const Expenditure = require('../models/Expenditure');
const ExpenditureType = require('../models/ExpenditureType');
const RetailBill = require('../models/RetailBill');
const RetailProduct = require('../models/RetailProduct');

const MODELS = [
  Farmer, Customer, Purchase, Transaction, FarmerPayment,
  ClosingEntry, Expenditure, ExpenditureType, RetailBill, RetailProduct
];

async function run() {
  await mongoose.connect(process.env.MONGO_URI);

  const admin = await User.findOne({ isAdmin: true }).sort({ createdAt: 1 });
  if (!admin) {
    console.error('No main user (isAdmin) found yet. Log in once (or run npm run seed:admin) first, then re-run this.');
    process.exit(1);
  }

  console.log(`Assigning ownerless records to "${admin.username}" (${admin._id})...`);

  for (const Model of MODELS) {
    const result = await Model.updateMany(
      { owner: { $exists: false } },
      { $set: { owner: admin._id } }
    );
    console.log(`  ${Model.modelName}: ${result.modifiedCount} record(s) updated`);
  }

  console.log('Done. Log in as the main user and your data should be back.');
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
