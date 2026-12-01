import asyncio
import os
import random
from datetime import datetime, timedelta
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Header, Response, Request
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
import firebase_admin
from firebase_admin import credentials, firestore, auth as firebase_auth

load_dotenv()

from text_processing import process_text
from verification import verify_claims, _generate_report
from rate_limit import VERIFY_JOB_SEM
from report_generator import generate_pdf
from subscription import (
    check_limits,
    check_download_permission,
    increment_usage,
    get_user_subscription,
    get_tier_limits,
    get_all_tiers_config,
    upgrade_user_tier,
)
import stripe
from stripe_config import STRIPE_PRICE_MAP, STRIPE_WEBHOOK_SECRET

app = FastAPI()

feedback_log = []
history_log = []


def generate_result_id() -> str:
    return str(random.randint(10000000, 99999999))


def init_firestore_client():
    if firebase_admin._apps:
        return firestore.client()

    # Prefer inline JSON (for Railway/Render/cloud deployments)
    service_account_json = os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON")
    if service_account_json:
        try:
            import json as _json
            cred = credentials.Certificate(_json.loads(service_account_json))
            firebase_admin.initialize_app(cred)
            return firestore.client()
        except Exception as e:
            print(f"[Firebase] Failed to init from JSON env var: {e}")
            return None

    # Fallback: path to a local JSON file (for local dev)
    service_account_path = os.getenv("FIREBASE_SERVICE_ACCOUNT")
    if not service_account_path:
        return None

    if not os.path.isabs(service_account_path):
        backend_dir = os.path.dirname(os.path.abspath(__file__))
        service_account_path = os.path.join(backend_dir, service_account_path)

    if not os.path.exists(service_account_path):
        return None

    cred = credentials.Certificate(service_account_path)
    firebase_admin.initialize_app(cred)
    return firestore.client()


firestore_client = init_firestore_client()

_frontend_url = os.getenv("FRONTEND_URL", "")
_cors_origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
if _frontend_url:
    _cors_origins.append(_frontend_url)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class DetectRequest(BaseModel):
    prompt: str
    generated_text: str


class FeedbackRequest(BaseModel):
    feedback_type: str = ""
    result_id: Optional[str] = None
    rating: int
    comment: str = ""


class ReportRequest(BaseModel):
    prompt: str
    generated_text: str
    score: float
    status: str
    verification: list[dict]
    report: str
    sentence_count: int
    token_count: int
    claims: list[str]
    result_id: Optional[str] = None
    theme: str = "dark"


class UpgradeRequest(BaseModel):
    tier: str


class ChangeTierRequest(BaseModel):
    tier: str


def get_request_uid(authorization: Optional[str] = Header(default=None)) -> str:
    if not authorization:
        raise HTTPException(status_code=401, detail="Authorization token is required.")

    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise HTTPException(status_code=401, detail="Authorization token must use Bearer format.")

    try:
        decoded_token = firebase_auth.verify_id_token(token.strip())
    except Exception as error:
        raise HTTPException(status_code=401, detail="Invalid or expired Firebase token.") from error

    uid = decoded_token.get("uid")
    if not uid:
        raise HTTPException(status_code=401, detail="Firebase token is missing a user id.")

    return uid


def check_admin(uid: str) -> None:
    admin_uids = [u.strip() for u in os.getenv("ADMIN_UIDS", "").split(",") if u.strip()]
    if uid not in admin_uids:
        raise HTTPException(status_code=403, detail="Access denied. You do not have admin permissions.")



@app.get("/")
def read_root():
    return {"message": "Backend is running"}


