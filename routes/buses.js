const express = require('express');
const cors = require('cors');
const { busSchema } = require('../validators');
const Bus = require('../models/Bus');
const BusRequest = require('../models/BusRequest');
const User = require('../models/User');
const { authMiddleware, requireRole } = require('../middleware/auth');

const router = express.Router();


/* ✅ Allow CORS for all routes under /api/auth */
router.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

/* ✅ Handle preflight requests explicitly */
router.options('*', cors());



router.use(cors({ origin: '*' }));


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

    // Compute assigned passengers counts: prefer denormalized bus.assignedPassengers, fallback to BusRequest
    try {
      if (Array.isArray(bus.assignedPassengers) && bus.assignedPassengers.length > 0) {
        const studentCount = bus.assignedPassengers.filter(p => p.role === 'student').length;
        const staffCount = bus.assignedPassengers.filter(p => p.role === 'staff').length;
        busData.studentCount = studentCount;
        busData.staffCount = staffCount;
      } else {
        const requests = await BusRequest.find({ assignedBusId: bus.id, status: 'approved' }).lean();
        const userIdSet = new Set();
        requests.forEach(r => {
          if (Array.isArray(r.assignedPassengers)) r.assignedPassengers.forEach(p => userIdSet.add(String(p.userId)));
        });
        if (userIdSet.size > 0) {
          const ids = Array.from(userIdSet);
          const usersFound = await User.find({ _id: { $in: ids } }).lean();
          const studentCount = usersFound.filter(u => u.role === 'student').length;
          const staffCount = usersFound.filter(u => u.role === 'staff').length;
          busData.studentCount = studentCount;
          busData.staffCount = staffCount;
        } else {
          busData.studentCount = 0;
          busData.staffCount = 0;
        }
      }
    } catch (e) {
      busData.studentCount = 0;
      busData.staffCount = 0;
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
  const { _id, __v, createdAt, updatedAt, lat, lng, upDriverName, downDriverName, assignedPassengers, studentCount, staffCount, ...bodyWithoutMeta } = req.body;
  const cleanBody = Object.fromEntries(
    Object.entries(bodyWithoutMeta).map(([k, v]) => [
      k, 
      (['upDriver', 'downDriver', 'plate', 'vehicleId', 'route', 'departure'].includes(k) && v === null) ? '' : v
    ])
  );
  const { error, value } = busSchema.validate(cleanBody);
  if (error) return res.status(400).json({ error: error.message });
  // convert stops passed as comma-separated string into array if needed
  if (value && typeof value.stops === 'string') {
    value.stops = value.stops.split(',').map(s => s.trim()).filter(Boolean);
  }
  // ensure booleans
  if (value && typeof value.studentBus !== 'undefined') value.studentBus = !!value.studentBus;
  if (value && typeof value.staffBus !== 'undefined') value.staffBus = !!value.staffBus;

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

// Get assigned passengers for a bus (approved requests)
router.get('/:id/passengers', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  try {
    const busId = req.params.id;
    // Prefer assignedPassengers stored on Bus (faster). Fallback to approved BusRequests if empty.
    const busDoc = await Bus.findOne({ id: busId }).lean();
    if (!busDoc) return res.status(404).json({ error: 'Bus not found' });
    if (Array.isArray(busDoc.assignedPassengers) && busDoc.assignedPassengers.length > 0) {
      const items = busDoc.assignedPassengers.map(p => ({ userId: p.userId, name: p.name, email: p.email, role: p.role }));
      return res.json({ items });
    }

    // Fallback: collect from approved BusRequests
    const requests = await BusRequest.find({ assignedBusId: busId, status: 'approved' }).lean();
    const userIdSet = new Set();
    requests.forEach(r => {
      if (Array.isArray(r.assignedPassengers)) r.assignedPassengers.forEach(p => userIdSet.add(String(p.userId)));
    });
    const result = [];
    if (userIdSet.size > 0) {
      const ids = Array.from(userIdSet);
      const users = await User.find({ _id: { $in: ids } }).lean();
      users.forEach(u => {
        result.push({ userId: u._id, name: u.name, email: u.email, role: u.role });
      });
    }
    res.json({ items: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update assigned passengers for a bus (admin/staff)
router.put('/:id/passengers', authMiddleware, requireRole(['admin','staff']), async (req, res) => {
  try {
    const busId = req.params.id;
    const { assignedPassengerIds = [] } = req.body;
    const busDoc = await Bus.findOne({ id: busId });
    if (!busDoc) return res.status(404).json({ error: 'Bus not found' });

    // Resolve users
    const uniqueIds = Array.isArray(assignedPassengerIds) ? Array.from(new Set(assignedPassengerIds.map(String))) : [];
    const usersFound = uniqueIds.length > 0 ? await User.find({ _id: { $in: uniqueIds } }).lean() : [];
    busDoc.assignedPassengers = usersFound.map(u => ({ userId: u._id, name: u.name, email: u.email, role: u.role }));
    await busDoc.save();

    const updated = await Bus.findOne({ id: busId }).lean();
    res.json({ ok: true, bus: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;


