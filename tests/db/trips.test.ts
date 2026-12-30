import { beforeAll, describe, expect, it } from "vitest";
import { admin, joinTrip, memberOf, newTrip, newUser, tripInput, type TestUser } from "../helpers/supabase";

let owner: TestUser;
let guest: TestUser;

beforeAll(async () => {
  [owner, guest] = await Promise.all([newUser("상민"), newUser("지수")]);
});

async function addStop(trip: string, day: number, title: string) {
  const { data, error } = await owner.client.rpc("add_stop", { p_trip: trip, p_day: day, p: { title } });
  if (error) throw error;
  return data as string;
}

async function order(trip: string, day: number) {
  const { data } = await owner.client.from("stops").select("title").eq("trip_id", trip).eq("day_index", day).order("position");
  return data?.map((row) => row.title);
}

function leg(from: string, to: string, extra: Record<string, unknown> = {}) {
  return {
    from_ref: from, to_ref: to, mode: "transit", duration_min: 22, fare_amount: 260, fare_currency: "JPY",
    fare_source: "google", source: "google", expense_title: "지하철", fx_rate: 9, fx_date: "2026-12-30", ...extra,
  };
}

async function setLeg(trip: string, day: number, p: Record<string, unknown>) {
  return owner.client.rpc("set_leg", { p_trip: trip, p_day: day, p });
}

describe("여행 만들기", () => {
  it("개설자, 공유 링크, 숙소가 함께 생긴다", async () => {
    const trip = await newTrip(owner);
    const [members, links, lodgings] = await Promise.all([
      owner.client.from("trip_members").select("role,status,display_name").eq("trip_id", trip),
      owner.client.from("share_links").select("token").eq("trip_id", trip),
      owner.client.from("lodgings").select("title").eq("trip_id", trip),
    ]);
    expect(members.data).toEqual([{ role: "owner", status: "approved", display_name: "상민" }]);
    expect(links.data?.[0]?.token).toHaveLength(32);
    expect(lodgings.data).toEqual([{ title: "하카타역 앞 호텔" }]);
  });

  it("잘못된 값이면 아무것도 남기지 않는다", async () => {
    const before = await owner.client.from("trips").select("id", { count: "exact", head: true });
    const bad = await Promise.all([
      owner.client.rpc("create_trip", { p: tripInput({ title: "   " }) }),
      owner.client.rpc("create_trip", { p: tripInput({ airport_in: "f'x" }) }),
      owner.client.rpc("create_trip", { p: tripInput({ back_departs_at: "2027-11-19T10:00" }) }),
      owner.client.rpc("create_trip", { p: tripInput({ lodgings: [{ title: "x", check_in: "2027-11-22", check_out: "2027-11-20" }] }) }),
    ]);
    for (const result of bad) expect(result.error).not.toBeNull();
    const after = await owner.client.from("trips").select("id", { count: "exact", head: true });
    expect(after.count).toBe(before.count);
  });
});

describe("장소 순서와 이동구간", () => {
  it("순서를 바꾸면 더 이상 이어지지 않는 구간과 자동 경비만 지워진다", async () => {
    const trip = await newTrip(owner);
    const a = await addStop(trip, 2, "A");
    const b = await addStop(trip, 2, "B");
    const c = await addStop(trip, 2, "C");
    expect((await setLeg(trip, 2, leg(`stop:${a}`, `stop:${b}`))).error).toBeNull();
    expect((await setLeg(trip, 2, leg(`stop:${b}`, `stop:${c}`))).error).toBeNull();
    const edited = await owner.client.from("expenses").select("id,leg_state").eq("trip_id", trip);
    expect(edited.data?.map((row) => row.leg_state)).toEqual(["auto", "auto"]);
    const { error } = await owner.client.rpc("arrange_day", { p_trip: trip, p_day: 2, p_ids: [c, a, b] });
    expect(error).toBeNull();
    expect(await order(trip, 2)).toEqual(["C", "A", "B"]);
    const legs = await owner.client.from("legs").select("from_ref,to_ref").eq("trip_id", trip);
    expect(legs.data).toEqual([{ from_ref: `stop:${a}`, to_ref: `stop:${b}` }]);
    const expenses = await owner.client.from("expenses").select("id").eq("trip_id", trip);
    expect(expenses.data).toHaveLength(1);
  });

  it("실제 금액으로 고친 교통비는 구간을 지워도 남는다", async () => {
    const trip = await newTrip(owner);
    const me = await memberOf(owner, trip);
    const a = await addStop(trip, 1, "A");
    const b = await addStop(trip, 1, "B");
    await setLeg(trip, 1, leg(`stop:${a}`, `stop:${b}`));
    const row = await owner.client.from("expenses").select("*").eq("trip_id", trip).single();
    const saved = await owner.client.rpc("save_expense", {
      p_trip: trip, p_id: row.data.id,
      p: { title: "지하철", category: "transport", amount: 300, currency: "JPY", day_index: 1, payer_id: me, fx_rate: 9, fx_manual: false },
      p_members: [me],
    });
    expect(saved.error).toBeNull();
    await owner.client.from("stops").delete().eq("id", b);
    expect((await owner.client.from("legs").select("id").eq("trip_id", trip)).data).toEqual([]);
    const left = await owner.client.from("expenses").select("amount,leg_state,leg_id,original_amount").eq("trip_id", trip).single();
    expect(left.data).toEqual({ amount: 300, leg_state: "edited", leg_id: null, original_amount: 260 });
  });

  it("다른 날로 옮길 수 있고, 낡은 순서는 거절한다", async () => {
    const trip = await newTrip(owner);
    const a = await addStop(trip, 1, "A");
    const b = await addStop(trip, 2, "B");
    expect((await owner.client.rpc("arrange_day", { p_trip: trip, p_day: 2, p_ids: [b, a] })).error).toBeNull();
    expect(await order(trip, 1)).toEqual([]);
    expect(await order(trip, 2)).toEqual(["B", "A"]);
    const stale = await owner.client.rpc("arrange_day", { p_trip: trip, p_day: 2, p_ids: [a] });
    expect(stale.error?.message).toBe("stale_order");
  });

  it("이어지지 않은 두 장소에는 구간을 만들 수 없다", async () => {
    const trip = await newTrip(owner);
    const a = await addStop(trip, 1, "A");
    await addStop(trip, 1, "B");
    const c = await addStop(trip, 1, "C");
    expect((await setLeg(trip, 1, leg(`stop:${a}`, `stop:${c}`))).error?.message).toBe("stale_order");
    expect((await owner.client.from("expenses").select("id").eq("trip_id", trip)).data).toEqual([]);
  });

  it("여행이 짧아지면 장소를 마지막 날로 옮기고 잃어버리지 않는다", async () => {
    const trip = await newTrip(owner);
    await addStop(trip, 4, "D4");
    await addStop(trip, 3, "D3");
    const { error } = await owner.client.rpc("update_schedule", {
      p_trip: trip,
      p: tripInput({
        back_departs_at: "2027-11-22T12:00", back_arrives_at: "2027-11-22T13:30", inflight_nights: [],
        lodgings: [{ title: "새 숙소", check_in: "2027-11-20", check_out: "2027-11-22" }],
      }),
    });
    expect(error).toBeNull();
    expect(await order(trip, 3)).toEqual(["D3", "D4"]);
  });
});

