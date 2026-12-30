import { CURRENCIES } from "@/lib/countries";

export function won(amount: number): string {
  return `${Math.round(amount).toLocaleString("ko-KR")}원`;
}

export function money(amount: number, currency: string): string {
  if (currency === "KRW") return won(amount);
  const info = CURRENCIES[currency];
  const whole = Number.isInteger(amount);
  const text = amount.toLocaleString("ko-KR", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return info ? `${info.symbol}${/[A-Za-z']$/.test(info.symbol) ? " " : ""}${text}` : `${text} ${currency}`;
}

export function currencyName(currency: string): string {
  return CURRENCIES[currency]?.name ?? currency;
}
