import { useState } from "react";
import { useRouter } from "next/router";
import Topbar from "@/components/topbar";
import Sidebar from "@/components/sidebar";
import styles from "@/styles/main.module.css";
import { Shield, Loader2, Lock, Info, X } from "lucide-react";
import ScoreGauge from "@/components/scoreGauge";
import { useSubscription } from "@/hooks/useSubscription";
import { useTheme } from "next-themes";

import {
  detectHallucination,
  downloadReport,
  DetectResponse,
  ClaimVerification,
  VerifierResult,
} from "@/lib/api";

type TrustLevel = "obvious" | "clear" | "likely" | "uncertain" | "inconclusive";

function trustLabel(confidence: number): { label: string; level: TrustLevel } {
  if (confidence >= 0.82) return { label: "Definite",     level: "obvious" };
  if (confidence >= 0.63) return { label: "Clear",        level: "clear" };
  if (confidence >= 0.44) return { label: "Likely",       level: "likely" };
  if (confidence >= 0.25) return { label: "Uncertain",    level: "uncertain" };
  return                         { label: "Inconclusive", level: "inconclusive" };
}

function claimClass(verdict: string) {
  if (verdict === "supported") return styles.claimSupported;
  if (verdict === "contradicted") return styles.claimContradicted;
  return styles.claimUnverifiable;
}

function sentenceVerdict(sentence: string, verification: ClaimVerification[] | undefined, index: number): string {
  if (!verification) return "unverifiable";
  const match =
    verification.find((v) =>
      v.claim.toLowerCase().trim() === sentence.toLowerCase().trim() ||
      sentence.toLowerCase().includes(v.claim.toLowerCase().substring(0, 20)) ||
      v.claim.toLowerCase().includes(sentence.toLowerCase().substring(0, 20))
    ) || verification[index];
  return match?.verdict ?? "unverifiable";
}

