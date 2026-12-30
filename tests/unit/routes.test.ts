import { describe, expect, it } from "vitest";
import { moneyParts } from "@/lib/money";
import { mapsLink, readRoutes, searchableDeparture } from "@/lib/routes";
import { estimateTaxi } from "@/lib/taxi";

const fukuoka = { country: "JP", lat: 33.59, lng: 130.41, departAt: 720 };

describe("택시 요금 예상", () => {
  it("기본거리 안이면 기본요금이다", () => {
    expect(estimateTaxi({ ...fukuoka, meters: 900, seconds: 130 })).toEqual({ amount: 600, currency: "JPY" });
  });
  it("거리와 막히는 시간만큼 오르고 심야에는 더 비싸다", () => {
    const day = estimateTaxi({ ...fukuoka, meters: 5000, seconds: 720 })!.amount;
    const jam = estimateTaxi({ ...fukuoka, meters: 5000, seconds: 1800 })!.amount;
    const night = estimateTaxi({ ...fukuoka, meters: 5000, seconds: 720, departAt: 1400 })!.amount;
    expect(day).toBe(2100);
    expect(jam).toBeGreaterThan(day);
    expect(night).toBeGreaterThan(day);
  });
  it("일본이 아니면 어림하지 않는다", () => {
    expect(estimateTaxi({ ...fukuoka, country: "VN", meters: 5000, seconds: 600 })).toBeNull();
  });
});

describe("경로 응답 읽기", () => {
  const ride = { staticDuration: "480s", transitDetails: { transitLine: { nameShort: "공항선", color: "#zzz" }, stopDetails: { departureStop: { name: "가" }, arrivalStop: { name: "나" } }, stopCount: 3 } };
  it("같은 경로를 합치고 빠른 순서로 놓는다", () => {
    const route = (seconds: number) => ({ duration: `${seconds}s`, legs: [{ steps: [{ staticDuration: "100s" }, { staticDuration: "80s" }, ride, { staticDuration: "60s" }] }] });
    const options = readRoutes({ routes: [route(1600), route(1300), route(1300)] }, "transit");
    expect(options.map((option) => option.duration_min)).toEqual([22, 27]);
    expect(options[0]).toMatchObject({ transfers: 0, fare_source: "none", fare_amount: null });
    expect(options[0]?.steps).toMatchObject([{ kind: "walk", minutes: 3 }, { kind: "ride", line: "공항선", minutes: 8, stops: 3 }, { kind: "walk", minutes: 1 }]);
  });
  it("요금을 읽고, 이상한 응답은 버린다", () => {
    const fare = { travelAdvisory: { transitFare: { currencyCode: "USD", units: "2", nanos: 900000000 } } };
    expect(readRoutes({ routes: [{ duration: "600s", legs: [{ steps: [ride] }], ...fare }] }, "transit")[0]).toMatchObject({ fare_amount: 2.9, fare_currency: "USD", fare_source: "google" });
    expect(readRoutes({ routes: [{ duration: "금방" }, null] }, "walk")).toEqual([]);
    expect(readRoutes({ routes: [{ duration: "600s", legs: [{ steps: [{ staticDuration: "600s" }] }] }] }, "transit")).toEqual([]);
    expect(readRoutes(null, "car")).toEqual([]);
    expect(readRoutes({ routes: [{ duration: "61s", distanceMeters: 80 }] }, "walk")[0]).toMatchObject({ duration_min: 1, fare_source: "free" });
  });
});

describe("검색할 출발 시각", () => {
  const now = Date.parse("2026-12-30T00:00:00Z");
  it("먼 날짜와 지난 날짜는 가까운 같은 요일로 찾는다", () => {
    expect(searchableDeparture("2027-01-05", 540, "Asia/Tokyo", now)).toBe("2027-01-05T00:00:00.000Z");
    const far = searchableDeparture("2027-11-20", 540, "Asia/Tokyo", now);
    expect(new Date(far).getUTCDay()).toBe(new Date("2027-11-20T00:00:00Z").getUTCDay());
    expect(Date.parse(far) - now).toBeLessThan(91 * 86_400_000);
    const past = searchableDeparture("2026-11-20", 540, "Asia/Tokyo", now);
    expect(Date.parse(past)).toBeGreaterThan(now);
    expect(new Date(past).getUTCDay()).toBe(5);
  });
});

describe("표시", () => {
  it("금액 표시 설정을 따른다", () => {
    expect(moneyParts(260, "JPY", "both", 9.05)).toEqual({ main: "¥260", sub: "약 2,400원" });
    expect(moneyParts(260, "JPY", "local", 9.05)).toEqual({ main: "¥260", sub: null });
    expect(moneyParts(260, "JPY", "krw", 9.05)).toEqual({ main: "약 2,400원", sub: null });
    expect(moneyParts(260, "JPY", "krw", undefined)).toEqual({ main: "¥260", sub: null });
  });
  it("구글 지도 주소를 만든다", () => {
    expect(mapsLink("가&나", "다", "transit")).toContain("origin=%EA%B0%80%26%EB%82%98&destination=%EB%8B%A4&travelmode=transit");
  });
});
