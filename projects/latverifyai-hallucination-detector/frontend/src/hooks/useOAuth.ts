import { useState } from "react";
import { signInWithPopup, AuthProvider } from "firebase/auth";
import { auth, googleProvider, githubProvider } from "@/firebase/config";

interface UseOAuthOptions {
  onSuccess?: () => void;
  onError?: (error: string) => void;
  errorMap: Record<string, string>;
}

export const useOAuth = ({ onSuccess, onError, errorMap }: UseOAuthOptions) => {
  const [isLoadingOAuth, setIsLoadingOAuth] = useState(false);
  const [error, setError] = useState("");

  console.log("[useOAuth] Hook initialized");

  const handleOAuthSignIn = async (
    provider: AuthProvider,
    providerName: string,
    action: "signin" | "signup",
  ) => {
    console.log(`[useOAuth] Starting ${action} with ${providerName}...`);
    setError("");
    setIsLoadingOAuth(true);

    try {
      const result = await signInWithPopup(auth, provider);
      if (result?.user) {
        console.log(
          `[useOAuth] ${action} via ${providerName} successful - UID:`,
          result.user.uid,
        );
        onSuccess?.();
      }
    } catch (err: unknown) {
      const authError = err as { code?: string; message?: string };
      const errorCode = authError.code || "auth/unknown-error";
      const errorMessage =
        errorMap[errorCode] ||
        `Failed to ${action} with ${providerName}. Please try again.`;
      setError(errorMessage);
      onError?.(errorMessage);
      console.error(
        `[useOAuth] ${providerName} ${action} failed - Code:`,
        errorCode,
        "Message:",
        authError.message,
      );
    } finally {
      setIsLoadingOAuth(false);
    }
  };

  const signInWithGoogle = (action: "signin" | "signup" = "signin") => {
    return handleOAuthSignIn(googleProvider, "Google", action);
  };

  const signInWithGithub = (action: "signin" | "signup" = "signin") => {
    return handleOAuthSignIn(githubProvider, "GitHub", action);
  };

  return {
    isLoadingOAuth,
    error,
    signInWithGoogle,
    signInWithGithub,
  };
};
