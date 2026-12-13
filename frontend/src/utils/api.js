import axios from 'axios';
import { auth } from '../config/firebase';

const API = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  timeout: 30000,
});

// Token cache — avoid calling getIdToken() on every single request.
// Firebase tokens are valid for 1 hour; we cache for 50 minutes.
let cachedToken = null;
let tokenExpiry = 0;

async function getToken() {
  const now = Date.now();
  if (cachedToken && now < tokenExpiry) return cachedToken;
  const user = auth.currentUser;
  if (!user) return null;
  // forceRefresh=false — uses Firebase's own cache; only re-fetches when near expiry
  cachedToken = await user.getIdToken(false);
  tokenExpiry = now + 50 * 60 * 1000; // 50 min
  return cachedToken;
}

// Expose so AuthContext can bust the cache on logout
export function clearTokenCache() {
  cachedToken = null;
  tokenExpiry = 0;
}

API.interceptors.request.use(async (config) => {
  const token = await getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

API.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || '';
    const isAuthEndpoint = url.includes('/auth/');
    if (err.response?.status === 401 && !isAuthEndpoint) {
      // Token may have expired — bust cache so next request gets a fresh one
      cachedToken = null;
      tokenExpiry = 0;
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// Auth
export const registerUser = (data) => API.post('/auth/register', data);
export const loginUser    = (data) => API.post('/auth/login', data);
export const getMe        = ()     => API.get('/auth/me');
export const updateProfile = (data) => API.put('/auth/profile', data);

// Dashboard
export const getPatientDashboard = () => API.get('/user/dashboard');
export const getDoctorDashboard  = () => API.get('/doctor/dashboard');

// Expert System
export const startExpertSession = () => API.post('/expert/start');
export const getNextQuestion    = (data) => API.post('/expert/question', data);

// MRI
export const uploadMRI   = (formData) => API.post('/mri/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
export const getMyScans  = () => API.get('/mri/my-scans');
export const getScan     = (id) => API.get(`/mri/${id}`);
export const predictMRI  = (scanId) => API.post(`/mri/${scanId}/predict`);
export const getAllScans  = () => API.get('/mri');

// Payment
export const createStripeIntent  = (data) => API.post('/payment/stripe/create-intent', data);
export const confirmStripePayment = (data) => API.post('/payment/stripe/confirm', data);
export const initiateJazzCash    = (data) => API.post('/payment/jazzcash/initiate', data);
export const getPaymentHistory   = () => API.get('/payment/history');

// Appointment Booking Payment (direct booking — no MRI scan required)
export const createAppointmentStripeIntent  = () => API.post('/payment/appointment/stripe/create-intent');
export const confirmAppointmentStripePayment = (data) => API.post('/payment/appointment/stripe/confirm', data);
export const initiateAppointmentJazzCash    = () => API.post('/payment/appointment/jazzcash/initiate');

// Appointment
export const getDoctors          = () => API.get('/appointment/doctors');
export const getAvailableSlots   = (doctorId, date) => API.get(`/appointment/slots/${doctorId}?date=${date}`);
export const bookAppointment     = (data) => API.post('/appointment/book', data);
export const getMyAppointments   = () => API.get('/appointment/my-appointments');
export const getDoctorAppointments = () => API.get('/appointment/doctor-appointments');
export const updateAppointmentStatus = (id, status) => API.patch(`/appointment/${id}/status`, { status });
export const getAppointment      = (id) => API.get(`/appointment/${id}`);

// Prescription
export const writePrescription   = (data) => API.post('/prescription/write', data);
export const uploadPrescription  = (formData) => API.post('/prescription/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
export const getMyPrescriptions  = () => API.get('/prescription/my-prescriptions');
export const getDoctorPrescriptions = () => API.get('/prescription/doctor-prescriptions');
export const getPrescription     = (id) => API.get(`/prescription/${id}`);

// Feedback
export const submitFeedback  = (data) => API.post('/feedback', data);
export const getMyFeedback   = () => API.get('/feedback/my-feedback');

// Reports
export const downloadMRIReport         = (scanId) => API.get(`/report/mri/${scanId}/pdf`, { responseType: 'blob' });
export const downloadPrescriptionPDF   = (id) => API.get(`/report/prescription/${id}/pdf`, { responseType: 'blob' });

// Doctor
export const getDoctorPatients  = () => API.get('/doctor/patients');
export const getPatientHistory  = (patientId) => API.get(`/doctor/patient/${patientId}/history`);

export default API;
