import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import styles from './LandingPage.module.css';

/* ─── Animated Brain Canvas ─────────────────────────────────────── */
const BrainCanvas = () => {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    const cx = canvas.width / 2, cy = canvas.height / 2;
    const nodes = [];
    for (let i = 0; i < 80; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = 60 + Math.random() * 100;
      nodes.push({ x: cx + Math.cos(angle) * r * 1.2, y: cy + Math.sin(angle) * r * 0.8, vx: (Math.random()-0.5)*0.3, vy: (Math.random()-0.5)*0.3, size: 1.5+Math.random()*3, alpha: 0.4+Math.random()*0.6, hue: 210+Math.random()*40 });
    }
    let angle = 0;
    const animate = () => {
      ctx.clearRect(0,0,canvas.width,canvas.height); angle += 0.003;
      nodes.forEach((n,i) => {
        n.x += n.vx + Math.cos(angle+i)*0.1; n.y += n.vy + Math.sin(angle+i*0.7)*0.08;
        const dx=n.x-cx, dy=n.y-cy, dist=Math.sqrt(dx*dx+dy*dy);
        if (dist>180) { n.vx*=-0.8; n.vy*=-0.8; }
        nodes.forEach((m,j) => { if(j<=i) return; const ex=m.x-n.x,ey=m.y-n.y,d=Math.sqrt(ex*ex+ey*ey); if(d<80){ctx.beginPath();ctx.moveTo(n.x,n.y);ctx.lineTo(m.x,m.y);ctx.strokeStyle=`hsla(${(n.hue+m.hue)/2},80%,65%,${(1-d/80)*0.3})`;ctx.lineWidth=0.8;ctx.stroke();} });
        const grad=ctx.createRadialGradient(n.x,n.y,0,n.x,n.y,n.size*3); grad.addColorStop(0,`hsla(${n.hue},80%,70%,${n.alpha})`); grad.addColorStop(1,`hsla(${n.hue},80%,70%,0)`);
        ctx.beginPath(); ctx.arc(n.x,n.y,n.size*3,0,Math.PI*2); ctx.fillStyle=grad; ctx.fill();
        ctx.beginPath(); ctx.arc(n.x,n.y,n.size,0,Math.PI*2); ctx.fillStyle=`hsla(${n.hue},90%,85%,${n.alpha})`; ctx.fill();
      });
      requestAnimationFrame(animate);
    };
    animate();
    const resize = () => { canvas.width=canvas.offsetWidth; canvas.height=canvas.offsetHeight; };
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  return <canvas ref={canvasRef} className={styles.brainCanvas} />;
};

/* ─── Modal ──────────────────────────────────────────────────────── */
const Modal = ({ isOpen, onClose, data }) => {
  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);
  if (!isOpen || !data) return null;
  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modalBox} onClick={e => e.stopPropagation()}>
        <button className={styles.modalClose} onClick={onClose}>✕</button>
        <div className={styles.modalIcon}>{data.icon}</div>
        <h3 className={styles.modalTitle} style={{ color: data.color || '#1a56db' }}>{data.title}</h3>
        {data.badge && <div className={styles.modalBadge} style={{ background:`${data.color}18`, color:data.color, border:`1px solid ${data.color}40` }}>{data.badge}</div>}
        <p className={styles.modalDesc}>{data.desc}</p>
        {data.bullets && (
          <ul className={styles.modalBullets}>
            {data.bullets.map((b,i) => <li key={i}><span className={styles.bulletDot} style={{ background:data.color||'#1a56db' }} />{b}</li>)}
          </ul>
        )}
        {data.stats && (
          <div className={styles.modalStats}>
            {data.stats.map((s,i) => <div key={i} className={styles.modalStat}><b style={{color:data.color||'#1a56db'}}>{s.value}</b><span>{s.label}</span></div>)}
          </div>
        )}
      </div>
    </div>
  );
};

