# LLM Hallucination Detector (LATVerifyAI)

> **RMIT University Capstone Project (`COSC2408`) for Industry Client `LatMatrix` (Team `VC-684`)**  
> 4-person Scrum team (equal 25% team share | 125 logged hours across 12 weekly sprints).  
> Original team repository: `https://github.com/George-Jaison/LLM-Hallucination-Detector` *(portfolio copy sanitized of `.env` & Firebase service keys)*.

## My Role & Contributions (Karan Patel)

While the 4-person team collaborated end-to-end across architecture and delivery, my primary engineering ownership focused on the **Next.js / TypeScript client platform, authentication, billing, user workflows, and project documentation** (alongside minor backend support):

- **Authentication & Security Flows:** Integrated **Firebase Auth** (`frontend/src/firebase/config.ts`, `frontend/src/hooks/useOAuth.ts`) supporting email/password sign-in/sign-up, Google and GitHub OAuth, password reset flows (`signin/`, `signup/`, `forgot-password/`, `reset-password/`), custom auth error mapping (`constants/firebaseErrors.tsx`), and client-side input validation (`utils/validation.ts`).
- **Next.js API Proxy & Firestore History:** Implemented authenticated Next.js API proxy routes (`lib/proxyHandler.ts`, `pages/api/history.ts`, `pages/api/feedback.ts`, `pages/api/usage/stats.ts`, `pages/api/subscription/*`, `pages/api/admin/users/*`) and user-scoped **Cloud Firestore** verification history views (`histories.tsx`).
- **Stripe Billing & Admin Dashboard:** Built the tiered subscription pricing interface (`pricing/index.tsx`) with **Stripe** checkout/portal integration (`lib/subscription.ts`, `hooks/useSubscription.ts`), multi-currency context switching (`contexts/CurrencyContext.tsx`), feedback flows (`feedback.tsx`), and the **Admin** dashboard (`admin/index.tsx`) for managing `free` / `pro` / `enterprise` user quotas.
- **Documentation, Cloud Evaluation & Backend Support:** Co-authored the `VC-684` Project Charter and API documentation, conducted AWS vs. GCP vs. Azure deployment cost comparisons, and provided supporting assistance on the FastAPI backend.

---

A full-stack web application that detects hallucinations in LLM-generated text. It extracts factual claims using an NLP pipeline, verifies each one through dual parallel verifiers — **Gemini 2.5 Flash** (parametric knowledge) and a **Wikipedia/Wikidata RAG pipeline** — then aggregates results via weighted voting to produce a per-claim verdict, confidence score, and downloadable PDF report.

---

## Architecture Overview

```
User Input (prompt + generated text)
        │
        ▼
  spaCy NLP Pipeline
  ├── Sentence splitting
  ├── Pronoun resolution
  ├── Named entity recognition
  └── Claim extraction (dependency parse + SPO triples)
        │
        ▼
  Dual Parallel Verifiers
  ├── Gemini 2.5 Flash ──── parametric training knowledge
  └── RAG Verifier ─────── Wikipedia + Wikidata + Gemini reasoning
        │
        ▼
  Weighted Aggregator
  ├── Disputed claims → conservatively "unverifiable"
  ├── Score = (supported / definitive) × 100%
  └── Status: Verified ≥75% | Partially Verified ≥40% | Unverified
        │
        ▼
  AI-Generated Report + PDF Download
```

---

## Prerequisites

- Python 3.12+
- Node.js 18+ and npm

---

## Setup

### Backend (run once)

```bash
cd backend
pip install -r requirements.txt
python -m spacy download en_core_web_sm
```

### Frontend (run once)

```bash
cd frontend
npm install
```

---

## Environment Variables

### Backend — `backend/.env`

