const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const Payment = require('../models/Payment');
const MRIScan = require('../models/MRIScan');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const crypto = require('crypto');
const axios = require('axios');

const MRI_SCAN_PRICE_PKR = 2500;
const MRI_SCAN_PRICE_USD = 9; // ~$9 USD

// ─── Stripe ───────────────────────────────────────────────
router.post('/stripe/create-intent', authenticate, async (req, res) => {
  try {
    const { scanId } = req.body;
    const scan = await MRIScan.findById(scanId);
    if (!scan) return res.status(404).json({ success: false, message: 'Scan not found' });

    const paymentIntent = await stripe.paymentIntents.create({
      amount: MRI_SCAN_PRICE_USD * 100, // cents
      currency: 'usd',
      metadata: { scanId: scanId.toString(), patientId: req.user._id.toString() },
    });

    const payment = await Payment.create({
      patientId: req.user._id,
      mriScanId: scanId,
      amount: MRI_SCAN_PRICE_USD,
      currency: 'USD',
      method: 'stripe',
      stripePaymentIntentId: paymentIntent.id,
      stripeClientSecret: paymentIntent.client_secret,
      description: 'Alzheimer MRI Analysis',
    });

    res.json({ success: true, clientSecret: paymentIntent.client_secret, paymentId: payment._id });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/stripe/confirm', authenticate, async (req, res) => {
  try {
    const { paymentIntentId, scanId } = req.body;
    const intent = await stripe.paymentIntents.retrieve(paymentIntentId);

    if (intent.status === 'succeeded') {
      await Payment.findOneAndUpdate(
        { stripePaymentIntentId: paymentIntentId },
        { status: 'completed', paidAt: new Date(), transactionId: paymentIntentId }
      );
      const payment = await Payment.findOne({ stripePaymentIntentId: paymentIntentId });
      await MRIScan.findByIdAndUpdate(scanId, { status: 'paid', paymentId: payment._id });
      return res.json({ success: true, message: 'Payment confirmed' });
    }
    res.status(400).json({ success: false, message: 'Payment not completed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── JazzCash ────────────────────────────────────────────
router.post('/jazzcash/initiate', authenticate, async (req, res) => {
  try {
    const { scanId } = req.body;

    const merchantId = process.env.JAZZCASH_MERCHANT_ID;
    const password = process.env.JAZZCASH_PASSWORD;
    const integritySalt = process.env.JAZZCASH_INTEGRITY_SALT;
    const returnUrl = process.env.JAZZCASH_RETURN_URL;

    const txnDateTime = new Date().toISOString().replace(/[-T:.Z]/g, '').substring(0, 14);
    const txnExpiryDateTime = new Date(Date.now() + 30 * 60000).toISOString().replace(/[-T:.Z]/g, '').substring(0, 14);
    const txnRefNo = `T${txnDateTime}`;
    const amount = (MRI_SCAN_PRICE_PKR * 100).toString(); // paisas

    const hashStr = `${integritySalt}&${amount}&${merchantId}&${password}&${returnUrl}&${txnDateTime}&${txnExpiryDateTime}&PKR&${txnRefNo}&MWALLET`;
    const secureHash = crypto.createHmac('sha256', integritySalt).update(hashStr).digest('hex').toUpperCase();

    const payment = await Payment.create({
      patientId: req.user._id,
      mriScanId: scanId,
      amount: MRI_SCAN_PRICE_PKR,
      currency: 'PKR',
      method: 'jazzcash',
      jazzCashTxnRefNo: txnRefNo,
      description: 'Alzheimer MRI Analysis',
    });

    res.json({
      success: true,
      paymentId: payment._id,
      formData: {
        pp_Version: '1.1',
        pp_TxnType: 'MWALLET',
        pp_Language: 'EN',
        pp_MerchantID: merchantId,
        pp_Password: password,
        pp_TxnRefNo: txnRefNo,
        pp_Amount: amount,
        pp_TxnCurrency: 'PKR',
        pp_TxnDateTime: txnDateTime,
        pp_TxnExpiryDateTime: txnExpiryDateTime,
        pp_ReturnURL: returnUrl,
        pp_Description: 'Alzheimer MRI Analysis',
        pp_SecureHash: secureHash,
      },
      actionUrl: 'https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/jazzcash/callback', async (req, res) => {
  try {
    const { pp_TxnRefNo, pp_ResponseCode, pp_ResponseMessage, pp_TxnDateTime } = req.body;
    const success = pp_ResponseCode === '000';

    await Payment.findOneAndUpdate(
      { jazzCashTxnRefNo: pp_TxnRefNo },
      {
        status: success ? 'completed' : 'failed',
        jazzCashResponseCode: pp_ResponseCode,
        jazzCashResponseMessage: pp_ResponseMessage,
        ...(success && { paidAt: new Date(), transactionId: pp_TxnRefNo }),
      }
    );

    if (success) {
      const payment = await Payment.findOne({ jazzCashTxnRefNo: pp_TxnRefNo });
      if (payment?.mriScanId) {
        await MRIScan.findByIdAndUpdate(payment.mriScanId, { status: 'paid', paymentId: payment._id });
      }
    }

    res.redirect(`${process.env.FRONTEND_URL}/payment/${success ? 'success' : 'failed'}?ref=${pp_TxnRefNo}`);
  } catch (error) {
    res.redirect(`${process.env.FRONTEND_URL}/payment/failed`);
  }
});

// Get payment history
router.get('/history', authenticate, async (req, res) => {
  try {
    const payments = await Payment.find({ patientId: req.user._id }).sort({ createdAt: -1 });
    res.json({ success: true, payments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Appointment Booking Payment ──────────────────────────────────────────────
// Used when a patient books a doctor directly (no MRI scan required).
const APPOINTMENT_PRICE_USD = 5;
const APPOINTMENT_PRICE_PKR = 1400;

router.post('/appointment/stripe/create-intent', authenticate, async (req, res) => {
  try {
    const paymentIntent = await stripe.paymentIntents.create({
      amount: APPOINTMENT_PRICE_USD * 100,
      currency: 'usd',
      metadata: { patientId: req.user._id.toString(), type: 'appointment' },
    });

    const payment = await Payment.create({
      patientId: req.user._id,
      paymentType: 'appointment',
      amount: APPOINTMENT_PRICE_USD,
      currency: 'USD',
      method: 'stripe',
      stripePaymentIntentId: paymentIntent.id,
      stripeClientSecret: paymentIntent.client_secret,
      description: 'Neurologist Consultation Booking',
    });

    res.json({ success: true, clientSecret: paymentIntent.client_secret, paymentId: payment._id });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/appointment/stripe/confirm', authenticate, async (req, res) => {
  try {
    const { paymentIntentId } = req.body;
    const intent = await stripe.paymentIntents.retrieve(paymentIntentId);

    if (intent.status === 'succeeded') {
      await Payment.findOneAndUpdate(
        { stripePaymentIntentId: paymentIntentId },
        { status: 'completed', paidAt: new Date(), transactionId: paymentIntentId }
      );
      return res.json({ success: true, message: 'Appointment payment confirmed' });
    }
    res.status(400).json({ success: false, message: 'Payment not completed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/appointment/jazzcash/initiate', authenticate, async (req, res) => {
  try {
    const merchantId = process.env.JAZZCASH_MERCHANT_ID;
    const password = process.env.JAZZCASH_PASSWORD;
    const integritySalt = process.env.JAZZCASH_INTEGRITY_SALT;
    const returnUrl = process.env.JAZZCASH_RETURN_URL;

    const txnDateTime = new Date().toISOString().replace(/[-T:.Z]/g, '').substring(0, 14);
    const txnExpiryDateTime = new Date(Date.now() + 30 * 60000)
      .toISOString().replace(/[-T:.Z]/g, '').substring(0, 14);
    const txnRefNo = `A${txnDateTime}`; // 'A' prefix = appointment payment
    const amount = (APPOINTMENT_PRICE_PKR * 100).toString();

    const hashStr = `${integritySalt}&${amount}&${merchantId}&${password}&${returnUrl}&${txnDateTime}&${txnExpiryDateTime}&PKR&${txnRefNo}&MWALLET`;
    const secureHash = crypto.createHmac('sha256', integritySalt)
      .update(hashStr).digest('hex').toUpperCase();

    await Payment.create({
      patientId: req.user._id,
      paymentType: 'appointment',
      amount: APPOINTMENT_PRICE_PKR,
      currency: 'PKR',
      method: 'jazzcash',
      jazzCashTxnRefNo: txnRefNo,
      description: 'Neurologist Consultation Booking',
    });

    res.json({
      success: true,
      formData: {
        pp_Version: '1.1',
        pp_TxnType: 'MWALLET',
        pp_Language: 'EN',
        pp_MerchantID: merchantId,
        pp_Password: password,
        pp_TxnRefNo: txnRefNo,
        pp_Amount: amount,
        pp_TxnCurrency: 'PKR',
        pp_TxnDateTime: txnDateTime,
        pp_TxnExpiryDateTime: txnExpiryDateTime,
        pp_ReturnURL: returnUrl,
        pp_Description: 'Neurologist Consultation Booking',
        pp_SecureHash: secureHash,
      },
      actionUrl: 'https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
