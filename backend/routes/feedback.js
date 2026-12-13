// feedback.js
const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const Feedback = require('../models/Feedback');
const Appointment = require('../models/Appointment');

router.post('/', authenticate, async (req, res) => {
  try {
    const { doctorId, appointmentId, rating, comment, type } = req.body;
    const feedback = await Feedback.create({
      patientId: req.user._id, doctorId, appointmentId, rating, comment, type: type || 'doctor',
    });
    if (appointmentId) {
      await Appointment.findByIdAndUpdate(appointmentId, { feedbackId: feedback._id });
    }
    res.status(201).json({ success: true, feedback });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/my-feedback', authenticate, async (req, res) => {
  try {
    const feedbacks = await Feedback.find({ patientId: req.user._id })
      .populate('doctorId', 'name specialization').sort({ createdAt: -1 });
    res.json({ success: true, feedbacks });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