```env
# Google AI — required
GEMINI_API_KEY=your_google_ai_studio_key

# Google Custom Search — optional (falls back to Wikipedia/Wikidata if absent)
GOOGLE_API_KEY=your_google_api_key
GOOGLE_CSE_ID=your_custom_search_engine_id

# Firebase — one of the two forms below
FIREBASE_SERVICE_ACCOUNT=llm-hallucination-xxxxx-firebase.json
# or for cloud deployments:
FIREBASE_SERVICE_ACCOUNT_JSON={"type":"service_account",...}

# Stripe — required for paid subscriptions
STRIPE_SECRET_KEY=sk_live_or_sk_test_...
STRIPE_PRO_PRICE_ID=price_...
STRIPE_ENTERPRISE_PRICE_ID=price_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Deployment
FRONTEND_URL=https://yourdomain.com

# Admin UIDs (comma-separated Firebase UIDs)
ADMIN_UIDS=uid1,uid2

# Subscription limits — all optional, defaults shown
FREE_CHAR_LIMIT=1000
FREE_ANALYSES_LIMIT=3
FREE_CLAIMS_LIMIT=3
FREE_CAN_DOWNLOAD_REPORT=false

PRO_CHAR_LIMIT=10000
PRO_ANALYSES_LIMIT=100
PRO_CLAIMS_LIMIT=5
PRO_CAN_DOWNLOAD_REPORT=true
PRO_PRICE=9

ENTERPRISE_CHAR_LIMIT=100000
ENTERPRISE_ANALYSES_LIMIT=10000
ENTERPRISE_CLAIMS_LIMIT=10
ENTERPRISE_CAN_DOWNLOAD_REPORT=true
ENTERPRISE_PRICE=29
```

### Frontend — `frontend/.env.local`

```env
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=
```

---

## Running the App

Two terminals are required — the frontend and backend must both be running.

### Terminal 1 — Backend

```bash
cd backend
python -m uvicorn main:app --reload
```

Runs at `http://127.0.0.1:8000`. Interactive API docs at `http://127.0.0.1:8000/docs`.

### Terminal 2 — Frontend

```bash
cd frontend
npm run dev
```

Runs at `http://localhost:3000`.

### Terminal 3 — Stripe Webhooks (local development only)

```bash
stripe listen --forward-to localhost:8000/stripe/webhook
```

Required only when testing subscription upgrades locally. The webhook secret printed by this command goes into `STRIPE_WEBHOOK_SECRET`.

---

## How It Works

### 1. Text Processing

The backend uses a **spaCy `en_core_web_sm`** pipeline to:

- Split the input into sentences
- Resolve pronouns at sentence starts (e.g. "It" → the subject of the prior sentence)
- Extract **named entities** (persons, locations, organisations, dates)
- Build **SPO triples** (subject–predicate–object) via dependency parsing
- Filter to verifiable factual claims (minimum 4 tokens, must contain a subject + verb or noun + gerund pattern)

### 2. Dual Verification (parallel)

**Verifier 1 — Gemini 2.5 Flash (parametric)**
Classifies each claim as `supported`, `contradicted`, or `unverifiable` using its own training knowledge, with a 2–3 sentence evidence explanation. Temperature 0.1 for consistency.

**Verifier 2 — RAG + Gemini**
Builds a targeted search query from the claim's named entities (priority: PERSON → proper-noun subjects → events → locations/orgs). Fetches evidence from:

1. Wikipedia REST API (free)
2. Wikidata SPARQL endpoint (free, structured facts)
3. Google Custom Search (optional, if keys provided)

Evidence is passed to Gemini with a conservative prompt: contradictions are only accepted when the evidence gives a _different value for the same attribute_ (different city, year, or person) — not merely adds new information.

A **keyword overlap fallback** (`rapidfuzz`) fires when no clear Gemini verdict is available.

### 3. Aggregation

- Both verifiers run in parallel and receive equal weight (1.0 each)
- Only verifiers returning confidence > 0 contribute to the vote
- When one verifier returns `supported` and the other `contradicted`, the result is conservatively resolved to `unverifiable`
- Final confidence is normalised by the weight of verifiers that agreed with the winning verdict (prevents dilution from disagreements)
- **Score** = (supported claims / definitive claims) × 100%
- **Status**: `Verified` ≥ 75% | `Partially Verified` ≥ 40% | `Unverified`

### 4. Report

