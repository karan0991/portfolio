"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { confirmPasswordReset, verifyPasswordResetCode } from "firebase/auth";
import { auth } from "@/firebase/config";
import { firebaseErrorMap } from "@/constants/firebaseErrors";
import styles from "@/styles/auth.module.css";
import AuthBackground from "@/components/AuthBackground";

export default function ResetPassword() {
  const router = useRouter();
  const { oobCode, code, continueUrl } = router.query;
  const [newPassword, setNewPassword] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isVerifying, setIsVerifying] = useState(true);
  const [userEmail, setUserEmail] = useState("");
  const [resolvedCode, setResolvedCode] = useState("");

  const resolveResetCode = () => {
    const codeFromQuery =
      (typeof oobCode === "string" && oobCode) ||
      (typeof code === "string" && code) ||
      "";

    if (codeFromQuery) {
      return codeFromQuery;
    }

    if (typeof continueUrl === "string") {
      try {
        const parsedContinueUrl = new URL(decodeURIComponent(continueUrl));
        return (
          parsedContinueUrl.searchParams.get("oobCode") ||
          parsedContinueUrl.searchParams.get("code") ||
          ""
        );
      } catch {
        return "";
      }
    }

    return "";
  };

  // Verify the reset code when component mounts
  useEffect(() => {
    const verifyCode = async () => {
      if (!router.isReady) {
        return;
      }

      const resetCode = resolveResetCode();

      if (!resetCode) {
        setError("Invalid or missing reset link. Please request a new one.");
        setIsVerifying(false);
        return;
      }

      setResolvedCode(resetCode);

      try {
        console.log("[ResetPassword] Verifying password reset code...");
        const email = await verifyPasswordResetCode(auth, resetCode);
        setUserEmail(email);
        setIsVerifying(false);
        console.log("[ResetPassword] Code verified for email:", email);
      } catch (e: any) {
        const errorCode = e.code || "auth/unknown-error";
        const errorMessage =
          firebaseErrorMap[errorCode] ||
          "This reset link is invalid or has expired. Please request a new one.";
        setError(errorMessage);
        setIsVerifying(false);
        console.error(
          "[ResetPassword] Code verification failed - Code:",
          errorCode,
          "Message:",
          e.message,
        );
      }
    };

    verifyCode();
  }, [router.isReady, oobCode, code, continueUrl]);

  const handleResetPassword = async (
    e: React.SyntheticEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();
    setError("");
    setSuccess(false);

    if (!newPassword || !confirmPass) {
      setError("Please fill in all fields");
      return;
    }

    if (newPassword !== confirmPass) {
      setError("Passwords do not match. Please try again.");
      return;
    }

    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (!resolvedCode) {
      setError("Invalid reset link. Please request a new one.");
      return;
    }

    setIsLoading(true);
    console.log("[ResetPassword] Confirming password reset...");

    try {
      await confirmPasswordReset(auth, resolvedCode, newPassword);
      console.log("[ResetPassword] Password reset successful");
      setSuccess(true);
      setNewPassword("");
      setConfirmPass("");

      // Auto-redirect after 2 seconds
      setTimeout(() => {
        router.push("/signin");
      }, 2000);
    } catch (e: any) {
      const errorCode = e.code || "auth/unknown-error";
      const errorMessage =
        firebaseErrorMap[errorCode] ||
        "Failed to reset password. Please try again.";
      setError(errorMessage);
      console.error(
        "[ResetPassword] Password reset error - Code:",
        errorCode,
        "Message:",
        e.message,
      );
    } finally {
      setIsLoading(false);
    }
  };

  if (isVerifying) {
    return (
      <div className={styles.container}>
        <AuthBackground />
        <div className={styles.card}>
          <p className={styles.loadingText}>Verifying reset link...</p>
        </div>
      </div>
    );
  }

  if (error && !success) {
    return (
      <div className={styles.container}>
        <AuthBackground />
        <div className={styles.card}>
          <h1 className={styles.title}>Reset Failed</h1>
          <p className={styles.error}>{error}</p>
          <button
            onClick={() => router.push("/forgot-password")}
            className={styles.button}
            style={{ marginTop: "20px" }}
          >
            Request New Reset Link
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <AuthBackground />
      <div className={styles.card}>
        <h1 className={styles.title}>Create New Password</h1>

        {success ? (
          <div className={styles.successMessage}>
            <p>✓ Password reset successful!</p>
            <p className={styles.successSubtext}>
              Your password has been updated. Redirecting to Sign In...
            </p>
          </div>
        ) : (
          <>
            {error && <p className={styles.error}>{error}</p>}
            <p className={styles.instructionText}>
              Enter a new password for {userEmail || "your account"}.
            </p>
            <form onSubmit={handleResetPassword} className={styles.form}>
              <div className={styles.inputGroup}>
                <label className={styles.label}>New Password</label>
                <input
                  type={showPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  className={styles.input}
                  placeholder="••••••••"
                  disabled={isLoading}
                />
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label}>Confirm Password</label>
                <input
                  type={showPassword ? "text" : "password"}
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  required
                  className={styles.input}
                  placeholder="••••••••"
                  disabled={isLoading}
                />
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={showPassword}
                    onChange={(e) => setShowPassword(e.target.checked)}
                  />
                  Show Password
                </label>
              </div>

              <button
                type="submit"
                className={styles.button}
                disabled={isLoading}
              >
                {isLoading ? "Resetting..." : "Reset Password"}
              </button>
            </form>
          </>
        )}

        <p className={styles.linkText}>
          <button
            onClick={() => router.push("/signin")}
            className={styles.linkButton}
          >
            Back to Sign In
          </button>
        </p>
      </div>
    </div>
  );
}
