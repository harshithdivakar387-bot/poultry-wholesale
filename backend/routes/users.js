const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const requireAuth = require('../middleware/auth');
const requireAdmin = require('../middleware/requireAdmin');

const router = express.Router();
router.use(requireAuth);
router.use(requireAdmin);

// List all users who can sign in (no password hashes returned).
// Admin-only, like everything else on this router.
router.get('/', async (req, res) => {
  try {
    const users = await User.find().select('username isAdmin createdAt').sort({ createdAt: 1 }).lean();
    res.json(users);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Add another person who can log in. Only the main user can do this.
// New users always start as regular (non-admin) accounts with a brand new,
// empty workspace — they don't see the main user's farmers, customers, etc.
router.post('/', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !username.trim() || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }
    if (password.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters' });
    }

    const existing = await User.findOne({ username: username.trim() });
    if (existing) {
      return res.status(409).json({ error: 'That username is already taken' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ username: username.trim(), passwordHash, isAdmin: false });
    res.status(201).json({ _id: user._id, username: user.username, isAdmin: user.isAdmin, createdAt: user.createdAt });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Remove a login (and, since each user's data is private to them, nothing
// else needs to be touched — their farmers/customers/etc. simply become
// unreachable). You can't delete your own account, and the main user can't
// be deleted this way.
router.delete('/:id', async (req, res) => {
  try {
    if (req.params.id === req.userId) {
      return res.status(400).json({ error: "You can't delete the account you're logged in as" });
    }
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found' });
    if (target.isAdmin) {
      return res.status(400).json({ error: 'The main user cannot be removed' });
    }
    await target.deleteOne();
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
