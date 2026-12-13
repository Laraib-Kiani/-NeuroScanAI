import React from 'react';
import Sidebar from './Sidebar';
import styles from './DashboardLayout.module.css';

export default function DashboardLayout({ children, title, subtitle }) {
  return (
    <div className={styles.layout}>
      <Sidebar />
      <main className={styles.main}>
        {(title || subtitle) && (
          <div className={styles.pageHeader}>
            {title && <h1 className={styles.pageTitle}>{title}</h1>}
            {subtitle && <p className={styles.pageSubtitle}>{subtitle}</p>}
          </div>
        )}
        <div className={styles.content}>{children}</div>
      </main>
    </div>
  );
}