@app.post("/detect")
async def detect_text(request: DetectRequest, authorization: Optional[str] = Header(default=None)):
    uid = get_request_uid(authorization)
    prompt = request.prompt.strip()
    generated_text = request.generated_text.strip()

    if not generated_text:
        raise HTTPException(status_code=400, detail="Generated text cannot be empty.")

    # ── Subscription limit checks ──
    if firestore_client is not None:
        sub = check_limits(uid, generated_text, firestore_client)
        tier = sub.get("tier", "free")
        tier_limits = get_tier_limits(tier)
        max_claims = tier_limits["max_claims"]
    else:
        max_claims = 5  # fallback when Firestore is unavailable

    processed = process_text(generated_text)

    try:
        await asyncio.wait_for(VERIFY_JOB_SEM.acquire(), timeout=30.0)
    except asyncio.TimeoutError:
        raise HTTPException(
            status_code=503,
            detail="Server is busy — please try again in a moment.",
        )
    try:
        claims_to_verify = processed["structured_claims"][:max_claims]
        verification = await asyncio.wait_for(
            verify_claims(claims_to_verify, prompt, generated_text),
            timeout=30.0,
        )
    except asyncio.TimeoutError:
        raise HTTPException(
            status_code=503,
            detail="Analysis timed out — the AI APIs are under heavy load. Please try again.",
        )
    finally:
        VERIFY_JOB_SEM.release()

    verified_claim_texts = [c["claim"] for c in claims_to_verify]

    result_item = {
        "uid": uid,
        "prompt": prompt,
        "generated_text": generated_text,
        "cleaned_text": generated_text,
        "sentences": processed["sentences"],
        "tokens": processed["tokens"],
        "filtered_tokens": processed["filtered_tokens"],
        "claims": verified_claim_texts,
        "structured_claims": claims_to_verify,
        "triples": processed["triples"],
        "sentence_count": processed["sentence_count"],
        "token_count": processed["token_count"],
        "verification": verification["per_claim"],
        "score": verification["score"],
        "status": verification["status"],
        "corrected_output": verification["corrected_output"],
        "report": verification.get("report", ""), 
        "created_at": datetime.now().isoformat(),
    }

    result_id = generate_result_id()

    history_log.insert(0, {
        "id": result_id,
        **result_item
    })

    firestore_doc_id = None
    if firestore_client is not None:
        try:
            detection_ref = firestore_client.collection("detections").document(result_id)
            while detection_ref.get().exists:
                result_id = generate_result_id()
                detection_ref = firestore_client.collection("detections").document(result_id)

            detection_ref.set(result_item)
            firestore_doc_id = result_id

            # ── Increment usage counter after successful analysis ──
            increment_usage(uid, firestore_client)
        except Exception as error:
            raise HTTPException(
                status_code=500,
                detail=f"Failed to store detection result: {error}"
            ) from error

    return {
        "status": verification["status"],
        "firestore_id": firestore_doc_id,
        "received_text": generated_text,
        "cleaned_text": generated_text,
        "sentences": processed["sentences"],
        "tokens": processed["tokens"],
        "filtered_tokens": processed["filtered_tokens"],
        "claims": verified_claim_texts,
        "structured_claims": claims_to_verify,
        "triples": processed["triples"],
        "sentence_count": processed["sentence_count"],
        "token_count": processed["token_count"],
        "verification": verification["per_claim"],
        "score": verification["score"],
        "corrected_output": verification["corrected_output"],
        "report": verification["report"],
        "message": "Backend processed the text successfully.",
    }


@app.post("/report")
async def download_report(request: ReportRequest, authorization: Optional[str] = Header(default=None)):
    uid = get_request_uid(authorization)

    # ── Check if tier allows PDF downloads ──
    if firestore_client is not None:
        check_download_permission(uid, firestore_client)

    report_text = request.report or await _generate_report(
        request.verification, request.generated_text, request.score, request.status
    )
    pdf_bytes = generate_pdf({
        "prompt": request.prompt,
        "generated_text": request.generated_text,
        "score": request.score,
        "status": request.status,
        "verification": request.verification,
        "report": report_text,
        "sentence_count": request.sentence_count,
        "token_count": request.token_count,
        "claims": request.claims,
        "result_id": request.result_id,
    }, theme=request.theme)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=verification-report.pdf"},
    )


@app.get("/history")
def get_history(authorization: Optional[str] = Header(default=None)):
    uid = get_request_uid(authorization)

    if firestore_client is not None:
        try:
            docs = firestore_client.collection("detections").where("uid", "==", uid).stream()
            history_items = [{"id": doc.id, **doc.to_dict()} for doc in docs]
            history_items.sort(key=lambda item: item.get("created_at", ""), reverse=True)
            return history_items[:50]
        except Exception:
            pass

    return [item for item in history_log if item.get("uid") == uid]


