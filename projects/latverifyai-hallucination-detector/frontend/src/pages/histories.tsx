import Topbar from '@/components/topbar';
import Sidebar from '@/components/sidebar';
import { formatDateWithSuffix } from '@/utils/date';
import Pagination from '@/components/pagination';
import { useState, useEffect } from 'react';
import {
  getHistory,
  HistoryItem,
  ClaimVerification,
  VerifierResult,
} from '@/lib/api';
import styles from '@/styles/main.module.css';

function claimClass(verdict: string) {
  if (verdict === 'supported') return styles.claimSupported;
  if (verdict === 'contradicted') return styles.claimContradicted;
  return styles.claimUnverifiable;
}

function sentenceVerdict(
  sentence: string,
  verification: ClaimVerification[] | undefined,
  index: number
): string {
  if (!verification) return 'unverifiable';
  const match =
    verification.find(
      (v) =>
        v.claim.toLowerCase().trim() === sentence.toLowerCase().trim() ||
        sentence
          .toLowerCase()
          .includes(v.claim.toLowerCase().substring(0, 20)) ||
        v.claim.toLowerCase().includes(sentence.toLowerCase().substring(0, 20))
    ) || verification[index];
  return match?.verdict ?? 'unverifiable';
}

export default function Histories() {
  const [selectedHistory, setSelectedHistory] = useState<HistoryItem | null>(
    null
  );
  const [historyData, setHistoryData] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedHistoryId, setCopiedHistoryId] = useState('');

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;
  const totalPages = Math.ceil(historyData.length / itemsPerPage);

  const paginatedHistory = historyData.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const copyHistoryId = async (value: string) => {
    if (!value) {
      return;
    }

    try {
      await navigator.clipboard.writeText(value);
      setCopiedHistoryId(value);
      window.setTimeout(() => setCopiedHistoryId(''), 1500);
    } catch {
      setError('Unable to copy the result ID right now.');
    }
  };

  useEffect(() => {
    async function loadHistory() {
      try {
        const data = await getHistory();
        setHistoryData(data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Failed to load history.'
        );
      } finally {
        setLoading(false);
      }
    }

    loadHistory();
  }, []);

  return (
    <div>
      <Topbar />

      <div style={{ display: 'flex' }}>
        <Sidebar />

        <main
          style={{
            flex: 1,
            minHeight: '100vh',
            background: 'var(--bg-base)',
            padding: '32px',
          }}
        >
          <div style={{ maxWidth: '1050px', margin: '0 auto' }}>
            <div className={styles.mainContent}>
              <h1 className={`${styles.pageTitle} ${styles.gradientText}`}>
                Submission History
              </h1>

              <p className={styles.pageSubtitle}>
                View past text analyses you&apos;ve submitted and their scores.
              </p>
            </div>

            <div
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderRadius: '22px',
                padding: '22px',
                boxShadow: '0 8px 24px rgba(93, 52, 168, 0.08)',
                border: '1px solid #eee7fb',
                marginTop: '20px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: '16px',
                  marginBottom: '22px',
                  flexWrap: 'wrap',
                }}
              >
                <h2
                  style={{
                    fontSize: '18px',
                    color: '#5b35e6',
                    margin: 0,
                  }}
                >
                  Your Submissions
                </h2>
              </div>

              {loading && (
                <p style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                  Loading history...
                </p>
              )}

              {error && (
                <p style={{ textAlign: 'center', color: 'red' }}>{error}</p>
              )}

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                }}
              >
                {paginatedHistory.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      border: '1px solid #ebe5f6',
                      borderRadius: '18px',
                      padding: '18px',
                      backgroundColor: 'var(--bg-surface)',
                      boxShadow: '0 4px 14px rgba(90, 59, 130, 0.05)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: '18px',
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          marginBottom: '10px',
                          flexWrap: 'wrap',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '12px',
                            color: 'var(--text-secondary)',
                            fontWeight: 600,
                          }}
                        >
                          Result ID:
                        </span>
                        <span
                          style={{
                            fontSize: '13px',
                            color: 'var(--text-primary)',
                            fontWeight: 700,
                            wordBreak: 'break-all',
                          }}
                        >
                          {item.id}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyHistoryId(item.id)}
                          style={{
                            padding: '6px 10px',
                            borderRadius: '10px',
                            border: '1px solid #e0d5f5',
                            backgroundColor: 'var(--bg-base)',
                            color: '#7c3aed',
                            cursor: 'pointer',
                            fontSize: '12px',
                            fontWeight: 600,
                          }}
                        >
                          {copiedHistoryId === item.id ? 'Copied' : 'Copy'}
                        </button>
                      </div>

                      <p
                        style={{
                          margin: '0 0 8px 0',
                          color: '#6b46c1',
                          fontWeight: '600',
                          fontSize: '14px',
                        }}
                      >
                        {formatDateWithSuffix(item.created_at)}
                      </p>

                      <h3
                        style={{
                          margin: '0 0 8px 0',
                          color: 'var(--text-primary)',
                          fontSize: '24px',
                          fontWeight: '700',
                        }}
                      >
                        {item.prompt.length > 40
                          ? item.prompt.slice(0, 40) + '...'
                          : item.prompt}
                      </h3>

                      <p
                        style={{
                          margin: 0,
                          color: 'var(--text-secondary)',
                          fontSize: '14px',
                        }}
                      >
                        {item.generated_text.length > 80
                          ? item.generated_text.slice(0, 80) + '...'
                          : item.generated_text}
                      </p>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-end',
                        gap: '12px',
                        minWidth: '220px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                        }}
                      >
                        <div
                          style={{
                            padding: '9px 14px',
                            borderRadius: '12px',
                            fontSize: '14px',
                            fontWeight: '600',
                            display: 'flex',
                            alignItems: 'center',
                            color: 'var(--text-primary)',
                            gap: '6px',
                          }}
                        >
                          <span>{item.score}%</span>
                          <span>{item.status}</span>
                        </div>

                        <button
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '8px 14px',
                            border: '1px solid #e9e0f6',
                            borderRadius: '10px',
                            cursor: 'pointer',
                            color: '#7c3aed',
                            fontSize: '14px',
                            fontWeight: 600,
                            backgroundColor: 'var(--bg-base)',
                            transition: 'all 0.2s ease',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = '#7c3aed';
                            e.currentTarget.style.color = 'var(--bg-surface)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = 'var(--bg-base)';
                            e.currentTarget.style.color = '#7c3aed';
                          }}
                          onClick={() => setSelectedHistory(item)}
                        >
                          View
                        </button>
                      </div>

                      <span
                        style={{
                          fontSize: '13px',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {new Date(item.created_at).toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            </div>
          </div>
        </main>
      </div>

      {selectedHistory && (
        <div
          onClick={() => setSelectedHistory(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(20, 16, 35, 0.45)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '24px',
            zIndex: 1000,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '760px',
              backgroundColor: 'var(--bg-base)',
              borderRadius: '20px',
              boxShadow: '0 24px 60px rgba(0,0,0,0.18)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                backgroundColor: 'var(--bg-base)',
                borderBottom: '1px solid var(--border-subtle)',
                padding: '22px 24px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '16px',
              }}
            >
              <div>
                <h2
                  style={{
                    margin: '0 0 6px 0',
                    fontSize: '26px',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                  }}
                >
                  Submission Details
                </h2>

                <p
                  style={{
                    margin: 0,
                    fontSize: '14px',
                    color: 'var(--text-primary)',
                  }}
                >
                  {formatDateWithSuffix(selectedHistory.created_at)}
                </p>
              </div>

              <button
                onClick={() => setSelectedHistory(null)}
                style={{
                  padding: '8px 12px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-base)',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                Close
              </button>
            </div>
            <div
              style={{
                padding: '24px',
                display: 'grid',
                gap: '18px',
                maxHeight: '75vh',
                overflowY: 'auto',
              }}
            >
              {/* Badges row */}
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                <div
                  style={{
                    padding: '8px 14px',
                    borderRadius: '999px',
                    fontSize: '14px',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                  }}
                >
                  {selectedHistory.status}
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 14px',
                    borderRadius: '999px',
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                    fontWeight: 700,
                  }}
                >
                  <span>Result ID: {selectedHistory.id}</span>
                  <button
                    type="button"
                    onClick={() => copyHistoryId(selectedHistory.id)}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--bg-base)',
                      color: 'var(--text-primary)',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: 700,
                    }}
                  >
                    {copiedHistoryId === selectedHistory.id ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <div
                  style={{
                    padding: '8px 14px',
                    borderRadius: '999px',
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                    fontWeight: 700,
                  }}
                >
                  Score: {selectedHistory.score}%
                </div>
              </div>

              {/* Stats grid */}
              {selectedHistory.sentence_count !== undefined && (
                <div className={styles.statsGrid} style={{ color: 'var(--text-primary)' }}>
                  {[
                    {
                      label: 'Sentences',
                      value: selectedHistory.sentence_count,
                    },
                    { label: 'Tokens', value: selectedHistory.token_count },
                    {
                      label: 'Claims',
                      value: selectedHistory.claims?.length ?? 0,
                    },
                    { label: 'Score', value: `${selectedHistory.score}%` },
                  ].map((stat) => (
                    <div key={stat.label} className={styles.statTile}>
                      <div className={styles.statValue}>{stat.value}</div>
                      <div className={styles.statLabel}>{stat.label}</div>
                    </div>
                  ))}
                </div>
              )}
              {/* Prompt */}
              <div>
                <h3
                  style={{
                    margin: '0 0 8px 0',
                    fontSize: '17px',
                    color: 'var(--text-primary)',
                  }}
                >
                  Prompt
                </h3>
                <div
                  style={{
                    backgroundColor: 'var(--bg-base)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '12px',
                    padding: '14px',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.7,
                    fontSize: '15px',
                  }}
                >
                  {selectedHistory.prompt}
                </div>
              </div>

              {/* Analyzed text with highlights */}
              {selectedHistory.sentences &&
                selectedHistory.sentences.length > 0 && (
                  <div className={styles.highlightCard}>
                    <div className={styles.highlightHeader}>
                      <h3 className={styles.sectionTitle} style={{ margin: 0 }}>
                        Analyzed Text
                      </h3>
                      <div className={styles.legend}>
                        <span className={styles.legendItem}>
                          <span
                            className={`${styles.legendDot} ${styles.legendDotVerified}`}
                          />
                          Verified
                        </span>
                        <span className={styles.legendItem}>
                          <span
                            className={`${styles.legendDot} ${styles.legendDotPartial}`}
                          />
                          Partially verified
                        </span>
                        <span className={styles.legendItem}>
                          <span
                            className={`${styles.legendDot} ${styles.legendDotUnverified}`}
                          />
                          Unverified
                        </span>
                      </div>
                    </div>
                    <div className={styles.highlightBody}>
                      <p className={styles.highlightPara}>
                        {selectedHistory.sentences.map((s, i) => {
                          const verdict = sentenceVerdict(
                            s,
                            selectedHistory.verification,
                            i
                          );
                          const cls =
                            verdict === 'supported' || verdict === 'verified'
                              ? styles.sentenceVerified
                              : verdict === 'contradicted' ||
                                  verdict === 'unverified' ||
                                  verdict === 'unverifiable'
                                ? styles.sentenceUnverified
                                : styles.sentencePartial;
                          return (
                            <span
                              key={i}
                              className={`${styles.sentenceHighlight} ${cls}`}
                            >
                              {s}{' '}
                            </span>
                          );
                        })}
                      </p>
                    </div>
                  </div>
                )}

              {/* Claim Verification */}
              {selectedHistory.verification &&
                selectedHistory.verification.length > 0 && (
                  <div>
                    <h3 className={styles.sectionTitle}>Claim Verification</h3>
                    <div className={styles.sentenceList}>
                      {selectedHistory.verification.map(
                        (v: ClaimVerification, i: number) => (
                          <div
                            key={i}
                            className={`${styles.claimItem} ${claimClass(v.verdict)}`}
                          >
                            <div className={styles.claimHeader}>
                              <span className={styles[`verdict_${v.verdict}`]}>
                                {v.verdict.toUpperCase()}
                              </span>
                              {v.disputed && (
                                <span className={styles.disputedBadge}>
                                  Disputed
                                </span>
                              )}
                              <span className={styles.confidence}>
                                {Math.round(v.confidence * 100)}%
                              </span>
                            </div>
                            <div>{v.claim}</div>
                            {v.breakdown?.length > 0 && (
                              <div className={styles.breakdownList}>
                                {v.breakdown.map(
                                  (b: VerifierResult, j: number) => (
                                    <div
                                      key={j}
                                      className={styles.breakdownItem}
                                    >
                                      <div className={styles.breakdownVerifier}>
                                        {b.verifier}
                                      </div>
                                      <div>
                                        <span
                                          className={
                                            styles[`verdict_${b.verdict}`]
                                          }
                                        >
                                          {b.verdict.toUpperCase()}
                                        </span>
                                        <span className={styles.confidence}>
                                          {' '}
                                          {Math.round(b.confidence * 100)}%
                                        </span>
                                        {b.source && (
                                          <span
                                            className={styles.breakdownSource}
                                          >
                                            {' '}
                                            — {b.source}
                                          </span>
                                        )}
                                      </div>
                                      {b.evidence && (
                                        <div
                                          className={styles.breakdownEvidence}
                                        >
                                          {b.evidence}
                                        </div>
                                      )}
                                    </div>
                                  )
                                )}
                              </div>
                            )}
                          </div>
                        )
                      )}
                    </div>
                  </div>
                )}

              {/* Verification Report */}
              {selectedHistory.report && (
                <div className={styles.reportSection}>
                  <div className={styles.reportTitle}>Verification Report</div>
                  <div className={styles.reportText}>
                    {selectedHistory.report}
                  </div>
                </div>
              )}

              {/* Keywords */}
              {selectedHistory.filtered_tokens &&
                selectedHistory.filtered_tokens.length > 0 && (
                  <div>
                    <h3 className={styles.sectionTitle}>Keywords</h3>
                    <div className={styles.keywords}>
                      {selectedHistory.filtered_tokens.map((t, i) => (
                        <span key={i} className={styles.keyword}>
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
