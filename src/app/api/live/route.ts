import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { userDb } from "@/lib/supabase/server";

const HEADERS = { "Cache-Control": "private, no-store" };

export async function GET(request: NextRequest) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return NextResponse.json(null, { status: 403, headers: HEADERS });
  const db = await userDb();
  const { data: user } = await db.auth.getUser();
  const { data } = await db.auth.getSession();
  if (!user.user || !data.session) return NextResponse.json(null, { status: 401, headers: HEADERS });
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = env();
  return NextResponse.json(
    {
      url: `${SUPABASE_URL.replace(/^http/, "ws").replace(/\/$/, "")}/realtime/v1`,
      key: SUPABASE_PUBLISHABLE_KEY,
      token: data.session.access_token,
      expiresAt: data.session.expires_at ?? 0,
    },
    { headers: HEADERS },
  );
}
