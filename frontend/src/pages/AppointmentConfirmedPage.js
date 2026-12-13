import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import DashboardLayout from '../components/shared/DashboardLayout';
import { getAppointment, updateAppointmentStatus } from '../utils/api';
import toast from 'react-hot-toast';
import styles from './AppointmentConfirmedPage.module.css';

export default function AppointmentConfirmedPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [apt, setApt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    getAppointment(id)
      .then(r => setApt(r.data.appointment))
      .catch(() => toast.error('Failed to load appointment'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) return;
    setCancelling(true);
    try {
      await updateAppointmentStatus(id, 'cancelled');
      setApt(prev => ({ ...prev, status: 'cancelled' }));
      toast.success('Appointment cancelled successfully.');
      // Navigate to dashboard after 1.5s so dashboard refreshes
      setTimeout(() => navigate('/dashboard'), 1500);
    } catch {
      toast.error('Failed to cancel appointment.');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return (
    <DashboardLayout>
      <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <div className="spinner" style={{ width: 40, height: 40 }} />
      </div>
    </DashboardLayout>
  );

  if (!apt) return (
    <DashboardLayout>
      <div style={{ textAlign: 'center', padding: 60 }}>Appointment not found.</div>
    </DashboardLayout>
  );

  const isCancelled = apt.status === 'cancelled';
  const isOnline = apt.consultationType === 'online';

  return (
    <DashboardLayout title="Appointment Confirmed" subtitle="Your consultation has been scheduled">
      <div className={styles.wrapper}>

        {/* Hero Banner */}
        <div className={`${styles.heroBanner} ${isCancelled ? styles.cancelled : ''}`}>
          <div className={styles.heroIcon}>
            {isCancelled ? '❌' : '✅'}
          </div>
          <div className={styles.heroText}>
            <h2>{isCancelled ? 'Appointment Cancelled' : 'Appointment Confirmed!'}</h2>
            <p>Booking ID: <span className={styles.bookingId}>{apt._id}</span></p>
          </div>
          <div className={`${styles.statusBadge} ${isCancelled ? styles.badgeCancelled : styles.badgeConfirmed}`}>
            {(apt.status || 'confirmed').toUpperCase()}
          </div>
        </div>

        {/* Details Grid */}
        <div className={styles.detailsGrid}>
          {/* Doctor Card */}
          <div className={`card ${styles.card}`}>
            <h4 className={styles.cardLabel}>👨‍⚕️ Doctor Information</h4>
            <div className={styles.doctorRow}>
              <div className={styles.docAvatar}>
                {apt.doctorId?.avatar
                  ? <img src={apt.doctorId.avatar} alt={apt.doctorId.name} style={{width:'100%',height:'100%',borderRadius:'50%',objectFit:'cover'}} />
                  : apt.doctorId?.name?.charAt(0) || 'D'
                }
              </div>
              <div>
                <div className={styles.docName}>{apt.doctorId?.name || 'Neurologist'}</div>
                <div className={styles.docSpec}>🧠 {apt.doctorId?.specialization || 'Neurology'}</div>
                <div className={styles.docEmail}>{apt.doctorId?.email}</div>
              </div>
            </div>
          </div>

          {/* Appointment Details */}
          <div className={`card ${styles.card}`}>
            <h4 className={styles.cardLabel}>📋 Appointment Details</h4>
            <div className={styles.detailRows}>
              <div className={styles.detailRow}>
                <span>📅 Date</span>
                <b>{new Date(apt.date).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</b>
              </div>
              <div className={styles.detailRow}>
                <span>🕐 Time</span>
                <b>{apt.timeSlot}</b>
              </div>
              <div className={styles.detailRow}>
                <span>💬 Type</span>
                <b>{isOnline ? 'Online Consultation' : 'Onsite Visit'}</b>
              </div>
              {apt.platform && (
                <div className={styles.detailRow}>
                  <span>📱 Platform</span>
                  <b style={{ textTransform: 'capitalize' }}>{apt.platform}</b>
                </div>
              )}
              {apt.notes && (
                <div className={styles.detailRow}>
                  <span>📝 Notes</span>
                  <b style={{ fontSize: 13, fontWeight: 400, color: '#64748b' }}>{apt.notes}</b>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Join Meeting Card (online only, not cancelled) */}
        {isOnline && !isCancelled && apt.meetingLink && (
          <div className={styles.meetingCard}>
            <div className={styles.meetingIcon}>
              {apt.platform === 'jitsi' ? '🔓' : apt.platform === 'googlemeet' ? '📹' : '🎥'}
            </div>
            <div className={styles.meetingInfo}>
              <h4>
                {apt.platform === 'jitsi' ? 'Jitsi Meet — Ready to Join' :
                 apt.platform === 'googlemeet' ? 'Google Meet' : 'Zoom Meeting'}
              </h4>
              {apt.platform === 'jitsi' && (
                <p>No account needed. Click Join Meeting — both you and your doctor use the same link.</p>
              )}
              {apt.platform === 'googlemeet' && (
                <p>Click Join Meeting to open Google Meet. A Google account is required.</p>
              )}
              {apt.platform === 'zoom' && (
                <p>Click Join Meeting to open Zoom. The Zoom app or browser plugin is required.</p>
              )}
              <div className={styles.meetingLink}>{apt.meetingLink}</div>
            </div>
            <a
              href={apt.meetingLink}
              target="_blank"
              rel="noreferrer"
              className="btn btn-primary"
              style={{ padding: '12px 28px', fontSize: 15, whiteSpace: 'nowrap' }}
            >
              🚀 Join Meeting
            </a>
          </div>
        )}

        {/* Action Buttons */}
        {!isCancelled && (
          <div className={styles.actions}>
            {isOnline && apt.meetingLink && (
              <a
                href={apt.meetingLink}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary"
                style={{ padding: '13px 32px', fontSize: 15 }}
              >
                🚀 Join Meeting
              </a>
            )}

            <button
              className="btn btn-danger"
              style={{ padding: '13px 28px', fontSize: 15 }}
              onClick={handleCancel}
              disabled={cancelling}
            >
              {cancelling ? 'Cancelling...' : '❌ Cancel Appointment'}
            </button>

            <button
              className="btn btn-outline"
              style={{ padding: '13px 28px', fontSize: 15 }}
              onClick={() => navigate('/dashboard')}
            >
              ← Back to Dashboard
            </button>
          </div>
        )}

        {isCancelled && (
          <div className={styles.cancelledActions}>
            <div className={styles.cancelledNote}>
              This appointment has been cancelled. You can book a new appointment anytime.
            </div>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <Link to="/book-doctor" className="btn btn-primary" style={{ padding: '13px 28px', fontSize: 15 }}>
                📅 Book New Appointment
              </Link>
              <button className="btn btn-outline" style={{ padding: '13px 28px', fontSize: 15 }} onClick={() => navigate('/dashboard')}>
                ← Dashboard
              </button>
            </div>
          </div>
        )}

      </div>
    </DashboardLayout>
  );
}
