# LLM Hallucination Detector

A web app that detects hallucinations in LLM-generated text by extracting claims, splitting sentences, removing stopwords, and identifying subject-predicate-object triples using spaCy.

---

## ⚠️ IMPORTANT — TWO TERMINALS REQUIRED

This project has a **frontend** and a **backend** that are completely separate processes. **Both must be running at the same time** for the app to work.

- If only the frontend is running → clicking Analyze will say "Failed to connect to backend"
- If only the backend is running → you have no UI to interact with

**You must keep both terminal windows open the entire time you are using the app.**

---

## Prerequisites

- Python 3.12+
- Node.js 18+ with npm

---

## First Time Setup

### Backend (do this once)

```bash
cd backend
pip install -r requirements.txt
python -m spacy download en_core_web_sm
```

### Frontend (do this once)

```bash
cd frontend
npm install
```

---

## Running the App

### Terminal 1 — Backend

```bash
cd backend
uvicorn main:app --reload
```

You should see:
```
Uvicorn running on http://127.0.0.1:8000
```

Keep this terminal open.

### Terminal 2 — Frontend

```bash
cd frontend
npm run dev
```

You should see:
```
ready - started server on http://localhost:3000
```

Keep this terminal open.

Then open **http://localhost:3000** in your browser.

---

## Project Structure

```
LLM-Hallucination-Detector/
├── backend/
│   ├── main.py               # FastAPI server — all API endpoints
│   ├── text_processing.py    # spaCy NLP pipeline (tokenisation, claims, triples)
│   ├── firebase_main.py      # Firestore-backed alternative backend
│   ├── requirements.txt      # Python dependencies
│   ├── setup.sh              # First-time setup script (macOS/Linux)
│   └── setup.bat             # First-time setup script (Windows)
└── frontend/
    ├── src/
    │   ├── pages/            # Next.js pages (one file = one URL route)
    │   │   ├── index.tsx     # Redirects to /landingpage
    │   │   ├── landingpage/  # Landing page
    │   │   ├── main/         # Main detection page
    │   │   ├── histories.tsx # History page
    │   │   ├── feedback.tsx  # Feedback page
    │   │   ├── about.tsx     # About page
    │   │   ├── signin/       # Sign in page
    │   │   ├── signup/       # Sign up page
    │   │   └── api/          # Next.js API routes (detect, feedback, history)
    │   ├── components/       # Reusable UI components
    │   ├── lib/              # api.ts (fetch helpers) + store.ts
    │   ├── hooks/            # useOAuth custom hook
    │   ├── firebase/         # Firebase config
    │   ├── styles/           # CSS modules
    │   └── utils/            # Date formatting utilities
    └── package.json
```

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Health check |
| POST | `/detect` | Analyse text — returns sentences, tokens, claims, triples |
| GET | `/history` | Returns all past detections (in-memory, resets on restart) |
| POST | `/feedback` | Submit feedback for a result |

### `/detect` Request Body

```json
{
  "prompt": "What is the Eiffel Tower?",
  "generated_text": "The Eiffel Tower was built in 1887. It is located in Paris."
}
```

### `/detect` Response

```json
{
  "status": "success",
  "received_text": "...",
  "sentences": ["The Eiffel Tower was built in 1887.", "It is located in Paris."],
  "tokens": ["The", "Eiffel", "Tower", ...],
  "filtered_tokens": ["eiffel", "tower", "built", "located", "paris"],
  "claims": ["The Eiffel Tower was built in 1887.", "It is located in Paris."],
  "triples": [{ "sentence": "...", "subject": "Tower", "predicate": "built", "object": null }],
  "sentence_count": 2,
  "token_count": 12,
  "message": "Backend processed the text successfully."
}
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js (React, TypeScript) |
| Backend | FastAPI (Python) |
| NLP | spaCy (`en_core_web_sm`) |
| Auth | Firebase Authentication |
| Database | Firebase Firestore (in progress) |
| History | In-memory (temporary until Firestore connected) |

---

## Environment Variables

Create `frontend/.env.local` with your Firebase credentials:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=
```

For Firestore-backed backend, create `backend/.env`:

```env
FIREBASE_SERVICE_ACCOUNT=llm-hallucination-45854-firebase.json
```

---

## Notes

- History resets every time the backend server is restarted — Firestore integration is in progress
- The `status` and `score` fields in `/detect` responses are currently placeholder values (`"Verified"`, `95`) — real verification via OpenAI + Wikipedia/SerpAPI is Task 4
- To test the API directly visit `http://127.0.0.1:8000/docs` (Swagger UI) while the backend is running