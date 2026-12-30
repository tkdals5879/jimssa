"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { PlaceId } from "@/lib/places";
import { CATEGORIES } from "@/lib/trip-view";
import { userDb } from "@/lib/supabase/server";
import { dbFailure, failure, invalid, type Result } from "@/server/result";

const Id = z.uuid();
const Day = z.number().int().min(1).max(61);
const Title = z.string().trim().min(1, "장소 이름을 적어 주세요.").max(80);
const Optional = (max: number) => z.string().trim().max(max).nullish().transform((value) => value || null);
const Stay = z.number().int().min(10).max(900);

const NewStop = z.object({
  title: Title,
  address: Optional(200),
  category: z.enum(CATEGORIES),
  stay_min: Stay,
  place_id: PlaceId.nullable(),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
}).refine((stop) => (stop.lat === null) === (stop.lng === null));

const StopPatch = z
  .object({ title: Title, address: Optional(200), memo: Optional(500), category: z.enum(CATEGORIES), stay_min: Stay })
  .partial();

const DONE: Result = { ok: true, data: undefined };

export async function addStop(trip: unknown, day: unknown, input: unknown): Promise<Result<string>> {
  const parsed = z.object({ trip: Id, day: Day, input: NewStop }).safeParse({ trip, day, input });
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { data, error } = await db.rpc("add_stop", { p_trip: parsed.data.trip, p_day: parsed.data.day, p: parsed.data.input });
  if (error) return dbFailure(error);
  refresh();
  return { ok: true, data };
}

export async function updateStop(id: unknown, patch: unknown): Promise<Result> {
  const parsed = z.object({ id: Id, patch: StopPatch }).safeParse({ id, patch });
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { data, error } = await db.from("stops").update(parsed.data.patch).eq("id", parsed.data.id).select("id");
  if (error) return dbFailure(error);
  refresh();
  return data.length ? DONE : failure("이미 지워진 장소예요.");
}

export async function removeStop(id: unknown): Promise<Result> {
  const parsed = Id.safeParse(id);
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { error } = await db.from("stops").delete().eq("id", parsed.data);
  if (error) return dbFailure(error);
  refresh();
  return DONE;
}

export async function arrangeDay(trip: unknown, day: unknown, ids: unknown): Promise<Result> {
  const parsed = z.object({ trip: Id, day: Day, ids: z.array(Id).max(30) }).safeParse({ trip, day, ids });
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { error } = await db.rpc("arrange_day", { p_trip: parsed.data.trip, p_day: parsed.data.day, p_ids: parsed.data.ids });
  refresh();
  return error ? dbFailure(error) : DONE;
}

export async function setDayStart(trip: unknown, day: unknown, start: unknown): Promise<Result> {
  const parsed = z.object({ trip: Id, day: Day, start: z.number().int().min(0).max(1439) }).safeParse({ trip, day, start });
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { error } = await db
    .from("day_settings")
    .upsert({ trip_id: parsed.data.trip, day_index: parsed.data.day, start_min: parsed.data.start });
  if (error) return dbFailure(error);
  refresh();
  return DONE;
}
