const { getAuth } = require('../config/firebase');
const User = require('../models/User');

// ── In-memory token cache ────────────────────────────────────────────────────
// Firebase tokens are valid for 1 hour. We cache the decoded result for 5 min
// so repeated API calls (dashboard loading 5 resources at once) skip the
// Google network round-trip for every request after the first.
const TOKEN_CACHE = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

async function verifyTokenCached(token) {
  const cached = TOKEN_CACHE.get(token);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.decoded;
  }
  const decoded = await getAuth().verifyIdToken(token);
  TOKEN_CACHE.set(token, { decoded, expiresAt: Date.now() + CACHE_TTL_MS });
  // Prevent unbounded growth — prune stale entries every 500 cache sets
  if (TOKEN_CACHE.size % 500 === 0) {
    const now = Date.now();
    for (const [k, v] of TOKEN_CACHE) {
      if (now >= v.expiresAt) TOKEN_CACHE.delete(k);
    }
  }
  return decoded;
}

// ── User cache ───────────────────────────────────────────────────────────────
// Avoid hitting MongoDB on every API call for the same user within 2 minutes.
const USER_CACHE = new Map();
const USER_CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes

async function findUserCached(uid) {
  const cached = USER_CACHE.get(uid);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.user;
  }
  const user = await User.findOne({ uid }).lean();
  if (user) {
    USER_CACHE.set(uid, { user, expiresAt: Date.now() + USER_CACHE_TTL_MS });
  }
  return user;
}

// Call this after profile updates to invalidate the cached user
const invalidateUserCache = (uid) => USER_CACHE.delete(uid);

// Doctor accounts (keep in sync with authController.js)
const DOCTOR_ACCOUNTS = [
  { email: 'dr.alihassan@neuroscan.com',     name: 'Dr. Ali Hassan',      specialization: 'Neurology', experience: 12, availability: [{ day: 'Monday', slots: ['10:00','11:00','12:00','15:00','16:00','17:00'] },{ day: 'Wednesday', slots: ['10:00','11:00','12:00','15:00','16:00'] },{ day: 'Friday', slots: ['09:00','10:00','11:00','12:00'] },{ day: 'Saturday', slots: ['09:00','10:00','11:00'] }] },
  { email: 'dr.sarahkhan@neuroscan.com',     name: 'Dr. Sarah Khan',      specialization: 'Neurology', experience: 6,  availability: [{ day: 'Tuesday', slots: ['08:00','09:00','10:00','13:00','14:00','15:00'] },{ day: 'Thursday', slots: ['08:00','09:00','10:00','13:00','14:00','15:00'] },{ day: 'Saturday', slots: ['09:00','10:00','11:00','12:00'] }] },
  { email: 'dr.omarmirza@neuroscan.com',     name: 'Dr. Omar Mirza',      specialization: 'Neurology', experience: 15, availability: [{ day: 'Monday', slots: ['08:00','09:00','10:00','11:00','14:00','15:00'] },{ day: 'Tuesday', slots: ['08:00','09:00','10:00','14:00','15:00'] },{ day: 'Thursday', slots: ['09:00','10:00','11:00','15:00','16:00'] },{ day: 'Friday', slots: ['08:00','09:00','10:00','11:00'] }] },
  { email: 'dr.anamtariq@neuroscan.com',     name: 'Dr. Anam Tariq',      specialization: 'Neurology', experience: 4,  availability: [{ day: 'Monday', slots: ['13:00','14:00','15:00','16:00','17:00'] },{ day: 'Wednesday', slots: ['13:00','14:00','15:00','16:00','17:00'] },{ day: 'Friday', slots: ['13:00','14:00','15:00','16:00'] },{ day: 'Saturday', slots: ['10:00','11:00','12:00','13:00'] }] },
  { email: 'dr.bilalchaudhry@neuroscan.com', name: 'Dr. Bilal Chaudhry',  specialization: 'Neurology', experience: 10, availability: [{ day: 'Tuesday', slots: ['09:00','10:00','11:00','12:00','14:00','15:00'] },{ day: 'Wednesday', slots: ['09:00','10:00','11:00','14:00','15:00','16:00'] },{ day: 'Thursday', slots: ['09:00','10:00','11:00','14:00','15:00'] },{ day: 'Saturday', slots: ['11:00','12:00','13:00'] }] },
];

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = await verifyTokenCached(token);

    let user = await findUserCached(decoded.uid);

    if (!user) {
      const email = decoded.email || '';
      const doctorAccount = DOCTOR_ACCOUNTS.find(d => d.email === email);

      if (doctorAccount) {
        user = await User.findOneAndUpdate(
          { uid: decoded.uid },
          { $setOnInsert: {
              uid: decoded.uid, email,
              name: doctorAccount.name, role: 'doctor',
              specialization: doctorAccount.specialization,
              experience: doctorAccount.experience,
              availability: doctorAccount.availability,
            }
          },
          { upsert: true, new: true, lean: true }
        );
        USER_CACHE.set(decoded.uid, { user, expiresAt: Date.now() + USER_CACHE_TTL_MS });
      } else {
        return res.status(401).json({ success: false, message: 'User not registered. Please sign up first.' });
      }
    }

    req.user = user;
    req.firebaseUser = decoded;
    next();
  } catch (error) {
    console.error('Auth error:', error.message);
    res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
};

const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Access denied' });
  }
  next();
};

module.exports = { authenticate, authorize, invalidateUserCache };
