import { useState, useEffect } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { updateProfile, sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/firebase/config";
import Topbar from "@/components/topbar";
import Sidebar from "@/components/sidebar";
import styles from "@/styles/profile.module.css";
import { useSubscription } from "@/hooks/useSubscription";
import { createPortalSession } from "@/lib/subscription";
import {
  User,
  Mail,
  Lock,
  CreditCard,
  ArrowRight,
  ShieldCheck,
  Activity
} from "lucide-react";

export default function ProfilePage() {
  const router = useRouter();
  const { tier, limits } = useSubscription();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  
  const [isUpdating, setIsUpdating] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        setDisplayName(user.displayName || user.email?.split('@')[0] || "");
        setEmail(user.email || "");
      } else {
        router.push("/signin");
      }
    });

    return () => unsubscribe();
  }, [router]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3500);
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    
    const trimmedName = displayName.trim();
    if (!trimmedName) {
      showToast("Display name cannot be empty.");
      return;
    }

    setIsUpdating(true);
    try {
      await updateProfile(auth.currentUser, {
        displayName: trimmedName
      });
      // Force a re-render of components listening to auth (like topbar) by reloading user context or page
      showToast("Profile updated successfully!");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to update profile.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email) return;
    setIsResetting(true);
    try {
      await sendPasswordResetEmail(auth, email);
      showToast("Password reset email sent! Check your inbox.");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to send reset email.");
    } finally {
      setIsResetting(false);
    }
  };

  const handleManageBilling = async () => {
    if (tier === "free") {
      router.push("/pricing");
    } else {
      try {
        const result = await createPortalSession();
        window.location.href = result.portal_url;
      } catch (err) {
        showToast("Failed to open billing portal.");
        console.error(err);
      }
    }
  };

  // Determine badge style
  let badgeClass = styles.badgeFree;
  if (tier === "pro") badgeClass = styles.badgePro;
  if (tier === "enterprise") badgeClass = styles.badgeEnterprise;

  return (
    <div className={styles.page}>
      <Head>
        <title>Account Profile | LATVerifyAI</title>
      </Head>

      {toastMsg && <div className={styles.toast}>{toastMsg}</div>}

      <Topbar />
      
      <div className={styles.layout}>
        <Sidebar />
        
        <main className={styles.main}>
          <div className={styles.headerWrap}>
            <h1 className={`${styles.pageTitle} ${styles.gradientText}`}>
              Account Profile
            </h1>
            <p className={styles.subtitle}>
              Manage your personal information, security, and subscription.
            </p>
          </div>

          <div className={styles.profileGrid}>
            
            {/* LEFT COLUMN: Personal Info & Security */}
            <div style={{ gridColumn: "span 7", display: "flex", flexDirection: "column", gap: "24px" }}>
              
              <div className={styles.card}>
                <h2 className={styles.cardTitle}>
                  <User size={20} color="#6d4cff" />
                  Personal Information
                </h2>
                
                <form onSubmit={handleUpdateProfile}>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Display Name</label>
                    <input 
                      type="text" 
                      className={styles.formInput} 
                      value={displayName} 
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Enter your name"
                      required
                    />
                  </div>
                  
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Email Address</label>
                    <input 
                      type="email" 
                      className={styles.formInput} 
                      value={email} 
                      disabled
                    />
                  </div>
                  
                  <button 
                    type="submit" 
                    className={`${styles.button} ${styles.buttonPrimary}`}
                    disabled={isUpdating}
                  >
                    {isUpdating ? "Saving..." : "Save Changes"}
                  </button>
                </form>
              </div>

              <div className={styles.card}>
                <h2 className={styles.cardTitle}>
                  <ShieldCheck size={20} color="#6d4cff" />
                  Security Settings
                </h2>
                <p style={{ color: "#64748b", fontSize: "14px", marginBottom: "20px" }}>
                  Ensure your account remains secure by updating your password regularly. We will send a secure link to your email to reset it.
                </p>
                <button 
                  type="button" 
                  className={`${styles.button} ${styles.buttonSecondary}`}
                  onClick={handleResetPassword}
                  disabled={isResetting}
                >
                  <Lock size={16} />
                  {isResetting ? "Sending Email..." : "Send Password Reset Email"}
                </button>
              </div>

            </div>

            {/* RIGHT COLUMN: Subscription & Usage */}
            <div style={{ gridColumn: "span 5", display: "flex", flexDirection: "column", gap: "24px" }}>
              
              <div className={styles.card}>
                <h2 className={styles.cardTitle}>
                  <CreditCard size={20} color="#6d4cff" />
                  Subscription Plan
                </h2>
                
                <div style={{ marginBottom: "24px" }}>
                  <span className={`${styles.tierBadge} ${badgeClass}`}>
                    {tier} Plan
                  </span>
                </div>

                <div className={styles.infoRow}>
                  <span className={styles.infoLabel}>Monthly Analysis Limit</span>
                  <span className={styles.infoValue}>
                    {limits?.max_analyses >= 100000 ? "Unlimited" : limits?.max_analyses.toLocaleString()}
                  </span>
                </div>
                
                <div className={styles.infoRow}>
                  <span className={styles.infoLabel}>Character Limit per Run</span>
                  <span className={styles.infoValue}>
                    {limits?.max_chars >= 100000 ? "Unlimited" : limits?.max_chars.toLocaleString()}
                  </span>
                </div>

                <div className={styles.infoRow}>
                  <span className={styles.infoLabel}>PDF Downloads</span>
                  <span className={styles.infoValue}>
                    {limits?.can_download_report ? "Enabled" : "Disabled"}
                  </span>
                </div>

                <div style={{ marginTop: "24px", display: "flex", flexDirection: "column", gap: "12px" }}>
                  <button 
                    onClick={handleManageBilling}
                    className={`${styles.button} ${styles.buttonPrimary}`}
                    style={{ width: "100%" }}
                  >
                    {tier === "free" ? "Upgrade to Pro" : "Manage Billing & Payment"}
                  </button>
                  
                  <button 
                    onClick={() => router.push("/usage")}
                    className={`${styles.button} ${styles.buttonSecondary}`}
                    style={{ width: "100%" }}
                  >
                    <Activity size={16} />
                    View Detailed Usage Analytics
                  </button>
                </div>
              </div>

            </div>

          </div>
        </main>
      </div>
    </div>
  );
}
