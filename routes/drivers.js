const express = require('express');
const bcrypt = require('bcrypt');
const { driverSchema } = require('../validators');
const Driver = require('../models/Driver');
const User = require('../models/User');
const { authMiddleware, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  const q = req.query.q || '';
  const page = parseInt(req.query.page || '1', 10);
  const limit = Math.min(50, parseInt(req.query.limit || '20', 10));
  const filter = q ? { $or: [{ name: new RegExp(q, 'i') }, { id: new RegExp(q, 'i') }, { email: new RegExp(q, 'i') }] } : {};
  const items = await Driver.find(filter).skip((page-1)*limit).limit(limit).lean();
  const total = await Driver.countDocuments(filter);
  res.json({ items, page, total, limit });
});

router.post('/', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  const { error, value } = driverSchema.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });
  
  // Ensure User account exists for this driver
  let user = await User.findOne({ email: value.email });
  if (!user) {
    // Create User account with default password (should be changed on first login)
    const defaultPassword = 'Driver@123'; // TODO: Should generate secure password or require admin to set
    const hash = await bcrypt.hash(defaultPassword, 10);
    user = await User.create({
      email: value.email,
      passwordHash: hash,
      name: value.name,
      role: 'driver'
    });
  } else if (user.role !== 'driver') {
    // Update existing user to driver role if needed
    user.role = 'driver';
    if (!user.name) user.name = value.name;
    await user.save();
  }
  
  // Create driver and link to user
  const driverData = { ...value, userId: user._id };
  const doc = await Driver.create(driverData);
  res.json(doc);
});

router.put('/:id', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  const id = req.params.id;
  const { _id, __v, createdAt, updatedAt, ...bodyWithoutMeta } = req.body;
  const doc = await Driver.findOneAndUpdate({ id }, bodyWithoutMeta, { new: true }).lean();
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

// Update driver location (for drivers themselves)
router.put('/:id/location', authMiddleware, async (req, res) => {
  const id = req.params.id;
  const { lat, lng } = req.body;
  // Check if user is updating their own location or is admin/staff
  const user = req.user;
  
  // Find the driver by ID
  const driver = await Driver.findOne({ id }).lean();
  if (!driver) return res.status(404).json({ error: 'Driver not found' });
  
  // Check permissions: admin/staff can update any, drivers can only update their own
  if (user.role !== 'admin' && user.role !== 'staff') {
    // For drivers, check if email matches
    if (!driver.email || driver.email !== user.email) {
      return res.status(403).json({ error: 'Forbidden: Can only update own location' });
    }
  }
  
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return res.status(400).json({ error: 'lat and lng must be numbers' });
  }
  
  const doc = await Driver.findOneAndUpdate(
    { id },
    { location: { lat, lng, lastUpdated: new Date() } },
    { new: true }
  ).lean();
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

router.delete('/:id', authMiddleware, requireRole(['admin']), async (req, res) => {
  const id = req.params.id;
  await Driver.deleteOne({ id });
  res.json({ ok: true });
});

module.exports = router;


