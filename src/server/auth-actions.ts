"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { env } from "@/lib/env";
import { withoutKakaoEmail } from "@/lib/kakao";
import { safeNext } from "@/lib/safe-next";
import { sessionCookieOptions } from "@/lib/supabase/cookies";
import { userDb } from "@/lib/supabase/server";

const Provider = z.enum(["kakao", "google"]);

export async function signIn(form: FormData) {
  const provider = Provider.safeParse(form.get("provider"));
  const next = safeNext(form.get("next"));
  const failed = `/login?error=start&next=${encodeURIComponent(next)}`;
  if (!provider.success) redirect(failed);

  const { SITE_URL } = env();
  const db = await userDb();
  const { data, error } = await db.auth.signInWithOAuth({
    provider: provider.data,
    options: { redirectTo: new URL("/auth/callback", SITE_URL).toString(), skipBrowserRedirect: true },
  });
  if (error || !data.url) redirect(failed);

  let target: string | null = data.url;
  if (provider.data === "kakao") {
    const response = await fetch(data.url, { redirect: "manual", cache: "no-store" }).catch(() => null);
    target = withoutKakaoEmail(response?.headers.get("location") ?? null);
  }
  if (!target) redirect(failed);

  const store = await cookies();
  store.set("jimssa-next", next, { ...sessionCookieOptions(SITE_URL), maxAge: 600 });
  redirect(target);
}

export async function signOut() {
  const db = await userDb();
  await db.auth.signOut({ scope: "local" });
  redirect("/login");
}
