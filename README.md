# 🧠 NeuroScanAI — AI-Powered Alzheimer's Disease Analysis Platform

NeuroScanAI is a full-stack web application that combines Artificial Intelligence, Machine Learning, and modern web technologies to support an Alzheimer's disease analysis workflow.

The platform provides AI-powered cognitive screening, MRI image upload and classification, patient and doctor dashboards, appointment scheduling, online consultations, payment integration, and downloadable reports.

The system integrates a React.js frontend, Node.js and Express.js backend, MongoDB database, Firebase authentication, and a Python-based Machine Learning API powered by a Vision Transformer (ViT) model.

> **Medical Disclaimer:** NeuroScanAI is an academic and experimental software project. Its AI-generated predictions are not medical diagnoses and must not replace professional medical assessment or clinical judgment.

---

## 🏗️ 1. Project Architecture

The application is organized into three main services:

```text
NeuroScanAI/
│
├── frontend/                 # React.js user interface
│
├── backend/                  # Node.js and Express REST API
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   └── server.js
│
├── ml-api/                   # Python and FastAPI ML service
│   ├── models/
│   ├── main.py
│   ├── requirements.txt
│   └── Dockerfile
│
├── docker-compose.yml
├── README.md
├── FIXES.md
└── .gitignore
```

### Main Components

- **Frontend:** Provides the user interface for patients and doctors.
- **Backend:** Handles authentication, API requests, database operations, appointments, payments, and reports.
- **Machine Learning API:** Processes MRI images and generates model predictions.
- **Database:** Stores application and user-related information.
- **Cloud Services:** Support authentication, image storage, and external integrations.

---

## ✨ 2. Key Features

### 👤 Patient Features

1. **🧠 AI Expert Screening**
   - 10 Gemini AI-powered cognitive questions.
   - Interactive cognitive screening workflow.

2. **🔬 MRI Upload**
   - MRI image upload and validation.
   - Cloudinary integration for image storage.

3. **💳 Dual Payment Integration**
   - Stripe for international payments.
   - JazzCash for payments in Pakistan.
   - Demo payment option for testing.

4. **🤖 AI-Based MRI Prediction**
   - Vision Transformer (ViT)-based image classification.
   - Four-class Alzheimer's-related classification.
   - Prediction results with confidence scores.

5. **📊 PDF Reports**
   - Downloadable MRI analysis reports.
   - Prescription reports.
   - Organized patient reports.

6. **👨‍⚕️ Doctor Appointment Booking**
   - Neurologist appointment booking.
   - Date and time-slot selection.
   - Appointment management.

7. **🎥 Online Consultations**
   - Online meeting integration.
   - Zoom, Google Meet, and Jitsi meeting-link support.

8. **⭐ Feedback System**
   - Post-consultation feedback.
   - Patient ratings and reviews.

### 👨‍⚕️ Doctor Features

- Doctor dashboard.
- View patient MRI scans and prediction results.
- Manage appointments and consultations.
- Join online meetings through the dashboard.
- Write and upload digital prescriptions.
- View patient history.
- Manage patient-related information.

### 🤖 AI and Machine Learning Features

NeuroScanAI uses a **Vision Transformer (ViT)** architecture for MRI image classification.

The model supports four classification categories:

| Class | Description |
|---|---|
| CN | Cognitively Normal |
| MCI | Mild Cognitive Impairment |
| EMCI | Early Mild Cognitive Impairment |
| LMCI | Late Mild Cognitive Impairment |

The model generates a predicted class and confidence score based on the uploaded MRI image.

---

## 🛠️ 3. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React.js 18 |
| Styling | CSS, CSS Modules |
| Animations | Framer Motion |
| Routing | React Router v6 |
| Backend | Node.js, Express.js |
| API Communication | REST APIs |
| Real-Time Communication | Socket.io |
| Machine Learning API | Python, FastAPI |
| ML Architecture | Vision Transformer (ViT) |
| Database | MongoDB Atlas, Firebase Firestore |
| Authentication | Firebase Authentication |
| Image Storage | Cloudinary |
| AI Chat and Screening | Google Gemini API |
| Payments | Stripe, JazzCash |
| PDF Generation | PDFKit |
| Containerization | Docker, Docker Compose |
| Web Server | Nginx |

**Note:** External services require their respective credentials and configuration.

---

## 🚀 4. Getting Started

