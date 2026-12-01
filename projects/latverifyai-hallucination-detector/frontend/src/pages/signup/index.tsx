"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { useCreateUserWithEmailAndPassword } from "react-firebase-hooks/auth";
import { auth } from "@/firebase/config";
import { useOAuth } from "@/hooks/useOAuth";
import { Lineicons } from "@lineiconshq/react-lineicons";
import { GoogleOutlined, GithubOutlined } from "@lineiconshq/free-icons";
import styles from "@/styles/auth.module.css";
import { firebaseErrorMap } from "@/constants/firebaseErrors";
import AuthBackground from "@/components/AuthBackground";

export default function SignUp() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [activeOAuthProvider, setActiveOAuthProvider] = useState<
    "google" | "github" | null
  >(null);

  useEffect(() => {
    console.log("[SignUp] Component mounted");
  }, []);
  // const [passwordStrength, setPasswordStrength] = useState<
  //   "weak" | "fair" | "strong" | ""
  // >("");

  const [createUserWithEmail, , , signUpError] =
    useCreateUserWithEmailAndPassword(auth);

  const { isLoadingOAuth, signInWithGoogle, signInWithGithub } = useOAuth({
    errorMap: firebaseErrorMap,
    onSuccess: () => {
      router.push("/main");
    },
    onError: (errorMsg) => {
      setError(errorMsg);
    },
  });

  // Password strength indicator
  // const checkPasswordStrength = (pwd: string) => {
  //   if (pwd.length < 6) {
  //     setPasswordStrength("weak");
  //   } else if (pwd.length < 10 || !/\d/.test(pwd)) {
  //     setPasswordStrength("fair");
  //   } else if (/[A-Z]/.test(pwd) && /[^a-zA-Z0-9]/.test(pwd)) {
  //     setPasswordStrength("strong");
  //   } else {
  //     setPasswordStrength("fair");
  //   }
  // };

  const handleSignUp = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    console.log("[SignUp] Form submitted with email:", email);
    setError("");

    if (!email || !password || !confirmPassword) {
      console.warn("[SignUp] Validation failed: missing fields");
      setError("Please fill in all fields");
      return;
    }

    if (password !== confirmPassword) {
      console.warn("[SignUp] Password mismatch detected");
      setError("Passwords do not match. Please try again.");
      return;
    }

    if (password.length < 6) {
      console.warn("[SignUp] Password too short");
      setError("Password must be at least 6 characters long.");
      return;
    }

    setIsLoading(true);
    console.log("[SignUp] Attempting email/password sign up...");
    try {
      const result = await createUserWithEmail(email, password);

      if (result?.user) {
        console.log("[SignUp] Email sign up successful:", result.user.uid);
        router.push("/main");
      }
    } catch (e: any) {
      const errorCode = e.code || "auth/unknown-error";
      console.error(
        "[SignUp] Email sign-up error - Code:",
        errorCode,
        "Message:",
        e.message,
      );
      const errorMessage =
        firebaseErrorMap[errorCode] ||
        "Failed to create account. Please try again.";
      setError(errorMessage);

      console.error("Sign up error:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (signUpError) {
      const errorCode = signUpError.code || "auth/unknown-error";
      const errorMessage =
        firebaseErrorMap[errorCode] ||
        "Failed to create account. Please try again.";
      setError(errorMessage);
    }
  }, [signUpError]);

  const handleGoogleSignUp = async () => {
    if (isLoading || isLoadingOAuth) return;
    setError("");
    setActiveOAuthProvider("google");
    try {
      await signInWithGoogle("signup");
    } finally {
      setActiveOAuthProvider(null);
    }
  };

  const handleGithubSignUp = async () => {
    if (isLoading || isLoadingOAuth) return;
    setError("");
    setActiveOAuthProvider("github");
    try {
      await signInWithGithub("signup");
    } finally {
      setActiveOAuthProvider(null);
    }
  };

  return (
    <div className={styles.container}>
      <AuthBackground />
      <div className={styles.card}>
        <h1 className={styles.title}>Sign Up</h1>
        {error && <p className={styles.error}>{error}</p>}

        <form onSubmit={handleSignUp} className={styles.form}>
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
              onChange={(e) => {
                setPassword(e.target.value);
                // checkPasswordStrength(e.target.value);
              }}
              required
              className={styles.input}
              placeholder={showPassword ? "password" : "••••••••"}
              aria-label="Password"
            />
            <label className={styles.label}>Confirm Password</label>
            <input
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className={styles.input}
              placeholder={showPassword ? "password" : "••••••••"}
              aria-label="Confirm Password"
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
            disabled={isLoading || isLoadingOAuth}
          >
            {isLoading ? "Creating account..." : "Sign Up"}
          </button>
        </form>

        <div className={styles.divider}>
          <p>Or continue with</p>
        </div>

        <div className={styles.socialButtonContainer}>
          <button
            type="button"
            onClick={handleGoogleSignUp}
            className={styles.SignButton}
            disabled={isLoading || isLoadingOAuth}
            aria-label="Sign up with Google"
          >
            <Lineicons
              icon={GoogleOutlined}
              size={24}
              color="white"
              strokeWidth={1.5}
            />
            {activeOAuthProvider === "google"
              ? "Signing up..."
              : "Sign Up with Google"}
          </button>
          <button
            type="button"
            onClick={handleGithubSignUp}
            className={styles.SignButton}
            disabled={isLoading || isLoadingOAuth}
            aria-label="Sign up with GitHub"
          >
            <Lineicons
              icon={GithubOutlined}
              size={24}
              color="white"
              strokeWidth={1.5}
            />
            {activeOAuthProvider === "github"
              ? "Signing up..."
              : "Sign Up with GitHub"}
          </button>
        </div>

        <p className={styles.linkText}>
          Already have an account?{" "}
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
