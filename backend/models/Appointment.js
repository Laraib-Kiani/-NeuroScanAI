const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  mriScanId: { type: mongoose.Schema.Types.ObjectId, ref: 'MRIScan' },
  
  date: { type: Date, required: true },
  timeSlot: { type: String, required: true },
  
  consultationType: { type: String, enum: ['online', 'onsite'], required: true },
  
  // Online specific
  platform: { type: String, enum: ['zoom', 'googlemeet', 'jitsi'] },
  meetingLink: String,
  meetingId: String,
  meetingNote: String,
  
  status: { 
    type: String, 
    enum: ['pending', 'confirmed', 'completed', 'cancelled'],
    default: 'pending'
  },
  
  notes: String,
  patientNotes: String,
  
  prescriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Prescription' },
  
  feedbackId: { type: mongoose.Schema.Types.ObjectId, ref: 'Feedback' },
}, { timestamps: true });

module.exports = mongoose.model('Appointment', appointmentSchema);
