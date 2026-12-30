import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { currentUser } from "@/server/auth";
import { consume } from "@/server/google";
import { loadShared } from "@/server/share-data";

const HEADERS = { "Cache-Control": "private, no-store" };
const GUEST = "00000000-0000-0000-0000-000000000000";

const refuse = (status: number) => NextResponse.json(null, { status, headers: HEADERS });

export async function POST(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") !== "same-origin") return refuse(403);
  const { GOOGLE_MAPS_BROWSER_KEY, GOOGLE_API_BASE } = env();
  if (!GOOGLE_MAPS_BROWSER_KEY) return refuse(404);
  const user = await currentUser();
  if (!user && !(await loadShared(request.nextUrl.searchParams.get("t") ?? ""))) return refuse(401);
  const allowed = await consume("map", user?.id ?? GUEST).catch(() => null);
  if (allowed === null) return refuse(503);
  if (!allowed) return refuse(429);
  const src = new URL(`${GOOGLE_API_BASE ?? "https://maps.googleapis.com"}/maps/api/js`);
  src.search = new URLSearchParams({ key: GOOGLE_MAPS_BROWSER_KEY, v: "quarterly", language: "ko", loading: "async", callback: "jimssaMapReady" }).toString();
  return NextResponse.json({ src: src.toString() }, { headers: HEADERS });
}
