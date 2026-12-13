import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/shared/DashboardLayout';
import { getScan, createStripeIntent, confirmStripePayment, initiateJazzCash } from '../utils/api';
import toast from 'react-hot-toast';
import styles from './PaymentPage.module.css';

// ─── Lazy Stripe loader ────────────────────────────────────────────────────────
let stripePromise = null;
function getStripePromise() {
  const key = process.env.REACT_APP_STRIPE_PUBLISHABLE_KEY;
  if (!key || key === 'your_stripe_publishable_key' || key.includes('placeholder')) {
    return null;
  }
  if (!stripePromise) {
    stripePromise = import('@stripe/stripe-js').then(({ loadStripe }) => loadStripe(key));
  }
  return stripePromise;
}

// ─── Stripe card form ─────────────────────────────────────────────────────────
function StripeForm({ scanId, onSuccess }) {
  const stripeRef   = useRef(null);
  const elementsRef = useRef(null);
  const cardRef     = useRef(null);
  const mountedRef  = useRef(false);
  const [ready, setReady]         = useState(false);
  const [loading, setLoading]     = useState(false);
  const [initError, setInitError] = useState(null);
  const [clientSecret, setClientSecret] = useState(null);
  const cardElRef = useRef(null);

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
        elementsRef.current = elements;
        const card = elements.create('card', {
          style: {
            base: {
              fontSize: '15px',
              color: '#1e293b',
              fontFamily: 'DM Sans, sans-serif',
              '::placeholder': { color: '#94a3b8' },
            },
          },
        });
        cardRef.current = card;
        if (cardElRef.current && !mountedRef.current) {
          card.mount(cardElRef.current);
          mountedRef.current = true;
        }
        const r = await createStripeIntent({ scanId });
        if (!cancelled) {
          setClientSecret(r.data.clientSecret);
          setReady(true);
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err?.response?.data?.message || err.message || 'Could not connect to payment server.';
          setInitError(msg);
        }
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
  }, [scanId]);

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
        await confirmStripePayment({ paymentIntentId: paymentIntent.id, scanId });
        toast.success('Payment successful! Preparing your analysis...');
        onSuccess();
      }
    } catch (err) {
      toast.error(err.message || 'Payment failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (initError) {
    return (
      <div style={{ background: '#fff1f2', border: '1.5px solid #fecdd3', borderRadius: 12, padding: 20, marginTop: 8 }}>
        <div style={{ fontWeight: 700, color: '#be123c', marginBottom: 6 }}>⚠️ Payment Initialization Error</div>
        <p style={{ color: '#9f1239', fontSize: 14, margin: 0 }}>{initError}</p>
        <button
          className="btn btn-outline"
          style={{ marginTop: 12, fontSize: 13 }}
          onClick={() => { setInitError(null); }}
        >
          🔄 Retry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handlePay} className={styles.stripeForm}>
      <div className={styles.cardElement}>
        <div ref={cardElRef} style={{ padding: '12px 0' }} />
        {!ready && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#94a3b8', fontSize: 14 }}>
            <div className="spinner" style={{ width: 16, height: 16 }} />
            Loading card form...
          </div>
        )}
      </div>
      <div className={styles.testCard}>
        <span>Test card:</span> 4242 4242 4242 4242 · Any future date · Any CVV
      </div>
      <button
        type="submit"
        className="btn btn-primary"
        style={{ width: '100%', padding: 14, fontSize: 15 }}
        disabled={!ready || loading}
      >
        {loading ? (
          <><span className="spinner" style={{ width: 16, height: 16, marginRight: 8 }} />Processing Payment...</>
        ) : 'Pay $9 USD'}
      </button>
    </form>
  );
}

function StripeKeyMissing() {
  return (
    <div style={{
      background: '#fff7ed', border: '1.5px solid #fed7aa',
      borderRadius: 12, padding: 20, marginTop: 8,
    }}>
      <div style={{ fontWeight: 700, color: '#c2410c', marginBottom: 6 }}>
        Stripe Not Configured
      </div>
      <p style={{ color: '#9a3412', fontSize: 14, margin: 0 }}>
        Add your <code>REACT_APP_STRIPE_PUBLISHABLE_KEY</code> to the frontend <code>.env</code> file.
        Get your test key from the{' '}
        <a href="https://dashboard.stripe.com/test/apikeys" target="_blank" rel="noreferrer"
           style={{ color: '#7c3aed' }}>Stripe Dashboard</a>.
      </p>
    </div>
  );
}

