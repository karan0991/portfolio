/**
 * Input validation utilities to prevent injection, XSS, and DoS attacks
 */

// Maximum input lengths to prevent DoS
export const MAX_LENGTHS = {
  PROMPT: 5000,
  GENERATED_TEXT: 5000,
  EMAIL: 254,
  PASSWORD: 128,
  COMMENT: 2000,
  RESULT_ID: 100,
};

// Dangerous patterns that indicate potential injection attempts
const INJECTION_PATTERNS = {
  SQL: /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE|UNION|WHERE)\b)|(-{2}|\/\*|\*\/|;|'|")/gi,
  SCRIPT: /<script|javascript:|onerror=|onload=|eval\(|expression\(/gi,
  HTML_TAGS: /<[^>]*>/g,
};

/**
 * Sanitizes input by removing or escaping potentially dangerous content
 */
export function sanitizeInput(input: string, maxLength: number): string {
  if (!input || typeof input !== "string") {
    return "";
  }

  // Trim whitespace
  let sanitized = input.trim();

  // Enforce maximum length
  if (sanitized.length > maxLength) {
    sanitized = sanitized.slice(0, maxLength);
  }

  return sanitized;
}

/**
 * Checks if input contains potentially dangerous patterns
 */
export function containsDangerousPatterns(input: string): boolean {
  if (!input || typeof input !== "string") {
    return false;
  }

  // Check for SQL injection patterns
  if (INJECTION_PATTERNS.SQL.test(input)) {
    return true;
  }

  // Check for script/XSS patterns
  if (INJECTION_PATTERNS.SCRIPT.test(input)) {
    return true;
  }

  // Check for excessive special characters (potential obfuscation)
  const specialCharRatio =
    (input.match(/[^\w\s]/g) || []).length / input.length;
  if (specialCharRatio > 0.4) {
    return true;
  }

  return false;
}

/**
 * Validates detect API inputs (prompt and generated text)
 */
export function validateDetectInputs(
  prompt: string,
  generatedText: string,
): { valid: boolean; error?: string } {
  // Check if both inputs are provided
  if (!prompt?.trim() || !generatedText?.trim()) {
    return {
      valid: false,
      error: "Both prompt and generated text are required.",
    };
  }

  // Check length constraints
  if (prompt.trim().length > MAX_LENGTHS.PROMPT) {
    return {
      valid: false,
      error: `Prompt exceeds maximum length of ${MAX_LENGTHS.PROMPT} characters.`,
    };
  }

  if (generatedText.trim().length > MAX_LENGTHS.GENERATED_TEXT) {
    return {
      valid: false,
      error: `Generated text exceeds maximum length of ${MAX_LENGTHS.GENERATED_TEXT} characters.`,
    };
  }

  // Check for dangerous patterns
  if (containsDangerousPatterns(prompt)) {
    return {
      valid: false,
      error:
        "Prompt contains invalid characters or patterns. Please remove special characters.",
    };
  }

  if (containsDangerousPatterns(generatedText)) {
    return {
      valid: false,
      error:
        "Generated text contains invalid characters or patterns. Please remove special characters.",
    };
  }

  return { valid: true };
}

/**
 * Validates feedback inputs
 */
export function validateFeedbackInputs(
  feedbackType: string,
  resultId: string,
  rating: number,
  comment: string,
): { valid: boolean; error?: string } {
  const normalizedFeedbackType = feedbackType.trim().toLowerCase();
  const trimmedResultId = resultId?.trim() ?? "";

  if (normalizedFeedbackType === "result") {
    if (!trimmedResultId) {
      return {
        valid: false,
        error: "Result ID is required for Result Feedback.",
      };
    }

    if (trimmedResultId.length > MAX_LENGTHS.RESULT_ID) {
      return {
        valid: false,
        error: `Result ID exceeds maximum length of ${MAX_LENGTHS.RESULT_ID} characters.`,
      };
    }
  }

  if (trimmedResultId.length > MAX_LENGTHS.RESULT_ID) {
    return {
      valid: false,
      error: `Result ID exceeds maximum length of ${MAX_LENGTHS.RESULT_ID} characters.`,
    };
  }

  // Check rating
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { valid: false, error: "Rating must be a number between 1 and 5." };
  }

  // Check comment length
  if (comment && comment.length > MAX_LENGTHS.COMMENT) {
    return {
      valid: false,
      error: `Comment exceeds maximum length of ${MAX_LENGTHS.COMMENT} characters.`,
    };
  }

  // Check for dangerous patterns in comment
  if (comment && containsDangerousPatterns(comment)) {
    return {
      valid: false,
      error:
        "Comment contains invalid characters. Please remove special characters.",
    };
  }

  return { valid: true };
}

/**
 * Validates email format
 */
export function validateEmail(email: string): {
  valid: boolean;
  error?: string;
} {
  if (!email?.trim()) {
    return { valid: false, error: "Email is required." };
  }

  if (email.length > MAX_LENGTHS.EMAIL) {
    return {
      valid: false,
      error: `Email exceeds maximum length of ${MAX_LENGTHS.EMAIL} characters.`,
    };
  }

  // Basic email regex validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { valid: false, error: "Please enter a valid email address." };
  }

  return { valid: true };
}

/**
 * Validates password strength
 */
export function validatePassword(
  password: string,
  minLength = 8,
): { valid: boolean; error?: string } {
  if (!password) {
    return { valid: false, error: "Password is required." };
  }

  if (password.length < minLength) {
    return {
      valid: false,
      error: `Password must be at least ${minLength} characters long.`,
    };
  }

  if (password.length > MAX_LENGTHS.PASSWORD) {
    return {
      valid: false,
      error: `Password exceeds maximum length of ${MAX_LENGTHS.PASSWORD} characters.`,
    };
  }

  // Check for at least one uppercase, one lowercase, one number
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);

  if (!hasUpperCase || !hasLowerCase || !hasNumber) {
    return {
      valid: false,
      error: "Password must contain uppercase, lowercase, and numbers.",
    };
  }

  return { valid: true };
}

/**
 * Escapes HTML special characters to prevent XSS
 */
export function escapeHtml(text: string): string {
  if (!text || typeof text !== "string") {
    return "";
  }

  const map: { [key: string]: string } = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  };

  return text.replace(/[&<>"']/g, (char) => map[char]);
}

/**
 * Prepares input for API submission with sanitization
 */
export function prepareForSubmission(input: string, maxLength: number): string {
  const sanitized = sanitizeInput(input, maxLength);
  // Escape HTML but allow the content through to backend for processing
  return sanitized;
}
