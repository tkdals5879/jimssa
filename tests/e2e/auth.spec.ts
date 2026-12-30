import { expect, test } from "@playwright/test";
import { freshUser } from "../helpers/session";

test("로그인하지 않으면 로그인 화면으로 보내고 원래 주소를 기억한다", async ({ page }) => {
  await page.goto("/trips");
  await expect(page).toHaveURL(/\/login\?next=%2Ftrips$/);
  await expect(page.getByRole("button", { name: "카카오로 시작하기" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Google로 시작하기" })).toBeVisible();
});

test("카카오 버튼은 이메일을 요구하지 않는 카카오 화면으로 간다", async ({ page }) => {
  let target = "";
  await page.route("https://kauth.kakao.com/**", (route) => {
    target = route.request().url();
    return route.fulfill({ contentType: "text/html", body: "<h1>kakao</h1>" });
  });
  await page.goto("/login");
  await page.getByRole("button", { name: "카카오로 시작하기" }).click();
  await expect(page.getByRole("heading", { name: "kakao" })).toBeVisible();
  const url = new URL(target);
  expect(url.searchParams.get("scope")).toBe("profile_nickname");
  expect(url.searchParams.get("state")).toBeTruthy();
});

test("구글 버튼은 로그인 서버로 간다", async ({ page }) => {
  await page.route("**/auth/v1/authorize**", (route) => route.fulfill({ contentType: "text/html", body: "<h1>google</h1>" }));
  await page.goto("/login");
  const request = page.waitForRequest(/authorize\?provider=google/);
  await page.getByRole("button", { name: "Google로 시작하기" }).click();
  const url = new URL((await request).url());
  expect(url.searchParams.get("code_challenge_method")).toBe("s256");
  expect(url.searchParams.get("redirect_to")).toMatch(/\/auth\/callback$/);
});

test("가짜 코드나 취소로 돌아오면 이유를 알려준다", async ({ page }) => {
  await page.goto("/auth/callback?code=fake");
  await expect(page.getByRole("alert").filter({ hasText: "마치지 못했어요" })).toBeVisible();
  await page.goto("/auth/callback?error=access_denied");
  await expect(page.getByRole("alert").filter({ hasText: "취소했어요" })).toBeVisible();
});

test("로그인 쿠키는 스크립트로 읽을 수 없고 로그아웃하면 사라진다", async ({ page, context, baseURL }) => {
  await freshUser(context, "상민", baseURL!);
  await page.goto("/login");
  await expect(page).toHaveURL(/\/trips$/);
  expect(await page.evaluate(() => document.cookie)).not.toContain("sb-");
  await page.getByLabel("내 계정").click();
  await expect(page.getByText("상민")).toBeVisible();
  await page.getByRole("button", { name: "로그아웃" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/trips");
  await expect(page).toHaveURL(/\/login/);
});