@app.post("/feedback")
def submit_feedback(request: FeedbackRequest, authorization: Optional[str] = Header(default=None)):
    uid = get_request_uid(authorization)

    feedback_type = request.feedback_type.strip()
    result_id = request.result_id.strip() if request.result_id else ""

    if feedback_type.lower() == "result" and not result_id:
        raise HTTPException(status_code=400, detail="result_id is required for Result Feedback.")

    if request.rating < 1 or request.rating > 5:
        raise HTTPException(status_code=400, detail="Rating must be between 1 and 5.")

    feedback_item = {
        "uid": uid,
        "status": "received",
        "feedback_type": feedback_type,
        "result_id": result_id,
        "rating": request.rating,
        "comment": request.comment.strip(),
        "created_at": datetime.now().isoformat(),
        
    }

    if firestore_client is not None and result_id:
        try:
            result_doc = firestore_client.collection("detections").document(result_id).get()
            if not result_doc.exists:
                raise HTTPException(status_code=404, detail="Result not found.")

            result_data = result_doc.to_dict() or {}
            if result_data.get("uid") != uid:
                raise HTTPException(status_code=403, detail="You can only submit feedback for your own results.")

            firestore_client.collection("feedback").add(feedback_item)
        except Exception as error:
            if isinstance(error, HTTPException):
                raise error
            raise HTTPException(status_code=500, detail="Failed to store feedback.") from error
    elif firestore_client is not None:
        try:
            firestore_client.collection("feedback").add(feedback_item)
        except Exception as error:
            raise HTTPException(status_code=500, detail="Failed to store feedback.") from error

    feedback_log.append(feedback_item)
    return feedback_item


# ── Subscription Endpoints ─────────────────────────────────────────────────────

@app.get("/subscription")
def get_subscription(authorization: Optional[str] = Header(default=None)):
    """Return the current user's subscription info + tier limits."""
    uid = get_request_uid(authorization)

    if firestore_client is None:
        raise HTTPException(status_code=503, detail="Firestore is not configured.")

    sub = get_user_subscription(uid, firestore_client)
    tier = sub.get("tier", "free")
    limits = get_tier_limits(tier)

    admin_uids = [u.strip() for u in os.getenv("ADMIN_UIDS", "").split(",") if u.strip()]
    is_admin = uid in admin_uids

    return {
        "tier": tier,
        "analyses_this_month": sub.get("analyses_this_month", 0),
        "period_start": sub.get("period_start"),
        "upgraded_at": sub.get("upgraded_at"),
        "limits": limits,
        "is_admin": is_admin,
    }


# ── Admin Dashboard Endpoints ──────────────────────────────────────────────────

@app.get("/admin/users")
def get_admin_users(authorization: Optional[str] = Header(default=None)):
    """Return all users from user_subscriptions collection with tier, usage, and profile info."""
    uid = get_request_uid(authorization)
    check_admin(uid)

    if firestore_client is None:
        raise HTTPException(status_code=503, detail="Firestore is not configured.")

    try:
        docs = firestore_client.collection("user_subscriptions").stream()
        users_data = []
        uids = []
        for doc in docs:
            data = doc.to_dict()
            data["uid"] = doc.id
            users_data.append(data)
            uids.append(doc.id)

        # Retrieve user email/display name profiles from Firebase Auth in batches
        user_records_map = {}
        if uids:
            try:
                identifiers = [firebase_auth.UidIdentifier(u) for u in uids]
                for i in range(0, len(identifiers), 100):
                    batch = identifiers[i : i + 100]
                    result = firebase_auth.get_users(batch)
                    for user in result.users:
                        user_records_map[user.uid] = {
                            "email": user.email or "N/A",
                            "display_name": user.display_name or "N/A",
                        }
            except Exception as auth_err:
                print(f"[Admin] Failed to fetch users from Firebase Auth: {auth_err}")

        # Merge Firebase Auth profiles with Firestore subscription details
        for user_data in users_data:
            auth_info = user_records_map.get(user_data["uid"], {})
            user_data["email"] = auth_info.get("email", "N/A")
            user_data["display_name"] = auth_info.get("display_name", "N/A")

        return users_data
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Failed to fetch admin users: {error}")


