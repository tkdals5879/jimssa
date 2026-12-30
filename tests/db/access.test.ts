import { beforeAll, describe, expect, it } from "vitest";
import { admin, anonymous, joinTrip, memberOf, newTrip, newUser, stack, tripInput, type TestUser } from "../helpers/supabase";

const TABLES = [
  "profiles", "trips", "trip_members", "share_links", "lodgings", "day_settings", "stops", "legs",
  "expenses", "expense_shares", "pack_categories", "pack_items", "google_cache", "api_usage", "fx_rates",
];

let owner: TestUser;
let guest: TestUser;
let stranger: TestUser;
let trip: string;
let ownerMember: string;
let guestMember: string;
let stopId: string;

async function tokenOf(id: string) {
  const { data } = await admin().from("share_links").select("token").eq("trip_id", id).single();
  return data?.token as string;
}

beforeAll(async () => {
  [owner, guest, stranger] = await Promise.all([newUser("상민"), newUser("지수"), newUser("모르는사람")]);
  trip = await newTrip(owner);
  ownerMember = await memberOf(owner, trip);
  guestMember = await joinTrip(owner, guest, trip);
  const stop = await owner.client.rpc("add_stop", {
    p_trip: trip, p_day: 2, p: { title: "쿠시다 신사", category: "sight", stay_min: 40, lat: 33.593, lng: 130.4106 },
  });
  if (stop.error) throw stop.error;
  stopId = stop.data;
  const leg = await owner.client.rpc("set_leg", {
    p_trip: trip, p_day: 2,
    p: {
      from_ref: `lodging:${(await owner.client.from("lodgings").select("id").eq("trip_id", trip).single()).data?.id}`,
      to_ref: `stop:${stopId}`, mode: "taxi", duration_min: 9, distance_m: 2000, fare_amount: 1100,
      fare_currency: "JPY", fare_source: "estimate", source: "google", path: "secret-path",
      expense_title: "택시", fx_rate: 9.05, fx_date: "2026-12-30",
    },
  });
  if (leg.error) throw leg.error;
  await owner.client.from("pack_items").insert({
    trip_id: trip, scope: "personal", category: "medicine", name: "비밀 약", owner_member_id: ownerMember,
  });
});

describe("로그인하지 않은 사람", () => {
  it.each(TABLES)("%s 표를 읽을 수 없다", async (table) => {
    const { data, error } = await anonymous().from(table).select("*").limit(1);
    expect(error?.code).toBe("42501");
    expect(data).toBeNull();
  });

  it("공유 보기 말고는 어떤 함수도 부를 수 없다", async () => {
    const client = anonymous();
    const calls = await Promise.all([
      client.rpc("create_trip", { p: tripInput() }),
      client.rpc("request_join", { p_token: "x" }),
      client.rpc("rotate_share_link", { p_trip: trip }),
      client.rpc("delete_my_account"),
      client.rpc("consume_quota", { p_sku: "x", p_user: owner.id, p_daily: 1, p_monthly: 1, p_user_daily: 1 }),
    ]);
    for (const call of calls) expect(call.error?.code).toBe("42501");
  });

  it("공유 화면에서 숙소와 항공편, 경비가 새지 않는다", async () => {
    const { data, error } = await anonymous().rpc("get_shared_trip", { p_token: await tokenOf(trip) });
    expect(error).toBeNull();
    const text = JSON.stringify(data);
    expect(data.title).toBe("후쿠오카 여행");
    expect(data.stops[0].title).toBe("쿠시다 신사");
    expect(data.legs[0].from_ref).toBe("lodging");
    for (const secret of ["하카타", "33.5897", "130.4207", "KE787", "KE788", "secret-path", "비밀 약", trip, owner.id]) {
      expect(text).not.toContain(secret);
    }
  });

  it("틀린 링크는 아무것도 보여주지 않는다", async () => {
    for (const token of ["", "x".repeat(32), "%".repeat(32)]) {
      const { data } = await anonymous().rpc("get_shared_trip", { p_token: token });
      expect(data).toBeNull();
    }
  });
});

