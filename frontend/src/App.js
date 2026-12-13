import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import './styles/globals.css';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import PatientDashboard from './pages/PatientDashboard';
import DoctorDashboard from './pages/DoctorDashboard';
import ExpertSystemPage from './pages/ExpertSystemPage';
import MRIUploadPage from './pages/MRIUploadPage';
import PaymentPage from './pages/PaymentPage';
import MRIResultPage from './pages/MRIResultPage';
import BookDoctorPage from './pages/BookDoctorPage';
import AppointmentPage from './pages/AppointmentPage';
import AppointmentConfirmedPage from './pages/AppointmentConfirmedPage';
import FeedbackPage from './pages/FeedbackPage';
import PrescriptionPage from './pages/PrescriptionPage';
import EditProfilePage from './pages/EditProfilePage';

const FullPageLoader = () => (
  <div style={{
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    height: '100vh', background: '#f8fafc', flexDirection: 'column', gap: 16,
  }}>
    <div className="spinner" style={{ width: 40, height: 40 }} />
    <p style={{ color: '#64748b', fontFamily: 'DM Sans', fontSize: 15 }}>Loading...</p>
  </div>
);

/**
 * ProtectedRoute — wait for Firebase to resolve, then gate on dbUser.
 */
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { dbUser, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!dbUser) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(dbUser.role)) return <Navigate to="/dashboard" replace />;
  return children;
};

/**
 * PublicRoute — login / register pages.
 *
 * While Firebase is still resolving (loading=true), render the page directly
 * so the login/register form appears instantly with no flicker or spinner.
 *
 * Once Firebase resolves: if the user has an active session (dbUser is set),
 * redirect them to the dashboard. This only happens for returning users who
 * navigate directly to /login or /register while already signed in.
 *
 * A fresh login/register won't hit this redirect because after the login()
 * call succeeds, the component immediately navigates to /dashboard — the
 * PublicRoute is no longer rendered.
 */
const PublicRoute = ({ children }) => {
  const { dbUser, loading } = useAuth();
  if (!loading && dbUser) return <Navigate to="/dashboard" replace />;
  return children;
};

const DashboardRouter = () => {
  const { dbUser } = useAuth();
  if (dbUser?.role === 'doctor') return <DoctorDashboard />;
  return <PatientDashboard />;
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <Toaster
          position="top-right"
          toastOptions={{ duration: 4000, style: { fontFamily: 'DM Sans', borderRadius: 10, fontSize: 14 } }}
        />
        <Routes>
          <Route path="/"                            element={<LandingPage />} />
          <Route path="/login"                       element={<PublicRoute><LoginPage /></PublicRoute>} />
          <Route path="/register"                    element={<PublicRoute><RegisterPage /></PublicRoute>} />
          <Route path="/dashboard"                   element={<ProtectedRoute><DashboardRouter /></ProtectedRoute>} />
          <Route path="/expert-system"               element={<ProtectedRoute allowedRoles={['patient']}><ExpertSystemPage /></ProtectedRoute>} />
          <Route path="/mri-upload"                  element={<ProtectedRoute allowedRoles={['patient']}><MRIUploadPage /></ProtectedRoute>} />
          <Route path="/payment/:scanId"             element={<ProtectedRoute allowedRoles={['patient']}><PaymentPage /></ProtectedRoute>} />
          <Route path="/mri-result/:scanId"          element={<ProtectedRoute allowedRoles={['patient']}><MRIResultPage /></ProtectedRoute>} />
          <Route path="/book-doctor"                 element={<ProtectedRoute allowedRoles={['patient']}><BookDoctorPage /></ProtectedRoute>} />
          <Route path="/appointment/:id"             element={<ProtectedRoute><AppointmentPage /></ProtectedRoute>} />
          <Route path="/appointment-confirmed/:id"   element={<ProtectedRoute><AppointmentConfirmedPage /></ProtectedRoute>} />
          <Route path="/feedback/:appointmentId"     element={<ProtectedRoute allowedRoles={['patient']}><FeedbackPage /></ProtectedRoute>} />
          <Route path="/prescription/:id"            element={<ProtectedRoute><PrescriptionPage /></ProtectedRoute>} />
          <Route path="/edit-profile"                element={<ProtectedRoute><EditProfilePage /></ProtectedRoute>} />
          <Route path="/doctor/dashboard"            element={<ProtectedRoute allowedRoles={['doctor']}><DoctorDashboard /></ProtectedRoute>} />
          <Route path="*"                            element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
