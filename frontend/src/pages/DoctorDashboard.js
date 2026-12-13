import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import DashboardLayout from '../components/shared/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import {
  getDoctorDashboard, getDoctorAppointments, getAllScans,
  writePrescription, updateAppointmentStatus,
  getDoctorPatients, getPatientHistory,
  getDoctorPrescriptions, downloadPrescriptionPDF, uploadPrescription
} from '../utils/api';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import styles from './DoctorDashboard.module.css';

const StatCard = ({ icon, label, value, color }) => (
  <div className={styles.statCard} style={{ borderTop: `3px solid ${color}` }}>
    <div className={styles.statIcon} style={{ background: `${color}18`, color }}>{icon}</div>
    <div><div className={styles.statValue}>{value}</div><div className={styles.statLabel}>{label}</div></div>
  </div>
);

const STAGE_COLORS = { CN: '#10b981', MCI: '#f59e0b', EMCI: '#f97316', LMCI: '#ef4444' };

/* ─── PLASMA Colormap LUT — exact same as patient end MRIResultPage ─── */
function buildPlasmaLUT() {
  // Simplified PLASMA colormap (matplotlib) — 256 RGB stops
  const stops = [
    [13, 8, 135], [70, 3, 159], [114, 1, 168], [156, 23, 158],
    [189, 55, 134], [216, 87, 107], [237, 121, 83], [251, 158, 56],
    [253, 195, 40], [240, 249, 33],
  ];
  const lut = [];
  for (let i = 0; i < 256; i++) {
    const t = (i / 255) * (stops.length - 1);
    const lo = Math.floor(t);
    const hi = Math.min(lo + 1, stops.length - 1);
    const frac = t - lo;
    lut.push([
      Math.round(stops[lo][0] + frac * (stops[hi][0] - stops[lo][0])),
      Math.round(stops[lo][1] + frac * (stops[hi][1] - stops[lo][1])),
      Math.round(stops[lo][2] + frac * (stops[hi][2] - stops[lo][2])),
    ]);
  }
  return lut;
}

// Pre-build once at module level — same pattern as patient end
const PLASMA_LUT = buildPlasmaLUT();

/* ─── GradCAM Canvas — PLASMA colormap (identical to patient end applyPlasmaColormap) ─── */
function GradCamCanvas({ imageUrl, width = 400, height = 300 }) {
  const canvasRef = useRef(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!imageUrl || !canvasRef.current) return;
    setDone(false);
    setError(false);

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      canvas.width = img.naturalWidth || width;
      canvas.height = img.naturalHeight || height;

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      // Apply PLASMA colormap — exact same logic as patient end
      for (let i = 0; i < data.length; i += 4) {
        const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        const [r, g, b] = PLASMA_LUT[lum];
        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
        // alpha unchanged
      }

      ctx.putImageData(imageData, 0, 0);
      setDone(true);
    };

    img.onerror = () => setError(true);
    img.src = imageUrl;
  }, [imageUrl]);

  if (error) {
    return (
      <div style={{ color: '#94a3b8', fontSize: 13, padding: 20, textAlign: 'center', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontSize: 32, marginBottom: 8 }}>⚠️</div>
        Could not load image
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      {!done && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: 13 }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 28, marginBottom: 6 }}>🧠</div>
            Generating heatmap...
          </div>
        </div>
      )}
      <canvas
        ref={canvasRef}
        style={{
          width: '100%', height: '100%', objectFit: 'contain', display: 'block',
          opacity: done ? 1 : 0, transition: 'opacity 0.4s',
        }}
      />
    </div>
  );
}

