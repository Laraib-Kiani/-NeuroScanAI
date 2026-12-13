import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/shared/DashboardLayout';
import { submitFeedback, updateAppointmentStatus } from '../utils/api';
import toast from 'react-hot-toast';
import Confetti from 'react-confetti';
import styles from './FeedbackPage.module.css';

export default function FeedbackPage() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async () => {
    if (!rating) return toast.error('Please select a rating');
    setLoading(true);
    try {
      await submitFeedback({ appointmentId, rating, comment, type: 'doctor' });
      setDone(true);
      toast.success('Thank you for your feedback!');
    } catch { toast.error('Failed to submit feedback'); }
    finally { setLoading(false); }
  };

  if (done) return (
    <DashboardLayout>
      <Confetti width={window.innerWidth} height={window.innerHeight} recycle={false} numberOfPieces={200} />
      <div className={styles.successCard}>
        <div className={styles.successEmoji}>🎉</div>
        <h2>Thank You for Your Feedback!</h2>
        <p>Your feedback helps us improve our service and support better patient care.</p>
        <div className={styles.ratingDisplay}>
          {[...Array(5)].map((_,i) => <span key={i} style={{ color: i<rating ? '#f59e0b' : '#e2e8f0', fontSize:32 }}>★</span>)}
        </div>
        {comment && <div className={styles.commentDisplay}>"{comment}"</div>}
        <button className="btn btn-primary" style={{ padding:'14px 32px', fontSize:15 }} onClick={() => navigate('/dashboard')}>
          🏠 Return to Dashboard
        </button>
      </div>
    </DashboardLayout>
  );

  return (
    <DashboardLayout title="Rate Your Consultation" subtitle="Share your experience to help us improve">
      <div className={styles.feedbackCard}>
        <div className={styles.feedbackIcon}>⭐</div>
        <h2>How was your consultation?</h2>
        <p>Your honest feedback helps our neurologists provide better care</p>

        {/* Star Rating */}
        <div className={styles.starRow}>
          {[1,2,3,4,5].map(star => (
            <button key={star} className={styles.star}
              onClick={() => setRating(star)}
              onMouseEnter={() => setHover(star)}
              onMouseLeave={() => setHover(0)}>
              <span style={{ color: star <= (hover || rating) ? '#f59e0b' : '#e2e8f0' }}>★</span>
            </button>
          ))}
        </div>
        {rating > 0 && (
          <div className={styles.ratingLabel}>
            {['','Poor','Fair','Good','Very Good','Excellent'][rating]}
          </div>
        )}

        {/* Quick tags */}
        <div className={styles.tagGrid}>
          {['Professional','Helpful','Clear explanation','On time','Thorough','Caring'].map(tag => (
            <button key={tag} className={`${styles.tag} ${comment.includes(tag) ? styles.tagSelected : ''}`}
              onClick={() => setComment(p => p.includes(tag) ? p.replace(tag,'').trim() : `${p} ${tag}`.trim())}>
              {tag}
            </button>
          ))}
        </div>

        <div style={{ width:'100%', marginBottom:20 }}>
          <label>Additional Comments</label>
          <textarea rows={4} placeholder="Share more about your experience..." value={comment} onChange={e => setComment(e.target.value)} style={{ resize:'vertical' }} />
        </div>

        <div className={styles.feedbackActions}>
          <button className="btn btn-primary" style={{ padding:'13px 32px', fontSize:15 }} onClick={handleSubmit} disabled={loading}>
            {loading ? 'Submitting...' : '✅ Submit Feedback'}
          </button>
          <button className="btn btn-outline" style={{ padding:'13px 24px' }} onClick={() => navigate('/dashboard')}>
            Skip
          </button>
        </div>
      </div>
    </DashboardLayout>
  );
}
