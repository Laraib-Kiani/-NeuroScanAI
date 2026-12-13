# 🧠 NeuroScanAI — Alzheimer's Disease Detection Platform

A full-stack, production-ready AI-powered medical diagnostic platform for Alzheimer's disease detection using Vision Transformer (ViT) models trained on the ADNI dataset.

---

## 🏗️ Architecture Overview

```
alzheimers-app/
├── frontend/          # React.js — Patient & Doctor UI
├── backend/           # Node.js + Express — REST API
├── ml-api/            # Python FastAPI — ViT Model Inference
└── docker-compose.yml # Full-stack Docker deployment
```

---

## ✨ Key Features

### Patient Flow
1. **🧠 AI Expert Screening** — 10 Gemini AI–powered cognitive questions
2. **🔬 MRI Upload** — Secure Cloudinary upload with MRI validation
3. **💳 Dual Payment** — Stripe (international) + JazzCash (Pakistan)
4. **🤖 ViT Prediction** — 4-class Alzheimer's stage classification (CN/MCI/EMCI/LMCI)
5. **📊 PDF Reports** — Downloadable MRI analysis + prescription reports
6. **👨‍⚕️ Doctor Booking** — Neurologist appointment with time-slot selection
7. **🎥 Online Meetings** — Auto-generated Zoom / Google Meet / Jitsi links
8. **⭐ Feedback System** — Post-consultation rating and review

### Doctor Flow (Dr. Laiba Kayani)
- View patient MRI scans and predictions
- Manage appointments and consultations
- Join online meetings directly from dashboard
- Write or upload digital prescriptions
- View complete patient history

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- Python 3.11+
- MongoDB Atlas account
- Firebase project
- Cloudinary account
- Stripe account (optional for demo)

### 1. Clone and Install

```bash
# Backend
cd backend
npm install
cp .env.example .env     # Fill in your credentials

# Frontend
cd frontend
npm install
cp .env.example .env     # Fill in your credentials

# ML API
cd ml-api
pip install -r requirements.txt
```

### 2. Environment Setup

**Backend `.env`:**
```env
PORT=5000
MONGO_URI=mongodb+srv://...
FIREBASE_PROJECT_ID=alzheimers-disease-45216
FIREBASE_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\n..."
FIREBASE_CLIENT_EMAIL=firebase-adminsdk@...
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
STRIPE_SECRET_KEY=sk_test_...
JAZZCASH_MERCHANT_ID=...
JAZZCASH_PASSWORD=...
JAZZCASH_INTEGRITY_SALT=...
GEMINI_API_KEY=...
JWT_SECRET=your-long-random-secret
```

**Frontend `.env`:**
```env
REACT_APP_API_URL=http://localhost:5000/api
REACT_APP_FIREBASE_API_KEY=...
REACT_APP_FIREBASE_AUTH_DOMAIN=alzheimers-disease-45216.firebaseapp.com
REACT_APP_FIREBASE_PROJECT_ID=alzheimers-disease-45216
REACT_APP_STRIPE_PUBLISHABLE_KEY=pk_test_...
```

### 3. Run All Services

```bash
# Terminal 1 — Backend
cd backend && npm run dev

# Terminal 2 — Frontend
cd frontend && npm start

# Terminal 3 — ML API
cd ml-api && uvicorn main:app --reload --port 8000
```

Visit: http://localhost:3000

---

## 🤖 Connecting Your ViT Model

Place your trained model in `ml-api/models/vit_alzheimer_adni.pth` and uncomment the torch/transformers lines in `requirements.txt`.

The ML API expects a HuggingFace-compatible ViT model:
```python
from transformers import ViTForImageClassification
model = ViTForImageClassification.from_pretrained("./models/vit_alzheimer_adni.pth", num_labels=4)
```

**Classes (must match):**
| Index | Class | Description |
|-------|-------|-------------|
| 0 | CN | Cognitively Normal |
| 1 | MCI | Mild Cognitive Impairment |
| 2 | EMCI | Early Mild Cognitive Impairment |
| 3 | LMCI | Late Mild Cognitive Impairment |

---

## 🏥 Predefined Doctor Account

| Field | Value |
|-------|-------|
| Name | Dr. Laiba Kayani |
| Email | laibakayani23@gmail.com |
| Password | 123456 |
| Role | Doctor (Neurologist) |

> First register this email on Firebase, then the backend auto-assigns the doctor role.

---

## 💳 Payment Testing

### Stripe Test Cards
| Card | Number |
|------|--------|
| Success | 4242 4242 4242 4242 |
| Decline | 4000 0000 0000 0002 |

Use any future expiry date and any 3-digit CVV.

### JazzCash
Configure sandbox credentials from JazzCash merchant portal.

### Demo Mode
Use the "Demo Payment" tab in the payment page to bypass real payment for testing.

---

## 🐳 Docker Deployment

```bash
docker-compose up --build
```

Services:
- Frontend: http://localhost:3000
- Backend: http://localhost:5000
- ML API: http://localhost:8000

---

## 🔐 Security Features

- Firebase Authentication (JWT tokens)
- Role-based access control (patient / doctor / admin)
- Protected API routes with middleware
- Helmet.js security headers
- Rate limiting (200 req / 15 min)
- CORS configuration
- Input validation

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Register new user |
| POST | /api/auth/login | Login user |
| GET | /api/user/dashboard | Patient dashboard data |
| POST | /api/expert/start | Start AI screening |
| POST | /api/expert/question | Get next AI question |
| POST | /api/mri/upload | Upload MRI scan |
| POST | /api/mri/:id/predict | Run ViT prediction |
| POST | /api/payment/stripe/create-intent | Create Stripe payment |
| POST | /api/payment/jazzcash/initiate | Initiate JazzCash |
| POST | /api/appointment/book | Book appointment |
| POST | /api/prescription/write | Write prescription |
| GET | /api/report/mri/:id/pdf | Download MRI report PDF |
| GET | /api/report/prescription/:id/pdf | Download prescription PDF |

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React.js 18, Framer Motion, React Router v6 |
| Backend | Node.js, Express.js, Socket.io |
| Database | MongoDB Atlas + Firebase Firestore |
| Auth | Firebase Authentication |
| Storage | Cloudinary |
| Payments | Stripe + JazzCash |
| AI Chat | Google Gemini API |
| ML Model | Vision Transformer (ViT) via FastAPI |
| PDF | PDFKit |
| Deployment | Docker + Nginx |

---

## 📄 License

Built for medical diagnostic use. Not a substitute for professional medical advice.

---

*NeuroScanAI — Empowering early Alzheimer's detection through AI.*
