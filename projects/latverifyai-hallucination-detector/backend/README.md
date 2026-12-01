# Firestore Feedback Implementation

This document explains how feedback from the frontend is submitted and stored in Firebase Firestore.

## Overview

Feedback flow:

1. User fills the form on frontend feedback page.
2. Frontend calls the backend `/feedback` endpoint.
3. Backend validates payload.
4. Backend writes the feedback document into Firestore collection `feedback`.

## Frontend Integration

### Feedback form page

- File: `frontend/src/pages/feedback.tsx`
- Uses `submitFeedback(resultId, rating, comment)` when user clicks submit.
- Shows success or error message from API response.

### API helper

- File: `frontend/src/lib/api.ts`
- `submitFeedback` sends POST request to `http://127.0.0.1:8000/feedback`.
- Payload format:

```json
{
  "result_id": "string",
  "rating": 1,
  "comment": "optional"
}
```

## Backend Firestore Integration

### Firestore-enabled backend file

- File: `backend/firebase_main.py`

Key implementation points:

1. Loads environment variables with `python-dotenv`.
2. Reads Firebase key path from `FIREBASE_SERVICE_ACCOUNT`.
3. Resolves relative path against backend directory.
4. Initializes Firebase Admin SDK only once.
5. Creates Firestore client.
6. In `/feedback`:
   - Validates `result_id` and `rating`.
   - Returns `500` if Firestore is not configured.
   - Writes document to collection `feedback`.

### Data stored in Firestore

Collection: `feedback`

Document fields:

- `status` (string)
- `result_id` (string)
- `rating` (number 1-5)
- `comment` (string)

## Environment Setup

Create `backend/.env`:

```env
FIREBASE_SERVICE_ACCOUNT=llm-hallucination-45854-firebase.json
```

If the JSON file is in another location, provide correct relative or absolute path.

## Run Commands

From project root:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn firebase_main:app --reload
```

Backend URL:

- `http://127.0.0.1:8000`

## Quick Verification

1. Open frontend feedback page and submit a feedback entry.
2. Confirm API returns success message.
3. Open Firebase Console -> Firestore Database -> `feedback` collection.
4. Verify new document appears.

## Important Note

If you run `uvicorn main:app`, you will run the non-Firestore backend in `backend/main.py`.
Use `uvicorn firebase_main:app` to run the Firestore-enabled implementation.

##

to start the webhook to test
stripe listen --forward-to localhost:8000/stripe/webhook

then run then the other services
