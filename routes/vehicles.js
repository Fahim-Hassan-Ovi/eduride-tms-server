const express = require('express');
const { vehicleSchema } = require('../validators');
const Vehicle = require('../models/Vehicle');
const { authMiddleware, requireRole } = require('../middleware/auth');

const router = express.Router();

// list with search + pagination
router.get('/', authMiddleware, async (req, res) => {
  const q = req.query.q || '';
  const page = parseInt(req.query.page || '1', 10);
  const limit = Math.min(50, parseInt(req.query.limit || '20', 10));
  const filter = q ? { $or: [{ name: new RegExp(q, 'i') }, { id: new RegExp(q, 'i') }, { number: new RegExp(q, 'i') }] } : {};
  const items = await Vehicle.find(filter).skip((page-1)*limit).limit(limit).lean();
  const total = await Vehicle.countDocuments(filter);
  res.json({ items, page, total, limit });
});

router.post('/', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  const { error, value } = vehicleSchema.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });
  const doc = await Vehicle.create(value);
  res.json(doc);
});

router.put('/:id', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  const id = req.params.id;
  // Remove MongoDB internal fields and invalid fields (lat, lng, driver, route - these don't belong to Vehicle model)
  const { _id, __v, createdAt, updatedAt, lat, lng, driver, route, ...bodyWithoutMeta } = req.body;
  const { error, value } = vehicleSchema.validate(bodyWithoutMeta);
  if (error) return res.status(400).json({ error: error.message });
  const doc = await Vehicle.findOneAndUpdate({ id }, value, { new: true, upsert: false }).lean();
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

router.delete('/:id', authMiddleware, requireRole(['admin']), async (req, res) => {
  const id = req.params.id;
  await Vehicle.deleteOne({ id });
  res.json({ ok: true });
});

module.exports = router;


