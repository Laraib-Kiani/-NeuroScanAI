import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/shared/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { updateProfile } from '../utils/api';
import toast from 'react-hot-toast';
import styles from './EditProfilePage.module.css';

export default function EditProfilePage() {
  const { dbUser, refreshDbUser } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name:           dbUser?.name          || '',
    phone:          dbUser?.phone         || '',
    gender:         dbUser?.gender        || '',
    dateOfBirth:    dbUser?.dateOfBirth   ? dbUser.dateOfBirth.substring(0, 10) : '',
    address:        dbUser?.address       || '',
    medicalHistory: dbUser?.medicalHistory || '',
  });
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Name is required');
    setSaving(true);
    try {
      await updateProfile(form);
      await refreshDbUser();
      toast.success('Profile updated successfully! ✅');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  // Show first 2 initials of name in avatar
  const initials = (dbUser?.name || 'U')
    .split(' ')
    .map(w => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <DashboardLayout title="Edit Profile" subtitle="Update your personal information">
      <div className={styles.profilePage}>
        <form onSubmit={handleSave} className={styles.profileForm}>

          {/* ── Avatar banner ── */}
          <div className={styles.avatarSection}>
            <div className={styles.avatar}>{initials}</div>
            <div>
              <div className={styles.avatarName}>{dbUser?.name}</div>
              <div className={styles.avatarRole}>
                {dbUser?.role === 'doctor' ? '👨‍⚕️ Neurologist' : '🏥 Patient'}
              </div>
              <div className={styles.avatarEmail}>{dbUser?.email}</div>
            </div>
          </div>

          {/* ── Personal Information ── */}
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>👤 Personal Information</h3>

            <div className={styles.grid2}>
              <div className={styles.field}>
                <label>Full Name <span className={styles.required}>*</span></label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Your full name"
                  required
                />
              </div>
              <div className={styles.field}>
                <label>Phone Number</label>
                <input
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="+92 300 0000000"
                  type="tel"
                />
              </div>
              <div className={styles.field}>
                <label>Gender</label>
                <select name="gender" value={form.gender} onChange={handleChange}>
                  <option value="">Select gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                  <option value="prefer-not-to-say">Prefer not to say</option>
                </select>
              </div>
              <div className={styles.field}>
                <label>Date of Birth</label>
                <input
                  name="dateOfBirth"
                  value={form.dateOfBirth}
                  onChange={handleChange}
                  type="date"
                  max={new Date().toISOString().split('T')[0]}
                />
              </div>
            </div>

            <div className={styles.field}>
              <label>Address</label>
              <input
                name="address"
                value={form.address}
                onChange={handleChange}
                placeholder="City, Country"
              />
            </div>
          </div>

          {/* ── Medical History (patients only) ── */}
          {dbUser?.role === 'patient' && (
            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>🏥 Medical History</h3>
              <div className={styles.field}>
                <label>Relevant Medical History</label>
                <textarea
                  name="medicalHistory"
                  value={form.medicalHistory}
                  onChange={handleChange}
                  rows={4}
                  placeholder="e.g. diabetes, hypertension, previous surgeries, family history of Alzheimer's..."
                  style={{ resize: 'vertical' }}
                />
                <span className={styles.hint}>
                  This helps your neurologist provide better care.
                </span>
              </div>
            </div>
          )}

          {/* ── Read-only Account Info ── */}
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>🔒 Account Information</h3>
            <div className={styles.readonlyGrid}>
              <div className={styles.readonlyField}>
                <label>Email Address</label>
                <div className={styles.readonlyValue}>{dbUser?.email}</div>
                <span className={styles.hint}>Email cannot be changed</span>
              </div>
              <div className={styles.readonlyField}>
                <label>Account Role</label>
                <div className={styles.readonlyValue} style={{ textTransform: 'capitalize' }}>
                  {dbUser?.role}
                </div>
              </div>
              <div className={styles.readonlyField}>
                <label>Member Since</label>
                <div className={styles.readonlyValue}>
                  {dbUser?.createdAt
                    ? new Date(dbUser.createdAt).toLocaleDateString('en-US', {
                        year: 'numeric', month: 'long', day: 'numeric',
                      })
                    : '—'}
                </div>
              </div>
            </div>
          </div>

          {/* ── Action Buttons ── */}
          <div className={styles.actions}>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ padding: '13px 36px', fontSize: 15 }}
              disabled={saving}
            >
              {saving ? 'Saving...' : '💾 Save Changes'}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '13px 28px' }}
              onClick={() => navigate('/dashboard')}
            >
              ← Cancel
            </button>
          </div>

        </form>
      </div>
    </DashboardLayout>
  );
}
