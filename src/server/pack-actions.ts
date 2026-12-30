"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { PACK_CATEGORIES } from "@/lib/pack";
import { userDb } from "@/lib/supabase/server";
import { currentUser } from "@/server/auth";
import { dbFailure, failure, invalid, type Result } from "@/server/result";

const ItemName = z.string().trim().min(1, "물건 이름을 적어 주세요.").max(40, "이름은 40자까지 적을 수 있어요.");

const NewItem = z
  .object({ name: ItemName, category: z.enum([...PACK_CATEGORIES, "custom"]), custom_category_id: z.uuid().nullable() })
  .refine((item) => (item.category === "custom") === (item.custom_category_id !== null));

const Change = z.object({ name: ItemName, checked: z.boolean(), assignee_id: z.uuid().nullable() }).partial().strict();

const GONE = "이미 지워졌거나 찾을 수 없어요.";

async function myMember(trip: string): Promise<string | null> {
  const user = await currentUser();
  if (!user) return null;
  const db = await userDb();
  const { data } = await db.from("trip_members").select("id").eq("trip_id", trip).eq("user_id", user.id).eq("status", "approved").maybeSingle();
  return data?.id ?? null;
}

export async function addPackItems(trip: unknown, items: unknown): Promise<Result> {
  const parsed = z.object({ trip: z.uuid(), items: z.array(NewItem).min(1).max(100) }).safeParse({ trip, items });
  if (!parsed.success) return invalid(parsed.error);
  const member = await myMember(parsed.data.trip);
  if (!member) return failure("이 여행을 고칠 수 있는 권한이 없어요.");
  const db = await userDb();
  const now = Date.now();
  const { error } = await db.from("pack_items").insert(parsed.data.items.map((item, index) => ({
    ...item, created_at: new Date(now + index).toISOString(), trip_id: parsed.data.trip, owner_member_id: member, scope: item.category === "shared" ? "shared" : "personal",
  })));
  if (error) return dbFailure(error);
  refresh();
  return { ok: true, data: undefined };
}

export async function changePackItem(id: unknown, change: unknown): Promise<Result> {
  const parsed = z.object({ id: z.uuid(), change: Change }).safeParse({ id, change });
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { data, error } = await db.from("pack_items").update(parsed.data.change).eq("id", parsed.data.id).select("id");
  if (error) return dbFailure(error);
  refresh();
  return data.length ? { ok: true, data: undefined } : failure(GONE);
}

export async function removePackItem(id: unknown): Promise<Result> {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { error } = await db.from("pack_items").delete().eq("id", parsed.data);
  if (error) return dbFailure(error);
  refresh();
  return { ok: true, data: undefined };
}

export async function addPackCategory(trip: unknown, name: unknown): Promise<Result> {
  const parsed = z
    .object({ trip: z.uuid(), name: z.string().trim().min(1, "카테고리 이름을 적어 주세요.").max(20, "이름은 20자까지 적을 수 있어요.") })
    .safeParse({ trip, name });
  if (!parsed.success) return invalid(parsed.error);
  const member = await myMember(parsed.data.trip);
  if (!member) return failure("이 여행을 고칠 수 있는 권한이 없어요.");
  const db = await userDb();
  const { error } = await db.from("pack_categories").insert({ trip_id: parsed.data.trip, owner_member_id: member, name: parsed.data.name });
  if (error) return dbFailure(error);
  refresh();
  return { ok: true, data: undefined };
}

export async function removePackCategory(id: unknown): Promise<Result> {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return invalid(parsed.error);
  const db = await userDb();
  const { error } = await db.from("pack_categories").delete().eq("id", parsed.data);
  if (error) return dbFailure(error);
  refresh();
  return { ok: true, data: undefined };
}
