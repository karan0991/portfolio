import { FormEvent, useState } from "react";
import Topbar from "@/components/topbar";
import Sidebar from "@/components/sidebar";
import LiquidEther from "@/components/Animations/LiquidEther";
import { submitFeedback } from "@/lib/api";
import { validateFeedbackInputs, MAX_LENGTHS } from "@/utils/validation";
import styles from "@/styles/feedback.module.css";

const ratingOptions = [5, 4, 3, 2, 1];

type AlertState = { message: string; type: "success" | "error" | "" };

export default function FeedbackPage() {
  const [feedbackType, setFeedbackType] = useState("");
  const [resultId, setResultId] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [alert, setAlert] = useState<AlertState>({ message: "", type: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setAlert({ message: "", type: "" });

    // Validate inputs
    const validation = validateFeedbackInputs(
      feedbackType,
      resultId,
      rating,
      comment,
    );
    if (!validation.valid) {
      setAlert({ message: validation.error || "Invalid input", type: "error" });
      setIsSubmitting(false);
      return;
    }

    try {
      const response = await submitFeedback({
        feedbackType,
        resultId: resultId.trim() || undefined,
        rating,
        comment,
      });
      setAlert({
        message: response.result_id
          ? `Feedback saved for result ${response.result_id} with rating ${response.rating}.`
          : `Feedback saved with rating ${response.rating}.`,
        type: "success",
      });
      setComment("");
      setResultId("");
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to submit feedback.";
      setAlert({ message: errorMessage, type: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <Topbar />
      <div className={styles.wrapper}>
        <Sidebar />

        <main className={styles.main}>
          <div className={styles.ambient} />

          <section className={styles.layout}>
            <div className={styles.introCard}>
              <span className={styles.badge}>Feedback loop</span>

              <h1 className={styles.title}>
                Rate the result and help tune the detector.
              </h1>

              <p className={styles.text}>
                Each review gives us a cleaner signal. If a response looked
                wrong, uncertain, or surprisingly good, capture it here so the
                product keeps learning.
              </p>

              <div className={styles.list}>
                {[
                  "Use the result ID from the analysis page.",
                  "Rate accuracy from 1 to 5.",
                  "Add notes when the verdict needs context.",
                ].map((item) => (
                  <div key={item} className={styles.listItem}>
                    <div className={styles.dot} />
                    <span className={styles.listItemText}>{item}</span>
                  </div>
                ))}
              </div>

              <div className={styles.infoBox}>
                <p className={styles.infoTitle}>Why this page matters</p>
                <p className={styles.infoText}>
                  Feedback closes the loop between detection, review, and future
                  tuning.
                </p>
              </div>
            </div>

            <div className={styles.formCard}>
              <LiquidEther
                colors={["#6d4cff", "#ff9ffc", "#b19eef"]}
                autoDemo
                autoSpeed={0.35}
                autoIntensity={1.6}
                takeoverDuration={0.2}
                autoResumeDelay={900}
                autoRampDuration={0.55}
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  opacity: 0.85,
                }}
              />

              <form onSubmit={handleSubmit} className={styles.formOverlay}>
                <h2 className={styles.formTitle}>Send structured feedback</h2>
                <p className={styles.formText}>
                  Result Feedback needs a result ID. Other feedback types only
                  need a rating and an optional comment.
                </p>

                <div className={styles.formGrid}>
                  <label className={styles.fieldLabel}>
                    Type of FeedBack
                    <select
                      value={feedbackType}
                      onChange={(e) => {
                        const nextType = e.target.value;
                        setFeedbackType(nextType);

                        if (nextType !== "Result") {
                          setResultId("");
                        }
                      }}
                      className={styles.fieldInput}
                    >
                      <option style={{ color: "#333" }} value="">
                        Select type
                      </option>
                      <option style={{ color: "#333" }} value="Result">
                        Result Feedback
                      </option>
                      <option style={{ color: "#333" }} value="Detection">
                        Detection Feedback
                      </option>
                      <option style={{ color: "#333" }} value="General">
                        General Feedback
                      </option>
                      <option style={{ color: "#333" }} value="Bug">
                        Bug / Issue
                      </option>
                    </select>
                  </label>

                  {feedbackType === "Result" && (
                    <label className={styles.fieldLabel}>
                      Result ID
                      <input
                        value={resultId}
                        onChange={(event) => setResultId(event.target.value)}
                        placeholder="e.g. 12"
                        className={styles.fieldInput}
                        aria-required="true"
                      />
                    </label>
                  )}

                  <div className={styles.fieldBlock}>
                    <div className={styles.fieldLabel}>Rating</div>
                    <div className={styles.ratingGrid}>
                      {ratingOptions.map((option) => {
                        const isActive = rating === option;

                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => setRating(option)}
                            className={`${styles.ratingButton} ${isActive ? styles.ratingButtonActive : ""}`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className={styles.fieldLabel}>
                    Comment
                    <textarea
                      value={comment}
                      onChange={(event) => {
                        const text = event.target.value;
                        if (text.length <= MAX_LENGTHS.COMMENT) {
                          setComment(text);
                        }
                      }}
                      placeholder="What looked correct, incorrect, or ambiguous?"
                      rows={6}
                      className={`${styles.fieldInput} ${styles.commentInput}`}
                    />
                    <div className={styles.charCounterDisplay}>
                      {comment.length}/{MAX_LENGTHS.COMMENT} characters
                    </div>
                  </label>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`${styles.submitButton} ${isSubmitting ? styles.submitButtonDisabled : ""}`}
                  >
                    {isSubmitting ? "Submitting..." : "Submit feedback"}
                  </button>

                  {alert.message ? (
                    <div
                      className={`${styles.messageBox} ${
                        alert.type === "error"
                          ? styles.messageBoxError
                          : styles.messageBoxSuccess
                      }`}
                    >
                      {alert.type === "error" ? "⚠️ " : "✓ "}
                      {alert.message}
                    </div>
                  ) : null}
                </div>
              </form>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
