const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
  
  rating: { type: Number, min: 1, max: 5, required: true },
  comment: String,
  
  type: { type: String, enum: ['doctor', 'system', 'mri'], default: 'doctor' },
}, { timestamps: true });

module.exports = mongoose.model('Feedback', feedbackSchema);
