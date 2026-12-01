"use client";

import { useState } from "react";
import { useRouter } from "next/router";
import { ActionCodeSettings, sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/firebase/config";
import { firebaseErrorMap } from "@/constants/firebaseErrors";
import styles from "@/styles/auth.module.css";
import AuthBackground from "@/components/AuthBackground";

export default function ForgotPassword() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleResetRequest = async (
    e: React.SyntheticEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();
    setError("");
    setSuccess(false);

    if (!email) {
      setError("Please enter your email address");
      return;
    }

    setIsLoading(true);
    console.log("[ForgotPassword] Requesting password reset for:", email);

    try {
      const actionCodeSettings: ActionCodeSettings = {
        url: `${window.location.origin}/reset-password`,
        handleCodeInApp: true,
      };

      await sendPasswordResetEmail(auth, email, actionCodeSettings);
      console.log("[ForgotPassword] Password reset email sent successfully");
      setSuccess(true);
      setEmail("");

      // Auto-redirect after 3 seconds
      setTimeout(() => {
        router.push("/signin");
      }, 3000);
    } catch (e: any) {
      const errorCode = e.code || "auth/unknown-error";
      const errorMessage =
        firebaseErrorMap[errorCode] ||
        "Failed to send reset email. Please try again.";
      setError(errorMessage);
      console.error(
        "[ForgotPassword] Error sending reset email - Code:",
        errorCode,
        "Message:",
        e.message,
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <AuthBackground />
      <div className={styles.card}>
        <h1 className={styles.title}>Reset Password</h1>

        {success ? (
          <div className={styles.successMessage}>
            <p>✓ Password reset email sent!</p>
            <p className={styles.successSubtext}>
              Check your inbox for the reset link. You'll be redirected to Sign
              In in a few seconds.
            </p>
          </div>
        ) : (
          <>
            {error && <p className={styles.error}>{error}</p>}
            <p className={styles.instructionText}>
              Enter your email address and we'll send you a link to reset your
              password.
            </p>
            <form onSubmit={handleResetRequest} className={styles.form}>
              <div className={styles.inputGroup}>
                <label className={styles.label}>Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className={styles.input}
                  placeholder="your@email.com"
                  disabled={isLoading}
                />
              </div>

              <button
                type="submit"
                className={styles.button}
                disabled={isLoading}
              >
                {isLoading ? "Sending..." : "Send Reset Email"}
              </button>
            </form>
          </>
        )}

        <p className={styles.linkText}>
          Remember your password?{" "}
          <button
            onClick={() => router.push("/signin")}
            className={styles.linkButton}
          >
            Sign In
          </button>
        </p>
      </div>
    </div>
  );
}
