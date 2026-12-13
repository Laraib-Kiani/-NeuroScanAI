import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

// ─── Replace these with your real API imports ─────────────────────────────────
// import { startExpertSession, getNextQuestion } from '../utils/api';
// import DashboardLayout from '../components/shared/DashboardLayout';

const DashboardLayout = ({ title, subtitle, children }) => (
  <div style={{
    minHeight: '100vh',
    background: 'linear-gradient(135deg,#f0f4ff 0%,#faf5ff 100%)',
    padding: '24px 16px',
    fontFamily: "'Segoe UI',Tahoma,Geneva,Verdana,sans-serif",
  }}>
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <div style={{ marginBottom: 24, textAlign: 'center' }}>
        <h1 style={{ color: '#1e293b', fontSize: 22, fontWeight: 700, margin: 0 }}>{title}</h1>
        <p style={{ color: '#64748b', fontSize: 13, marginTop: 6 }}>{subtitle}</p>
      </div>
      {children}
    </div>
  </div>
);

const startExpertSession = async () => ({ data: { sessionId: 'demo-session-' + Date.now() } });
const getNextQuestion = async (payload) => ({
  data: {
    result: {
      mriRequired: payload.totalScore < 6,
      riskLevel:
        payload.totalScore >= 8  ? 'low'
        : payload.totalScore >= 6 ? 'moderate'
        : payload.totalScore >= 4 ? 'high'
        : 'critical',
      analysis: `Based on your story comprehension performance (score: ${payload.totalScore}/10), our AI has evaluated your language processing, memory retention, and cognitive attention markers.`,
      recommendations:
        payload.totalScore >= 8
          ? ['Continue regular reading and mental exercises','Maintain healthy sleep of 7-8 hours','Stay socially active','Routine cognitive check-up in 12 months']
          : ['Consult a neurologist for a full cognitive evaluation','Consider an MRI brain scan','Begin cognitive rehabilitation exercises','Follow up with your physician within 2-4 weeks'],
    },
  },
});
// ─────────────────────────────────────────────────────────────────────────────

