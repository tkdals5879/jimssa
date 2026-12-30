import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { userDb } from "@/lib/supabase/server";

export type Me = { id: string; name: string; provider: string };

export const currentUser = cache(async (): Promise<Me | null> => {
  const db = await userDb();
  const { data } = await db.auth.getUser();
  if (!data.user) return null;
  const profile = await db.from("profiles").select("display_name, provider").eq("id", data.user.id).maybeSingle();
  if (!profile.data) return null;
  return { id: data.user.id, name: profile.data.display_name, provider: profile.data.provider };
});

export async function requireUser(next = "/trips"): Promise<Me> {
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}
