import { expect, test } from "@playwright/test";
import { admin, newTrip } from "../helpers/supabase";
import { freshUser } from "../helpers/session";

test("이동수단을 골라 시각과 교통비를 채운다", async ({ page, context, baseURL }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  const user = await freshUser(context, "상민", baseURL!);
  const trip = await newTrip(user, { lodgings: [{ title: "호텔", check_in: "2027-11-20", check_out: "2027-11-23" }] });
  const spot = (title: string, shift: number) => ({ title, place_id: `fake-${title === "가" ? "a" : "b"}`, lat: 33.59 + shift, lng: 130.4 + shift });
  for (const place of [spot("가", 0), spot("나", 0.01)]) {
    const { error } = await user.client.rpc("add_stop", { p_trip: trip, p_day: 2, p: place });
    expect(error).toBeNull();
  }
  await user.client.rpc("add_stop", { p_trip: trip, p_day: 2, p: { title: "주소 없는 곳" } });
  await page.goto(`/trips/${trip}?day=2`);
  const group = (name: string) => page.getByRole("group", { name: `${name} 가는 이동수단` });

  await group("가로").getByRole("button", { name: "도보" }).click();
  await expect(page.getByText("걸리는 시간을 직접 적어 주세요")).toBeVisible();
  await page.getByLabel("분", { exact: true }).fill("14");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("09:14 도착")).toBeVisible();

  await group("나로").getByRole("button", { name: "대중교통" }).click();
  await expect(page.getByText("10:36 도착")).toBeVisible();
  await expect(page.getByText("경로 4개 중 선택")).toBeVisible();
  await expect(page.getByText("교통비 ¥260")).toBeVisible();
  await expect(page.getByText("오호리코엔 → 나카스카와바타")).toBeVisible();
  await page.getByRole("button", { name: /27분.*환승 1회/ }).click();
  await expect(page.getByText("10:41 도착")).toBeVisible();
  await expect(page.getByText("교통비 ¥300")).toBeVisible();

  await group("나로").getByRole("button", { name: "택시" }).click();
  await expect(page.getByText("10:23 도착")).toBeVisible();
  await expect(page.getByText(/예상 ¥\d/)).toBeVisible();

  await group("주소 없는 곳으로").getByRole("button", { name: "대중교통" }).click();
  await expect(page.getByRole("link", { name: "구글 지도에서 대중교통 경로 보기" })).toHaveAttribute("href", /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1/);
  await page.getByLabel("시간", { exact: true }).fill("1");
  await page.getByLabel("요금").fill("500");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("12:23 도착")).toBeVisible();

  await expect.poll(async () => {
    const { data } = await admin().from("expenses").select("title, krw_amount, estimated, leg_state").eq("trip_id", trip).order("created_at");
    return data?.map((row) => [row.title, row.estimated, row.leg_state]);
  }).toEqual([["가 → 나 택시", true, "auto"], ["나 → 주소 없는 곳 대중교통", false, "auto"]]);

  await page.getByRole("button", { name: "선택 취소" }).nth(1).click();
  await expect(page.getByText("도착 시각 미정")).toHaveCount(3);
  await expect.poll(async () => (await admin().from("expenses").select("id").eq("trip_id", trip)).data?.length).toBe(1);
  expect(errors).toEqual([]);
});

test("막차가 끊긴 시간이면 다른 수단을 권한다", async ({ page, context, baseURL }) => {
  const user = await freshUser(context, "상민", baseURL!);
  const trip = await newTrip(user);
  for (const [title, place] of [["가", "late-a"], ["나", "late-b"]]) {
    await user.client.rpc("add_stop", { p_trip: trip, p_day: 2, p: { title, place_id: place, lat: 33.5, lng: 130.4, stay_min: 10 } });
  }
  await user.client.from("day_settings").insert({ trip_id: trip, day_index: 2, start_min: 1390 });
  await page.goto(`/trips/${trip}?day=2`);
  await page.getByRole("group", { name: "나로 가는 이동수단" }).getByRole("button", { name: "도보" }).click();
  await expect(page.getByRole("button", { name: "선택 취소" })).toBeVisible();
  const { data } = await user.client.from("stops").select("id").eq("trip_id", trip).eq("title", "나").single();
  const lodging = await user.client.from("lodgings").select("id").eq("trip_id", trip).single();
  await user.client.rpc("set_leg", { p_trip: trip, p_day: 2, p: { from_ref: `stop:${data!.id}`, to_ref: `lodging:${lodging.data!.id}`, mode: "walk", duration_min: 5, fare_source: "free", source: "manual" } });
  const first = await user.client.from("stops").select("id").eq("trip_id", trip).eq("title", "가").single();
  await user.client.rpc("set_leg", { p_trip: trip, p_day: 2, p: { from_ref: `lodging:${lodging.data!.id}`, to_ref: `stop:${first.data!.id}`, mode: "walk", duration_min: 5, fare_source: "free", source: "manual" } });
  await expect(page.getByText("23:15 도착")).toBeVisible();
  await page.getByRole("group", { name: "나로 가는 이동수단" }).getByRole("button", { name: "대중교통" }).click();
  await expect(page.getByText("23:25 이후에는 대중교통 경로가 없어요")).toBeVisible();
});
