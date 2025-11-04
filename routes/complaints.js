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
  // Convert null to empty string for string fields
  const cleanBody = Object.fromEntries(
    Object.entries(req.body).map(([k, v]) => [
      k, 
      (['student', 'driverId', 'feedback'].includes(k) && v === null) ? '' : v
    ])
  );
  const { error, value } = complaintSchema.validate(cleanBody);
  if (error) return res.status(400).json({ error: error.message });
  const doc = await Complaint.create(value);
  res.json(doc);
});

router.put('/:id', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  const id = req.params.id;
  // Remove MongoDB internal fields
  const { _id, __v, createdAt, updatedAt, ...bodyWithoutMeta } = req.body;
  // Only validate updatable fields (feedback and status)
  const updateData = {};
  if (bodyWithoutMeta.feedback !== undefined) updateData.feedback = bodyWithoutMeta.feedback || '';
  if (bodyWithoutMeta.status !== undefined) {
        if (!['open', 'resolved', 'in_progress'].includes(bodyWithoutMeta.status)) {
          return res.status(400).json({ error: 'Invalid status. Must be open, resolved, or in_progress' });
        }
        updateData.status = bodyWithoutMeta.status;
      }
  const doc = await Complaint.findOneAndUpdate({ id }, updateData, { new: true }).lean();
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

router.delete('/:id', authMiddleware, requireRole(['admin']), async (req, res) => {
  const id = req.params.id;
  await Complaint.deleteOne({ id });
  res.json({ ok: true });
});

module.exports = router;


