import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import DashboardLayout from '../components/shared/DashboardLayout';
import {
  getDoctors, getAvailableSlots, bookAppointment,
  createAppointmentStripeIntent, confirmAppointmentStripePayment,
  initiateAppointmentJazzCash,
} from '../utils/api';
import toast from 'react-hot-toast';
import styles from './BookDoctorPage.module.css';

const PLATFORMS = [
  { id: 'googlemeet', label: 'Google Meet',  icon: '📹', desc: 'Requires Google account. Opens meet.new to start a fresh room.' },
  { id: 'zoom',       label: 'Zoom',         icon: '🎥', desc: 'Requires Zoom app. Opens zoom.us to start a new meeting.' },
  { id: 'jitsi',      label: 'Jitsi Meet',   icon: '🔓', desc: 'Free, instant — no account needed. Both sides use same link.' },
];

const DEMO_DOCTORS = [
  {
    _id: 'demo-ali', _isDemo: true,
    name: 'Dr. Ali Hassan', specialization: 'Neurology', experience: 12,
    email: 'dr.alihassan@neuroscan.com',
    availability: [
      { day: 'Monday',    slots: ['10:00','11:00','12:00','15:00','16:00','17:00'] },
      { day: 'Wednesday', slots: ['10:00','11:00','12:00','15:00','16:00'] },
      { day: 'Friday',    slots: ['09:00','10:00','11:00','12:00'] },
      { day: 'Saturday',  slots: ['09:00','10:00','11:00'] },
    ],
  },
  {
    _id: 'demo-sarah', _isDemo: true,
    name: 'Dr. Sarah Khan', specialization: 'Neurology', experience: 6,
    email: 'dr.sarahkhan@neuroscan.com',
    availability: [
      { day: 'Tuesday',   slots: ['08:00','09:00','10:00','13:00','14:00','15:00'] },
      { day: 'Thursday',  slots: ['08:00','09:00','10:00','13:00','14:00','15:00'] },
      { day: 'Saturday',  slots: ['09:00','10:00','11:00','12:00'] },
    ],
  },
  {
    _id: 'demo-omar', _isDemo: true,
    name: 'Dr. Omar Mirza', specialization: 'Neurology', experience: 15,
    email: 'dr.omarmirza@neuroscan.com',
    availability: [
      { day: 'Monday',    slots: ['08:00','09:00','10:00','11:00','14:00','15:00'] },
      { day: 'Tuesday',   slots: ['08:00','09:00','10:00','14:00','15:00'] },
      { day: 'Thursday',  slots: ['09:00','10:00','11:00','15:00','16:00'] },
      { day: 'Friday',    slots: ['08:00','09:00','10:00','11:00'] },
    ],
  },
  {
    _id: 'demo-anam', _isDemo: true,
    name: 'Dr. Anam Tariq', specialization: 'Neurology', experience: 4,
    email: 'dr.anamtariq@neuroscan.com',
    availability: [
      { day: 'Monday',    slots: ['13:00','14:00','15:00','16:00','17:00'] },
      { day: 'Wednesday', slots: ['13:00','14:00','15:00','16:00','17:00'] },
      { day: 'Friday',    slots: ['13:00','14:00','15:00','16:00'] },
      { day: 'Saturday',  slots: ['10:00','11:00','12:00','13:00'] },
    ],
  },
  {
    _id: 'demo-bilal', _isDemo: true,
    name: 'Dr. Bilal Chaudhry', specialization: 'Neurology', experience: 10,
    email: 'dr.bilalchaudhry@neuroscan.com',
    availability: [
      { day: 'Tuesday',   slots: ['09:00','10:00','11:00','12:00','14:00','15:00'] },
      { day: 'Wednesday', slots: ['09:00','10:00','11:00','14:00','15:00','16:00'] },
      { day: 'Thursday',  slots: ['09:00','10:00','11:00','14:00','15:00'] },
      { day: 'Saturday',  slots: ['11:00','12:00','13:00'] },
    ],
  },
];

