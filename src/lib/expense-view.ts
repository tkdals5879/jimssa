export const EXPENSE_CATEGORIES = ["flight", "lodging", "food", "transport", "etc"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export const EXPENSE_NAMES: Record<ExpenseCategory, string> = {
  flight: "항공", lodging: "숙소", food: "식사", transport: "교통", etc: "기타",
};

export type ExpenseView = {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  currency: string;
  day_index: number | null;
  spent_on: string;
  payer_id: string | null;
  fx_rate: number;
  fx_date: string | null;
  fx_manual: boolean;
  krw_amount: number;
  leg_state: "none" | "auto" | "edited";
  original_amount: number | null;
  estimated: boolean;
  members: string[];
};

export function rateLabel(rate: number): string {
  return rate >= 1 ? rate.toFixed(2) : String(Number(rate.toPrecision(3)));
}
