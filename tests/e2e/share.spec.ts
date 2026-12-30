import { expect, test, type Page } from "@playwright/test";
import { admin, joinTrip, memberOf, newTrip, newUser } from "../helpers/supabase";
import { freshUser, loginAs } from "../helpers/session";

const SECRET = ["하카타역 앞 호텔", "하카타에키마에", "KE787", "KE788", "33.5897", "비밀 메모"];

async function shareUrl(page: Page) {
  await page.getByRole("button", { name: /^공유/ }).first().click();
  const url = await page.getByLabel("공유 링크 주소").inputValue();
  return `http://${url}`;
}

test("링크로 보고, 참여를 요청하고, 승인하면 함께 고친다", async ({ page, context, baseURL, browser }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  const owner = await freshUser(context, "상민", baseURL!);
  const trip = await newTrip(owner);
  const stop = await owner.client.rpc("add_stop", { p_trip: trip, p_day: 2, p: { title: "쿠시다 신사", address: "하카타구" } });
  await owner.client.from("stops").update({ memo: "비밀 메모" }).eq("id", stop.data);
  await page.goto(`/trips/${trip}`);
  const url = await shareUrl(page);
  expect(url).toMatch(/\/t\/[A-Za-z0-9_-]{32}$/);

  const other = await browser.newContext(test.info().project.name === "mobile" ? { viewport: { width: 390, height: 844 } } : {});
  const guest = await other.newPage();
  const response = await guest.goto(url);
  const html = await response!.text();
  for (const secret of SECRET) expect(html).not.toContain(secret);
  expect(response!.headers()["x-robots-tag"]).toContain("noindex");
  expect(response!.headers()["referrer-policy"]).toBe("no-referrer");
  await guest.getByRole("tab", { name: /2일차/ }).click();
  await expect(guest.getByRole("heading", { name: /쿠시다 신사/ })).toBeVisible();
  await expect(guest.getByText(/위치는 일행에게만 보여요/).first()).toBeVisible();
  await expect(guest.getByRole("button", { name: /고치기|순서 바꾸기/ })).toHaveCount(0);
  await guest.getByRole("link", { name: "로그인하고 참여 요청" }).filter({ visible: true }).click();
  await expect(guest).toHaveURL(/\/login\?next=%2Ft%2F/);

  const friend = await newUser("민지");
  await loginAs(other, friend, baseURL!);
  await guest.goto(url);
  await guest.getByRole("button", { name: "참여 요청 보내기" }).filter({ visible: true }).click();
  await expect(guest.getByText("상민님의 승인을 기다리고 있어요").filter({ visible: true })).toBeVisible();
  await guest.goto(`${baseURL}/trips/${trip}`);
  await expect(guest.getByText("찾는 화면이 없어요")).toBeVisible();
  await guest.goto(`${baseURL}/trips`);
  await expect(guest.getByText("승인 대기")).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "공유, 참여 요청 1명" }).click();
  await page.getByRole("button", { name: "민지 승인" }).click();
  await expect(page.getByRole("heading", { name: "일행 2명" })).toBeVisible();
  await guest.goto(url);
  await expect(guest).toHaveURL(`${baseURL}/trips/${trip}`);
  await guest.getByRole("button", { name: "공유" }).first().click();
  await expect(guest.getByRole("button", { name: "링크 재발급" })).toHaveCount(0);

  await page.getByRole("button", { name: "링크 재발급" }).click();
  await expect(page.getByLabel("공유 링크 주소")).not.toHaveValue(url.replace("http://", ""));
  const stranger = await browser.newContext();
  const old = await stranger.newPage();
  await old.goto(url);
  await expect(old.getByText("이 링크는 더 이상 열 수 없어요")).toBeVisible();
  await old.goto(`${baseURL}/t/${"a".repeat(32)}`);
  await expect(old.getByText("이 링크는 더 이상 열 수 없어요")).toBeVisible();
  await stranger.close();

  await page.getByRole("button", { name: "민지 관리" }).click();
  await page.getByRole("button", { name: "일행에서 내보내기" }).click();
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  await expect(page.getByRole("heading", { name: "일행 1명" })).toBeVisible();
  await guest.goto(`${baseURL}/trips/${trip}`);
  await expect(guest.getByText("찾는 화면이 없어요")).toBeVisible();
  await other.close();
  expect(errors).toEqual([]);
});