/* ─── Data ───────────────────────────────────────────────────────── */
const FEATURES = [
  { icon:'🧠', title:'AI Expert System', desc:'Question intelligent screening powered by Gemini AI to assess cognitive risk levels accurately.' },
  { icon:'🔬', title:'ViT MRI Analysis', desc:"Vision Transformer model trained on ADNI dataset classifies Alzheimer's stages with high accuracy." },
  { icon:'👨‍⚕️', title:'Neurologist Booking', desc:'Book appointments with certified neurologists for online or onsite consultation.' },
  { icon:'📋', title:'Digital Prescriptions', desc:'Receive, download, and manage doctor prescriptions and detailed MRI analysis reports.' },
  { icon:'🔒', title:'Secure & Private', desc:'Firebase authentication and encrypted data storage ensure complete patient privacy.' },
  { icon:'📊', title:'Real-time Dashboard', desc:'Monitor your health journey, appointments, and reports in one elegant dashboard.' },
];

const STAGES = [
  { code:'CN', label:'Cognitively Normal', color:'#10b981', shortDesc:"No signs of Alzheimer's detected", icon:'✅', badge:'Stage 0 — Healthy',
    desc:"Cognitively Normal (CN) individuals show no clinical signs of dementia or memory impairment. Brain structure and cognitive function are within normal limits for age. This is the baseline category our model compares against.",
    bullets:["No measurable cognitive decline observed","Memory, reasoning, and language function normally","No abnormal amyloid plaques or tau tangles detected","Regular check-ups recommended as a preventive measure","Healthy lifestyle can maintain CN status long-term"],
    stats:[{value:'~25%',label:'of Dataset Scans'},{value:'100%',label:'Normal Brain Volume'},{value:'Low',label:'Intervention Level'}] },
  { code:'MCI', label:'Mild Cognitive Impairment', color:'#f59e0b', shortDesc:'Early cognitive changes present', icon:'⚠️', badge:'Stage 1 — Early Warning',
    desc:"Mild Cognitive Impairment (MCI) represents a transitional stage between normal aging and Alzheimer's disease. Patients show noticeable memory problems that are greater than expected for their age, but not severe enough to disrupt daily life.",
    bullets:["Noticeable memory lapses, especially for recent events","Difficulty with complex tasks like planning or problem-solving","Friends and family may notice personality changes","Approximately 10–15% of MCI patients develop Alzheimer's per year","Early intervention with medication may slow progression"],
    stats:[{value:'~30%',label:'of Dataset Scans'},{value:'10-15%',label:'Annual Conversion Rate'},{value:'Medium',label:'Intervention Level'}] },
  { code:'EMCI', label:'Early MCI', color:'#f97316', shortDesc:'Subtle cognitive decline emerging', icon:'🔶', badge:'Stage 2 — Emerging Decline',
    desc:"Early Mild Cognitive Impairment (EMCI) captures the very initial phase of cognitive decline where changes are subtle but measurable through neuropsychological testing. MRI scans begin to reveal slight structural changes in memory-related brain regions.",
    bullets:["Subtle but measurable memory and attention difficulties","Slight shrinkage in hippocampus visible on MRI scans","Early amyloid plaque accumulation may begin","Standard daily activities remain mostly unaffected","Critical window for lifestyle intervention and treatment"],
    stats:[{value:'~25%',label:'of Dataset Scans'},{value:'5-8%',label:'Annual Conversion Rate'},{value:'Moderate',label:'Intervention Level'}] },
  { code:'LMCI', label:'Late MCI', color:'#ef4444', shortDesc:'Significant decline — intervention needed', icon:'🔴', badge:'Stage 3 — Urgent Action',
    desc:"Late Mild Cognitive Impairment (LMCI) is the most advanced pre-dementia stage, showing significant cognitive decline that substantially impacts daily functioning. Structural brain changes are clearly visible on MRI and neurological consultation is urgently recommended.",
    bullets:["Significant memory loss affecting daily tasks and independence","Noticeable hippocampal atrophy visible on MRI scans","High risk of conversion to full Alzheimer's dementia (20-40% annual)","Language difficulties, confusion, and poor judgment observed","Immediate neurologist consultation and treatment planning required"],
    stats:[{value:'~20%',label:'of Dataset Scans'},{value:'20-40%',label:'Annual Conversion Rate'},{value:'Urgent',label:'Intervention Level'}] },
];

