import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import {
  CurrencyCode,
  DEFAULT_CURRENCY,
  STORAGE_KEY,
  formatPrice as formatPriceUtil,
  getCurrencySymbol as getCurrencySymbolUtil,
  CURRENCIES,
} from "@/lib/currency";

type CurrencyContextType = {
  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
  formatPrice: (tier: string) => string;
  currencySymbol: string;
};

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrencyState] = useState<CurrencyCode>(DEFAULT_CURRENCY);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY) as CurrencyCode;
      if (stored && CURRENCIES[stored]) {
        setCurrencyState(stored);
      }
    } catch (e) {
      console.error("Failed to load currency from local storage", e);
    }
  }, []);

  const setCurrency = (code: CurrencyCode) => {
    if (CURRENCIES[code]) {
      setCurrencyState(code);
      try {
        localStorage.setItem(STORAGE_KEY, code);
      } catch (e) {
        console.error("Failed to save currency to local storage", e);
      }
    }
  };

  const formatPrice = (tier: string) => formatPriceUtil(tier, currency);
  const currencySymbol = getCurrencySymbolUtil(currency);

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency, formatPrice, currencySymbol }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (context === undefined) {
    throw new Error("useCurrency must be used within a CurrencyProvider");
  }
  return context;
}
