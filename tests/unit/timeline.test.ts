import { describe, expect, it } from "vitest";
import { hoursLabel, hoursWarning } from "@/lib/hours";
import { withParticle } from "@/lib/korean";
import { buildDay, buildTrip, defaultDay } from "@/lib/timeline";
import type { LegView, StopView, TripView } from "@/lib/trip-view";

const stop = (id: string, day: number, patch: Partial<StopView> = {}): StopView => ({
  id, day_index: day, title: id, address: null, memo: null, category: "sight", stay_min: 60,
  place_id: null, lat: null, lng: null, hours: null, ...patch,
});
const leg = (day: number, from: string, to: string, minutes: number, patch: Partial<LegView> = {}): LegView => ({
  id: `${from}${to}`, day_index: day, from_ref: from, to_ref: to, mode: "walk", duration_min: minutes, distance_m: null,
  fare_amount: null, fare_currency: null, fare_source: "none", source: "manual", transfers: null, steps: null, path: null, ...patch,
});
const view = (patch: Partial<TripView> = {}): TripView => ({
  title: "후쿠오카 여행", startsOn: "2026-11-20", endsOn: "2026-11-24", arrivesOn: "2026-11-20", leavesOn: "2026-11-23",
  length: "3박 5일", airportIn: "FUK", airportOut: "FUK", arrivalFrom: 600, leaveBy: 1315, departsAt: "23:55", bufferLabel: "2시간",
  lodgings: [{ ref: "lodging:h", title: "하카타 호텔", address: null, lat: null, lng: null, check_in: "2026-11-20", check_out: "2026-11-23" }],
  dayStarts: {}, stops: [], legs: [], moneyDisplay: "both", rates: {}, currencies: ["JPY"], ...patch,
});
const everyday = (o: number, c: number) => ({ always: false, periods: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ d, o, c })) });

describe("하루 동선", () => {
  it("첫날은 공항에서, 마지막 날은 공항으로 간다", () => {
    const days = buildTrip(view());
    expect(days).toHaveLength(5);
    expect(days[0]).toMatchObject({ startAt: 600, start: { ref: "airport_in" }, end: { ref: "lodging:h", title: "숙소 도착 (체크인)" } });
    expect(days[1]).toMatchObject({ startAt: 540, start: { title: "숙소에서 출발", detail: "하카타 호텔 · 2박째" }, endHop: null });
    expect(days[3]).toMatchObject({ start: { title: "숙소에서 출발 (체크아웃, 짐 보관)" }, end: { ref: "airport_out" }, leaveBy: 1315 });
    expect(days[4]).toMatchObject({ flightOnly: true, start: null, end: null });
  });
  it("이동수단을 고른 곳까지만 시각을 계산한다", () => {
    const day = buildDay(view({
      dayStarts: { 2: 526 }, stops: [stop("a", 2, { stay_min: 40 }), stop("b", 2), stop("c", 2)],
      legs: [leg(2, "lodging:h", "stop:a", 14), leg(2, "stop:b", "stop:c", 9, { fare_amount: 260, fare_currency: "JPY" })],
    }), 2);
    expect(day.nodes.map((node) => [node.arrive, node.depart])).toEqual([[540, 580], [null, null], [null, null]]);
    expect(day.summary).toMatchObject({ visits: 3, stayMin: 160, moveMin: 23, undecided: 2, fares: [{ currency: "JPY", amount: 260 }], alert: null });
  });
  it("숙소를 옮기는 날과 숙소가 없는 날", () => {
    const moving = view({ lodgings: [
      { ref: "lodging:a", title: "A", address: null, lat: null, lng: null, check_in: "2026-11-20", check_out: "2026-11-21" },
      { ref: "lodging:b", title: "B", address: null, lat: null, lng: null, check_in: "2026-11-21", check_out: "2026-11-22" },
    ] });
    const day = buildDay(moving, 2);
    expect(day.start?.ref).toBe("lodging:a");
    expect(day.end?.ref).toBe("lodging:b");
    expect(day.endHop).toMatchObject({ from: "lodging:a", to: "lodging:b" });
    const homeless = buildDay({ ...moving, stops: [stop("x", 4)] }, 4);
    expect(homeless.start).toBeNull();
    expect(homeless.nodes[0]).toMatchObject({ hop: null, arrive: 540 });
  });
  it("도착 전 시각으로는 시작하지 않는다", () => {
    expect(buildDay(view({ dayStarts: { 1: 500 } }), 1).startAt).toBe(600);
    expect(buildDay(view({ dayStarts: { 1: 720 } }), 1).startAt).toBe(720);
  });
  it("공항에 늦으면 알려준다", () => {
    const late = buildDay(view({ stops: [stop("캐널시티", 4, { stay_min: 800 })], legs: [leg(4, "lodging:h", "stop:캐널시티", 37)] }), 4);
    expect(late.summary.alert).toBe("21:55까지 공항에 가야 하는데 캐널시티에서 22:57에 나와요. 체류를 줄여 보세요.");
    expect(late.summary).toMatchObject({ warnings: 1, activeMin: 837 });
    const near = buildDay(view({ stops: [stop("a", 4, { stay_min: 740 })], legs: [leg(4, "lodging:h", "stop:a", 10), leg(4, "stop:a", "airport_out", 40)] }), 4);
    expect(near.summary.alert).toContain("15분 일찍");
  });
  it("자정을 넘기면 알려준다", () => {
    const day = buildDay(view({ dayStarts: { 2: 1200 }, stops: [stop("a", 2, { stay_min: 240 })], legs: [leg(2, "lodging:h", "stop:a", 10)] }), 2);
    expect(day.summary.alert).toContain("다음 날 00:10");
  });
  it("오늘이 여행 중이면 그날을 연다", () => {
    expect(defaultDay(view(), "2026-11-22")).toBe(3);
    expect(defaultDay(view(), "2026-10-01")).toBe(1);
  });
});

