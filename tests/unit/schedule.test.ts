import { describe, expect, it } from "vitest";
import { emptyLodging, emptySchedule, shiftStays } from "@/lib/schedule-draft";
import { TripSettings } from "@/lib/trip-input";

describe("여행 설정", () => {
  it("도착일이 밀리면 숙소와 기내 숙박도 같은 만큼 민다", () => {
    const draft = {
      ...emptySchedule(), outArrives: { date: "2027-11-27", time: "09:00" },
      lodgings: [emptyLodging("2027-11-20", "2027-11-23")], inflight: ["2027-11-23"],
    };
    const moved = shiftStays(draft, "2027-11-20");
    expect(moved.lodgings[0]).toMatchObject({ check_in: "2027-11-27", check_out: "2027-11-30" });
    expect(moved.inflight).toEqual(["2027-11-30"]);
    expect(shiftStays(draft, "2027-11-27")).toBe(draft);
  });
  it("정해진 항목만 바꿀 수 있다", () => {
    expect(TripSettings.safeParse({ title: "새 이름" }).success).toBe(true);
    expect(TripSettings.safeParse({ owner_id: "x" }).success).toBe(false);
    expect(TripSettings.safeParse({}).success).toBe(false);
    expect(TripSettings.safeParse({ title: "가", owner_id: "x" }).success).toBe(false);
  });
});
