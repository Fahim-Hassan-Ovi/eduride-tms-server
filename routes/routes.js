const express = require('express');
const { routeSchema } = require('../validators');
const Route = require('../models/Route');
const { authMiddleware, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  const q = req.query.q || '';
  const page = parseInt(req.query.page || '1', 10);
  const limit = Math.min(50, parseInt(req.query.limit || '20', 10));
  const filter = q ? { $or: [{ name: new RegExp(q, 'i') }, { id: new RegExp(q, 'i') }] } : {};
  const items = await Route.find(filter).skip((page-1)*limit).limit(limit).lean();
  const total = await Route.countDocuments(filter);
  res.json({ items, page, total, limit });
});

router.post('/', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  const { error, value } = routeSchema.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });
  const doc = await Route.create(value);
  res.json(doc);
});

router.put('/:id', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  const id = req.params.id;
  // Remove MongoDB internal fields
  const { _id, __v, createdAt, updatedAt, ...bodyWithoutMeta } = req.body;
  const { error, value } = routeSchema.validate(bodyWithoutMeta);
  if (error) return res.status(400).json({ error: error.message });
  const doc = await Route.findOneAndUpdate({ id }, value, { new: true }).lean();
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

router.delete('/:id', authMiddleware, requireRole(['admin']), async (req, res) => {
  const id = req.params.id;
  await Route.deleteOne({ id });
  res.json({ ok: true });
});

module.exports = router;


