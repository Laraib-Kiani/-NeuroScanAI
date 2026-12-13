const mongoose = require('mongoose');

const expertSessionSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  questions: [{
    question: String,
    answer: String,
    answeredAt: Date,
  }],
  aiAnalysis: String,
  mriRequired: { type: Boolean, default: false },
  riskLevel: { type: String, enum: ['low', 'moderate', 'high', 'critical'] },
  recommendations: [String],
  status: { type: String, enum: ['in_progress', 'completed'], default: 'in_progress' },
  completedAt: Date,
}, { timestamps: true });

module.exports = mongoose.model('ExpertSession', expertSessionSchema);
