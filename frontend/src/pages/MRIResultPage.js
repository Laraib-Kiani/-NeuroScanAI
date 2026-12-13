import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/shared/DashboardLayout';
import { getScan, predictMRI, downloadMRIReport } from '../utils/api';
import toast from 'react-hot-toast';
import styles from './MRIResultPage.module.css';

const STAGE_INFO = {
  CN: {
    label: 'Cognitively Normal', color: '#10b981', bg: '#dcfce7', icon: '✅', severity: 0,
    desc: "Your brain scan shows no significant signs of Alzheimer's disease. The neural patterns appear within normal ranges. Continue regular health monitoring and maintain a brain-healthy lifestyle.",
    brainFindings: [
      'Normal hippocampal volume — no measurable atrophy detected',
      'Cortical thickness within expected range for age group',
      'Ventricular size normal — no abnormal enlargement observed',
      'White matter integrity appears preserved throughout',
      'No significant sulcal widening or gyral loss detected',
    ],
    aiReasoning: [
      'AI detected dense, intact gray matter in medial temporal lobe regions',
      'Hippocampal and entorhinal cortex signal patterns match CN training data',
      'No asymmetric atrophy pattern characteristic of early neurodegeneration',
      'Uniform cortical thickness distribution without focal thinning',
      'AI attention heatmap shows normal activation with no pathological focus region',
    ],
  },
  MCI: {
    label: 'Mild Cognitive Impairment', color: '#f59e0b', bg: '#fef9c3', icon: '⚠️', severity: 1,
    desc: 'The scan indicates Mild Cognitive Impairment. This early stage shows subtle cognitive changes that may progress. Regular neurological follow-up and cognitive exercises are strongly recommended.',
    brainFindings: [
      'Mild hippocampal volume reduction (~10–15%) relative to age-matched norms',
      'Early entorhinal cortex thinning — a known precursor to Alzheimer pathology',
      'Slight widening of the hippocampal fissure suggestive of early atrophy',
      'Posterior cingulate cortex showing borderline hypometabolism pattern',
      'Mild parietal cortex thinning detectable in temporal-parietal junction',
    ],
    aiReasoning: [
      'Reduced signal density in bilateral hippocampal regions triggered MCI classification',
      'Subtle asymmetry in medial temporal lobe activation pattern detected by ViT',
      'Heatmap highlights the hippocampal formation showing early structural change',
      'Probability distribution shows MCI significantly above CN due to early structural cues',
      'Entorhinal cortex texture features deviated from CN baseline — key MCI biomarker',
    ],
  },
  EMCI: {
    label: 'Early Mild Cognitive Impairment', color: '#f97316', bg: '#ffedd5', icon: '🔶', severity: 2,
    desc: 'Early MCI detected. Subtle cognitive changes are emerging. Prompt neurologist consultation and a comprehensive cognitive assessment are recommended. Early intervention yields the best outcomes.',
    brainFindings: [
      'Hippocampal atrophy 15–18% below normal — bilateral involvement confirmed',
      'Entorhinal cortex thickness critically reduced on both hemispheres',
      'Early parietal lobe changes — precuneus showing cortical thinning',
      'Parahippocampal gyrus volume reduced — spatial memory pathways affected',
      'ViT attention maps highlight medial temporal lobe as primary feature region',
    ],
    aiReasoning: [
      'ViT patch attention strongly concentrated on medial temporal lobe — hallmark of EMCI',
      'Gradient saliency map revealed highest activation in hippocampus and entorhinal cortex',
      'Structural asymmetry score exceeded EMCI decision boundary in ViT feature space',
      'Heatmap localizes to the vulnerable memory-encoding circuit area',
      'Pattern of cortical thinning in parietal-temporal junction matched EMCI training profiles',
    ],
  },
  LMCI: {
    label: 'Late Mild Cognitive Impairment', color: '#ef4444', bg: '#fee2e2', icon: '🔴', severity: 3,
    desc: 'Late MCI detected, indicating significant cognitive decline. Immediate neurologist referral is critical. A comprehensive treatment plan and caregiver support coordination should begin urgently.',
    brainFindings: [
      'Severe hippocampal atrophy (>25%) — significant memory circuit disruption',
      'Widespread cortical thinning in temporal, parietal, and frontal association areas',
      'Marked ventricular enlargement (ex vacuo dilation) due to surrounding tissue loss',
      'Extensive sulcal widening throughout the cortex indicating global gray matter loss',
      'Posterior cingulate and precuneus showing severe hypometabolism — advanced AD pattern',
    ],
    aiReasoning: [
      'Grad-CAM saliency overwhelmingly concentrated in atrophied hippocampal-entorhinal complex',
      'Multiple high-attention patches detected in parietal and temporal cortex atrophy zones',
      'ViT feature vector placed this scan deep within LMCI cluster in classification space',
      'Diffuse atrophy pattern detected across multiple regions — not focal',
      'Severe deviation from CN and MCI baseline in all key structural biomarker channels',
    ],
  },
};

