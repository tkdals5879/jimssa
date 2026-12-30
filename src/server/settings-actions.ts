"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { userDb } from "@/lib/supabase/server";
import { ScheduleInput, TripSettings } from "@/lib/trip-input";
import { dbFailure, failure, invalid, type Result } from "@/server/result";

const DONE = { ok: true, data: undefined } as const;

export async function saveSettings(trip: unknown, change: unknown): Promise<Result> {
  const parsed = z.object({ trip: z.uuid(), change: TripSettings }).safeParse({ trip, change });
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  if (parsed.data.change.party_size) {
    const { count } = await db.from("trip_members").select("id", { count: "exact", head: true }).eq("trip_id", parsed.data.trip).eq("status", "approved");
    if ((count ?? 0) > parsed.data.change.party_size) return failure(`이미 함께하는 일행이 ${count}명이에요.`);
  }
  const { data, error } = await db.from("trips").update(parsed.data.change).eq("id", parsed.data.trip).select("id");
  if (error) return dbFailure(error);
  if (!data.length) return failure("이 여행을 고칠 수 있는 권한이 없어요.");
  refresh();
  return DONE;
}

export async function saveSchedule(trip: unknown, schedule: unknown): Promise<Result> {
  const parsed = z.object({ trip: z.uuid(), schedule: ScheduleInput }).safeParse({ trip, schedule });
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { error } = await db.rpc("update_schedule", { p_trip: parsed.data.trip, p: parsed.data.schedule });
  if (error) return dbFailure(error);
  refresh();
  return DONE;
}

export async function deleteTrip(trip: unknown): Promise<Result> {
  const parsed = z.uuid().safeParse(trip);
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { data, error } = await db.from("trips").delete().eq("id", parsed.data).select("id");
  if (error) return dbFailure(error);
  if (!data.length) return failure("여행을 만든 사람만 삭제할 수 있어요.");
  redirect("/trips");
}

export async function renameMe(name: unknown): Promise<Result> {
  const parsed = z.string().trim().min(1, "이름을 적어 주세요.").max(20, "이름은 20자까지 적을 수 있어요.").safeParse(name);
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { error } = await db.rpc("set_my_name", { p_name: parsed.data });
  if (error) return dbFailure(error);
  refresh();
  return DONE;
}

export async function deleteAccount(): Promise<Result> {
  const db = await userDb();
  const { error } = await db.rpc("delete_my_account");
  if (error) return dbFailure(error);
  await db.auth.signOut({ scope: "local" });
  redirect("/login");
}