const STAT_MODALS = {
  accuracy: {
    icon: '🎯',
    title: '99% Model Accuracy',
    color: '#1a56db',
    badge: 'Vision Transformer (ViT) Architecture',
    desc: "Our model achieves 99% classification accuracy on the ADNI test dataset, outperforming traditional CNN-based approaches. The Vision Transformer (ViT) divides MRI scans into patches and applies self-attention mechanisms to capture long-range spatial dependencies across the brain.",
    bullets: [
      "Trained on the ADNI (Alzheimer's Disease Neuroimaging Initiative) dataset",
      "Fine-tuned with data augmentation to prevent overfitting",
      "Validated on a held-out test set of 400 MRI scans",
      "Outperforms ResNet, VGG, and EfficientNet baselines",
      "Confusion matrix shows <1% misclassification across all 4 stages"
    ],
    stats: [
      { value: '99%', label: 'Test Accuracy' },
      { value: '99%', label: 'F1-Score' },
      { value: 'ViT-B/16', label: 'Architecture' }
    ]
  },
  stages: {
    icon: '🔢',
    title: '4-Stage Classification',
    color: '#7c3aed',
    badge: 'Multi-Class Deep Learning',
    desc: "The model classifies brain MRI scans into exactly 4 clinically validated Alzheimer's stages: CN (Cognitively Normal), EMCI (Early MCI), MCI (Mild Cognitive Impairment), and LMCI (Late MCI). Each stage guides a different clinical pathway.",
    bullets: [
      "CN: Cognitively Normal — no intervention needed",
      "EMCI: Early MCI — lifestyle modifications recommended",
      "MCI: Mild Cognitive Impairment — medical monitoring starts",
      "LMCI: Late MCI — urgent specialist referral required",
      "Each class has distinct neuroimaging biomarkers used by the model"
    ],
    stats: [
      { value: '4',    label: 'Distinct Classes' },
      { value: '100%', label: 'Classes Covered' },
      { value: 'ADNI', label: 'Clinical Standard' }
    ]
  },
  dataset: {
    icon: '🗃️',
    title: 'ADNI Dataset',
    color: '#0891b2',
    badge: "Alzheimer's Disease Neuroimaging Initiative",
    desc: "The ADNI dataset is the gold standard for Alzheimer's neuroimaging research. Our model is trained on 4,000 MRI scans meticulously collected from patients across multiple clinical sites, split into training, validation, and test sets following best ML practices.",
    bullets: [
      "4,000 total high-resolution brain MRI scans collected",
      "3,200 scans used for model training (80%)",
      "400 scans used for validation / hyperparameter tuning (10%)",
      "400 scans held out for final test evaluation (10%)",
      "Balanced across all 4 Alzheimer's stages for fair training",
      "Pre-processed with skull stripping and intensity normalization"
    ],
    stats: [
      { value: '4,000',   label: 'Total MRI Scans' },
      { value: '3,200',   label: 'Training Scans' },
      { value: '400+400', label: 'Val + Test Scans' }
    ]
  },
};

