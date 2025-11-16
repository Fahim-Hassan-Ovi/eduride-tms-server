const express = require('express');
const BusRequest = require('../models/BusRequest');
const Route = require('../models/Route');
const Bus = require('../models/Bus');
const User = require('../models/User');
const { authMiddleware, requireRole } = require('../middleware/auth');

const router = express.Router();

function normalizeString(val) {
  return typeof val === 'string' ? val.trim() : '';
}

router.get('/mine', authMiddleware, async (req, res) => {
  try {
    const items = await BusRequest.find({ requester: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authMiddleware, async (req, res) => {
  try {
    const { routeId, stop, preferredDeparture, notes } = req.body;
    if (!routeId) return res.status(400).json({ error: 'routeId is required' });

    const route = await Route.findOne({ id: routeId }).lean();
    if (!route) return res.status(404).json({ error: 'Route not found' });

    const doc = await BusRequest.create({
      requester: req.user._id,
      requesterName: req.user.name,
      requesterEmail: req.user.email,
      requesterRole: req.user.role,
      routeId: route.id,
      routeName: route.name,
      routeStops: Array.isArray(route.stops) ? route.stops : [],
      stop: normalizeString(stop),
      preferredDeparture: normalizeString(preferredDeparture),
      notes: normalizeString(notes)
    });

    res.json(await BusRequest.findById(doc._id).lean());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/', authMiddleware, requireRole(['admin', 'staff']), async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status && status !== 'all') filter.status = status;

    const items = await BusRequest.find(filter)
      .populate('requester', 'name email role picture')
      .populate('approvedBy', 'name email')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authMiddleware, requireRole(['admin', 'staff']), async (req, res) => {
  try {
    const id = req.params.id;
    const {
      status,
      assignedBusId,
      assignedTrip,
      assignedPassengerIds = [],
      adminNotes
    } = req.body;

    const request = await BusRequest.findById(id);
    if (!request) return res.status(404).json({ error: 'Request not found' });

    if (status) request.status = status;

    if (assignedBusId) {
      const bus = await Bus.findOne({ id: assignedBusId }).lean();
      if (!bus) return res.status(404).json({ error: 'Bus not found' });
      request.assignedBusId = bus.id;
      request.assignedBusPlate = bus.plate || '';
      request.assignedTrip = assignedTrip || request.assignedTrip;
    } else if (assignedBusId === null) {
      request.assignedBusId = '';
      request.assignedBusPlate = '';
      request.assignedTrip = '';
    }

    if (assignedTrip && !assignedBusId && request.assignedBusId) {
      request.assignedTrip = assignedTrip;
    }

    const passengerIds = new Set();
    if (Array.isArray(assignedPassengerIds)) {
      assignedPassengerIds.forEach((pid) => {
        if (pid) passengerIds.add(String(pid));
      });
    }

    passengerIds.add(String(request.requester));

    const passengers = await User.find({ _id: { $in: Array.from(passengerIds) } }).lean();
    request.assignedPassengers = passengers.map((p) => ({
      userId: p._id,
      name: p.name,
      email: p.email,
      role: p.role || 'student'
    }));

    request.approvedBy = req.user._id;
    request.approvedByName = req.user.name;
    request.approvedAt = new Date();
    request.adminNotes = normalizeString(adminNotes);

    await request.save();

    // If request approved and assigned to a bus, merge assigned passengers into the Bus document
    try {
      if (request.status === 'approved' && request.assignedBusId) {
        const busDoc = await Bus.findOne({ id: request.assignedBusId });
        if (busDoc) {
          // Merge existing assignedPassengers with new ones from the request, dedupe by userId
          const existing = Array.isArray(busDoc.assignedPassengers) ? busDoc.assignedPassengers : [];
          const mergedById = {};
          existing.forEach(p => {
            if (p && p.userId) mergedById[String(p.userId)] = { userId: p.userId, name: p.name, email: p.email, role: p.role || 'student' };
          });
          (request.assignedPassengers || []).forEach(p => {
            if (p && p.userId) mergedById[String(p.userId)] = { userId: p.userId, name: p.name, email: p.email, role: p.role || p.role || 'student' };
          });
          const merged = Object.values(mergedById);
          busDoc.assignedPassengers = merged;
          await busDoc.save();
        }
      }
    } catch (err) {
      console.warn('Failed to merge assigned passengers into Bus document:', err.message || err);
    }

    const updated = await BusRequest.findById(id)
      .populate('requester', 'name email role picture')
      .populate('approvedBy', 'name email')
      .lean();
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;


