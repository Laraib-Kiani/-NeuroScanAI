import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import DashboardLayout from '../components/shared/DashboardLayout';
import { uploadMRI } from '../utils/api';
import toast from 'react-hot-toast';
import styles from './MRIUploadPage.module.css';

export default function MRIUploadPage() {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [validation, setValidation] = useState(null);
  const [scan, setScan] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  const onDrop = useCallback((accepted, rejected) => {
    if (rejected && rejected.length > 0) {
      const err = rejected[0]?.errors?.[0];
      if (err?.code === 'file-too-large') {
        toast.error('File is too large. Maximum size is 20MB.');
      } else if (err?.code === 'file-invalid-type') {
        toast.error('Invalid file type. Please upload JPG, PNG, or JPEG.');
      } else {
        toast.error('File rejected. Please try a valid MRI image.');
      }
      return;
    }
    if (accepted[0]) {
      setFile(accepted[0]);
      setPreview(URL.createObjectURL(accepted[0]));
      setValidation(null);
      setScan(null);
      setUploadProgress(0);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp'] },
    maxSize: 20 * 1024 * 1024,
    multiple: false,
  });

  const handleUpload = async () => {
    if (!file) return toast.error('Please select an MRI image first.');
    setUploading(true);
    setUploadProgress(0);

    // Animate progress bar for smooth UX
    const progressTimer = setInterval(() => {
      setUploadProgress(prev => {
        if (prev >= 85) { clearInterval(progressTimer); return prev; }
        return prev + Math.random() * 12;
      });
    }, 300);

    try {
      const form = new FormData();
      form.append('mri', file);
      const { data } = await uploadMRI(form);
      clearInterval(progressTimer);
      setUploadProgress(100);
      setScan(data.scan);
      setValidation(data.validation);

      if (data.scan.isValidMRI) {
        toast.success('MRI uploaded and validated successfully!');
      } else {
        // ❌ Invalid MRI — show warning toast
        toast.error('Invalid MRI image. Please upload a valid brain MRI scan.');
      }
    } catch (err) {
      clearInterval(progressTimer);
      setUploadProgress(0);
      const msg = err.response?.data?.message || 'Upload failed. Please check your connection and try again.';
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  const proceedToPayment = () => {
    if (scan) navigate(`/payment/${scan._id}`);
  };

  // Reset everything so user can try another image
  const resetFile = () => {
    setFile(null);
    setPreview(null);
    setValidation(null);
    setScan(null);
    setUploadProgress(0);
  };

  // Determine MRI validity after upload
  const isValidMRI = scan?.isValidMRI === true;
  const isInvalidMRI = scan && !isValidMRI;

  return (
    <DashboardLayout title="Upload MRI Scan" subtitle="Upload your brain MRI for AI-powered analysis">
      <div className={styles.pageGrid}>
        {/* Upload Area */}
        <div className={styles.uploadSection}>
          <div className="card" style={{ padding: 32 }}>
            <h3 className={styles.cardTitle}>🔬 Brain MRI Upload</h3>
            <p className={styles.cardDesc}>Upload a clear brain MRI scan. Supported formats: JPG, PNG, JPEG</p>

            {!file ? (
              <div {...getRootProps()} className={`${styles.dropzone} ${isDragActive ? styles.dragActive : ''}`}>
                <input {...getInputProps()} />
                <div className={styles.dropContent}>
                  <div className={styles.dropIcon}>🧠</div>
                  <h4>Drag & Drop MRI Here</h4>
                  <p>or click to browse files</p>
                  <span className={styles.dropHint}>JPG, PNG, JPEG · Max 20MB</span>
                </div>
              </div>
            ) : (
              <div className={styles.previewArea}>
                <img src={preview} alt="MRI Preview" className={styles.mriPreview} />
                <div className={styles.fileInfo}>
                  <span className={styles.fileName}>📎 {file.name}</span>
                  <span className={styles.fileSize}>{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                  {/* Show Remove button only before upload starts */}
                  {!uploading && !scan && (
                    <button
                      className="btn btn-outline"
                      style={{ fontSize: 13, padding: '6px 14px' }}
                      onClick={resetFile}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Upload progress bar */}
            {uploading && (
              <div style={{ marginTop: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: 13, color: '#64748b', fontWeight: 600 }}>
                    {uploadProgress < 50 ? 'Uploading to cloud...' :
                     uploadProgress < 85 ? 'Validating MRI...' : 'Almost done...'}
                  </span>
                  <span style={{ fontSize: 13, color: '#6366f1', fontWeight: 700 }}>
                    {Math.min(Math.round(uploadProgress), 99)}%
                  </span>
                </div>
                <div style={{ height: 6, background: '#e2e8f0', borderRadius: 99, overflow: 'hidden' }}>
                  <div style={{
                    height: '100%',
                    width: `${Math.min(uploadProgress, 99)}%`,
                    background: 'linear-gradient(90deg, #6366f1, #8b5cf6)',
                    borderRadius: 99,
                    transition: 'width 0.3s ease',
                  }} />
                </div>
              </div>
            )}

            {/* ✅ Validation result box */}
            {validation && (
              <div className={`${styles.validationBox} ${isValidMRI ? styles.validOk : styles.validWarn}`}>
                <span>{isValidMRI ? '✅' : '❌'}</span>
                <div>
                  <div className={styles.validTitle}>
                    {isValidMRI ? 'MRI Validated Successfully' : 'Invalid MRI Image'}
                  </div>
                  <div className={styles.validMsg}>{validation.message}</div>
                  <div className={styles.validConf}>
                    Confidence: {((validation.confidence || 0.75) * 100).toFixed(0)}%
                  </div>
                </div>
              </div>
            )}

            {/* ─── Action Buttons ─── */}
            <div className={styles.uploadActions}>

              {/* Case 1: No scan yet — show Upload button */}
              {!scan && (
                <button
                  className="btn btn-primary"
                  style={{ width: '100%', padding: 14, fontSize: 15 }}
                  onClick={handleUpload}
                  disabled={!file || uploading}
                >
                  {uploading ? (
                    <><span className={styles.spinner} /> Uploading & Validating...</>
                  ) : '⬆️ Upload & Validate MRI'}
                </button>
              )}

              {/* Case 2: Scan done + VALID MRI — show Payment button */}
              {scan && isValidMRI && (
                <button
                  className="btn btn-primary"
                  style={{
                    width: '100%',
                    padding: 14,
                    fontSize: 15,
                    background: 'linear-gradient(135deg, #059669, #34d399)',
                  }}
                  onClick={proceedToPayment}
                >
                  💳 Proceed to Payment →
                </button>
              )}

              {/* Case 3: Scan done + INVALID MRI — show Try Another Image button ONLY */}
              {scan && isInvalidMRI && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {/* Warning message */}
                  <div style={{
                    background: '#fff7ed',
                    border: '1px solid #fed7aa',
                    borderRadius: 10,
                    padding: '12px 16px',
                    fontSize: 13,
                    color: '#9a3412',
                    lineHeight: 1.5,
                  }}>
                    ⚠️ <strong>Payment is not available</strong> for invalid MRI images.
                    Please upload a valid brain MRI scan to proceed with AI analysis.
                  </div>

                  {/* Try Another Image button */}
                  <button
                    className="btn btn-outline"
                    style={{
                      width: '100%',
                      padding: 14,
                      fontSize: 15,
                      borderColor: '#6366f1',
                      color: '#6366f1',
                      fontWeight: 600,
                      borderRadius: 10,
                      cursor: 'pointer',
                    }}
                    onClick={resetFile}
                  >
                    🔄 Try Another Image
                  </button>
                </div>
              )}

            </div>
          </div>

          {/* Guidelines */}
          <div className="card" style={{ padding: 24, marginTop: 20 }}>
            <h4 className={styles.guideTitle}>📋 MRI Upload Guidelines</h4>
            {[
              ['✅ Accepted', 'Clear brain MRI scans (axial, coronal, sagittal views)'],
              ['✅ Formats', 'JPG, JPEG, PNG images'],
              ['✅ Quality', 'High resolution images produce better predictions'],
              ['❌ Not accepted', 'Natural photos, selfies, or non-medical images'],
            ].map(([label, text], i) => (
              <div key={i} className={styles.guideRow}>
                <span className={styles.guideLabel}>{label}</span>
                <span className={styles.guideText}>{text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Info Panel */}
        <div className={styles.infoSection}>
          <div className="card" style={{ padding: 28 }}>
            <h4 className={styles.infoTitle}>🤖 AI Analysis Pipeline</h4>
            {[
              { n: '1', icon: '⬆️', t: 'Upload MRI', d: 'Secure upload to Cloudinary cloud storage' },
              { n: '2', icon: '✅', t: 'Validation', d: 'AI checks if image is a valid brain MRI' },
              { n: '3', icon: '💳', t: 'Payment', d: 'Secure payment via Stripe or JazzCash' },
              { n: '4', icon: '🧠', t: 'ViT Analysis', d: 'Vision Transformer model processes your scan' },
              { n: '5', icon: '📊', t: '4-Stage Report', d: 'CN, MCI, EMCI, or LMCI classification' },
            ].map(s => (
              <div key={s.n} className={styles.pipelineStep}>
                <div className={styles.pipelineNum}>{s.n}</div>
                <div className={styles.pipelineIcon}>{s.icon}</div>
                <div className={styles.pipelineInfo}>
                  <div className={styles.pipelineTitle}>{s.t}</div>
                  <div className={styles.pipelineDesc}>{s.d}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="card" style={{ padding: 28, marginTop: 20, background: 'linear-gradient(135deg,#f0f4ff,#e8f4ff)' }}>
            <h4 className={styles.infoTitle}>💡 About Our Model</h4>
            <p className={styles.modelDesc}>
              Our Vision Transformer (ViT) model is trained on the <strong>ADNI (Alzheimer's Disease Neuroimaging Initiative)</strong> dataset,
              classifying brain MRI scans into 4 stages of Alzheimer's progression with high clinical accuracy.
            </p>
            <div className={styles.modelStats}>
              <div className={styles.modelStat}><b>4</b><span>Classes</span></div>
              <div className={styles.modelStat}><b>ViT</b><span>Architecture</span></div>
              <div className={styles.modelStat}><b>ADNI</b><span>Dataset</span></div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}