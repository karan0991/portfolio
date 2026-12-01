import { useState, useEffect } from "react";
export default ScoreGauge;

interface ScoreGaugeProps {
  score: number;
}

export function ScoreGauge({ score }: ScoreGaugeProps) {
  const [animatedScore, setAnimatedScore] = useState(0);

  useEffect(() => {
    // Animate from 0 to actual score
    const duration = 1500; // 1.5 seconds
    const steps = 60;
    const increment = score / steps;
    let current = 0;

    const timer = setInterval(() => {
      current += increment;
      if (current >= score) {
        setAnimatedScore(score);
        clearInterval(timer);
      } else {
        setAnimatedScore(Math.floor(current));
      }
    }, duration / steps);

    return () => clearInterval(timer);
  }, [score]);

  const getScoreColor = (score: number) => {
    if (score >= 80) return { from: "#10b981", to: "#059669", trail: "#d1fae5" }; // Green
    if (score >= 60) return { from: "#f59e0b", to: "#d97706", trail: "#fed7aa" }; // Amber
    return { from: "#ef4444", to: "#dc2626", trail: "#fecaca" }; // Red
  };

  const getScoreLabel = (score: number) => {
    if (score >= 80) return "Excellent";
    if (score >= 60) return "Good";
    if (score >= 40) return "Fair";
    return "Poor";
  };

  const colors = getScoreColor(score);
  const width = 380;
  const height = 220;
  const strokeWidth = 22;
  const radius = 130;
  const centerX = width / 2;
  const centerY = height - 30;
  // Calculate the arc path for half circle (180 degrees)
  const startAngle = Math.PI; // Start at left (180 degrees)
  const endAngle = 2 * Math.PI; // End at right (360 degrees = 0 degrees)
  const percentage = animatedScore / 100;
  const currentAngle = startAngle + (endAngle - startAngle) * percentage;

  // Create path for background arc
  const backgroundPath = describeArc(centerX, centerY, radius, startAngle, endAngle);

  // Create path for progress arc
  const progressPath = describeArc(centerX, centerY, radius, startAngle, currentAngle);

  function describeArc(x: number, y: number, radius: number, startAngle: number, endAngle: number) {
    const start = polarToCartesian(x, y, radius, endAngle);
    const end = polarToCartesian(x, y, radius, startAngle);
    const largeArcFlag = endAngle - startAngle <= Math.PI ? "0" : "1";
    return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
  }

  function polarToCartesian(centerX: number, centerY: number, radius: number, angleInRadians: number) {
    return {
      x: centerX + radius * Math.cos(angleInRadians),
      y: centerY + radius * Math.sin(angleInRadians),
    };
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "12px",
      }}
    >
      <div style={{ position: "relative", display: "inline-block" }}>
        <svg width={width} height={height}>
          {/* Gradient definition */}
          <defs>
            <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={colors.from} />
              <stop offset="100%" stopColor={colors.to} />
            </linearGradient>
          </defs>

          {/* Background arc */}
          <path
            d={backgroundPath}
            fill="none"
            stroke={colors.trail}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />

          {/* Progress arc */}
          <path
            d={progressPath}
            fill="none"
            stroke="url(#scoreGradient)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            style={{
              filter: "drop-shadow(0 4px 8px rgba(124, 58, 237, 0.3))",
            }}
          />

          {/* Needle/Indicator at the end */}
          {(() => {
            const needlePos = polarToCartesian(centerX, centerY, radius, currentAngle);
            return (
              <circle
                cx={needlePos.x}
                cy={needlePos.y}
                r={8}
                fill="white"
                stroke={colors.to}
                strokeWidth={4}
                style={{
                  filter: "drop-shadow(0 2px 4px rgba(0, 0, 0, 0.2))",
                }}
              />
            );
          })()}
        </svg>

        {/* Center content */}
        <div
          style={{
            position: "absolute",
            bottom: "10px",
            left: "50%",
            transform: "translateX(-50%)",
            textAlign: "center",
          }}
        >
          <div
            style={{
              fontSize: "48px",
              fontWeight: 900,
              background: `linear-gradient(135deg, ${colors.from}, ${colors.to})`,
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              lineHeight: 1,
            }}
          >
            {animatedScore}%
          </div>
          <div
            style={{
              fontSize: "14px",
              color: "#6b7280",
              fontWeight: 700,
              marginTop: "6px",
              textTransform: "uppercase",
              letterSpacing: "1px",
            }}
          >
            {getScoreLabel(score)}
          </div>
        </div>
      </div>

      {/* Score interpretation */}
      <div
        style={{
          textAlign: "center",
          padding: "12px 20px",
          borderRadius: "10px",
          backgroundColor: "#f9fafb",
          border: "2px solid #e5e7eb",
          maxWidth: "260px",
        }}
      >
        <div style={{ fontSize: "13px", color: "#6b7280", marginBottom: "4px", fontWeight: 600 }}>
          Accuracy Score
        </div>
        <div style={{ fontSize: "14px", color: "#1e293b", fontWeight: 600 }}>
          {score >= 80 && "✓ High confidence in content accuracy"}
          {score >= 60 && score < 80 && "⚠ Moderate confidence - review carefully"}
          {score < 60 && "⚠ Low confidence - verify claims"}
        </div>
      </div>
    </div>
  );
}
