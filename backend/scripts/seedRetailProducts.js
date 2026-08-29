// Seeds the default retail product list if none exist yet.
// Run with: npm run seed:retail-products
require('dotenv').config();
const mongoose = require('mongoose');
const RetailProduct = require('../models/RetailProduct');

const DEFAULTS = [
  { name: 'Broiler Chicken', unit: 'kg', rate: 210 },
  { name: 'Farm Chicken', unit: 'kg', rate: 340 },
  { name: 'Eggs', unit: 'tray (30 pcs)', rate: 190 },
  { name: 'Masala Packet', unit: 'packet', rate: 45 },
  { name: 'Ready Chicken (cut & cleaned)', unit: 'kg', rate: 230 }
];

async function run() {
  await mongoose.connect(process.env.MONGO_URI);

  const existingCount = await RetailProduct.countDocuments();
  if (existingCount > 0) {
    console.log(`RetailProduct collection already has ${existingCount} product(s) — skipping seed.`);
    await mongoose.disconnect();
    return;
  }

  await RetailProduct.insertMany(DEFAULTS);
  console.log(`Seeded ${DEFAULTS.length} default retail products.`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
