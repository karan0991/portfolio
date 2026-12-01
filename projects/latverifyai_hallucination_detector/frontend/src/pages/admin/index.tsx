import { useState, useEffect } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import Topbar from "@/components/topbar";
import Sidebar from "@/components/sidebar";
import styles from "@/styles/admin.module.css";
import { useSubscription } from "@/hooks/useSubscription";
import {
  getAdminUsers,
  changeUserTier,
  AdminUser,
  SubscriptionTier,
} from "@/lib/subscription";
import { Search, RefreshCw, AlertTriangle } from "lucide-react";

const TIER_LIMITS_MAP: Record<string, number> = {
  free: 3,
  pro: 100,
  enterprise: 10000,
};

export default function AdminDashboard() {
  const router = useRouter();
  const { isAdmin, isLoading: authLoading } = useSubscription();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  
  // Toast notifications state
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const loadUsers = async () => {
    setLoadingUsers(true);
    setError("");
    try {
      const data = await getAdminUsers();
      setUsers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin users.");
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    if (!authLoading && isAdmin) {
      loadUsers();
    }
  }, [authLoading, isAdmin]);

  const handleTierChange = async (targetUid: string, newTier: SubscriptionTier) => {
    setUpdatingUid(targetUid);
    try {
      await changeUserTier(targetUid, newTier);
      
      // Update local state instantly for premium responsive feel
      setUsers((prev) =>
        prev.map((u) => (u.uid === targetUid ? { ...u, tier: newTier } : u))
      );

      setToast({
        message: `Successfully changed user's tier to ${newTier.toUpperCase()}.`,
        type: "success",
      });
      setTimeout(() => setToast(null), 3000);
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : "Failed to update tier.",
        type: "error",
      });
      setTimeout(() => setToast(null), 3000);
    } finally {
      setUpdatingUid(null);
    }
  };

  // Filter users by search query
  const filteredUsers = users.filter((u) => {
    const query = searchQuery.toLowerCase();
    return (
      (u.email && u.email.toLowerCase().includes(query)) ||
      (u.display_name && u.display_name.toLowerCase().includes(query)) ||
      u.uid.toLowerCase().includes(query)
    );
  });

  // Calculate statistics from loaded users
  const totalUsers = users.length;
  const proUsers = users.filter((u) => u.tier === "pro").length;
  const enterpriseUsers = users.filter((u) => u.tier === "enterprise").length;
  const totalAnalysesThisMonth = users.reduce(
    (acc, u) => acc + (u.analyses_this_month || 0),
    0
  );

  const getTierBadgeClass = (tier: string) => {
    if (tier === "pro") return `${styles.badge} ${styles.badgePro}`;
    if (tier === "enterprise") return `${styles.badge} ${styles.badgeEnterprise}`;
    return `${styles.badge} ${styles.badgeFree}`;
  };

  // Access check
  if (authLoading) {
    return (
      <div className={styles.page}>
        <Head><title>Admin Dashboard | LATVerifyAI</title></Head>
        <Topbar />
        <div className={styles.layout}>
          <Sidebar />
          <main className={styles.main}>

            <div className={styles.loadingWrap}>
              <div className={styles.spinner} />
              <p>Verifying admin authorization...</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className={styles.deniedPage}>
        <Head><title>Access Denied | LATVerifyAI</title></Head>

        <div className={styles.deniedCard}>
          <div className={styles.deniedIcon}>
             <AlertTriangle size={48} strokeWidth={2} />
          </div>
          <h1 className={styles.deniedTitle}>Access Denied</h1>
          <p className={styles.deniedText}>
            You do not have the required administrative privileges to view this page.
            Please log in with an admin account or return to the application dashboard.
          </p>
          <button
            type="button"
            className={styles.deniedButton}
            onClick={() => router.push("/main")}
          >
            Back to Main Detection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <Head>
        <title>Admin Dashboard | LATVerifyAI</title>
      </Head>

      {toast && (
        <div className={`${styles.toast} ${toast.type === "error" ? styles.errorToast : ""}`}>
          {toast.message}
        </div>
      )}

      <Topbar />
      <div className={styles.layout}>
        <Sidebar />

        <main className={styles.main}>

          
          {/* Header */}
          <div className={styles.headerWrap}>
            <h1 className={`${styles.pageTitle} ${styles.gradientText}`}>
              Admin Dashboard
            </h1>
            <p className={styles.subtitle}>
              Monitor user subscriptions, check character/analyses usage statistics, and update service tiers.
            </p>
          </div>

          {/* Aggregate Metrics Grid */}
          <div className={styles.statsGrid}>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>Total Registrations</span>
              <span className={styles.statValue}>{totalUsers}</span>
              <span className={styles.statDesc}>Users registered in subscription database</span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>Pro Users</span>
              <span className={styles.statValue}>{proUsers}</span>
              <span className={styles.statDesc}>Active subscriptions on the Pro plan</span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>Enterprise Users</span>
              <span className={styles.statValue}>{enterpriseUsers}</span>
              <span className={styles.statDesc}>Active subscriptions on the Enterprise plan</span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>Total Analyses (Month)</span>
              <span className={styles.statValue}>{totalAnalysesThisMonth}</span>
              <span className={styles.statDesc}>Aggregated runs from all users</span>
            </div>
          </div>

          {/* Main Content Card (Table & Search) */}
          <div className={styles.contentCard}>
            <div className={styles.filterBar}>
              <div className={styles.searchContainer}>
                <span className={styles.searchIcon}>
                  <Search size={18} />
                </span>
                <input
                  type="text"
                  placeholder="Search by name, email, or UID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={styles.searchInput}
                />
              </div>

              <button type="button" onClick={loadUsers} className={styles.refreshButton}>
                <RefreshCw size={16} /> Refresh Data
              </button>
            </div>

            {error && <div className={styles.errorBox}>{error}</div>}

            {loadingUsers ? (
              <div className={styles.loadingWrap}>
                <div className={styles.spinner} />
                <p>Loading subscribers database...</p>
              </div>
            ) : filteredUsers.length === 0 ? (
              <div style={{ textAlign: "center", padding: "40px", color: "var(--text-secondary)" }}>
                No subscribers found matching query.
              </div>
            ) : (
              <div className={styles.tableContainer}>
                <table className={styles.userTable}>
                  <thead className={styles.tableHeader}>
                    <tr>
                      <th>User Account</th>
                      <th>Registered At</th>
                      <th>Plan Tier</th>
                      <th>Monthly Usage</th>
                      <th>Change Plan Tier</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((user) => {
                      const maxLimit = TIER_LIMITS_MAP[user.tier] || 3;
                      const usagePercentage = Math.min(
                        ((user.analyses_this_month || 0) / maxLimit) * 100,
                        100
                      );

                      // Style variables for usage progress bar
                      let progressBarColor = "var(--color-success)"; // green for safe
                      if (usagePercentage > 90) progressBarColor = "var(--color-error)"; // red for limit
                      else if (usagePercentage > 75) progressBarColor = "var(--color-warning)"; // amber

                      return (
                        <tr key={user.uid} className={styles.tableRow}>
                          <td>
                            <div className={styles.userProfile}>
                              <span className={styles.userName}>{user.display_name}</span>
                              <span className={styles.userEmail}>{user.email}</span>
                              <span className={styles.userUid}>UID: {user.uid}</span>
                            </div>
                          </td>
                          <td style={{ fontFamily: "var(--font-mono)" }}>
                            {user.created_at
                              ? new Date(user.created_at).toLocaleDateString(undefined, {
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                })
                              : "N/A"}
                          </td>
                          <td>
                            <span className={getTierBadgeClass(user.tier)}>
                              {user.tier}
                            </span>
                          </td>
                          <td>
                            <div className={styles.usageContainer}>
                              <div className={styles.usageText}>
                                <span>{user.analyses_this_month || 0}</span>
                                <span>/ {maxLimit === 10000 ? "10k+" : maxLimit}</span>
                              </div>
                              <div className={styles.progressBarBg}>
                                <div
                                  className={styles.progressBarFill}
                                  style={{
                                    width: `${usagePercentage}%`,
                                    backgroundColor: progressBarColor,
                                    color: progressBarColor // for shadow
                                  }}
                                />
                              </div>
                            </div>
                          </td>
                          <td>
                            <select
                              value={user.tier}
                              disabled={updatingUid === user.uid}
                              onChange={(e) =>
                                handleTierChange(user.uid, e.target.value as SubscriptionTier)
                              }
                              className={styles.actionSelect}
                            >
                              <option value="free">Free Plan</option>
                              <option value="pro">Pro Plan</option>
                              <option value="enterprise">Enterprise Plan</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
