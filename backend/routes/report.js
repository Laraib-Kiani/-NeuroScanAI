const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const PDFDocument = require('pdfkit');
const axios = require('axios');
const MRIScan = require('../models/MRIScan');
const Prescription = require('../models/Prescription');
const User = require('../models/User');

const CLASS_DESCRIPTIONS = {
  CN: {
    full: 'Cognitively Normal',
    color: [34, 197, 94],
    description: 'The brain scan shows no significant signs of Alzheimer\'s disease. The patient appears to be cognitively normal with no detectable abnormalities.',
    recommendations: ['Continue regular cognitive health monitoring', 'Maintain healthy lifestyle habits', 'Annual check-ups recommended', 'Engage in mental stimulation activities'],
  },
  MCI: {
    full: 'Mild Cognitive Impairment',
    color: [234, 179, 8],
    description: 'The scan indicates Mild Cognitive Impairment (MCI). This represents a slight decline in memory or thinking skills, but not severe enough to interfere significantly with daily life.',
    recommendations: ['Regular neurological follow-up every 6 months', 'Cognitive rehabilitation therapy', 'Medication evaluation by specialist', 'Social engagement and mental exercises'],
  },
  EMCI: {
    full: 'Early Mild Cognitive Impairment',
    color: [249, 115, 22],
    description: 'The scan reveals Early Mild Cognitive Impairment (EMCI). This is an early stage where subtle cognitive changes are beginning to emerge, warranting close medical attention.',
    recommendations: ['Immediate neurologist consultation', 'Cognitive assessment battery', 'Consider clinical trial eligibility', 'Family counseling and support planning'],
  },
  LMCI: {
    full: 'Late Mild Cognitive Impairment',
    color: [239, 68, 68],
    description: 'The scan shows Late Mild Cognitive Impairment (LMCI). This stage indicates significant cognitive decline that may progress to Alzheimer\'s dementia without proper intervention.',
    recommendations: ['Urgent neurologist referral', 'Comprehensive treatment plan', 'Caregiver support coordination', 'Regular monitoring every 3 months', 'Safety assessment at home'],
  },
};

function drawHeader(doc) {
  doc.rect(0, 0, doc.page.width, 80).fill('#0f4c81');
  doc.fillColor('white').fontSize(22).font('Helvetica-Bold').text('NeuroScan AI', 40, 20);
  doc.fontSize(10).font('Helvetica').text('Alzheimer\'s Disease Detection Platform', 40, 48);
  doc.fontSize(9).text(`Report Generated: ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`, 350, 35, { align: 'right', width: 200 });
  doc.moveDown(3);
}

