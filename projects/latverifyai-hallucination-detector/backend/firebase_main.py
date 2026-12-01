import os

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import firebase_admin
from firebase_admin import credentials, firestore

load_dotenv()

app = FastAPI()

feedback_log = []


def init_firestore_client():
    service_account_path = os.getenv("FIREBASE_SERVICE_ACCOUNT")

    if not service_account_path:
        return None

    if not os.path.isabs(service_account_path):
        backend_dir = os.path.dirname(os.path.abspath(__file__))
        service_account_path = os.path.join(backend_dir, service_account_path)

    if not os.path.exists(service_account_path):
        return None

    if not firebase_admin._apps:
        cred = credentials.Certificate(service_account_path)
        firebase_admin.initialize_app(cred)

    return firestore.client()


firestore_client = init_firestore_client()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class DetectRequest(BaseModel):
    text: str


class FeedbackRequest(BaseModel):
    result_id: str
    rating: int
    comment: str = ""


@app.get("/")
def read_root():
    return {"message": "Backend is running"}


@app.post("/detect")
def detect_text(request: DetectRequest):
    return {
        "status": "success",
        "received_text": request.text,
        "message": "Backend received the text successfully."
    }


@app.post("/feedback")
def submit_feedback(request: FeedbackRequest):
    if not request.result_id.strip():
        raise HTTPException(status_code=400, detail="result_id is required.")

    if request.rating < 1 or request.rating > 5:
        raise HTTPException(status_code=400, detail="Rating must be between 1 and 5.")

    if firestore_client is None:
        raise HTTPException(
            status_code=500,
            detail="Firestore is not configured on the backend server.",
        )

    feedback_item = {
        "status": "received",
        "result_id": request.result_id.strip(),
        "rating": request.rating,
        "comment": request.comment.strip(),
    }

    try:
        firestore_client.collection("feedback").add(feedback_item)
    except Exception as error:
        raise HTTPException(status_code=500, detail="Failed to store feedback.") from error

    feedback_log.append(feedback_item)
    return feedback_item