@app.post("/admin/users/{target_uid}/tier")
def change_user_tier(
    target_uid: str,
    request: ChangeTierRequest,
    authorization: Optional[str] = Header(default=None),
):
    """Manually change a user's subscription tier."""
    uid = get_request_uid(authorization)
    check_admin(uid)

    if firestore_client is None:
        raise HTTPException(status_code=503, detail="Firestore is not configured.")

    try:
        updated = upgrade_user_tier(target_uid, request.tier, firestore_client)
        return {
            "message": f"Successfully updated user {target_uid} to {request.tier}.",
            "uid": target_uid,
            "tier": updated.get("tier"),
        }
    except Exception as error:
        if isinstance(error, HTTPException):
            raise error
        raise HTTPException(status_code=500, detail=f"Failed to change user tier: {error}")



@app.get("/subscription/plans")
def get_plans():
    """Return all available plans with their limits and prices. No auth required."""
    return get_all_tiers_config()


@app.post("/subscription/upgrade")
def upgrade_subscription(
    request: UpgradeRequest,
    authorization: Optional[str] = Header(default=None),
):
    """Mock upgrade — sets the user's tier in Firestore."""
    uid = get_request_uid(authorization)

    if firestore_client is None:
        raise HTTPException(status_code=503, detail="Firestore is not configured.")

    if request.tier in ("pro", "enterprise"):
        return {
            "action": "stripe_checkout",
            "message": "Redirecting to payment...",
            "tier": request.tier
        }

    updated = upgrade_user_tier(uid, request.tier, firestore_client)
    limits = get_tier_limits(request.tier)

    return {
        "message": f"Successfully upgraded to {request.tier.capitalize()} plan.",
        "tier": updated.get("tier"),
        "limits": limits,
    }


@app.get("/usage/stats")
def get_usage_stats(authorization: Optional[str] = Header(default=None)):
    """
    Return daily analysis usage breakdown for the last 30 days,
    along with character usage statistics for the user.
    """
    uid = get_request_uid(authorization)

    # 1. Fetch detections
    detections = []
    if firestore_client is not None:
        try:
            docs = firestore_client.collection("detections").where("uid", "==", uid).stream()
            detections = [doc.to_dict() for doc in docs]
        except Exception as e:
            print(f"Error fetching detections for stats: {e}")
    else:
        detections = [item for item in history_log if item.get("uid") == uid]

    # 2. Compute stats over the last 30 days
    now = datetime.now()
    date_format = "%Y-%m-%d"
    daily_counts = {}
    
    # Pre-populate all last 30 days with 0 counts
    last_30_days = []
    for i in range(29, -1, -1):
        day = now - timedelta(days=i)
        day_str = day.strftime(date_format)
        last_30_days.append(day_str)
        daily_counts[day_str] = 0

    total_chars = 0
    char_counts = []

    for det in detections:
        created_at_str = det.get("created_at")
        if not created_at_str:
            continue
        try:
            det_date = created_at_str[:10]
            if det_date in daily_counts:
                daily_counts[det_date] += 1
            
            # Count character usage
            gen_text = det.get("generated_text", "")
            char_len = len(gen_text)
            char_counts.append(char_len)
            total_chars += char_len
        except Exception:
            pass

    avg_chars = sum(char_counts) / len(char_counts) if char_counts else 0.0

    # Format daily_usage as a list sorted chronologically
    daily_usage = [{"date": d, "count": daily_counts[d]} for d in last_30_days]

    return {
        "daily_usage": daily_usage,
        "avg_chars": round(avg_chars, 1),
        "total_analyses_30d": sum(daily_counts.values()),
        "total_chars_30d": total_chars
    }

# ── Stripe Endpoints ───────────────────────────────────────────────────────────

class CheckoutSessionRequest(BaseModel):
    tier: str

