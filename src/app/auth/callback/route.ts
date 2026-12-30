import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { safeNext } from "@/lib/safe-next";
import { userDb } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { SITE_URL } = env();
  const store = await cookies();
  const next = safeNext(store.get("jimssa-next")?.value);
  store.delete("jimssa-next");
  const code = request.nextUrl.searchParams.get("code");
  if (code && code.length <= 200) {
    const db = await userDb();
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, SITE_URL));
  }
  const cancelled = request.nextUrl.searchParams.get("error") === "access_denied";
  const target = new URL("/login", SITE_URL);
  target.searchParams.set("error", cancelled ? "cancelled" : "failed");
  target.searchParams.set("next", next);
  return NextResponse.redirect(target);
}
