import { describe, expect, it } from "vitest";
import { AIRPORTS, countryOf, searchAirports } from "@/lib/airports";
import { CURRENCIES } from "@/lib/countries";
import { clock, clockWithDay, dateLabel, duration, hoursAheadOfKorea, isDate, rangeLabel, todayIn, zonedToUtc } from "@/lib/dates";
import { money, won } from "@/lib/money";
import { inflightHint, lengthLabel, listNights, stayWarnings, tripLength } from "@/lib/nights";
import { defaultTitle, flightProblem, TripInput } from "@/lib/trip-input";

const flights = {
  home_out: "ICN", airport_in: "FUK", airport_out: "FUK", home_back: "ICN",
  out_departs_at: "2026-11-20T07:30", out_arrives_at: "2026-11-20T09:00",
  back_departs_at: "2026-11-23T23:55", back_arrives_at: "2026-11-24T01:20",
};
const stay = { check_in: "2026-11-20", check_out: "2026-11-23" };

describe("날짜", () => {
  it("없는 날짜를 거른다", () => {
    expect(isDate("2026-02-30")).toBe(false);
    expect(isDate("2028-02-29")).toBe(true);
  });
  it("보기 좋은 글자로 바꾼다", () => {
    expect(dateLabel("2026-11-20")).toBe("11/20 (금)");
    expect(rangeLabel("2027-01-10", "2027-01-15", "2026-12-30")).toBe("2027 1/10 (일) – 1/15 (금)");
    expect(clock(1500)).toBe("01:00");
    expect(clockWithDay(1500)).toBe("다음 날 01:00");
    expect(duration(90)).toBe("1시간 30분");
    expect(duration(45)).toBe("45분");
  });
  it("시차와 서머타임을 계산한다", () => {
    expect(hoursAheadOfKorea("Asia/Tokyo", "2026-11-20")).toBe(0);
    expect(hoursAheadOfKorea("Asia/Bangkok", "2026-11-20")).toBe(-2);
    expect(hoursAheadOfKorea("Europe/Paris", "2026-07-01")).toBe(-7);
    expect(hoursAheadOfKorea("Europe/Paris", "2026-12-01")).toBe(-8);
    expect(new Date(zonedToUtc("2026-11-20T09:00", "Asia/Seoul")).toISOString()).toBe("2026-11-20T00:00:00.000Z");
    expect(todayIn("Asia/Seoul", Date.parse("2026-12-30T16:00:00Z"))).toBe("2026-12-31");
  });
});

describe("박과 일", () => {
  it("숙소 박수와 항공 일정으로 센다", () => {
    expect(lengthLabel(tripLength(flights, [stay], ["2026-11-23"]))).toBe("3박 5일 (기내 1박)");
    expect(lengthLabel(tripLength(flights, [stay], []))).toBe("3박 5일");
    expect(lengthLabel(tripLength(flights, [stay], [], { nights: 4, days: null }))).toBe("4박 5일");
  });
  it("빈 밤과 기내 가능성을 찾는다", () => {
    const nights = listNights(flights, [stay], []);
    expect(nights.map((night) => night.kind)).toEqual(["lodging", "lodging", "lodging", "empty"]);
    expect(nights[3]).toMatchObject({ date: "2026-11-23", maybeInflight: true });
    expect(inflightHint("2026-11-23", flights)).toContain("23:55 출발");
  });
  it("새벽 출발이면 전날 밤도 기내일 수 있다", () => {
    const early = { ...flights, back_departs_at: "2026-11-24T01:30", back_arrives_at: "2026-11-24T03:00" };
    const nights = listNights(early, [stay], []);
    expect(nights.at(-1)).toMatchObject({ date: "2026-11-23", maybeInflight: true });
  });
  it("겹친 숙소와 어긋난 날짜를 알린다", () => {
    const stays = [{ check_in: "2026-11-19", check_out: "2026-11-22" }, { check_in: "2026-11-21", check_out: "2026-11-25" }];
    expect(stayWarnings(flights, stays, listNights(flights, stays, []))).toHaveLength(3);
    expect(stayWarnings(flights, [stay], listNights(flights, [stay], []))).toEqual([]);
    expect(tripLength(flights, stays, []).nights).toBe(4);
  });
});

