import { expect, test } from "@playwright/test";
import { admin, newTrip } from "../helpers/supabase";
import { freshUser, settled } from "../helpers/session";

test("검색해서 넣으면 지도에 보이고 영업시간으로 알려 준다", async ({ page, context, baseURL }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  const user = await freshUser(context, "상민", baseURL!);
  const trip = await newTrip(user);
  await page.goto(`/trips/${trip}?day=3`);
  const map = page.locator("[data-maps]");
  await expect(map.getByRole("img", { name: "숙소" })).toBeAttached();
  await page.getByRole("textbox", { name: "3일차에 장소 추가" }).fill("쿠시다 신사");
  await page.getByRole("button", { name: "추가", exact: true }).click();
  const result = page.getByRole("listitem").filter({ hasText: "쿠시다 신사 별관" });
  await expect(result).toBeVisible();
  await expect(map.getByRole("img", { name: "쿠시다 신사", exact: true })).toHaveText("A");
  await expect(page.getByText("Google Maps", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "쿠시다 신사 별관 영업시간과 평점 보기" }).click();
  await expect(page.getByText("월요일 휴무")).toBeVisible();
  await expect(page.getByText(/★4.3 \(1,204\)/)).toBeVisible();
  await page.getByRole("group", { name: "장소 종류" }).getByRole("button", { name: "식사" }).click();
  await expect(page.getByText(/^식사 · 쿠시다 신사 주소/)).toBeVisible();
  await page.getByRole("button", { name: "숙소 근처" }).click();
  await page.getByRole("searchbox").fill("없는 곳");
  await page.getByRole("button", { name: "검색", exact: true }).click();
  await expect(page.getByText("‘없는 곳’에 맞는 장소가 없어요")).toBeVisible();
  await page.getByRole("searchbox").fill("쿠시다 신사");
  await page.getByRole("button", { name: "검색", exact: true }).click();
  await page.getByRole("button", { name: "쿠시다 신사 넣기" }).click();
  await expect(page.getByRole("searchbox")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /쿠시다 신사/ })).toBeVisible();
  await expect(map.getByRole("img", { name: "쿠시다 신사" })).toHaveText("1");
  await expect(map).toHaveAttribute("data-lines", "2");
  await expect.poll(async () => (await admin().from("stops").select("hours").eq("trip_id", trip).single()).data?.hours).toMatchObject({ always: false });
  await settled(page);
  await page.reload();
  await expect(page.getByText("이 요일(월) 휴무")).toBeVisible();

  await page.getByRole("link", { name: "정산" }).filter({ visible: true }).click();
  await expect(page.getByText("아직 기록한 지출이 없어요")).toBeVisible();
  await page.getByRole("link", { name: "일정" }).filter({ visible: true }).click();
  await expect(map).toHaveAttribute("data-maps", "1");
  await expect(map.getByRole("img", { name: "숙소" })).toBeAttached();
  expect(errors).toEqual([]);
});

test("지도를 눌러 위치를 골라 직접 넣는다", async ({ page, context, baseURL }) => {
  const user = await freshUser(context, "상민", baseURL!);
  const trip = await newTrip(user);
  await page.goto(`/trips/${trip}?day=2`);
  await page.getByRole("button", { name: "추가", exact: true }).click();
  await page.getByRole("button", { name: "지도에서 직접 고르기" }).click();
  const map = page.locator("[data-maps]");
  const box = (await map.boundingBox())!;
  await page.waitForTimeout(300);
  await map.click({ position: { x: box.width / 2 + 40, y: 110 } });
  await expect(page.getByText("위치를 골랐어요. 다른 곳을 누르면 바뀌어요.")).toBeVisible();
  await page.getByLabel("장소 이름").fill("숨은 골목");
  await page.getByRole("button", { name: "넣기", exact: true }).click();
  await expect(map.getByRole("img", { name: "숨은 골목" })).toHaveText("1");
  const stop = await admin().from("stops").select("lat, lng, place_id").eq("trip_id", trip).single();
  expect(stop.data?.lat).toBeCloseTo(33.59, 1);
  expect(stop.data?.place_id).toBeNull();
});

