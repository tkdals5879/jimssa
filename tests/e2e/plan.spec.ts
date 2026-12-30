import { expect, test, type Page } from "@playwright/test";
import { joinTrip, newTrip, newUser, type TestUser } from "../helpers/supabase";
import { freshUser, loginAs, settled } from "../helpers/session";

async function seedStops(user: TestUser, trip: string, day: number, titles: string[]) {
  const ids: string[] = [];
  for (const title of titles) {
    const { data, error } = await user.client.rpc("add_stop", { p_trip: trip, p_day: day, p: { title } });
    if (error) throw error;
    ids.push(data as string);
  }
  return ids;
}

const titles = (page: Page) => page.getByRole("tabpanel").getByRole("heading", { level: 3 }).allTextContents();

test("장소를 넣고, 체류와 출발 시간을 바꾸고, 옮기고, 지운다", async ({ page, context, baseURL }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  const user = await freshUser(context, "상민", baseURL!);
  const trip = await newTrip(user);
  await page.goto(`/trips/${trip}`);
  await expect(page.getByRole("tab", { name: /1일차/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("10:00 출발")).toBeVisible();
  await expect(page.getByText("1일차에 넣은 장소가 없어요")).toBeVisible();

  await page.getByRole("textbox", { name: "1일차에 장소 추가" }).fill("쿠시다 신사");
  await page.getByRole("button", { name: "추가", exact: true }).click();
  await page.getByRole("button", { name: "지도에서 직접 고르기" }).click();
  await expect(page.getByLabel("장소 이름")).toHaveValue("쿠시다 신사");
  await page.getByLabel("주소").fill("하카타구 가미카와바타마치");
  await page.getByRole("button", { name: "넣기", exact: true }).click();
  await expect(page.getByRole("heading", { name: /쿠시다 신사/ })).toBeVisible();
  await expect(page.getByText("방문 1곳")).toBeVisible();
  await expect(page.getByText("미정 2구간")).toBeVisible();

  await page.getByRole("button", { name: /^체류 1시간/ }).click();
  await page.getByRole("button", { name: "체류 시간 줄이기" }).click();
  await page.getByRole("button", { name: "체류 시간 줄이기" }).click();
  await expect(page.getByRole("button", { name: /^체류 40분/ })).toBeVisible();
  await page.getByRole("button", { name: "완료" }).click();

  await page.getByRole("button", { name: /출발 시간 10:00/ }).click();
  await page.getByRole("textbox", { name: "출발 시간" }).or(page.locator('input[type="time"]')).first().fill("08:00");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("10:00부터 출발할 수 있어요")).toBeVisible();
  await page.locator('input[type="time"]').fill("11:30");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("11:30 출발")).toBeVisible();

  await page.getByRole("button", { name: "쿠시다 신사 고치기" }).click();
  await page.getByLabel("메모").fill("운세 뽑기");
  await page.getByLabel("가는 날").selectOption({ label: await page.getByLabel("가는 날").locator("option").nth(1).innerText() });
  await page.getByRole("dialog").getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("2일차로 옮겼어요")).toBeVisible();
  await page.getByRole("tab", { name: /2일차/ }).click();
  await expect(page.getByText("운세 뽑기")).toBeVisible();
  await settled(page);
  await page.reload();
  await expect(page.getByRole("button", { name: /^체류 40분/ })).toBeVisible();

  await page.getByRole("button", { name: "쿠시다 신사 고치기" }).click();
  await page.getByRole("button", { name: "지우기" }).click();
  await expect(page.getByText("2일차에 넣은 장소가 없어요")).toBeVisible();
  await settled(page);
  await page.reload();
  await expect(page.getByText("2일차에 넣은 장소가 없어요")).toBeVisible();
  expect(errors).toEqual([]);
});

test("순서를 키보드와 끌기로 바꾸면 저장된다", async ({ page, context, baseURL }) => {
  const user = await freshUser(context, "상민", baseURL!);
  const trip = await newTrip(user);
  await seedStops(user, trip, 2, ["가", "나", "다"]);
  await page.goto(`/trips/${trip}?day=2`);
  await expect.poll(() => titles(page)).toEqual(["1가", "2나", "3다"]);

  const grip = page.getByRole("button", { name: "가 순서 바꾸기" });
  await grip.focus();
  await page.keyboard.press("Space");
  await expect(page.getByText("가, 1번째 자리예요.")).toBeAttached();
  await page.waitForTimeout(100);
  await page.keyboard.press("ArrowDown");
  await expect(page.getByText("가, 2번째 자리예요.")).toBeAttached();
  await page.keyboard.press("Space");
  await expect.poll(() => titles(page)).toEqual(["1나", "2가", "3다"]);
  await settled(page);
  await page.reload();
  await expect.poll(() => titles(page)).toEqual(["1나", "2가", "3다"]);

  if (test.info().project.name === "mobile") {
    await page.getByRole("button", { name: "일정 크게 보기" }).click();
    await page.waitForTimeout(300);
  }
  const handle = page.getByRole("button", { name: "나 순서 바꾸기" });
  await handle.click({ trial: true });
  const from = (await handle.boundingBox())!;
  await page.mouse.move(from.x + 10, from.y + 10);
  await page.mouse.down();
  const moved = page.getByText("나, 2번째 자리예요.");
  for (let step = 1; step < 60 && !(await moved.count()); step += 1) {
    await page.mouse.move(from.x + 10, from.y + 10 + step * 6);
    await page.waitForTimeout(40);
  }
  await page.mouse.up();
  await expect.poll(() => titles(page)).toEqual(["1가", "2나", "3다"]);
});

test("일행이 고치면 새로고침 없이 보인다", async ({ page, context, baseURL }) => {
  const owner = await freshUser(context, "상민", baseURL!);
  const friend = await newUser("지수");
  const trip = await newTrip(owner);
  await joinTrip(owner, friend, trip);
  const live = page.waitForEvent("websocket");
  await page.goto(`/trips/${trip}?day=3`);
  const socket = await live;
  await socket.waitForEvent("framereceived", (frame) => String(frame.payload).includes("ok"));
  await page.waitForTimeout(500);
  await seedStops(friend, trip, 3, ["오호리 공원"]);
  await expect(page.getByRole("heading", { name: /오호리 공원/ })).toBeVisible({ timeout: 10_000 });
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain("eyJ");
});

test("승인된 일행은 고칠 수 있고, 전체 동선에서 하루를 고를 수 있다", async ({ page, context, baseURL }) => {
  const owner = await newUser("상민");
  const friend = await newUser("지수");
  const trip = await newTrip(owner);
  await joinTrip(owner, friend, trip);
  await seedStops(owner, trip, 2, ["쿠시다 신사", "캐널시티"]);
  await loginAs(context, friend, baseURL!);
  await page.goto(`/trips/${trip}?day=all`);
  await page.getByRole("tabpanel").getByRole("button", { name: /2일차/ }).click();
  await expect.poll(() => titles(page)).toEqual(["1쿠시다 신사", "2캐널시티"]);
  await page.getByRole("tab", { name: /2일차/ }).press("ArrowRight");
  await expect(page.getByRole("tab", { name: /3일차/ })).toBeFocused();
  await expect(page.getByText("3일차에 넣은 장소가 없어요")).toBeVisible();
});