describe("항공편 검사", () => {
  it("시차를 넘는 비행도 올바르게 본다", () => {
    expect(flightProblem(flights)).toBeNull();
    expect(flightProblem({
      ...flights, airport_in: "LAX", airport_out: "LAX",
      out_departs_at: "2026-11-20T20:00", out_arrives_at: "2026-11-20T14:00",
      back_departs_at: "2026-11-27T12:00", back_arrives_at: "2026-11-28T17:30",
    })).toBeNull();
  });
  it("어긋난 시간을 막는다", () => {
    expect(flightProblem({ ...flights, out_arrives_at: "2026-11-20T06:00" })).toContain("가는 편 도착");
    expect(flightProblem({ ...flights, out_arrives_at: "2026-11-23T09:00" })).toContain("너무 길어요");
    expect(flightProblem({ ...flights, back_departs_at: "2026-11-20T08:00" })).toContain("오는 편 출발");
    expect(flightProblem({ ...flights, back_arrives_at: "2026-11-23T01:20" })).toContain("오는 편 도착");
    expect(flightProblem({ ...flights, back_departs_at: "2027-03-23T23:55", back_arrives_at: "2027-03-24T01:20" })).toContain("60일");
  });
  it("여행 입력 전체를 검사한다", () => {
    const input = {
      ...flights, title: " 후쿠오카 여행 ", party_size: 3, arrival_buffer_min: 60, departure_buffer_min: 120,
      nights_override: null, days_override: null, inflight_nights: [], out_flight_no: "ke787", back_flight_no: "",
      lodgings: [{ title: "호텔", ...stay }],
    };
    const parsed = TripInput.parse(input);
    expect(parsed).toMatchObject({ title: "후쿠오카 여행", out_flight_no: "KE787", back_flight_no: null });
    expect(TripInput.safeParse({ ...input, airport_in: "ICN" }).success).toBe(false);
    expect(TripInput.safeParse({ ...input, home_out: "FUK" }).success).toBe(false);
    expect(TripInput.safeParse({ ...input, lodgings: [{ title: "호텔", check_in: "2026-11-23", check_out: "2026-11-23" }] }).success).toBe(false);
    expect(defaultTitle("KIX", "NRT")).toBe("오사카·도쿄 여행");
    expect(defaultTitle("FUK", "FUK")).toBe("후쿠오카 여행");
  });
});

describe("공항", () => {
  it("코드가 겹치지 않고 모든 나라의 통화 정보가 있다", () => {
    expect(new Set(AIRPORTS.map((item) => item.code)).size).toBe(AIRPORTS.length);
    for (const item of AIRPORTS) {
      expect(CURRENCIES[countryOf(item.code).currency], item.code).toBeTruthy();
      expect(() => new Intl.DateTimeFormat("ko", { timeZone: item.timeZone })).not.toThrow();
    }
  });
  it("도시, 코드, 나라, 영어로 찾는다", () => {
    expect(searchAirports("후쿠오카")[0]?.code).toBe("FUK");
    expect(searchAirports("kix")[0]?.code).toBe("KIX");
    expect(searchAirports("도쿄").map((item) => item.code)).toEqual(["NRT", "HND"]);
    expect(searchAirports("bali")[0]?.code).toBe("DPS");
    expect(searchAirports("베트남").length).toBeGreaterThan(4);
    expect(searchAirports("인천")).toEqual([]);
    expect(searchAirports("  ")).toEqual([]);
  });
});

describe("금액", () => {
  it("통화에 맞춰 적는다", () => {
    expect(won(1270180)).toBe("1,270,180원");
    expect(money(1200, "JPY")).toBe("¥1,200");
    expect(money(12.5, "USD")).toBe("$12.50");
    expect(money(100, "CHF")).toBe("CHF 100");
  });
});