// MRI Result PDF
router.get('/mri/:scanId/pdf', authenticate, async (req, res) => {
  try {
    const scan = await MRIScan.findById(req.params.scanId).populate('patientId', 'name email phone gender dateOfBirth');
    if (!scan) return res.status(404).json({ success: false, message: 'Scan not found' });

    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=MRI_Report_${scan._id}.pdf`);
    doc.pipe(res);

    drawHeader(doc);

    const classInfo = CLASS_DESCRIPTIONS[scan.prediction?.predictedClass] || CLASS_DESCRIPTIONS.CN;

    doc.fillColor('#1e293b').fontSize(18).font('Helvetica-Bold').text('MRI Analysis Report', 40, 100);
    doc.moveTo(40, 124).lineTo(555, 124).stroke('#e2e8f0');

    // Patient Info
    doc.fontSize(13).fillColor('#0f4c81').text('Patient Information', 40, 135);
    doc.fontSize(10).fillColor('#475569').font('Helvetica');
    const patient = scan.patientId;
    doc.text(`Name: ${patient?.name || 'N/A'}`, 40, 155);
    doc.text(`Email: ${patient?.email || 'N/A'}`, 40, 170);
    doc.text(`Report ID: ${scan._id}`, 300, 155);
    doc.text(`Scan Date: ${new Date(scan.createdAt).toLocaleDateString()}`, 300, 170);

    doc.moveTo(40, 190).lineTo(555, 190).stroke('#e2e8f0');

    // Prediction
    doc.fontSize(13).fillColor('#0f4c81').font('Helvetica-Bold').text('Diagnosis Result', 40, 205);
    doc.rect(40, 225, 515, 80).fill('#f8fafc').stroke('#e2e8f0');
    doc.fontSize(24).fillColor(`rgb(${classInfo.color.join(',')})`).text(scan.prediction?.predictedClass || 'N/A', 60, 240);
    doc.fontSize(14).fillColor('#475569').font('Helvetica').text(classInfo.full, 60, 270);
    doc.fontSize(11).fillColor('#0f4c81').font('Helvetica-Bold')
      .text(`Confidence: ${((scan.prediction?.confidence || 0) * 100).toFixed(1)}%`, 380, 252);

    // Probabilities
    doc.fontSize(13).fillColor('#0f4c81').font('Helvetica-Bold').text('Class Probabilities', 40, 325);
    const probs = scan.prediction?.probabilities || {};
    let py = 345;
    Object.entries(probs).forEach(([cls, prob]) => {
      const pct = (prob * 100).toFixed(1);
      doc.fontSize(10).fillColor('#475569').font('Helvetica').text(`${cls}:`, 40, py);
      doc.rect(80, py + 1, 300, 10).fill('#e2e8f0');
      doc.rect(80, py + 1, Math.max(1, (prob * 300)), 10).fill(`rgb(${(CLASS_DESCRIPTIONS[cls]?.color || [100, 100, 100]).join(',')})`);
      doc.fillColor('#475569').text(`${pct}%`, 390, py);
      py += 22;
    });

    // Clinical Description
    doc.fontSize(13).fillColor('#0f4c81').font('Helvetica-Bold').text('Clinical Assessment', 40, py + 10);
    doc.fontSize(10).fillColor('#475569').font('Helvetica').text(classInfo.description, 40, py + 30, { width: 515, align: 'justify' });

    // Recommendations
    doc.fontSize(13).fillColor('#0f4c81').font('Helvetica-Bold').text('Medical Recommendations', 40, py + 85);
    classInfo.recommendations.forEach((rec, i) => {
      doc.fontSize(10).fillColor('#475569').font('Helvetica').text(`• ${rec}`, 50, py + 105 + (i * 18));
    });

    // Footer
    const footerY = doc.page.height - 50;
    doc.moveTo(40, footerY - 10).lineTo(555, footerY - 10).stroke('#e2e8f0');
    doc.fontSize(8).fillColor('#94a3b8').text('This report is generated by AI and should be reviewed by a qualified neurologist. Not for self-diagnosis.', 40, footerY, { align: 'center', width: 515 });

    doc.end();
  } catch (error) {
    console.error('PDF generation error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Prescription PDF
router.get('/prescription/:id/pdf', authenticate, async (req, res) => {
  try {
    const rx = await Prescription.findById(req.params.id)
      .populate('doctorId', 'name specialization licenseNumber avatar')
      .populate('patientId', 'name email dateOfBirth gender');
    if (!rx) return res.status(404).json({ success: false, message: 'Prescription not found' });

    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=Prescription_${rx._id}.pdf`);
    doc.pipe(res);

    drawHeader(doc);

    doc.fillColor('#1e293b').fontSize(18).font('Helvetica-Bold').text('Medical Prescription', 40, 100);
    doc.moveTo(40, 124).lineTo(555, 124).stroke('#e2e8f0');

    // Doctor info — strip duplicate Dr. prefix
    const doctorName = (rx.doctorId?.name || 'N/A').replace(/^Dr\.?\s*/i, '');
    doc.fontSize(13).fillColor('#0f4c81').font('Helvetica-Bold').text('Doctor Information', 40, 135);
    doc.fontSize(10).fillColor('#475569').font('Helvetica');

    // Try to embed doctor avatar
    let doctorImgSuccess = false;
    if (rx.doctorId?.avatar) {
      try {
        const avatarRes = await axios.get(rx.doctorId.avatar, { responseType: 'arraybuffer', timeout: 5000 });
        const avatarBuf = Buffer.from(avatarRes.data);
        doc.image(avatarBuf, 460, 135, { width: 55, height: 55, fit: [55, 55] });
        doctorImgSuccess = true;
      } catch (_) { /* skip if load fails */ }
    }

    doc.text(`Dr. ${doctorName}`, 40, 155);
    doc.text(`Specialty: ${rx.doctorId?.specialization || 'Neurology'}`, 40, 170);
    doc.text(`License: ${rx.doctorId?.licenseNumber || 'NMC-2019-7823'}`, 40, 185);
    doc.text(`Date: ${new Date(rx.createdAt).toLocaleDateString()}`, doctorImgSuccess ? 300 : 350, 155);
    doc.moveTo(40, 205).lineTo(555, 205).stroke('#e2e8f0');

    // Patient info
    doc.fontSize(13).fillColor('#0f4c81').font('Helvetica-Bold').text('Patient Information', 40, 215);
    doc.fontSize(10).fillColor('#475569').font('Helvetica');
    doc.text(`Name: ${rx.patientId?.name || 'N/A'}`, 40, 232);
    doc.text(`Email: ${rx.patientId?.email || 'N/A'}`, 40, 247);
    doc.moveTo(40, 267).lineTo(555, 267).stroke('#e2e8f0');

    // ── UPLOADED prescription (doctor ne image/PDF upload ki) ──────────
    if (rx.type === 'uploaded' && rx.fileUrl) {
      // Check by extension OR by Cloudinary image path (no extension)
      const isImage = /\.(jpg|jpeg|png|webp)/i.test(rx.fileUrl) ||
                      (rx.fileUrl.includes('cloudinary.com') && !rx.fileUrl.includes('.pdf') && !rx.fileUrl.match(/\.\w{2,4}(\?|$)/));
      const isPDF   = /\.pdf/i.test(rx.fileUrl) || rx.fileUrl.includes('application/pdf');

      doc.fontSize(13).fillColor('#0f4c81').font('Helvetica-Bold')
         .text('Uploaded Prescription', 40, 277);

      let nextY = 300;

      // Show diagnosis / notes if present
      if (rx.diagnosis) {
        doc.fontSize(10).fillColor('#475569').font('Helvetica')
           .text(`Diagnosis: ${rx.diagnosis}`, 40, nextY, { width: 515 });
        nextY += 20;
      }
      if (rx.notes) {
        doc.fontSize(10).fillColor('#475569').font('Helvetica')
           .text(`Notes: ${rx.notes}`, 40, nextY, { width: 515 });
        nextY += 20;
      }
      nextY += 8;

      if (isImage) {
        // Fetch image from Cloudinary and embed directly in PDF
        try {
          const imgRes = await axios.get(rx.fileUrl, {
            responseType: 'arraybuffer',
            timeout: 20000,
          });
          const imgBuffer = Buffer.from(imgRes.data);
          const availableH = doc.page.height - nextY - 80; // leave space for footer
          doc.image(imgBuffer, 40, nextY, {
            fit: [515, Math.min(availableH, 420)],
            align: 'center',
          });
          doc.fontSize(8).fillColor('#94a3b8')
             .text(
               'Prescription image uploaded by doctor via NeuroScanAI',
               40, nextY + Math.min(availableH, 420) + 6,
               { align: 'center', width: 515 }
             );
        } catch (imgErr) {
          console.error('Image embed failed:', imgErr.message);
          doc.fontSize(10).fillColor('#ef4444').font('Helvetica')
             .text('The prescription image could not be embedded.', 40, nextY);
          doc.fontSize(10).fillColor('#1a56db')
             .text('View it online: ' + rx.fileUrl, 40, nextY + 18, { width: 515 });
        }
      } else if (isPDF) {
        // PDFKit cannot embed a PDF inside PDF — show a clear link box
        doc.rect(40, nextY, 515, 72).fill('#f0f4ff').stroke('#c7d2fe');
        doc.fontSize(12).fillColor('#1a56db').font('Helvetica-Bold')
           .text('📄 PDF Prescription uploaded by Doctor', 55, nextY + 12);
        doc.fontSize(10).fillColor('#475569').font('Helvetica')
           .text('Open the link below to view the full prescription PDF:', 55, nextY + 32);
        doc.fontSize(9).fillColor('#1a56db')
           .text(rx.fileUrl, 55, nextY + 50, { width: 480 });
      } else {
        // Other file types — show download link
        doc.fontSize(10).fillColor('#1a56db').font('Helvetica')
           .text('Prescription file: ' + rx.fileUrl, 40, nextY, { width: 515 });
      }

    } else {
      // ── WRITTEN prescription (medications list) ───────────────────────
      let curY = 277;

      if (rx.diagnosis) {
        doc.fontSize(13).fillColor('#0f4c81').font('Helvetica-Bold').text('Diagnosis', 40, curY);
        doc.fontSize(10).fillColor('#475569').font('Helvetica')
           .text(rx.diagnosis, 40, curY + 17, { width: 515 });
        curY += 53;
      }

      if (rx.medications?.length > 0) {
        doc.fontSize(13).fillColor('#0f4c81').font('Helvetica-Bold').text('Medications', 40, curY);
        curY += 20;
        rx.medications.forEach((med, i) => {
          const y = curY + (i * 65);
          doc.rect(40, y, 515, 58).fill('#f8fafc').stroke('#e2e8f0');
          doc.fontSize(11).fillColor('#1e293b').font('Helvetica-Bold')
             .text(`${i + 1}. ${med.name}`, 55, y + 8);
          doc.fontSize(10).fillColor('#475569').font('Helvetica')
            .text(`Dosage: ${med.dosage}`, 55, y + 25)
            .text(`Frequency: ${med.frequency}`, 200, y + 25)
            .text(`Duration: ${med.duration}`, 380, y + 25);
          if (med.instructions) doc.text(`Instructions: ${med.instructions}`, 55, y + 42);
        });
        curY += rx.medications.length * 65 + 10;
      }

      if (rx.notes) {
        doc.fontSize(13).fillColor('#0f4c81').font('Helvetica-Bold').text('Notes', 40, curY);
        doc.fontSize(10).fillColor('#475569').font('Helvetica')
           .text(rx.notes, 40, curY + 17, { width: 515 });
        curY += 50;
      }

      if (rx.followUpDate) {
        doc.fontSize(11).fillColor('#0f4c81').font('Helvetica-Bold')
          .text(`Follow-up Date: ${new Date(rx.followUpDate).toLocaleDateString()}`, 40, curY + 10);
      }
    }

    const footerY = doc.page.height - 50;
    doc.moveTo(40, footerY - 10).lineTo(555, footerY - 10).stroke('#e2e8f0');
    doc.fontSize(8).fillColor('#94a3b8')
       .text(
         'This prescription is digitally generated. Please consult your doctor before making any changes.',
         40, footerY, { align: 'center', width: 515 }
       );
    doc.end();
  } catch (error) {
    console.error('Prescription PDF error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