// ─── Lazy Stripe loader ────────────────────────────────────────────────────────
let stripePromise = null;
function getStripePromise() {
  const key = process.env.REACT_APP_STRIPE_PUBLISHABLE_KEY;
  if (!key || key === 'your_stripe_publishable_key' || key.includes('placeholder')) return null;
  if (!stripePromise) {
    stripePromise = import('@stripe/stripe-js').then(({ loadStripe }) => loadStripe(key));
  }
  return stripePromise;
}

// ─── Stripe form for appointment payment modal ────────────────────────────────
function AppointmentStripeForm({ onSuccess }) {
  const stripeRef   = useRef(null);
  const cardRef     = useRef(null);
  const mountedRef  = useRef(false);
  const cardElRef   = useRef(null);
  const [ready, setReady]               = useState(false);
  const [loading, setLoading]           = useState(false);
  const [clientSecret, setClientSecret] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const promise = getStripePromise();
        if (!promise) return;
        const stripe = await promise;
        if (!stripe || cancelled) return;
        stripeRef.current = stripe;
        const elements = stripe.elements();
        const card = elements.create('card', {
          style: { base: { fontSize: '15px', color: '#1e293b', fontFamily: 'DM Sans, sans-serif', '::placeholder': { color: '#94a3b8' } } },
        });
        cardRef.current = card;
        if (cardElRef.current && !mountedRef.current) {
          card.mount(cardElRef.current);
          mountedRef.current = true;
        }
        const r = await createAppointmentStripeIntent();
        if (!cancelled) { setClientSecret(r.data.clientSecret); setReady(true); }
      } catch (err) {
        if (!cancelled) toast.error('Failed to initialize payment. Check your Stripe key.');
      }
    }
    init();
    return () => {
      cancelled = true;
      if (cardRef.current && mountedRef.current) {
        try { cardRef.current.unmount(); } catch (_) {}
        mountedRef.current = false;
      }
    };
  }, []);

  const handlePay = async (e) => {
    e.preventDefault();
    if (!stripeRef.current || !clientSecret) return;
    setLoading(true);
    try {
      const { error, paymentIntent } = await stripeRef.current.confirmCardPayment(clientSecret, {
        payment_method: { card: cardRef.current },
      });
      if (error) throw new Error(error.message);
      if (paymentIntent.status === 'succeeded') {
        await confirmAppointmentStripePayment({ paymentIntentId: paymentIntent.id });
        toast.success('Payment successful!');
        onSuccess();
      }
    } catch (err) {
      toast.error(err.message || 'Payment failed');
    } finally { setLoading(false); }
  };

  return (
    <form onSubmit={handlePay}>
      <div style={{ border: '1.5px solid #e2e8f0', borderRadius: 10, padding: 16, marginBottom: 12, background: '#f8fafc' }}>
        <div ref={cardElRef} style={{ padding: '8px 0' }} />
        {!ready && (
          <div style={{ display:'flex', alignItems:'center', gap:8, color:'#94a3b8', fontSize:14 }}>
            <div className="spinner" style={{ width:16, height:16 }} /> Loading card form...
          </div>
        )}
      </div>
      <div style={{ fontSize:12, color:'#94a3b8', marginBottom:14 }}>
        Test card: 4242 4242 4242 4242 · Any future date · Any CVV
      </div>
      <button type="submit" className="btn btn-primary" style={{ width:'100%', padding:14, fontSize:15 }} disabled={!ready || loading}>
        {loading ? 'Processing...' : 'Pay $5 USD — Consultation Fee'}
      </button>
    </form>
  );
}

