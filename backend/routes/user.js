const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const User = require('../models/User');
const MRIScan = require('../models/MRIScan');
const Appointment = require('../models/Appointment');
const Payment = require('../models/Payment');
const Prescription = require('../models/Prescription');
const Feedback = require('../models/Feedback');
const ExpertSession = require('../models/ExpertSession');

// Patient dashboard summary
router.get('/dashboard', authenticate, async (req, res) => {
  try {
    const patientId = req.user._id;
    const [scans, appointments, payments, prescriptions, feedbacks, sessions] = await Promise.all([
      MRIScan.find({ patientId }).sort({ createdAt: -1 }),
      Appointment.find({ patientId })
        .populate('doctorId', 'name specialization avatar')
        .populate('prescriptionId')
        .populate('feedbackId', '_id')
        .sort({ date: -1 }),
      Payment.find({ patientId }).sort({ createdAt: -1 }),
      Prescription.find({ patientId })
        .populate('doctorId', 'name specialization')
        .sort({ createdAt: -1 }),
      Feedback.find({ patientId }).sort({ createdAt: -1 }),
      ExpertSession.find({ patientId }).sort({ createdAt: -1 }).limit(5),
    ]);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const upcomingAppointments = appointments.filter(a =>
      new Date(a.date) >= todayStart && ['confirmed', 'pending'].includes(a.status)
    );
    const completedAppointments = appointments.filter(a => a.status === 'completed');
    const completedScans = scans.filter(s => s.status === 'completed');

    res.json({
      success: true,
      summary: {
        totalScans: scans.length,
        completedScans: completedScans.length,
        totalAppointments: appointments.length,
        upcomingAppointments: upcomingAppointments.length,
        completedAppointments: completedAppointments.length,
        totalPayments: payments.length,
        totalPrescriptions: prescriptions.length,
      },
      recentScans: scans.slice(0, 5),
      upcomingAppointments: upcomingAppointments.slice(0, 5),
      recentAppointments: appointments.slice(0, 10),
      recentPayments: payments.slice(0, 5),
      prescriptions: prescriptions.slice(0, 5),
      feedbacks,
      recentSessions: sessions,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
