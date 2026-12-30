import "server-only";
import { after } from "next/server";
import { localCurrencies } from "@/lib/airports";
import { addDays, dateLabel, diffDays, shortDate, todayIn } from "@/lib/dates";
import type { ExpenseCategory, ExpenseView } from "@/lib/expense-view";
import type { MoneyDisplay } from "@/lib/money";
import { serviceDb, userDb } from "@/lib/supabase/server";
import { rateOn } from "@/server/fx";
import { loadTrip } from "@/server/trip";

function finishRates(expenses: ExpenseView[]) {
  const today = todayIn("Asia/Seoul");
  const stale = expenses.filter((item) => {
    const target = item.spent_on > today ? today : item.spent_on;
    return item.currency !== "KRW" && !item.fx_manual && (item.fx_date ?? "") < target;
  });
  if (!stale.length) return;
  after(async () => {
    const db = serviceDb();
    if (!db) return;
    const wanted = new Map(stale.map((item) => [`${item.currency}:${item.spent_on}`, item]));
    for (const { currency, spent_on } of [...wanted.values()].slice(0, 10)) {
      const rate = await rateOn(currency, spent_on);
      if (!rate) continue;
      for (const item of stale) {
        if (item.currency === currency && item.spent_on === spent_on && rate.date > (item.fx_date ?? "")) {
          await db.rpc("refresh_expense_rate", { p_expense: item.id, p_rate: rate.rate, p_date: rate.date });
        }
      }
    }
  });
}

export async function loadSettle(id: string) {
  const loaded = await loadTrip(id);
  const db = await userDb();
  const { data, error } = await db
    .from("expenses").select("*, expense_shares (member_id)").eq("trip_id", id).order("spent_on").order("created_at");
  if (error) throw new Error("expenses load failed");
  const expenses = data.map(({ expense_shares, ...row }): ExpenseView => ({
    id: row.id, title: row.title, category: row.category as ExpenseCategory, amount: row.amount, currency: row.currency,
    day_index: row.day_index, spent_on: row.spent_on, payer_id: row.payer_id, fx_rate: row.fx_rate, fx_date: row.fx_date,
    fx_manual: row.fx_manual, krw_amount: row.krw_amount, leg_state: row.leg_state as ExpenseView["leg_state"],
    original_amount: row.original_amount, estimated: row.estimated, members: expense_shares.map((share) => share.member_id),
  }));
  finishRates(expenses);
  const count = diffDays(loaded.startsOn, loaded.endsOn) + 1;
  const days = Array.from({ length: count }, (_, index) => {
    const date = addDays(loaded.startsOn, index);
    return { index: index + 1, short: shortDate(date), label: dateLabel(date), date };
  });
  const today = todayIn("Asia/Seoul");
  const eve = addDays(loaded.startsOn, -1);
  return {
    expenses,
    days,
    today: diffDays(loaded.startsOn, today) + 1,
    beforeDate: today < eve ? today : eve,
    people: loaded.members
      .filter((member) => member.status !== "pending")
      .map(({ id: memberId, name, color, status, mine }) => ({ id: memberId, name, color, active: status === "approved", mine })),
    currencies: [...new Set([...localCurrencies(loaded.trip.airport_in, loaded.trip.airport_out), "KRW"])],
    moneyDisplay: loaded.trip.money_display as MoneyDisplay,
  };
}

export type SettleData = Awaited<ReturnType<typeof loadSettle>>;
