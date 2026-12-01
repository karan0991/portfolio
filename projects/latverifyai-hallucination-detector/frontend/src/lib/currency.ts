export type CurrencyCode = 'USD' | 'AUD' | 'CAD' | 'EUR' | 'GBP' | 'INR';

export type CurrencyConfig = {
  code: CurrencyCode;
  symbol: string;
  name: string;
  prices: {
    pro: number;
    enterprise: number;
  };
};

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  USD: {
    code: 'USD',
    symbol: '$',
    name: 'United States',
    prices: { pro: 9, enterprise: 29 },
  },
  AUD: {
    code: 'AUD',
    symbol: 'A$',
    name: 'Australian',
    prices: { pro: 14, enterprise: 45 },
  },
  CAD: {
    code: 'CAD',
    symbol: 'C$',
    name: 'Canada',
    prices: { pro: 12, enterprise: 40 },
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    name: 'Europe',
    prices: { pro: 8, enterprise: 27 },
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    name: 'England',
    prices: { pro: 7, enterprise: 23 },
  },
  INR: {
    code: 'INR',
    symbol: '₹',
    name: 'India',
    prices: { pro: 749, enterprise: 2449 },
  },
};

export const CURRENCY_LIST: CurrencyConfig[] = [
  CURRENCIES.USD,
  CURRENCIES.EUR,
  CURRENCIES.GBP,
  CURRENCIES.AUD,
  CURRENCIES.CAD,
  CURRENCIES.INR,
];

export const DEFAULT_CURRENCY: CurrencyCode = 'USD';
export const STORAGE_KEY = 'latverifyai_currency';

export function getCurrencySymbol(code: CurrencyCode): string {
  return CURRENCIES[code]?.symbol || '$';
}

export function formatPrice(tier: string, currencyCode: CurrencyCode): string {
  if (tier.toLowerCase() === 'free') {
    return 'Free';
  }

  const config = CURRENCIES[currencyCode] || CURRENCIES.USD;
  const numPrice = config.prices[tier as keyof typeof config.prices];

  if (numPrice === undefined) {
    return 'N/A';
  }

  // Format with locale string (e.g., adds commas for 2,449)
  const formattedNumber = numPrice.toLocaleString('en-US');
  return `${config.symbol}${formattedNumber}`;
}
