"""
Subscription tier management

All tier limits are read from environment variables at startup.
Edit backend/.env to change limits without touching code.
"""

import os
from datetime import datetime, timezone
from typing import Optional

from fastapi import HTTPException


# ─── Tier Limits (loaded from .env) ────────────────────────────────────────────

def _bool_env(key: str, default: str = "false") -> bool:
    return os.getenv(key, default).strip().lower() in ("true", "1", "yes")


TIER_LIMITS = {
    "free": {
        "max_chars": int(os.getenv("FREE_CHAR_LIMIT", "1000")),
        "max_analyses": int(os.getenv("FREE_ANALYSES_LIMIT", "3")),
        "max_claims": int(os.getenv("FREE_CLAIMS_LIMIT", "3")),
        "can_download_report": _bool_env("FREE_CAN_DOWNLOAD_REPORT", "false"),
    },
    "pro": {
        "max_chars": int(os.getenv("PRO_CHAR_LIMIT", "10000")),
        "max_analyses": int(os.getenv("PRO_ANALYSES_LIMIT", "100")),
        "max_claims": int(os.getenv("PRO_CLAIMS_LIMIT", "5")),
        "can_download_report": _bool_env("PRO_CAN_DOWNLOAD_REPORT", "true"),
    },
    "enterprise": {
        "max_chars": int(os.getenv("ENTERPRISE_CHAR_LIMIT", "100000")),
        "max_analyses": int(os.getenv("ENTERPRISE_ANALYSES_LIMIT", "10000")),
        "max_claims": int(os.getenv("ENTERPRISE_CLAIMS_LIMIT", "10")),
        "can_download_report": _bool_env("ENTERPRISE_CAN_DOWNLOAD_REPORT", "true"),
    },
}

TIER_PRICES = {
    "free": 0,
    "pro": int(os.getenv("PRO_PRICE", "9")),
    "enterprise": int(os.getenv("ENTERPRISE_PRICE", "29")),
}

VALID_TIERS = set(TIER_LIMITS.keys())


# ─── Helpers ───────────────────────────────────────────────────────────────────

def _current_period_start() -> str:
    """Return an ISO timestamp for the 1st of the current UTC month."""
    now = datetime.now(timezone.utc)
    return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0).isoformat()


def _is_new_period(period_start: str) -> bool:
    """Check if the stored period_start is from a previous month."""
    try:
        stored = datetime.fromisoformat(period_start)
        now = datetime.now(timezone.utc)
        return stored.year < now.year or stored.month < now.month
    except (ValueError, TypeError):
        return True


# ─── Public API ────────────────────────────────────────────────────────────────

def get_tier_limits(tier: str) -> dict:
    """Return the limits dict for a given tier."""
    return TIER_LIMITS.get(tier, TIER_LIMITS["free"])


def get_all_tiers_config() -> list[dict]:
    """
    Return every tier's config for the Pricing page.
    Frontend fetches this from GET /subscription/plans.
    """
    result = []
    for tier_name in ("free", "pro", "enterprise"):
        limits = TIER_LIMITS[tier_name]
        result.append({
            "tier": tier_name,
            "price": TIER_PRICES[tier_name],
            "max_chars": limits["max_chars"],
            "max_analyses": limits["max_analyses"],
            "max_claims": limits["max_claims"],
            "can_download_report": limits["can_download_report"],
        })
    return result


