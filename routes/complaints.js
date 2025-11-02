const express = require('express');
const { complaintSchema } = require('../validators');
const Complaint = require('../models/Complaint');
const { authMiddleware, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  const q = req.query.q || '';
  const page = parseInt(req.query.page || '1', 10);
  const limit = Math.min(50, parseInt(req.query.limit || '20', 10));
  const filter = q ? { $or: [{ student: new RegExp(q, 'i') }, { id: new RegExp(q, 'i') }] } : {};
  const items = await Complaint.find(filter).skip((page-1)*limit).limit(limit).lean();
  const total = await Complaint.countDocuments(filter);
  res.json({ items, page, total, limit });
});

router.post('/', authMiddleware, async (req, res) => {
  const { error, value } = complaintSchema.validate(req.body);
  if (error) return res.status(400).json({ error: error.message });
  const doc = await Complaint.create(value);
  res.json(doc);
});

router.put('/:id', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  const id = req.params.id;
  const doc = await Complaint.findOneAndUpdate({ id }, req.body, { new: true }).lean();
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

router.delete('/:id', authMiddleware, requireRole(['admin']), async (req, res) => {
  const id = req.params.id;
  await Complaint.deleteOne({ id });
  res.json({ ok: true });
});

module.exports = router;


