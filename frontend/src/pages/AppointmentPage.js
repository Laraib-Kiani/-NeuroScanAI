import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import DashboardLayout from '../components/shared/DashboardLayout';
import { getAppointment, updateAppointmentStatus } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import styles from './AppointmentPage.module.css';

export default function AppointmentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { dbUser } = useAuth();
  const [apt, setApt] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadApt = useCallback(() => getAppointment(id)
    .then(r => setApt(r.data.appointment))
    .catch(() => toast.error('Failed to load appointment'))
    .finally(() => setLoading(false)), [id]);

  useEffect(() => { loadApt(); }, [loadApt]);

  // Real-time: refresh when prescription arrives for this patient
  useEffect(() => {
    if (!dbUser?._id) return;
    const socket = io(process.env.REACT_APP_API_URL?.replace('/api','') || 'http://localhost:5000', { transports:['websocket'] });
    socket.emit('join-room', dbUser._id.toString());
    socket.on('prescription-ready', () => {
      toast.success('Your prescription has arrived! 💊');
      loadApt();  // Refresh the appointment data live
    });
    return () => socket.disconnect();
  }, [dbUser?._id]);

  const updateStatus = async (status) => {
    try {
      await updateAppointmentStatus(id, status);
      setApt(p => ({ ...p, status }));
      toast.success(`Appointment ${status}`);
    } catch { toast.error('Failed to update'); }
  };

  if (loading) return <DashboardLayout><div style={{display:'flex',justifyContent:'center',padding:60}}><div className="spinner" /></div></DashboardLayout>;
  if (!apt) return <DashboardLayout><div style={{textAlign:'center',padding:60}}>Appointment not found</div></DashboardLayout>;

  const statusColors = { pending:'#f59e0b', confirmed:'#1a56db', completed:'#10b981', cancelled:'#ef4444' };

  return (
    <DashboardLayout title="Appointment Details" subtitle="View your consultation information">
      <div style={{ maxWidth:800, margin:'0 auto' }}>
        {/* Success Banner */}
        <div className={styles.successBanner}>
          <div className={styles.successIcon}>
            {apt.status === 'confirmed' ? '✅' : apt.status === 'completed' ? '🎉' : apt.status === 'cancelled' ? '❌' : '⏳'}
          </div>
          <div>
            <h2>{apt.status === 'confirmed' ? 'Appointment Confirmed!' : apt.status === 'completed' ? 'Consultation Completed!' : `Appointment ${apt.status}`}</h2>
            <p>Booking ID: {apt._id?.substring(0,20)}...</p>
          </div>
          <div className={`badge`} style={{ background:`${statusColors[apt.status]}20`, color:statusColors[apt.status], padding:'6px 16px', borderRadius:100, fontWeight:700 }}>
            {apt.status?.toUpperCase()}
          </div>
        </div>

        <div className={styles.detailGrid}>
          {/* Doctor Info */}
          <div className="card" style={{ padding:24 }}>
            <h4 className={styles.secLabel}>Doctor Information</h4>
            <div className={styles.docRow}>
              <div className={styles.docAvatar}>
                {apt.doctorId?.avatar
                  ? <img src={apt.doctorId.avatar} alt={apt.doctorId.name} style={{width:'100%',height:'100%',borderRadius:'50%',objectFit:'cover'}} />
                  : apt.doctorId?.name?.charAt(0)
                }
              </div>
              <div>
                <div className={styles.docName}>{apt.doctorId?.name}</div>
                <div className={styles.docSpec}>🧠 {apt.doctorId?.specialization}</div>
                <div className={styles.docEmail}>{apt.doctorId?.email}</div>
              </div>
            </div>
          </div>

          {/* Appointment Details */}
          <div className="card" style={{ padding:24 }}>
            <h4 className={styles.secLabel}>Appointment Details</h4>
            <div className={styles.detailRows}>
              <div className={styles.detailRow}><span>📅 Date</span><b>{new Date(apt.date).toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}</b></div>
              <div className={styles.detailRow}><span>🕐 Time</span><b>{apt.timeSlot}</b></div>
              <div className={styles.detailRow}><span>💬 Type</span><b>{apt.consultationType === 'online' ? 'Online Consultation' : 'Onsite Visit'}</b></div>
              {apt.platform && <div className={styles.detailRow}><span>📱 Platform</span><b>{apt.platform}</b></div>}
            </div>
          </div>
        </div>

        {/* Online Meeting Card */}
        {apt.consultationType === 'online' && (
          <div className={styles.meetingCard}>
            <div className={styles.meetingIcon}>
              {apt.platform === 'googlemeet' ? '📹' : apt.platform === 'jitsi' ? '🔓' : '🎥'}
            </div>
            <div style={{flex:1}}>
              {apt.platform === 'googlemeet' && (
                <>
                  <h4>Google Meet</h4>
                  <p style={{fontSize:13,color:'#64748b',marginBottom:6}}>
                    Click "Open Google Meet" to start a new room. Share the room code with your
                    {dbUser?.role === 'patient' ? ' doctor' : ' patient'} so they can join.
                    A Google account is required.
                  </p>
                </>
              )}
              {apt.platform === 'zoom' && (
                <>
                  <h4>Zoom Meeting</h4>
                  <p style={{fontSize:13,color:'#64748b',marginBottom:6}}>
                    Click "Start Zoom" to open Zoom and start a new meeting. Share the invite
                    link with your {dbUser?.role === 'patient' ? ' doctor' : ' patient'}.
                    Zoom desktop app or browser plugin required.
                  </p>
                </>
              )}
              {apt.platform === 'jitsi' && (
                <>
                  <h4>Jitsi Meet — Ready to Join</h4>
                  <p style={{fontSize:13,color:'#64748b',marginBottom:6}}>
                    No account needed. Click "Join Now" — both you and your doctor use the same link.
                  </p>
                  <div style={{fontSize:12,color:'#1a56db',wordBreak:'break-all'}}>{apt.meetingLink}</div>
                </>
              )}
            </div>
            <a
              href={apt.meetingLink}
              target="_blank"
              rel="noreferrer"
              className="btn btn-primary"
              style={{padding:'12px 24px', whiteSpace:'nowrap'}}
            >
              {apt.platform === 'googlemeet' ? '📹 Open Google Meet' :
               apt.platform === 'zoom' ? '🎥 Start Zoom' : '🚀 Join Now'}
            </a>
          </div>
        )}

        {/* Prescription if available */}
        {apt.prescriptionId && (
          <div className={styles.rxCard}>
            <span>💊</span>
            <div>
              <h4>Prescription Available</h4>
              <p>Your doctor has issued a prescription</p>
            </div>
            <Link to={`/prescription/${apt.prescriptionId?._id || apt.prescriptionId}`} className="btn btn-primary">View Prescription</Link>
          </div>
        )}

        {/* Actions */}
        <div className={styles.actions}>
          {dbUser?.role === 'patient' && apt.status === 'completed' && !apt.feedbackId && (
            <Link to={`/feedback/${apt._id}`} className="btn btn-primary" style={{ padding:'12px 24px', fontSize:15 }}>
              ⭐ Leave Feedback
            </Link>
          )}
          {dbUser?.role === 'doctor' && apt.status === 'confirmed' && (
            <button className="btn btn-success" style={{ padding:'12px 24px' }} onClick={() => updateStatus('completed')}>
              ✅ Mark as Completed
            </button>
          )}
          {apt.status === 'confirmed' && (
            <button className="btn btn-danger" style={{ padding:'12px 24px' }} onClick={() => updateStatus('cancelled')}>
              ❌ Cancel Appointment
            </button>
          )}
          <button className="btn btn-outline" style={{ padding:'12px 24px' }} onClick={() => navigate('/dashboard')}>
            ← Back to Dashboard
          </button>
        </div>
      </div>
    </DashboardLayout>
  );
}
