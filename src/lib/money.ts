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

export function approxWon(amount: number): string {
  const unit = amount >= 1000 ? 100 : 10;
  return `약 ${(Math.round(amount / unit) * unit).toLocaleString("ko-KR")}원`;
}

export type MoneyDisplay = "both" | "local" | "krw";

export function moneyParts(
  amount: number,
  currency: string,
  display: MoneyDisplay,
  rate: number | undefined,
): { main: string; sub: string | null } {
  const local = money(amount, currency);
  if (currency === "KRW") return { main: local, sub: null };
  const converted = rate ? approxWon(amount * rate) : null;
  if (display === "krw" && converted) return { main: converted, sub: null };
  return { main: local, sub: display === "both" ? converted : null };
}
