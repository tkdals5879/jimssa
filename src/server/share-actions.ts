"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { userDb } from "@/lib/supabase/server";
import { dbFailure, failure, invalid, type Result } from "@/server/result";

const DONE = { ok: true, data: undefined } as const;

export async function rotateLink(trip: unknown): Promise<Result> {
  const parsed = z.uuid().safeParse(trip);
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { error } = await db.rpc("rotate_share_link", { p_trip: parsed.data });
  if (error) return dbFailure(error);
  refresh();
  return DONE;
}

export async function approveMember(member: unknown): Promise<Result> {
  const parsed = z.uuid().safeParse(member);
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { error } = await db.rpc("approve_member", { p_member: parsed.data });
  if (error) return dbFailure(error);
  refresh();
  return DONE;
}

export async function removeMember(member: unknown): Promise<Result> {
  const parsed = z.uuid().safeParse(member);
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { error } = await db.rpc("remove_member", { p_member: parsed.data });
  if (error) return dbFailure(error);
  refresh();
  return DONE;
}

export async function requestJoin(token: unknown): Promise<Result> {
  const parsed = z.string().regex(/^[A-Za-z0-9_-]{32}$/).safeParse(token);
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { error } = await db.rpc("request_join", { p_token: parsed.data });
  if (error?.message === "limit_reached") return failure("기다리는 요청이 너무 많아요. 여행을 만든 사람에게 알려 주세요.");
  if (error) return dbFailure(error);
  refresh();
  return DONE;
}

export async function cancelRequest(form: FormData): Promise<void> {
  const parsed = z.uuid().safeParse(form.get("trip"));
  if (!parsed.success) return;
  const db = await userDb();
  await db.rpc("leave_trip", { p_trip: parsed.data });
  revalidatePath("/trips");
}

export async function leaveTrip(trip: unknown): Promise<Result> {
  const parsed = z.uuid().safeParse(trip);
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { error } = await db.rpc("leave_trip", { p_trip: parsed.data });
  if (error) return dbFailure(error);
  redirect("/trips");
}
