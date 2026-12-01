/**
 * Subscription API client — fetches tier data from backend.
 * All limits come from the backend (which reads them from .env).
 */

import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/firebase/config";

const BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:8000";

// ── Types ────────────────────────────────────────────────────────────────────

export type SubscriptionTier = "free" | "pro" | "enterprise";

export type TierLimits = {
  max_chars: number;
  max_analyses: number;
  max_claims: number;
  can_download_report: boolean;
};

export type SubscriptionInfo = {
  tier: SubscriptionTier;
  analyses_this_month: number;
  period_start: string;
  upgraded_at: string | null;
  limits: TierLimits;
  is_admin?: boolean;
};

export type AdminUser = {
  uid: string;
  email: string;
  display_name: string;
  tier: SubscriptionTier;
  analyses_this_month: number;
  period_start: string;
  upgraded_at: string | null;
  created_at: string;
};

export type PlanConfig = {
  tier: SubscriptionTier;
  price: number;
  max_chars: number;
  max_analyses: number;
  max_claims: number;
  can_download_report: boolean;
};

export type TierLimitError = {
  error: "char_limit_exceeded" | "analysis_limit_exceeded" | "download_not_allowed";
  message: string;
  tier: SubscriptionTier;
  limit?: number;
  current?: number;
};

// ── Helpers ──────────────────────────────────────────────────────────────────

async function getAuthToken(): Promise<string> {
  const currentUser = auth.currentUser;
  if (currentUser) {
    return currentUser.getIdToken();
  }

  return new Promise<string>((resolve, reject) => {
    const unsubscribe = onAuthStateChanged(
      auth,
      async (user) => {
        unsubscribe();
        if (!user) {
          reject(new Error("You must be signed in."));
          return;
        }
        try {
          resolve(await user.getIdToken());
        } catch (error) {
          reject(error);
        }
      },
      reject,
    );
  });
}

// ── API Functions ────────────────────────────────────────────────────────────

/**
 * Get the current user's subscription info (authed).
 */
export async function getSubscription(): Promise<SubscriptionInfo> {
  const token = await getAuthToken();
  const res = await fetch(`${BASE_URL}/subscription`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? "Failed to fetch subscription.");
  }

  return res.json();
}

/**
 * Get all available plans with limits/prices (no auth needed).
 */
export async function getPlans(): Promise<PlanConfig[]> {
  const res = await fetch(`${BASE_URL}/subscription/plans`);

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? "Failed to fetch plans.");
  }

  return res.json();
}

/**
 * Mock upgrade — sets the user's tier in Firestore.
 */
export async function upgradePlan(
  tier: SubscriptionTier,
): Promise<{ message: string; tier: string; limits: TierLimits }> {
  const token = await getAuthToken();
  const res = await fetch(`${BASE_URL}/subscription/upgrade`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ tier }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? "Failed to upgrade plan.");
  }

  return res.json();
}

/**
 * Fetch all users from Firestore via admin API (authed).
 */
export async function createCheckoutSession(tier: SubscriptionTier): Promise<{ checkout_url: string }> {
  const token = await getAuthToken();
  const res = await fetch(`${BASE_URL}/stripe/create-checkout-session`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ tier }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? "Failed to create checkout session.");
  }

  return res.json();
}

/**
 * Create a Stripe Customer Portal session.
 */
export async function createPortalSession(): Promise<{ portal_url: string }> {
  const token = await getAuthToken();
  const res = await fetch(`${BASE_URL}/stripe/create-portal-session`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? "Failed to create portal session.");
  }

  return res.json();
}

/**
 * Fetch all users from Firestore via admin API (authed).
 */
export async function getAdminUsers(): Promise<AdminUser[]> {
  const token = await getAuthToken();
  const res = await fetch(`${BASE_URL}/admin/users`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? "Failed to fetch admin users.");
  }

  return res.json();
}

/**
 * Manually set a user's subscription tier.
 */
export async function changeUserTier(
  uid: string,
  tier: SubscriptionTier,
): Promise<{ message: string; uid: string; tier: string }> {
  const token = await getAuthToken();
  const res = await fetch(`${BASE_URL}/admin/users/${uid}/tier`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ tier }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? "Failed to update user tier.");
  }

  return res.json();
}

/**
 * Check if a fetch error is a tier limit error (403).
 */
export function isTierLimitError(error: unknown): error is { detail: TierLimitError } {
  if (typeof error !== "object" || error === null) return false;
  const err = error as Record<string, unknown>;
  if (typeof err.detail !== "object" || err.detail === null) return false;
  const detail = err.detail as Record<string, unknown>;
  return (
    detail.error === "char_limit_exceeded" ||
    detail.error === "analysis_limit_exceeded" ||
    detail.error === "download_not_allowed"
  );
}
