const express = require('express');
const User = require('../models/User');
const { authMiddleware, requireRole } = require('../middleware/auth');

const router = express.Router();

// List users (admin/staff)
router.get('/', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  const items = await User.find().select('-passwordHash').lean();
  res.json({ items });
});

// Update user
router.put('/:id', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  const id = req.params.id;
  const doc = await User.findByIdAndUpdate(id, req.body, { new: true }).select('-passwordHash').lean();
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

module.exports = router;


