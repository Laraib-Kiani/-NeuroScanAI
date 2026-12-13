import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import styles from './AuthPage.module.css';

// 10 countries with dial codes and digit counts after the country code
const COUNTRIES = [
  { code: '+92',  flag: '🇵🇰', name: 'Pakistan',      digits: 10, placeholder: '3001234567'  },
  { code: '+1',   flag: '🇺🇸', name: 'USA/Canada',    digits: 10, placeholder: '2025551234'  },
  { code: '+44',  flag: '🇬🇧', name: 'UK',            digits: 10, placeholder: '7911123456'  },
  { code: '+91',  flag: '🇮🇳', name: 'India',         digits: 10, placeholder: '9876543210'  },
  { code: '+971', flag: '🇦🇪', name: 'UAE',           digits: 9,  placeholder: '501234567'   },
  { code: '+966', flag: '🇸🇦', name: 'Saudi Arabia',  digits: 9,  placeholder: '512345678'   },
  { code: '+49',  flag: '🇩🇪', name: 'Germany',       digits: 10, placeholder: '1511234567'  },
  { code: '+86',  flag: '🇨🇳', name: 'China',         digits: 11, placeholder: '13812345678' },
  { code: '+61',  flag: '🇦🇺', name: 'Australia',     digits: 9,  placeholder: '412345678'   },
  { code: '+33',  flag: '🇫🇷', name: 'France',        digits: 9,  placeholder: '612345678'   },
];

export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [dialCode, setDialCode] = useState(COUNTRIES[0]);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handle = (e) => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const handlePhoneChange = (e) => {
    // Only allow digits
    const val = e.target.value.replace(/\D/g, '');
    setPhoneNumber(val);
  };

  const validatePhone = () => {
    if (!phoneNumber) return true; // optional
    if (phoneNumber.length !== dialCode.digits) {
      toast.error(`Phone number must be exactly ${dialCode.digits} digits for ${dialCode.name} (${dialCode.code})`);
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm) return toast.error('Passwords do not match');
    if (form.password.length < 6) return toast.error('Password must be at least 6 characters');
    if (!validatePhone()) return;

    const fullPhone = phoneNumber ? `${dialCode.code}${phoneNumber}` : '';
    setLoading(true);
    try {
      const user = await register(form.email, form.password, form.name, fullPhone);
      toast.success(`Account created! Welcome, ${user.name}!`);
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.authPage}>
      <div className={styles.authLeft}>
        <div className={styles.authBrand}>
          <div className={styles.brandLogo}>🧠</div>
          <h1>NeuroScan<span>AI</span></h1>
          <p>Your complete neurological<br />health companion</p>
        </div>
        <div className={styles.authFeatureList}>
          {['AI-powered cognitive screening', 'ViT MRI analysis (4 stages)', 'Book certified neurologists', 'Digital prescriptions & reports'].map((f, i) => (
            <div key={i} className={styles.featureItem}><span>✓</span>{f}</div>
          ))}
        </div>
      </div>
      <div className={styles.authRight}>
        <div className={styles.authCard}>
          <div className={styles.authCardHeader}>
            <h2>Create Account</h2>
            <p>Join NeuroScanAI for free</p>
          </div>
          <form onSubmit={handleSubmit} className={styles.authForm}>
            <div className={styles.formGroup}>
              <label>Full Name</label>
              <input name="name" placeholder="Your full name" value={form.name} onChange={handle} required />
            </div>

            {/* Phone with country code dropdown */}
            <div className={styles.formGroup}>
              <label>Phone Number <span style={{ color: '#94a3b8', fontWeight: 400 }}>(optional)</span></label>
              <div className={styles.phoneRow}>
                <select
                  className={styles.dialSelect}
                  value={dialCode.code}
                  onChange={e => {
                    const c = COUNTRIES.find(c => c.code === e.target.value);
                    setDialCode(c);
                    setPhoneNumber(''); // reset on country change
                  }}
                >
                  {COUNTRIES.map(c => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {c.code} {c.name}
                    </option>
                  ))}
                </select>
                <input
                  className={styles.phoneInput}
                  type="tel"
                  inputMode="numeric"
                  placeholder={dialCode.placeholder}
                  value={phoneNumber}
                  onChange={handlePhoneChange}
                  maxLength={dialCode.digits}
                />
              </div>
              <div className={styles.phoneHint}>
                {dialCode.flag} {dialCode.code} + {dialCode.digits} digits required
              </div>
            </div>

            <div className={styles.formGroup}>
              <label>Email Address</label>
              <input type="email" name="email" placeholder="your@email.com" value={form.email} onChange={handle} required />
            </div>
            <div className={styles.formRow}>
              <div className={styles.formGroup}>
                <label>Password</label>
                <input type="password" name="password" placeholder="Min 6 characters" value={form.password} onChange={handle} required />
              </div>
              <div className={styles.formGroup}>
                <label>Confirm Password</label>
                <input type="password" name="confirm" placeholder="Repeat password" value={form.confirm} onChange={handle} required />
              </div>
            </div>
            <button type="submit" className={`btn btn-primary ${styles.submitBtn}`} disabled={loading}>
              {loading ? <><span className={styles.btnSpinner} />Creating account...</> : 'Create Account →'}
            </button>
          </form>
          <p className={styles.authSwitch}>
            Already have an account? <Link to="/login">Sign In</Link>
          </p>
          <Link to="/" className={styles.backHome}>← Back to Home</Link>
        </div>
      </div>
    </div>
  );
}
