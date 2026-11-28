import type { Currency } from '../../types/bookmark';

export interface Price {
  amount: number;
  currency: Currency;
}

const AMOUNT = '(\\d{1,3}(?:[.,]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)';

const PREFIXED = new RegExp(`(₺|\\$|€|£)\\s?${AMOUNT}`);
const SUFFIXED = new RegExp(
  `${AMOUNT}\\s?(₺|\\$|€|£|(?:tl|try|usd|eur|gbp|dolar|euro)(?![a-zçğıöşü]))`,
  'i',
);

const CURRENCY_BY_TOKEN: Readonly<Record<string, Currency>> = {
  '₺': 'TRY',
  tl: 'TRY',
  try: 'TRY',
  $: 'USD',
  usd: 'USD',
  dolar: 'USD',
  '€': 'EUR',
  eur: 'EUR',
  euro: 'EUR',
  '£': 'GBP',
  gbp: 'GBP',
};

// "1.299,90", "1,049.99", "12.499"
export function parseAmount(raw: string): number | null {
  const value = raw.replace(/\s/g, '');
  const decimal = /[.,](\d{1,2})$/.exec(value);
  const integerPart = decimal ? value.slice(0, -decimal[0].length) : value;
  const digits = integerPart.replace(/[.,]/g, '');
  if (!/^\d+$/.test(digits)) {
    return null;
  }
  const amount = Number(decimal ? `${digits}.${decimal[1]}` : digits);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function toPrice(amountText: string | undefined, token: string | undefined): Price | null {
  const amount = amountText ? parseAmount(amountText) : null;
  const currency = token ? CURRENCY_BY_TOKEN[token.toLowerCase()] : undefined;
  return amount !== null && currency ? { amount, currency } : null;
}

export function extractPrice(text: string): Price | null {
  const prefixed = PREFIXED.exec(text);
  const suffixed = SUFFIXED.exec(text);
  const prefixedFirst = prefixed && (!suffixed || prefixed.index <= suffixed.index);

  return prefixedFirst
    ? toPrice(prefixed[2], prefixed[1])
    : toPrice(suffixed?.[1], suffixed?.[2]);
}