describe("영업시간", () => {
  it("영업 전, 마감, 휴무를 구분한다", () => {
    const hours = everyday(660, 1020);
    expect(hoursWarning(hours, 1, 600, 700)).toBe("도착 시 영업 전 (11:00 오픈)");
    expect(hoursWarning(hours, 1, 660, 1020)).toBeNull();
    expect(hoursWarning(hours, 1, 960, 1080)).toBe("머무는 중 영업 종료 (17:00 마감)");
    expect(hoursWarning(hours, 1, 1020, 1080)).toBe("도착 시 영업 종료 (17:00 마감)");
    const weekdays = { always: false, periods: hours.periods.filter((item) => item.d !== 1) };
    expect(hoursWarning(weekdays, 1, 700, 760)).toBe("이 요일(월) 휴무");
    expect(hoursWarning(weekdays, 1, null, null)).toBe("이 요일(월) 휴무");
    expect(hoursWarning({ always: true, periods: [] }, 1, 100, 200)).toBeNull();
  });
  it("자정을 넘는 영업과 점심 휴식을 다룬다", () => {
    const night = everyday(1080, 1560);
    expect(hoursWarning(night, 6, 1380, 1500)).toBeNull();
    expect(hoursWarning(night, 0, 60, 100)).toBeNull();
    expect(hoursWarning(night, 0, 60, 200)).toBe("머무는 중 영업 종료 (02:00 마감)");
    const split = { always: false, periods: [{ d: 2, o: 660, c: 840 }, { d: 2, o: 1020, c: 1320 }] };
    expect(hoursWarning(split, 2, 900, 960)).toBe("도착 시 영업 전 (17:00 오픈)");
    expect(hoursLabel(split, 2)).toBe("11:00–14:00, 17:00–22:00");
    expect(hoursLabel(split, 3)).toBe("휴무");
  });
});

describe("조사", () => {
  it("받침에 맞춘다", () => {
    expect(withParticle("공원", "으로", "로")).toBe("공원으로");
    expect(withParticle("신사", "으로", "로")).toBe("신사로");
    expect(withParticle("호텔", "으로", "로")).toBe("호텔로");
    expect(withParticle("KFC", "으로", "로")).toBe("KFC로");
  });
});