describe("일행이 나갈 때", () => {
  it("정산에 들어간 사람은 이름을 남기고, 권한은 바로 사라진다", async () => {
    const trip = await newTrip(owner);
    const me = await memberOf(owner, trip);
    const other = await joinTrip(owner, guest, trip);
    await owner.client.rpc("save_expense", {
      p_trip: trip, p_id: null,
      p: { title: "저녁", category: "food", amount: 9600, currency: "JPY", day_index: 1, payer_id: me, fx_rate: 9, fx_manual: false },
      p_members: [me, other],
    });
    expect((await guest.client.rpc("leave_trip", { p_trip: trip })).error).toBeNull();
    expect((await guest.client.from("trips").select("id").eq("id", trip)).data).toEqual([]);
    const row = await owner.client.from("trip_members").select("status,display_name").eq("id", other).single();
    expect(row.data).toEqual({ status: "left", display_name: "지수" });
  });

  it("개설자는 나갈 수 없고 여행을 지우면 모두 사라진다", async () => {
    const trip = await newTrip(owner);
    await addStop(trip, 1, "A");
    expect((await owner.client.rpc("leave_trip", { p_trip: trip })).error?.code).toBe("42501");
    expect((await owner.client.from("trips").delete().eq("id", trip)).error).toBeNull();
    const rest = await admin().rpc("get_shared_trip", { p_token: "x".repeat(32) });
    expect(rest.data ?? null).toBeNull();
    expect((await owner.client.from("stops").select("id").eq("trip_id", trip)).data).toEqual([]);
  });

  it("계정을 지우면 내 여행은 사라지고 남의 정산은 유지된다", async () => {
    const leaver = await newUser("현우");
    const mine = await newTrip(leaver);
    const trip = await newTrip(owner);
    const member = await joinTrip(owner, leaver, trip);
    await owner.client.rpc("save_expense", {
      p_trip: trip, p_id: null,
      p: { title: "간식", category: "food", amount: 100, currency: "JPY", day_index: 1, payer_id: member, fx_rate: 9, fx_manual: false },
      p_members: [member],
    });
    expect((await leaver.client.rpc("delete_my_account")).error).toBeNull();
    const row = await owner.client.from("trip_members").select("status,display_name,user_id").eq("id", member).single();
    expect(row.data).toEqual({ status: "left", display_name: "탈퇴한 일행", user_id: null });
    expect((await admin().auth.admin.getUserById(leaver.id)).data.user).toBeNull();
    expect((await owner.client.from("trips").select("id").eq("id", mine)).data).toEqual([]);
  });
});

describe("구글 사용량 안전장치", () => {
  it("한도에 닿으면 더 부르지 못하고, 동시에 눌러도 넘지 않는다", async () => {
    const sku = `test-${crypto.randomUUID()}`;
    const calls = await Promise.all(Array.from({ length: 12 }, () => admin().rpc("consume_quota", {
      p_sku: sku, p_user: owner.id, p_daily: 5, p_monthly: 100, p_user_daily: 100,
    })));
    expect(calls.filter((call) => call.data === true)).toHaveLength(5);
  });
});
