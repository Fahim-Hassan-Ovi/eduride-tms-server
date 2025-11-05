const express = require('express');
const { busSchema } = require('../validators');
const Bus = require('../models/Bus');
const User = require('../models/User');
const { authMiddleware, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  const q = req.query.q || '';
  const page = parseInt(req.query.page || '1', 10);
  const limit = Math.min(50, parseInt(req.query.limit || '20', 10));
  const filter = q ? { $or: [{ id: new RegExp(q, 'i') }, { plate: new RegExp(q, 'i') }] } : {};
  const items = await Bus.find(filter).skip((page-1)*limit).limit(limit).lean();
  
  // Enrich buses with location from assigned drivers (users with role='driver')
  const enrichedItems = await Promise.all(items.map(async (bus) => {
    const busData = { ...bus };
    // Try to get location from upDriver first, then downDriver (using email)
    let driverLocation = null;
    if (bus.upDriver) {
      const driverUser = await User.findOne({ email: bus.upDriver, role: 'driver' }).lean();
      if (driverUser?.location?.lat && driverUser?.location?.lng) {
        driverLocation = { lat: driverUser.location.lat, lng: driverUser.location.lng };
        busData.upDriverName = driverUser.name;
      }
    }
    if (!driverLocation && bus.downDriver) {
      const driverUser = await User.findOne({ email: bus.downDriver, role: 'driver' }).lean();
      if (driverUser?.location?.lat && driverUser?.location?.lng) {
        driverLocation = { lat: driverUser.location.lat, lng: driverUser.location.lng };
        busData.downDriverName = driverUser.name;
      }
    }
    if (driverLocation) {
      busData.lat = driverLocation.lat;
      busData.lng = driverLocation.lng;
    }
    return busData;
  }));
  
  const total = await Bus.countDocuments(filter);
  res.json({ items: enrichedItems, page, total, limit });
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
  // Remove MongoDB internal fields, enriched fields (lat, lng, driver names), and convert null to empty string for string fields
  const { _id, __v, createdAt, updatedAt, lat, lng, upDriverName, downDriverName, ...bodyWithoutMeta } = req.body;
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
  
  // Re-enrich the response with location data
  const busData = { ...doc };
  let driverLocation = null;
  if (doc.upDriver) {
    const driverUser = await User.findOne({ email: doc.upDriver, role: 'driver' }).lean();
    if (driverUser?.location?.lat && driverUser?.location?.lng) {
      driverLocation = { lat: driverUser.location.lat, lng: driverUser.location.lng };
      busData.upDriverName = driverUser.name;
    }
  }
  if (!driverLocation && doc.downDriver) {
    const driverUser = await User.findOne({ email: doc.downDriver, role: 'driver' }).lean();
    if (driverUser?.location?.lat && driverUser?.location?.lng) {
      driverLocation = { lat: driverUser.location.lat, lng: driverUser.location.lng };
      busData.downDriverName = driverUser.name;
    }
  }
  if (driverLocation) {
    busData.lat = driverLocation.lat;
    busData.lng = driverLocation.lng;
  }
  
  res.json(busData);
});

router.delete('/:id', authMiddleware, requireRole(['admin']), async (req, res) => {
  const id = req.params.id;
  await Bus.deleteOne({ id });
  res.json({ ok: true });
});

module.exports = router;


