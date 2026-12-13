const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const ExpertSession = require('../models/ExpertSession');
const axios = require('axios');

// Start session
router.post('/start', authenticate, async (req, res) => {
  try {
    const session = await ExpertSession.create({
      patientId: req.user._id,
      status: 'in_progress',
    });
    res.json({ success: true, sessionId: session._id });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get next question from AI
router.post('/question', authenticate, async (req, res) => {
  try {
    const { sessionId, previousAnswers } = req.body;

    // 10 carefully designed Alzheimer's screening questions
    // Each question targets specific Alzheimer's cognitive domains
    // Depression/anxiety have very different answer patterns
    const questions = [
      // Q1 - Episodic memory (strongest Alzheimer's marker)
      "Do you frequently forget recent events or conversations — for example, forgetting that you had a meal, a phone call, or a visit just a few hours ago, even after being reminded?",

      // Q2 - Word-finding / language (Alzheimer's marker)
      "Do you often struggle to remember the name of common objects or people you know well, stopping mid-sentence because the word just won't come to you?",

      // Q3 - Disorientation (Alzheimer's marker)
      "Have you ever felt lost or confused about where you are, what day or month it is, or failed to recognise a familiar place or a person you have known for years?",

      // Q4 - Functional decline (Alzheimer's marker)
      "Have you had increasing difficulty managing tasks you used to handle easily — such as paying bills, following a recipe you know well, operating household appliances, or driving a familiar route?",

      // Q5 - Self-awareness / external observation (Alzheimer's marker — low insight is typical)
      "Have family members or close friends pointed out memory lapses or behavioural changes that you yourself were NOT aware of or did not consider a problem?",

      // Q6 - Judgment & problem-solving (Alzheimer's marker)
      "Have you made unusual decisions recently — such as giving away money inappropriately, forgetting to pay important bills, or being deceived by scams — that you later did not remember?",

      // Q7 - Misplacing objects (Alzheimer's marker)
      "Do you find objects in very unusual places — for example, your keys in the refrigerator or your phone in the bathroom cabinet — with no memory of placing them there?",

      // Q8 - Personality & mood change (helps differentiate — Alzheimer's shows blunting, apathy)
      "Has your personality changed noticeably — for instance, have you become more withdrawn, suspicious, irritable, or uncharacteristically impulsive compared to how you were a few years ago?",

      // Q9 - Time & task completion (Alzheimer's marker)
      "Do you lose track of time for long periods, forget what you were doing in the middle of a task, or find yourself unable to follow a sequence of steps you once found routine?",

      // Q10 - Progressive worsening (Alzheimer's key differentiator from normal aging)
      "Have these memory or thinking difficulties been gradually getting worse over the past 6–12 months, rather than staying the same or improving?"
    ];

    const questionIndex = previousAnswers ? previousAnswers.length : 0;

    if (questionIndex >= 10) {
      // Analyze with Gemini — Alzheimer's-focused screening
      const analysisPrompt = `You are a specialist neuropsychiatric AI performing an Alzheimer's disease screening based on a structured 10-question cognitive assessment.

All 10 questions are specifically designed to detect Alzheimer's / dementia symptoms — NOT anxiety or depression. The domains assessed are:
- Q1: Episodic memory loss (recent events forgotten even after reminding)
- Q2: Language/word-finding difficulty (anomia)
- Q3: Disorientation in time and place
- Q4: Functional decline in daily activities
- Q5: Lack of self-awareness of deficits (anosognosia — a hallmark of Alzheimer's)
- Q6: Impaired judgment and executive function
- Q7: Misplacing objects in unusual locations
- Q8: Personality/mood changes (apathy, suspicion, irritability)
- Q9: Loss of time orientation and task sequencing
- Q10: Progressive worsening over time

Patient responses:
${previousAnswers.map((ans, i) => `Q${i+1}: ${questions[i]}\nAnswer: ${ans}`).join('\n\n')}

CRITICAL ANALYSIS RULES:
1. mriRequired should be TRUE if the patient shows 3 or more of: memory loss, disorientation, functional decline, word-finding issues, misplacing objects, impaired judgment, progressive worsening. An MRI/neuroimaging is the next step to rule out or confirm neurological causes.
2. mriRequired should be FALSE only if the patient clearly denies most Alzheimer's symptoms AND the few issues they describe are better explained by normal aging or stress.
3. Do NOT default to anxiety or depression — these questions do not screen for those conditions. If answers show Alzheimer's markers, say so clearly.
4. riskLevel: "low" (0-2 positive markers), "moderate" (3-4 markers), "high" (5-7 markers), "critical" (8-10 markers)
5. primaryCondition should be "alzheimers_risk" if 3+ markers present, "mild_cognitive_impairment" if 1-2 markers, "low_risk" if none.

Return ONLY a valid JSON object (no markdown, no extra text):
{
  "primaryCondition": "alzheimers_risk" | "mild_cognitive_impairment" | "low_risk",
  "mriRequired": boolean,
  "riskLevel": "low" | "moderate" | "high" | "critical",
  "analysis": "3-4 sentence compassionate clinical paragraph explaining what the responses suggest, which specific cognitive domains are affected, and why an MRI scan is or is not recommended",
  "positiveMarkers": ["list of specific symptoms the patient confirmed"],
  "recommendations": ["recommendation 1", "recommendation 2", "recommendation 3"],
  "urgency": "routine" | "soon" | "urgent" | "emergency"
}

Key rule: If 3 or more Alzheimer's markers are present, mriRequired MUST be true. Be clear and direct — early detection saves lives.`;

      let analysisResult;
      try {
        const geminiRes = await axios.post(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
          {
            contents: [{ parts: [{ text: analysisPrompt }] }],
            generationConfig: { temperature: 0.1, maxOutputTokens: 1200 }
          }
        );

        const rawText = geminiRes.data.candidates[0].content.parts[0].text;
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        analysisResult = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
      } catch (e) {
        // Fallback: count Alzheimer's markers from answers
        const alzheimerKeywords = [
          'yes', 'often', 'frequently', 'always', 'constantly',
          'forget', 'confused', 'lost', 'can\'t', 'cannot', 'difficult',
          'don\'t remember', 'worse', 'getting worse', 'harder', 'struggle'
        ];
        const negativeKeywords = ['no', 'never', 'not really', 'rarely', 'don\'t', 'haven\'t'];

        let positiveCount = 0;
        const positiveMarkers = [];
        const markerNames = [
          'Episodic memory loss', 'Word-finding difficulty', 'Disorientation',
          'Functional decline', 'Lack of self-awareness', 'Impaired judgment',
          'Misplacing objects', 'Personality changes', 'Time/task orientation loss', 'Progressive worsening'
        ];

        previousAnswers.forEach((ans, i) => {
          const lower = ans.toLowerCase();
          const hasNegative = negativeKeywords.some(k => lower.startsWith(k) || lower.includes(' ' + k + ' '));
          const hasPositive = alzheimerKeywords.some(k => lower.includes(k));
          if (hasPositive && !hasNegative) {
            positiveCount++;
            positiveMarkers.push(markerNames[i]);
          }
        });

        const mriRequired = positiveCount >= 3;
        const riskLevel = positiveCount >= 7 ? 'critical' : positiveCount >= 5 ? 'high' : positiveCount >= 3 ? 'moderate' : 'low';
        const primaryCondition = positiveCount >= 3 ? 'alzheimers_risk' : positiveCount >= 1 ? 'mild_cognitive_impairment' : 'low_risk';

        analysisResult = {
          primaryCondition,
          mriRequired,
          riskLevel,
          analysis: mriRequired
            ? `The screening responses indicate ${positiveCount} out of 10 Alzheimer's cognitive markers, including ${positiveMarkers.slice(0,3).join(', ')}. These patterns — particularly memory loss, functional changes, and orientation difficulties — are consistent with early-to-moderate Alzheimer's risk. An MRI or neuroimaging scan is strongly recommended to assess brain structure and rule out other neurological causes. Early diagnosis significantly improves the quality of treatment outcomes.`
            : `The screening responses show ${positiveCount} cognitive concern(s), which is below the threshold for significant Alzheimer's risk. The issues noted may reflect normal aging, stress, or mild cognitive changes. While an MRI is not urgently required at this stage, monitoring over time and consulting a physician for a full cognitive evaluation is advisable.`,
          positiveMarkers,
          recommendations: mriRequired
            ? [
                'Schedule a brain MRI or CT scan urgently through your neurologist',
                'Book an appointment with a neurologist or geriatric specialist promptly',
                'Inform a trusted family member so they can support you at appointments',
                'Avoid driving alone until evaluated by a physician',
              ]
            : [
                'Schedule a routine check-up with your primary care physician',
                'Engage in mentally stimulating activities (reading, puzzles, learning new skills)',
                'Maintain regular physical exercise and a healthy sleep routine',
                'Monitor symptoms and re-assess in 3–6 months if concerns persist',
              ],
          urgency: positiveCount >= 7 ? 'urgent' : positiveCount >= 4 ? 'soon' : 'routine',
        };
      }

      // Save completed session
      await ExpertSession.findByIdAndUpdate(sessionId, {
        questions: previousAnswers.map((answer, i) => ({
          question: questions[i],
          answer,
          answeredAt: new Date(),
        })),
        aiAnalysis: analysisResult?.analysis,
        mriRequired: analysisResult?.mriRequired || false,
        riskLevel: analysisResult?.riskLevel || 'low',
        recommendations: analysisResult?.recommendations || [],
        status: 'completed',
        completedAt: new Date(),
      });

      return res.json({
        success: true,
        completed: true,
        result: analysisResult,
        sessionId,
      });
    }

    // Return next question
    res.json({
      success: true,
      completed: false,
      question: questions[questionIndex],
      questionNumber: questionIndex + 1,
      totalQuestions: 10,
    });
  } catch (error) {
    console.error('Expert question error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get session
router.get('/:sessionId', authenticate, async (req, res) => {
  try {
    const session = await ExpertSession.findById(req.params.sessionId);
    res.json({ success: true, session });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