@app.post("/stripe/create-checkout-session")
def create_checkout_session(
    request: CheckoutSessionRequest,
    authorization: Optional[str] = Header(default=None)
):
    uid = get_request_uid(authorization)
    tier = request.tier

    if tier == "free":
        raise HTTPException(status_code=400, detail="Cannot create checkout session for free tier.")
    
    if tier not in STRIPE_PRICE_MAP:
        raise HTTPException(status_code=400, detail="Invalid tier.")

    if firestore_client is None:
        raise HTTPException(status_code=503, detail="Firestore is not configured.")

    sub = get_user_subscription(uid, firestore_client)
    if sub.get("tier") == tier:
        raise HTTPException(status_code=400, detail="You are already on this tier.")

    customer_id = sub.get("stripe_customer_id")
    if not customer_id:
        customer = stripe.Customer.create(metadata={"firebase_uid": uid})
        customer_id = customer.id
        firestore_client.collection("user_subscriptions").document(uid).update({
            "stripe_customer_id": customer_id
        })

    try:
        frontend_url_for_stripe = _frontend_url or "http://localhost:3000"
        session = stripe.checkout.Session.create(
            mode="subscription",
            customer=customer_id,
            line_items=[{"price": STRIPE_PRICE_MAP[tier], "quantity": 1}],
            success_url=f"{frontend_url_for_stripe}/pricing?session_id={{CHECKOUT_SESSION_ID}}&success=true",
            cancel_url=f"{frontend_url_for_stripe}/pricing?canceled=true",
            metadata={"firebase_uid": uid, "tier": tier},
            subscription_data={"metadata": {"firebase_uid": uid, "tier": tier}}
        )
        return {"checkout_url": session.url}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/stripe/create-portal-session")
def create_portal_session(authorization: Optional[str] = Header(default=None)):
    uid = get_request_uid(authorization)
    if firestore_client is None:
        raise HTTPException(status_code=503, detail="Firestore is not configured.")

    sub = get_user_subscription(uid, firestore_client)
    customer_id = sub.get("stripe_customer_id")

    try:
        if not customer_id:
            customer = stripe.Customer.create(metadata={"firebase_uid": uid})
            customer_id = customer.id
            firestore_client.collection("subscriptions").document(uid).set(
                {"stripe_customer_id": customer_id}, merge=True
            )

        frontend_url_for_stripe = _frontend_url or "http://localhost:3000"
        session = stripe.billing_portal.Session.create(
            customer=customer_id,
            return_url=f"{frontend_url_for_stripe}/pricing"
        )
        return {"portal_url": session.url}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/stripe/webhook")
async def stripe_webhook(request: Request):
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")

    def _as_dict(value):
        if value is None:
            return {}
        if isinstance(value, dict):
            return value
        try:
            to_dict_recursive = getattr(value, "to_dict_recursive", None)
            if callable(to_dict_recursive):
                return to_dict_recursive()
            to_dict = getattr(value, "to_dict", None)
            if callable(to_dict):
                return to_dict()
            return dict(value)
        except Exception:
            return {}

    if not sig_header or not STRIPE_WEBHOOK_SECRET:
        raise HTTPException(status_code=400, detail="Missing signature or secret.")

    try:
        event = stripe.Webhook.construct_event(
            payload, sig_header, STRIPE_WEBHOOK_SECRET
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail="Invalid payload")
    except stripe.error.SignatureVerificationError as e:
        raise HTTPException(status_code=400, detail="Invalid signature")

    if event["type"] == "checkout.session.completed":
        session = _as_dict(event["data"]["object"])
        metadata = _as_dict(session.get("metadata"))
        uid = metadata.get("firebase_uid")
        tier = metadata.get("tier")
        subscription_id = session.get("subscription")
        customer_id = session.get("customer")
        
        if uid and tier and firestore_client:
            upgrade_user_tier(uid, tier, firestore_client, stripe_subscription_id=subscription_id, stripe_customer_id=customer_id)

    elif event["type"] == "customer.subscription.updated":
        subscription = _as_dict(event["data"]["object"])
        metadata = _as_dict(subscription.get("metadata"))
        uid = metadata.get("firebase_uid")
        status = subscription.get("status")
        tier = metadata.get("tier")
        
        if uid and firestore_client:
            if status == "active" and tier:
                upgrade_user_tier(uid, tier, firestore_client, stripe_subscription_id=subscription.get("id"), stripe_customer_id=subscription.get("customer"))
            elif status in ("canceled", "unpaid", "past_due"):
                upgrade_user_tier(uid, "free", firestore_client)

    elif event["type"] == "customer.subscription.deleted":
        subscription = _as_dict(event["data"]["object"])
        metadata = _as_dict(subscription.get("metadata"))
        uid = metadata.get("firebase_uid")
        
        if uid and firestore_client:
            upgrade_user_tier(uid, "free", firestore_client)

    return {"status": "ok"}
