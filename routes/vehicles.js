const express = require('express');
const { vehicleSchema } = require('../validators');
const Vehicle = require('../models/Vehicle');
const { authMiddleware, requireRole } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const router = express.Router();

// prepare uploads directory for vehicle pictures
const uploadsDir = path.join(__dirname, '..', 'uploads', 'vehicles');
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: uploadsDir,
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '';
    const name = `${Date.now()}-${Math.random().toString(36).slice(2,8)}${ext}`;
    cb(null, name);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 } // 5 MB limit per file
});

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

router.post('/', authMiddleware, requireRole(['admin','staff']), upload.single('picture'), async (req, res) => {
  try {
    const body = { ...req.body };
    if (req.file) {
      // store a public path to the uploaded file
      body.picture = '/uploads/vehicles/' + req.file.filename;
    }
    const { error, value } = vehicleSchema.validate(body);
    if (error) return res.status(400).json({ error: error.message });
    const doc = await Vehicle.create(value);
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authMiddleware, requireRole(['admin','staff']), upload.single('picture'), async (req, res) => {
  try {
    const id = req.params.id;
    // Remove MongoDB internal fields and invalid fields (lat, lng, driver, route - these don't belong to Vehicle model)
    const { _id, __v, createdAt, updatedAt, lat, lng, driver, route, ...bodyWithoutMeta } = req.body;
    // If a file was uploaded, attach it as picture path
    if (req.file) {
      bodyWithoutMeta.picture = '/uploads/vehicles/' + req.file.filename;
    }
    const { error, value } = vehicleSchema.validate(bodyWithoutMeta);
    if (error) return res.status(400).json({ error: error.message });
    const doc = await Vehicle.findOneAndUpdate({ id }, value, { new: true, upsert: false }).lean();
    if (!doc) return res.status(404).json({ error: 'Not found' });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authMiddleware, requireRole(['admin']), async (req, res) => {
  const id = req.params.id;
  await Vehicle.deleteOne({ id });
  res.json({ ok: true });
});

module.exports = router;


