const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  uid: { type: String, required: true, unique: true }, // Firebase UID
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, required: true },
  role: { type: String, enum: ['patient', 'doctor', 'admin'], default: 'patient' },
  phone: String,
  dateOfBirth: Date,
  gender: { type: String, enum: ['male', 'female', 'other'] },
  address: String,
  avatar: String,
  
  // Doctor specific
  specialization: String,
  licenseNumber: String,
  experience: Number,
  availability: [{
    day: String,
    slots: [String],
  }],
  bookedSlots: [{
    date: String,
    slot: String,
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  }],
  
  // Patient specific
  medicalHistory: [String],
  emergencyContact: String,

  isActive: { type: Boolean, default: true },
  lastLogin: Date,
}, { timestamps: true });

// Explicit indexes (idempotent – safe to define multiple times)
userSchema.index({ uid: 1 }, { unique: true });
userSchema.index({ email: 1 }, { unique: true });

module.exports = mongoose.model('User', userSchema);
