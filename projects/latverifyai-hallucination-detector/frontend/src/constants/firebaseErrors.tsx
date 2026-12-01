// Firebase error code mapping
export const firebaseErrorMap: Record<string, string> = {
  "auth/invalid-email": "Invalid email format. Please check and try again.",
  "auth/weak-password": "Password must be at least 6 characters long.",
  "auth/email-already-in-use":
    "This email is already registered. Please sign in instead.",
  "auth/operation-not-allowed": "Email/password sign-up is not enabled.",
  "auth/network-request-failed": "Network error. Please check your connection.",
  "auth/too-many-requests":
    "Too many sign-up attempts. Please try again later.",
  "auth/account-exists-with-different-credential":
    "This email is registered with a different sign-in method. Please use your original method (email, Google, or GitHub).",
  "auth/popup-closed-by-user": "Sign-up cancelled. Please try again.",
  "auth/popup-blocked": "Pop-up blocked. Please allow pop-ups and try again.",
  "auth/user-disabled": "This account has been disabled.",
  "auth/user-not-found": "No account found with this email.",
  "auth/wrong-password": "Incorrect password. Please try again.",
  "auth/invalid-action-code":
    "This reset link is invalid or has expired. Please request a new one.",
  "auth/expired-action-code":
    "This reset link has expired. Please request a new one.",
};