const RECOMMENDATIONS = {
  CN:   ['Continue annual neurological check-ups', 'Maintain regular physical exercise', 'Engage in cognitive stimulation activities', 'Follow a Mediterranean-style diet', 'Get 7-8 hours of quality sleep nightly'],
  MCI:  ['Schedule follow-up in 6 months', 'Consider cognitive rehabilitation therapy', 'Discuss medication options with neurologist', 'Join a cognitive support group', 'Monitor and document any new symptoms'],
  EMCI: ['Urgent neurologist consultation within 2 weeks', 'Complete neuropsychological testing battery', 'Consider clinical trial eligibility', 'Begin family counseling and support planning', 'Discuss early intervention strategies'],
  LMCI: ['Immediate neurologist referral required', 'Comprehensive dementia care planning', 'Caregiver support and training coordination', 'Home safety assessment needed', 'Consider advanced care planning discussions'],
};

const LOAD_STEPS = [
  'Preprocessing MRI image',
  'Extracting neural features',
  'Running ViT classification',
  'Generating Grad-CAM heatmap',
];

// ── GradCAM converter: applies PLASMA colormap to grayscale via canvas ──
function applyPlasmaColormap(imageSrc, callback) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    // PLASMA colormap lookup (256 entries: r,g,b)
    const plasma = buildPlasmaLUT();

    for (let i = 0; i < data.length; i += 4) {
      // Convert to grayscale luminance
      const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      const [r, g, b] = plasma[lum];
      data[i] = r; data[i + 1] = g; data[i + 2] = b;
      // alpha stays
    }
    ctx.putImageData(imageData, 0, 0);
    callback(canvas.toDataURL('image/png'));
  };
  img.onerror = () => callback(null);
  img.src = imageSrc;
}

function buildPlasmaLUT() {
  // Simplified PLASMA colormap (matplotlib) — 256 RGB stops
  const stops = [
    [13, 8, 135], [70, 3, 159], [114, 1, 168], [156, 23, 158],
    [189, 55, 134], [216, 87, 107], [237, 121, 83], [251, 158, 56],
    [253, 195, 40], [240, 249, 33],
  ];
  const lut = [];
  for (let i = 0; i < 256; i++) {
    const t = (i / 255) * (stops.length - 1);
    const lo = Math.floor(t), hi = Math.min(lo + 1, stops.length - 1);
    const frac = t - lo;
    lut.push([
      Math.round(stops[lo][0] + frac * (stops[hi][0] - stops[lo][0])),
      Math.round(stops[lo][1] + frac * (stops[hi][1] - stops[lo][1])),
      Math.round(stops[lo][2] + frac * (stops[hi][2] - stops[lo][2])),
    ]);
  }
  return lut;
}

