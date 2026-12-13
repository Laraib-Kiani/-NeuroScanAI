const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const MRIScan = require('../models/MRIScan');
const Prescription = require('../models/Prescription');

// Doctor dashboard stats
router.get('/dashboard', authenticate, authorize('doctor'), async (req, res) => {
  try {
    const doctorId = req.user._id;
    const [appointments, totalPatients, pendingAppts, completedAppts] = await Promise.all([
      Appointment.find({ doctorId }).populate('patientId', 'name email phone').populate('mriScanId').sort({ date: -1 }).limit(10),
      Appointment.distinct('patientId', { doctorId }),
      Appointment.countDocuments({ doctorId, status: 'confirmed' }),
      Appointment.countDocuments({ doctorId, status: 'completed' }),
    ]);

    const upcomingMeetings = await Appointment.find({
      doctorId, consultationType: 'online', status: 'confirmed', date: { $gte: new Date() }
    }).populate('patientId', 'name email').sort({ date: 1 }).limit(5);

    const mriScans = await MRIScan.find({
      patientId: { $in: totalPatients }
    }).populate('patientId', 'name email').sort({ createdAt: -1 }).limit(10);

    res.json({
      success: true,
      stats: {
        totalPatients: totalPatients.length,
        pendingAppointments: pendingAppts,
        completedConsultations: completedAppts,
        totalMRIs: mriScans.length,
      },
      recentAppointments: appointments,
      upcomingMeetings,
      recentMRIs: mriScans,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get all patients seen by doctor
router.get('/patients', authenticate, authorize('doctor'), async (req, res) => {
  try {
    const patientIds = await Appointment.distinct('patientId', { doctorId: req.user._id });
    const patients = await User.find({ _id: { $in: patientIds } }).select('-__v');
    res.json({ success: true, patients });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get patient full history
router.get('/patient/:patientId/history', authenticate, authorize('doctor'), async (req, res) => {
  try {
    const [appointments, scans, prescriptions] = await Promise.all([
      Appointment.find({ patientId: req.params.patientId, doctorId: req.user._id }).sort({ date: -1 }),
      MRIScan.find({ patientId: req.params.patientId }).sort({ createdAt: -1 }),
      Prescription.find({ patientId: req.params.patientId, doctorId: req.user._id }).sort({ createdAt: -1 }),
    ]);
    const patient = await User.findById(req.params.patientId).select('-__v');
    res.json({ success: true, patient, appointments, scans, prescriptions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
