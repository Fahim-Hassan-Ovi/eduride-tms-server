const express = require('express');
const User = require('../models/User');
const { authMiddleware, requireRole } = require('../middleware/auth');

const router = express.Router();

// List drivers (accessible to all authenticated users)
router.get('/drivers', authMiddleware, async (req, res) => {
  const items = await User.find({ role: 'driver' }).select('name email phone picture').lean();
  res.json({ items });
});

// List users (admin/staff)
router.get('/', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  const q = req.query.q || '';
  const filter = q ? { 
    $or: [
      { name: new RegExp(q, 'i') }, 
      { email: new RegExp(q, 'i') },
      { role: new RegExp(q, 'i') }
    ] 
  } : {};
  const items = await User.find(filter).select('-passwordHash').lean();
  res.json({ items });
});

// Get single user
router.get('/:id', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  const id = req.params.id;
  const doc = await User.findById(id).select('-passwordHash').lean();
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

// Update user
router.put('/:id', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  const id = req.params.id;
  const { _id, __v, createdAt, updatedAt, passwordHash, ...bodyWithoutMeta } = req.body;
  const doc = await User.findByIdAndUpdate(id, bodyWithoutMeta, { new: true }).select('-passwordHash').lean();
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

// Delete user
router.delete('/:id', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  const id = req.params.id;

  try {
    const user = await User.findByIdAndDelete(id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({ message: 'User deleted successfully' });
  } catch (e) {
    console.error('Delete user error:', e);
    return res.status(500).json({ error: 'Failed to delete user' });
  }
});

// Update user location (for drivers themselves)
router.put('/:id/location', authMiddleware, async (req, res) => {
  const id = req.params.id;
  const { lat, lng } = req.body;
  const user = req.user;
  
  // Check permissions: admin/staff can update any, users can only update their own
  if (user.role !== 'admin' && user.role !== 'staff' && user._id.toString() !== id) {
    return res.status(403).json({ error: 'Forbidden: Can only update own location' });
  }
  
  // Allow clearing location by setting lat/lng to null
  if (lat === null && lng === null) {
    const doc = await User.findByIdAndUpdate(
      id,
      { $unset: { location: 1 } },
      { new: true }
    ).select('-passwordHash').lean();
    if (!doc) return res.status(404).json({ error: 'Not found' });
    return res.json(doc);
  }
  
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return res.status(400).json({ error: 'lat and lng must be numbers' });
  }
  
  const doc = await User.findByIdAndUpdate(
    id,
    { location: { lat, lng, lastUpdated: new Date() } },
    { new: true }
  ).select('-passwordHash').lean();
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

module.exports = router;


