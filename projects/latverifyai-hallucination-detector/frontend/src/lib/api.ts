import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/firebase/config";

const BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:8000";

async function getAuthToken(): Promise<string> {
  const currentUser = auth.currentUser;
  if (currentUser) {
    return currentUser.getIdToken();
  }

  return new Promise<string>((resolve, reject) => {
    const unsubscribe = onAuthStateChanged(
      auth,
      async (user) => {
        unsubscribe();

        if (!user) {
          reject(new Error("You must be signed in to access this data."));
          return;
        }

        try {
          resolve(await user.getIdToken());
        } catch (error) {
          reject(error);
        }
      },
      reject,
    );
  });
}

async function authedFetch<T>(
  path: string,
  options?: RequestInit & { useBackend?: boolean },
): Promise<T> {
  const token = await getAuthToken();
  const headers = new Headers(options?.headers);
  headers.set("Authorization", `Bearer ${token}`);

  const useBackend = options?.useBackend ?? true;
  const url = useBackend ? `${BASE_URL}${path}` : path;

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { useBackend: _, ...fetchOptions } = options ?? {};

  const res = await fetch(url, {
    ...fetchOptions,
    headers,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? err.detail ?? "Request failed.");
  }

  return res.json();
}

export type TripleItem = {
  sentence: string;
  subject: string | null;
  predicate: string | null;
  object: string | null;
};

export type VerifierResult = {
  verifier: string;
  verdict: "supported" | "contradicted" | "unverifiable";
  confidence: number;
  evidence: string | null;
  source: string | null;
};

export type ClaimVerification = {
  claim: string;
  verdict: "supported" | "contradicted" | "unverifiable";
  confidence: number;
  correction: string | null;
  evidence: string | null;
  evidence_source: string | null;
  breakdown: VerifierResult[];
  disputed?: boolean;
};

export type DetectResponse = {
  status: string;
  firestore_id?: string | null;
  received_text: string;
  cleaned_text: string;
  sentences: string[];
  tokens: string[];
  filtered_tokens: string[];
  claims: string[];
  triples: TripleItem[];
  sentence_count: number;
  token_count: number;
  score: number;
  verification: ClaimVerification[];
  corrected_output: string;
  report: string;
  message: string;
};

export type HistoryItem = {
  id: string;
  prompt: string;
  generated_text: string;
  cleaned_text?: string;
  filtered_tokens?: string[];
  sentences?: string[];
  claims?: string[];
  triples?: TripleItem[];
  status: string;
  score: number;
  created_at: string;
  verification?: ClaimVerification[];
  sentence_count?: number;
  token_count?: number;
  report?: string;
  corrected_output?: string;
};

export type FeedbackResponse = {
  status: string;
  result_id: string;
  rating: number;
  comment: string;
  feedback_type?: string;
};

export function detectHallucination(prompt: string, generatedText: string) {
  return authedFetch<DetectResponse>("/detect", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt,
      generated_text: generatedText,
    }),
  });
}

export function getHistory() {
  return authedFetch<HistoryItem[]>("/api/history", {
    useBackend: false,
  });
}

async function authedFetchBlob(path: string, options?: RequestInit): Promise<Blob> {
  const token = await getAuthToken();
  const headers = new Headers(options?.headers);
  headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? err.detail ?? "Request failed.");
  }
  return res.blob();
}

export async function downloadReport(
  result: DetectResponse & { result_id?: string },
  prompt: string,
  theme: "dark" | "light" = "dark",
): Promise<void> {
  const blob = await authedFetchBlob("/report", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt,
      generated_text: result.received_text,
      score: result.score,
      status: result.status,
      verification: result.verification,
      report: result.report,
      sentence_count: result.sentence_count,
      token_count: result.token_count,
      claims: result.claims,
      result_id: result.firestore_id ?? result.result_id ?? null,
      theme,
    }),
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `verification-report-${Date.now()}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function submitFeedback({
  feedbackType,
  resultId,
  rating,
  comment = "",
}: {
  feedbackType: string;
  resultId?: string;
  rating: number;
  comment?: string;
}) {
  return authedFetch<FeedbackResponse>("/api/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      feedback_type: feedbackType,
      ...(resultId ? { result_id: resultId } : {}),
      rating,
      comment,
    }),
    useBackend: false,
  });
}

export type DailyUsageItem = {
  date: string;
  count: number;
};

export type UsageStatsResponse = {
  daily_usage: DailyUsageItem[];
  avg_chars: number;
  total_analyses_30d: number;
  total_chars_30d: number;
};

export function getUsageStats() {
  return authedFetch<UsageStatsResponse>("/api/usage/stats", {
    useBackend: false,
  });
}

