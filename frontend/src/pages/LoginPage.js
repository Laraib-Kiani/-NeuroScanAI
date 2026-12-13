
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import styles from './AuthPage.module.css';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const { login, resetPassword } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!email.trim() || !password.trim()) {
      toast.error('Please enter your email and password.');
      return;
    }

    setLoading(true);

    try {
      const user = await login(email.trim(), password);

      toast.success(`Welcome back, ${user?.name?.split(' ')[0] || 'User'}! 👋`);

      if (user?.role === 'doctor') {
        navigate('/doctor/dashboard');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      const code = err.code || '';
      let msg = 'Login failed. Please check your credentials.';

      if (code === 'auth/user-not-found') msg = 'No account found with this email.';
      else if (code === 'auth/wrong-password') msg = 'Incorrect password. Try again.';
      else if (code === 'auth/invalid-email') msg = 'Invalid email address.';
      else if (code === 'auth/too-many-requests') msg = 'Too many attempts. Please wait and try again.';
      else if (code === 'auth/invalid-credential') msg = 'Invalid email or password.';
      else if (code === 'auth/network-request-failed') msg = 'Network error. Check your connection.';
      else if (err.response?.data?.message) msg = err.response.data.message;

      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      toast.error('Please enter your email address first.');
      return;
    }

    setResetLoading(true);

    try {
      await resetPassword(email.trim());
      toast.success('Password reset email sent! Please check your inbox.');
    } catch (err) {
      let msg = 'Could not send password reset email. Please try again.';

      if (err.code === 'auth/user-not-found') {
        msg = 'No account found with this email.';
      } else if (err.code === 'auth/invalid-email') {
        msg = 'Please enter a valid email address.';
      } else if (err.code === 'auth/too-many-requests') {
        msg = 'Too many attempts. Please try again later.';
      }

      toast.error(msg);
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className={styles.authPage}>
      <div className={styles.authLeft}>
        <div className={styles.authBrand}>
          <div className={styles.brandLogo}>🧠</div>
          <h1>NeuroScan<span>AI</span></h1>
          <p>Advanced AI-powered Alzheimer's<br />detection and care platform</p>
        </div>

        <div className={styles.authDecor}>
          {[...Array(5)].map((_, i) => (
            <div key={i} className={styles.decorCircle}
              style={{
                width: 60 + i * 40,
                height: 60 + i * 40,
                animationDelay: `${i * 0.5}s`
              }} />
          ))}
        </div>
      </div>

      <div className={styles.authRight}>
        <div className={styles.authCard}>
          <div className={styles.authCardHeader}>
            <h2>Welcome Back</h2>
            <p>Sign in to your NeuroScanAI account</p>
          </div>

          <form onSubmit={handleSubmit} className={styles.authForm}>
            <div className={styles.formGroup}>
              <label>Email Address</label>
              <input
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label>Password</label>
              <input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>

            <div style={{ textAlign: 'right', marginTop: '-10px', marginBottom: '12px' }}>
              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={resetLoading}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#2563eb',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: 600
                }}
              >
                {resetLoading ? 'Sending...' : 'Forgot Password?'}
              </button>
            </div>

            <button
              type="submit"
              className={`btn btn-primary ${styles.submitBtn}`}
              disabled={loading}
            >
              {loading
                ? <><span className={styles.btnSpinner} />Signing in...</>
                : 'Sign In →'}
            </button>
          </form>

          <p className={styles.authSwitch}>
            Don't have an account? <Link to="/register">Create Account</Link>
          </p>

          <Link to="/" className={styles.backHome}>← Back to Home</Link>
        </div>
      </div>
    </div>
  );
}
