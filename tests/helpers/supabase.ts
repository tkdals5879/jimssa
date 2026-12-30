import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type Stack = { url: string; publishable: string; secret: string };

let cached: Stack | undefined;

export function stack(): Stack {
  if (cached) return cached;
  if (process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY && process.env.SUPABASE_SECRET_KEY) {
    cached = {
      url: process.env.SUPABASE_URL,
      publishable: process.env.SUPABASE_PUBLISHABLE_KEY,
      secret: process.env.SUPABASE_SECRET_KEY,
    };
  } else {
    const raw = execFileSync("npx", ["supabase", "status", "-o", "env"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const read = (name: string) => raw.match(new RegExp(`^${name}="?([^"\\n]+)"?`, "m"))?.[1] ?? "";
    cached = { url: read("API_URL"), publishable: read("PUBLISHABLE_KEY"), secret: read("SECRET_KEY") };
  }
  const host = new URL(cached.url).hostname;
  if (host !== "127.0.0.1" && host !== "localhost") {
    throw new Error("테스트는 내 컴퓨터의 Supabase에서만 실행할 수 있어요.");
  }
  return cached;
}

export function admin(): SupabaseClient {
  const { url, secret } = stack();
  return createClient(url, secret, { auth: { persistSession: false } });
}

export function anonymous(): SupabaseClient {
  const { url, publishable } = stack();
  return createClient(url, publishable, { auth: { persistSession: false } });
}

export type TestUser = { id: string; email: string; password: string; name: string; client: SupabaseClient };

export async function newUser(name: string): Promise<TestUser> {
  const email = `${randomUUID()}@example.com`;
  const password = randomUUID();
  const { data, error } = await admin().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name },
  });
  if (error || !data.user) throw error ?? new Error("no user");
  const client = anonymous();
  const signed = await client.auth.signInWithPassword({ email, password });
  if (signed.error) throw signed.error;
  return { id: data.user.id, email, password, name, client };
}

export function tripInput(overrides: Record<string, unknown> = {}) {
  return {
    title: "후쿠오카 여행",
    party_size: 3,
    home_out: "ICN",
    airport_in: "FUK",
    airport_out: "FUK",
    home_back: "ICN",
    out_departs_at: "2027-11-20T07:30",
    out_arrives_at: "2027-11-20T09:00",
    back_departs_at: "2027-11-23T23:55",
    back_arrives_at: "2027-11-24T01:20",
    out_flight_no: "KE787",
    back_flight_no: "KE788",
    arrival_buffer_min: 60,
    departure_buffer_min: 120,
    inflight_nights: ["2027-11-23"],
    lodgings: [
      {
        title: "하카타역 앞 호텔",
        address: "후쿠오카 하카타구 하카타에키마에",
        lat: 33.5897,
        lng: 130.4207,
        check_in: "2027-11-20",
        check_out: "2027-11-23",
      },
    ],
    ...overrides,
  };
}

export async function newTrip(user: TestUser, overrides: Record<string, unknown> = {}): Promise<string> {
  const { data, error } = await user.client.rpc("create_trip", { p: tripInput(overrides) });
  if (error) throw error;
  return data as string;
}

export async function memberOf(user: TestUser, trip: string): Promise<string> {
  const { data, error } = await admin()
    .from("trip_members")
    .select("id")
    .eq("trip_id", trip)
    .eq("user_id", user.id)
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function joinTrip(owner: TestUser, guest: TestUser, trip: string): Promise<string> {
  const link = await owner.client.from("share_links").select("token").eq("trip_id", trip).single();
  const joined = await guest.client.rpc("request_join", { p_token: link.data?.token });
  if (joined.error) throw joined.error;
  const member = await memberOf(guest, trip);
  const approved = await owner.client.rpc("approve_member", { p_member: member });
  if (approved.error) throw approved.error;
  return member;
}