def get_user_subscription(uid: str, db) -> dict:
    """
    Fetch the user's subscription doc from Firestore.
    Auto-creates a free-tier doc if one doesn't exist.
    Auto-resets usage if we're in a new billing period.
    """
    doc_ref = db.collection("user_subscriptions").document(uid)
    doc = doc_ref.get()

    if not doc.exists:
        new_sub = {
            "tier": "free",
            "analyses_this_month": 0,
            "period_start": _current_period_start(),
            "upgraded_at": None,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        doc_ref.set(new_sub)
        return new_sub

    data = doc.to_dict()

    # Auto-reset monthly usage if we've rolled into a new month
    if _is_new_period(data.get("period_start", "")):
        doc_ref.update({
            "analyses_this_month": 0,
            "period_start": _current_period_start(),
        })
        data["analyses_this_month"] = 0
        data["period_start"] = _current_period_start()

    return data


def increment_usage(uid: str, db) -> None:
    """Atomically increment the monthly analysis counter."""
    from google.cloud.firestore_v1 import Increment

    doc_ref = db.collection("user_subscriptions").document(uid)
    doc = doc_ref.get()

    if not doc.exists:
        # Auto-create if somehow missing
        doc_ref.set({
            "tier": "free",
            "analyses_this_month": 1,
            "period_start": _current_period_start(),
            "upgraded_at": None,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        return

    doc_ref.update({"analyses_this_month": Increment(1)})


def check_limits(uid: str, input_text: str, db) -> dict:
    """
    Validate the user's input against their tier limits.
    Returns the subscription data if checks pass.
    Raises HTTPException(403) with a clear message if any limit is exceeded.
    """
    sub = get_user_subscription(uid, db)
    tier = sub.get("tier", "free")
    limits = get_tier_limits(tier)

    # Check character limit
    char_count = len(input_text)
    max_chars = limits["max_chars"]
    if char_count > max_chars:
        raise HTTPException(
            status_code=403,
            detail={
                "error": "char_limit_exceeded",
                "message": f"Your {tier.capitalize()} plan allows up to {max_chars:,} characters. "
                           f"You entered {char_count:,}. Please upgrade your plan or shorten your text.",
                "tier": tier,
                "limit": max_chars,
                "current": char_count,
            },
        )

    # Check monthly analysis limit
    used = sub.get("analyses_this_month", 0)
    max_analyses = limits["max_analyses"]
    if used >= max_analyses:
        raise HTTPException(
            status_code=403,
            detail={
                "error": "analysis_limit_exceeded",
                "message": f"Your {tier.capitalize()} plan allows {max_analyses:,} analyses per month. "
                           f"You've used {used}. Please upgrade your plan.",
                "tier": tier,
                "limit": max_analyses,
                "current": used,
            },
        )

    return sub


def check_download_permission(uid: str, db) -> dict:
    """
    Check if the user's tier allows PDF report downloads.
    Returns the subscription data if allowed.
    Raises HTTPException(403) if not.
    """
    sub = get_user_subscription(uid, db)
    tier = sub.get("tier", "free")
    limits = get_tier_limits(tier)

    if not limits["can_download_report"]:
        raise HTTPException(
            status_code=403,
            detail={
                "error": "download_not_allowed",
                "message": f"PDF report downloads are not available on the {tier.capitalize()} plan. "
                           f"Upgrade to Pro or Enterprise to download reports.",
                "tier": tier,
            },
        )

    return sub


def upgrade_user_tier(uid: str, new_tier: str, db, stripe_subscription_id: Optional[str] = None, stripe_customer_id: Optional[str] = None) -> dict:
    """
    Mock upgrade — sets the user's tier in Firestore.
    In production this would be called by a Stripe webhook.
    """
    if new_tier not in VALID_TIERS:
        raise HTTPException(status_code=400, detail=f"Invalid tier: {new_tier}")

    doc_ref = db.collection("user_subscriptions").document(uid)
    doc = doc_ref.get()

    now = datetime.now(timezone.utc).isoformat()
    
    updates = {
        "tier": new_tier,
        "upgraded_at": now,
    }
    if stripe_subscription_id:
        updates["stripe_subscription_id"] = stripe_subscription_id
    if stripe_customer_id:
        updates["stripe_customer_id"] = stripe_customer_id

    if not doc.exists:
        new_sub = {
            "analyses_this_month": 0,
            "period_start": _current_period_start(),
            "created_at": now,
            **updates
        }
        doc_ref.set(new_sub)
        return new_sub

    doc_ref.update(updates)

    updated = doc_ref.get().to_dict()
    return updated