const DATASET_CARDS = [
  {
    icon: '🗃️', value: '4,000', label: 'Total MRI Scans',
    sub: 'High-resolution brain scans from ADNI',
    color: '#1a56db', modal: STAT_MODALS.dataset
  },
  {
    icon: '🏋️', value: '3,200', label: 'Training Scans',
    sub: '80% of data used to train the ViT model',
    color: '#7c3aed',
    modal: {
      icon: '🏋️', title: 'Training Set — 3,200 Scans', color: '#7c3aed', badge: '80% of Total Dataset',
      desc: "The training set consists of 3,200 MRI brain scans distributed across all 4 Alzheimer's stages. The Vision Transformer learns to identify neuroimaging biomarkers from these scans during supervised learning.",
      bullets: [
        "Balanced class distribution: 800 scans per class (CN, EMCI, MCI, LMCI)",
        "Applied augmentation: random crop, flipping, rotation, color jitter, affine",
        "Skull stripping and MNI space normalization applied",
        "Batch size 16 with AdamW optimizer — Phase 1 (head only) + Phase 2 (full fine-tune)",
        "48 total epochs: 8 frozen + 40 full fine-tune with early stopping (patience=10)"
      ],
      stats: [
        { value: '3,200', label: 'Training Scans' },
        { value: '800',   label: 'Per Class' },
        { value: '48',    label: 'Training Epochs' }
      ]
    }
  },
  {
    icon: '🔍', value: '400', label: 'Validation Scans',
    sub: '10% used for hyperparameter tuning',
    color: '#0891b2',
    modal: {
      icon: '🔍', title: 'Validation Set — 400 Scans', color: '#0891b2', badge: '10% of Total Dataset',
      desc: "The validation set contains 400 MRI scans used exclusively for tuning hyperparameters such as learning rate, dropout, and weight decay. This prevents overfitting to the test set and guides early stopping.",
      bullets: [
        "Used to select the best model checkpoint during training",
        "Evaluates model after every epoch to guide early stopping (patience=10)",
        "Helped tune dropout (0.4/0.3), LR head (1e-3) and backbone (2e-5)",
        "Completely separate from test set — never used for final evaluation",
        "100 scans per class ensuring balanced validation metrics"
      ],
      stats: [
        { value: '400', label: 'Validation Scans' },
        { value: '100', label: 'Per Class' },
        { value: '10%', label: 'of Dataset' }
      ]
    }
  },
  {
    icon: '🧪', value: '400', label: 'Test Scans',
    sub: '10% held-out for final evaluation',
    color: '#10b981',
    modal: {
      icon: '🧪', title: 'Test Set — 400 Scans', color: '#10b981', badge: '10% of Dataset — Never Seen During Training',
      desc: "The test set is the final held-out evaluation set that the model never sees during training or validation. The 99% accuracy figure is measured exclusively on these 400 unseen scans, making it a true unbiased performance estimate.",
      bullets: [
        "Completely unseen by the model during training and tuning",
        "Used only once — at final model evaluation",
        "99% accuracy, 99% F1-score achieved on this set",
        "Confusion matrix shows <1% misclassification across all 4 stages",
        "100 scans per class for balanced, fair evaluation"
      ],
      stats: [
        { value: '99%', label: 'Test Accuracy' },
        { value: '400', label: 'Test Scans' },
        { value: '99%', label: 'F1-Score' }
      ]
    }
  },
];

