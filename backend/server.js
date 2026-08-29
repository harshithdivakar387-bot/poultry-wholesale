require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const authRoutes = require('./routes/auth');
const customerRoutes = require('./routes/customers');
const transactionRoutes = require('./routes/transactions');
const dashboardRoutes = require('./routes/dashboard');
const retailRoutes = require('./routes/retail');
const purchaseRoutes = require('./routes/purchases');
const farmerRoutes = require('./routes/farmers');
const farmerPaymentRoutes = require('./routes/farmerPayments');
const closingRoutes = require('./routes/closing');
const expenditureRoutes = require('./routes/expenditure');
const userRoutes = require('./routes/users');
const User = require('./models/User');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/retail', retailRoutes);
app.use('/api/purchases', purchaseRoutes);
app.use('/api/farmers', farmerRoutes);
app.use('/api/farmer-payments', farmerPaymentRoutes);
app.use('/api/closing', closingRoutes);
app.use('/api/expenditure', expenditureRoutes);
app.use('/api/users', userRoutes);

app.get('/api/health', (req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 5000;

// Ensures there's always exactly one main user. If nobody is flagged as
// admin yet (e.g. the existing single login from before multi-user support
// existed), the earliest-created account is promoted automatically so it
// keeps working exactly as before, now as the main user.
async function ensureAdminExists() {
  const adminCount = await User.countDocuments({ isAdmin: true });
  if (adminCount > 0) return;
  const oldest = await User.findOne().sort({ createdAt: 1 });
  if (oldest) {
    oldest.isAdmin = true;
    await oldest.save();
    console.log(`Promoted "${oldest.username}" to main user (isAdmin).`);
  }
}

mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    console.log('MongoDB connected');
    await ensureAdminExists();
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err);
    process.exit(1);
  });