// ─── JazzCash form ────────────────────────────────────────────────────────────
function JazzCashForm({ scanId, onSuccess }) {
  const [loading, setLoading] = useState(false);
  const formRef = useRef(null);
  const [formData, setFormData] = useState(null);
  const [actionUrl, setActionUrl] = useState('');

  const handleJazzCash = async () => {
    setLoading(true);
    try {
      const res = await initiateJazzCash({ scanId });
      const { formData: fd, actionUrl: url } = res.data;
      setFormData(fd);
      setActionUrl(url);
      setTimeout(() => {
        if (formRef.current) formRef.current.submit();
      }, 100);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'JazzCash initiation failed. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div>
      {formData && (
        <form ref={formRef} action={actionUrl} method="POST" style={{ display: 'none' }}>
          {Object.entries(formData).map(([key, value]) => (
            <input key={key} type="hidden" name={key} value={value} />
          ))}
        </form>
      )}

      <div className={styles.jazzInfo}>
        <div className={styles.jazzRow}><span>Payment Method</span><b>JazzCash Mobile Wallet / Card</b></div>
        <div className={styles.jazzRow}><span>Amount</span><b>Rs. 2,500 PKR</b></div>
        <div className={styles.jazzRow}><span>Currency</span><b>Pakistani Rupee (PKR)</b></div>
        <div className={styles.jazzRow}><span>Processing</span><b>Instant</b></div>
      </div>

      <button
        style={{
          width: '100%', padding: 14, fontSize: 15,
          background: 'linear-gradient(135deg, #c41e3a 0%, #e63950 100%)',
          border: 'none', borderRadius: 10, color: 'white', fontWeight: 700,
          cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1,
        }}
        onClick={handleJazzCash}
        disabled={loading}
      >
        {loading ? (
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <span className="spinner" style={{ width: 16, height: 16, borderColor: 'rgba(255,255,255,0.3)', borderTopColor: 'white' }} />
            Redirecting to JazzCash...
          </span>
        ) : 'Pay with JazzCash — Rs. 2,500'}
      </button>

      <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 10, textAlign: 'center' }}>
        You will be redirected to JazzCash secure portal to complete payment.
      </p>
    </div>
  );
}