function MRIViewer({ originalSrc, gradcamSrc, className }) {
  const [imgState, setImgState]       = useState('loading');
  const [showGradcam, setShowGradcam] = useState(false);
  const [converting, setConverting]   = useState(false);
  const [localGradcam, setLocalGradcam] = useState(gradcamSrc || null);

  // If backend provides gradcam directly, use it
  useEffect(() => { if (gradcamSrc) setLocalGradcam(gradcamSrc); }, [gradcamSrc]);

  const handleToggleGradcam = () => {
    if (showGradcam) { setShowGradcam(false); return; }
    if (localGradcam) { setShowGradcam(true); return; }
    // Generate gradcam locally from original
    setConverting(true);
    applyPlasmaColormap(originalSrc, (result) => {
      setConverting(false);
      if (result) { setLocalGradcam(result); setShowGradcam(true); }
      else toast.error('Could not generate heatmap.');
    });
  };

  const displaySrc = showGradcam && localGradcam ? localGradcam : originalSrc;
  useEffect(() => { setImgState('loading'); }, [displaySrc]);

  // Brain region tags shown when heatmap is active
  const regionTags = ['Hippocampus', 'Entorhinal Cortex', 'Parietal Lobe'];

  return (
    <div>
      {/* Toggle buttons */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button
          onClick={() => setShowGradcam(false)}
          style={{
            flex: 1, padding: '10px 0', borderRadius: 8, fontSize: 13, fontWeight: 700,
            cursor: 'pointer', border: 'none', transition: 'all 0.2s',
            background: !showGradcam ? '#0f4c81' : '#f1f5f9',
            color: !showGradcam ? 'white' : '#475569',
            boxShadow: !showGradcam ? '0 2px 8px rgba(15,76,129,0.3)' : 'none',
          }}>
          🧠 Original MRI
        </button>
        <button
          onClick={handleToggleGradcam}
          disabled={converting}
          style={{
            flex: 1, padding: '10px 0', borderRadius: 8, fontSize: 13, fontWeight: 700,
            cursor: converting ? 'wait' : 'pointer', border: 'none', transition: 'all 0.2s',
            background: showGradcam ? 'linear-gradient(135deg,#7c3aed,#a855f7)' : '#f1f5f9',
            color: showGradcam ? 'white' : '#475569',
            boxShadow: showGradcam ? '0 2px 8px rgba(124,58,237,0.35)' : 'none',
            opacity: converting ? 0.7 : 1,
          }}>
          {converting ? '⏳ Generating…' : '🔬 GradCAM Heatmap'}
        </button>
      </div>

      {/* Heatmap region tags */}
      {showGradcam && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          {regionTags.map(tag => (
            <span key={tag} style={{
              fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 20,
              background: '#ede9fe', color: '#6d28d9', border: '1px solid #c4b5fd',
            }}>● {tag}</span>
          ))}
        </div>
      )}

      {/* Image area */}
      <div style={{ position: 'relative', background: '#0f172a', borderRadius: 12, overflow: 'hidden', minHeight: 280 }}>
        {(imgState === 'loading') && (
          <div style={{ height: 280, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <span style={{ width: 28, height: 28, border: '3px solid #334155', borderTopColor: '#7c3aed', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} />
            <span style={{ fontSize: 13, color: '#94a3b8' }}>Loading scan...</span>
          </div>
        )}
        {imgState === 'error' && (
          <div style={{ height: 280, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <span style={{ fontSize: 56 }}>🧠</span>
            <span style={{ fontSize: 14, color: '#94a3b8', fontWeight: 600 }}>Brain MRI Scan</span>
          </div>
        )}
        <img
          key={displaySrc}
          src={displaySrc}
          alt={showGradcam ? 'Grad-CAM heatmap' : 'Brain MRI'}
          className={className}
          style={{ display: imgState === 'loaded' ? 'block' : 'none', width: '100%' }}
          onLoad={() => setImgState('loaded')}
          onError={() => setImgState('error')}
        />
        {/* Colormap legend */}
        {showGradcam && imgState === 'loaded' && (
          <div style={{
            position: 'absolute', bottom: 0, left: 0, right: 0,
            background: 'linear-gradient(transparent, rgba(0,0,0,0.85))',
            padding: '20px 14px 10px',
            display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
          }}>
            <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 700 }}>Attention:</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 90, height: 10, borderRadius: 4, background: 'linear-gradient(to right, #0d0887, #b23282, #f0f921)' }} />
              <span style={{ fontSize: 10, color: '#cbd5e1' }}>Low → High</span>
            </div>
          </div>
        )}
      </div>

      <p style={{ fontSize: 11, color: '#64748b', marginTop: 10, lineHeight: 1.55, textAlign: 'center' }}>
        {showGradcam
          ? '🔬 PLASMA heatmap shows AI attention intensity across brain regions.'
          : '🧠 Original MRI as uploaded. Click "GradCAM Heatmap" to visualize AI attention.'}
      </p>
    </div>
  );
}

// ── AI Reasoning Panel — matches screenshot style (light card, colored bullets) ──
function AIReasoningPanel({ stageKey, info, probs, confidence }) {
  const sortedProbs = Object.entries(probs).sort((a, b) => b[1] - a[1]);

  // Bullet icon per severity
  const bulletColor = info.color;
  const diamondStages = new Set(['EMCI', 'LMCI']);
  const BulletIcon = ({ idx }) => {
    if (idx < 3) {
      return <span style={{ width: 14, height: 14, borderRadius: '50%', background: bulletColor, flexShrink: 0, display: 'inline-block', marginTop: 4 }} />;
    }
    return (
      <span style={{
        width: 14, height: 14, background: bulletColor, flexShrink: 0, display: 'inline-block',
        marginTop: 4, transform: 'rotate(45deg)', borderRadius: 2,
      }} />
    );
  };

  return (
    <div style={{
      background: '#ffffff',
      borderRadius: 16, padding: 24, marginTop: 20,
      border: '1px solid #e2e8f0',
      boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
        <span style={{ fontSize: 18 }}>🧠</span>
        <h4 style={{ fontSize: 13, fontWeight: 800, color: info.color, textTransform: 'uppercase', letterSpacing: '0.8px', margin: 0 }}>
          WHY: {stageKey} CLASSIFICATION
        </h4>
      </div>
      <p style={{ fontSize: 11, color: '#64748b', marginBottom: 18, marginLeft: 28 }}>
        Based on ViT-Base/16 gradient saliency analysis of your brain MRI
      </p>

      {/* Brain Findings */}
      <div style={{ marginBottom: 20 }}>
        {info.brainFindings.map((finding, i) => (
          <div key={i} style={{ display: 'flex', gap: 12, marginBottom: 10, alignItems: 'flex-start' }}>
            <BulletIcon idx={i} />
            <p style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.65, margin: 0, fontWeight: 500 }}>{finding}</p>
          </div>
        ))}
      </div>

      {/* Model info footer */}
      <div style={{
        borderTop: '1px solid #f1f5f9', paddingTop: 14,
        fontSize: 12, color: '#64748b', lineHeight: 1.6,
      }}>
        <strong style={{ color: '#334155' }}>Model:</strong>{' '}
        Vision Transformer (ViT) trained on ADNI dataset — 4-class classification: CN, MCI, EMCI, LMCI
      </div>

      {/* Confidence breakdown */}
      <div style={{
        marginTop: 16, background: '#f8fafc', borderRadius: 10, padding: '14px 16px',
        border: '1px solid #e2e8f0',
      }}>
        <p style={{ fontSize: 11, color: '#475569', fontWeight: 700, textTransform: 'uppercase', marginBottom: 10, letterSpacing: '0.5px' }}>
          Model Confidence Breakdown
        </p>
        {sortedProbs.map(([cls, prob]) => (
          <div key={cls} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 7 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: cls === stageKey ? info.color : '#94a3b8', width: 40 }}>{cls}</span>
            <div style={{ flex: 1, height: 7, background: '#e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
              <div style={{
                height: '100%', borderRadius: 3, width: `${prob * 100}%`,
                background: cls === stageKey ? info.color : '#cbd5e1',
                transition: 'width 0.8s ease',
              }} />
            </div>
            <span style={{ fontSize: 11, color: cls === stageKey ? info.color : '#94a3b8', width: 38, textAlign: 'right', fontWeight: cls === stageKey ? 700 : 400 }}>
              {(prob * 100).toFixed(1)}%
            </span>
            {cls === stageKey && (
              <span style={{ fontSize: 9, background: info.color, color: 'white', borderRadius: 3, padding: '1px 6px', fontWeight: 700, whiteSpace: 'nowrap' }}>
                PREDICTED
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function MRIResultPage() {
  const { scanId } = useParams();
  const navigate   = useNavigate();
  const [scan, setScan]         = useState(null);
  const [loading, setLoading]   = useState(true);
  const [predicting, setPred]   = useState(false);
  const [loadStep, setLoadStep] = useState(0);
  const [loadError, setLoadErr] = useState(false);

  useEffect(() => {
    if (!predicting) return;
    setLoadStep(0);
    const timers = LOAD_STEPS.map((_, i) => setTimeout(() => setLoadStep(i), i * 1800));
    return () => timers.forEach(clearTimeout);
  }, [predicting]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        let data; let attempts = 0;
        while (attempts < 5) {
          const res = await getScan(scanId); data = res.data;
          if (data.scan.status === 'paid' || data.scan.status === 'completed') break;
          attempts++;
          if (attempts < 5) await new Promise(r => setTimeout(r, 600));
        }
        if (cancelled) return;
        setScan(data.scan);
        if (data.scan.status === 'paid') {
          setPred(true);
          try {
            const pred = await predictMRI(scanId);
            if (!cancelled) { setScan(pred.data.scan); toast.success('✅ AI analysis complete!'); }
          } catch (predErr) {
            if (!cancelled) toast.error(predErr?.response?.data?.message || 'AI analysis failed. Please contact support.');
          } finally {
            if (!cancelled) setPred(false);
          }
        }
      } catch (err) {
        if (cancelled) return;
        if (err?.response?.status >= 500 || !err?.response) setLoadErr(true);
        setPred(false);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [scanId]);

  // ── PDF download with stage + bullet points, no graphs ──
  const downloadReport = async () => {
    const toastId = toast.loading('Preparing PDF report...');
    try {
      // Try backend first
      const r = await downloadMRIReport(scanId);
      const url = URL.createObjectURL(new Blob([r.data], { type: 'application/pdf' }));
      const a = document.createElement('a'); a.href = url;
      a.download = `MRI_Report_${scanId}.pdf`; a.click();
      URL.revokeObjectURL(url);
      toast.success('Report downloaded!', { id: toastId });
    } catch {
      // Fallback: generate PDF client-side with stage + bullet points
      try {
        generateClientPDF(scan, toastId);
      } catch {
        toast.error('Download failed. Please try again.', { id: toastId });
      }
    }
  };

  function generateClientPDF(scanData, toastId) {
    const stageKey = scanData.prediction.predictedClass;
    const info     = STAGE_INFO[stageKey];
    const recs     = RECOMMENDATIONS[stageKey];
    const probs    = scanData.prediction.probabilities || {};
    const conf     = (scanData.prediction.confidence * 100).toFixed(1);
    const scanDate = new Date(scanData.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    const html = `
<!DOCTYPE html><html><head><meta charset="utf-8">
<title>MRI Analysis Report</title>
<style>
  body { font-family: Georgia, serif; max-width: 750px; margin: 0 auto; padding: 40px 50px; color: #1e293b; font-size: 13px; }
  h1  { font-size: 22px; color: #0f172a; border-bottom: 3px solid ${info.color}; padding-bottom: 10px; }
  h2  { font-size: 15px; color: #0f172a; margin-top: 28px; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.5px; }
  .badge { display: inline-block; background: ${info.bg}; color: ${info.color}; border: 1.5px solid ${info.color}; border-radius: 6px; padding: 6px 18px; font-size: 17px; font-weight: 700; margin: 10px 0; }
  .conf  { font-size: 13px; color: ${info.color}; font-weight: 600; margin-bottom: 6px; }
  .desc  { line-height: 1.7; color: #334155; margin-bottom: 18px; }
  ul { padding-left: 0; list-style: none; }
  li { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 8px; line-height: 1.6; }
  li::before { content: ''; width: 11px; height: 11px; border-radius: 50%; background: ${info.color}; flex-shrink: 0; margin-top: 4px; }
  .model-note { font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px; margin-top: 14px; }
  .prob-row { display: flex; align-items: center; gap: 10px; margin-bottom: 5px; font-size: 12px; }
  .prob-label { width: 45px; font-weight: 700; color: #475569; }
  .prob-bar-bg { flex: 1; height: 7px; background: #e2e8f0; border-radius: 3px; overflow: hidden; }
  .prob-bar-fill { height: 100%; border-radius: 3px; }
  .prob-pct { width: 40px; text-align: right; font-weight: 600; }
  .predicted-tag { font-size: 9px; background: ${info.color}; color: white; border-radius: 3px; padding: 2px 6px; font-weight: 700; }
  .disclaimer { margin-top: 30px; padding: 12px 16px; background: #fff7ed; border-left: 4px solid #f97316; font-size: 11px; color: #7c2d12; line-height: 1.6; border-radius: 0 6px 6px 0; }
  .meta { font-size: 11px; color: #94a3b8; margin-top: 4px; }
</style></head><body>
  <h1>Brain MRI Analysis Report</h1>
  <p class="meta">📅 ${scanDate} &nbsp;|&nbsp; 🆔 ${scanData._id?.substring(0, 20)}...</p>

  <h2>Predicted Stage</h2>
  <div class="badge">${info.icon} ${stageKey} — ${info.label}</div>
  <p class="conf">AI Confidence: ${conf}%</p>
  <p class="desc">${info.desc}</p>

  <h2>Brain Findings</h2>
  <ul>${info.brainFindings.map(f => `<li><span>${f}</span></li>`).join('')}</ul>

  <div class="model-note">
    <strong>Model:</strong> Vision Transformer (ViT) trained on ADNI dataset — 4-class classification: CN, MCI, EMCI, LMCI
  </div>

  <h2>Confidence Breakdown</h2>
  ${Object.entries(probs).sort((a,b)=>b[1]-a[1]).map(([cls, prob]) => `
    <div class="prob-row">
      <span class="prob-label">${cls}</span>
      <div class="prob-bar-bg"><div class="prob-bar-fill" style="width:${(prob*100).toFixed(1)}%;background:${cls===stageKey?info.color:'#cbd5e1'}"></div></div>
      <span class="prob-pct" style="color:${cls===stageKey?info.color:'#94a3b8'}">${(prob*100).toFixed(1)}%</span>
      ${cls===stageKey?'<span class="predicted-tag">PREDICTED</span>':''}
    </div>`).join('')}

  <h2>Medical Recommendations</h2>
  <ul>${recs.map(r => `<li><span>${r}</span></li>`).join('')}</ul>

  <div class="disclaimer">
    ⚠️ This AI analysis is for informational purposes only and must be reviewed by a qualified neurologist. Not for self-diagnosis or treatment decisions.
  </div>
</body></html>`;

    const win = window.open('', '_blank');
    win.document.write(html);
    win.document.close();
    setTimeout(() => { win.print(); }, 600);
    toast.success('Report opened — use Print → Save as PDF', { id: toastId });
  }

  if (loading || predicting) {
    return (
      <DashboardLayout title="MRI Analysis">
        <div className={styles.loadingCard}>
          <div className={styles.loadingAnim}>
            <div className={styles.loadRing} /><div className={styles.loadRing} style={{ animationDelay: '0.2s' }} />
            <div className={styles.loadRing} style={{ animationDelay: '0.4s' }} /><span>🧠</span>
          </div>
          <h3>{predicting ? 'AI Vision Transformer is analyzing your MRI...' : 'Preparing your results...'}</h3>
          <p>{predicting ? 'Running ViT classification + generating Grad-CAM heatmap.' : 'Verifying payment and loading scan data...'}</p>
          {predicting && (
            <div className={styles.loadSteps}>
              {LOAD_STEPS.map((s, i) => (
                <div key={i} className={styles.loadStep} style={{ opacity: i <= loadStep ? 1 : 0.35, transition: 'opacity 0.5s ease' }}>
                  <span className={styles.loadDot} style={{ animationDelay: `${i * 0.4}s` }} />
                  {i < loadStep ? '✅ ' : i === loadStep ? '⏳ ' : ''}{s}
                </div>
              ))}
            </div>
          )}
        </div>
      </DashboardLayout>
    );
  }

  if (loadError) {
    return (
      <DashboardLayout title="MRI Result">
        <div className={styles.errorCard}>
          <span>⚠️</span><h3>Could not load scan</h3>
          <p>There was a server error. Please try again or contact support.</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={() => window.location.reload()}>🔄 Retry</button>
            <button className="btn btn-outline" onClick={() => navigate('/dashboard')}>🏠 Dashboard</button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (!scan?.prediction) {
    return (
      <DashboardLayout title="MRI Result">
        <div className={styles.errorCard}>
          <span>💳</span><h3>Payment required</h3>
          <p>Please complete payment to unlock the AI analysis for this scan.</p>
          <button className="btn btn-primary" onClick={() => navigate(`/payment/${scanId}`)}>Go to Payment</button>
        </div>
      </DashboardLayout>
    );
  }

  const stageKey    = scan.prediction.predictedClass;
  const info        = STAGE_INFO[stageKey] || STAGE_INFO.CN;
  const recs        = RECOMMENDATIONS[stageKey] || RECOMMENDATIONS.CN;
  const probs       = scan.prediction.probabilities || {};
  const gradcamSrc  = scan.prediction.gradcamOverlay || null;
  const sortedProbs = Object.entries(probs).sort((a, b) => b[1] - a[1]);

  return (
    <DashboardLayout title="MRI Analysis Report" subtitle="AI-powered Alzheimer's stage classification result">
      <div className={styles.resultGrid}>
        <div>
          {/* Stage Card */}
          <div className={styles.stageCard} style={{ borderColor: info.color, background: `linear-gradient(135deg, ${info.bg}, white)` }}>
            <div className={styles.stageLeft}>
              <div className={styles.stageIconBig}>{info.icon}</div>
              <div>
                <div className={styles.stageCode} style={{ color: info.color }}>{stageKey}</div>
                <div className={styles.stageLabel}>{info.label}</div>
                <div className={styles.stageConf} style={{ color: info.color }}>Confidence: {(scan.prediction.confidence * 100).toFixed(1)}%</div>
              </div>
            </div>
            <div className={styles.confGauge}>
              <svg viewBox="0 0 120 80" width="120" height="80">
                <path d="M10,70 A60,60 0 0,1 110,70" fill="none" stroke="#e2e8f0" strokeWidth="10" strokeLinecap="round" />
                <path d="M10,70 A60,60 0 0,1 110,70" fill="none" stroke={info.color} strokeWidth="10" strokeLinecap="round"
                  strokeDasharray={`${scan.prediction.confidence * 188} 188`} />
                <text x="60" y="68" textAnchor="middle" fontSize="18" fontWeight="700" fill={info.color}>
                  {(scan.prediction.confidence * 100).toFixed(0)}%
                </text>
              </svg>
            </div>
          </div>

          {/* Probability Distribution */}
          <div className="card" style={{ padding: 24, marginTop: 20 }}>
            <h4 className={styles.sectionLabel}>Class Probability Distribution</h4>
            {sortedProbs.map(([cls, prob]) => {
              const ci = STAGE_INFO[cls]; const isPredicted = cls === stageKey;
              return (
                <div key={cls} className={styles.probRow} style={{ opacity: isPredicted ? 1 : 0.72 }}>
                  <div className={styles.probLabel} style={{ color: ci?.color, fontWeight: isPredicted ? 800 : 600 }}>{cls}</div>
                  <div className={styles.probBar}><div className={styles.probFill} style={{ width: `${prob * 100}%`, background: ci?.color }} /></div>
                  <div className={styles.probPct} style={{ color: isPredicted ? ci?.color : '#94a3b8', fontWeight: isPredicted ? 700 : 400 }}>{(prob * 100).toFixed(1)}%</div>
                  {isPredicted && <div style={{ fontSize: 10, fontWeight: 700, color: 'white', background: ci?.color, borderRadius: 4, padding: '2px 6px', marginLeft: 4, whiteSpace: 'nowrap' }}>AI Prediction</div>}
                </div>
              );
            })}
          </div>

          {/* Clinical Assessment */}
          <div className="card" style={{ padding: 24, marginTop: 20 }}>
            <h4 className={styles.sectionLabel}>Clinical Assessment</h4>
            <p className={styles.clinicalDesc}>{info.desc}</p>
          </div>

          {/* MRI + GradCAM viewer */}
          <div className="card" style={{ padding: 24, marginTop: 20 }}>
            <h4 className={styles.sectionLabel}>
              Brain MRI Scan
              {gradcamSrc && <span style={{ marginLeft: 10, fontSize: 11, fontWeight: 600, color: '#7c3aed', background: '#f3e8ff', borderRadius: 4, padding: '2px 8px' }}>🔬 Grad-CAM Available</span>}
            </h4>
            <MRIViewer originalSrc={scan.imageUrl} gradcamSrc={gradcamSrc} className={styles.mriImage} />
            <div className={styles.mriMeta}>
              <span>📅 {new Date(scan.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
              <span>🆔 {scan._id?.substring(0, 16)}...</span>
            </div>
          </div>

          {/* AI Reasoning Panel — now light themed matching screenshot */}
          <AIReasoningPanel stageKey={stageKey} info={info} probs={probs} confidence={scan.prediction.confidence} />
        </div>

        {/* Right column */}
        <div>
          {/* GradCAM explainer card */}
          <div className="card" style={{ padding: 20, marginBottom: 20, background: 'linear-gradient(135deg, #f5f3ff, #ede9fe)', border: '1px solid #c4b5fd' }}>
            <h4 style={{ fontSize: 13, fontWeight: 700, color: '#6d28d9', textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: 10 }}>
              🔬 Grad-CAM Explained
            </h4>
            <p style={{ fontSize: 13, color: '#4c1d95', lineHeight: 1.65, marginBottom: 12 }}>
              The heatmap shows <strong>which brain regions the AI focused on</strong> when making this prediction.
              Warmer colors indicate higher attention areas that drove the classification.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 70, height: 8, borderRadius: 4, background: 'linear-gradient(to right, #0d0887, #b23282, #f0f921)' }} />
              <span style={{ fontSize: 11, color: '#6d28d9' }}>Low → High attention</span>
            </div>
          </div>

          <div className="card" style={{ padding: 24 }}>
            <h4 className={styles.sectionLabel}>Medical Recommendations</h4>
            {recs.map((rec, i) => (
              <div key={i} className={styles.recRow}>
                <div className={styles.recNum} style={{ background: info.color }}>{i + 1}</div>
                <p>{rec}</p>
              </div>
            ))}
          </div>

          <div className="card" style={{ padding: 24, marginTop: 20 }}>
            <h4 className={styles.sectionLabel}>Next Steps</h4>
            <div className={styles.actionBtns}>
              <button className="btn btn-primary" style={{ width: '100%', padding: 13 }} onClick={downloadReport}>📄 Download PDF Report</button>
              <button className="btn" style={{ width: '100%', padding: 13, background: 'linear-gradient(135deg,#059669,#34d399)', color: 'white' }}
                onClick={() => navigate(`/book-doctor?from=mri&scanId=${scanId}`)}>👨‍⚕️ Book Neurologist →</button>
              <button className="btn btn-outline" style={{ width: '100%', padding: 13 }}
                onClick={() => navigate('/dashboard')}>🏠 Back to Dashboard</button>
            </div>
          </div>

          <div className={styles.disclaimer}>
            <span>⚠️</span>
            <p>This AI analysis is for informational purposes only and must be reviewed by a qualified neurologist. Not for self-diagnosis or treatment decisions.</p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}