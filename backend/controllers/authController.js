const User = require('../models/User');
const { getAuth } = require('../config/firebase');

// ============================================================
//  DOCTOR ACCOUNTS
//  EMAIL                          PASSWORD
//  dr.alihassan@neuroscan.com     Ali@12345
//  dr.sarahkhan@neuroscan.com     Sarah@123
//  dr.omarmirza@neuroscan.com     Omar@1234
//  dr.anamtariq@neuroscan.com     Anam@1234
//  dr.bilalchaudhry@neuroscan.com Bilal@123
// ============================================================
const DOCTOR_ACCOUNTS = [
  {
    email: 'dr.alihassan@neuroscan.com',
    name: 'Dr. Ali Hassan',
    specialization: 'Neurology',
    experience: 12,
    availability: [
      { day: 'Monday',    slots: ['10:00','11:00','12:00','15:00','16:00','17:00'] },
      { day: 'Wednesday', slots: ['10:00','11:00','12:00','15:00','16:00'] },
      { day: 'Friday',    slots: ['09:00','10:00','11:00','12:00'] },
      { day: 'Saturday',  slots: ['09:00','10:00','11:00'] },
    ],
  },
  {
    email: 'dr.sarahkhan@neuroscan.com',
    name: 'Dr. Sarah Khan',
    specialization: 'Neurology',
    experience: 6,
    availability: [
      { day: 'Tuesday',   slots: ['08:00','09:00','10:00','13:00','14:00','15:00'] },
      { day: 'Thursday',  slots: ['08:00','09:00','10:00','13:00','14:00','15:00'] },
      { day: 'Saturday',  slots: ['09:00','10:00','11:00','12:00'] },
    ],
  },
  {
    email: 'dr.omarmirza@neuroscan.com',
    name: 'Dr. Omar Mirza',
    specialization: 'Neurology',
    experience: 15,
    availability: [
      { day: 'Monday',    slots: ['08:00','09:00','10:00','11:00','14:00','15:00'] },
      { day: 'Tuesday',   slots: ['08:00','09:00','10:00','14:00','15:00'] },
      { day: 'Thursday',  slots: ['09:00','10:00','11:00','15:00','16:00'] },
      { day: 'Friday',    slots: ['08:00','09:00','10:00','11:00'] },
    ],
  },
  {
    email: 'dr.anamtariq@neuroscan.com',
    name: 'Dr. Anam Tariq',
    specialization: 'Neurology',
    experience: 4,
    availability: [
      { day: 'Monday',    slots: ['13:00','14:00','15:00','16:00','17:00'] },
      { day: 'Wednesday', slots: ['13:00','14:00','15:00','16:00','17:00'] },
      { day: 'Friday',    slots: ['13:00','14:00','15:00','16:00'] },
      { day: 'Saturday',  slots: ['10:00','11:00','12:00','13:00'] },
    ],
  },
  {
    email: 'dr.bilalchaudhry@neuroscan.com',
    name: 'Dr. Bilal Chaudhry',
    specialization: 'Neurology',
    experience: 10,
    availability: [
      { day: 'Tuesday',   slots: ['09:00','10:00','11:00','12:00','14:00','15:00'] },
      { day: 'Wednesday', slots: ['09:00','10:00','11:00','14:00','15:00','16:00'] },
      { day: 'Thursday',  slots: ['09:00','10:00','11:00','14:00','15:00'] },
      { day: 'Saturday',  slots: ['11:00','12:00','13:00'] },
    ],
  },
];

exports.DOCTOR_ACCOUNTS = DOCTOR_ACCOUNTS;

exports.register = async (req, res) => {
  try {
    const { uid, email, name, phone, idToken } = req.body;

    // Verify token — run in parallel with DB lookup for speed
    const [decoded, existingUser] = await Promise.all([
      getAuth().verifyIdToken(idToken),
      User.findOne({ uid }).lean(),
    ]);

    if (decoded.uid !== uid) {
      return res.status(401).json({ success: false, message: 'Token mismatch' });
    }

    // Already registered — return immediately, no extra work
    if (existingUser) {
      return res.status(200).json({ success: true, user: existingUser });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const doctorAccount = DOCTOR_ACCOUNTS.find(
      d => d.email.toLowerCase() === normalizedEmail
    );

    const userData = doctorAccount
      ? {
          uid,
          email: normalizedEmail,
          phone: phone || '',
          name: doctorAccount.name,
          role: 'doctor',
          specialization: doctorAccount.specialization,
          experience: doctorAccount.experience,
          availability: doctorAccount.availability,
        }
      : { uid, email: normalizedEmail, name, role: 'patient', phone: phone || '' };

    // Use findOneAndUpdate with upsert to handle any race conditions safely
    const user = await User.findOneAndUpdate(
      { uid },
      { $setOnInsert: userData },
      { upsert: true, new: true, runValidators: true, lean: true }
    );

    // NOTE: Firestore sync removed — it was adding 400-800ms of latency
    // with no benefit since auth is handled entirely by Firebase Auth + MongoDB.

    res.status(201).json({ success: true, user });
  } catch (error) {
    console.error('Register error:', error);
    if (error.code === 11000) {
      try {
        const user = await User.findOne({ uid: req.body.uid }).lean();
        if (user) return res.status(200).json({ success: true, user });
      } catch (_) {}
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { uid, idToken } = req.body;

    // Run token verification and DB lookup in parallel
    const [decoded, user] = await Promise.all([
      getAuth().verifyIdToken(idToken),
      User.findOne({ uid }),
    ]);

    if (decoded.uid !== uid) {
      return res.status(401).json({ success: false, message: 'Token mismatch' });
    }

    if (user) {
      // Fire lastLogin update without awaiting — don't block the response
      User.findByIdAndUpdate(user._id, { lastLogin: new Date() }).catch(() => {});
      return res.json({ success: true, user });
    }

    // User not in MongoDB — check if it's a doctor account
    const email = (decoded.email || '').toLowerCase().trim();
    const doctorAccount = DOCTOR_ACCOUNTS.find(d => d.email.toLowerCase() === email);

    if (doctorAccount) {
      const newUser = await User.findOneAndUpdate(
        { uid },
        {
          $setOnInsert: {
            uid,
            email,
            phone: '',
            name: doctorAccount.name,
            role: 'doctor',
            specialization: doctorAccount.specialization,
            experience: doctorAccount.experience,
            availability: doctorAccount.availability,
          },
        },
        { upsert: true, new: true, lean: true }
      );
      return res.json({ success: true, user: newUser });
    }

    return res.status(404).json({
      success: false,
      message: 'User not found. Please register first.',
    });
  } catch (error) {
    console.error('Login error:', error);
    if (error.code === 11000) {
      try {
        const user = await User.findOne({ uid: req.body.uid }).lean();
        if (user) return res.json({ success: true, user });
      } catch (_) {}
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMe = async (req, res) => {
  res.json({ success: true, user: req.user });
};

exports.updateProfile = async (req, res) => {
  try {
    const { name, phone, dateOfBirth, gender, address, medicalHistory } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name, phone, dateOfBirth, gender, address, medicalHistory },
      { new: true }
    );
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