test("여행 설정을 바꾼다", async ({ page, context, baseURL }) => {
  const owner = await freshUser(context, "상민", baseURL!);
  const friend = await newUser("지수");
  const trip = await newTrip(owner);
  await joinTrip(owner, friend, trip);
  await owner.client.rpc("add_stop", { p_trip: trip, p_day: 5, p: { title: "공항 라운지" } });
  await owner.client.rpc("add_stop", { p_trip: trip, p_day: 4, p: { title: "캐널시티" } });
  await page.goto(`/trips/${trip}`);
  await page.getByRole("link", { name: /여행 설정|더보기/ }).filter({ visible: true }).click();
  const dialog = page.getByRole("dialog");
  const row = (name: RegExp) => page.getByRole("button", { name });
  const save = async () => {
    await dialog.getByRole("button", { name: "저장" }).click();
    await expect(dialog).toBeHidden();
  };
  await row(/^여행 이름/).click();
  await dialog.getByLabel("여행 이름").fill("규슈 여행");
  await save();
  await expect(row(/^여행 이름 규슈 여행/)).toBeVisible();
  await row(/^공항 여유시간/).click();
  await dialog.getByRole("button", { name: "착륙 후 여유시간 늘리기" }).click();
  await save();
  await expect(row(/착륙 후 1시간 30분/)).toBeVisible();
  await row(/^금액 표시/).click();
  await dialog.getByRole("radio", { name: /원화만/ }).check();
  await save();
  await expect(row(/^금액 표시 원화만/)).toBeVisible();
  await row(/^여행 인원/).click();
  await dialog.getByRole("button", { name: "여행 인원 줄이기" }).click();
  await expect(dialog.getByRole("button", { name: "여행 인원 줄이기" })).toBeDisabled();
  await save();

  await row(/^기간·항공편/).click();
  await dialog.getByRole("region", { name: "오는 편" }).getByLabel("출발 날짜").fill("2027-11-22");
  await dialog.getByRole("region", { name: "오는 편" }).getByLabel("도착 날짜").fill("2027-11-23");
  await expect(dialog.getByText("여행이 짧아져요")).toBeVisible();
  await dialog.getByRole("button", { name: "저장" }).click();
  await expect(dialog.getByText("숙소 날짜도 확인해 주세요")).toBeVisible();
  await dialog.getByLabel("체크아웃").fill("2027-11-22");
  await save();
  await expect(row(/^기간·항공편 11\/20 – 11\/23/)).toBeVisible();
  await expect(row(/^숙소 하카타역 앞 호텔 2박/)).toBeVisible();
  const stops = await admin().from("stops").select("title, day_index").eq("trip_id", trip).order("position");
  expect(stops.data).toEqual([{ title: "캐널시티", day_index: 4 }, { title: "공항 라운지", day_index: 4 }]);

  await row(/카카오 로그인|Google 로그인|상 상민|^상민/).last().click();
  await dialog.getByLabel("이름").fill("상민이");
  await dialog.getByRole("button", { name: "이름 저장" }).click();
  await expect(dialog).toBeHidden();
  await expect(row(/상민이/)).toBeVisible();
  await page.getByRole("button", { name: "여행 삭제" }).click();
  await page.getByRole("button", { name: "여행 삭제하기" }).click();
  await expect(page.getByText("아직 만든 여행이 없어요")).toBeVisible();
});

test("일행은 나갈 수 있고, 탈퇴하면 계정이 지워진다", async ({ page, context, baseURL }) => {
  const owner = await newUser("상민");
  const trip = await newTrip(owner);
  const me = await freshUser(context, "지수", baseURL!);
  await joinTrip(owner, me, trip);
  await memberOf(me, trip);
  await page.goto(`/trips/${trip}/settings`);
  await expect(page.getByRole("button", { name: "여행 삭제" })).toHaveCount(0);
  await page.getByRole("button", { name: "여행 나가기" }).click();
  await page.getByRole("button", { name: "여행 나가기" }).click();
  await expect(page).toHaveURL(`${baseURL}/trips`);
  await page.locator("summary[aria-label='내 계정']").click();
  await page.getByRole("button", { name: "이름 바꾸기·탈퇴" }).click();
  await page.getByRole("button", { name: "탈퇴하기" }).click();
  await page.getByRole("button", { name: "탈퇴하고 모두 지우기" }).click();
  await expect(page).toHaveURL(`${baseURL}/login`);
  const gone = await admin().auth.admin.getUserById(me.id);
  expect(gone.data.user).toBeNull();
});
