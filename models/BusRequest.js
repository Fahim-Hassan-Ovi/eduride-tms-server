const mongoose = require('mongoose');

const AssignedPassengerSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  name: String,
  email: String
}, { _id: false });

const BusRequestSchema = new mongoose.Schema({
  requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  requesterName: String,
  requesterEmail: String,
  requesterRole: String,
  routeId: { type: String, required: true },
  routeName: String,
  routeStops: [String],
  stop: String,
  preferredDeparture: String,
  notes: String,
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  assignedBusId: String,
  assignedBusPlate: String,
  assignedTrip: { type: String, enum: ['up', 'down', ''], default: '' },
  assignedPassengers: [AssignedPassengerSchema],
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  approvedByName: String,
  approvedAt: Date,
  adminNotes: String
}, { timestamps: true });

module.exports = mongoose.model('BusRequest', BusRequestSchema);


