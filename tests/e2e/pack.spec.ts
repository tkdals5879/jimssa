import { expect, test } from "@playwright/test";
import { admin, joinTrip, newTrip, newUser } from "../helpers/supabase";
import { freshUser, loginAs, settled } from "../helpers/session";

test("템플릿에서 담고, 챙기고, 고치고, 지운다", async ({ page, context, baseURL }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  const owner = await freshUser(context, "상민", baseURL!);
  const friend = await newUser("지수");
  const trip = await newTrip(owner);
  await joinTrip(owner, friend, trip);
  await page.goto(`/trips/${trip}`);
  await page.getByRole("link", { name: "체크리스트" }).filter({ visible: true }).click();
  await expect(page.getByText("일본 여행 참고")).toBeVisible();
  await page.getByRole("button", { name: "템플릿에서 담기" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "6개 담기" })).toBeVisible();
  await dialog.getByRole("button", { name: "약", exact: true }).click();
  await dialog.getByRole("checkbox", { name: "소화제" }).check();
  await dialog.getByRole("button", { name: "7개 담기" }).click();
  await expect(dialog).toBeHidden();
  const essential = page.getByRole("region", { name: "필수" });
  await expect(essential.getByText("0 / 5")).toBeVisible();
  await essential.getByRole("checkbox", { name: "여권" }).check();
  await essential.getByRole("checkbox", { name: "신분증" }).check();
  await expect(page.getByText("2 / 7개 챙김")).toBeVisible();

  await essential.getByRole("button", { name: "필수에 추가" }).click();
  await essential.getByLabel("필수에 추가할 물건").fill("비자");
  await page.keyboard.press("Enter");
  await essential.getByLabel("필수에 추가할 물건").fill("증명사진");
  await page.keyboard.press("Enter");
  await expect(essential.getByText("2 / 7", { exact: true })).toBeVisible();
  await expect(essential.getByRole("button", { name: "증명사진 고치기" })).toBeVisible();
  await expect.poll(async () => (await admin().from("pack_items").select("id", { count: "exact", head: true }).eq("trip_id", trip)).count).toBe(9);
  await settled(page);
  await page.reload();
  await expect(essential.getByText("2 / 7", { exact: true })).toBeVisible();
  await essential.getByRole("button", { name: "비자 고치기" }).click();
  await essential.getByRole("button", { name: "지우기" }).click();
  await expect(essential.getByText("2 / 6", { exact: true })).toBeVisible();

  const shared = page.getByRole("region", { name: "공용 물품" });
  await shared.getByRole("button", { name: /변환 플러그 고치기, 담당 없음/ }).click();
  await shared.getByLabel("챙길 사람").selectOption({ label: "지수" });
  await shared.getByRole("button", { name: "저장" }).click();
  await expect(shared.getByRole("button", { name: /지수 담당/ })).toBeVisible();
  await page.getByRole("button", { name: "내 것" }).click();
  await expect(shared).toHaveCount(0);
  await page.getByRole("button", { name: "공용", exact: true }).click();
  await expect(essential).toHaveCount(0);
  await page.getByRole("button", { name: "전체" }).click();

  await page.getByRole("button", { name: "카테고리 추가" }).click();
  await page.getByLabel("카테고리 이름").fill("아이 짐");
  await page.getByRole("button", { name: "만들기" }).click();
  const custom = page.getByRole("region", { name: "아이 짐" });
  await custom.getByRole("button", { name: "아이 짐에 추가" }).click();
  await custom.getByLabel("아이 짐에 추가할 물건").fill("색연필");
  await page.keyboard.press("Enter");
  await expect(custom.getByText("0 / 1")).toBeVisible();
  await custom.getByRole("button", { name: "아이 짐 카테고리 지우기" }).click();
  await custom.getByRole("button", { name: "모두 지우기" }).click();
  await expect(custom).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("개인 짐은 나만 보이고, 공용 짐은 바로 같이 보인다", async ({ page, context, baseURL, browser }) => {
  const owner = await freshUser(context, "상민", baseURL!);
  const friend = await newUser("지수");
  const trip = await newTrip(owner);
  await joinTrip(owner, friend, trip);
  const other = await browser.newContext();
  await loginAs(other, friend, baseURL!);
  const theirs = await other.newPage();
  await theirs.goto(`${baseURL}/trips/${trip}/pack`);
  await expect(theirs.getByText("지수의 짐")).toBeVisible();
  await page.goto(`/trips/${trip}/pack`);
  await page.getByRole("button", { name: "직접 추가하기" }).click();
  for (const [area, name] of [["의류", "비밀 잠옷"], ["공용 물품", "우산"]] as const) {
    const card = page.getByRole("region", { name: area });
    await card.getByRole("button", { name: `${area}에 추가` }).click();
    await card.getByLabel(`${area}에 추가할 물건`).fill(name);
    await page.keyboard.press("Enter");
    await expect(card.getByText("0 / 1")).toBeVisible();
  }
  await expect(theirs.getByRole("checkbox", { name: "우산" })).toBeVisible({ timeout: 15000 });
  await theirs.getByRole("checkbox", { name: "우산" }).check();
  await expect(theirs.getByText("비밀 잠옷")).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "우산" })).toBeChecked({ timeout: 15000 });
  await other.close();
});
