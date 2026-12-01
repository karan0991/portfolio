import React from "react";
import LiquidEther from "@/components/Animations/LiquidEther";
import styles from "@/styles/auth.module.css";

// Memoize the animation component to prevent re-renders on form state changes
const AuthBackground = React.memo(() => {
  return (
    <div className={styles.liquidContainer}>
      <LiquidEther
        colors={["#5227FF", "#FF9FFC", "#B19EEF"]}
        mouseForce={20}
        cursorSize={75}
        isViscous
        viscous={30}
        iterationsViscous={32}
        iterationsPoisson={32}
        resolution={0.5}
        isBounce
        autoDemo
        autoSpeed={0.5}
        autoIntensity={2.2}
        takeoverDuration={0.25}
        autoResumeDelay={3000}
        autoRampDuration={0.6}
      />
    </div>
  );
});

AuthBackground.displayName = "AuthBackground";

export default AuthBackground;
