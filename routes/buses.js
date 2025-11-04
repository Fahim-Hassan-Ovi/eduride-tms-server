const express = require('express');
const { busSchema } = require('../validators');
const Bus = require('../models/Bus');
const { authMiddleware, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  const q = req.query.q || '';
  const page = parseInt(req.query.page || '1', 10);
  const limit = Math.min(50, parseInt(req.query.limit || '20', 10));
  const filter = q ? { $or: [{ id: new RegExp(q, 'i') }, { plate: new RegExp(q, 'i') }] } : {};
  const items = await Bus.find(filter).skip((page-1)*limit).limit(limit).lean();
  const total = await Bus.countDocuments(filter);
  res.json({ items, page, total, limit });
});

router.post('/', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  // Convert null to empty string for string fields
  const cleanBody = Object.fromEntries(
    Object.entries(req.body).map(([k, v]) => [
      k, 
      (['upDriver', 'downDriver', 'plate', 'vehicleId', 'route', 'departure'].includes(k) && v === null) ? '' : v
    ])
  );
  const { error, value } = busSchema.validate(cleanBody);
  if (error) return res.status(400).json({ error: error.message });
  const doc = await Bus.create(value);
  res.json(doc);
});

router.put('/:id', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  const id = req.params.id;
  // Remove MongoDB internal fields and convert null to empty string for string fields
  const { _id, __v, createdAt, updatedAt, ...bodyWithoutMeta } = req.body;
  const cleanBody = Object.fromEntries(
    Object.entries(bodyWithoutMeta).map(([k, v]) => [
      k, 
      (['upDriver', 'downDriver', 'plate', 'vehicleId', 'route', 'departure'].includes(k) && v === null) ? '' : v
    ])
  );
  const { error, value } = busSchema.validate(cleanBody);
  if (error) return res.status(400).json({ error: error.message });
  const doc = await Bus.findOneAndUpdate({ id }, value, { new: true }).lean();
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

router.delete('/:id', authMiddleware, requireRole(['admin']), async (req, res) => {
  const id = req.params.id;
  await Bus.deleteOne({ id });
  res.json({ ok: true });
});

module.exports = router;