const S = {
  card: {
    background: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: 20,
    padding: 24,
    marginBottom: 18,
    boxShadow: '0 2px 12px rgba(99,102,241,0.07)',
  },
  btnPrimary: {
    padding: '13px 28px',
    borderRadius: 12,
    border: 'none',
    background: 'linear-gradient(135deg,#6366f1,#4f46e5)',
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 4px 14px rgba(99,102,241,0.35)',
  },
  btnOutline: {
    padding: '13px 20px',
    borderRadius: 12,
    border: '1.5px solid #e2e8f0',
    background: '#ffffff',
    color: '#64748b',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
};

// ── Data ──────────────────────────────────────────────────────────────────────

const WORD_SETS = [
  { target: ['apple','river','clock'],  distractors: ['table','green','stone','pillow','train','mirror','forest','pencil','bridge','ocean'] },
  { target: ['doctor','bridge','yellow'], distractors: ['market','flower','silver','bottle','tiger','carpet','candle','desert','pigeon','feather'] },
  { target: ['garden','silver','chair'], distractors: ['doctor','bridge','yellow','bottle','tiger','market','flower','candle','desert','pigeon'] },
  { target: ['candle','desert','pigeon'], distractors: ['apple','river','clock','table','green','stone','pillow','train','mirror','forest'] },
];

const PATTERNS = [
  [1,0,1,1,0,1,0,0],
  [0,1,0,1,1,0,1,0],
  [1,1,0,0,1,0,1,1],
];

// New: sequences for the 3rd game (Number Sequence Memory)
const SEQUENCES = [
  [3,7,1,9,4],
  [8,2,5,0,6],
  [1,6,9,3,7],
  [4,0,7,2,5],
];

const STORIES = [
  {
    title: 'The Lost Ring', emoji: '💍',
    text: "On a warm Tuesday afternoon, a woman named Zara was baking bread in her kitchen when she realized her gold ring was missing from her finger. She searched the flour bowl, the sink, and even the garden, but could not find it. Her daughter Mia, who was seven years old, quietly walked in holding the ring. She had found it near the flower pot by the front door. Zara hugged her daughter tightly and promised to take her to the park on Sunday as a reward.",
    questions: [
      { q:'On which day did Zara lose her ring?', opts:['Monday','Tuesday','Wednesday','Sunday'], ans:1 },
      { q:'Where did Mia find the ring?', opts:['In the flour bowl','Near the flower pot','In the sink','In the garden'], ans:1 },
      { q:'How old was Mia?', opts:['Five','Six','Seven','Eight'], ans:2 },
      { q:'What was Zara doing when she noticed the ring was missing?', opts:['Gardening','Washing dishes','Baking bread','Reading'], ans:2 },
      { q:'What did Zara promise Mia as a reward?', opts:['A toy','Ice cream','A new dress','A trip to the park'], ans:3 },
    ],
  },
  {
    title: 'The Brave Fisherman', emoji: '🎣',
    text: "Every morning before sunrise, an old fisherman named Karim would walk to the river with his wooden boat and blue fishing net. One foggy Thursday, he heard a child crying near the rocks. It was a small boy named Bilal, who had slipped and hurt his knee. Karim carried Bilal on his back for two kilometres to reach the village clinic. The doctor said Bilal would recover fully in three days. The whole village praised Karim for his kindness, and the mayor gave him a certificate of bravery.",
    questions: [
      { q:"What colour was Karim's fishing net?", opts:['Green','Red','Blue','White'], ans:2 },
      { q:'On which day did Karim find the boy?', opts:['Monday','Wednesday','Thursday','Friday'], ans:2 },
      { q:"What was the boy's name?", opts:['Ahmed','Bilal','Tariq','Usman'], ans:1 },
      { q:'How far did Karim carry the boy?', opts:['One kilometre','Two kilometres','Three km','Five km'], ans:1 },
      { q:'What did the mayor give Karim?', opts:['Money','A medal','A certificate of bravery','A boat'], ans:2 },
    ],
  },
  {
    title: 'The Busy Market', emoji: '🛒',
    text: "On a sunny Friday morning, a young girl named Aisha walked with her grandmother to the local market. They bought three kilos of oranges, a bunch of fresh green spinach, and a small pot of honey. The shopkeeper, an old man named Bashir, always gave Aisha a free guava whenever she visited. That day, Bashir told them that a brand new fruit shop had opened near the blue mosque. Aisha's grandmother said they would visit the new shop next week on Tuesday.",
    questions: [
      { q:'On which day did Aisha go to the market?', opts:['Monday','Wednesday','Friday','Sunday'], ans:2 },
      { q:'What did Bashir give Aisha for free?', opts:['An apple','A guava','A mango','An orange'], ans:1 },
      { q:'How many kilos of oranges did they buy?', opts:['One','Two','Three','Five'], ans:2 },
      { q:"What was the shopkeeper's name?", opts:['Bashir','Ahmed','Tariq','Rafiq'], ans:0 },
      { q:'When did grandmother plan to visit the new shop?', opts:['Monday','Friday','Saturday','Tuesday'], ans:3 },
    ],
  },
  {
    title: 'The Old Library', emoji: '📚',
    text: "Every Wednesday evening, a teacher named Hamid visited the old library on Main Street. He always sat at the corner table near the window. The librarian, a kind woman named Nadia, kept his favourite books ready for him every week. One rainy evening in March, Hamid discovered a small handwritten letter tucked inside a book about birds. The letter said: To whoever finds this, never stop reading. Hamid showed the letter to Nadia, and she decided to frame it and hang it on the library wall.",
    questions: [
      { q:'On which day did Hamid visit the library?', opts:['Monday','Tuesday','Wednesday','Thursday'], ans:2 },
      { q:"What was the librarian's name?", opts:['Sara','Nadia','Fatima','Hira'], ans:1 },
      { q:'Where did Hamid always sit?', opts:['Near the door','In the middle','Corner near window','On the floor'], ans:2 },
      { q:'What was the book about that had the letter?', opts:['Fish','Flowers','Birds','Mountains'], ans:2 },
      { q:'What did Nadia do with the letter?', opts:['Threw it away','Kept it','Gave it back','Framed it on the wall'], ans:3 },
    ],
  },
];

// ── useSpeech hook ─────────────────────────────────────────────────────────────

function useSpeech(text) {
  const [status,   setStatus]   = useState('idle');
  const [progress, setProgress] = useState(0);
  const [voices,   setVoices]   = useState([]);
  const [voiceIdx, setVoiceIdx] = useState(0);
  const [langCode, setLangCode] = useState('en-US');
  const [rate,     setRate]     = useState(0.88);
  const synthRef  = useRef(null);
  const pausedRef = useRef(false);

  const LANG_OPTIONS = [
    { code:'en-US', label:'🇺🇸 American English' },
    { code:'en-GB', label:'🇬🇧 British English'  },
    { code:'en',    label:'🌐 English (Default)'  },
  ];

  useEffect(() => {
    if (!window.speechSynthesis) { setStatus('unsupported'); return; }
    synthRef.current = window.speechSynthesis;
    const load = () => {
      const all = synthRef.current.getVoices();
      const eng = all.filter(v => v.lang.startsWith('en'));
      const list = eng.length ? eng : all;
      setVoices(list);
      const best = list.findIndex(v => v.name.toLowerCase().includes('google') && v.lang === 'en-US');
      if (best >= 0) setVoiceIdx(best);
    };
    load();
    synthRef.current.onvoiceschanged = load;
    return () => { synthRef.current?.cancel(); };
  }, []);

  const filteredVoices = voices.filter(v =>
    langCode === 'en' ? true : v.lang === langCode || v.lang.startsWith(langCode.split('-')[0])
  );

  const play = useCallback(() => {
    if (!synthRef.current) return;
    if (pausedRef.current) {
      synthRef.current.resume();
      pausedRef.current = false;
      setStatus('playing');
      return;
    }
    synthRef.current.cancel();
    setProgress(0);
    setStatus('loading');
    const wTotal = text.trim().split(/\s+/).length;
    let wCount = 0;
    const u = new SpeechSynthesisUtterance(text);
    const voice = filteredVoices[voiceIdx] || voices.find(v => v.lang.startsWith('en'));
    if (voice) u.voice = voice;
    u.rate = rate; u.pitch = 1.0; u.lang = langCode;
    u.onstart    = () => setStatus('playing');
    u.onboundary = e => {
      if (e.name === 'word') { wCount++; setProgress(Math.min(Math.round((wCount/wTotal)*100),100)); }
    };
    u.onend   = () => { setProgress(100); setStatus('done'); pausedRef.current = false; };
    u.onerror = e => { if (e.error !== 'interrupted') setStatus('idle'); };
    synthRef.current.speak(u);
  }, [text, filteredVoices, voiceIdx, rate, langCode, voices]);

  const pause = useCallback(() => {
    if (!synthRef.current?.speaking) return;
    synthRef.current.pause();
    pausedRef.current = true;
    setStatus('paused');
  }, []);

  const stop = useCallback(() => {
    synthRef.current?.cancel();
    pausedRef.current = false;
    setProgress(0);
    setStatus('idle');
  }, []);

  return { status, progress, voices: filteredVoices, voiceIdx, setVoiceIdx, rate, setRate, langCode, setLangCode, LANG_OPTIONS, play, pause, stop };
}

// ── Game 1: Word Memory ────────────────────────────────────────────────────────

function WordMemoryGame({ onDone }) {
  const [phase, setPhase] = useState('show');
  const setIdxRef = useRef(Math.floor(Math.random() * WORD_SETS.length));
  const wordSet = WORD_SETS[setIdxRef.current];
  const [selected, setSelected] = useState([]);
  const [score, setScore] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const options = useRef(
    [...wordSet.target, ...wordSet.distractors].sort(() => Math.random() - 0.5).slice(0, 12)
  );

  const toggleWord = (word) => {
    if (phase !== 'recall' || revealed) return;
    setSelected(prev =>
      prev.includes(word) ? prev.filter(w => w !== word) : prev.length < 3 ? [...prev, word] : prev
    );
  };

  const submitRecall = () => {
    const sc = selected.filter(w => wordSet.target.includes(w)).length;
    setScore(sc);
    setRevealed(true);
    setTimeout(() => setPhase('result'), 1800);
  };

  if (phase === 'show') {
    return (
      <div style={{ ...S.card, textAlign: 'center', padding: 32 }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
          <span style={{ fontSize:13, fontWeight:700, color:'#4338ca' }}>Game 1 of 3 — Word Memory</span>
          <span style={{ background:'#eef2ff', color:'#4338ca', borderRadius:100, padding:'4px 14px', fontSize:12, fontWeight:700 }}>🔤 Memory</span>
        </div>
        <p style={{ color:'#64748b', fontSize:14, marginBottom:22 }}>
          Memorize these <strong style={{ color:'#1e293b' }}>3 words</strong> carefully. They will disappear!
        </p>
        <div style={{ display:'flex', gap:14, justifyContent:'center', flexWrap:'wrap', marginBottom:28 }}>
          {wordSet.target.map(w => (
            <div key={w} style={{ background:'linear-gradient(135deg,#eef2ff,#e0e7ff)', border:'2px solid #c7d2fe', borderRadius:16, padding:'20px 30px', fontSize:22, fontWeight:800, color:'#4338ca', letterSpacing:1 }}>
              {w}
            </div>
          ))}
        </div>
        <div style={{ background:'#fffbeb', border:'1px solid #fde68a', borderRadius:12, padding:'12px 16px', fontSize:13, color:'#92400e', marginBottom:22 }}>
          💡 Study carefully — you will pick them from a list of options!
        </div>
        <button style={{ ...S.btnPrimary, padding:'14px 36px' }} onClick={() => setPhase('recall')}>
          I've Memorized Them →
        </button>
      </div>
    );
  }

  if (phase === 'recall') {
    return (
      <div style={{ ...S.card, padding:28 }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
          <span style={{ fontSize:13, fontWeight:700, color:'#4338ca' }}>Game 1 of 3 — Word Memory</span>
          <span style={{ background:'#f0fdf4', color:'#059669', borderRadius:100, padding:'4px 14px', fontSize:12, fontWeight:700 }}>Recall Phase</span>
        </div>
        <p style={{ color:'#64748b', fontSize:14, marginBottom:6 }}>
          Tap the <strong style={{ color:'#1e293b' }}>3 words</strong> you just memorized:
        </p>
        <p style={{ fontSize:12, color:'#94a3b8', marginBottom:20 }}>
          Selected: <strong style={{ color:'#6366f1' }}>{selected.length} / 3</strong>
        </p>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:10, marginBottom:22 }}>
          {options.current.map(word => {
            const isSel     = selected.includes(word);
            const isCorrect = revealed && isSel && wordSet.target.includes(word);
            const isWrong   = revealed && isSel && !wordSet.target.includes(word);
            let bg='#f8fafc', border='1.5px solid #e2e8f0', color='#334155';
            if (isCorrect)      { bg='#f0fdf4'; border='2px solid #10b981'; color='#14532d'; }
            else if (isWrong)   { bg='#fef2f2'; border='2px solid #ef4444'; color='#7f1d1d'; }
            else if (isSel)     { bg='#eef2ff'; border='2px solid #6366f1'; color='#1e1b4b'; }
            const disabled = revealed || (selected.length >= 3 && !isSel);
            return (
              <button
                key={word}
                onClick={() => toggleWord(word)}
                disabled={disabled}
                style={{ padding:'13px 8px', borderRadius:12, border, background:bg, color, fontSize:14, fontWeight:700, cursor:disabled?'default':'pointer', opacity:(!isSel && selected.length>=3 && !revealed)?0.4:1, transition:'all 0.15s', display:'flex', alignItems:'center', justifyContent:'center', gap:4 }}
              >
                {isCorrect && '✓ '}{isWrong && '✗ '}{word}
              </button>
            );
          })}
        </div>
        <button
          onClick={submitRecall}
          disabled={selected.length !== 3 || revealed}
          style={{ ...S.btnPrimary, width:'100%', opacity:(selected.length!==3||revealed)?0.4:1, cursor:(selected.length!==3||revealed)?'not-allowed':'pointer' }}
        >
          Submit My Choices
        </button>
      </div>
    );
  }

  // result
  const pct = Math.round((score / 3) * 100);
  const col = pct >= 100 ? '#10b981' : pct >= 60 ? '#f59e0b' : '#ef4444';
  return (
    <div style={{ ...S.card, textAlign:'center', padding:32 }}>
      <div style={{ fontSize:44, marginBottom:10 }}>{pct>=100?'🌟':pct>=60?'👍':'🔁'}</div>
      <h2 style={{ color:col, fontSize:22, fontWeight:800, marginBottom:8 }}>Word Memory — {score}/3</h2>
      <div style={{ height:8, background:'#e2e8f0', borderRadius:4, overflow:'hidden', margin:'16px 0' }}>
        <div style={{ height:'100%', borderRadius:4, width:pct+'%', background:col, transition:'width 1.2s' }} />
      </div>
      <p style={{ color:'#64748b', marginBottom:8 }}>You recalled <strong style={{ color:col }}>{score}</strong> out of 3 words correctly.</p>
      <p style={{ fontSize:12, color:'#94a3b8', marginBottom:24 }}>The words were: <strong style={{ color:'#1e293b' }}>{wordSet.target.join(', ')}</strong></p>
      <button style={{ ...S.btnPrimary, padding:'14px 36px' }} onClick={onDone}>
        Next: Pattern Match →
      </button>
    </div>
  );
}

// ── Game 2: Pattern Match ─────────────────────────────────────────────────────

function PatternMatchGame({ onDone }) {
  const [round,       setRound]       = useState(0);
  const [phase,       setPhase]       = useState('show');
  const [guess,       setGuess]       = useState(new Array(8).fill(0));
  const [totalScore,  setTotalScore]  = useState(0);
  const [lastCorrect, setLastCorrect] = useState(null);

  const pat = PATTERNS[round % PATTERNS.length];

  const toggleTile = (i) => {
    if (phase !== 'guess') return;
    setGuess(prev => prev.map((v, idx) => idx === i ? (v ? 0 : 1) : v));
  };

  const submitGuess = () => {
    const correct = pat.every((v, i) => v === guess[i]);
    if (correct) setTotalScore(s => s + 1);
    setLastCorrect(correct);
    setPhase('feedback');
    setTimeout(() => {
      const next = round + 1;
      if (next >= 3) { setPhase('done'); }
      else { setRound(next); setGuess(new Array(8).fill(0)); setPhase('show'); setLastCorrect(null); }
    }, 1600);
  };

  const tileColor = (i) => {
    if (phase === 'feedback') {
      if (pat[i]===1 && guess[i]===1) return '#10b981';
      if (pat[i]===0 && guess[i]===0) return '#f1f5f9';
      if (pat[i]===1 && guess[i]===0) return '#fbbf24';
      if (pat[i]===0 && guess[i]===1) return '#ef4444';
    }
    if (phase === 'show')  return pat[i]   ? '#6366f1' : '#f1f5f9';
    return guess[i] ? '#6366f1' : '#f1f5f9';
  };
  const tileBorder = (i) => {
    if (phase === 'show')  return pat[i]   ? '2px solid #4f46e5' : '1.5px solid #e2e8f0';
    if (phase === 'guess') return guess[i] ? '2px solid #4f46e5' : '1.5px solid #e2e8f0';
    return '1.5px solid #e2e8f0';
  };

  if (phase === 'done') {
    const pct = Math.round((totalScore / 3) * 100);
    const col = pct >= 80 ? '#10b981' : pct >= 60 ? '#f59e0b' : '#ef4444';
    return (
      <div style={{ ...S.card, textAlign:'center', padding:32 }}>
        <div style={{ fontSize:44, marginBottom:10 }}>{pct>=80?'🌟':pct>=60?'👍':'🔁'}</div>
        <h2 style={{ color:col, fontSize:22, fontWeight:800, marginBottom:8 }}>Pattern Match — {totalScore}/3</h2>
        <div style={{ height:8, background:'#e2e8f0', borderRadius:4, overflow:'hidden', margin:'16px 0' }}>
          <div style={{ height:'100%', borderRadius:4, width:pct+'%', background:col, transition:'width 1.2s' }} />
        </div>
        <p style={{ color:'#64748b', marginBottom:24 }}>Visual memory accuracy: <strong style={{ color:col }}>{pct}%</strong></p>
        <button style={{ ...S.btnPrimary, padding:'14px 36px' }} onClick={onDone}>
          Next: Number Sequence →
        </button>
      </div>
    );
  }

  return (
    <div style={{ ...S.card, textAlign:'center', padding:28 }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
        <span style={{ fontSize:13, fontWeight:700, color:'#059669' }}>Game 2 of 3 — Pattern Match</span>
        <span style={{ background:'#f0fdf4', color:'#059669', borderRadius:100, padding:'4px 14px', fontSize:12, fontWeight:700 }}>Round {round+1} / 3</span>
      </div>
      {phase === 'show' && <p style={{ color:'#64748b', fontSize:14, marginBottom:20 }}>Memorize the <strong style={{ color:'#1e293b' }}>blue tiles</strong> pattern, then recreate it!</p>}
      {phase === 'guess' && <p style={{ color:'#64748b', fontSize:14, marginBottom:20 }}>Tap the tiles to <strong style={{ color:'#1e293b' }}>recreate the pattern</strong> you saw:</p>}
      {phase === 'feedback' && (
        <div style={{ padding:'10px 16px', borderRadius:12, marginBottom:16, background:lastCorrect?'#f0fdf4':'#fef2f2', border:`1px solid ${lastCorrect?'#10b981':'#ef4444'}`, fontSize:14, fontWeight:700, color:lastCorrect?'#15803d':'#b91c1c' }}>
          {lastCorrect ? '✓ Perfect match! +1 point' : '✗ Not quite — yellow = missed tile, red = wrong tile'}
        </div>
      )}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:10, maxWidth:260, margin:'0 auto 24px' }}>
        {pat.map((_, i) => (
          <div key={i} onClick={() => toggleTile(i)} style={{ height:56, borderRadius:12, background:tileColor(i), border:tileBorder(i), cursor:phase==='guess'?'pointer':'default', transition:'all 0.18s' }} />
        ))}
      </div>
      {phase === 'show' && (
        <button style={{ ...S.btnPrimary, padding:'13px 36px' }} onClick={() => { setGuess(new Array(8).fill(0)); setPhase('guess'); }}>
          Recreate Pattern →
        </button>
      )}
      {phase === 'guess' && (
        <button style={{ ...S.btnPrimary, padding:'13px 36px' }} onClick={submitGuess}>
          Submit Pattern
        </button>
      )}
    </div>
  );
}