// ─── MRI Image with graceful loading ─────────────────────────────────────────
function MRIThumbnail({ src }) {
  const [imgState, setImgState] = useState('loading'); // loading | loaded | error

  if (!src) {
    return (
      <div style={{
        height: 120, background: 'linear-gradient(135deg, #f1f5f9, #e2e8f0)',
        borderRadius: 10, marginBottom: 16,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8
      }}>
        <span className="spinner" style={{ width: 24, height: 24 }} />
        <span style={{ fontSize: 12, color: '#94a3b8' }}>Loading scan...</span>
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', marginBottom: 16 }}>
      {imgState === 'loading' && (
        <div style={{
          height: 120, background: 'linear-gradient(135deg, #f1f5f9, #e2e8f0)',
          borderRadius: 10, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: 8
        }}>
          <span className="spinner" style={{ width: 24, height: 24 }} />
          <span style={{ fontSize: 12, color: '#94a3b8' }}>Loading MRI preview...</span>
        </div>
      )}
      {imgState === 'error' && (
        <div style={{
          height: 120, background: 'linear-gradient(135deg, #f8fafc, #f1f5f9)',
          borderRadius: 10, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 0
        }}>
          <span style={{ fontSize: 32 }}>🧠</span>
          <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>MRI Scan Ready</span>
        </div>
      )}
      <img
        src={src}
        alt="MRI"
        className={styles.sumMRI}
        style={{ display: imgState === 'loaded' ? 'block' : 'none' }}
        onLoad={() => setImgState('loaded')}
        onError={() => setImgState('error')}
      />
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function PaymentPage() {
  const { scanId }  = useParams();
  const navigate    = useNavigate();
  const [scan, setScan]         = useState(null);
  const [scanError, setScanError] = useState(false);
  const [activeTab, setActiveTab] = useState('stripe');
  const stripeAvailable = !!getStripePromise();

  useEffect(() => {
    getScan(scanId)
      .then(r => setScan(r.data.scan))
      .catch(() => setScanError(true));
  }, [scanId]);

  const onPaymentSuccess = () => {
    // Navigate immediately — MRIResultPage handles loading state properly
    navigate(`/mri-result/${scanId}`);
  };

  if (scanError) {
    return (
      <DashboardLayout title="Secure Payment" subtitle="Pay to unlock AI-powered MRI analysis">
        <div style={{ textAlign: 'center', padding: 60 }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>❌</div>
          <h3>Scan Not Found</h3>
          <p style={{ color: '#64748b' }}>This MRI scan could not be loaded. Please upload again.</p>
          <button className="btn btn-primary" onClick={() => navigate('/mri-upload')} style={{ marginTop: 16 }}>
            Upload MRI
          </button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Secure Payment" subtitle="Pay to unlock AI-powered MRI analysis">
      <div className={styles.paymentGrid}>
        <div>
          <div className="card" style={{ padding: 32 }}>
            <h3 className={styles.cardTitle}>Choose Payment Method</h3>

            <div className={styles.methodTabs}>
              <button
                className={`${styles.methodTab} ${activeTab === 'stripe' ? styles.activeMethod : ''}`}
                onClick={() => setActiveTab('stripe')}
              >
                💳 Card / Stripe (USD)
              </button>
              <button
                className={`${styles.methodTab} ${activeTab === 'jazzcash' ? styles.activeMethod : ''}`}
                onClick={() => setActiveTab('jazzcash')}
              >
                📱 JazzCash (PKR)
              </button>
            </div>

            {activeTab === 'stripe' && (
              <div className={styles.methodContent}>
                <div className={styles.methodHeader}>
                  <div className={styles.methodIcon}>💳</div>
                  <div>
                    <h4>Stripe Secure Payment</h4>
                    <p>Pay with credit/debit card. Secured by Stripe.</p>
                  </div>
                </div>
                {stripeAvailable
                  ? <StripeForm scanId={scanId} onSuccess={onPaymentSuccess} />
                  : <StripeKeyMissing />
                }
              </div>
            )}

            {activeTab === 'jazzcash' && (
              <div className={styles.methodContent}>
                <div className={styles.methodHeader}>
                  <div className={styles.methodIcon}>📱</div>
                  <div>
                    <h4>JazzCash — Mobile Wallet</h4>
                    <p>Pay via JazzCash mobile wallet or debit/credit card in PKR. Fast & secure.</p>
                  </div>
                </div>
                <JazzCashForm scanId={scanId} onSuccess={onPaymentSuccess} />
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="card" style={{ padding: 28 }}>
            <h4 className={styles.sumTitle}>Order Summary</h4>

            {/* MRI thumbnail with graceful loading — no broken image ever */}
            <MRIThumbnail src={scan?.imageUrl} />

            <div className={styles.sumRows}>
              <div className={styles.sumRow}><span>MRI AI Analysis</span><b>Rs. 2,500 / $9</b></div>
              <div className={styles.sumRow}><span>4-Stage Classification</span><b>Included</b></div>
              <div className={styles.sumRow}><span>PDF Report</span><b>Included</b></div>
              <div className={styles.sumRow}><span>Doctor Consultation Access</span><b>Included</b></div>
              <div className={`${styles.sumRow} ${styles.sumTotal}`}>
                <span>Total</span>
                <b>{activeTab === 'jazzcash' ? 'Rs. 2,500 PKR' : '$9.00 USD'}</b>
              </div>
            </div>
            <div className={styles.securityBadges}>
              <div className={styles.badge}>🔒 SSL Encrypted</div>
              <div className={styles.badge}>🛡️ PCI Compliant</div>
              <div className={styles.badge}>✅ Secure Checkout</div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
