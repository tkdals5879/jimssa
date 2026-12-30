import { expect, test, type Page } from "@playwright/test";
import { newTrip } from "../helpers/supabase";
import { freshUser } from "../helpers/session";

async function pickAirport(page: Page, label: string, query: string, option: RegExp) {
  await page.getByRole("combobox", { name: label }).fill(query);
  await page.getByRole("option", { name: option }).click();
}

async function fillFlights(page: Page) {
  const out = page.getByRole("region", { name: "가는 편" });
  await out.getByLabel("출발 날짜").fill("2027-11-20");
  await out.getByLabel("출발 시간").fill("07:30");
  await expect(out.getByLabel("도착 날짜")).toHaveValue("2027-11-20");
  await out.getByLabel("도착 시간").fill("09:00");
  const back = page.getByRole("region", { name: "오는 편" });
  await back.getByLabel("출발 날짜").fill("2027-11-23");
  await back.getByLabel("출발 시간").fill("23:55");
  await back.getByLabel("도착 날짜").fill("2027-11-24");
  await back.getByLabel("도착 시간").fill("01:20");
}

const next = (page: Page) => page.getByRole("button", { name: "다음", exact: true }).click();

test("여행을 처음부터 끝까지 만든다", async ({ page, context, baseURL }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await freshUser(context, "상민", baseURL!);
  await page.goto("/trips");
  await expect(page.getByRole("heading", { name: "아직 만든 여행이 없어요" })).toBeVisible();
  await page.getByRole("link", { name: "첫 여행 만들기" }).click();

  await next(page);
  await expect(page.getByRole("alert").filter({ hasText: "도착 공항을 골라 주세요" })).toBeVisible();
  await pickAirport(page, "도착 공항", "후쿠", /FUK/);
  await next(page);

  await expect(page.getByText("일본은 한국과 시차가 없어요")).toBeVisible();
  await next(page);
  await expect(page.getByRole("alert").filter({ hasText: "모두 적어 주세요" })).toBeVisible();
  await fillFlights(page);
  await next(page);

  await page.getByRole("button", { name: "여행 인원 늘리기" }).click();
  await page.getByRole("button", { name: "여행 인원 늘리기" }).click();
  await expect(page.getByText("일행 자리")).toHaveCount(2);
  await next(page);

  await page.getByLabel("숙소 이름").fill("하카타역 앞 호텔");
  await expect(page.getByLabel("체크인")).toHaveValue("2027-11-20");
  await expect(page.getByLabel("체크아웃")).toHaveValue("2027-11-23");
  await expect(page.getByText("11/23 (화) 밤에 묵을 숙소가 없어요.")).toBeVisible();
  await page.getByRole("button", { name: "기내 숙박이에요" }).click();
  await page.reload();
  await expect(page.getByLabel("숙소 이름")).toHaveValue("하카타역 앞 호텔");
  await next(page);

  await expect(page.getByLabel("여행 이름")).toHaveValue("후쿠오카 여행");
  await expect(page.getByText("3박 5일(기내 1박)")).toBeVisible();
  await expect(page.getByText("1일차 10:00부터 일정")).toBeVisible();
  await expect(page.getByText("4일차 21:55까지 공항 도착")).toBeVisible();
  await page.getByRole("button", { name: "여행 만들기" }).click();
  await expect(page).toHaveURL(/\/trips\/[0-9a-f-]{36}$/);

  await page.goto("/trips");
  const card = page.getByRole("link", { name: /후쿠오카 여행/ });
  await expect(card).toContainText("3박 5일 (기내 1박)");
  await expect(card).toContainText("장소 0곳");
  expect(errors).toEqual([]);
});

test("들어가고 나오는 공항이 다르고 숙소가 여러 곳인 여행", async ({ page, context, baseURL }) => {
  await freshUser(context, "지수", baseURL!);
  await page.goto("/trips/new");
  await pickAirport(page, "도착 공항", "kix", /KIX/);
  await page.getByRole("radio", { name: /^아니요/ }).check();
  await next(page);
  await expect(page.getByRole("alert").filter({ hasText: "돌아올 때 출발하는 공항" })).toBeVisible();
  await pickAirport(page, "돌아올 때 출발하는 공항", "도쿄", /NRT/);
  await next(page);
  await fillFlights(page);
  await page.getByRole("region", { name: "오는 편" }).getByLabel("도착 날짜").fill("2027-11-23");
  await next(page);
  await expect(page.getByRole("alert").filter({ hasText: "오는 편 도착이 출발보다 빨라요" })).toBeVisible();
  await page.getByRole("region", { name: "오는 편" }).getByLabel("도착 날짜").fill("2027-11-24");
  await next(page);
  await next(page);
  await page.getByRole("radio", { name: "여러 숙소에서 묵어요" }).check();
  const first = page.getByRole("region", { name: "숙소 1" });
  const second = page.getByRole("region", { name: "숙소 2" });
  await first.getByLabel("숙소 이름").fill("난바 호텔");
  await first.getByLabel("체크아웃").fill("2027-11-22");
  await second.getByLabel("숙소 이름").fill("신주쿠 호텔");
  await second.getByLabel("체크인").fill("2027-11-21");
  await second.getByLabel("체크아웃").fill("2027-11-23");
  await expect(page.getByText("11/21 (일) 밤에 숙소가 두 곳이에요.")).toBeVisible();
  await second.getByLabel("체크인").fill("2027-11-22");
  await expect(page.getByText("밤에 숙소가 두 곳이에요.")).toHaveCount(0);
  await next(page);
  await expect(page.getByLabel("여행 이름")).toHaveValue("오사카·도쿄 여행");
  await page.getByRole("button", { name: "직접 고치기" }).click();
  await page.getByRole("button", { name: "박 늘리기" }).click();
  await expect(page.getByText("4박 5일")).toBeVisible();
  await page.getByRole("button", { name: "여행 만들기" }).click();
  await expect(page.getByRole("heading", { name: "오사카·도쿄 여행" })).toBeVisible();
});

test("남의 여행은 주소를 알아도 볼 수 없다", async ({ page, context, browser, baseURL }) => {
  const other = await browser.newContext();
  const owner = await freshUser(other, "현우", baseURL!);
  const trip = await newTrip(owner);
  await other.close();
  await freshUser(context, "낯선이", baseURL!);
  await page.goto(`/trips/${trip}`);
  await expect(page.getByRole("heading", { name: "찾는 화면이 없어요" })).toBeVisible();
});
