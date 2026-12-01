import { useRouter } from 'next/router';
import { useEffect } from 'react';
import Topbar from '@/components/topbar';
import Sidebar from '@/components/sidebar';
import LiquidEther from '@/components/Animations/LiquidEther';
import MagicBento from '@/components/Animations/MagicBento';
import styles from '@/styles/about.module.css';



const productCards = [
  {
    label: '01',
    title: 'Claim tracing',
    description:
      'Break responses into claims so each statement can be checked against evidence.',
    color: 'linear-gradient(135deg, #5a3fbf 0%, #4520a0 100%)',
  },
  {
    label: '02',
    title: 'Verification signals',
    description:
      'Mark outputs as verified, unverified, or partially supported for faster review.',
    color: 'linear-gradient(135deg, #6f47d8 0%, #5a3fbf 100%)',
  },
  {
    label: '03',
    title: 'Feedback loop',
    description:
      'Collect user feedback after analysis to continuously improve model review quality.',
    color: 'linear-gradient(135deg, #7a5cbf 0%, #6f47d8 100%)',
  },
  {
    label: '04',
    title: 'Review history',
    description:
      'Store prior checks so prompts, claims, and outcomes can be revisited later.',
    color: 'linear-gradient(135deg, #5a3fbf 0%, #cc66ff 100%)',
  },
  {
    label: '05',
    title: 'Fast triage',
    description:
      'Use a scan-friendly UI to speed editorial, QA, and trust checks in daily workflows.',
    color: 'linear-gradient(135deg, #6f47d8 0%, #b91565 100%)',
  },
  {
    label: '06',
    title: 'LLM safety',
    description:
      'Reduce hallucination risk before outputs reach users, reports, or automated systems.',
    color: 'linear-gradient(135deg, #8968d0 0%, #d43f7a 100%)',
  },
];

const steps = [
  {
    title: 'Paste the response',
    description:
      'Submit model output from the analysis screen to start evidence-based inspection.',
  },
  {
    title: 'Review verification',
    description:
      'Check claim-level verdicts and identify which parts are supported or uncertain.',
  },
  {
    title: 'Capture feedback',
    description:
      'Log reviewer feedback to strengthen the product and improve future evaluations.',
  },
];

const stats = [
  { value: '2014', label: 'company founded' },
  { value: 'ISO', label: 'certified' },
  { value: '201-501', label: 'employees' },
  { value: '3', label: 'verdict states' },
];

export default function AboutPage() {
  const router = useRouter();

  useEffect(() => {
  if (window.location.hash === "#features") {
    setTimeout(() => {
      const el = document.getElementById("features");
      if (el) {
        const y = el.getBoundingClientRect().top + window.scrollY - 80; // 80px offset for topbar
        window.scrollTo({ top: y, behavior: "smooth" });
      }
    }, 500);
  }
}, []);

  return (
    <div className={styles.page}>
      <Topbar />
      <div style={{ display: 'flex' }}>
        <Sidebar />

        <main className={styles.main}>
          <div className={styles.ambient} />

          <section className={styles.heroGrid}>
            <div className={styles.heroCard}>
              <span className={styles.badge}>About Company</span>

              <div className={styles.logoContainer}>
                <img
                  src="/Clogo3.png"
                  alt="LatMatrix logo"
                  className={styles.heroLogo}
                />
              </div>

              <p className={styles.text}>
                LatMatrix is an India-based, ISO certified software development
                company specializing in AI/ML, Cloud, and full-stack
                engineering. This product helps teams detect hallucinations
                early using claim-level verification, review history, and
                feedback-driven improvement.
              </p>

              <div className={styles.buttonRow}>
                <button
                  onClick={() => router.push('/main')}
                  className={styles.buttonPrimary}
                >
                  Open detector
                </button>

                <button
                  onClick={() => router.push('/feedback')}
                  className={styles.buttonSecondary}
                >
                  Leave feedback
                </button>
              </div>

              <div className={styles.statsGrid}>
                {stats.map((stat) => (
                  <div key={stat.label} className={styles.statCard}>
                    <div className={styles.statValue}>{stat.value}</div>
                    <div className={styles.statLabel}>{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className={styles.visualCard}>
              <LiquidEther
                colors={['#6d4cff', '#ff9ffc', '#b19eef']}
                autoDemo
                autoSpeed={0.45}
                autoIntensity={1.9}
                takeoverDuration={0.2}
                autoResumeDelay={700}
                autoRampDuration={0.5}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  opacity: 0.95,
                }}
              />

              <div className={styles.visualOverlay}>
                <p className={styles.visualLabel}>Who we are + What we built</p>
                <h2 className={styles.visualTitle}>
                  Quality-first engineering with practical LLM safety tooling.
                </h2>
                <p className={styles.visualText}>
                  The company mission centers on trust and long-term client
                  relationships, while the product focuses on reliable
                  verification of AI-generated content.
                </p>
              </div>
            </div>
          </section>

          <section className={styles.companySection}>
            <div className={styles.companyHeader}>
              <h2>About LatMatrix</h2>
              <p>Quality-first engineering with practical LLM safety tooling</p>
            </div>

            <div className={styles.companyContent}>
              <div className={styles.companyText}>
                <h3>Who We Are</h3>
                <p>
                  Founded in 2014, LatMatrix operates as a mid-size IT services
                  company with 201-501 employees. Our mission is centered on
                  quality and trust, with long-term value as a key outcome of
                  every engagement.
                </p>
                <p>
                  We are ISO certified and focused on process quality,
                  reliability, and trusted service delivery. Specialized in
                  AI/ML, Cloud, and full-stack technologies across product and
                  enterprise workloads.
                </p>
              </div>

              <div className={styles.companyImage}>
                <img
                  src="/pic8-AoPWKEBXPQhgRXnv.png"
                  alt="LatMatrix Office"
                  className={styles.companyImg}
                />
              </div>
            </div>
          </section>

          <section className={styles.section} id="features">
            <div className={styles.sectionHeader}>
              <p className={styles.sectionKicker}>About the product</p>
              <h2 className={styles.sectionTitle}>
                LLM Hallucination Detector capabilities.
              </h2>
            </div>

            <MagicBento
              cards={productCards}
              enableStars={false}
              enableSpotlight
              enableBorderGlow
              enableTilt={false}
              enableMagnetism={false}
              clickEffect={false}
              textAutoHide={false}
              spotlightRadius={260}
              glowColor="109, 76, 255"
            />
          </section>

          <section className={styles.stepsGrid}>
            {steps.map((step, index) => (
              <div key={step.title} className={styles.stepCard}>
                <div className={styles.stepIndex}>0{index + 1}</div>
                <h3 className={styles.stepTitle}>{step.title}</h3>
                <p className={styles.stepText}>{step.description}</p>
              </div>
            ))}
          </section>
        </main>
      </div>
    </div>
  );
}