test("동선 강조를 켜면 지도가 옅어지고, 다음에 열어도 그대로다", async ({ page, context, baseURL }) => {
  let loads = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/map") loads += 1;
  });
  const user = await freshUser(context, "상민", baseURL!);
  const trip = await newTrip(user);
  const added = await user.client.rpc("add_stop", { p_trip: trip, p_day: 2, p: { title: "공원", lat: 33.6, lng: 130.42 } });
  expect(added.error).toBeNull();
  await admin().from("stops").update({ lat: 33.6, lng: 130.42 }).eq("trip_id", trip);
  await page.goto(`/trips/${trip}?day=2`);
  const map = page.locator("[data-maps]");
  const toggle = page.getByRole("button", { name: "동선 강조" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(map).toHaveAttribute("data-styles", "0");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(map).not.toHaveAttribute("data-styles", "0");
  await expect(map.getByRole("img", { name: "공원" })).toBeAttached();
  await toggle.click();
  await expect(map).toHaveAttribute("data-styles", "0");
  await toggle.click();
  expect(loads).toBe(1);
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(map).not.toHaveAttribute("data-styles", "0");
});

test("지도 횟수를 다 쓰면 순서 그림으로 바꾸고, 숙소는 검색해서 고른다", async ({ page, context, baseURL }) => {
  const user = await freshUser(context, "상민", baseURL!);
  const trip = await newTrip(user, { lodgings: [] });
  await page.route("**/api/map", (route) => route.fulfill({ status: 429, body: "null" }));
  await page.goto(`/trips/${trip}`);
  await expect(page.getByText(/오늘 쓸 수 있는 지도 무료 횟수를 다 써서/)).toBeAttached();
  await expect(page.locator("[data-maps]")).toHaveCount(0);
  await page.goto(`/trips/${trip}/settings`);
  await page.getByRole("button", { name: /^숙소/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("숙소 이름").fill("하카타");
  await dialog.getByRole("button", { name: "숙소 찾기" }).click();
  await dialog.getByRole("button", { name: /하카타 호텔/ }).click();
  await expect(dialog.getByText("지도 위치가 정해졌어요")).toBeVisible();
  await dialog.getByRole("button", { name: "저장" }).click();
  await expect(dialog).toBeHidden();
  const stay = await admin().from("lodgings").select("title, place_id, lat").eq("trip_id", trip).single();
  expect(stay.data).toMatchObject({ title: "하카타 호텔", place_id: "fake-hotel", lat: 33.59 });
});

test("지도가 안 뜨는 까닭을 나눠서 알려 준다", async ({ page, context, baseURL }) => {
  const user = await freshUser(context, "상민", baseURL!);
  const trip = await newTrip(user);
  await page.goto(`/trips/${trip}`);
  await expect(page.locator("[data-maps]")).toBeAttached();
  await page.evaluate(() => (window as unknown as { gm_authFailure: () => void }).gm_authFailure());
  await expect(page.getByText(/구글이 지도 키를 받아 주지 않아/)).toBeAttached();
  await page.route("**/api/map", (route) => route.fulfill({ status: 503, body: "null" }));
  await page.reload();
  await expect(page.getByText(/구글 지도를 불러오지 못해/)).toBeAttached();
  await expect(page.getByText(/env\.local/)).toHaveCount(0);
});

test("지도 열쇠는 로그인하거나 공유 링크가 있어야 준다", async ({ request, page, context, baseURL }) => {
  expect((await request.post("/api/map")).status()).toBe(403);
  await page.goto("/login");
  const ask = (path: string) => page.evaluate(async (url) => (await fetch(url, { method: "POST" })).status, path);
  expect(await ask("/api/map")).toBe(401);
  expect(await ask(`/api/map?t=${"a".repeat(32)}`)).toBe(401);
  const user = await freshUser(context, "상민", baseURL!);
  const trip = await newTrip(user);
  const link = await user.client.from("share_links").select("token").eq("trip_id", trip).single();
  await context.clearCookies();
  await page.goto(`/t/${link.data!.token}`);
  await expect(page.locator("[data-maps]")).toBeAttached();
  await expect(page.locator("[data-maps]").getByRole("img", { name: "숙소" })).toHaveCount(0);
});
