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
  // Only update fields that are provided
  const updateData = {};
  if (bodyWithoutMeta.name !== undefined) updateData.name = bodyWithoutMeta.name;
  if (bodyWithoutMeta.path !== undefined) updateData.path = bodyWithoutMeta.path;
  if (bodyWithoutMeta.stops !== undefined) updateData.stops = bodyWithoutMeta.stops;
  if (bodyWithoutMeta.start !== undefined) updateData.start = bodyWithoutMeta.start || '';
  if (bodyWithoutMeta.end !== undefined) updateData.end = bodyWithoutMeta.end || '';
  if (bodyWithoutMeta.departure !== undefined) updateData.departure = bodyWithoutMeta.departure || '';
  if (bodyWithoutMeta.arrival !== undefined) updateData.arrival = bodyWithoutMeta.arrival || '';
  
  // Validate only if we have required fields
  if (updateData.name || Object.keys(updateData).length === 0) {
    const { error } = routeSchema.validate({ id, ...updateData }, { allowUnknown: true });
    if (error) return res.status(400).json({ error: error.message });
  }
  
  const doc = await Route.findOneAndUpdate({ id }, updateData, { new: true }).lean();
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

router.delete('/:id', authMiddleware, requireRole(['admin']), async (req, res) => {
  const id = req.params.id;
  await Route.deleteOne({ id });
  res.json({ ok: true });
});


module.exports = router;


