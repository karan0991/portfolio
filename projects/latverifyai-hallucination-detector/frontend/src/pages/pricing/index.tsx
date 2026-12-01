import { useState, useEffect } from "react";
import Head from "next/head";
import Topbar from "@/components/topbar";
import Sidebar from "@/components/sidebar";
import styles from "@/styles/pricing.module.css";
import { useSubscription } from "@/hooks/useSubscription";
import {
  getPlans,
  upgradePlan,
  createCheckoutSession,
  createPortalSession,
  PlanConfig,
  SubscriptionTier,
} from "@/lib/subscription";
import { Check, X, Star } from "lucide-react";
import { useRouter } from "next/router";
import { useCurrency } from "@/contexts/CurrencyContext";

const TIER_DESCRIPTIONS: Record<string, string> = {
  free: "Get started with basic hallucination detection.",
  pro: "For power users who need deeper analysis.",
  enterprise: "Maximum capacity for teams and production use.",
};

const TIER_ORDER: SubscriptionTier[] = ["free", "pro", "enterprise"];

function formatNumber(n: number): string {
  if (n >= 100000) return "Unlimited";
  return n.toLocaleString();
}

export default function PricingPage() {
  const { tier: currentTier, isLoading: subLoading, refresh } = useSubscription();
  const [plans, setPlans] = useState<PlanConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [upgrading, setUpgrading] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState("");
  const router = useRouter();
  const { formatPrice } = useCurrency();

  useEffect(() => {
    if (router.query.success === 'true') {
      setSuccessMsg("Subscription activated!");
      refresh();
      const newQuery = { ...router.query };
      delete newQuery.success;
      delete newQuery.session_id;
      router.replace({ pathname: router.pathname, query: newQuery }, undefined, { shallow: true });
      setTimeout(() => setSuccessMsg(""), 4000);
    } else if (router.query.canceled === 'true') {
      setError("Payment canceled.");
      const newQuery = { ...router.query };
      delete newQuery.canceled;
      router.replace({ pathname: router.pathname, query: newQuery }, undefined, { shallow: true });
    }
  }, [router.query.success, router.query.canceled, refresh, router]);

  useEffect(() => {
    getPlans()
      .then((data) => {
        setPlans(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  const handleUpgrade = async (tier: SubscriptionTier) => {
    if (tier === currentTier) return;
    setUpgrading(tier);
    setError("");
    try {
      if (tier === "free") {
        const result = await upgradePlan(tier);
        setSuccessMsg(result.message);
        await refresh();
        setTimeout(() => setSuccessMsg(""), 3000);
        setUpgrading(null);
      } else {
        const result = await createCheckoutSession(tier);
        window.location.href = result.checkout_url;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upgrade failed.");
      setUpgrading(null);
    }
  };

  const handleManage = async () => {
    setUpgrading("manage");
    try {
      const result = await createPortalSession();
      window.location.href = result.portal_url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Portal session failed.");
      setUpgrading(null);
    }
  };

  const getCardClass = (tier: string) => {
    const classes = [styles.card];
    if (tier === "pro") classes.push(styles.cardPopular);
    if (tier === currentTier) classes.push(styles.cardActive);
    return classes.join(" ");
  };

  const getButtonClass = (tier: string) => {
    if (tier === currentTier) return `${styles.ctaButton} ${styles.ctaCurrent}`;
    
    const currentIdx = TIER_ORDER.indexOf(currentTier);
    const targetIdx = TIER_ORDER.indexOf(tier as SubscriptionTier);
    
    if (targetIdx > currentIdx) {
        return `${styles.ctaButton} ${styles.ctaUpgrade}`;
    } else {
        return `${styles.ctaButton} ${styles.ctaDowngrade}`;
    }
  };

  const getButtonLabel = (tier: string) => {
    if (upgrading === tier) return "Updating...";
    if (tier === currentTier) return "Current Plan";
    const currentIdx = TIER_ORDER.indexOf(currentTier);
    const targetIdx = TIER_ORDER.indexOf(tier as SubscriptionTier);
    return targetIdx > currentIdx ? "Upgrade" : "Downgrade";
  };

  const buildFeatures = (plan: PlanConfig) => [
    { label: `Up to ${formatNumber(plan.max_chars)} characters per analysis`, enabled: true },
    { label: `${formatNumber(plan.max_analyses)} analyses per month`, enabled: true },
    { label: `${plan.max_claims} claims verified per analysis`, enabled: true },
    { label: "PDF report download", enabled: plan.can_download_report },
    { label: "Priority processing queue", enabled: plan.tier === "enterprise" },
  ];

  if (loading || subLoading) {
    return (
      <div className={styles.page}>
        <Head>
          <title>Pricing Plans | LATVerifyAI</title>
          <meta name="description" content="Choose a plan that fits your LLM hallucination detection needs." />
        </Head>
        <Topbar />
        <div className={styles.layout}>
          <Sidebar />
          <main className={styles.main}>

            <div className={styles.loadingWrap}>
              <div className={styles.spinner} />
              <p>Loading plans...</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <Head>
        <title>Pricing Plans | LATVerifyAI</title>
        <meta name="description" content="Choose a plan that fits your LLM hallucination detection needs." />
      </Head>

      {successMsg && <div className={styles.successToast}>{successMsg}</div>}

      <Topbar />
      <div className={styles.layout}>
        <Sidebar />

        <main className={styles.main}>


          {/* Header */}
          <div className={styles.headerWrap}>
            <h1 className={`${styles.pageTitle} ${styles.gradientText}`}>
              Choose Your Plan
            </h1>
            <p className={styles.subtitle}>
              Scale your hallucination detection with the plan that fits your needs.
              All limits are enforced server-side for security.
            </p>
            {currentTier !== "free" && (
                <button
                  className={`${styles.ctaButton} ${styles.ctaCurrent}`}
                  onClick={handleManage}
                  disabled={upgrading !== null}
                  style={{ marginTop: '20px', maxWidth: '300px', marginLeft: 'auto', marginRight: 'auto' }}
                >
                  {upgrading === "manage" ? "Loading..." : "Manage Subscription"}
                </button>
            )}
          </div>

          {error && <div className={styles.errorBox}>{error}</div>}

          {/* Cards */}
          <div className={styles.cardsGrid}>
            {TIER_ORDER.map((tierName) => {
              const plan = plans.find((p) => p.tier === tierName);
              if (!plan) return null;

              const features = buildFeatures(plan);
              const isCurrent = tierName === currentTier;

              return (
                <div key={tierName} className={getCardClass(tierName)}>
                  {tierName === "pro" && (
                    <div className={styles.popularBadge}>Most Popular</div>
                  )}

                  {isCurrent && (
                    <div className={styles.currentBadge}>
                      <Star size={14} fill="currentColor" /> Your Current Plan
                    </div>
                  )}

                  <h2 className={styles.tierName}>
                    {tierName.charAt(0).toUpperCase() + tierName.slice(1)}
                  </h2>
                  <p className={styles.tierDesc}>{TIER_DESCRIPTIONS[tierName]}</p>

                  <div className={styles.priceRow}>
                    <span className={styles.priceAmount}>
                      {formatPrice(plan.tier)}
                    </span>
                    {formatPrice(plan.tier) !== "Free" && (
                      <span className={styles.pricePeriod}>/month</span>
                    )}
                  </div>

                  <ul className={styles.featureList}>
                    {features.map((f, i) => (
                      <li key={i} className={styles.featureItem}>
                        <span
                          className={`${styles.featureIcon} ${
                            f.enabled ? styles.featureEnabled : styles.featureDisabled
                          }`}
                        >
                          {f.enabled ? <Check size={18} strokeWidth={3} /> : <X size={18} strokeWidth={2} />}
                        </span>
                        <span style={{ color: f.enabled ? "var(--text-primary)" : "rgba(148,163,184,0.5)" }}>
                          {f.label}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    className={`${getButtonClass(tierName)} ${styles.ctaButton}`}
                    disabled={isCurrent || upgrading !== null}
                    onClick={() => handleUpgrade(tierName)}
                  >
                    {getButtonLabel(tierName)}
                  </button>
                </div>
              );
            })}
          </div>
        </main>
      </div>
    </div>
  );
}
