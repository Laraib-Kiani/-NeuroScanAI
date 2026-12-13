const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  mriScanId: { type: mongoose.Schema.Types.ObjectId, ref: 'MRIScan' },
  // 'mri' = MRI analysis payment; 'appointment' = direct booking payment (no scan)
  paymentType: { type: String, enum: ['mri', 'appointment'], default: 'mri' },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'PKR' },
  method: { type: String, enum: ['stripe', 'jazzcash'], required: true },
  status: { type: String, enum: ['pending', 'completed', 'failed', 'refunded'], default: 'pending' },
  
  // Stripe
  stripePaymentIntentId: String,
  stripeClientSecret: String,
  
  // JazzCash
  jazzCashTxnRefNo: String,
  jazzCashResponseCode: String,
  jazzCashResponseMessage: String,
  
  transactionId: String,
  paidAt: Date,
  description: String,
}, { timestamps: true });

module.exports = mongoose.model('Payment', paymentSchema);
