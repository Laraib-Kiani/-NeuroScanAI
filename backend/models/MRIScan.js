const mongoose = require('mongoose');

const mriScanSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  imageUrl: { type: String, required: true },
  cloudinaryPublicId: String,
  
  // Validation
  isValidMRI: { type: Boolean, default: false },
  validationConfidence: Number,
  validationMessage: String,
  
  // Prediction
  status: { 
    type: String, 
    enum: ['uploaded', 'validated', 'pending_payment', 'paid', 'processing', 'completed', 'failed'],
    default: 'uploaded'
  },
  prediction: {
    predictedClass: { type: String, enum: ['CN', 'MCI', 'EMCI', 'LMCI'] },
    confidence: Number,
    probabilities: {
      CN: Number,
      MCI: Number,
      EMCI: Number,
      LMCI: Number,
    },
    processedAt: Date,
  },
  
  // Payment
  paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
  
  // Expert system
  expertSessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'ExpertSession' },

  reportUrl: String,
  reportGeneratedAt: Date,
}, { timestamps: true });

module.exports = mongoose.model('MRIScan', mriScanSchema);
