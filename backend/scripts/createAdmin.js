// Seeds (or updates the password of) the main user's login. This account
// automatically becomes the main user (isAdmin) and can then add other,
// separate logins from the "Users" page in the app — each with its own
// private, empty workspace.
// Run with: npm run seed:admin
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

async function run() {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;

  if (!username || !password) {
    console.error('Set ADMIN_USERNAME and ADMIN_PASSWORD in .env first');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.findOneAndUpdate(
    { username },
    { username, passwordHash, isAdmin: true },
    { upsert: true, new: true }
  );

  console.log(`Admin user ready: ${user.username}`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
