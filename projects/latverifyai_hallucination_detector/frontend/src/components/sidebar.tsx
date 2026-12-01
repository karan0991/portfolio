import { useRouter } from "next/router";
import { useSubscription } from "@/hooks/useSubscription";

export default function Sidebar() {
  const router = useRouter();
  const { isAdmin } = useSubscription();

  const navItems = [
    { label: "Main Detection", href: "/main" },
    { label: "Histories", href: "/histories" },
    { label: "Usage", href: "/usage" },
    { label: "Feedback", href: "/feedback" },
    { label: "Pricing", href: "/pricing" },
    { label: "About", href: "/about" },
  ];

  if (isAdmin) {
    navItems.push({ label: "Admin Panel", href: "/admin" });
  }

  return (
    <aside style={sidebarStyle}>
      <div>
        <div style={navListStyle}>
          {navItems.map((item) => {
            const isActive = router.pathname === item.href;
            return (
              <button
                key={item.href}
                onClick={() => router.push(item.href)}
                style={{ ...navButtonStyle, ...(isActive ? activeNavButtonStyle : {}) }}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div style={helpCardStyle}>
          <h3 style={helpTitleStyle}>Need Help?</h3>
          <p style={helpTextStyle}>Learn how detection works and see examples.</p>
          <button style={helpButtonStyle} onClick={() => router.push("/about")}>
            Visit About Page
          </button>
        </div>
        <p style={footerTextStyle}>© 2026 LLM Hallucination Detector</p>
      </div>
    </aside>
  );
}

const sidebarStyle: React.CSSProperties = {
  width: "260px",
  minHeight: "100vh",
  background: "var(--sidebar-bg)",
  borderRight: "1px solid var(--sidebar-border)",
  color: "var(--sidebar-text)",
  display: "flex",
  flexDirection: "column",
  justifyContent: "space-between",
  padding: "28px 20px",
  boxSizing: "border-box",
};

const navListStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "16px",
  marginTop: "40px",
};

const navButtonStyle: React.CSSProperties = {
  background: "transparent",
  border: "none",
  color: "var(--sidebar-text)",
  fontSize: "18px",
  fontWeight: 500,
  textAlign: "left",
  padding: "14px 18px",
  borderRadius: "14px",
  cursor: "pointer",
  transition: "0.2s ease",
};

const activeNavButtonStyle: React.CSSProperties = {
  background: "var(--sidebar-active-bg)",
  color: "var(--sidebar-active-text)",
  border: "1px solid var(--sidebar-active-border)",
  boxShadow: "0 8px 20px rgba(109, 76, 255, 0.15)",
};

const helpCardStyle: React.CSSProperties = {
  background: "var(--sidebar-help-bg)",
  border: "1px solid var(--sidebar-border)",
  borderRadius: "18px",
  padding: "20px",
  marginTop: "30px",
};

const helpTitleStyle: React.CSSProperties = { margin: "0 0 10px 0", fontSize: "26px", fontWeight: 700, color: "var(--sidebar-text)" };

const helpTextStyle: React.CSSProperties = {
  margin: "0 0 16px 0",
  fontSize: "14px",
  lineHeight: 1.5,
  color: "var(--sidebar-text)",
};

const helpButtonStyle: React.CSSProperties = {
  width: "100%",
  padding: "12px 16px",
  borderRadius: "12px",
  border: "none",
  background: "var(--sidebar-active-bg)",
  color: "var(--sidebar-active-text)",
  fontWeight: 600,
  fontSize: "15px",
  cursor: "pointer",
};

const footerTextStyle: React.CSSProperties = {
  marginTop: "18px",
  fontSize: "13px",
  color: "var(--text-muted)",
};