export default function MainPage() {
  const router = useRouter();
  const [inputPrompt, setInputPrompt] = useState("");
  const [inputText, setInputText] = useState("");
  const [result, setResult] = useState<DetectResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copiedText, setCopiedText] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const { theme } = useTheme();
  const { tier, usage, limits, isLoading: subLoading, refresh } = useSubscription();

  const promptWordCount =
    inputPrompt.trim() === "" ? 0 : inputPrompt.trim().split(/\s+/).length;
  const textWordCount =
    inputText.trim() === "" ? 0 : inputText.trim().split(/\s+/).length;
  const textCharCount = inputText.length;
  const charLimitPercent = limits.max_chars > 0 ? (textCharCount / limits.max_chars) * 100 : 0;
  const isOverCharLimit = textCharCount > limits.max_chars;
  const isOverAnalysisLimit = usage >= limits.max_analyses;
  const canDownload = limits.can_download_report;

  const copyText = async (value: string, label: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedText(label);
      window.setTimeout(() => setCopiedText(""), 1500);
    } catch {
      setError("Unable to copy the result ID right now.");
    }
  };

  const handleDownload = async () => {
    if (!result) return;
    setDownloading(true);
    try {
      await downloadReport(result, inputPrompt, theme === "dark" ? "dark" : "light");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate report.");
    } finally {
      setDownloading(false);
    }
  };

  const handleAnalyze = async () => {
    setError("");
    setResult(null);
    if (!inputPrompt.trim() || !inputText.trim()) {
      setError("Please enter both a prompt and text before analyzing.");
      return;
    }
    if (isOverCharLimit) {
      setError(`Text exceeds your ${tier.charAt(0).toUpperCase() + tier.slice(1)} plan limit of ${limits.max_chars.toLocaleString()} characters. Please shorten your text or upgrade your plan.`);
      return;
    }
    if (isOverAnalysisLimit) {
      setError(`You've used all ${limits.max_analyses} analyses for this month on your ${tier.charAt(0).toUpperCase() + tier.slice(1)} plan. Please upgrade to continue.`);
      return;
    }
    setLoading(true);
    try {
      const data = await detectHallucination(inputPrompt, inputText);
      setResult(data);
      await refresh();
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to connect to backend.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePaste = (e: any, setter: (value: string) => void) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData('text');
    // Replace single newlines with spaces, but keep double newlines (paragraphs)
    const cleanedText = pastedText
      .replace(/\r\n/g, '\n')
      .replace(/([^\n])\n([^\n])/g, '$1 $2');
    
    const target = e.target;
    const start = target.selectionStart;
    const end = target.selectionEnd;
    const currentValue = target.value;
    
    const newValue = currentValue.substring(0, start) + cleanedText + currentValue.substring(end);
    setter(newValue);
    
    setTimeout(() => {
      target.selectionStart = target.selectionEnd = start + cleanedText.length;
    }, 0);
  };

  function getAccuracyLabel(score: number) {
    if (score >= 80) return { icon: "✓", text: "High confidence in content accuracy", colorClass: styles.accuracyGood };
    if (score >= 60) return { icon: "⚠", text: "Moderate confidence — review carefully", colorClass: styles.accuracyMid };
    return { icon: "⚠", text: "Low confidence — verify claims", colorClass: styles.accuracyBad };
  }

  return (
    <div className={styles.page}>

      {/* Loading Overlay */}
      {loading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white rounded-2xl shadow-2xl p-8 flex flex-col items-center gap-6 animate-in zoom-in duration-300">
            <div className="relative">
              <div className="w-20 h-20 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-full flex items-center justify-center animate-pulse">
                <Shield className="w-10 h-10 text-white" />
              </div>
              <Loader2 className="w-24 h-24 text-purple-600 animate-spin absolute -inset-2" />
            </div>
            <div className="text-center">
              <h3 className="text-xl text-slate-800 mb-2">Analysis in Progress</h3>
              <p className="text-sm text-slate-600">Detecting hallucinations in your content...</p>
            </div>
            <div className="flex gap-2">
              <div className={styles.bounceDot} />
              <div className={styles.bounceDot} />
              <div className={styles.bounceDot} />
            </div>
          </div>
        </div>
      )}

      <Topbar />
      <div className={styles.layout}>
        <Sidebar />

        <main className={styles.main}>

          {/* Header */}
          <div className={styles.headerWrap}>
            <h1 className={`${styles.pageTitle} ${styles.gradientText}`}>
              Detect Hallucinations in LLM Responses
            </h1>
            <p className="text-sm text-slate-600">
              Paste your text below to check if content is{" "}
              <span className="text-green-600 font-medium">Verified</span>,{" "}
              <span className="text-red-600 font-medium">Unverified</span>, or{" "}
              <span className="text-amber-600 font-medium">Partially Verified</span>.
            </p>
            <button
              type="button"
              className={styles.infoButton}
              onClick={() => setInfoOpen(true)}
              aria-label="How verification works"
            >
              <Info size={14} />
              How scoring &amp; verification works
            </button>
          </div>

          {/* Info panel overlay */}
          {infoOpen && (
            <>
              <div className={styles.infoOverlay} onClick={() => setInfoOpen(false)} />
              <div className={styles.infoPanel}>
                <div className={styles.infoPanelHeader}>
                  <span className={styles.infoPanelTitle}>How Verification Works</span>
                  <button type="button" className={styles.infoPanelClose} onClick={() => setInfoOpen(false)} title="Close">
                    <X size={18} />
                  </button>
                </div>

                <div className={styles.infoPanelBody}>

                  {/* Score */}
                  <div className={styles.infoSection}>
                    <div className={styles.infoSectionTitle}>📊 How the Score is Calculated</div>
                    <p className={styles.infoText}>
                      The score only counts claims with a <strong>definitive verdict</strong>.
                    </p>
                    <div className={styles.infoFormula}>
                      Score = Supported ÷ (Supported + Contradicted) × 100%
                    </div>
                    <p className={styles.infoText}>
                      <strong>0% does not mean everything is wrong.</strong> If all claims come back as
                      Unverifiable meaning the system couldn&apos;t confirm or deny them — the score
                      shows 0% because there are no definitive verdicts to calculate from.
                    </p>
                    <div className={styles.infoStatusRow}>
                      <span className={styles.infoStatusVerified}>Verified ≥ 75%</span>
                      <span className={styles.infoStatusPartial}>Partially Verified ≥ 40%</span>
                      <span className={styles.infoStatusUnverified}>Unverified &lt; 40%</span>
                    </div>
                  </div>

                  {/* Verdicts */}
                  <div className={styles.infoSection}>
                    <div className={styles.infoSectionTitle}>🏷 The Three Verdicts</div>
                    <div className={styles.infoVerdictRow}>
                      <span className={styles.infoVerdictSupported}>SUPPORTED</span>
                      <span className={styles.infoText}>Evidence confirms the claim is factually accurate.</span>
                    </div>
                    <div className={styles.infoVerdictRow}>
                      <span className={styles.infoVerdictContradicted}>CONTRADICTED</span>
                      <span className={styles.infoText}>Evidence gives a different value for the same fact (different city, year, or person).</span>
                    </div>
                    <div className={styles.infoVerdictRow}>
                      <span className={styles.infoVerdictUnverifiable}>UNVERIFIABLE</span>
                      <span className={styles.infoText}>The system couldn&apos;t find enough evidence to confirm or deny the claim. This is neutral — it does not count against your score.</span>
                    </div>
                  </div>

                  {/* Disputed */}
                  <div className={styles.infoSection}>
                    <div className={styles.infoSectionTitle}>⚠ Disputed Claims</div>
                    <p className={styles.infoText}>
                      When the two verifiers disagree — one says <strong>Supported</strong> and the other says <strong>Contradicted</strong> — the claim is marked <strong>Disputed</strong> and resolved conservatively as <strong>Unverifiable</strong>.
                      This prevents the system from confidently calling something false when there&apos;s mixed evidence.
                    </p>
                  </div>

                  {/* Confidence */}
                  <div className={styles.infoSection}>
                    <div className={styles.infoSectionTitle}>🎯 Confidence Levels</div>
                    <div className={styles.infoConfidenceGrid}>
                      <div className={`${styles.infoConfidencePill} ${styles.infoConfDefinite}`}><strong>Definite</strong> ≥ 82%</div>
                      <div className={`${styles.infoConfidencePill} ${styles.infoConfClear}`}><strong>Clear</strong> ≥ 63%</div>
                      <div className={`${styles.infoConfidencePill} ${styles.infoConfLikely}`}><strong>Likely</strong> ≥ 44%</div>
                      <div className={`${styles.infoConfidencePill} ${styles.infoConfUncertain}`}><strong>Uncertain</strong> ≥ 25%</div>
                      <div className={`${styles.infoConfidencePill} ${styles.infoConfInconclusive}`}><strong>Inconclusive</strong> &lt; 25%</div>
                    </div>
                  </div>

                  {/* Dual verifier */}
                  <div className={styles.infoSection}>
                    <div className={styles.infoSectionTitle}>🔍 Two Verifiers Run in Parallel</div>
                    <div className={styles.infoVerifierRow}>
                      <div className={styles.infoVerifierCard}>
                        <div className={styles.infoVerifierName}>Gemini AI</div>
                        <div className={styles.infoText}>Uses its own training knowledge to classify each claim — no external search needed.</div>
                      </div>
                      <div className={styles.infoVerifierCard}>
                        <div className={styles.infoVerifierName}>RAG — Wikipedia / Wikidata</div>
                        <div className={styles.infoText}>Fetches live evidence from Wikipedia and Wikidata, then reasons over it using Gemini.</div>
                      </div>
                    </div>
                    <p className={`${styles.infoText} ${styles.infoTextSpaced}`}>
                      Both verifiers receive equal weight. The final verdict is the one with the highest combined confidence.
                    </p>
                  </div>

                  {/* Tips */}
                  <div className={styles.infoSection}>
                    <div className={styles.infoSectionTitle}>💡 Tips for Better Results</div>
                    <ul className={styles.infoTipsList}>
                      <li><strong>Use separate sentences for each fact.</strong> A compound sentence like <em>&ldquo;X is true and Y is false&rdquo;</em> may be classified as a single mixed claim and returned as Unverifiable, giving a 0% score even when parts are correct.</li>
                      <li><strong>Include proper nouns.</strong> Claims with names, places, and dates give the RAG verifier a clear search target and produce more accurate results.</li>
                      <li><strong>Avoid opinion or instruction text.</strong> Sentences like &ldquo;You should do X&rdquo; or &ldquo;This is interesting&rdquo; are not factual claims and will be filtered or returned as Unverifiable.</li>
                      <li><strong>A low score doesn&apos;t always mean hallucination.</strong> It may mean the text contains claims the system couldn&apos;t find evidence for — unusual topics, very recent events, or highly specific details.</li>
                    </ul>
                  </div>

                </div>
              </div>
            </>
          )}

          <div className={styles.panels}>

            {/* INPUT PANEL */}
            <div className={styles.panel}>

              {/* Prompt field */}
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Prompt</label>
                <textarea
                  value={inputPrompt}
                  onChange={(e) => setInputPrompt(e.target.value)}
                  onPaste={(e) => handlePaste(e, setInputPrompt)}
                  placeholder="What did you ask the AI?"
                  className={`${styles.textarea} ${styles.textareaPrompt}`}
                  spellCheck="false"
                />
                <div className={styles.fieldMeta}>
                  <span>{promptWordCount} words</span>
                </div>
              </div>

              {/* Generated text field */}
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>LLM Response</label>
                <textarea
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onPaste={(e) => handlePaste(e, setInputText)}
                  placeholder="Paste the AI-generated text to verify..."
                  className={`${styles.textarea} ${styles.textareaText}`}
                  spellCheck="false"
                />
                <div className={styles.fieldMeta}>
                  <span>{textWordCount} words</span>
                  <span className={isOverCharLimit ? styles.charCountOver : charLimitPercent > 80 ? styles.charCountWarn : styles.charCountNormal}>
                    {textCharCount.toLocaleString()} / {limits.max_chars.toLocaleString()} chars
                  </span>
                </div>
                <div className={styles.charLimitTrack}>
                  {/* eslint-disable-next-line react/forbid-component-props */}
                  <div
                    className={`${styles.charLimitFill} ${isOverCharLimit ? styles.charLimitOver : charLimitPercent > 80 ? styles.charLimitWarn : ""}`}
                    style={{ "--fill-pct": `${Math.min(charLimitPercent, 100)}%` } as React.CSSProperties}
                  />
                </div>
              </div>

              {/* Usage indicator */}
              {!subLoading && (
                <div className={`${styles.usageRow} ${isOverAnalysisLimit ? styles.usageRowOver : ""}`}>
                  <span className={styles.usageText}>
                    {usage} / {limits.max_analyses.toLocaleString()} analyses this month
                  </span>
                  <span className={`${styles.tierBadge} ${styles[`tier_${tier}`]}`}>
                    {tier}
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={handleAnalyze}
                disabled={loading || isOverCharLimit || isOverAnalysisLimit}
                className={styles.analyzeButton}
              >
                {loading
                  ? "Analyzing..."
                  : isOverAnalysisLimit
                  ? "Monthly Limit Reached — Upgrade"
                  : isOverCharLimit
                  ? "Text Too Long — Shorten or Upgrade"
                  : "Analyze for Hallucinations"}
              </button>

              {isOverAnalysisLimit && (
                <button
                  type="button"
                  onClick={() => router.push("/pricing")}
                  className={styles.upgradeButton}
                >
                  View Upgrade Options →
                </button>
              )}
            </div>

            {/* RESULTS PANEL */}
            <div className={styles.panel}>
              <h2 className={styles.panelTitle}>RESULTS PANEL</h2>

              {!result && !error && !loading && (
                <p className={styles.placeholder}>Your analyzed text will appear here.</p>
              )}

              {loading && <p className={styles.loadingText}>Analyzing...</p>}

              {error && <p className={styles.errorBox}>{error}</p>}

              {result && (
                <div className={styles.resultsColumns}>

                  {/* LEFT — Summary column */}
                  <div className={styles.summaryColumn}>

                    {/* Result ID card */}
                    {result.firestore_id && (
                      <div className={styles.summaryCard}>
                        <div className={styles.resultIdInner}>
                          <div>
                            <div className={styles.summaryCardLabel}>Result ID</div>
                            <div className={styles.resultIdValue}>{result.firestore_id}</div>
                          </div>
                          <button
                            type="button"
                            className={styles.copyButton}
                            onClick={() => copyText(result.firestore_id as string, "result")}
                          >
                            {copiedText === "result" ? "Copied" : "Copy"}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Gauge card */}
                    <div className={styles.summaryCard}>
                      <div className={styles.gaugeWrap}>
                        <ScoreGauge score={result.score} />
                      </div>
                      <div className={`${styles.accuracyBadge} ${getAccuracyLabel(result.score).colorClass}`}>
                        <div className={styles.accuracyBadgeTitle}>Accuracy score</div>
                        <div className={styles.accuracyBadgeText}>
                          {getAccuracyLabel(result.score).icon} {getAccuracyLabel(result.score).text}
                        </div>
                      </div>
                    </div>

                    {/* Stats card */}
                    <div className={styles.summaryCard}>
                      <div className={styles.summaryCardLabel} style={{ marginBottom: "10px" }}>Summary</div>
                      <div className={styles.statsGrid}>
                        {[
                          { label: "Sentences", value: result.sentence_count },
                          { label: "Tokens", value: result.token_count },
                          { label: "Claims", value: result.claims.length },
                          { label: "Score", value: `${result.score}%` },
                        ].map((stat) => (
                          <div key={stat.label} className={styles.statTile}>
                            <div className={styles.statValue}>{stat.value}</div>
                            <div className={styles.statLabel}>{stat.label}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Download — gated by subscription tier */}
                    {canDownload ? (
                      <div className={styles.summaryCard}>
                        <button
                          type="button"
                          onClick={handleDownload}
                          disabled={downloading}
                          className={styles.analyzeButton}
                        >
                          {downloading ? "Generating PDF..." : "Download Verification Report"}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => router.push("/pricing")}
                        className={styles.analyzeButton}
                        style={{
                          background: "#f1f5f9",
                          border: "1px solid #e2e8f0",
                          color: "#64748b",
                          boxShadow: "none",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "8px",
                        }}
                      >
                        <Lock size={16} />
                        Upgrade to Pro to Download Reports
                      </button>
                    )}

                  </div>{/* end summaryColumn */}

                  {/* RIGHT — Detail column */}
                  <div className={styles.detailColumn}>

                    {/* Analyzed Text with color-coded highlights */}
                    <div className={styles.highlightCard}>
                      <div className={styles.highlightHeader}>
                        <h3 className={styles.sectionTitle} style={{ margin: 0 }}>Analyzed Text</h3>
                        <div className={styles.legend}>
                          <span className={styles.legendItem}>
                            <span className={`${styles.legendDot} ${styles.legendDotVerified}`} />
                            Verified
                          </span>
                          <span className={styles.legendItem}>
                            <span className={`${styles.legendDot} ${styles.legendDotPartial}`} />
                            Partially verified
                          </span>
                          <span className={styles.legendItem}>
                            <span className={`${styles.legendDot} ${styles.legendDotUnverified}`} />
                            Unverified
                          </span>
                        </div>
                      </div>
                      <div className={styles.highlightBody}>
                        <p className={styles.highlightPara}>
                          {result.sentences.map((s, i) => {
                            const verdict = sentenceVerdict(s, result.verification, i);
                            const cls =
                              verdict === "supported" || verdict === "verified"
                                ? styles.sentenceVerified
                                : verdict === "contradicted" || verdict === "unverified" || verdict === "unverifiable"
                                ? styles.sentenceUnverified
                                : styles.sentencePartial;
                            return (
                              <span key={i} className={`${styles.sentenceHighlight} ${cls}`}>
                                {s}{" "}
                              </span>
                            );
                          })}
                        </p>
                      </div>
                    </div>

                    {/* Claim Verification */}
                    {result.verification?.length > 0 && (
                      <div>
                        <h3 className={styles.sectionTitle}>Claim Verification</h3>
                        <div className={styles.sentenceList}>
                          {result.verification.map((v: ClaimVerification, i: number) => (
                            <div
                              key={i}
                              className={`${styles.claimItem} ${claimClass(v.verdict)}`}
                            >
                              <div className={styles.claimHeader}>
                                <span className={styles[`verdict_${v.verdict}`]}>
                                  {v.verdict.toUpperCase()}
                                </span>
                                {v.disputed && (
                                  <span className={styles.disputedBadge}>Disputed</span>
                                )}
                                <span className={`${styles.trustBadge} ${styles[`trust_${trustLabel(v.confidence).level}`]}`}>
                                  {trustLabel(v.confidence).label}
                                </span>
                              </div>
                              <div>{v.claim}</div>

                              {v.breakdown?.length > 0 && (
                                <div className={styles.breakdownList}>
                                  {v.breakdown.map((b: VerifierResult, j: number) => (
                                    <div key={j} className={styles.breakdownItem}>
                                      <div className={styles.breakdownVerifier}>{b.verifier}</div>
                                      <div>
                                        <span className={styles[`verdict_${b.verdict}`]}>
                                          {b.verdict.toUpperCase()}
                                        </span>
                                        <span className={`${styles.trustBadge} ${styles[`trust_${trustLabel(b.confidence).level}`]}`}>
                                          {trustLabel(b.confidence).label}
                                        </span>
                                        {b.source && (
                                          <span className={styles.breakdownSource}>
                                            {" — "}{b.source}
                                          </span>
                                        )}
                                      </div>
                                      {b.evidence && (
                                        <div className={styles.breakdownEvidence}>{b.evidence}</div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Verification Report */}
                    {result.report && (
                      <div className={styles.reportSection}>
                        <div className={styles.reportTitle}>Verification Report</div>
                        <div className={styles.reportText}>{result.report}</div>
                      </div>
                    )}

                    {/* Keywords */}
                    <div>
                      <h3 className={styles.sectionTitle}>Keywords</h3>
                      <div className={styles.keywords}>
                        {result.filtered_tokens.map((t, i) => (
                          <span key={i} className={styles.keyword}>{t}</span>
                        ))}
                      </div>
                    </div>

                  </div>{/* end detailColumn */}

                </div>
              )}
            </div>

          </div>
        </main>
      </div>
    </div>
  );
}