Follow these instructions to run NeuroScanAI on your local machine.

### Prerequisites

Make sure you have installed:

- Node.js and npm.
- Python 3.
- MongoDB connection.
- Firebase project and credentials.
- Cloudinary account and credentials.
- Google Gemini API key (if using AI screening).
- Stripe test credentials (if using Stripe).
- JazzCash sandbox credentials (if using JazzCash).
- Trained ViT model weights for AI inference.

### Step 1: Clone the Repository

Open your terminal and run:

```bash
git clone https://github.com/Laraib-Kiani/-NeuroScanAI.git
cd -NeuroScanAI
```

### Step 2: Install Backend Dependencies

```bash
cd backend
npm install
```

Create a `.env` file inside the `backend` folder and configure the required environment variables.

### Step 3: Install Frontend Dependencies

Open another terminal from the project root:

```bash
cd frontend
npm install
```

Create a `.env` file inside the `frontend` folder and configure the required frontend environment variables.

### Step 4: Install Machine Learning Dependencies

Open another terminal from the project root:

```bash
cd ml-api
pip install -r requirements.txt
```

Place the trained model weights inside the expected local model directory.

**Note:** The trained model file is not included in this GitHub repository because of its large file size.

---

## ⚙️ 5. Environment Configuration

The application requires environment variables for database connectivity, authentication, image storage, payments, and external APIs.

Create the following files locally.

### Backend Environment Variables

**File location:** `backend/.env`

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

### Frontend Environment Variables

**File location:** `frontend/.env`

```env
REACT_APP_API_URL=http://localhost:5000/api

REACT_APP_FIREBASE_API_KEY=...
REACT_APP_FIREBASE_AUTH_DOMAIN=alzheimers-disease-45216.firebaseapp.com
REACT_APP_FIREBASE_PROJECT_ID=alzheimers-disease-45216

REACT_APP_STRIPE_PUBLISHABLE_KEY=pk_test_...
```

> **Security Warning:** Never upload actual `.env` files, Firebase private keys, API secrets, database passwords, or payment credentials to GitHub. Use your own credentials and keep them private.

---

## ▶️ 6. Running the Application

Start all three services in separate terminals.

### Terminal 1 — Backend

```bash
cd backend
npm run dev
```

**Backend Address:** http://localhost:5000

### Terminal 2 — Frontend

```bash
cd frontend
npm start
```

**Frontend Address:** http://localhost:3001

### Terminal 3 — Machine Learning API

```bash
cd ml-api
uvicorn main:app --reload --port 8000
```

**Machine Learning API Address:** http://localhost:8000

### Local Development Service Addresses

| Service | Local Address |
|---|---|
| Frontend | http://localhost:3001 |
| Backend | http://localhost:5000 |
| ML API | http://localhost:8000 |

---

## 🧠 7. Connecting the Vision Transformer Model

NeuroScanAI uses a Vision Transformer (ViT)-based model for MRI image classification.

Place your trained model file in:

```text
ml-api/models/vit_alzheimer.pth
```

Make sure the model architecture, preprocessing pipeline, and classification labels match the trained weights.

### Expected Classification Labels

| Index | Class | Description |
|---|---|---|
| 0 | CN | Cognitively Normal |
| 1 | MCI | Mild Cognitive Impairment |
| 2 | EMCI | Early Mild Cognitive Impairment |
| 3 | LMCI | Late Mild Cognitive Impairment |

The ML API must load the model using the same architecture and preprocessing configuration used during training.

**Important:** Model loading code must match the actual saved checkpoint format. A PyTorch `.pth` file is not automatically a Hugging Face model directory.

The model weights are excluded from GitHub because of their size. They must be provided separately when setting up the application on another machine.

---

## 🏥 8. Predefined Doctor Demo Account

The application includes a predefined doctor account for demonstration and testing.

| Field | Value |
|---|---|
| Name | Dr. Laiba Kayani |
| Email | laibakayani23@gmail.com |
| Password | 123456 |
| Role | Doctor (Neurologist) |

### Account Setup

1. Register the demo email through Firebase Authentication.
2. The backend assigns the doctor role according to the application's configured role-assignment logic.
3. Log in using the demo credentials.

> **Demo Account Notice:** These are fictional demonstration credentials intended for testing only. Do not use this password for any real account or production environment.

---

## 💳 9. Payment Testing

