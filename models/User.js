const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  name: { type: String },
  role: { type: String, enum: ['admin', 'teacher', 'student', 'driver', 'staff'], default: 'student' },
  phone: { type: String },
  picture: { type: String }, // Base64 encoded image or URL
  subscriptionValidUntil: { type: Date },
  location: {
    lat: { type: Number },
    lng: { type: Number },
    lastUpdated: { type: Date }
  }
}, { timestamps: true });

module.exports = mongoose.model('User', UserSchema);


