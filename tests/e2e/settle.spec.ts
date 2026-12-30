import { expect, test } from "@playwright/test";
import { admin, joinTrip, newTrip, newUser } from "../helpers/supabase";
import { freshUser } from "../helpers/session";

test("지출을 넣고 고치고 지우면 정산이 바로 맞는다", async ({ page, context, baseURL }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  const owner = await freshUser(context, "상민", baseURL!);
  const friend = await newUser("지수");
  const trip = await newTrip(owner);
  await joinTrip(owner, friend, trip);
  await page.goto(`/trips/${trip}`);
  await page.getByRole("link", { name: "정산" }).filter({ visible: true }).click();
  await page.getByRole("button", { name: "첫 지출 추가" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "저장" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("금액을 적어 주세요.");
  await dialog.getByRole("button", { name: /원$/ }).click();
  await dialog.getByLabel("금액").fill("720001");
  await expect(dialog.getByLabel("금액")).toHaveValue("720,001");
  await dialog.getByLabel("어디에 썼나요?").fill("왕복 항공권");
  await dialog.getByRole("button", { name: "항공" }).click();
  await dialog.getByRole("button", { name: "저장" }).click();
  await expect(dialog).toBeHidden();
  const transfers = page.getByRole("region", { name: "이렇게 보내면 끝나요" });
  await expect(transfers).toContainText("360,000원");
  await expect(page.getByText("720,001원").first()).toBeVisible();

  await page.getByRole("button", { name: "지출 추가" }).click();
  await dialog.getByLabel("금액").fill("4200");
  await dialog.getByRole("button", { name: /^2일차/ }).click();
  await expect(dialog.getByText("약 37,800원")).toBeVisible();
  await dialog.getByLabel("어디에 썼나요?").fill("나카스 바");
  await dialog.getByRole("group", { name: "누가 냈나요?" }).getByRole("button", { name: /지수/ }).click();
  await expect(dialog.getByText("¥2,100")).toHaveCount(2);
  await dialog.getByRole("button", { name: "저장" }).click();
  await expect(transfers).toContainText("341,100원");

  await page.getByRole("button", { name: /나카스 바/ }).click();
  await dialog.getByRole("button", { name: "환율 직접 입력" }).click();
  await dialog.locator("input[inputmode=decimal]").fill("10");
  await dialog.getByRole("checkbox", { name: "지수" }).uncheck();
  await dialog.getByRole("button", { name: "저장" }).click();
  await expect(transfers).toContainText("318,000원");

  await page.getByRole("button", { name: /나카스 바/ }).click();
  await dialog.getByRole("button", { name: "지우기" }).click();
  await dialog.getByRole("button", { name: "정말 지울까요?" }).click();
  await expect(transfers).toContainText("360,000원");
  await page.reload();
  await expect(page.getByText("지출 1건")).toBeVisible();
  expect(errors).toEqual([]);
});

test("일정에서 넣은 교통비에 결제한 사람을 정하고, 임시 환율은 나중에 맞춘다", async ({ page, context, baseURL }) => {
  const owner = await freshUser(context, "상민", baseURL!);
  const friend = await newUser("지수");
  const trip = await newTrip(owner);
  await joinTrip(owner, friend, trip);
  const stop = await owner.client.rpc("add_stop", { p_trip: trip, p_day: 1, p: { title: "하카타역" } });
  await owner.client.rpc("set_leg", {
    p_trip: trip, p_day: 1,
    p: { from_ref: "airport_in", to_ref: `stop:${stop.data}`, mode: "transit", duration_min: 6, fare_amount: 780, fare_currency: "JPY", fare_source: "google", source: "google", fx_rate: 5, fx_date: "2026-01-01", expense_title: "공항 → 하카타역 대중교통" },
  });
  await page.goto(`/trips/${trip}/settle`);
  await expect(page.getByText("결제한 사람을 정하지 않은 지출 1건")).toBeVisible();
  await expect.poll(async () => (await admin().from("expenses").select("krw_amount").eq("trip_id", trip).single()).data?.krw_amount).toBe(7020);
  await page.reload();
  await page.getByRole("button", { name: /공항 → 하카타역/ }).click();
  await page.getByRole("dialog").getByRole("group", { name: "누가 냈나요?" }).getByRole("button", { name: /상민/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "저장" }).click();
  await expect(page.getByRole("region", { name: "이렇게 보내면 끝나요" })).toContainText("3,510원");
  await expect(page.getByText("일정에서 자동으로 가져왔어요")).toBeVisible();
});

test("혼자 가는 여행에는 보낼 돈이 없다", async ({ page, context, baseURL }) => {
  const owner = await freshUser(context, "상민", baseURL!);
  const trip = await newTrip(owner, { party_size: 1 });
  await page.goto(`/trips/${trip}/settle`);
  await expect(page.getByText("아직 기록한 지출이 없어요")).toBeVisible();
  const me = await owner.client.from("trip_members").select("id").eq("trip_id", trip).single();
  await owner.client.rpc("save_expense", {
    p_trip: trip, p_id: null, p_members: [me.data!.id],
    p: { title: "항공권", category: "flight", amount: 300000, currency: "KRW", day_index: null, spent_on: "2027-01-01", payer_id: me.data!.id, fx_rate: 1, fx_date: "2027-01-01", fx_manual: false },
  });
  await page.goto(`/trips/${trip}/settle`);
  await expect(page.getByText("혼자 가는 여행이라 나눌 돈이 없어요")).toBeVisible();
  await expect(page.getByText("누가 얼마 냈나")).toHaveCount(0);
});