// ── Game 3: Number Sequence Memory ──────────────────────────────────────────

function NumberSequenceGame({ onDone }) {
  const [phase, setPhase] = useState('show'); // show | recall | result
  const seqIdxRef = useRef(Math.floor(Math.random() * SEQUENCES.length));
  const sequence = SEQUENCES[seqIdxRef.current];
  const [userSeq, setUserSeq] = useState([]);
  const [score, setScore] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const digitPad = useRef(
    Array.from({ length: 10 }, (_, i) => i).sort(() => Math.random() - 0.5)
  );

  const addDigit = (d) => {
    if (phase !== 'recall' || revealed || userSeq.length >= sequence.length) return;
    setUserSeq(prev => [...prev, d]);
  };

  const removeLast = () => {
    if (phase !== 'recall' || revealed) return;
    setUserSeq(prev => prev.slice(0, -1));
  };

  const submitRecall = () => {
    const sc = userSeq.filter((d, i) => d === sequence[i]).length;
    setScore(sc);
    setRevealed(true);
    setTimeout(() => setPhase('result'), 1800);
  };

  if (phase === 'show') {
    return (
      <div style={{ ...S.card, textAlign:'center', padding:32 }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
          <span style={{ fontSize:13, fontWeight:700, color:'#b45309' }}>Game 3 of 3 — Number Sequence</span>
          <span style={{ background:'#fff7ed', color:'#b45309', borderRadius:100, padding:'4px 14px', fontSize:12, fontWeight:700 }}>🔢 Sequence</span>
        </div>
        <p style={{ color:'#64748b', fontSize:14, marginBottom:22 }}>
          Memorize this <strong style={{ color:'#1e293b' }}>5-digit sequence</strong> in exact order. It will disappear!
        </p>
        <div style={{ display:'flex', gap:10, justifyContent:'center', flexWrap:'wrap', marginBottom:28 }}>
          {sequence.map((d, i) => (
            <div key={i} style={{ background:'linear-gradient(135deg,#fff7ed,#fed7aa)', border:'2px solid #fdba74', borderRadius:14, width:56, height:56, display:'flex', alignItems:'center', justifyContent:'center', fontSize:24, fontWeight:800, color:'#b45309' }}>
              {d}
            </div>
          ))}
        </div>
        <div style={{ background:'#fffbeb', border:'1px solid #fde68a', borderRadius:12, padding:'12px 16px', fontSize:13, color:'#92400e', marginBottom:22 }}>
          💡 Order matters — you'll rebuild it digit by digit!
        </div>
        <button style={{ ...S.btnPrimary, padding:'14px 36px', background:'linear-gradient(135deg,#f59e0b,#b45309)', boxShadow:'0 4px 14px rgba(180,83,9,0.35)' }} onClick={() => setPhase('recall')}>
          I've Memorized It →
        </button>
      </div>
    );
  }

  if (phase === 'recall') {
    return (
      <div style={{ ...S.card, padding:28, textAlign:'center' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
          <span style={{ fontSize:13, fontWeight:700, color:'#b45309' }}>Game 3 of 3 — Number Sequence</span>
          <span style={{ background:'#fff7ed', color:'#b45309', borderRadius:100, padding:'4px 14px', fontSize:12, fontWeight:700 }}>Recall Phase</span>
        </div>
        <p style={{ color:'#64748b', fontSize:14, marginBottom:18 }}>
          Tap the digits <strong style={{ color:'#1e293b' }}>in the same order</strong> you saw them:
        </p>

        <div style={{ display:'flex', gap:8, justifyContent:'center', marginBottom:22 }}>
          {sequence.map((_, i) => {
            const d = userSeq[i];
            const isCorrect = revealed && d !== undefined && d === sequence[i];
            const isWrong   = revealed && d !== undefined && d !== sequence[i];
            let bg='#f8fafc', border='1.5px solid #e2e8f0', color='#94a3b8';
            if (isCorrect)      { bg='#f0fdf4'; border='2px solid #10b981'; color='#14532d'; }
            else if (isWrong)   { bg='#fef2f2'; border='2px solid #ef4444'; color='#7f1d1d'; }
            else if (d !== undefined) { bg='#fff7ed'; border='2px solid #f59e0b'; color='#b45309'; }
            return (
              <div key={i} style={{ width:48, height:48, borderRadius:12, background:bg, border, color, display:'flex', alignItems:'center', justifyContent:'center', fontSize:20, fontWeight:800 }}>
                {d !== undefined ? d : ''}
              </div>
            );
          })}
        </div>

        <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:10, marginBottom:18 }}>
          {digitPad.current.map(d => (
            <button
              key={d}
              onClick={() => addDigit(d)}
              disabled={revealed || userSeq.length >= sequence.length}
              style={{ padding:'14px 0', borderRadius:12, border:'1.5px solid #e2e8f0', background:'#f8fafc', color:'#334155', fontSize:16, fontWeight:700, cursor:(revealed || userSeq.length>=sequence.length)?'default':'pointer', opacity:(revealed || userSeq.length>=sequence.length)?0.4:1 }}
            >
              {d}
            </button>
          ))}
        </div>

        <div style={{ display:'flex', gap:10 }}>
          <button
            onClick={removeLast}
            disabled={revealed || userSeq.length === 0}
            style={{ ...S.btnOutline, flex:1, opacity:(revealed || userSeq.length===0)?0.4:1, cursor:(revealed || userSeq.length===0)?'not-allowed':'pointer' }}
          >
            ⌫ Backspace
          </button>
          <button
            onClick={submitRecall}
            disabled={userSeq.length !== sequence.length || revealed}
            style={{ ...S.btnPrimary, flex:1, background:'linear-gradient(135deg,#f59e0b,#b45309)', boxShadow:'0 4px 14px rgba(180,83,9,0.35)', opacity:(userSeq.length!==sequence.length||revealed)?0.4:1, cursor:(userSeq.length!==sequence.length||revealed)?'not-allowed':'pointer' }}
          >
            Submit Sequence
          </button>
        </div>
      </div>
    );
  }

  // result
  const pct = Math.round((score / sequence.length) * 100);
  const col = pct >= 100 ? '#10b981' : pct >= 60 ? '#f59e0b' : '#ef4444';
  return (
    <div style={{ ...S.card, textAlign:'center', padding:32 }}>
      <div style={{ fontSize:44, marginBottom:10 }}>{pct>=100?'🌟':pct>=60?'👍':'🔁'}</div>
      <h2 style={{ color:col, fontSize:22, fontWeight:800, marginBottom:8 }}>Number Sequence — {score}/{sequence.length}</h2>
      <div style={{ height:8, background:'#e2e8f0', borderRadius:4, overflow:'hidden', margin:'16px 0' }}>
        <div style={{ height:'100%', borderRadius:4, width:pct+'%', background:col, transition:'width 1.2s' }} />
      </div>
      <p style={{ color:'#64748b', marginBottom:8 }}>You matched <strong style={{ color:col }}>{score}</strong> out of {sequence.length} digits correctly in order.</p>
      <p style={{ fontSize:12, color:'#94a3b8', marginBottom:24 }}>The sequence was: <strong style={{ color:'#1e293b' }}>{sequence.join(' - ')}</strong></p>

      <div style={{ background:'#f0fdf4', border:'1px solid #86efac', borderRadius:14, padding:16, marginBottom:24 }}>
        <div style={{ fontSize:13, fontWeight:700, color:'#15803d', marginBottom:4 }}>🎉 Brain Games Complete!</div>
        <div style={{ fontSize:13, color:'#16a34a' }}>You are now ready for the Story Comprehension Test.</div>
      </div>

      <button style={{ ...S.btnPrimary, padding:'14px 36px' }} onClick={onDone}>
        Start Story Test →
      </button>
    </div>
  );
}

// ── Game Select Intro ─────────────────────────────────────────────────────────

function GameSelect({ onStart }) {
  return (
    <div style={{ ...S.card, textAlign:'center', padding:36 }}>
      <div style={{ fontSize:60, marginBottom:14 }}>🧠</div>
      <h2 style={{ color:'#1e293b', fontSize:22, fontWeight:800, marginBottom:10 }}>Brain Warm-Up Games</h2>
      <p style={{ color:'#64748b', lineHeight:1.8, maxWidth:420, margin:'0 auto 28px', fontSize:14 }}>
        Before the story test, play <strong style={{ color:'#4338ca' }}>3 quick brain games</strong> to warm up your memory and attention.
      </p>
      <div style={{ display:'flex', gap:14, justifyContent:'center', flexWrap:'wrap', marginBottom:28 }}>
        {[
          { icon:'🔤', label:'Word Memory',      sub:'See 3 words, pick them from 12 options', color:'#4338ca', bg:'#eef2ff', border:'#c7d2fe' },
          { icon:'🟦', label:'Pattern Match',     sub:'Memorize & recreate a tile pattern',     color:'#059669', bg:'#f0fdf4', border:'#86efac' },
          { icon:'🔢', label:'Number Sequence',   sub:'Recall a 5-digit sequence in order',     color:'#b45309', bg:'#fff7ed', border:'#fdba74' },
        ].map(x => (
          <div key={x.label} style={{ background:x.bg, border:`1.5px solid ${x.border}`, borderRadius:16, padding:'20px 22px', textAlign:'center', flex:'1 1 140px', minWidth:140 }}>
            <div style={{ fontSize:30, marginBottom:8 }}>{x.icon}</div>
            <div style={{ fontSize:13, fontWeight:700, color:x.color, marginBottom:4 }}>{x.label}</div>
            <div style={{ fontSize:12, color:'#64748b' }}>{x.sub}</div>
          </div>
        ))}
      </div>
      <button style={{ ...S.btnPrimary, padding:'14px 44px', fontSize:15 }} onClick={onStart}>
        Start Brain Games →
      </button>
    </div>
  );
}

// ── Story Intro ───────────────────────────────────────────────────────────────

function StoryIntro({ onBegin }) {
  return (
    <div style={{ ...S.card, textAlign:'center', padding:36 }}>
      <div style={{ fontSize:56, marginBottom:14 }}>📖</div>
      <h2 style={{ color:'#1e293b', fontSize:22, fontWeight:800, marginBottom:10 }}>Story Comprehension Test</h2>
      <p style={{ color:'#64748b', lineHeight:1.8, maxWidth:440, margin:'0 auto 24px', fontSize:14 }}>
        A short story will be <strong style={{ color:'#4338ca' }}>read aloud in English</strong>. Listen carefully, then answer <strong style={{ color:'#1e293b' }}>5 multiple-choice questions</strong>. Each correct answer = <strong style={{ color:'#10b981' }}>2 points</strong>.
      </p>
      <div style={{ display:'flex', gap:10, justifyContent:'center', flexWrap:'wrap', marginBottom:28 }}>
        {[
          { icon:'🔊', label:'Listen',     sub:'Story auto-plays in English', color:'#6366f1', bg:'#eef2ff' },
          { icon:'📝', label:'Read Along', sub:'Text shown on screen',        color:'#0891b2', bg:'#ecfeff' },
          { icon:'✏️', label:'Answer',     sub:'5 questions with options',    color:'#10b981', bg:'#f0fdf4' },
        ].map(x => (
          <div key={x.label} style={{ background:x.bg, border:'1px solid #e2e8f0', borderRadius:14, padding:'16px 18px', textAlign:'center', flex:1, minWidth:110 }}>
            <div style={{ fontSize:26, marginBottom:6 }}>{x.icon}</div>
            <div style={{ fontSize:12, fontWeight:700, color:x.color, marginBottom:2 }}>{x.label}</div>
            <div style={{ fontSize:11, color:'#94a3b8' }}>{x.sub}</div>
          </div>
        ))}
      </div>
      <button style={{ ...S.btnPrimary, padding:'14px 44px', fontSize:16 }} onClick={onBegin}>
        Begin Story
      </button>
    </div>
  );
}

// ── Story Reading ─────────────────────────────────────────────────────────────

function StoryReading({ story, onDone }) {
  const speech  = useSpeech(story.text);
  const didAuto = useRef(false);

  useEffect(() => {
    if (!didAuto.current && speech.status === 'idle') {
      didAuto.current = true;
      const t = setTimeout(speech.play, 900);
      return () => clearTimeout(t);
    }
  }, []); // eslint-disable-line

  const { status, progress, voices, voiceIdx, setVoiceIdx, rate, setRate, langCode, setLangCode, LANG_OPTIONS, play, pause, stop } = speech;

  const isPlaying = status === 'playing';
  const isPaused  = status === 'paused';
  const isDone    = status === 'done';
  const isLoading = status === 'loading';
  const noSupport = status === 'unsupported';

  const statusText =
    isLoading  ? 'Loading voice...'
    : isPlaying ? `Reading story... ${progress}%`
    : isPaused  ? 'Paused'
    : isDone    ? '✓ Story finished! Press "Start Questions" below.'
    : noSupport ? 'Voice not supported — please read the story below.'
    : 'Press Play to hear the story read aloud.';

  return (
    <div>
      <div style={S.card}>
        <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:20 }}>
          <div style={{ width:50, height:50, borderRadius:14, background:'#eef2ff', display:'flex', alignItems:'center', justifyContent:'center', fontSize:26, flexShrink:0 }}>
            {story.emoji}
          </div>
          <div>
            <div style={{ fontSize:16, fontWeight:700, color:'#1e293b' }}>{story.title}</div>
            <div style={{ fontSize:12, color:'#94a3b8', marginTop:2 }}>Listen carefully — questions follow after</div>
          </div>
        </div>

        {!noSupport && (
          <div style={{ background:'#f0f4ff', border:'1px solid #c7d2fe', borderRadius:16, padding:'18px 20px', marginBottom:20 }}>
            <div style={{ height:8, background:'#dde4ff', borderRadius:4, marginBottom:10, overflow:'hidden' }}>
              <div style={{ height:'100%', borderRadius:4, width:progress+'%', background:isDone?'#10b981':'#6366f1', transition:'width 0.4s ease' }} />
            </div>
            <div style={{ fontSize:12, fontWeight:600, color:isDone?'#15803d':'#4338ca', marginBottom:14 }}>{statusText}</div>

            <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10 }}>
              <span style={{ fontSize:12, color:'#64748b', minWidth:60 }}>Language</span>
              <select value={langCode} onChange={e => { setLangCode(e.target.value); setVoiceIdx(0); }}
                style={{ flex:1, background:'#fff', border:'1px solid #c7d2fe', borderRadius:8, color:'#1e293b', padding:'6px 10px', fontSize:12 }}>
                {LANG_OPTIONS.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
              </select>
            </div>

            {voices.length > 0 && (
              <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10 }}>
                <span style={{ fontSize:12, color:'#64748b', minWidth:60 }}>Voice</span>
                <select value={voiceIdx} onChange={e => setVoiceIdx(+e.target.value)} disabled={isPlaying||isLoading}
                  style={{ flex:1, background:'#fff', border:'1px solid #c7d2fe', borderRadius:8, color:'#1e293b', padding:'6px 10px', fontSize:12 }}>
                  {voices.map((v, i) => <option key={i} value={i}>{v.name} ({v.lang})</option>)}
                </select>
              </div>
            )}

            <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:16 }}>
              <span style={{ fontSize:12, color:'#64748b', minWidth:60 }}>Speed</span>
              <input type="range" min="0.6" max="1.4" step="0.1" value={rate}
                onChange={e => setRate(parseFloat(e.target.value))} disabled={isPlaying||isLoading}
                style={{ flex:1, accentColor:'#6366f1' }} />
              <span style={{ fontSize:12, color:'#4338ca', minWidth:30, textAlign:'right' }}>{rate.toFixed(1)}x</span>
            </div>

            <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
              {!isPlaying && !isLoading && (
                <button onClick={play} style={{ ...S.btnPrimary, flex:1, minWidth:110, padding:'10px 16px', fontSize:13 }}>
                  {isPaused ? '▶ Resume' : isDone ? '↺ Replay Story' : '▶ Play Story'}
                </button>
              )}
              {isLoading && (
                <button disabled style={{ ...S.btnPrimary, flex:1, padding:'10px 16px', fontSize:13, opacity:0.5 }}>
                  Loading...
                </button>
              )}
              {isPlaying && (
                <button onClick={pause} style={{ padding:'10px 20px', borderRadius:10, border:'1.5px solid #f59e0b', background:'#fffbeb', color:'#b45309', fontSize:13, fontWeight:700, cursor:'pointer', flex:1 }}>
                  ⏸ Pause
                </button>
              )}
              {(isPlaying || isPaused) && (
                <button onClick={stop} style={{ padding:'10px 14px', borderRadius:10, border:'1px solid #e2e8f0', background:'#f8fafc', color:'#94a3b8', fontSize:13, cursor:'pointer' }}>
                  ■ Stop
                </button>
              )}
            </div>
          </div>
        )}

        {noSupport && (
          <div style={{ background:'#fef9c3', border:'1px solid #fde047', borderRadius:12, padding:'12px 16px', marginBottom:16, fontSize:13, color:'#854d0e' }}>
            ⚠️ Voice not supported in your browser. Please read the story below carefully.
          </div>
        )}

        <div style={{ background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:14, padding:20, marginBottom:20 }}>
          <div style={{ fontSize:11, color:'#94a3b8', marginBottom:12, fontWeight:700, textTransform:'uppercase', letterSpacing:'0.6px' }}>
            📝 Read along while listening
          </div>
          <p style={{ fontSize:15, lineHeight:2.1, color:'#334155', margin:0, fontFamily:'Georgia, serif' }}>
            {story.text}
          </p>
        </div>

        <div style={{ display:'flex', gap:10 }}>
          {isDone ? (
            <button onClick={onDone} style={{ ...S.btnPrimary, flex:1, fontSize:15, padding:'14px 20px' }}>
              Start Questions →
            </button>
          ) : (
            <button onClick={onDone} style={{ ...S.btnOutline, flex:1, textAlign:'center' }}>
              Skip to Questions →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Story Questions ───────────────────────────────────────────────────────────

function StoryQuestions({ story, onComplete }) {
  const [qIdx,     setQIdx]     = useState(0);
  const [score,    setScore]    = useState(0);
  const [selected, setSelected] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const q = story.questions[qIdx];

  const handleSubmit = () => {
    if (selected === null) return;
    const correct  = selected === q.ans;
    const newScore = correct ? score + 2 : score;
    setScore(newScore);
    setFeedback(correct);
    setTimeout(() => {
      const next = qIdx + 1;
      if (next >= story.questions.length) { onComplete(Math.min(newScore, 10)); return; }
      setQIdx(next); setSelected(null); setFeedback(null);
    }, 1800);
  };

  return (
    <div style={S.card}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:4 }}>
        <div style={{ fontSize:14, fontWeight:700, color:'#1e293b' }}>✏️ Comprehension Questions</div>
        <div style={{ fontSize:12, color:'#64748b', fontWeight:600 }}>Score: {score}/10</div>
      </div>
      <div style={{ fontSize:11, color:'#94a3b8', marginBottom:18 }}>"{story.title}"</div>

      <div style={{ display:'flex', gap:6, marginBottom:22 }}>
        {story.questions.map((_, i) => (
          <div key={i} style={{ flex:1, height:5, borderRadius:3, background:i<qIdx?'#6366f1':i===qIdx?'#a5b4fc':'#e2e8f0', transition:'background 0.3s' }} />
        ))}
      </div>

      <div style={{ fontSize:11, color:'#94a3b8', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.5px', marginBottom:10 }}>
        Question {qIdx+1} of {story.questions.length}
      </div>

      <div style={{ background:'#eef2ff', border:'1px solid #c7d2fe', borderRadius:14, padding:'16px 18px', marginBottom:20 }}>
        <p style={{ fontSize:16, fontWeight:600, color:'#1e1b4b', lineHeight:1.6, margin:0 }}>{q.q}</p>
      </div>

      <div style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:18 }}>
        {q.opts.map((opt, i) => {
          const isCorrect  = feedback !== null && i === q.ans;
          const isWrong    = feedback !== null && i === selected && !feedback;
          const isSelected = feedback === null && selected === i;
          let bg='#fff', border='1.5px solid #e2e8f0', textColor='#334155', dotBg='#e8edf5', dotColor='#64748b';
          if      (isCorrect)  { bg='#f0fdf4'; border='2px solid #10b981'; textColor='#14532d'; dotBg='#10b981'; dotColor='#fff'; }
          else if (isWrong)    { bg='#fef2f2'; border='2px solid #ef4444'; textColor='#7f1d1d'; dotBg='#ef4444'; dotColor='#fff'; }
          else if (isSelected) { bg='#eef2ff'; border='2px solid #6366f1'; textColor='#1e1b4b'; dotBg='#6366f1'; dotColor='#fff'; }
          return (
            <button
              key={i}
              onClick={() => { if (feedback === null) setSelected(i); }}
              disabled={feedback !== null}
              style={{ padding:'14px 16px', borderRadius:12, border, background:bg, cursor:feedback!==null?'default':'pointer', textAlign:'left', display:'flex', alignItems:'center', gap:12, boxShadow:isSelected?'0 0 0 3px rgba(99,102,241,0.15)':'none', transition:'all 0.15s' }}
            >
              <span style={{ width:30, height:30, borderRadius:'50%', background:dotBg, color:dotColor, display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:700, flexShrink:0 }}>
                {['A','B','C','D'][i]}
              </span>
              <span style={{ flex:1, fontSize:14, fontWeight:500, color:textColor }}>{opt}</span>
              {isCorrect && <span style={{ fontSize:16 }}>✓</span>}
              {isWrong   && <span style={{ fontSize:16 }}>✗</span>}
            </button>
          );
        })}
      </div>

      {feedback !== null && (
        <div style={{ padding:'12px 16px', borderRadius:12, marginBottom:14, background:feedback?'#f0fdf4':'#fef2f2', border:'1px solid '+(feedback?'#10b981':'#ef4444'), fontSize:13, fontWeight:700, textAlign:'center', color:feedback?'#15803d':'#b91c1c' }}>
          {feedback ? '✓ Correct! +2 points' : '✗ Incorrect — correct answer is highlighted above'}
        </div>
      )}

      {feedback === null && (
        <button
          onClick={handleSubmit}
          disabled={selected === null}
          style={{ ...S.btnPrimary, width:'100%', opacity:selected===null?0.4:1, cursor:selected===null?'not-allowed':'pointer' }}
        >
          Submit Answer
        </button>
      )}
    </div>
  );
}