/* ─── Main ───────────────────────────────────────────────────────── */
export default function LandingPage() {
  const [scrolled, setScrolled] = useState(false);
  const [modal, setModal] = useState(null);
  useEffect(() => { const fn=()=>setScrolled(window.scrollY>40); window.addEventListener('scroll',fn); return ()=>window.removeEventListener('scroll',fn); },[]);

  return (
    <div className={styles.landing}>
      <Modal isOpen={!!modal} onClose={()=>setModal(null)} data={modal} />

      {/* Navbar */}
      <nav className={`${styles.navbar} ${scrolled ? styles.navScrolled : ''}`}>
        <div className={styles.navLogo}><span className={styles.logoIcon}>🧠</span><span>NeuroScan<b>AI</b></span></div>
        <div className={styles.navLinks}>
          <a href="#features">Features</a><a href="#dataset">Dataset</a><a href="#stages">Stages</a><a href="#how">How It Works</a>
        </div>
        <div className={styles.navActions}>
          <Link to="/login" className="btn btn-outline">Sign In</Link>
          <Link to="/register" className="btn btn-primary">Get Started</Link>
        </div>
      </nav>

      {/* Hero */}
      <section className={styles.hero}>
        <div className={styles.heroBg}>
          <div className={styles.heroBlob1}/><div className={styles.heroBlob2}/>
          <div className={styles.heroParticles}>
            {[...Array(20)].map((_,i)=><div key={i} className={styles.particle} style={{left:`${(i*5.3)%100}%`,animationDelay:`${(i*0.37)%5}s`,animationDuration:`${3+(i*0.23)%4}s`}}/>)}
          </div>
        </div>
        <div className={styles.heroContent}>
          <div className={styles.heroLeft}>
            <div className={styles.heroBadge}><span>🔬</span> AI-Powered Neuroscience Platform</div>
            <h1 className={styles.heroTitle}>Detect Alzheimer's<br /><span className="text-gradient">Early. Accurately.</span><br />With Confidence.</h1>
            <p className={styles.heroDesc}>Advanced Vision Transformer AI analyzes brain MRI scans to classify Alzheimer's stages with clinical-grade precision. Your complete neurological health platform.</p>
            <div className={styles.heroActions}>
              <Link to="/register" className="btn btn-primary" style={{padding:'14px 28px',fontSize:16}}>Start Free Screening →</Link>
              <a href="#how" className="btn btn-outline" style={{padding:'14px 28px',fontSize:16}}>See How It Works</a>
            </div>
            {/* Clickable Stats */}
            <div className={styles.heroStats}>
              <button className={styles.statBtn} onClick={()=>setModal(STAT_MODALS.accuracy)}><b>99%</b><span>Model Accuracy</span><div className={styles.statHint}>click to explore</div></button>
              <div className={styles.statDiv}/>
              <button className={styles.statBtn} onClick={()=>setModal(STAT_MODALS.stages)}><b>4</b><span>Stage Classification</span><div className={styles.statHint}>click to explore</div></button>
              <div className={styles.statDiv}/>
              <button className={styles.statBtn} onClick={()=>setModal(STAT_MODALS.dataset)}><b>ADNI</b><span>Dataset Trained</span><div className={styles.statHint}>click to explore</div></button>
            </div>
          </div>
          <div className={styles.heroRight}>
            <div className={styles.brainWrapper}>
              <BrainCanvas/>
              <div className={styles.brainLabel1}>Neural Activity<br/><span>Mapping</span></div>
              <div className={styles.brainLabel2}>AI Analysis<br/><span>Active</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* Dataset Section */}
      <section id="dataset" className={styles.datasetSection}>
        <div className={styles.sectionInner}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTag}>Training Data</span>
            <h2>Built on <span className="text-gradient">4,000 Real MRI Scans</span></h2>
            <p style={{color:'#64748b',fontSize:16,marginTop:12,maxWidth:600,margin:'12px auto 0'}}>
              Trained and validated on the ADNI (Alzheimer's Disease Neuroimaging Initiative) — the gold standard dataset in Alzheimer's research. <b>Click any card to explore.</b>
            </p>
          </div>
          <div className={styles.datasetGrid}>
            {DATASET_CARDS.map((card,i)=>(
              <button key={i} className={styles.datasetCard} onClick={()=>setModal(card.modal)} style={{'--card-color':card.color}}>
                <div className={styles.datasetCardIcon} style={{background:`${card.color}15`,color:card.color}}>{card.icon}</div>
                <div className={styles.datasetCardVal} style={{color:card.color}}>{card.value}</div>
                <div className={styles.datasetCardLabel}>{card.label}</div>
                <div className={styles.datasetCardSub}>{card.sub}</div>
                <div className={styles.datasetCardHint} style={{color:card.color}}>Tap to explore ↗</div>
              </button>
            ))}
          </div>
          {/* Visual split bar */}
          <div className={styles.splitBar}>
            <div className={styles.splitLabel}>Dataset Split Visualization</div>
            <div className={styles.splitTrack}>
              <div className={styles.splitTrain} style={{width:'80%'}}><span>Training · 3,200 · 80%</span></div>
              <div className={styles.splitVal} style={{width:'10%'}}><span>Val · 400</span></div>
              <div className={styles.splitTest} style={{width:'10%'}}><span>Test · 400</span></div>
            </div>
            <div className={styles.splitLegend}>
              <span><i style={{background:'#1a56db'}}/> Training (3,200)</span>
              <span><i style={{background:'#0891b2'}}/> Validation (400)</span>
              <span><i style={{background:'#10b981'}}/> Test (400)</span>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className={styles.section}>
        <div className={styles.sectionInner}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTag}>Platform Features</span>
            <h2>Everything You Need for<br/><span className="text-gradient">Neurological Care</span></h2>
          </div>
          <div className={styles.featGrid}>
            {FEATURES.map((f,i)=>(
              <div key={i} className={styles.featCard} style={{animationDelay:`${i*0.1}s`}}>
                <div className={styles.featIcon}>{f.icon}</div>
                <h3>{f.title}</h3><p>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Stages — Clickable */}
      <section id="stages" className={styles.stagesSection}>
        <div className={styles.sectionInner}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTag}>Classification Model</span>
            <h2>Four-Stage Alzheimer's<br/><span className="text-gradient">Detection System</span></h2>
            <p style={{color:'#64748b',fontSize:15,marginTop:10}}>Click any stage card to learn its symptoms, clinical significance, and what it means for treatment.</p>
          </div>
          <div className={styles.stagesGrid}>
            {STAGES.map((s,i)=>(
              <button key={i} className={styles.stageCard} onClick={()=>setModal(s)} style={{'--stage-color':s.color}}>
                <div className={styles.stageCode} style={{color:s.color,borderColor:s.color,background:`${s.color}15`}}>{s.code}</div>
                <h3 style={{color:s.color}}>{s.label}</h3>
                <p>{s.shortDesc}</p>
                <div className={styles.stageTap} style={{color:s.color}}>Tap to learn more →</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how" className={styles.section}>
        <div className={styles.sectionInner}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTag}>Patient Journey</span>
            <h2>Simple 5-Step<br/><span className="text-gradient">Diagnostic Process</span></h2>
          </div>
          <div className={styles.stepsRow}>
            {[
              {n:'1',icon:'📝',t:'AI Screening',d:'Answer intelligent questions assessed by Gemini AI'},
              {n:'2',icon:'🔬',t:'MRI Upload',d:'Upload your brain MRI scan securely to the cloud'},
              {n:'3',icon:'💳',t:'Secure Payment',d:'Pay via Stripe or JazzCash for analysis'},
              {n:'4',icon:'🧠',t:'AI Prediction',d:"ViT model classifies your Alzheimer's stage"},
              {n:'5',icon:'👨‍⚕️',t:'Consult Doctor',d:'Book neurologist and receive prescription'},
            ].map((s,i)=>(
              <div key={i} className={styles.step}>
                <div className={styles.stepNum}>{s.n}</div>
                <div className={styles.stepIcon}>{s.icon}</div>
                <h4>{s.t}</h4><p>{s.d}</p>
                {i<4 && <div className={styles.stepArrow}>→</div>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className={styles.ctaSection}>
        <div className={styles.ctaInner}>
          <h2>Begin Your Neurological<br/>Health Journey Today</h2>
          <p>Join thousands of patients using AI-powered early detection for better outcomes.</p>
          <div style={{display:'flex',gap:16,justifyContent:'center',flexWrap:'wrap'}}>
            <Link to="/register" className="btn btn-primary" style={{padding:'16px 36px',fontSize:17}}>Create Free Account</Link>
            <Link to="/login" className="btn" style={{padding:'16px 36px',fontSize:17,background:'rgba(255,255,255,0.15)',color:'white',border:'2px solid rgba(255,255,255,0.4)'}}>Sign In</Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div className={styles.footerLogo}>🧠 NeuroScanAI</div>
          <p>AI-powered Alzheimer's detection platform. Not a substitute for professional medical advice.</p>
          <p style={{marginTop:8,color:'#64748b',fontSize:13}}>© 2026 NeuroScanAI. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
