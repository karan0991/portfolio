import "@/styles/globals.css";
import type { AppProps } from "next/app";
import { ThemeProvider } from "next-themes";
import { Fira_Code, Fira_Sans } from "next/font/google";

const firaSans = Fira_Sans({ 
  subsets: ["latin"], 
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-sans",
});

const firaCode = Fira_Code({ 
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
});

import { CurrencyProvider } from "@/contexts/CurrencyContext";

export default function App({ Component, pageProps }: AppProps) {
  return (
    <CurrencyProvider>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        <div className={`${firaSans.variable} ${firaCode.variable}`} style={{ minHeight: "100vh", fontFamily: "var(--font-sans), sans-serif" }}>
          <Component {...pageProps} />
        </div>
      </ThemeProvider>
    </CurrencyProvider>
  );
}