function AppointmentStripeKeyMissing() {
  return (
    <div style={{ background:'#fff7ed', border:'1.5px solid #fed7aa', borderRadius:12, padding:20 }}>
      <div style={{ fontWeight:700, color:'#c2410c', marginBottom:6 }}>Stripe Not Configured</div>
      <p style={{ color:'#9a3412', fontSize:14, margin:0 }}>
        Add your <code>REACT_APP_STRIPE_PUBLISHABLE_KEY</code> to the frontend <code>.env</code> file.
      </p>
    </div>
  );
}

// ─── JazzCash form for appointment payment modal ──────────────────────────────
function AppointmentJazzCashForm({ onSuccess }) {
  const [loading, setLoading] = useState(false);
  const formRef = useRef(null);
  const [formData, setFormData] = useState(null);
  const [actionUrl, setActionUrl] = useState('');

  const handleJazzCash = async () => {
    setLoading(true);
    try {
      const res = await initiateAppointmentJazzCash();
      const { formData: fd, actionUrl: url } = res.data;
      setFormData(fd);
      setActionUrl(url);
      setTimeout(() => { if (formRef.current) formRef.current.submit(); }, 100);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'JazzCash initiation failed');
      setLoading(false);
    }
  };

  return (
    <div>
      {formData && (
        <form ref={formRef} action={actionUrl} method="POST" style={{ display:'none' }}>
          {Object.entries(formData).map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
        </form>
      )}
      <div style={{ background:'#f8fafc', borderRadius:10, padding:16, marginBottom:14 }}>
        <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
          <span style={{ color:'#64748b' }}>Amount</span><b>Rs. 1,400 PKR</b>
        </div>
        <div style={{ display:'flex', justifyContent:'space-between' }}>
          <span style={{ color:'#64748b' }}>Type</span><b>Consultation Fee</b>
        </div>
      </div>
      <button
        style={{ width:'100%', padding:14, fontSize:15, background:'linear-gradient(135deg,#c41e3a,#e63950)', border:'none', borderRadius:10, color:'white', fontWeight:700, cursor:loading?'not-allowed':'pointer', opacity:loading?0.7:1 }}
        onClick={handleJazzCash} disabled={loading}
      >
        {loading ? 'Redirecting to JazzCash...' : 'Pay with JazzCash — Rs. 1,400'}
      </button>
      <p style={{ fontSize:12, color:'#94a3b8', marginTop:10, textAlign:'center' }}>
        You will be redirected to JazzCash secure portal.
      </p>
    </div>
  );
}