/* ─── GradCAM Modal ─────────────────────────────────────────── */
function GradCamModal({ scan, onClose }) {
  if (!scan) return null;

  return (
    <div
      style={{
        position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.85)', zIndex: 1000,
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
        backdropFilter: 'blur(6px)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#fff', borderRadius: 20, padding: 28, maxWidth: 920, width: '100%',
          boxShadow: '0 32px 80px rgba(0,0,0,0.4)', maxHeight: '90vh', overflowY: 'auto',
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 18, color: '#0f172a' }}>
              🔬 MRI Analysis — {scan.patientId?.name}
            </div>
            <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 2 }}>
              {new Date(scan.createdAt).toLocaleDateString()}
            </div>
          </div>
          {scan.prediction?.predictedClass && (
            <span style={{
              padding: '6px 16px', borderRadius: 20, fontWeight: 700, fontSize: 14,
              background: `${STAGE_COLORS[scan.prediction.predictedClass]}18`,
              color: STAGE_COLORS[scan.prediction.predictedClass],
              border: `1.5px solid ${STAGE_COLORS[scan.prediction.predictedClass]}40`,
            }}>
              {scan.prediction.predictedClass} · {(scan.prediction.confidence * 100).toFixed(1)}%
            </span>
          )}
        </div>

        {/* Side by side images */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
          {/* Original */}
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, color: '#64748b', textTransform: 'uppercase', marginBottom: 10 }}>
              Original MRI
            </div>
            <div style={{ borderRadius: 14, overflow: 'hidden', border: '2px solid #e2e8f0', background: '#0f172a', height: 280, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <img
                src={scan.imageUrl}
                alt="Original MRI"
                style={{ width: '100%', height: 280, objectFit: 'contain', display: 'block' }}
              />
            </div>
          </div>

          {/* GradCAM — PLASMA colormap */}
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, color: '#64748b', textTransform: 'uppercase', marginBottom: 10 }}>
              GradCAM Heatmap
            </div>
            <div style={{ borderRadius: 14, overflow: 'hidden', border: '2px solid #e2e8f0', background: '#0f172a', height: 280, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <GradCamCanvas imageUrl={scan.imageUrl} />
            </div>
          </div>
        </div>

        {/* Legend — same as patient end colormap legend */}
        <div style={{
          display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 16,
          padding: '12px 16px', background: '#f8fafc', borderRadius: 10,
          fontSize: 12, alignItems: 'center',
        }}>
          <span style={{ color: '#64748b', fontWeight: 700 }}>Attention:</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 90, height: 10, borderRadius: 4, background: 'linear-gradient(to right, #0d0887, #b23282, #f0f921)' }} />
            <span style={{ fontSize: 11, color: '#475569' }}>Low → High</span>
          </div>
        </div>

        {/* Class probabilities */}
        {scan.prediction?.allPredictions && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#374151', marginBottom: 8 }}>Class Probabilities</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8 }}>
              {Object.entries(scan.prediction.allPredictions).map(([cls, conf]) => (
                <div key={cls} style={{ padding: '10px 12px', borderRadius: 10, background: `${STAGE_COLORS[cls]}10`, border: `1.5px solid ${STAGE_COLORS[cls]}30`, textAlign: 'center' }}>
                  <div style={{ fontWeight: 700, color: STAGE_COLORS[cls], fontSize: 15 }}>{cls}</div>
                  <div style={{ fontSize: 13, color: '#374151' }}>{(conf * 100).toFixed(1)}%</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <button onClick={onClose} className="btn btn-outline" style={{ width: '100%', padding: '11px', fontSize: 14, marginTop: 4 }}>
          ✕ Close
        </button>
      </div>
    </div>
  );
}

/* ─── Main Dashboard ────────────────────────────────────────── */
export default function DoctorDashboard() {
  const { dbUser } = useAuth();
  const location = useLocation();
  const [data, setData] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [scans, setScans] = useState([]);
  const [patients, setPatients] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientHistory, setPatientHistory] = useState(null);
  const [doctorPrescriptions, setDoctorPrescriptions] = useState([]);
  const [selectedApt, setSelectedApt] = useState(null);
  const [prescriptionForm, setPrescriptionForm] = useState({
    diagnosis: '', notes: '', followUpDate: '',
    medications: [{ name: '', dosage: '', frequency: '', duration: '', instructions: '' }],
  });
  const fileRef = useRef();
  const [uploading, setUploading] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadNotes, setUploadNotes] = useState('');
  const [prescriptionMode, setPrescriptionMode] = useState('write');
  const [gradcamScan, setGradcamScan] = useState(null);

  const loadDoctorDashboard = (silent = false) => {
    if (!silent) setLoading(true);
    return Promise.all([
      getDoctorDashboard(),
      getDoctorAppointments(),
      getAllScans(),
      getDoctorPatients(),
      getDoctorPrescriptions(),
    ]).then(([d, a, s, p, rx]) => {
      setData(d.data);
      const myAppointments = a.data.appointments || [];
      setAppointments(myAppointments);

      // Frontend filter: only scans for THIS doctor's patients
      const myPatientIds = new Set(
        myAppointments
          .map(apt => apt.patientId?._id || apt.patientId)
          .filter(Boolean)
          .map(id => id.toString())
      );
      const filteredScans = (s.data.scans || []).filter(scan => {
        const pid = scan.patientId?._id || scan.patientId;
        return pid && myPatientIds.has(pid.toString());
      });
      setScans(filteredScans);

      setPatients(p.data.patients || []);
      setDoctorPrescriptions(rx.data.prescriptions || []);
    }).catch(() => toast.error('Failed to load dashboard'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadDoctorDashboard(); }, [location.key]);

  useEffect(() => {
    if (!dbUser?._id) return;
    const socket = io(process.env.REACT_APP_API_URL?.replace('/api', '') || 'http://localhost:5000', { transports: ['websocket'] });
    socket.emit('join-room', dbUser._id.toString());
    socket.on('new-appointment', () => {
      toast.success('New appointment booked! 📅');
      loadDoctorDashboard(true);
    });
    return () => socket.disconnect();
  }, [dbUser?._id]);

  const loadPatientHistory = async (patientId) => {
    try {
      const { data } = await getPatientHistory(patientId);
      setPatientHistory(data);
      setSelectedPatient(patientId);
    } catch { toast.error('Failed to load patient history'); }
  };

  const completeAppointment = async (aptId) => {
    try {
      await updateAppointmentStatus(aptId, 'completed');
      setAppointments(prev => prev.map(a => a._id === aptId ? { ...a, status: 'completed' } : a));
      toast.success('Appointment marked as completed');
    } catch { toast.error('Failed to update'); }
  };

  const addMedication = () => setPrescriptionForm(p => ({ ...p, medications: [...p.medications, { name: '', dosage: '', frequency: '', duration: '', instructions: '' }] }));
  const removeMedication = (i) => setPrescriptionForm(p => ({ ...p, medications: p.medications.filter((_, idx) => idx !== i) }));
  const updateMedication = (i, field, value) => setPrescriptionForm(p => ({ ...p, medications: p.medications.map((m, idx) => idx === i ? { ...m, [field]: value } : m) }));

  const handleWritePrescription = async () => {
    if (!selectedApt) return toast.error('Select an appointment first');
    try {
      await writePrescription({
        patientId: selectedApt.patientId._id,
        appointmentId: selectedApt._id,
        mriScanId: selectedApt.mriScanId?._id,
        ...prescriptionForm,
      });
      toast.success('Prescription written and sent to patient!');
      setPrescriptionForm({ diagnosis: '', notes: '', followUpDate: '', medications: [{ name: '', dosage: '', frequency: '', duration: '', instructions: '' }] });
    } catch { toast.error('Failed to write prescription'); }
  };

  const handleUploadPrescription = async () => {
    if (!selectedApt) return toast.error('Select an appointment first');
    if (!uploadFile) return toast.error('Please select a file to upload');
    setUploading(true);
    const form = new FormData();
    form.append('prescription', uploadFile);
    form.append('patientId', selectedApt.patientId._id);
    form.append('appointmentId', selectedApt._id);
    if (uploadNotes) form.append('notes', uploadNotes);
    try {
      await uploadPrescription(form);
      toast.success('Prescription file uploaded and sent to patient!');
      setUploadFile(null); setUploadNotes('');
      if (fileRef.current) fileRef.current.value = '';
      const rx = await getDoctorPrescriptions();
      setDoctorPrescriptions(rx.data.prescriptions || []);
    } catch { toast.error('Upload failed'); }
    finally { setUploading(false); }
  };

  // Opens PDF in new tab instead of downloading
  const viewRxReport = async (rxId) => {
    try {
      const r = await downloadPrescriptionPDF(rxId);
      const url = URL.createObjectURL(new Blob([r.data], { type: 'application/pdf' }));
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch { toast.error('Could not open prescription'); }
  };

  if (loading) return (
    <DashboardLayout>
      <div className={styles.loadingGrid}>{[...Array(4)].map((_, i) => <div key={i} className={`skeleton ${styles.skeletonCard}`} />)}</div>
    </DashboardLayout>
  );

  const stats = data?.stats || {};
  const upcomingMeetings = data?.upcomingMeetings || [];

  return (
    <DashboardLayout title={`Dr. ${dbUser?.name?.replace(/^Dr\.?\s*/i, '')} 👨‍⚕️`} subtitle="Neurologist Dashboard — NeuroScanAI Platform">

      {gradcamScan && <GradCamModal scan={gradcamScan} onClose={() => setGradcamScan(null)} />}

      {/* Stats */}
      <div className={styles.statsRow}>
        <StatCard icon="👥" label="Total Patients" value={stats.totalPatients || 0} color="#1a56db" />
        <StatCard icon="📅" label="Pending Appointments" value={stats.pendingAppointments || 0} color="#f59e0b" />
        <StatCard icon="✅" label="Completed Consultations" value={stats.completedConsultations || 0} color="#10b981" />
        <StatCard icon="🔬" label="MRI Analyses Reviewed" value={stats.totalMRIs || 0} color="#8b5cf6" />
      </div>

      {/* Upcoming Online Meetings */}
      {upcomingMeetings.length > 0 && (
        <div className={styles.meetingsAlert}>
          <h3 className={styles.meetingsTitle}>🎥 Upcoming Online Consultations</h3>
          <div className={styles.meetingsGrid}>
            {upcomingMeetings.map(m => (
              <div key={m._id} className={styles.meetingCard}>
                <div className={styles.meetingPatient}>{m.patientId?.name}</div>
                <div className={styles.meetingTime}>{new Date(m.date).toLocaleDateString()} · {m.timeSlot}</div>
                <div className={styles.meetingPlatform}>📱 {m.platform}</div>
                {m.meetingLink && (
                  <a href={m.meetingLink} target="_blank" rel="noreferrer" className="btn btn-primary" style={{ fontSize: 12, padding: '6px 14px' }}>
                    {m.platform === 'jitsi' ? '🔓 Join Jitsi' : m.platform === 'googlemeet' ? '📹 Open Meet' : '🎥 Open Zoom'}
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className={styles.tabBar}>
        {['overview', 'appointments', 'mri-scans', 'patients', 'prescription', 'my-prescriptions'].map(tab => (
          <button key={tab} className={`${styles.tab} ${activeTab === tab ? styles.activeTab : ''}`} onClick={() => setActiveTab(tab)}>
            {tab === 'my-prescriptions' ? '📋 Prescriptions' : tab.replace('-', ' ').replace(/\b\w/g, c => c.toUpperCase())}
          </button>
        ))}
      </div>

      {/* ── Overview Tab ── */}
      {activeTab === 'overview' && (
        <div className={styles.overviewGrid}>
          <div className="card" style={{ padding: 24 }}>
            <h3 className={styles.cardTitle}>Recent Appointments</h3>
            {appointments.slice(0, 5).map(apt => (
              <div key={apt._id} className={styles.aptRow}>
                <div className={styles.aptAvatar}>{apt.patientId?.name?.charAt(0)}</div>
                <div className={styles.aptInfo}>
                  <div className={styles.aptName}>{apt.patientId?.name}</div>
                  <div className={styles.aptMeta}>{new Date(apt.date).toLocaleDateString()} · {apt.timeSlot}</div>
                </div>
                <span className={`badge ${apt.status === 'confirmed' ? 'badge-info' : apt.status === 'completed' ? 'badge-success' : 'badge-warning'}`}>{apt.status}</span>
              </div>
            ))}
            {appointments.length === 0 && <div className={styles.empty}>No appointments yet</div>}
          </div>

          <div className="card" style={{ padding: 24 }}>
            <h3 className={styles.cardTitle}>Recent MRI Scans</h3>
            {scans.slice(0, 5).map(s => (
              <div key={s._id} className={styles.scanRow}>
                <img src={s.imageUrl} alt="MRI" className={styles.scanThumb} />
                <div className={styles.scanInfo}>
                  <div className={styles.scanPatient}>{s.patientId?.name}</div>
                  {s.prediction?.predictedClass && (
                    <span className="badge" style={{ background: `${STAGE_COLORS[s.prediction.predictedClass]}20`, color: STAGE_COLORS[s.prediction.predictedClass] }}>
                      {s.prediction.predictedClass} · {(s.prediction.confidence * 100).toFixed(0)}%
                    </span>
                  )}
                </div>
                <button className="btn btn-outline" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => setGradcamScan(s)}>
                  🔍 View
                </button>
              </div>
            ))}
            {scans.length === 0 && <div className={styles.empty}>No MRI scans yet</div>}
          </div>
        </div>
      )}

      {/* ── Appointments Tab ── */}
      {activeTab === 'appointments' && (
        <div className="card" style={{ padding: 24 }}>
          <h3 className={styles.cardTitle}>All Appointments</h3>
          <table className={styles.table}>
            <thead>
              <tr><th>#</th><th>Patient</th><th>Date</th><th>Time</th><th>Type</th><th>Status</th><th>Meeting</th><th>Reports</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {appointments.map((apt, idx) => (
                <tr key={apt._id}>
                  <td style={{ fontWeight: 600, color: '#94a3b8', fontSize: 13 }}>{idx + 1}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{apt.patientId?.name}</div>
                    <div style={{ fontSize: 12, color: '#94a3b8' }}>{apt.patientId?.email}</div>
                  </td>
                  <td>{new Date(apt.date).toLocaleDateString()}</td>
                  <td>{apt.timeSlot}</td>
                  <td><span className={`badge ${apt.consultationType === 'online' ? 'badge-info' : 'badge-success'}`}>{apt.consultationType}</span></td>
                  <td><span className={`badge ${apt.status === 'confirmed' ? 'badge-info' : apt.status === 'completed' ? 'badge-success' : apt.status === 'cancelled' ? 'badge-danger' : 'badge-warning'}`}>{apt.status}</span></td>
                  <td>
                    {apt.meetingLink
                      ? <a href={apt.meetingLink} target="_blank" rel="noreferrer" className="btn btn-primary" style={{ fontSize: 12, padding: '4px 10px' }}>
                        {apt.platform === 'jitsi' ? '🔓 Join' : apt.platform === 'googlemeet' ? '📹 Meet' : '🎥 Zoom'}
                      </a>
                      : '—'}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {apt.mriScanId?.status === 'completed' && (
                        <button className="btn btn-outline" style={{ fontSize: 11, padding: '4px 8px' }} onClick={() => setGradcamScan(apt.mriScanId)}>
                          🔬 View MRI
                        </button>
                      )}
                      {apt.prescriptionId && (
                        <button className="btn btn-outline" style={{ fontSize: 11, padding: '4px 8px' }} onClick={() => viewRxReport(apt.prescriptionId._id || apt.prescriptionId)}>
                          💊 View Rx
                        </button>
                      )}
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {apt.status === 'confirmed' && (
                        <button className="btn btn-success" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => completeAppointment(apt._id)}>Complete</button>
                      )}
                      <button className="btn btn-outline" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => { setSelectedApt(apt); setActiveTab('prescription'); }}>
                        Prescribe
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {appointments.length === 0 && <div className={styles.empty}>No appointments yet</div>}
        </div>
      )}

      {/* ── MRI Scans Tab ── */}
      {activeTab === 'mri-scans' && (
        <div className="card" style={{ padding: 24 }}>
          <h3 className={styles.cardTitle}>Patient MRI Scans</h3>
          <div className={styles.scansGrid}>
            {scans.map(scan => (
              <div key={scan._id} className={styles.scanCard}>
                <img src={scan.imageUrl} alt="MRI" className={styles.scanImg} />
                <div className={styles.scanCardBody}>
                  <div className={styles.scanCardPatient}>{scan.patientId?.name}</div>
                  <div className={styles.scanCardDate}>{new Date(scan.createdAt).toLocaleDateString()}</div>
                  {scan.prediction?.predictedClass ? (
                    <div>
                      <span className="badge" style={{ background: `${STAGE_COLORS[scan.prediction.predictedClass]}20`, color: STAGE_COLORS[scan.prediction.predictedClass], marginBottom: 8, display: 'inline-block' }}>
                        {scan.prediction.predictedClass}
                      </span>
                      <div className={styles.scanConf}>Confidence: {(scan.prediction.confidence * 100).toFixed(1)}%</div>
                    </div>
                  ) : (
                    <span className="badge badge-gray">{scan.status}</span>
                  )}
                  <button
                    className="btn btn-primary"
                    style={{ width: '100%', fontSize: 12, padding: '7px', marginTop: 8 }}
                    onClick={() => setGradcamScan(scan)}>
                    🧠 View + GradCAM
                  </button>
                </div>
              </div>
            ))}
          </div>
          {scans.length === 0 && <div className={styles.empty}>No MRI scans from patients yet</div>}
        </div>
      )}

      {/* ── Patients Tab ── */}
      {activeTab === 'patients' && (
        <div className={styles.patientsLayout}>
          <div className="card" style={{ padding: 24 }}>
            <h3 className={styles.cardTitle}>My Patients</h3>
            {patients.map(p => (
              <div key={p._id} className={`${styles.patientRow} ${selectedPatient === p._id ? styles.selectedPatient : ''}`} onClick={() => loadPatientHistory(p._id)}>
                <div className={styles.patAvatar}>{p.name?.charAt(0)}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, color: '#0f172a' }}>{p.name}</div>
                  <div style={{ fontSize: 12, color: '#94a3b8' }}>{p.email}</div>
                </div>
                <span style={{ fontSize: 18, color: '#94a3b8' }}>→</span>
              </div>
            ))}
            {patients.length === 0 && <div className={styles.empty}>No patients yet</div>}
          </div>

          {patientHistory && (
            <div className="card" style={{ padding: 24 }}>
              <h3 className={styles.cardTitle}>Patient History — {patientHistory.patient?.name}</h3>
              <div className={styles.historySection}>
                <h4>MRI Scans ({patientHistory.scans?.length})</h4>
                {patientHistory.scans?.map(s => (
                  <div key={s._id} className={styles.histRow}>
                    <span>🔬</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{new Date(s.createdAt).toLocaleDateString()}</div>
                      {s.prediction?.predictedClass && (
                        <div style={{ fontSize: 12, color: STAGE_COLORS[s.prediction.predictedClass], fontWeight: 600 }}>{s.prediction.predictedClass}</div>
                      )}
                    </div>
                    {s.status === 'completed' && (
                      <button className="btn btn-outline" style={{ fontSize: 12, padding: '4px 10px' }} onClick={() => setGradcamScan(s)}>
                        🔍 View
                      </button>
                    )}
                  </div>
                ))}
                <h4 style={{ marginTop: 16 }}>Appointments ({patientHistory.appointments?.length})</h4>
                {patientHistory.appointments?.map(a => (
                  <div key={a._id} className={styles.histRow}>
                    <span>📅</span>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{new Date(a.date).toLocaleDateString()} · {a.timeSlot}</div>
                      <span className={`badge ${a.status === 'completed' ? 'badge-success' : 'badge-info'}`}>{a.status}</span>
                    </div>
                  </div>
                ))}
                <h4 style={{ marginTop: 16 }}>Prescriptions ({patientHistory.prescriptions?.length})</h4>
                {patientHistory.prescriptions?.map(rx => (
                  <div key={rx._id} className={styles.histRow}>
                    <span>💊</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{new Date(rx.createdAt).toLocaleDateString()}</div>
                      {rx.diagnosis && <div style={{ fontSize: 12, color: '#64748b' }}>{rx.diagnosis}</div>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Prescription Tab ── */}
      {activeTab === 'prescription' && (
        <div className={styles.prescriptionLayout}>
          <div className="card" style={{ padding: 24 }}>
            <h3 className={styles.cardTitle}>Issue Prescription</h3>

            <div style={{ marginBottom: 20 }}>
              <label>Select Appointment</label>
              <select value={selectedApt?._id || ''} onChange={e => setSelectedApt(appointments.find(a => a._id === e.target.value))}>
                <option value="">-- Select appointment --</option>
                {appointments.filter(a => a.status !== 'cancelled').map(a => (
                  <option key={a._id} value={a._id}>
                    {a.patientId?.name} — {new Date(a.date).toLocaleDateString()} {a.timeSlot}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: 0, marginBottom: 24, borderRadius: 10, overflow: 'hidden', border: '1.5px solid #e2e8f0' }}>
              <button style={{ flex: 1, padding: '11px 0', fontSize: 14, fontWeight: 600, border: 'none', cursor: 'pointer', background: prescriptionMode === 'write' ? '#6366f1' : '#f8fafc', color: prescriptionMode === 'write' ? '#fff' : '#64748b', transition: 'all 0.2s' }} onClick={() => setPrescriptionMode('write')}>✍️ Write Prescription</button>
              <button style={{ flex: 1, padding: '11px 0', fontSize: 14, fontWeight: 600, border: 'none', cursor: 'pointer', background: prescriptionMode === 'upload' ? '#6366f1' : '#f8fafc', color: prescriptionMode === 'upload' ? '#fff' : '#64748b', transition: 'all 0.2s' }} onClick={() => setPrescriptionMode('upload')}>📎 Upload File</button>
            </div>

            {prescriptionMode === 'write' && (
              <>
                <div style={{ marginBottom: 16 }}>
                  <label>Diagnosis</label>
                  <input placeholder="Enter diagnosis..." value={prescriptionForm.diagnosis} onChange={e => setPrescriptionForm(p => ({ ...p, diagnosis: e.target.value }))} />
                </div>
                <div className={styles.medsList}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <label style={{ margin: 0 }}>Medications</label>
                    <button className="btn btn-outline" style={{ fontSize: 12, padding: '5px 12px' }} onClick={addMedication}>+ Add</button>
                  </div>
                  {prescriptionForm.medications.map((med, i) => (
                    <div key={i} className={styles.medFormRow}>
                      <div className={styles.medFormGrid}>
                        <input placeholder="Medication name" value={med.name} onChange={e => updateMedication(i, 'name', e.target.value)} />
                        <input placeholder="Dosage (e.g. 10mg)" value={med.dosage} onChange={e => updateMedication(i, 'dosage', e.target.value)} />
                        <input placeholder="Frequency (e.g. twice daily)" value={med.frequency} onChange={e => updateMedication(i, 'frequency', e.target.value)} />
                        <input placeholder="Duration (e.g. 30 days)" value={med.duration} onChange={e => updateMedication(i, 'duration', e.target.value)} />
                      </div>
                      <input placeholder="Special instructions (optional)" value={med.instructions} onChange={e => updateMedication(i, 'instructions', e.target.value)} style={{ marginTop: 8 }} />
                      {prescriptionForm.medications.length > 1 && (
                        <button className={styles.removeMed} onClick={() => removeMedication(i)}>✕ Remove</button>
                      )}
                    </div>
                  ))}
                </div>
                <div style={{ marginBottom: 16 }}>
                  <label>Doctor's Notes</label>
                  <textarea rows={3} placeholder="Additional notes, lifestyle advice..." value={prescriptionForm.notes} onChange={e => setPrescriptionForm(p => ({ ...p, notes: e.target.value }))} style={{ resize: 'vertical' }} />
                </div>
                <div style={{ marginBottom: 20 }}>
                  <label>Follow-up Date</label>
                  <input type="date" value={prescriptionForm.followUpDate} min={new Date().toISOString().split('T')[0]} onChange={e => setPrescriptionForm(p => ({ ...p, followUpDate: e.target.value }))} />
                </div>
                <button className="btn btn-primary" style={{ width: '100%', padding: 14, fontSize: 15 }} onClick={handleWritePrescription} disabled={!selectedApt}>
                  💊 Send Prescription to Patient
                </button>
              </>
            )}

            {prescriptionMode === 'upload' && (
              <>
                <div style={{ marginBottom: 16 }}>
                  <label>Upload Prescription File</label>
                  <div
                    style={{ border: '2px dashed #c7d2fe', borderRadius: 12, padding: 32, textAlign: 'center', background: '#f8faff', cursor: 'pointer' }}
                    onClick={() => fileRef.current?.click()}
                    onDragOver={e => e.preventDefault()}
                    onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) setUploadFile(f); }}
                  >
                    {uploadFile ? (
                      <div>
                        <div style={{ fontSize: 32, marginBottom: 8 }}>{uploadFile.type.includes('pdf') ? '📄' : '🖼️'}</div>
                        <div style={{ fontWeight: 600, color: '#4f46e5', marginBottom: 4 }}>{uploadFile.name}</div>
                        <div style={{ fontSize: 13, color: '#94a3b8' }}>{(uploadFile.size / 1024).toFixed(1)} KB</div>
                        <button
                          style={{ marginTop: 10, padding: '5px 14px', fontSize: 12, background: '#fef2f2', color: '#ef4444', border: '1px solid #fca5a5', borderRadius: 6, cursor: 'pointer' }}
                          onClick={e => { e.stopPropagation(); setUploadFile(null); if (fileRef.current) fileRef.current.value = ''; }}
                        >✕ Remove</button>
                      </div>
                    ) : (
                      <div>
                        <div style={{ fontSize: 40, marginBottom: 8 }}>📎</div>
                        <div style={{ fontWeight: 600, color: '#6366f1', marginBottom: 4 }}>Click to browse or drag & drop</div>
                        <div style={{ fontSize: 13, color: '#94a3b8' }}>Supported: JPG, PNG, PDF (max 10MB)</div>
                      </div>
                    )}
                  </div>
                  <input ref={fileRef} type="file" accept="image/jpeg,image/jpg,image/png,application/pdf" style={{ display: 'none' }} onChange={e => setUploadFile(e.target.files[0] || null)} />
                </div>
                {uploadFile && uploadFile.type.startsWith('image/') && (
                  <div style={{ marginBottom: 16, textAlign: 'center' }}>
                    <img src={URL.createObjectURL(uploadFile)} alt="Preview" style={{ maxWidth: '100%', maxHeight: 300, borderRadius: 10, border: '1.5px solid #e2e8f0', objectFit: 'contain' }} />
                  </div>
                )}
                <div style={{ marginBottom: 20 }}>
                  <label>Notes (optional)</label>
                  <textarea rows={2} placeholder="Any additional notes for the patient..." value={uploadNotes} onChange={e => setUploadNotes(e.target.value)} style={{ resize: 'vertical' }} />
                </div>
                <button className="btn btn-primary" style={{ width: '100%', padding: 14, fontSize: 15 }} onClick={handleUploadPrescription} disabled={!selectedApt || !uploadFile || uploading}>
                  {uploading ? '⏳ Uploading...' : '📤 Upload & Send to Patient'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── My Prescriptions Tab ── */}
      {activeTab === 'my-prescriptions' && (
        <div className="card" style={{ padding: 24 }}>
          <h3 className={styles.cardTitle}>All Prescriptions Issued</h3>
          {doctorPrescriptions.length === 0 ? (
            <div className={styles.empty}>No prescriptions issued yet</div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr><th>Patient</th><th>Date</th><th>Type</th><th>Diagnosis</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {doctorPrescriptions.map(rx => (
                  <tr key={rx._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{rx.patientId?.name}</div>
                      <div style={{ fontSize: 12, color: '#94a3b8' }}>{rx.patientId?.email}</div>
                    </td>
                    <td>{new Date(rx.createdAt).toLocaleDateString()}</td>
                    <td>
                      <span className={`badge ${rx.type === 'uploaded' ? 'badge-warning' : 'badge-success'}`}>
                        {rx.type === 'uploaded' ? '📎 Uploaded' : '✍️ Written'}
                      </span>
                    </td>
                    <td style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {rx.diagnosis || (rx.type === 'uploaded' ? '— (file)' : '—')}
                    </td>
                    <td>
                      {rx.type === 'written' ? (
                        <button
                          className="btn btn-outline"
                          style={{ fontSize: 12, padding: '5px 10px' }}
                          onClick={() => viewRxReport(rx._id)}
                        >
                          👁️ View PDF
                        </button>
                      ) : rx.type === 'uploaded' && rx.fileUrl ? (
                        <a
                          href={rx.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-outline"
                          style={{ fontSize: 12, padding: '5px 10px' }}
                        >
                          👁️ View File
                        </a>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}