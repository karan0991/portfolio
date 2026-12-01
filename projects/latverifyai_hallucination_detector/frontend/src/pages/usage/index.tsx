import { useState, useEffect, useRef } from "react";
import Head from "next/head";
import Topbar from "@/components/topbar";
import Sidebar from "@/components/sidebar";
import styles from "@/styles/usage.module.css";
import { useSubscription } from "@/hooks/useSubscription";
import { upgradePlan } from "@/lib/subscription";
import { getUsageStats, UsageStatsResponse } from "@/lib/api";
import {
  Activity,
  Calendar,
  Zap,
  TrendingUp,
  BarChart3,
  FileText,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";

export default function UsagePage() {
  const {
    tier,
    usage: currentUsage,
    limits,
    refresh: refreshSubscription,
    isLoading: subLoading,
  } = useSubscription();

  const [stats, setStats] = useState<UsageStatsResponse | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState("");
  const [upgrading, setUpgrading] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  // Tooltip state for daily bar chart
  const [tooltip, setTooltip] = useState<{
    visible: boolean;
    x: number;
    y: number;
    date: string;
    count: number;
  }>({
    visible: false,
    x: 0,
    y: 0,
    date: "",
    count: 0,
  });

  const containerRef = useRef<HTMLDivElement>(null);

  // Fetch usage stats
  const fetchStats = async () => {
    try {
      setStatsLoading(true);
      const data = await getUsageStats();
      setStats(data);
      setStatsError("");
    } catch (err) {
      setStatsError(
        err instanceof Error ? err.message : "Failed to load usage analytics."
      );
    } finally {
      setStatsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const handleUpgrade = async () => {
    setUpgrading(true);
    try {
      const result = await upgradePlan("pro");
      setToastMsg(result.message);
      await refreshSubscription();
      await fetchStats();
      setTimeout(() => setToastMsg(""), 3500);
    } catch (err) {
      setToastMsg(err instanceof Error ? err.message : "Upgrade failed.");
      setTimeout(() => setToastMsg(""), 3500);
    } finally {
      setUpgrading(false);
    }
  };

  if (subLoading || statsLoading) {
    return (
      <div className={styles.page}>
        <Head>
          <title>Usage Analytics | LATVerifyAI</title>
          <meta name="description" content="View your monthly LLM hallucination analysis usage, character limits, and stats." />
        </Head>
        <Topbar />
        <div className={styles.layout}>
          <Sidebar />
          <main className={styles.main}>
            <div className={styles.loadingWrap}>
              <div className={styles.loader} />
              <p>Loading usage dashboard...</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  // Fallbacks & limit calculations
  const maxAnalyses = limits.max_analyses || 3;
  const analysesUsed = currentUsage;
  const analysesRemaining = Math.max(0, maxAnalyses - analysesUsed);
  const usePercentage = Math.min(100, Math.round((analysesUsed / maxAnalyses) * 100));

  // Circular progress donut settings
  const radius = 70;
  const circumference = 2 * Math.PI * radius; // ~439.8
  const strokeOffset = circumference - (usePercentage / 100) * circumference;

  // Daily usage calculations for Bar Chart
  const dailyData = stats?.daily_usage || [];
  const maxDailyCount = Math.max(...dailyData.map((d) => d.count), 1);

  // Formatting utility
  const formatLimitNumber = (n: number) => {
    if (n >= 100000) return "Unlimited";
    return n.toLocaleString();
  };

  return (
    <div className={styles.page}>
      <Head>
        <title>Usage Analytics | LATVerifyAI</title>
        <meta name="description" content="View your monthly LLM hallucination analysis usage, character limits, and stats." />
      </Head>

      {toastMsg && <div className={styles.toast}>{toastMsg}</div>}

      <Topbar />
      <div className={styles.layout}>
        <Sidebar />

        <main className={styles.main}>


          {/* Header Section */}
          <div className={styles.headerWrap}>
            <h1 className={`${styles.pageTitle} ${styles.gradientText}`}>
              Usage Analytics
            </h1>
            <p className={styles.subtitle}>
              Monitor your analysis quotas, active limits, and daily submission history.
            </p>
          </div>

          {statsError && <div className={styles.errorBox}>{statsError}</div>}

          {/* Main Dashboard Grid */}
          <div className={styles.dashboardGrid}>
            
            {/* Donut Chart Quota Card */}
            <div className={`${styles.glassCard}`} style={{ gridColumn: "span 6" }}>
              <h2 className={styles.cardTitle}>
                <Activity size={18} style={{ color: "var(--accent-primary)" }} />
                Monthly Analysis Quota
              </h2>
              <div className={styles.donutWrapper}>
                <div className={styles.donutSvgContainer}>
                  <svg width="180" height="180" className={styles.donutSvg}>
                    <defs>
                      <linearGradient id="donutGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="var(--accent-primary)" />
                        <stop offset="100%" stopColor="var(--accent-secondary)" />
                      </linearGradient>
                    </defs>
                    {/* Background track circle */}
                    <circle
                      cx="90"
                      cy="90"
                      r={radius}
                      className={styles.donutTrack}
                    />
                    {/* Active percentage progress circle */}
                    <circle
                      cx="90"
                      cy="90"
                      r={radius}
                      className={styles.donutFill}
                      style={{
                         strokeDasharray: circumference,
                         strokeDashoffset: strokeOffset,
                      }}
                    />
                  </svg>
                  <div className={styles.donutCenter}>
                    <span className={styles.donutPercentage}>{usePercentage}%</span>
                    <span className={styles.donutLabel}>Used</span>
                  </div>
                </div>

                <div className={styles.donutLegend}>
                  <div className={styles.legendItem}>
                    <div className={styles.legendColor} style={{ backgroundColor: "var(--accent-primary)", boxShadow: "0 0 8px var(--accent-primary)" }} />
                    <span>Analyses Used:</span>
                    <span className={styles.legendValue}>{analysesUsed}</span>
                  </div>
                  <div className={styles.legendItem}>
                    <div className={styles.legendColor} style={{ backgroundColor: "rgba(148, 163, 184, 0.2)" }} />
                    <span>Remaining:</span>
                    <span className={styles.legendValue}>{analysesRemaining}</span>
                  </div>
                  <div className={styles.legendItem} style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: "8px", marginTop: "4px" }}>
                    <span>Monthly Limit:</span>
                    <span className={styles.legendValue}>{maxAnalyses}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Plan Info Card */}
            <div className={`${styles.glassCard}`} style={{ gridColumn: "span 6" }}>
              <div className={styles.planInfoRow}>
                <h2 className={styles.cardTitle} style={{ marginBottom: 0 }}>
                  <Zap size={18} style={{ color: "var(--accent-secondary)" }} />
                  Current Plan
                </h2>
                <span className={`${styles.planTierBadge} ${
                  tier === "pro" ? styles.badgePro : tier === "enterprise" ? styles.badgeEnterprise : styles.badgeFree
                }`}>
                  {tier}
                </span>
              </div>
              <p style={{ fontSize: "14px", color: "var(--text-secondary)", margin: "8px 0 20px" }}>
                Active limits configured on your subscription plan:
              </p>

              <ul className={styles.planLimitsList}>
                <li className={styles.planLimitItem}>
                  <span className={styles.limitCheck}>✓</span>
                  <span>Max characters per run: <strong className={styles.limitValue}>{formatLimitNumber(limits.max_chars)}</strong></span>
                </li>
                <li className={styles.planLimitItem}>
                  <span className={styles.limitCheck}>✓</span>
                  <span>Verified claims limit: <strong className={styles.limitValue}>{limits.max_claims}</strong> per analysis</span>
                </li>
                <li className={styles.planLimitItem}>
                  <span className={styles.limitCheck} style={{ color: limits.can_download_report ? "var(--color-success)" : "var(--text-secondary)" }}>{limits.can_download_report ? "✓" : "✕"}</span>
                  <span style={{ color: limits.can_download_report ? "var(--text-primary)" : "var(--text-secondary)" }}>
                    PDF report downloads {limits.can_download_report ? "enabled" : "disabled"}
                  </span>
                </li>
              </ul>

              {tier === "free" && (
                <div className={styles.upgradeBanner}>
                  <h3 className={styles.upgradeTitle}>
                    <Sparkles size={16} style={{ color: "var(--color-warning)" }} />
                    Upgrade to Pro Plan
                  </h3>
                  <p className={styles.upgradeText}>
                    Unlock 100 runs/month, 10,000 character analysis support, and instant PDF downloads.
                  </p>
                  <button
                    className={`${styles.upgradeBtn} cursor-pointer`}
                    onClick={handleUpgrade}
                    disabled={upgrading}
                  >
                    {upgrading ? (
                      <>
                        <div className={styles.spinner} />
                        Upgrading...
                      </>
                    ) : (
                      <>
                        Upgrade to Pro
                        <ArrowUpRight size={14} />
                      </>
                    )}
                  </button>
                </div>
              )}

              {tier === "pro" && (
                <div className={styles.upgradeBanner} style={{ borderStyle: "solid", borderColor: "rgba(34,197,94,0.3)" }}>
                  <h3 className={styles.upgradeTitle} style={{ color: "var(--color-success)", textShadow: "0 0 8px rgba(34,197,94,0.3)" }}>
                    ✦ Pro User
                  </h3>
                  <p className={styles.upgradeText}>
                    You have unlocked advanced detection models, character upgrades, and full PDF downloads. Thanks for supporting us!
                  </p>
                </div>
              )}
            </div>

            {/* Daily Breakdown Chart Card */}
            <div className={`${styles.glassCard}`} style={{ gridColumn: "span 8" }}>
              <h2 className={styles.cardTitle}>
                <Calendar size={18} style={{ color: "var(--accent-primary)" }} />
                Daily Usage Breakdown (Last 30 Days)
              </h2>

              <div ref={containerRef} className={styles.barChartContainer}>
                {/* SVG Bar Chart */}
                <svg width="100%" height="100%" viewBox="0 0 600 180" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="barGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="var(--accent-primary)" />
                      <stop offset="100%" stopColor="var(--accent-secondary)" />
                    </linearGradient>
                  </defs>

                  {/* Grid Lines */}
                  <line x1="40" y1="20" x2="580" y2="20" className={styles.gridLine} />
                  <line x1="40" y1="85" x2="580" y2="85" className={styles.gridLine} />
                  <line x1="40" y1="150" x2="580" y2="150" className={styles.gridLine} />

                  {/* Y-Axis labels */}
                  <text x="15" y="24" className={styles.axisText} textAnchor="middle">
                    {maxDailyCount}
                  </text>
                  <text x="15" y="89" className={styles.axisText} textAnchor="middle">
                    {Math.round(maxDailyCount / 2)}
                  </text>
                  <text x="15" y="154" className={styles.axisText} textAnchor="middle">
                    0
                  </text>

                  {/* Bars & Interactive triggers */}
                  {dailyData.map((item, index) => {
                    const spacing = 18;
                    const x = 40 + index * spacing;
                    const barWidth = 10;
                    
                    // Height calculation: min height 2px if count > 0 to remain visible
                    const rawHeight = (item.count / maxDailyCount) * 130;
                    const barHeight = item.count > 0 ? Math.max(rawHeight, 4) : 0;
                    const y = 150 - barHeight;

                    return (
                      <g key={item.date}>
                        {/* Visual Bar */}
                        {item.count > 0 && (
                          <rect
                            x={x}
                            y={y}
                            width={barWidth}
                            height={barHeight}
                            rx={3}
                            className={styles.barRect}
                          />
                        )}

                        {/* Hover trigger zone */}
                        <rect
                          x={x - 4}
                          y={20}
                          width={spacing}
                          height={130}
                          className={styles.barHoverTrigger}
                          onMouseEnter={(e) => {
                            if (!containerRef.current) return;
                            const rect = containerRef.current.getBoundingClientRect();
                            // Calculate positioning relative to the container
                            const clientX = e.clientX - rect.left;
                            const clientY = y - 40; // Position slightly above the bar
                            setTooltip({
                              visible: true,
                              x: clientX,
                              y: clientY,
                              date: item.date,
                              count: item.count,
                            });
                          }}
                          onMouseLeave={() => {
                            setTooltip((t) => ({ ...t, visible: false }));
                          }}
                        />
                      </g>
                    );
                  })}

                  {/* X-Axis labels (First, middle, last dates to prevent overlap) */}
                  {dailyData.length > 0 && (
                    <>
                      <text x="45" y="172" className={styles.axisText} textAnchor="start">
                        {dailyData[0].date}
                      </text>
                      <text x="310" y="172" className={styles.axisText} textAnchor="middle">
                        {dailyData[Math.round(dailyData.length / 2)].date}
                      </text>
                      <text x="575" y="172" className={styles.axisText} textAnchor="end">
                        {dailyData[dailyData.length - 1].date}
                      </text>
                    </>
                  )}
                </svg>

                {/* Tooltip component */}
                {tooltip.visible && (
                  <div
                    className={styles.tooltip}
                    style={{
                      left: `${tooltip.x}px`,
                      top: `${tooltip.y}px`,
                      transform: "translateX(-50%)",
                    }}
                  >
                    <span className={styles.tooltipDate}>{tooltip.date}</span>
                    <span className={styles.tooltipValue}>
                      {tooltip.count} {tooltip.count === 1 ? "analysis" : "analyses"}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Stats Grid */}
            <div style={{ gridColumn: "span 4" }} className={styles.statsGrid}>
              
              {/* Avg Character count card */}
              <div className={styles.statCard}>
                <div className={styles.statHeader}>
                  <div className={`${styles.statIconContainer} ${styles.iconPrimary}`}>
                    <FileText size={20} />
                  </div>
                  <TrendingUp size={16} style={{ color: "var(--accent-primary)" }} />
                </div>
                <div>
                  <div className={styles.statValue} style={{ fontFamily: "var(--font-mono)" }}>{stats?.avg_chars.toLocaleString()}</div>
                  <div className={styles.statLabel}>Avg Chars</div>
                </div>
                <p className={styles.statSubtext}>Average characters analyzed per submission</p>
              </div>

              {/* Total 30-day analyses count */}
              <div className={styles.statCard}>
                <div className={styles.statHeader}>
                  <div className={`${styles.statIconContainer} ${styles.iconSecondary}`}>
                    <BarChart3 size={20} />
                  </div>
                  <TrendingUp size={16} style={{ color: "var(--accent-secondary)" }} />
                </div>
                <div>
                  <div className={styles.statValue} style={{ fontFamily: "var(--font-mono)" }}>{stats?.total_analyses_30d}</div>
                  <div className={styles.statLabel}>Total (30d)</div>
                </div>
                <p className={styles.statSubtext}>Total hallucination tests run in the last 30 days</p>
              </div>

            </div>

          </div>
        </main>
      </div>
    </div>
  );
}
