const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const Appointment = require('../models/Appointment');
const User = require('../models/User');
const { v4: uuidv4 } = require('uuid');

// Generate meeting link
// ─ Jitsi:      real working room on meet.jit.si (no account needed)
// ─ Google Meet: redirect to meet.new which opens a fresh Google Meet room
// ─ Zoom:        redirect to zoom.us/start which starts a new Zoom meeting
function generateMeetingLink(platform, appointmentId) {
  // Deterministic, URL-safe room name — same for both patient and doctor
  const roomName = `NeuroScanAI-${appointmentId.toString().replace(/[^a-zA-Z0-9]/g, '').slice(-12)}`;

  switch (platform) {
    case 'jitsi':
      // meet.jit.si rooms are free, instant, no account required — just open the URL
      return {
        link: `https://meet.jit.si/${roomName}`,
        id:   roomName,
      };

    case 'googlemeet':
      // meet.new instantly creates a new Google Meet room (requires Google login)
      // We append the room hint so both parties can coordinate
      return {
        link: `https://meet.new`,
        id:   roomName,
        note: `Google Meet: click the link to start a new room, then share the room code with the other party.`,
      };

    case 'zoom':
      // zoom.us/start/videomeeting opens Zoom desktop/web and starts a new meeting
      return {
        link: `https://zoom.us/start/videomeeting`,
        id:   roomName,
        note: `Zoom: click the link to start a new Zoom meeting, then share the invite link.`,
      };

    default:
      return {
        link: `https://meet.jit.si/${roomName}`,
        id:   roomName,
      };
  }
}

// Get available doctors (all doctors regardless of specialization)
router.get('/doctors', authenticate, async (req, res) => {
  try {
    const doctors = await User.find({ role: 'doctor' })
      .select('name email specialization experience availability avatar');
    res.json({ success: true, doctors });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get available slots for a doctor
router.get('/slots/:doctorId', authenticate, async (req, res) => {
  try {
    const { date } = req.query;
    const doctor = await User.findById(req.params.doctorId);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });

    // Use noon UTC to avoid timezone day-shift issues
    const dayName = new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long' });
    const dayAvailability = doctor.availability.find(a => a.day === dayName);

    if (!dayAvailability) {
      return res.json({ success: true, slots: [] });
    }

    // Get booked slots for that date (normalize to UTC midnight)
    const slotDate = new Date(date);
    slotDate.setUTCHours(0, 0, 0, 0);
    const booked = await Appointment.find({
      doctorId: req.params.doctorId,
      date: { $gte: slotDate, $lt: new Date(slotDate.getTime() + 86400000) },
      status: { $in: ['pending', 'confirmed'] },
    });
    const bookedSlots = booked.map(a => a.timeSlot);

    const available = dayAvailability.slots.filter(s => !bookedSlots.includes(s));
    res.json({ success: true, slots: available });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Book appointment
router.post('/book', authenticate, authorize('patient'), async (req, res) => {
  try {
    const { doctorId, date, timeSlot, consultationType, platform, mriScanId, notes } = req.body;

    // Normalize date to midnight UTC to match stored dates precisely
    const bookingDate = new Date(date);
    bookingDate.setUTCHours(0, 0, 0, 0);
    const nextDay = new Date(bookingDate.getTime() + 86400000);

    // Check slot availability (exclude cancelled appointments)
    const existing = await Appointment.findOne({
      doctorId,
      date: { $gte: bookingDate, $lt: nextDay },
      timeSlot,
      status: { $in: ['pending', 'confirmed'] },
    });
    if (existing) {
      return res.status(400).json({ success: false, message: 'This time slot has already been booked. Please choose a different slot.' });
    }

    const appointmentData = {
      patientId: req.user._id,
      doctorId,
      date: bookingDate,
      timeSlot,
      consultationType,
      mriScanId: mriScanId || undefined,
      notes,
      status: 'confirmed',
    };

    let appointment;
    try {
      appointment = await Appointment.create(appointmentData);
    } catch (createError) {
      // Handle MongoDB duplicate key error from legacy unique index
      if (createError.code === 11000) {
        return res.status(400).json({ success: false, message: 'This time slot has already been booked. Please choose a different slot.' });
      }
      throw createError;
    }

    // Generate the meeting link using the real appointment _id
    if (consultationType === 'online' && platform) {
      const meeting = generateMeetingLink(platform, appointment._id);
      appointment.platform    = platform;
      appointment.meetingLink = meeting.link;
      appointment.meetingId   = meeting.id;
      if (meeting.note) appointment.meetingNote = meeting.note;
      await appointment.save();
    }

    await appointment.populate(['patientId', 'doctorId', 'mriScanId']);

    // Notify doctor AND patient via socket
    const io = req.app.get('io');
    io.to(doctorId.toString()).emit('new-appointment', appointment);
    io.to(req.user._id.toString()).emit('appointment-updated', appointment);

    res.status(201).json({ success: true, appointment });
  } catch (error) {
    console.error('Book appointment error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Patient's appointments
router.get('/my-appointments', authenticate, async (req, res) => {
  try {
    const appointments = await Appointment.find({ patientId: req.user._id })
      .populate('doctorId', 'name email specialization avatar')
      .populate('mriScanId')
      .populate('prescriptionId')
      .sort({ date: -1 });
    res.json({ success: true, appointments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Doctor's appointments
router.get('/doctor-appointments', authenticate, authorize('doctor'), async (req, res) => {
  try {
    const appointments = await Appointment.find({ doctorId: req.user._id })
      .populate('patientId', 'name email phone gender dateOfBirth')
      .populate('mriScanId')
      .populate('prescriptionId')
      .sort({ date: -1 });
    res.json({ success: true, appointments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update appointment status
router.patch('/:id/status', authenticate, async (req, res) => {
  try {
    const { status } = req.body;
    const appointment = await Appointment.findByIdAndUpdate(
      req.params.id, { status }, { new: true }
    )
      .populate('patientId', 'name email')
      .populate('doctorId', 'name email specialization avatar');

    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    const io = req.app.get('io');

    // Patient ko notify karo
    io.to(appointment.patientId._id.toString()).emit('appointment-updated', appointment);

    // Jab completed ya cancelled ho — doctor dashboard refresh ho
    // Taake slot turant free dikhe booking page par
    if (status === 'completed' || status === 'cancelled') {
      io.to(appointment.doctorId._id.toString()).emit('new-appointment', appointment);
    }

    res.json({ success: true, appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get single appointment
router.get('/:id', authenticate, async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('patientId', 'name email phone')
      .populate('doctorId', 'name email specialization avatar')
      .populate('mriScanId')
      .populate('prescriptionId');
    res.json({ success: true, appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
