import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import styles from './Sidebar.module.css';

const PATIENT_MENU = [
  { icon:'🏠', label:'Dashboard',    path:'/dashboard' },
  { icon:'🧠', label:'AI Screening', path:'/expert-system' },
  { icon:'🔬', label:'MRI Upload',   path:'/mri-upload' },
  { icon:'👨‍⚕️', label:'Book Doctor',  path:'/book-doctor' },
  { icon:'📅', label:'Appointments', path:'/dashboard#appointments' },
  { icon:'💊', label:'Prescriptions',path:'/dashboard#prescriptions' },
  { icon:'📊', label:'MRI Reports',  path:'/dashboard#reports' },
  { icon:'💳', label:'Payments',     path:'/dashboard#payments' },
  { icon:'👤', label:'Edit Profile', path:'/edit-profile' },
];

const DOCTOR_MENU = [
  { icon:'🏠', label:'Dashboard',       path:'/dashboard' },
  { icon:'📅', label:'Appointments',    path:'/dashboard#appointments' },
  { icon:'🔬', label:'MRI Scans',       path:'/dashboard#scans' },
  { icon:'👥', label:'Patients',        path:'/dashboard#patients' },
  { icon:'💊', label:'Prescriptions',   path:'/dashboard#prescriptions' },
  { icon:'🎥', label:'Online Meetings', path:'/dashboard#meetings' },
  { icon:'👤', label:'Edit Profile',    path:'/edit-profile' },
];

export default function Sidebar() {
  const { dbUser, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  const menu = dbUser?.role === 'doctor' ? DOCTOR_MENU : PATIENT_MENU;

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  return (
    <aside className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''}`}>
      <div className={styles.sidebarHeader}>
        <div className={styles.logo}>
          <span className={styles.logoEmoji}>🧠</span>
          {!collapsed && <span className={styles.logoText}>NeuroScan<b>AI</b></span>}
        </div>
        <button className={styles.collapseBtn} onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? '→' : '←'}
        </button>
      </div>

      {!collapsed && (
        <div className={styles.userCard}>
          <div className={styles.userAvatar}>
            {dbUser?.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div className={styles.userInfo}>
            <div className={styles.userName}>{dbUser?.name}</div>
            <div className={`${styles.userRole} ${dbUser?.role === 'doctor' ? styles.doctorRole : styles.patientRole}`}>
              {dbUser?.role === 'doctor' ? '👨‍⚕️ Neurologist' : '🏥 Patient'}
            </div>
          </div>
        </div>
      )}

      <nav className={styles.menu}>
        {menu.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`${styles.menuItem} ${location.pathname === item.path.split('#')[0] && !item.path.includes('#') ? styles.active : ''}`}
            title={collapsed ? item.label : ''}
          >
            <span className={styles.menuIcon}>{item.icon}</span>
            {!collapsed && <span className={styles.menuLabel}>{item.label}</span>}
          </Link>
        ))}
      </nav>

      <div className={styles.sidebarFooter}>
        <button className={styles.logoutBtn} onClick={handleLogout}>
          <span>🚪</span>
          {!collapsed && 'Logout'}
        </button>
      </div>
    </aside>
  );
}
