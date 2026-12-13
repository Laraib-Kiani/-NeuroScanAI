const mongoose = require('mongoose');

const prescriptionSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
  mriScanId: { type: mongoose.Schema.Types.ObjectId, ref: 'MRIScan' },
  
  medications: [{
    name: String,
    dosage: String,
    frequency: String,
    duration: String,
    instructions: String,
  }],
  
  diagnosis: String,
  notes: String,
  followUpDate: Date,
  
  // If uploaded as file
  fileUrl: String,
  cloudinaryPublicId: String,
  
  type: { type: String, enum: ['written', 'uploaded'], default: 'written' },
}, { timestamps: true });

module.exports = mongoose.model('Prescription', prescriptionSchema);