describe("일행이 아닌 로그인 사용자", () => {
  it.each(TABLES.filter((name) => name !== "profiles"))("%s 표에서 남의 데이터를 볼 수 없다", async (table) => {
    const { data } = await stranger.client.from(table).select("*").limit(5);
    expect(data ?? []).toEqual([]);
  });

  it("남의 프로필을 볼 수 없다", async () => {
    const { data } = await stranger.client.from("profiles").select("id");
    expect(data).toEqual([{ id: stranger.id }]);
  });

  it("남의 여행을 고치거나 지울 수 없다", async () => {
    const db = stranger.client;
    await db.from("trips").update({ title: "해킹" }).eq("id", trip);
    await db.from("trips").delete().eq("id", trip);
    await db.from("stops").update({ title: "해킹" }).eq("id", stopId);
    await db.from("stops").delete().eq("id", stopId);
    await db.from("expenses").delete().eq("trip_id", trip);
    const rpc = await Promise.all([
      db.rpc("add_stop", { p_trip: trip, p_day: 1, p: { title: "x" } }),
      db.rpc("arrange_day", { p_trip: trip, p_day: 2, p_ids: [stopId] }),
      db.rpc("update_schedule", { p_trip: trip, p: tripInput() }),
      db.rpc("rotate_share_link", { p_trip: trip }),
      db.rpc("save_expense", { p_trip: trip, p_id: null, p: {}, p_members: [ownerMember] }),
      db.rpc("remove_member", { p_member: guestMember }),
      db.rpc("leave_trip", { p_trip: trip }),
      db.rpc("set_leg", { p_trip: trip, p_day: 2, p: {} }),
    ]);
    for (const call of rpc) expect(call.error?.code).toBe("42501");
    const after = await owner.client.from("trips").select("title").eq("id", trip).single();
    expect(after.data?.title).toBe("후쿠오카 여행");
    const stops = await owner.client.from("stops").select("title").eq("id", stopId).single();
    expect(stops.data?.title).toBe("쿠시다 신사");
  });

  it("참여 요청만 한 상태로는 아무것도 볼 수 없고 스스로 승인할 수 없다", async () => {
    const waiting = await newUser("민지");
    const joined = await waiting.client.rpc("request_join", { p_token: await tokenOf(trip) });
    expect(joined.data.status).toBe("pending");
    expect((await waiting.client.from("trips").select("id")).data).toEqual([]);
    const member = await memberOf(waiting, trip);
    expect((await waiting.client.rpc("approve_member", { p_member: member })).error?.code).toBe("42501");
    expect((await guest.client.rpc("approve_member", { p_member: member })).error?.code).toBe("42501");
    const direct = await waiting.client.from("trip_members").update({ status: "approved" }).eq("id", member);
    expect(direct.error?.code).toBe("42501");
    const pending = await waiting.client.rpc("my_pending_trips");
    expect(pending.data).toHaveLength(1);
    expect(pending.data[0].owner_name).toBe("상민");
  });
});

describe("승인된 일행", () => {
  it("일정은 보지만 남의 개인 짐은 볼 수 없다", async () => {
    expect((await guest.client.from("trips").select("id")).data).toHaveLength(1);
    expect((await guest.client.from("pack_items").select("name")).data).toEqual([]);
    const stolen = await guest.client.from("pack_items").insert({
      trip_id: trip, scope: "personal", category: "essential", name: "x", owner_member_id: ownerMember,
    });
    expect(stolen.error?.code).toBe("42501");
  });

  it("개설자만 할 수 있는 일은 막힌다", async () => {
    expect((await guest.client.rpc("rotate_share_link", { p_trip: trip })).error?.code).toBe("42501");
    await guest.client.from("trips").delete().eq("id", trip);
    expect((await owner.client.from("trips").select("id").eq("id", trip)).data).toHaveLength(1);
    const takeover = await guest.client.from("trips").update({ owner_id: guest.id }).eq("id", trip);
    expect(takeover.error?.code).toBe("42501");
  });

  it("다른 여행의 일행을 지출에 끼워 넣을 수 없다", async () => {
    const other = await newTrip(stranger);
    const foreign = await memberOf(stranger, other);
    const { error } = await guest.client.rpc("save_expense", {
      p_trip: trip, p_id: null,
      p: { title: "x", category: "food", amount: 10, currency: "JPY", day_index: 1, payer_id: foreign, fx_rate: 9 },
      p_members: [guestMember],
    });
    expect(error?.code).toBe("22023");
  });

  it("서버 전용 함수는 부를 수 없다", async () => {
    const quota = await guest.client.rpc("consume_quota", {
      p_sku: "x", p_user: guest.id, p_daily: 1, p_monthly: 1, p_user_daily: 1,
    });
    expect(quota.error?.code).toBe("42501");
    const place = await guest.client.rpc("store_stop_place", { p_stop: stopId, p_lat: 0, p_lng: 0, p_hours: null });
    expect(place.error?.code).toBe("42501");
  });
});

describe("링크 재발급", () => {
  it("예전 링크는 바로 막히고 새 링크가 열린다", async () => {
    const before = await tokenOf(trip);
    const { data: next } = await owner.client.rpc("rotate_share_link", { p_trip: trip });
    expect(next).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(next).not.toBe(before);
    expect((await anonymous().rpc("get_shared_trip", { p_token: before })).data).toBeNull();
    expect((await anonymous().rpc("get_shared_trip", { p_token: next })).data.title).toBe("후쿠오카 여행");
  });
});

describe("실시간 알림", () => {
  async function listen(user: TestUser) {
    const { data } = await user.client.auth.getSession();
    await user.client.realtime.setAuth(data.session?.access_token);
    let count = 0;
    const channel = user.client.channel(`trip:${trip}`, { config: { private: true } });
    channel.on("broadcast", { event: "changed" }, () => { count += 1; });
    const status = await new Promise<string>((resolve) => {
      channel.subscribe((state) => state !== "CLOSED" && resolve(state));
    });
    return { status, read: () => count, stop: () => user.client.removeChannel(channel) };
  }

  it("일행에게만 바뀌었다고 알린다", async () => {
    expect(stack().url).toContain("127.0.0.1");
    const [inside, outside] = await Promise.all([listen(guest), listen(stranger)]);
    expect(inside.status).toBe("SUBSCRIBED");
    expect(outside.status).toBe("CHANNEL_ERROR");
    await owner.client.from("stops").update({ stay_min: 50 }).eq("id", stopId);
    await expect.poll(inside.read, { timeout: 8000 }).toBeGreaterThan(0);
    expect(outside.read()).toBe(0);
    await Promise.all([inside.stop(), outside.stop()]);
  });
});
