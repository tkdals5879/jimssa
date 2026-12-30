"use server";

import { revalidatePath } from "next/cache";
import { TripInput } from "@/lib/trip-input";
import { userDb } from "@/lib/supabase/server";
import { dbFailure, invalid, type Result } from "@/server/result";

export async function createTrip(input: unknown): Promise<Result<string>> {
  const parsed = TripInput.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { data, error } = await db.rpc("create_trip", { p: parsed.data });
  if (error) return dbFailure(error);
  revalidatePath("/trips");
  return { ok: true, data };
}
