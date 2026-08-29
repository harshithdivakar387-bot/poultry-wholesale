const User = require('../models/User');

// Must run after requireAuth (needs req.userId). Only the main admin
// account can manage other logins.
module.exports = async function requireAdmin(req, res, next) {
  try {
    const user = await User.findById(req.userId).select('isAdmin');
    if (!user || !user.isAdmin) {
      return res.status(403).json({ error: 'Only the main user can manage logins' });
    }
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};
