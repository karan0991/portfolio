"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { useSignInWithEmailAndPassword } from "react-firebase-hooks/auth";
import { auth } from "@/firebase/config";
import { useOAuth } from "@/hooks/useOAuth";
import { firebaseErrorMap } from "@/constants/firebaseErrors";
import { Lineicons } from "@lineiconshq/react-lineicons";
import { GoogleOutlined, GithubOutlined } from "@lineiconshq/free-icons";
import styles from "@/styles/auth.module.css";
import AuthBackground from "@/components/AuthBackground";

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [activeOAuthProvider, setActiveOAuthProvider] = useState<
    "google" | "github" | null
  >(null);

  useEffect(() => {
    console.log("[SignIn] Component mounted");
  }, []);

  const [signInWithEmail, , , signInError] =
    useSignInWithEmailAndPassword(auth);

  const { isLoadingOAuth, signInWithGoogle, signInWithGithub } = useOAuth({
    errorMap: firebaseErrorMap,
    onSuccess: () => {
      router.push("/main");
    },
    onError: (errorMsg) => {
      setError(errorMsg);
    },
  });

  const handleSignIn = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    console.log("[SignIn] Form submitted with email:", email);
    setError("");

    if (!email || !password) {
      console.warn("[SignIn] Validation failed: missing email or password");
      setError("Please fill in all fields");
      return;
    }

    setIsLoading(true);
    console.log("[SignIn] Attempting email/password sign in...");
    try {
      const result = await signInWithEmail(email, password);
      if (result?.user) {
        console.log("[SignIn] Email sign in successful:", result.user.uid);
        router.push("/main");
      }
    } catch (e: any) {
      const errorCode = e.code || "auth/unknown-error";
      const errorMessage =
        firebaseErrorMap[errorCode] || "Failed to sign in. Please try again.";
      setError(errorMessage);
      console.error(
        "[SignIn] Email sign-in error - Code:",
        errorCode,
        "Message:",
        e.message,
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (signInError) {
      const errorCode = signInError.code || "auth/unknown-error";
      const errorMessage =
        firebaseErrorMap[errorCode] || "Failed to sign in. Please try again.";
      console.warn("[SignIn] Firebase error detected - Code:", errorCode);
      setError(errorMessage);
    }
  }, [signInError]);

  const handleGoogleSignIn = async () => {
    if (isLoading || isLoadingOAuth) return;
    console.log("[SignIn] Google OAuth button clicked");
    setError("");
    setActiveOAuthProvider("google");
    try {
      await signInWithGoogle("signin");
    } finally {
      setActiveOAuthProvider(null);
    }
  };

  const handleGithubSignIn = async () => {
    if (isLoading || isLoadingOAuth) return;
    console.log("[SignIn] GitHub OAuth button clicked");
    setError("");
    setActiveOAuthProvider("github");
    try {
      await signInWithGithub("signin");
    } finally {
      setActiveOAuthProvider(null);
    }
  };

  return (
    <div className={styles.container}>
      <AuthBackground />
      <div className={styles.card}>
        <h1 className={styles.title}>Sign In</h1>
        {error && <p className={styles.error}>{error}</p>}
        <form onSubmit={handleSignIn} className={styles.form}>
          <div className={styles.inputGroup}>
            <label className={styles.label}>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className={styles.input}
              placeholder="your@email.com"
            />
          </div>

          <div className={styles.inputGroup}>
            <label className={styles.label}>Password</label>
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className={styles.input}
              placeholder={showPassword ? "password" : "••••••••"}
            />
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
              />
              Show Password
            </label>
            <button
              type="button"
              onClick={() => router.push("/forgot-password")}
              className={styles.linkButton}
              style={{
                marginTop: "8px",
                textAlign: "right",
                justifyContent: "flex-end",
              }}
            >
              Forgot password?
            </button>
          </div>
          <div className={styles.socialButtonContainer}>
            <button
              type="submit"
              disabled={isLoading || isLoadingOAuth}
              className={styles.SignButton}
            >
              {isLoading ? "Signing in..." : "Sign In"}
            </button>
          </div>
        </form>

        <div className={styles.divider}>
          <p>Or continue with</p>
        </div>

        <div className={styles.socialButtonContainer}>
          <button
            type="button"
            onClick={handleGoogleSignIn}
            className={styles.SignButton}
            disabled={isLoading || isLoadingOAuth}
            aria-label="Sign in with Google"
          >
            <Lineicons
              icon={GoogleOutlined}
              size={24}
              color="white"
              strokeWidth={1.5}
            />
            {activeOAuthProvider === "google"
              ? "Signing in..."
              : "Sign In with Google"}
          </button>
          <button
            type="button"
            onClick={handleGithubSignIn}
            className={styles.SignButton}
            disabled={isLoading || isLoadingOAuth}
            aria-label="Sign in with GitHub"
          >
            <Lineicons
              icon={GithubOutlined}
              size={24}
              color="white"
              strokeWidth={1.5}
            />
            {activeOAuthProvider === "github"
              ? "Signing in..."
              : "Sign In with GitHub"}
          </button>
        </div>

        <p className={styles.linkText}>
          Don't have an account?{" "}
          <button
            onClick={() => router.push("/signup")}
            className={styles.linkButton}
          >
            Sign Up
          </button>
        </p>
      </div>
    </div>
  );
}
