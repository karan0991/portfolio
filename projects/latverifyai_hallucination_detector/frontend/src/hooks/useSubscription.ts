/**
 * useSubscription — React hook for subscription state.
 * Fetches the user's tier, usage, and limits from the backend.
 */

import { useState, useEffect, useCallback } from "react";
import {
  getSubscription,
  SubscriptionInfo,
  SubscriptionTier,
  TierLimits,
} from "@/lib/subscription";

interface UseSubscriptionResult {
  tier: SubscriptionTier;
  usage: number;
  limits: TierLimits;
  periodStart: string | null;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  isAdmin: boolean;
}

const DEFAULT_LIMITS: TierLimits = {
  max_chars: 1000,
  max_analyses: 3,
  max_claims: 3,
  can_download_report: false,
};

export function useSubscription(): UseSubscriptionResult {
  const [tier, setTier] = useState<SubscriptionTier>("free");
  const [usage, setUsage] = useState(0);
  const [limits, setLimits] = useState<TierLimits>(DEFAULT_LIMITS);
  const [periodStart, setPeriodStart] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const fetchSubscription = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data: SubscriptionInfo = await getSubscription();
      setTier(data.tier);
      setUsage(data.analyses_this_month);
      setLimits(data.limits);
      setPeriodStart(data.period_start);
      setIsAdmin(!!data.is_admin);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load subscription.");
      // Keep defaults on error
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSubscription();
  }, [fetchSubscription]);

  return {
    tier,
    usage,
    limits,
    periodStart,
    isLoading,
    error,
    refresh: fetchSubscription,
    isAdmin,
  };
}
