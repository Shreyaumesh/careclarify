# CareClarify 🩺
### From Medical Reports to Medical Understanding

**CareClarify** is an AI-powered healthcare report understanding platform that transforms complex medical documents into simple, structured and accessible health information.

Medical reports often contain technical terminology and laboratory values that are difficult for patients to interpret. CareClarify bridges this gap using AI-powered document intelligence, multilingual assistance and personalized health insights.

Our goal is simple: **Make healthcare information easier to understand, accessible and meaningful.**

---

## 🚀 Key Features

### 1. AI-Powered Medical Report Analysis
- Upload medical reports and healthcare documents.
- Extract and organize important laboratory findings.
- Convert complex medical terminology into simple explanations.
- Generate structured summaries of report findings.

### 2. Safety Insights
- Highlight potentially important findings.
- Identify values that may require further attention.
- Generate relevant questions to discuss with healthcare professionals.
- Present information with a focus on clarity and responsible interpretation.

### 3. Multilingual Assistance
- Understand medical explanations in multiple languages.
- Support English, Hindi, Kannada, Tamil and Telugu text experiences.
- Provide voice assistance for supported languages using text-to-speech technology.

### 4. Health Story
- Maintain a centralized view of health records.
- View previous medical reports.
- Understand changes in health information over time.

### 5. Health Trends & Report Comparison
- Visualize laboratory results across reports.
- Compare previous and recent medical findings.
- Track changes through interactive charts.

### 6. Ask CareClarify
- Interact with an AI-powered health assistant.
- Ask questions about uploaded medical reports.
- Receive explanations grounded in available report information.

### 7. X-ray Analysis
- Upload X-ray images for AI-assisted analysis.
- Generate structured explanations of image findings.
- Compare X-ray examinations.

---

## 🧠 How It Works

1. **Upload:** Users upload a medical report or supported healthcare document.
2. **Extraction:** The application processes the document and extracts relevant information.
3. **AI Analysis:** Generative AI helps organize and explain the extracted findings.
4. **Simplification:** Complex medical information is rewritten in understandable language.
5. **Insights:** Users receive structured findings, safety information and questions for their doctor.
6. **Continuity:** Reports and health information can be reviewed and compared over time.

---

## 🏗️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| AI Integration | Google Gemini API |
| Voice Generation | Sarvam AI – Bulbul TTS |
| Database | SQLite with Prisma ORM |
| Authentication | NextAuth.js, Google OAuth |
| File Storage | Vercel Blob |
| Rate Limiting | Upstash Redis |
| Data Validation | Zod |
| Visualization | Recharts |
| Development | Node.js, Git, GitHub |

---

## 🏛️ Architecture Overview

```text
                 USER
                   |
                   v
          CARECLARIFY WEB APP
             Next.js + React
                   |
          ---------------------
          |                   |
          v                   v
     DOCUMENT UPLOAD      USER AUTH
          |                   |
          v                   v
    DOCUMENT PROCESSING   NextAuth
          |
          v
      AI ANALYSIS
          |
          v
      GEMINI API
          |
          v
   STRUCTURED FINDINGS
          |
    -------------------
    |        |        |
    v        v        v
  Summary  Safety   Doctor
           Insights Questions
    |
    v
 HEALTH STORY & TRENDS
    |
    v
 MULTILINGUAL ASSISTANCE
       SARVAM TTS
```

---

## 💡 What Makes CareClarify Different?

CareClarify goes beyond simply summarizing medical documents.

It combines:
- Medical document understanding.
- Simplified explanations of laboratory findings.
- Health history and trend tracking.
- Conversational AI assistance.
- Multilingual accessibility.
- AI-assisted X-ray analysis.

By bringing these capabilities together, CareClarify aims to make medical information more understandable and support better conversations between patients and healthcare professionals.

---

## 🛠️ Local Setup

### Prerequisites
- Node.js
- npm
- Git
- A Google Gemini API key
- A Sarvam AI API key for hosted voice generation

### 1. Clone the repository

```bash
git clone https://github.com/Shreyaumesh/careclarify.git
cd careclarify
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env.local` file in the project root.

```env
GEMINI_API_KEY=your_gemini_api_key
SARVAM_API_KEY=your_sarvam_api_key

AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen3:4b

NEXTAUTH_SECRET=your_auth_secret
NEXTAUTH_URL=http://localhost:3000
```

For Google OAuth, configure:

```env
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
```

Configure the required storage and Redis variables when using their respective services.

**Note:** The local development configuration uses Ollama. Production deployments require the Gemini provider and production-ready database, storage and rate-limiting configuration.

### 4. Start the development server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

---

## 📁 Project Structure

```text
careclarify/
├── app/
│   ├── api/
│   │   ├── analyze/
│   │   ├── upload/
│   │   ├── chat/
│   │   ├── health-chat/
│   │   ├── trends/
│   │   ├── insights/
│   │   └── xray/
│   ├── dashboard/
│   └── page.tsx
│
├── lib/
│   ├── ai-provider.ts
│   ├── auth.ts
│   ├── prisma.ts
│   ├── schema.ts
│   ├── storage.ts
│   └── health-records.ts
│
├── prisma/
│   └── schema.prisma
│
├── scripts/
├── public/
├── package.json
└── README.md
```

---

## 🔐 Privacy & Responsible AI

CareClarify is designed as a health-information understanding tool, not a medical diagnosis system.

- AI-generated explanations are informational and should be reviewed with qualified healthcare professionals.
- The application is not intended to replace medical consultation, diagnosis or treatment.
- Potentially important findings should be discussed with a healthcare professional.
- API credentials and sensitive environment variables must never be committed to source control.
- Medical documents should be handled using appropriate access controls and private storage.

---

## 🔮 Future Scope

- Integration with additional healthcare data sources.
- Improved document extraction and OCR capabilities.
- Expanded multilingual voice support.
- More advanced longitudinal health insights.
- Enhanced medical document comparison.
- Stronger production-grade healthcare data infrastructure.

---

## 👩‍💻 Project Information

**Project:** CareClarify  
**Team:** MonoStack  
**Category:** HealthTech & Digital Wellness  
**Repository:** [GitHub – CareClarify](https://github.com/Shreyaumesh/careclarify)

---

### Our Vision

**Medical information should not be difficult to understand.**

CareClarify aims to transform complex medical reports into clear explanations, helping people become more informed and confident participants in their healthcare journey.