// ── Result ────────────────────────────────────────────────────────────────────

function interpretScore(score) {
  if (score >= 8) return { level:'Normal',                 color:'#10b981', bg:'#f0fdf4', icon:'✓',   risk:'low',      mri:false };
  if (score >= 6) return { level:'Mild Concern',           color:'#f59e0b', bg:'#fffbeb', icon:'!',   risk:'moderate', mri:false };
  if (score >= 4) return { level:'Moderate Impairment',    color:'#f97316', bg:'#fff7ed', icon:'!!',  risk:'high',     mri:true  };
  return           { level:'Significant Impairment',   color:'#ef4444', bg:'#fef2f2', icon:'!!!', risk:'critical', mri:true  };
}

function Result({ score, storyTitle, aiResult, aiLoading, onRetake, onNavigate }) {
  const local     = interpretScore(score);
  const riskLevel = aiResult?.riskLevel   || local.risk;
  const mriReq    = aiResult?.mriRequired ?? local.mri;
  const analysis  = aiResult?.analysis    || (local.mri ? 'Significant cognitive markers detected. A professional neurological evaluation is recommended.' : 'Your language comprehension and memory retention appear normal. Continue healthy mental habits.');
  const recs      = aiResult?.recommendations || (local.mri ? ['Schedule an MRI brain scan','Consult a neurologist','Keep a symptom diary'] : ['Read daily for 20 minutes','Get 7-8 hours sleep','Stay socially active','Follow-up in 12 months']);
  const riskColor = { low:'#10b981', moderate:'#f59e0b', high:'#f97316', critical:'#ef4444' }[riskLevel] || '#10b981';

  return (
    <div>
      {aiLoading && (
        <div style={{ background:'#eef2ff', border:'1px solid #c7d2fe', borderRadius:14, padding:'16px 22px', marginBottom:18, display:'flex', alignItems:'center', gap:14 }}>
          <span style={{ fontSize:22 }}>🤖</span>
          <div>
            <div style={{ fontSize:14, fontWeight:700, color:'#4338ca' }}>AI is analysing your results...</div>
            <div style={{ fontSize:12, color:'#6366f1', marginTop:3 }}>Recommendation will appear shortly</div>
          </div>
        </div>
      )}
      {aiResult && !aiLoading && (
        <div style={{ background:'#f0fdf4', border:'1px solid #86efac', borderRadius:12, padding:'10px 18px', marginBottom:16, fontSize:13, color:'#15803d', fontWeight:600 }}>
          ✓ AI analysis complete
        </div>
      )}

      <div style={{ ...S.card, textAlign:'center', padding:32 }}>
        <div style={{ fontSize:40, marginBottom:8 }}>{local.icon}</div>
        <h2 style={{ color:local.color, fontSize:22, fontWeight:800, marginBottom:10 }}>{local.level}</h2>
        <div style={{ display:'inline-block', background:local.bg, color:local.color, borderRadius:100, padding:'6px 18px', fontSize:13, fontWeight:700, border:'1px solid '+local.color+'40', marginBottom:10 }}>
          {mriReq ? 'MRI Scan Recommended' : 'No MRI Required at This Time'}
        </div>
        <br />
        <div style={{ display:'inline-block', marginTop:8, background:riskColor+'18', color:riskColor, border:'1px solid '+riskColor+'40', borderRadius:100, padding:'5px 16px', fontSize:12, fontWeight:700 }}>
          Risk: {riskLevel.toUpperCase()}
        </div>
        <div style={{ marginTop:24 }}>
          <div style={{ fontSize:48, fontWeight:800, color:local.color, lineHeight:1 }}>
            {score}<span style={{ fontSize:18, color:'#94a3b8', fontWeight:400 }}> / 10</span>
          </div>
          <div style={{ fontSize:11, color:'#94a3b8', marginTop:4, marginBottom:14 }}>Story: "{storyTitle}"</div>
          <div style={{ height:10, background:'#e2e8f0', borderRadius:5, overflow:'hidden' }}>
            <div style={{ height:'100%', borderRadius:5, width:((score/10)*100)+'%', background:local.color, transition:'width 1.2s ease' }} />
          </div>
        </div>
      </div>

      <div style={{ ...S.card, background:'#eef2ff', border:'1px solid #c7d2fe' }}>
        <div style={{ fontSize:13, fontWeight:700, color:'#4338ca', marginBottom:10 }}>AI Clinical Analysis</div>
        <p style={{ fontSize:14, color:'#374151', lineHeight:1.8, margin:0 }}>{analysis}</p>
      </div>

      <div style={S.card}>
        <div style={{ fontSize:13, fontWeight:700, color:'#1e293b', marginBottom:14 }}>Recommendations</div>
        {recs.map((r, i) => (
          <div key={i} style={{ display:'flex', gap:10, marginBottom:12, alignItems:'flex-start' }}>
            <div style={{ width:6, height:6, borderRadius:'50%', background:riskColor, marginTop:7, flexShrink:0 }} />
            <p style={{ fontSize:13, color:'#64748b', margin:0, lineHeight:1.7 }}>{r}</p>
          </div>
        ))}
      </div>

      <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
        {mriReq && (
          <button
            style={{ ...S.btnPrimary, flex:'1 1 auto' }}
            onClick={() => { onNavigate('/mri-upload'); }}
          >
            Upload MRI Scan
          </button>
        )}
        <button
          style={{ ...S.btnOutline, flex:'1 1 auto', textAlign:'center' }}
          onClick={() => { onNavigate('/dashboard'); }}
        >
          Dashboard
        </button>
        <button
          style={{ ...S.btnOutline, flex:'1 1 auto', textAlign:'center' }}
          onClick={() => { onRetake(); }}
        >
          Retake Test
        </button>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function ExpertSystemPage() {
  const navigate = useNavigate();

  const [phase,      setPhase]      = useState('gameSelect');
  const storyIdxRef                 = useRef(Math.floor(Math.random() * STORIES.length));
  const [finalScore, setFinalScore] = useState(0);
  const [aiResult,   setAiResult]   = useState(null);
  const [aiLoading,  setAiLoading]  = useState(false);

  const story = STORIES[storyIdxRef.current];

  const stopSpeech = () => { if (window.speechSynthesis) window.speechSynthesis.cancel(); };

  const handleComplete = async (score) => {
    setFinalScore(score);
    setPhase('result');
    setAiLoading(true);
    try {
      const { data: s } = await startExpertSession();
      const { data }    = await getNextQuestion({ sessionId: s.sessionId, totalScore: score, totalPossible: 10, forceAnalysis: true });
      if (data.result) setAiResult(data.result);
    } catch (e) {
      console.error(e);
    } finally {
      setAiLoading(false);
    }
  };

  const reset = () => {
    stopSpeech();
    storyIdxRef.current = Math.floor(Math.random() * STORIES.length);
    setPhase('gameSelect');
    setFinalScore(0);
    setAiResult(null);
    setAiLoading(false);
  };

  return (
    <DashboardLayout title="AI Cognitive Screening" subtitle="Brain games + story comprehension test">
      {phase === 'gameSelect' && <GameSelect onStart={() => setPhase('game1')} />}
      {phase === 'game1'      && <WordMemoryGame onDone={() => setPhase('game2')} />}
      {phase === 'game2'      && <PatternMatchGame onDone={() => setPhase('game3')} />}
      {phase === 'game3'      && <NumberSequenceGame onDone={() => setPhase('storyIntro')} />}
      {phase === 'storyIntro' && <StoryIntro onBegin={() => setPhase('reading')} />}
      {phase === 'reading'    && (
        <StoryReading
          story={story}
          onDone={() => { stopSpeech(); setPhase('questions'); }}
        />
      )}
      {phase === 'questions'  && <StoryQuestions story={story} onComplete={handleComplete} />}
      {phase === 'result'     && (
        <Result
          score={finalScore}
          storyTitle={story.title}
          aiResult={aiResult}
          aiLoading={aiLoading}
          onRetake={reset}
          onNavigate={navigate}
        />
      )}
    </DashboardLayout>
  );
}