NeuroScanAI supports Stripe and JazzCash payment integrations.

### Stripe Test Cards

Use the following Stripe test card numbers when testing in Stripe test mode.

| Test Scenario | Card Number |
|---|---|
| Successful Payment | 4242 4242 4242 4242 |
| Declined Payment | 4000 0000 0000 0002 |

### Stripe Testing Instructions

- Use any future expiry date.
- Use any three-digit CVV.
- Make sure Stripe is configured in test mode.

### JazzCash Testing

Configure the required sandbox credentials from your JazzCash merchant portal.

Use sandbox mode for testing transactions.

### Demo Payment Mode

The payment page also provides a Demo Payment option for testing the application without processing a real payment.

---

## 🐳 10. Docker Deployment

NeuroScanAI includes Docker configuration for running the application services using Docker Compose.

Make sure Docker Desktop is installed and running.

From the project root, execute:

```bash
docker-compose up --build
```

### Docker Service Addresses

| Service | Address |
|---|---|
| Frontend | http://localhost:3000 |
| Backend | http://localhost:5000 |
| ML API | http://localhost:8000 |

**Note:** Docker service configuration, environment variables, model weights, and external service connections must be configured before deployment.

### Stop Docker Containers

```bash
docker-compose down
```

---

## 🔐 11. Security Features

The application includes the following security-related mechanisms:

- Firebase Authentication.
- JWT-based authentication and token verification.
- Role-based access control for patient, doctor, and admin roles.
- Protected API routes using authentication middleware.
- Helmet.js security headers.
- API rate limiting.
- CORS configuration.
- Input validation.
- Environment-based configuration for sensitive credentials.

**Security Note:** Security configuration should be reviewed and tested before deploying the application publicly or using real patient data.

---

## 📡 12. API Endpoints

The backend exposes REST API endpoints for authentication, patient management, MRI processing, payments, appointments, and reports.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Log in a user |
| GET | `/api/user/dashboard` | Retrieve patient dashboard data |
| POST | `/api/expert/start` | Start AI screening |
| POST | `/api/expert/question` | Get the next AI question |
| POST | `/api/mri/upload` | Upload an MRI scan |
| POST | `/api/mri/:id/predict` | Run MRI prediction |
| POST | `/api/payment/stripe/create-intent` | Create Stripe payment intent |
| POST | `/api/payment/jazzcash/initiate` | Initiate JazzCash payment |
| POST | `/api/appointment/book` | Book a doctor appointment |
| POST | `/api/prescription/write` | Write a prescription |
| GET | `/api/report/mri/:id/pdf` | Download MRI analysis report |
| GET | `/api/report/prescription/:id/pdf` | Download prescription report |

*API requests may require authentication tokens and configured external services.*

---

## 📁 13. GitHub Repository

**Project Repository:**

[NeuroScanAI — GitHub Repository](https://github.com/Laraib-Kiani/-NeuroScanAI)

The repository contains:

- Frontend source code.
- Backend source code.
- Machine Learning API.
- Docker configuration.
- Project documentation.

The trained model weights and private environment configuration are maintained separately.

---

## 🎯 14. Project Objectives

The main objectives of NeuroScanAI are:

- Explore the application of Artificial Intelligence in healthcare-oriented software.
- Integrate Machine Learning image classification into a full-stack web application.
- Provide an organized patient and doctor management workflow.
- Support MRI image upload and AI-generated classification results.
- Integrate online appointment scheduling and payment workflows.
- Generate downloadable reports and digital prescriptions.
- Demonstrate the integration of modern web technologies with AI and Machine Learning.

---

## 📄 15. License and Disclaimer

This project is developed for educational, research, and demonstration purposes.

It is not a certified medical diagnostic device and should not be used as the sole basis for medical decisions.

All AI-generated results require appropriate professional interpretation.

---

## 👩‍💻 16. Author

**Laraib Kiani**

- **GitHub:** [Laraib-Kiani](https://github.com/Laraib-Kiani)
- **Project:** NeuroScanAI — AI-Powered Alzheimer's Disease Analysis Platform

---

<div align="center">

# 🧠 NeuroScanAI

### Exploring the Potential of Artificial Intelligence in Alzheimer's Disease Analysis

**Built with React.js, Node.js, Python, FastAPI, MongoDB, Firebase, and Machine Learning.**

</div>