// ─── Payment Gate Modal ────────────────────────────────────────────────────────
function AppointmentPaymentModal({ onSuccess, onClose }) {
  const [activeTab, setActiveTab] = useState('stripe');
  const stripeAvailable = !!getStripePromise();

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(15,23,42,0.55)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000, padding:20 }}>
      <div style={{ background:'white', borderRadius:20, padding:32, width:'100%', maxWidth:500, boxShadow:'0 20px 60px rgba(0,0,0,0.2)', maxHeight:'90vh', overflowY:'auto' }}>

        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:24 }}>
          <div>
            <h2 style={{ margin:0, fontSize:22, fontWeight:700, color:'#0f172a' }}>💳 Consultation Payment</h2>
            <p style={{ margin:'6px 0 0', color:'#64748b', fontSize:14 }}>
              A one-time consultation fee is required to book a neurologist.
            </p>
          </div>
          <button onClick={onClose} style={{ background:'none', border:'none', fontSize:22, cursor:'pointer', color:'#94a3b8', padding:4 }}>✕</button>
        </div>

        <div style={{ background:'#f0fdf4', border:'1.5px solid #bbf7d0', borderRadius:12, padding:16, marginBottom:24 }}>
          <div style={{ fontWeight:700, color:'#15803d', marginBottom:8 }}>📋 What's included</div>
          {[['Neurologist Consultation','$5 / Rs. 1,400'],['Doctor–Patient Session','Included'],['Post-consultation Notes','Included']].map(([k,v]) => (
            <div key={k} style={{ display:'flex', justifyContent:'space-between', fontSize:14, color:'#374151', marginBottom:4 }}>
              <span>{k}</span><b>{v}</b>
            </div>
          ))}
        </div>

        <div style={{ display:'flex', gap:8, marginBottom:20 }}>
          {[{id:'stripe',label:'💳 Card / Stripe (USD)'},{id:'jazzcash',label:'📱 JazzCash (PKR)'}].map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{ flex:1, padding:'10px 6px', fontSize:13, fontWeight:600, borderRadius:10, border:'1.5px solid', cursor:'pointer', borderColor:activeTab===tab.id?'#1a56db':'#e2e8f0', background:activeTab===tab.id?'#eff6ff':'white', color:activeTab===tab.id?'#1a56db':'#64748b' }}>
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'stripe' && (stripeAvailable ? <AppointmentStripeForm onSuccess={onSuccess} /> : <AppointmentStripeKeyMissing />)}
        {activeTab === 'jazzcash' && <AppointmentJazzCashForm onSuccess={onSuccess} />}

        <div style={{ display:'flex', gap:8, marginTop:16, justifyContent:'center' }}>
          {['🔒 SSL Encrypted','🛡️ PCI Compliant','✅ Secure'].map(b => (
            <span key={b} style={{ fontSize:11, color:'#64748b', background:'#f1f5f9', borderRadius:6, padding:'4px 8px' }}>{b}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
export default function BookDoctorPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // fromMRI=true means patient came from MRI result → already paid for analysis → no extra fee
  const fromMRI = searchParams.get('from') === 'mri';

  const [doctors, setDoctors]               = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [date, setDate]                     = useState('');
  const [slots, setSlots]                   = useState([]);
  const [selectedSlot, setSelectedSlot]     = useState('');
  const [consultationType, setConsultationType] = useState('online');
  const [platform, setPlatform]             = useState('googlemeet');
  const [notes, setNotes]                   = useState('');
  const [booking, setBooking]               = useState(false);
  const [loadingSlots, setLoadingSlots]     = useState(false);
  const [meetingPreview, setMeetingPreview] = useState('');
  const [bookedMeetingLink]                 = useState('');

  // Payment gate: MRI-flow patients skip it; direct bookers must pay before booking
  const [consultationPaid, setConsultationPaid] = useState(fromMRI);
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  const minDateStr = new Date().toISOString().split('T')[0];

  useEffect(() => {
    setLoadingDoctors(true);
    getDoctors()
      .then(r => {
        const fetched = r.data.doctors || [];
        const emails = new Set(fetched.map(d => d.email));
        const extras = DEMO_DOCTORS.filter(d => !emails.has(d.email));
        const all = [...fetched, ...extras];
        setDoctors(all);
        if (all.length > 0) setSelectedDoctor(all[0]);
      })
      .catch(() => {
        setDoctors(DEMO_DOCTORS);
        setSelectedDoctor(DEMO_DOCTORS[0]);
        toast('Showing demo doctors — backend may be offline', { icon: 'ℹ️' });
      })
      .finally(() => setLoadingDoctors(false));
  }, []);

  useEffect(() => {
    if (!selectedDoctor || !date) return;
    if (selectedDoctor._isDemo) {
      const dayName = new Date(date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long' });
      const avail = selectedDoctor.availability.find(a => a.day === dayName);
      setSlots(avail ? avail.slots : []);
      setSelectedSlot('');
      return;
    }
    setLoadingSlots(true);
    getAvailableSlots(selectedDoctor._id, date)
      .then(r => { setSlots(r.data.slots); setSelectedSlot(''); })
      .catch(() => setSlots([]))
      .finally(() => setLoadingSlots(false));
  }, [selectedDoctor, date]);

  useEffect(() => {
    if (consultationType !== 'online' || !selectedDoctor || !date || !selectedSlot) {
      setMeetingPreview(''); return;
    }
    const roomName = `NeuroScanAI-${(selectedDoctor._id || 'demo').toString().replace(/[^a-zA-Z0-9]/g,'').slice(-12)}`;
    if (platform === 'jitsi')           setMeetingPreview(`https://meet.jit.si/${roomName}`);
    else if (platform === 'googlemeet') setMeetingPreview('https://meet.new');
    else                                setMeetingPreview('https://zoom.us/start/videomeeting');
  }, [platform, consultationType, selectedDoctor, date, selectedSlot]);

  const handlePaymentSuccess = () => {
    setConsultationPaid(true);
    setShowPaymentModal(false);
    toast.success('Payment complete! Now confirm your appointment.');
  };

  const handleBook = async () => {
    if (!selectedDoctor || !date || !selectedSlot)
      return toast.error('Please select doctor, date, and time slot');

    // Direct booking: trigger payment modal first
    if (!consultationPaid) {
      setShowPaymentModal(true);
      return;
    }

    if (selectedDoctor._isDemo) toast('Connecting to backend...', { icon: '⏳' });

    setBooking(true);
    try {
      const { data } = await bookAppointment({
        doctorId: selectedDoctor._id,
        date, timeSlot: selectedSlot, consultationType,
        platform: consultationType === 'online' ? platform : undefined,
        notes,
      });
      toast.success('Appointment booked successfully!');
      navigate(`/appointment-confirmed/${data.appointment._id}`);
    } catch (err) {
      const msg = err.response?.data?.message || '';
      if (selectedDoctor._isDemo && (err.response?.status === 400 || err.response?.status === 404 || msg.includes('Doctor not found') || msg.includes('Cast to ObjectId'))) {
        toast.error('This doctor is not yet in the database. Ask your admin to register doctors via Firebase, then they will appear here for real booking.');
      } else {
        toast.error(msg || 'Booking failed. Please try again.');
      }
    } finally { setBooking(false); }
  };

  return (
    <DashboardLayout title="Book Neurologist" subtitle="Schedule a consultation with a certified neurologist">

      {/* ── Info banners ── */}
      {!fromMRI && !consultationPaid && (
        <div style={{ background:'linear-gradient(135deg,#eff6ff,#dbeafe)', border:'1.5px solid #bfdbfe', borderRadius:12, padding:'14px 20px', marginBottom:20, display:'flex', alignItems:'center', gap:12 }}>
          <span style={{ fontSize:22 }}>💳</span>
          <div>
            <div style={{ fontWeight:700, color:'#1e40af', fontSize:15 }}>Consultation fee required</div>
            <div style={{ color:'#3b82f6', fontSize:13 }}>
              A <b>$5 USD / Rs. 1,400 PKR</b> fee is charged when you confirm your booking.
            </div>
          </div>
        </div>
      )}

      {!fromMRI && consultationPaid && (
        <div style={{ background:'linear-gradient(135deg,#f0fdf4,#dcfce7)', border:'1.5px solid #bbf7d0', borderRadius:12, padding:'14px 20px', marginBottom:20, display:'flex', alignItems:'center', gap:12 }}>
          <span style={{ fontSize:22 }}>✅</span>
          <div>
            <div style={{ fontWeight:700, color:'#15803d', fontSize:15 }}>Consultation fee paid</div>
            <div style={{ color:'#16a34a', fontSize:13 }}>Select your preferred doctor, date, and slot, then confirm your appointment.</div>
          </div>
        </div>
      )}

      {fromMRI && (
        <div style={{ background:'linear-gradient(135deg,#f0fdf4,#dcfce7)', border:'1.5px solid #bbf7d0', borderRadius:12, padding:'14px 20px', marginBottom:20, display:'flex', alignItems:'center', gap:12 }}>
          <span style={{ fontSize:22 }}>✅</span>
          <div>
            <div style={{ fontWeight:700, color:'#15803d', fontSize:15 }}>MRI payment covers your consultation</div>
            <div style={{ color:'#16a34a', fontSize:13 }}>Your MRI analysis payment includes doctor consultation access — no additional charge.</div>
          </div>
        </div>
      )}

      <div className={styles.bookingGrid}>

        {/* Left column: Doctor & Consultation Type */}
        <div>
          <div className="card" style={{ padding:24, marginBottom:20 }}>
            <h3 className={styles.secTitle}>👨‍⚕️ Select Neurologist</h3>
            {loadingDoctors ? (
              <div style={{ display:'flex', alignItems:'center', gap:12, padding:'20px 0', color:'#64748b' }}>
                <span className="spinner" style={{ width:24, height:24 }} /><span>Loading neurologists...</span>
              </div>
            ) : doctors.length === 0 ? (
              <div className={styles.empty}><p>No neurologists available.</p></div>
            ) : (
              doctors.map(doc => (
                <div
                  key={doc._id}
                  className={`${styles.doctorCard} ${selectedDoctor?._id === doc._id ? styles.selectedDoctor : ''}`}
                  onClick={() => { setSelectedDoctor(doc); setDate(''); setSlots([]); setSelectedSlot(''); }}
                >
                  <div className={styles.docAvatar}>
                    {doc.avatar
                      ? <img src={doc.avatar} alt={doc.name} style={{ width:'100%',height:'100%',borderRadius:'50%',objectFit:'cover' }} />
                      : doc.name.charAt(0)
                    }
                  </div>
                  <div className={styles.docInfo}>
                    <div className={styles.docName}>{doc.name}</div>
                    <div className={styles.docSpec}>🧠 {doc.specialization}</div>
                    <div className={styles.docExp}>⭐ {doc.experience} years experience</div>
                    {doc._isDemo && <div style={{ fontSize:11, color:'#f59e0b', marginTop:2 }}>⚠️ Add to Firebase to enable real login</div>}
                  </div>
                  {selectedDoctor?._id === doc._id && <span className={styles.selectedCheck}>✓</span>}
                </div>
              ))
            )}
          </div>

          <div className="card" style={{ padding:24, marginBottom:20 }}>
            <h3 className={styles.secTitle}>💬 Consultation Type</h3>
            <div className={styles.typeGrid}>
              <div className={`${styles.typeCard} ${consultationType==='online'?styles.selectedType:''}`} onClick={() => setConsultationType('online')}>
                <span>🎥</span><div><b>Online</b><p>Video consultation from home</p></div>
              </div>
              <div className={`${styles.typeCard} ${consultationType==='onsite'?styles.selectedType:''}`} onClick={() => setConsultationType('onsite')}>
                <span>🏥</span><div><b>Onsite</b><p>Visit clinic in person</p></div>
              </div>
            </div>
            {consultationType === 'online' && (
              <div className={styles.platformGrid}>
                <p className={styles.platformLabel}>Select Platform:</p>
                {PLATFORMS.map(p => (
                  <div key={p.id} className={`${styles.platformCard} ${platform===p.id?styles.selectedPlatform:''}`} onClick={() => setPlatform(p.id)}>
                    <span>{p.icon}</span>
                    <div><b>{p.label}</b><p>{p.desc}</p></div>
                    {platform === p.id && <span className={styles.check}>✓</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column: Date / Slots / Summary */}
        <div>
          <div className="card" style={{ padding:24, marginBottom:20 }}>
            <h3 className={styles.secTitle}>📅 Select Date & Time</h3>
            <div style={{ marginBottom:20 }}>
              <label>Preferred Date</label>
              <input type="date" value={date} min={minDateStr} onChange={e => setDate(e.target.value)} />
            </div>
            {date && (
              <div>
                <label>Available Slots</label>
                {loadingSlots ? (
                  <div className={styles.loadingSlots}><span className="spinner" style={{width:24,height:24}} /> Loading slots...</div>
                ) : slots.length === 0 ? (
                  <div className={styles.noSlots}>No slots available for this date. Try another day.</div>
                ) : (
                  <div className={styles.slotsGrid}>
                    {slots.map(s => (
                      <button key={s} className={`${styles.slotBtn} ${selectedSlot===s?styles.selectedSlot:''}`} onClick={() => setSelectedSlot(s)}>
                        🕐 {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div style={{ marginTop:20 }}>
              <label>Notes (Optional)</label>
              <textarea rows={3} placeholder="Describe your symptoms..." value={notes} onChange={e => setNotes(e.target.value)} style={{ resize:'vertical' }} />
            </div>
          </div>

          <div className={styles.summaryCard}>
            <h3 className={styles.secTitle}>📋 Booking Summary</h3>
            <div className={styles.sumRows}>
              <div className={styles.sumRow}><span>Doctor</span><b>{selectedDoctor?.name || '—'}</b></div>
              <div className={styles.sumRow}><span>Specialization</span><b>{selectedDoctor?.specialization || '—'}</b></div>
              <div className={styles.sumRow}><span>Date</span><b>{date ? new Date(date+'T12:00:00').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'}) : '—'}</b></div>
              <div className={styles.sumRow}><span>Time</span><b>{selectedSlot || '—'}</b></div>
              <div className={styles.sumRow}><span>Type</span><b>{consultationType==='online'?`🎥 Online (${PLATFORMS.find(p=>p.id===platform)?.label || platform})`:'🏥 Onsite'}</b></div>
              <div className={styles.sumRow}>
                <span>Consultation Fee</span>
                <b style={{ color: (fromMRI || consultationPaid) ? '#059669' : '#dc2626' }}>
                  {fromMRI ? '✅ Covered by MRI' : consultationPaid ? '✅ Paid' : '$5 / Rs. 1,400'}
                </b>
              </div>
              {consultationType === 'online' && selectedSlot && (
                <div className={styles.sumRow} style={{ flexDirection:'column', alignItems:'flex-start', gap:6 }}>
                  <span>Meeting Link</span>
                  {platform === 'jitsi' && (
                    <a href={bookedMeetingLink || meetingPreview} target="_blank" rel="noreferrer" style={{ fontSize:12, color:'#1a56db', wordBreak:'break-all', textDecoration:'underline' }}>
                      {bookedMeetingLink || meetingPreview}
                    </a>
                  )}
                  {platform === 'googlemeet' && (
                    <div style={{ fontSize:12, color:'#64748b' }}>
                      A new Google Meet room will be created when you click Join.
                      <a href="https://meet.new" target="_blank" rel="noreferrer" style={{ display:'block', color:'#1a56db', marginTop:2 }}>meet.new ↗</a>
                    </div>
                  )}
                  {platform === 'zoom' && (
                    <div style={{ fontSize:12, color:'#64748b' }}>
                      Zoom will open and start a new meeting when you click Join.
                      <a href="https://zoom.us/start/videomeeting" target="_blank" rel="noreferrer" style={{ display:'block', color:'#1a56db', marginTop:2 }}>zoom.us/start ↗</a>
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              className="btn btn-primary"
              style={{ width:'100%', padding:14, fontSize:15, marginTop:20 }}
              onClick={handleBook}
              disabled={booking || !selectedSlot || !date}
            >
              {booking ? 'Booking...' : !consultationPaid ? '💳 Pay & Confirm Appointment' : '✅ Confirm Appointment'}
            </button>

            {!consultationPaid && !fromMRI && (
              <p style={{ fontSize:12, color:'#64748b', textAlign:'center', marginTop:8 }}>
                You'll be prompted to pay <b>$5 / Rs. 1,400</b> before the booking is confirmed.
              </p>
            )}
          </div>
        </div>
      </div>

      {showPaymentModal && (
        <AppointmentPaymentModal
          onSuccess={handlePaymentSuccess}
          onClose={() => setShowPaymentModal(false)}
        />
      )}
    </DashboardLayout>
  );
}
