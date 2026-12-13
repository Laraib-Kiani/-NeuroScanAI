import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import DashboardLayout from '../components/shared/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { getPatientDashboard, downloadMRIReport, downloadPrescriptionPDF } from '../utils/api';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import styles from './PatientDashboard.module.css';

const StatCard = ({ icon, label, value, color, sub }) => (
  <div className={styles.statCard} style={{ borderTop: `3px solid ${color}` }}>
    <div className={styles.statIcon} style={{ background: `${color}18`, color }}>{icon}</div>
    <div className={styles.statInfo}>
      <div className={styles.statValue}>{value}</div>
      <div className={styles.statLabel}>{label}</div>
      {sub && <div className={styles.statSub}>{sub}</div>}
    </div>
  </div>
);

const STAGE_COLORS = { CN:'#10b981', MCI:'#f59e0b', EMCI:'#f97316', LMCI:'#ef4444' };

export default function PatientDashboard() {
  const { dbUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [feedbackBanner, setFeedbackBanner] = useState(null);

  const loadDashboard = (silent = false) => {
    if (!silent) setLoading(true);
    return getPatientDashboard()
      .then(r => {
        setData(r.data);
        const completed = (r.data?.recentAppointments || []).find(
          apt => apt.status === 'completed' && apt.prescriptionId && !apt.feedbackId
        );
        if (completed) {
          const dismissed = sessionStorage.getItem(`feedback-dismissed-${completed._id}`);
          if (!dismissed) {
            setFeedbackBanner({ appointmentId: completed._id, doctorName: completed.doctorId?.name });
          }
        }
      })
      .catch(() => toast.error('Failed to load dashboard'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
  }, [location.key]);

  // Real-time: refresh dashboard when new appointment is booked or prescription arrives
  useEffect(() => {
    if (!dbUser?._id) return;
    const socket = io(process.env.REACT_APP_API_URL?.replace('/api', '') || 'http://localhost:5000', { transports: ['websocket'] });
    socket.emit('join-room', dbUser._id.toString());
    socket.on('appointment-updated', () => loadDashboard(true));
    socket.on('prescription-ready', () => {
      toast.success('Your prescription has arrived! 💊');
      loadDashboard(true);
    });
    return () => socket.disconnect();
  }, [dbUser?._id]);

  const downloadBlob = async (fn, filename) => {
    try {
      const r = await fn();
      const url = URL.createObjectURL(new Blob([r.data]));
      const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
      URL.revokeObjectURL(url);
    } catch { toast.error('Download failed'); }
  };

  if (loading) return (
    <DashboardLayout>
      <div className={styles.loadingGrid}>
        {[...Array(8)].map((_,i) => <div key={i} className={`skeleton ${styles.skeletonCard}`} />)}
      </div>
    </DashboardLayout>
  );

  const { summary, recentScans, upcomingAppointments, recentAppointments, recentPayments, prescriptions } = data || {};

  return (
    <DashboardLayout title={`Welcome back, ${dbUser?.name?.split(' ')[0]} 👋`} subtitle="Your neurological health overview">
      {/* Stats Row */}
      <div className={styles.statsRow}>
        <StatCard icon="🔬" label="MRI Scans" value={summary?.totalScans || 0} color="#1a56db" sub={`${summary?.completedScans||0} completed`} />
        <StatCard icon="📅" label="Appointments" value={summary?.totalAppointments || 0} color="#8b5cf6" sub={`${summary?.upcomingAppointments||0} upcoming`} />
        <StatCard icon="💊" label="Prescriptions" value={summary?.totalPrescriptions || 0} color="#10b981" sub="From your doctor" />
        <StatCard icon="💳" label="Payments" value={recentPayments?.filter(p=>p.status==='completed').length || 0} color="#f59e0b" sub="Completed transactions" />
      </div>

      {/* Feedback Prompt Banner */}
      {feedbackBanner && (
        <div style={{ background:'linear-gradient(135deg,#1a56db,#3b82f6)', borderRadius:14, padding:'18px 24px', marginBottom:20, display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
          <div style={{ color:'#fff' }}>
            <div style={{ fontWeight:700, fontSize:16, marginBottom:4 }}>⭐ How was your consultation?</div>
            <div style={{ fontSize:13, opacity:0.9 }}>Your appointment with {feedbackBanner.doctorName} is complete. Please share your feedback!</div>
          </div>
          <div style={{ display:'flex', gap:10 }}>
            <button className="btn" style={{ background:'#fff', color:'#1a56db', fontWeight:700, padding:'10px 22px' }}
              onClick={() => navigate(`/feedback/${feedbackBanner.appointmentId}`)}>
              Give Feedback
            </button>
            <button className="btn" style={{ background:'rgba(255,255,255,0.2)', color:'#fff', padding:'10px 16px' }}
              onClick={() => { sessionStorage.setItem(`feedback-dismissed-${feedbackBanner.appointmentId}`, '1'); setFeedbackBanner(null); }}>
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className={styles.quickActions}>
        <h2 className={styles.sectionTitle}>Quick Actions</h2>
        <div className={styles.actionGrid}>
          <Link to="/expert-system" className={styles.actionCard} style={{ background:'linear-gradient(135deg,#1a56db,#3b82f6)' }}>
            <span className={styles.actionIcon}>🧠</span>
            <span className={styles.actionLabel}>Start AI Screening</span>
            <span className={styles.actionSub}>Answer questions</span>
          </Link>
          <Link to="/mri-upload" className={styles.actionCard} style={{ background:'linear-gradient(135deg,#7c3aed,#a855f7)' }}>
            <span className={styles.actionIcon}>🔬</span>
            <span className={styles.actionLabel}>Upload MRI Scan</span>
            <span className={styles.actionSub}>Get AI prediction</span>
          </Link>
          <Link to="/book-doctor" className={styles.actionCard} style={{ background:'linear-gradient(135deg,#059669,#34d399)' }}>
            <span className={styles.actionIcon}>👨‍⚕️</span>
            <span className={styles.actionLabel}>Book Neurologist</span>
            <span className={styles.actionSub}>Available neurologists</span>
          </Link>
          <Link to="/dashboard#reports" className={styles.actionCard} style={{ background:'linear-gradient(135deg,#dc2626,#f87171)' }}>
            <span className={styles.actionIcon}>📊</span>
            <span className={styles.actionLabel}>View Reports</span>
            <span className={styles.actionSub}>Download PDFs</span>
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className={styles.tabBar}>
        {['overview','appointments','prescriptions','reports','payments'].map(tab => (
          <button key={tab} className={`${styles.tab} ${activeTab===tab ? styles.activeTab:''}`} onClick={() => setActiveTab(tab)}>
            {tab.charAt(0).toUpperCase()+tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Upcoming Appointments */}
      {activeTab === 'overview' && (
        <div className={styles.twoCol}>
          <div className="card" style={{ padding:24 }}>
            <h3 className={styles.cardTitle}>📅 Upcoming Appointments</h3>
            {upcomingAppointments?.length === 0 ? (
              <div className={styles.emptyState}><span>📭</span><p>No upcoming appointments</p><Link to="/book-doctor" className="btn btn-primary" style={{marginTop:12}}>Book Now</Link></div>
            ) : upcomingAppointments?.map(apt => (
              <div key={apt._id} className={styles.aptRow}>
                <div className={styles.aptAvatar}>
                  {apt.doctorId?.avatar
                    ? <img src={apt.doctorId.avatar} alt={apt.doctorId.name} style={{width:'100%',height:'100%',borderRadius:'50%',objectFit:'cover'}} />
                    : apt.doctorId?.name?.charAt(0) || 'D'
                  }
                </div>
                <div className={styles.aptInfo}>
                  <div className={styles.aptName}>{apt.doctorId?.name}</div>
                  <div className={styles.aptMeta}>{new Date(apt.date).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})} · {apt.timeSlot}</div>
                  <div className={styles.aptMeta}>{apt.consultationType === 'online' ? `🎥 ${apt.platform}` : '🏥 Onsite'}</div>
                </div>
                <div style={{display:'flex',flexDirection:'column',gap:6,alignItems:'flex-end'}}>
                  <span className={`badge ${apt.consultationType === 'online' ? 'badge-info' : 'badge-success'}`}>{apt.consultationType}</span>
                  <button className="btn btn-outline" style={{fontSize:11,padding:'3px 10px'}} onClick={() => navigate(`/appointment-confirmed/${apt._id}`)}>View →</button>
                </div>
              </div>
            ))}
          </div>

          <div className="card" style={{ padding:24 }}>
            <h3 className={styles.cardTitle}>🔬 Recent MRI Scans</h3>
            {recentScans?.length === 0 ? (
              <div className={styles.emptyState}><span>🧠</span><p>No MRI scans yet</p><Link to="/mri-upload" className="btn btn-primary" style={{marginTop:12}}>Upload MRI</Link></div>
            ) : recentScans?.slice(0,4).map(scan => (
              <div key={scan._id} className={styles.scanRow}>
                <div className={styles.scanThumb} style={{ backgroundImage:`url(${scan.imageUrl})` }} />
                <div className={styles.scanInfo}>
                  <div className={styles.scanDate}>{new Date(scan.createdAt).toLocaleDateString()}</div>
                  {scan.prediction?.predictedClass ? (
                    <span className={`badge`} style={{ background:`${STAGE_COLORS[scan.prediction.predictedClass]}20`, color:STAGE_COLORS[scan.prediction.predictedClass] }}>
                      {scan.prediction.predictedClass} · {(scan.prediction.confidence*100).toFixed(0)}%
                    </span>
                  ) : <span className="badge badge-gray">{scan.status}</span>}
                </div>
                {scan.status === 'completed' && (
                  <button className="btn btn-outline" style={{fontSize:12,padding:'5px 12px'}} onClick={() => downloadBlob(() => downloadMRIReport(scan._id), `MRI_Report_${scan._id}.pdf`)}>PDF</button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Appointments Tab */}
      {activeTab === 'appointments' && (
        <div className="card" style={{ padding:24 }}>
          <h3 className={styles.cardTitle}>All Appointments</h3>
          {recentAppointments?.length === 0 ? <div className={styles.emptyState}><span>📭</span><p>No appointments yet</p><Link to="/book-doctor" className="btn btn-primary" style={{marginTop:12}}>Book Now</Link></div> :
            <table className={styles.table}>
              <thead><tr><th>#</th><th>Doctor</th><th>Date</th><th>Time</th><th>Type</th><th>Status</th><th>Meeting</th><th>Action</th></tr></thead>
              <tbody>
                {recentAppointments?.map((apt, idx) => (
                  <tr key={apt._id}>
                    <td style={{fontWeight:600, color:'#94a3b8', fontSize:13}}>{idx + 1}</td>
                    <td>{apt.doctorId?.name}</td>
                    <td>{new Date(apt.date).toLocaleDateString()}</td>
                    <td>{apt.timeSlot}</td>
                    <td><span className={`badge ${apt.consultationType==='online'?'badge-info':'badge-success'}`}>{apt.consultationType}</span></td>
                    <td><span className={`badge ${apt.status==='confirmed'?'badge-info':apt.status==='completed'?'badge-success':apt.status==='cancelled'?'badge-danger':'badge-warning'}`}>{apt.status}</span></td>
                    <td>{apt.meetingLink && apt.status !== 'cancelled'
                      ? <a href={apt.meetingLink} target="_blank" rel="noreferrer" className="btn btn-primary" style={{fontSize:12,padding:'4px 10px'}}>
                          {apt.platform === 'jitsi' ? '🔓 Join' : apt.platform === 'googlemeet' ? '📹 Meet' : '🎥 Zoom'}
                        </a>
                      : '—'
                    }</td>
                    <td>
                      <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
                        <button className="btn btn-outline" style={{fontSize:12,padding:'4px 10px'}} onClick={() => navigate(`/appointment-confirmed/${apt._id}`)}>
                          👁️ View
                        </button>
                        {apt.status === 'completed' && apt.prescriptionId && !apt.feedbackId && (
                          <button className="btn btn-outline" style={{fontSize:12,padding:'4px 10px'}} onClick={() => navigate(`/feedback/${apt._id}`)}>⭐ Feedback</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        </div>
      )}

      {/* Prescriptions Tab */}
      {activeTab === 'prescriptions' && (
        <div className="card" style={{ padding:24 }}>
          <h3 className={styles.cardTitle}>My Prescriptions</h3>
          {!prescriptions || prescriptions?.length === 0
            ? <div className={styles.emptyState}><span>💊</span><p>No prescriptions yet. Your doctor will send one after your consultation.</p></div>
            : <div className={styles.rxGrid}>
                {prescriptions?.map(rx => (
                  <div key={rx._id} className={styles.rxCard}>
                    <div className={styles.rxHeader}>
                      <div className={styles.rxDoc}>👨‍⚕️ Dr. {rx.doctorId?.name}</div>
                      <div className={styles.rxDate}>{new Date(rx.createdAt).toLocaleDateString()}</div>
                    </div>

                    {/* Badge showing type */}
                    <div style={{marginBottom:8}}>
                      <span style={{fontSize:11,padding:'2px 10px',borderRadius:100,background: rx.type==='uploaded'?'#fef3c7':'#d1fae5', color: rx.type==='uploaded'?'#92400e':'#065f46',fontWeight:600}}>
                        {rx.type === 'uploaded' ? '📎 Uploaded File' : '✍️ Written Prescription'}
                      </span>
                    </div>

                    {rx.diagnosis && <div className={styles.rxDiag}><b>Diagnosis:</b> {rx.diagnosis}</div>}

                    {/* Written: show medications */}
                    {rx.type === 'written' && rx.medications?.length > 0 && (
                      <div className={styles.rxMeds}>
                        {rx.medications.slice(0,3).map((m,i) => (
                          <div key={i} className={styles.rxMed}>💊 {m.name} {m.dosage && `– ${m.dosage}`}</div>
                        ))}
                        {rx.medications.length > 3 && <div style={{fontSize:12,color:'#94a3b8'}}>+{rx.medications.length-3} more</div>}
                      </div>
                    )}

                    {/* Uploaded: show file preview hint */}
                    {rx.type === 'uploaded' && (
                      <div style={{fontSize:13,color:'#6b7280',marginBottom:8,padding:'8px 12px',background:'#f9fafb',borderRadius:8}}>
                        📄 Prescription file uploaded by your doctor
                      </div>
                    )}

                    {rx.notes && <div style={{fontSize:12,color:'#6b7280',marginBottom:8}}>📝 {rx.notes}</div>}

                    <div style={{display:'flex',gap:8,marginTop:12}}>
                      {/* View full prescription page (works for both types) */}
                      <button
                        className="btn btn-primary"
                        style={{flex:1,fontSize:13,padding:'8px'}}
                        onClick={() => navigate(`/prescription/${rx._id}`)}
                      >
                        👁️ View Prescription
                      </button>

                      {/* Download PDF only for written */}
                      {rx.type === 'written' && (
                        <button
                          className="btn btn-outline"
                          style={{fontSize:13,padding:'8px 12px'}}
                          onClick={() => downloadBlob(() => downloadPrescriptionPDF(rx._id), `Prescription_${rx._id}.pdf`)}
                          title="Download PDF"
                        >
                          📄
                        </button>
                      )}

                      {/* Direct file link for uploaded */}
                      {rx.type === 'uploaded' && rx.fileUrl && (
                        <a
                          href={rx.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-outline"
                          style={{fontSize:13,padding:'8px 12px'}}
                          title="Open file"
                        >
                          🔗
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
          }
        </div>
      )}

      {/* Reports Tab */}
      {activeTab === 'reports' && (
        <div className="card" style={{ padding:24 }}>
          <h3 className={styles.cardTitle}>MRI Analysis Reports</h3>
          {recentScans?.filter(s=>s.status==='completed').length === 0 ? (
            <div className={styles.emptyState}><span>📊</span><p>No completed reports yet</p></div>
          ) : recentScans?.filter(s=>s.status==='completed').map(scan => (
            <div key={scan._id} className={styles.reportRow}>
              <div className={styles.reportImg} style={{ backgroundImage:`url(${scan.imageUrl})` }} />
              <div className={styles.reportInfo}>
                <div className={styles.reportDate}>{new Date(scan.createdAt).toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'})}</div>
                <div className={styles.reportStage} style={{ color:STAGE_COLORS[scan.prediction?.predictedClass] }}>
                  Stage: {scan.prediction?.predictedClass} — Confidence: {(scan.prediction?.confidence*100||0).toFixed(1)}%
                </div>
              </div>
              <button className="btn btn-primary" style={{fontSize:13}}
                onClick={() => downloadBlob(() => downloadMRIReport(scan._id), `MRI_Report_${scan._id}.pdf`)}>
                📄 Download
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Payments Tab */}
      {activeTab === 'payments' && (
        <div className="card" style={{ padding:24 }}>
          <h3 className={styles.cardTitle}>Payment History</h3>
          {recentPayments?.filter(p => p.status === 'completed').length === 0 ? <div className={styles.emptyState}><span>💳</span><p>No completed payments yet</p></div> :
            <table className={styles.table}>
              <thead><tr><th>Date</th><th>Amount</th><th>Method</th><th>Status</th><th>Transaction ID</th></tr></thead>
              <tbody>
                {recentPayments?.filter(p => p.status === 'completed').map(p => (
                  <tr key={p._id}>
                    <td>{new Date(p.createdAt).toLocaleDateString()}</td>
                    <td>{p.currency} {p.amount}</td>
                    <td><span className={`badge ${p.method==='stripe'?'badge-purple':'badge-info'}`}>{p.method}</span></td>
                    <td><span className="badge badge-success">completed</span></td>
                    <td style={{fontSize:12,fontFamily:'monospace'}}>{p.transactionId?.substring(0,20) || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        </div>
      )}
    </DashboardLayout>
  );
}
