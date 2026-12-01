import { useRouter } from "next/router";
import { MovingGallery } from "@/components/landingPageAnimation/MovingGallery";
import { auth } from "@/firebase/config";

export default function LandingPage() {
  const router = useRouter();

  const requireAuth = (callback: () => void) => {
    if (!auth.currentUser) {
      router.push("/signin");
    } else {
      callback();
    }
  };

  const handleGetStarted = () => {
    if (!auth.currentUser) router.push("/signin");
    else router.push("/main");
  };

  const handleViewAbout = () => requireAuth(() => router.push("/about"));
  const handleViewFeatures = () => requireAuth(() => router.push("/about#features"));

  return (
    <div style={{ position: "relative", minHeight: "100vh", overflow: "hidden", background: "black" }}>
      <MovingGallery />
      <main style={{
        position: "relative", zIndex: 2, display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center", textAlign: "center",
        padding: "60px 28px", minHeight: "100vh",
      }}>
        <div style={{ maxWidth: "900px", width: "100%" }}>
          <h2 style={{
            fontSize: "64px",
            lineHeight: 1.05,
            marginBottom: "24px",
            fontWeight: 800,
            letterSpacing: "-1.5px",
            color: "white",
          }}>
            LATVerifyAI
          </h2>
          <p style={{ fontSize: "22px", lineHeight: 1.6, color: "white", marginBottom: "36px" }}>
            Analyze and verify the accuracy of AI-generated text to ensure reliable and factual information.
          </p>
          <div style={{ display: "flex", gap: "20px", justifyContent: "center", flexWrap: "wrap" }}>
            {[
              { label: "Get Started", onClick: handleGetStarted },
              { label: "View About", onClick: handleViewAbout },
              { label: "View Features", onClick: handleViewFeatures },
            ].map(({ label, onClick }) => (
              <button key={label} onClick={onClick} style={{
                padding: "18px 34px", fontSize: "20px", fontWeight: 700,
                color: "var(--bg-surface)",
                background: "linear-gradient(180deg, rgba(123,92,255,1) 0%, rgba(91,53,230,1) 100%)",
                border: "1px solid rgba(255,255,255,0.20)", borderRadius: "18px",
                boxShadow: "0 14px 30px rgba(53, 25, 160, 0.30)", cursor: "pointer",
              }}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}