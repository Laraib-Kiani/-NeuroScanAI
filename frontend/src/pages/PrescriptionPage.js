import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/shared/DashboardLayout';
import { getPrescription, downloadPrescriptionPDF } from '../utils/api';
import toast from 'react-hot-toast';
import styles from './PrescriptionPage.module.css';

export default function PrescriptionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [rx, setRx] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getPrescription(id)
      .then(r => setRx(r.data.prescription))
      .catch(() => { toast.error('Failed to load prescription'); navigate('/dashboard'); })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  const downloadPDF = async () => {
    try {
      const r = await downloadPrescriptionPDF(id);
      const url = URL.createObjectURL(new Blob([r.data], { type:'application/pdf' }));
      const a = document.createElement('a'); a.href = url; a.download = `Prescription_${id}.pdf`; a.click();
    } catch { toast.error('Download failed'); }
  };

  if (loading) return <DashboardLayout><div style={{display:'flex',justifyContent:'center',padding:80}}><div className="spinner" /></div></DashboardLayout>;

  return (
    <DashboardLayout title="Prescription" subtitle="Digital prescription from your neurologist">
      <div className={styles.rxPage}>
        <div className={styles.rxHeader}>
          <div className={styles.hospitalHeader}>
            <div className={styles.hospitalLogo}>🧠</div>
            <div>
              <h1>NeuroScanAI Medical Platform</h1>
              <p>Official Digital Prescription</p>
            </div>
            <div className={styles.rxDate}>
              Date: {new Date(rx?.createdAt).toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'})}
            </div>
          </div>
        </div>

        <div className={styles.rxBody}>
          <div className={styles.twoCol}>
            <div className={styles.infoSection}>
              <h4>Prescribing Doctor</h4>
              {rx?.doctorId?.avatar && (
                <img src={rx.doctorId.avatar} alt={rx.doctorId.name}
                  style={{width:64,height:64,borderRadius:'50%',objectFit:'cover',marginBottom:8,border:'2px solid #e2e8f0'}} />
              )}
              <p className={styles.doctorName}>Dr. {rx?.doctorId?.name?.replace(/^Dr\.?\s*/i, '')}</p>
              <p>{rx?.doctorId?.specialization}</p>
              <p>License: {rx?.doctorId?.licenseNumber || 'NMC-2019-7823'}</p>
            </div>
            <div className={styles.infoSection}>
              <h4>Patient Information</h4>
              <p className={styles.patientName}>{rx?.patientId?.name}</p>
              <p>{rx?.patientId?.email}</p>
              {rx?.patientId?.gender && <p>Gender: {rx.patientId.gender}</p>}
            </div>
          </div>

          {rx?.diagnosis && (
            <div className={styles.diagnosisBox}>
              <h4>Diagnosis</h4>
              <p>{rx.diagnosis}</p>
            </div>
          )}

          {/* Uploaded prescription file */}
          {rx?.type === 'uploaded' && rx?.fileUrl ? (
            <div className={styles.uploadedRx}>
              <h4>📎 Uploaded Prescription File</h4>
              {rx.fileUrl.match(/\.(jpg|jpeg|png)/i) ? (
                <div style={{textAlign:'center'}}>
                  <img src={rx.fileUrl} alt="Prescription" className={styles.rxImage} style={{maxHeight:600,objectFit:'contain'}} />
                  <div style={{marginTop:12}}>
                    <a href={rx.fileUrl} target="_blank" rel="noreferrer" className="btn btn-outline" style={{fontSize:14}}>
                      🔍 Open Full Size
                    </a>
                  </div>
                </div>
              ) : rx.fileUrl.match(/\.pdf/i) ? (
                <div>
                  <iframe
                    src={rx.fileUrl}
                    title="Prescription PDF"
                    style={{width:'100%',height:550,border:'1.5px solid #e2e8f0',borderRadius:10}}
                  />
                  <div style={{marginTop:10}}>
                    <a href={rx.fileUrl} target="_blank" rel="noreferrer" className="btn btn-outline" style={{fontSize:14}}>
                      📄 Open PDF in New Tab
                    </a>
                  </div>
                </div>
              ) : (
                <a href={rx.fileUrl} target="_blank" rel="noreferrer" className="btn btn-primary">📎 View Prescription File</a>
              )}
            </div>
          ) : (
            /* Written medications */
            rx?.medications?.length > 0 && (
              <div className={styles.medsSection}>
                <h4>💊 Medications</h4>
                <div className={styles.medsTable}>
                  <div className={styles.medsHeader}>
                    <span>Medication</span><span>Dosage</span><span>Frequency</span><span>Duration</span>
                  </div>
                  {rx.medications.map((med, i) => (
                    <div key={i} className={styles.medRow}>
                      <span className={styles.medName}>{med.name}</span>
                      <span>{med.dosage}</span>
                      <span>{med.frequency}</span>
                      <span>{med.duration}</span>
                    </div>
                  ))}
                </div>
                {rx.medications.some(m => m.instructions) && (
                  <div className={styles.instructions}>
                    <h5>Special Instructions</h5>
                    {rx.medications.filter(m => m.instructions).map((m,i) => (
                      <p key={i}><b>{m.name}:</b> {m.instructions}</p>
                    ))}
                  </div>
                )}
              </div>
            )
          )}

          {rx?.notes && (
            <div className={styles.notesBox}>
              <h4>Doctor's Notes</h4>
              <p>{rx.notes}</p>
            </div>
          )}

          {rx?.followUpDate && (
            <div className={styles.followUp}>
              📅 Follow-up appointment: <b>{new Date(rx.followUpDate).toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}</b>
            </div>
          )}
        </div>

        <div className={styles.rxActions}>
          <button className="btn btn-primary" style={{ padding:'13px 28px', fontSize:15 }} onClick={downloadPDF}>
            📄 Download PDF
          </button>
          <button className="btn btn-outline" style={{ padding:'13px 24px' }} onClick={() => navigate('/dashboard')}>
            ← Back to Dashboard
          </button>
        </div>
      </div>
    </DashboardLayout>
  );
}
