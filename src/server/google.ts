import "server-only";
import { env } from "@/lib/env";
import { serviceDb } from "@/lib/supabase/server";

type Service = "routes" | "search" | "details" | "map";

const HOSTS = { routes: "https://routes.googleapis.com", places: "https://places.googleapis.com" } as const;

const MONTHLY: Record<Service, number> = { routes: 4000, search: 4000, details: 800, map: 8000 };
const DAILY_SHARE: Record<Service, number> = { routes: 1, search: 0.6, details: 0.4, map: 1 };
const PER_USER: Record<Service, number> = { routes: 80, search: 50, details: 40, map: 30 };

export class GoogleUnavailable extends Error {
  constructor(readonly reason: "off" | "limit" | "error") {
    super(reason);
  }
}

export const LIMIT_MESSAGE = "오늘 쓸 수 있는 구글 지도 무료 횟수를 다 썼어요. 직접 입력으로는 계속 쓸 수 있어요.";

export function googleReady(): boolean {
  return Boolean(env().GOOGLE_MAPS_SERVER_KEY && env().SUPABASE_SECRET_KEY);
}

export function mapsReady(): boolean {
  return Boolean(env().GOOGLE_MAPS_BROWSER_KEY && env().SUPABASE_SECRET_KEY);
}

export async function consume(service: Service, user: string): Promise<boolean> {
  const db = serviceDb();
  if (!db) return false;
  const { data, error } = await db.rpc("consume_quota", {
    p_sku: service,
    p_user: user,
    p_daily: Math.floor(env().GOOGLE_DAILY_LIMIT * DAILY_SHARE[service]),
    p_monthly: MONTHLY[service],
    p_user_daily: PER_USER[service],
  });
  if (error) {
    console.error("quota_error", service, error.code);
    throw new GoogleUnavailable("error");
  }
  return data === true;
}

export async function callGoogle(input: {
  service: Exclude<Service, "map">;
  user: string;
  path: string;
  fields: string;
  body?: unknown;
}): Promise<unknown> {
  const { GOOGLE_MAPS_SERVER_KEY, GOOGLE_API_BASE } = env();
  if (!GOOGLE_MAPS_SERVER_KEY) throw new GoogleUnavailable("off");
  if (!(await consume(input.service, input.user))) throw new GoogleUnavailable("limit");
  const base = GOOGLE_API_BASE ?? (input.service === "routes" ? HOSTS.routes : HOSTS.places);
  const response = await fetch(`${base}${input.path}`, {
    method: input.body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": GOOGLE_MAPS_SERVER_KEY,
      "X-Goog-FieldMask": input.fields,
    },
    body: input.body ? JSON.stringify(input.body) : undefined,
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  }).catch(() => null);
  if (response?.status === 429) throw new GoogleUnavailable("limit");
  if (!response?.ok) {
    console.error("google_error", input.service, response?.status ?? "network");
    throw new GoogleUnavailable("error");
  }
  return response.json();
}

export async function cached(key: string, minutes: number, load: () => Promise<unknown>): Promise<unknown> {
  const db = serviceDb();
  if (!db) return load();
  const saved = await db.from("google_cache").select("body").eq("key", key).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (saved.data) return saved.data.body;
  const body = await load();
  await db.from("google_cache").upsert({
    key, body: body as never, expires_at: new Date(Date.now() + minutes * 60_000).toISOString(),
  });
  return body;
}
