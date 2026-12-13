const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { uploadPrescription } = require('../config/cloudinary');
const Prescription = require('../models/Prescription');
const Appointment = require('../models/Appointment');

// Write prescription (text form)
router.post('/write', authenticate, authorize('doctor'), async (req, res) => {
  try {
    const { patientId, appointmentId, mriScanId, medications, diagnosis, notes, followUpDate } = req.body;

    const prescription = await Prescription.create({
      patientId,
      doctorId: req.user._id,
      appointmentId,
      mriScanId,
      medications,
      diagnosis,
      notes,
      followUpDate,
      type: 'written',
    });

    if (appointmentId) {
      await Appointment.findByIdAndUpdate(appointmentId, {
        prescriptionId: prescription._id,
        status: 'completed',   // Mark complete so feedback prompt shows
      });
    }

    // Notify patient
    const io = req.app.get('io');
    io.to(patientId.toString()).emit('prescription-ready', { prescriptionId: prescription._id });

    const populated = await prescription.populate('doctorId', 'name specialization licenseNumber');
    res.status(201).json({ success: true, prescription: populated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Upload prescription file
router.post('/upload', authenticate, authorize('doctor'), uploadPrescription.single('prescription'), async (req, res) => {
  try {
    const { patientId, appointmentId, mriScanId, notes } = req.body;

    const prescription = await Prescription.create({
      patientId,
      doctorId: req.user._id,
      appointmentId,
      mriScanId,
      notes,
      fileUrl: req.file.path || req.file.secure_url,
      cloudinaryPublicId: req.file.filename || req.file.public_id,
      type: 'uploaded',
    });

    if (appointmentId) {
      await Appointment.findByIdAndUpdate(appointmentId, {
        prescriptionId: prescription._id,
        status: 'completed',   // Mark complete so patient gets feedback prompt
      });
    }

    const io = req.app.get('io');
    io.to(patientId.toString()).emit('prescription-ready', { prescriptionId: prescription._id });

    res.status(201).json({ success: true, prescription });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get doctor's own prescriptions (all types including uploaded)
router.get('/doctor-prescriptions', authenticate, authorize('doctor'), async (req, res) => {
  try {
    const prescriptions = await Prescription.find({ doctorId: req.user._id })
      .populate('patientId', 'name email')
      .populate('appointmentId', 'date timeSlot')
      .sort({ createdAt: -1 });
    res.json({ success: true, prescriptions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get patient prescriptions — ALL types including uploaded files
router.get('/my-prescriptions', authenticate, async (req, res) => {
  try {
    const prescriptions = await Prescription.find({ patientId: req.user._id })
      .populate('doctorId', 'name specialization licenseNumber avatar')
      .populate('mriScanId', 'prediction imageUrl')
      .sort({ createdAt: -1 });
    res.json({ success: true, prescriptions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get single prescription — accessible by both doctor and patient
router.get('/:id', authenticate, async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id)
      .populate('doctorId', 'name specialization licenseNumber')
      .populate('patientId', 'name email dateOfBirth gender')
      .populate('mriScanId');
    if (!prescription) return res.status(404).json({ success: false, message: 'Not found' });
    // Only the patient it belongs to, or the doctor who wrote it, can see it
    const userId = req.user._id.toString();
    const isOwner = prescription.patientId?._id?.toString() === userId || prescription.doctorId?._id?.toString() === userId;
    if (!isOwner) return res.status(403).json({ success: false, message: 'Access denied' });
    res.json({ success: true, prescription });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
