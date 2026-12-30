import { describe, expect, it } from "vitest";
import { hoursWarning } from "@/lib/hours";
import { around, categoryOf, decodePath, readDetails, readPlaces } from "@/lib/places";

describe("장소", () => {
  it("구글 답에서 쓸 수 있는 장소만 읽는다", () => {
    const hits = readPlaces({ places: [
      { id: "ChIJ_a-1", displayName: { text: "신신라멘" }, formattedAddress: "하카타구", types: ["ramen_restaurant", "food"], location: { latitude: 33.59, longitude: 130.42 } },
      { id: "나쁜 id", displayName: { text: "x" }, location: { latitude: 1, longitude: 1 } },
      { id: "no-location", displayName: { text: "x" } },
    ] });
    expect(hits).toEqual([{ id: "ChIJ_a-1", title: "신신라멘", address: "하카타구", category: "food", lat: 33.59, lng: 130.42 }]);
    expect(readPlaces(null)).toEqual([]);
    expect(readPlaces({})).toEqual([]);
  });
  it("종류를 나눈다", () => {
    expect(["coffee_shop", "art_museum", "department_store", "shinto_shrine", "bar", "barber_shop", "bank"].map((type) => categoryOf([type]))).toEqual(
      ["cafe", "museum", "shopping", "sight", "food", "shopping", "etc"]);
  });
  it("영업시간을 옮긴다", () => {
    const read = (periods: unknown) => readDetails({ regularOpeningHours: { periods } })?.hours;
    expect(read([{ open: { day: 0, hour: 0, minute: 0 } }])).toEqual({ always: true, periods: [] });
    expect(read([{ open: { day: 5, hour: 18, minute: 0 }, close: { day: 6, hour: 2, minute: 0 } }])).toEqual({ always: false, periods: [{ d: 5, o: 1080, c: 1560 }] });
    expect(read([{ open: { day: 6, hour: 18, minute: 0 }, close: { day: 0, hour: 0, minute: 0 } }])).toEqual({ always: false, periods: [{ d: 6, o: 1080, c: 1440 }] });
    expect(readDetails({ rating: 4 })?.hours).toBeNull();
    const weekend = read([{ open: { day: 5, hour: 18, minute: 0 }, close: { day: 6, hour: 2, minute: 0 } }])!;
    expect(hoursWarning(weekend, 6, 60, 90)).toBeNull();
  });
  it("경로를 푼다", () => {
    expect(decodePath("_p~iF~ps|U_ulLnnqC_mqNvxq`@")).toEqual([{ lat: 38.5, lng: -120.2 }, { lat: 40.7, lng: -120.95 }, { lat: 43.252, lng: -126.453 }]);
    expect(decodePath("")).toEqual([]);
  });
  it("가까운 네모를 만든다", () => {
    const box = around(33.59, 130.41, 1500);
    expect((box.high.latitude - box.low.latitude) * 111_320).toBeCloseTo(3000, 0);
    expect(box.high.longitude - box.low.longitude).toBeGreaterThan(box.high.latitude - box.low.latitude);
  });
});
