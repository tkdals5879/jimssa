"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { CURRENCIES } from "@/lib/countries";
import { addDays, isDate, splitLocal } from "@/lib/dates";
import { EXPENSE_CATEGORIES } from "@/lib/expense-view";
import { userDb } from "@/lib/supabase/server";
import { currentUser } from "@/server/auth";
import { rateOn, type Rate } from "@/server/fx";
import { dbFailure, failure, invalid, type Result } from "@/server/result";

const Currency = z.string().refine((code) => Boolean(CURRENCIES[code]), "통화를 골라 주세요.");
const Day = z.string().refine((value) => isDate(value) && value >= "2015-01-01" && value <= "2100-12-31", "날짜를 확인해 주세요.");

const ExpenseInput = z.object({
  title: z.string().trim().min(1, "어디에 썼는지 적어 주세요.").max(60),
  category: z.enum(EXPENSE_CATEGORIES),
  amount: z.number().positive("금액을 적어 주세요.").max(1_000_000_000, "금액을 확인해 주세요."),
  currency: Currency,
  day_index: z.number().int().min(1).max(61).nullable(),
  spent_on: Day,
  payer_id: z.uuid().nullable(),
  members: z.array(z.uuid()).min(1, "나눌 사람을 한 명 이상 골라 주세요.").max(40),
  manual_rate: z.number().positive("환율을 확인해 주세요.").max(1_000_000).nullable(),
});

export async function previewRate(currency: unknown, date: unknown): Promise<Rate | null> {
  const parsed = z.object({ currency: Currency, date: Day }).safeParse({ currency, date });
  if (!parsed.success || !(await currentUser())) return null;
  return rateOn(parsed.data.currency, parsed.data.date);
}

export async function saveExpense(trip: unknown, id: unknown, input: unknown): Promise<Result> {
  const parsed = z.object({ trip: z.uuid(), id: z.uuid().nullable(), input: ExpenseInput }).safeParse({ trip, id, input });
  if (!parsed.success) return invalid(parsed.error);
  const { members, manual_rate, ...expense } = parsed.data.input;
  const db = await userDb();
  const owner = await db.from("trips").select("out_departs_at").eq("id", parsed.data.trip).maybeSingle();
  if (!owner.data) return failure("이 여행을 고칠 수 있는 권한이 없어요.");
  const start = splitLocal(owner.data.out_departs_at).date;
  const date = expense.day_index ? addDays(start, expense.day_index - 1) : expense.spent_on;
  const manual = manual_rate !== null && expense.currency !== "KRW";
  const rate = manual ? { rate: manual_rate, date } : await rateOn(expense.currency, date);
  if (!rate) return failure("환율을 가져오지 못했어요. 환율을 직접 적어 주세요.");
  if (Math.round(expense.amount * rate.rate) > 100_000_000_000) return failure("금액을 확인해 주세요.");
  const { error } = await db.rpc("save_expense", {
    p_trip: parsed.data.trip,
    p_id: parsed.data.id as string,
    p: { ...expense, spent_on: date, fx_rate: rate.rate, fx_date: rate.date, fx_manual: manual },
    p_members: members,
  });
  if (error) return dbFailure(error);
  refresh();
  return { ok: true, data: undefined };
}

export async function removeExpense(id: unknown): Promise<Result> {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { error } = await db.from("expenses").delete().eq("id", parsed.data);
  if (error) return dbFailure(error);
  refresh();
  return { ok: true, data: undefined };
}