An AI-generated 3–4 sentence summary explains which sources were consulted, how the two verifiers compared, and which claims are reliable or disputed. A PDF version can be downloaded (Pro/Enterprise tiers) in dark or light theme.

---

## API Endpoints

All endpoints except `/` and `/subscription/plans` require a Firebase ID token:
`Authorization: Bearer <firebase_id_token>`

| Method | Endpoint                          | Description                                            |
| ------ | --------------------------------- | ------------------------------------------------------ |
| GET    | `/`                               | Health check                                           |
| POST   | `/detect`                         | Analyse text — extract claims, verify, return results  |
| GET    | `/history`                        | Fetch the user's 50 most recent detections             |
| POST   | `/feedback`                       | Submit a rating and comment for a result               |
| GET    | `/subscription`                   | Current tier, usage, and limits for the billing period |
| GET    | `/subscription/plans`             | All tiers with pricing and feature limits              |
| POST   | `/subscription/upgrade`           | Upgrade to free / pro / enterprise                     |
| POST   | `/stripe/create-checkout-session` | Initiate a Stripe Checkout session                     |
| POST   | `/stripe/create-portal-session`   | Open the Stripe billing portal                         |
| POST   | `/stripe/webhook`                 | Handle Stripe subscription lifecycle events            |
| POST   | `/report`                         | Download a PDF verification report                     |
| GET    | `/usage/stats`                    | Daily analysis counts and character usage (30 days)    |
| GET    | `/admin/users`                    | List all users with tier and usage (admin only)        |
| POST   | `/admin/users/{uid}/tier`         | Manually set a user's tier (admin only)                |

### Example: `/detect`

**Request**

```json
{
  "prompt": "Tell me about the Eiffel Tower.",
  "generated_text": "The Eiffel Tower is located in Berlin. It was built in 1889 by Gustave Eiffel."
}
```

**Response**

```json
{
  "status": "Partially Verified",
  "score": 50.0,
  "sentences": [
    "The Eiffel Tower is located in Berlin.",
    "It was built in 1889 by Gustave Eiffel."
  ],
  "claims": [
    "The Eiffel Tower is located in Berlin.",
    "The Eiffel Tower was built in 1889 by Gustave Eiffel."
  ],
  "verification": [
    {
      "claim": "The Eiffel Tower is located in Berlin.",
      "verdict": "contradicted",
      "confidence": 0.95,
      "evidence": "The Eiffel Tower is located on the Champ de Mars in Paris, France.",
      "evidence_source": "RAG — Wikipedia / Wikidata + Gemini",
      "breakdown": [...],
      "disputed": false
    },
    {
      "claim": "The Eiffel Tower was built in 1889 by Gustave Eiffel.",
      "verdict": "supported",
      "confidence": 0.91,
      "evidence": "Construction of the Eiffel Tower was completed in 1889 under engineer Gustave Eiffel.",
      "evidence_source": "Gemini 2.5 Flash (parametric knowledge)",
      "breakdown": [...],
      "disputed": false
    }
  ],
  "report": "Verification consulted Wikipedia and Wikidata for retrieved evidence...",
  "sentence_count": 2,
  "token_count": 24,
  "message": "Backend processed the text successfully."
}
```

---

## Project Structure

```
LLM-Hallucination-Detector/
├── backend/
│   ├── main.py                  # FastAPI app — all endpoints, CORS, auth middleware
│   ├── text_processing.py       # spaCy NLP pipeline — sentences, claims, NER, triples
│   ├── verification.py          # Dual verifier — Gemini parametric + weighted aggregator
│   ├── rag.py                   # RAG verifier — search, evidence fetch, Gemini reasoning
│   ├── report_generator.py      # PDF generation (fpdf2, dark/light themes)
│   ├── subscription.py          # Tier management — limits, usage tracking
│   ├── stripe_config.py         # Stripe webhook handling and session creation
│   ├── rate_limit.py            # Semaphore rate limiting — job queue + API concurrency
│   ├── verification_types.py    # Shared TypedDict definitions
│   ├── firebase_main.py         # Firestore helpers
│   ├── requirements.txt
│   ├── .env                     # API keys (not committed)
│   └── tests/
│       ├── test_core.py         # Claim extraction and pronoun resolution
│       ├── test_text_processing.py  # Tokenisation, NER, SPO triples
│       ├── test_rag_logic.py    # Search query building, contradiction detection
│       ├── test_aggregation.py  # Weighted voting and dispute handling
│       ├── test_scoring.py      # Score and status derivation
│       └── test_edge_cases.py   # Malformed input, Unicode, disambiguation
└── frontend/
    ├── src/
    │   ├── pages/
    │   │   ├── main/            # Detection UI — input, results, PDF download
    │   │   ├── landingpage/     # Marketing landing page
    │   │   ├── histories.tsx    # Past detections
    │   │   ├── feedback.tsx     # Result ratings
    │   │   ├── pricing.tsx      # Subscription plans
    │   │   ├── about.tsx
    │   │   └── signin/ signup/  # Firebase auth pages
    │   ├── components/          # Topbar, Sidebar, ScoreGauge
    │   ├── lib/
    │   │   ├── api.ts           # Typed fetch helpers
    │   │   ├── store.ts         # Global state
    │   │   └── subscription.ts  # Tier/usage helpers
    │   ├── hooks/               # useOAuth, useSubscription
    │   ├── firebase/            # Firebase client config
    │   └── styles/              # CSS modules
    └── package.json
```

---

## Tech Stack

| Layer                   | Technology                                 | Notes                                     |
| ----------------------- | ------------------------------------------ | ----------------------------------------- |
| Frontend                | Next.js 16 · React 19 · TypeScript 5       | Pages router                              |
| Styling                 | Tailwind CSS 4 · Chakra UI 3 · CSS Modules |                                           |
| Animation               | Motion 12 · GSAP 3 · Three.js              | Landing page                              |
| Backend                 | FastAPI · Python 3.12 · Uvicorn            | Async ASGI                                |
| NLP                     | spaCy `en_core_web_sm`                     | Claim extraction, NER, dependency parse   |
| LLM Verifier            | Gemini 2.5 Flash (Google AI Studio)        | Parametric + RAG reasoning                |
| RAG Evidence            | Wikipedia REST API · Wikidata SPARQL       | Free, no quota                            |
| RAG Evidence (optional) | Google Custom Search API                   | Paid, higher accuracy                     |
| Fuzzy Matching          | rapidfuzz                                  | Keyword overlap fallback                  |
| Auth                    | Firebase Authentication                    |                                           |
| Database                | Firebase Firestore                         | Detections, feedback, usage               |
| Payments                | Stripe                                     | Checkout, billing portal, webhooks        |
| PDF Reports             | fpdf2                                      | Dark/light themes, per-verifier breakdown |
| Testing                 | pytest                                     | 6 test modules                            |

---

## Running Tests

```bash
cd backend
python -m pytest tests/ -v
```

The test suite covers claim extraction, pronoun resolution, NER, search query building, contradiction detection, weighted aggregation, score derivation, and edge cases (Unicode, malformed input).

---

## Subscription Tiers

|                     | Free  | Pro ($9/mo) | Enterprise ($29/mo) |
| ------------------- | ----- | ----------- | ------------------- |
| Analyses / month    | 3     | 100         | 10,000              |
| Max characters      | 1,000 | 10,000      | 100,000             |
| Claims per analysis | 3     | 5           | 10                  |
| PDF download        | —     | Yes         | Yes                 |

Limits are configurable via `.env` without code changes. Billing periods reset on the 1st of each month.

---

## Rate Limiting

The backend uses semaphores to prevent quota exhaustion:

- **Analysis jobs** — max 3 concurrent full pipeline runs (excess requests queue)
- **Gemini API calls** — max 4 concurrent requests; auto-retries on 429/503 with 1s backoff; 12s hard timeout per call
- **RAG evidence fetches** — Wikipedia 2s timeout, Wikidata 2.5s timeout, Google Search 2.5s timeout

## GITHUB REPO LINK

`https://github.com/George-Jaison/LLM-Hallucination-Detector`
